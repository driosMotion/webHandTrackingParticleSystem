import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

export type ParticlePresetName = 'smoke' | 'spark' | 'galaxy' | 'fluid'
export type TrackingStatus = 'idle' | 'requesting' | 'ready' | 'error' | 'disabled'
export type TrackingMode = 'hand' | 'color-led'

export interface InfluencePoint {
  id: string
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  strength: number
  polarity: -1 | 1
  handOpen: boolean
  markerColor: 'hand' | 'red' | 'green'
}

export interface ParticlePresetConfig {
  particleCount: number
  windSpeed: number
  overallSpeed: number
  turbulence: number
  damping: number
  handInfluenceRadius: number
  handInfluenceStrength: number
  thermalIntensity: number
  thermalContrast: number
  pointSize: number
  hueShift: number
}

const PRESETS: Record<ParticlePresetName, ParticlePresetConfig> = {
  smoke: {
    particleCount: 6000,
    windSpeed: 0.25,
    overallSpeed: 0.95,
    turbulence: 0.7,
    damping: 0.08,
    handInfluenceRadius: 0.65,
    handInfluenceStrength: 1.6,
    thermalIntensity: 1.8,
    thermalContrast: 1.55,
    pointSize: 0.035,
    hueShift: 0.0,
  },
  spark: {
    particleCount: 9000,
    windSpeed: 0.6,
    overallSpeed: 1.35,
    turbulence: 0.4,
    damping: 0.03,
    handInfluenceRadius: 0.7,
    handInfluenceStrength: 2.3,
    thermalIntensity: 2.1,
    thermalContrast: 1.8,
    pointSize: 0.03,
    hueShift: 0.2,
  },
  galaxy: {
    particleCount: 12000,
    windSpeed: 0.1,
    overallSpeed: 0.7,
    turbulence: 0.55,
    damping: 0.09,
    handInfluenceRadius: 0.8,
    handInfluenceStrength: 1.4,
    thermalIntensity: 1.65,
    thermalContrast: 1.45,
    pointSize: 0.032,
    hueShift: 0.6,
  },
  fluid: {
    particleCount: 8000,
    windSpeed: 0.3,
    overallSpeed: 1.1,
    turbulence: 0.85,
    damping: 0.11,
    handInfluenceRadius: 0.75,
    handInfluenceStrength: 2.0,
    thermalIntensity: 2.2,
    thermalContrast: 2.0,
    pointSize: 0.034,
    hueShift: 0.35,
  },
}

const NUMERIC_KEYS = [
  'particleCount',
  'windSpeed',
  'overallSpeed',
  'turbulence',
  'damping',
  'handInfluenceRadius',
  'handInfluenceStrength',
  'thermalIntensity',
  'thermalContrast',
  'pointSize',
  'hueShift',
] as const

type NumericKey = (typeof NUMERIC_KEYS)[number]

interface ParticleState extends ParticlePresetConfig {
  presetName: ParticlePresetName
  trackingMode: TrackingMode
  repulsionMode: boolean
  paused: boolean
  webcamEnabled: boolean
  showDebug: boolean
  resetTick: number
  trackingStatus: TrackingStatus
  trackingError: string | null
  influencePoints: InfluencePoint[]
  setPreset: (presetName: ParticlePresetName) => void
  setTrackingMode: (mode: TrackingMode) => void
  setNumericParam: (key: NumericKey, value: number) => void
  setRepulsionMode: (value: boolean) => void
  setPaused: (value: boolean) => void
  setWebcamEnabled: (value: boolean) => void
  setShowDebug: (value: boolean) => void
  setTrackingStatus: (status: TrackingStatus) => void
  setTrackingError: (error: string | null) => void
  setInfluencePoints: (points: InfluencePoint[]) => void
  resetSimulation: () => void
}

const INITIAL_PRESET = PRESETS.smoke

export const useParticleStore = create<ParticleState>()(
  persist(
    (set) => ({
      ...INITIAL_PRESET,
      presetName: 'smoke',
      trackingMode: 'color-led',
      repulsionMode: false,
      paused: false,
      webcamEnabled: false,
      showDebug: false,
      resetTick: 0,
      trackingStatus: 'idle',
      trackingError: null,
      influencePoints: [],
      setPreset: (presetName) =>
        set(() => ({
          presetName,
          ...PRESETS[presetName],
        })),
      setTrackingMode: (mode) => set(() => ({ trackingMode: mode })),
      setNumericParam: (key, value) =>
        set(() => ({ [key]: value }) as Pick<ParticleState, NumericKey>),
      setRepulsionMode: (value) => set(() => ({ repulsionMode: value })),
      setPaused: (value) => set(() => ({ paused: value })),
      setWebcamEnabled: (value) => set(() => ({ webcamEnabled: value })),
      setShowDebug: (value) => set(() => ({ showDebug: value })),
      setTrackingStatus: (status) => set(() => ({ trackingStatus: status })),
      setTrackingError: (error) => set(() => ({ trackingError: error })),
      setInfluencePoints: (points) => set(() => ({ influencePoints: points })),
      resetSimulation: () => set((state) => ({ resetTick: state.resetTick + 1 })),
    }),
    {
      name: 'particle-controller-settings',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        presetName: state.presetName,
        trackingMode: state.trackingMode,
        particleCount: state.particleCount,
        windSpeed: state.windSpeed,
        overallSpeed: state.overallSpeed,
        turbulence: state.turbulence,
        damping: state.damping,
        handInfluenceRadius: state.handInfluenceRadius,
        handInfluenceStrength: state.handInfluenceStrength,
        thermalIntensity: state.thermalIntensity,
        thermalContrast: state.thermalContrast,
        pointSize: state.pointSize,
        hueShift: state.hueShift,
        webcamEnabled: state.webcamEnabled,
        showDebug: state.showDebug,
      }),
    },
  ),
)

export const particlePresets = PRESETS
export const numericKeys = NUMERIC_KEYS
