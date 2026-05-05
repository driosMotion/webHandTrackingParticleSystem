import type { ParticlePresetName } from '../state/useParticleStore'

const TAU = Math.PI * 2

export interface FlowForce {
  fx: number
  fy: number
  fz: number
}

function presetSpin(presetName: ParticlePresetName): number {
  switch (presetName) {
    case 'spark':
      return 0.95
    case 'galaxy':
      return 1.35
    case 'fluid':
      return 0.75
    case 'smoke':
    default:
      return 0.55
  }
}

export function sampleFlowForce(
  x: number,
  y: number,
  z: number,
  time: number,
  turbulence: number,
  windSpeed: number,
  presetName: ParticlePresetName,
): FlowForce {
  const t = time * 0.25
  const spin = presetSpin(presetName)

  const waveX = Math.sin((y + t) * TAU * 0.17) + Math.cos((z - t) * TAU * 0.21)
  const waveY = Math.sin((z + t) * TAU * 0.19) - Math.cos((x + t * 0.5) * TAU * 0.13)
  const waveZ = Math.sin((x - t) * TAU * 0.23) + Math.cos((y + t) * TAU * 0.11)

  const swirlX = -y * spin
  const swirlY = x * spin
  const swirlZ = Math.sin((x + y + t) * 1.2) * 0.25

  const turb = turbulence * 0.55
  const fx = (waveX * turb + swirlX * 0.22 + windSpeed * 0.55) * 0.6
  const fy = (waveY * turb + swirlY * 0.22) * 0.55
  const fz = (waveZ * turb + swirlZ * 0.25 + windSpeed * 0.18) * 0.6

  return { fx, fy, fz }
}
