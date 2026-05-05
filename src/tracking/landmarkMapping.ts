import type { InfluencePoint } from '../state/useParticleStore'

// Expand camera-to-scene mapping so hand motion can cover the full particle field.
const X_SCALE = 6.4
const Y_SCALE = 6.4
const MIRROR_INPUT_X = true

interface LandmarkLike {
  x: number
  y: number
  z: number
}

interface PreviousPointMap {
  [id: string]: InfluencePoint | undefined
}

interface TrackingMapInput {
  leftHand: LandmarkLike[] | null
  rightHand: LandmarkLike[] | null
  previousPoints: PreviousPointMap
  deltaTime: number
}

interface LedPointInput {
  id: string
  x: number
  y: number
  intensity: number
  polarity: -1 | 1
  markerColor: 'red' | 'green'
}

interface LedMapInput {
  ledPoints: LedPointInput[]
  previousPoints: PreviousPointMap
  deltaTime: number
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function toSceneSpace(landmark: LandmarkLike) {
  const sourceX = MIRROR_INPUT_X ? 1 - landmark.x : landmark.x
  const x = (sourceX - 0.5) * X_SCALE
  const y = (0.5 - landmark.y) * Y_SCALE
  // Keep interaction on a stable 2D plane to avoid unintended depth drift.
  const z = 0
  return { x, y, z }
}

export function sceneToTrackingNormalized(x: number, y: number) {
  const sourceX = clamp(x / X_SCALE + 0.5, 0, 1)
  const trackingX = MIRROR_INPUT_X ? 1 - sourceX : sourceX
  const trackingY = clamp(0.5 - y / Y_SCALE, 0, 1)
  return { x: trackingX, y: trackingY }
}

function blendPoint(
  id: string,
  target: { x: number; y: number; z: number },
  previousPoints: PreviousPointMap,
  deltaTime: number,
  strength: number,
  handOpen: boolean,
  polarity: -1 | 1,
  markerColor: 'hand' | 'red' | 'green',
): InfluencePoint {
  const prev = previousPoints[id]
  const alpha = markerColor === 'hand' ? 0.24 : 0.16
  const x = prev ? prev.x + (target.x - prev.x) * alpha : target.x
  const y = prev ? prev.y + (target.y - prev.y) * alpha : target.y
  const z = prev ? prev.z + (target.z - prev.z) * alpha : target.z

  const dt = Math.max(deltaTime, 1 / 120)
  const vx = prev ? (x - prev.x) / dt : 0
  const vy = prev ? (y - prev.y) / dt : 0
  const vz = prev ? (z - prev.z) / dt : 0

  return { id, x, y, z, vx, vy, vz, strength, handOpen, polarity, markerColor }
}

function distance3(a: LandmarkLike, b: LandmarkLike): number {
  const dx = a.x - b.x
  const dy = a.y - b.y
  const dz = a.z - b.z
  return Math.sqrt(dx * dx + dy * dy + dz * dz)
}

function isHandOpen(hand: LandmarkLike[]): boolean {
  if (!hand[0] || !hand[9]) {
    return false
  }
  const wrist = hand[0]
  const middleMcp = hand[9]
  const palmScale = Math.max(distance3(wrist, middleMcp), 0.02)
  const tipIndices = [4, 8, 12, 16, 20]
  let extended = 0

  for (let i = 0; i < tipIndices.length; i += 1) {
    const tip = hand[tipIndices[i]]
    if (!tip) {
      continue
    }
    const normalizedDistance = distance3(wrist, tip) / palmScale
    if (normalizedDistance > 1.55) {
      extended += 1
    }
  }

  return extended >= 3
}

export function mapTrackingToInfluencePoints({
  leftHand,
  rightHand,
  previousPoints,
  deltaTime,
}: TrackingMapInput): InfluencePoint[] {
  const points: InfluencePoint[] = []

  if (leftHand && leftHand[9]) {
    const scene = toSceneSpace(leftHand[9])
    const open = isHandOpen(leftHand)
    points.push(
      blendPoint(
        'left-hand',
        scene,
        previousPoints,
        deltaTime,
        1.0,
        open,
        open ? -1 : 1,
        'hand',
      ),
    )
  }

  if (rightHand && rightHand[9]) {
    const scene = toSceneSpace(rightHand[9])
    const open = isHandOpen(rightHand)
    points.push(
      blendPoint(
        'right-hand',
        scene,
        previousPoints,
        deltaTime,
        1.0,
        open,
        open ? -1 : 1,
        'hand',
      ),
    )
  }

  return points
}

export function mapLedPointsToInfluencePoints({
  ledPoints,
  previousPoints,
  deltaTime,
}: LedMapInput): InfluencePoint[] {
  return ledPoints.slice(0, 2).map((led) => {
    const scene = toSceneSpace({ x: led.x, y: led.y, z: 0 })
    const strength = clamp(led.intensity, 0.55, 2.4)
    const handOpen = led.polarity === -1
    return blendPoint(
      led.id,
      scene,
      previousPoints,
      deltaTime,
      strength,
      handOpen,
      led.polarity,
      led.markerColor,
    )
  })
}
