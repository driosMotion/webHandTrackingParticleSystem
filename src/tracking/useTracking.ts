import { useEffect, useRef } from 'react'
import {
  FilesetResolver,
  HandLandmarker,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision'
import { mapLedPointsToInfluencePoints, mapTrackingToInfluencePoints } from './landmarkMapping'
import { useParticleStore, type InfluencePoint } from '../state/useParticleStore'

const WASM_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm'
const HAND_MODEL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'

type PrevMap = Record<string, InfluencePoint | undefined>

interface LedPoint {
  id: string
  x: number
  y: number
  intensity: number
  polarity: -1 | 1
  markerColor: 'red' | 'green'
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function useTracking() {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const frameRef = useRef<number | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const handRef = useRef<HandLandmarker | null>(null)
  const previousPointsRef = useRef<PrevMap>({})
  const previousTimestampRef = useRef<number>(0)
  const lastInferenceRef = useRef<number>(0)
  const lastLedPointsRef = useRef<Record<string, { point: LedPoint; seenAt: number }>>({})
  const ledCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const ledContextRef = useRef<CanvasRenderingContext2D | null>(null)

  const webcamEnabled = useParticleStore((state) => state.webcamEnabled)
  const trackingMode = useParticleStore((state) => state.trackingMode)
  const setTrackingStatus = useParticleStore((state) => state.setTrackingStatus)
  const setTrackingError = useParticleStore((state) => state.setTrackingError)
  const setInfluencePoints = useParticleStore((state) => state.setInfluencePoints)

  useEffect(() => {
    let mounted = true

    const stopLoop = () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current)
        frameRef.current = null
      }
    }

    const stopStream = () => {
      if (!streamRef.current) {
        return
      }
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }

    const destroyTasks = () => {
      handRef.current?.close()
      handRef.current = null
    }

    const stopAll = () => {
      stopLoop()
      stopStream()
      destroyTasks()
    }

    const ensureLedContext = (video: HTMLVideoElement) => {
      const width = 320
      const height = Math.max(180, Math.round((video.videoHeight / video.videoWidth) * width))

      if (!ledCanvasRef.current) {
        ledCanvasRef.current = document.createElement('canvas')
      }
      const canvas = ledCanvasRef.current
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      if (!ledContextRef.current) {
        ledContextRef.current = canvas.getContext('2d', { willReadFrequently: true })
      }
      return ledContextRef.current
    }

    const detectSingleColorMarker = (
      imageData: ImageData,
      color: 'red' | 'green',
    ): LedPoint | null => {
      const { data, width, height } = imageData
      const sampleStep = 2
      let sumX = 0
      let sumY = 0
      let weightSum = 0
      let hitCount = 0

      for (let y = 0; y < height; y += sampleStep) {
        for (let x = 0; x < width; x += sampleStep) {
          const idx = (y * width + x) * 4
          const r = data[idx]
          const g = data[idx + 1]
          const b = data[idx + 2]

          const isTarget =
            color === 'red'
              ? r > 145 && r > g * 1.32 && r > b * 1.32 && r - g > 35
              : g > 120 && g > r * 1.26 && g > b * 1.22 && g - r > 20
          const weight =
            color === 'red' ? r - (g + b) * 0.25 : g - (r + b) * 0.22

          if (!isTarget) {
            continue
          }
          hitCount += 1
          const w = Math.max(weight, 1)
          sumX += x * w
          sumY += y * w
          weightSum += w
        }
      }

      if (hitCount < 10 || weightSum <= 0) {
        return null
      }

      return {
        id: color === 'red' ? 'led-red' : 'led-green',
        x: sumX / weightSum / width,
        y: sumY / weightSum / height,
        intensity: clamp(hitCount / 130, 0.65, 2.2),
        polarity: color === 'red' ? -1 : 1,
        markerColor: color,
      }
    }

    const detectLedMarkers = (video: HTMLVideoElement): LedPoint[] => {
      const context = ensureLedContext(video)
      if (!context || !ledCanvasRef.current) {
        return []
      }

      const canvas = ledCanvasRef.current
      context.drawImage(video, 0, 0, canvas.width, canvas.height)
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height)
      const red = detectSingleColorMarker(imageData, 'red')
      const green = detectSingleColorMarker(imageData, 'green')
      const markers = [red, green].filter((p): p is LedPoint => p !== null)

      const now = performance.now()
      markers.forEach((marker) => {
        lastLedPointsRef.current[marker.id] = { point: marker, seenAt: now }
      })

      // Hold briefly through short flickers to reduce jitter/dropouts.
      const staleKeepMs = 220
      ;(['led-red', 'led-green'] as const).forEach((id) => {
        if (markers.some((m) => m.id === id)) {
          return
        }
        const previous = lastLedPointsRef.current[id]
        if (!previous) {
          return
        }
        if (now - previous.seenAt <= staleKeepMs) {
          markers.push({ ...previous.point, intensity: previous.point.intensity * 0.75 })
        }
      })

      return markers
    }

    const assignHands = (
      hands: NormalizedLandmark[][],
      handednesses: { categoryName?: string }[][],
    ) => {
      let leftHand: NormalizedLandmark[] | null = null
      let rightHand: NormalizedLandmark[] | null = null

      for (let i = 0; i < hands.length; i += 1) {
        const label = handednesses[i]?.[0]?.categoryName?.toLowerCase()
        if (label === 'left') {
          leftHand = hands[i]
        } else if (label === 'right') {
          rightHand = hands[i]
        } else if (!leftHand) {
          leftHand = hands[i]
        } else if (!rightHand) {
          rightHand = hands[i]
        }
      }

      return { leftHand, rightHand }
    }

    const runLoop = () => {
      const video = videoRef.current
      const hand = handRef.current

      if (!mounted || !video) {
        return
      }
      if (trackingMode === 'hand' && !hand) {
        return
      }

      if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
        frameRef.current = requestAnimationFrame(runLoop)
        return
      }

      const now = performance.now()
      const frameGap = now - lastInferenceRef.current
      const minFrameGap = trackingMode === 'color-led' ? 20 : 33
      if (frameGap < minFrameGap) {
        frameRef.current = requestAnimationFrame(runLoop)
        return
      }
      lastInferenceRef.current = now

      try {
        const deltaTime = (now - previousTimestampRef.current) / 1000
        previousTimestampRef.current = now

        let points: InfluencePoint[] = []
        if (trackingMode === 'color-led') {
          const ledPoints = detectLedMarkers(video)
          points = mapLedPointsToInfluencePoints({
            ledPoints,
            previousPoints: previousPointsRef.current,
            deltaTime,
          })
        } else {
          const handResult = hand!.detectForVideo(video, now)
          const { leftHand, rightHand } = assignHands(
            handResult.landmarks ?? [],
            handResult.handednesses ?? [],
          )
          points = mapTrackingToInfluencePoints({
            leftHand,
            rightHand,
            previousPoints: previousPointsRef.current,
            deltaTime,
          })
        }

        const nextMap: PrevMap = {}
        points.forEach((point) => {
          nextMap[point.id] = point
        })
        previousPointsRef.current = nextMap
        setInfluencePoints(points)
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Tracking loop failed unexpectedly. Disable and re-enable webcam.'
        setTrackingStatus('error')
        setTrackingError(message)
        setInfluencePoints([])
        stopAll()
        return
      }

      frameRef.current = requestAnimationFrame(runLoop)
    }

    const start = async () => {
      if (!webcamEnabled) {
        setTrackingStatus('disabled')
        setTrackingError(null)
        setInfluencePoints([])
        previousPointsRef.current = {}
        stopAll()
        return
      }

      try {
        setTrackingStatus('requesting')
        setTrackingError(null)

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
        if (!mounted) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }

        streamRef.current = stream
        const video = videoRef.current
        if (!video) {
          throw new Error('Tracking video element is missing.')
        }
        video.srcObject = stream
        await video.play()

        if (trackingMode === 'hand') {
          const vision = await FilesetResolver.forVisionTasks(WASM_BASE)
          if (!mounted) {
            return
          }

          handRef.current = await HandLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: HAND_MODEL },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.55,
            minHandPresenceConfidence: 0.45,
            minTrackingConfidence: 0.45,
          })
        } else {
          handRef.current = null
          lastLedPointsRef.current = {}
        }

        if (!mounted) {
          return
        }

        previousTimestampRef.current = performance.now()
        lastInferenceRef.current = 0
        setTrackingStatus('ready')
        runLoop()
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Unable to initialize camera tracking in this browser.'
        setTrackingStatus('error')
        setTrackingError(message)
        setInfluencePoints([])
        stopAll()
      }
    }

    start()

    return () => {
      mounted = false
      stopAll()
    }
  }, [setInfluencePoints, setTrackingError, setTrackingStatus, trackingMode, webcamEnabled])

  return { videoRef }
}
