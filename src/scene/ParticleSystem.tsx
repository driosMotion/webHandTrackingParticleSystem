/* eslint-disable react-hooks/immutability */
import { useMemo, useRef } from 'react'
import { AdditiveBlending, BufferAttribute, Color, Points } from 'three'
import { useFrame } from '@react-three/fiber'
import { useShallow } from 'zustand/react/shallow'
import { sampleFlowForce } from './flowField'
import { useParticleStore } from '../state/useParticleStore'

const BOUNDS = 3.2

interface ParticleSystemProps {
  count: number
}

interface ParticleBuffers {
  positions: Float32Array
  velocities: Float32Array
  colors: Float32Array
  cellIndices: Uint32Array
  occupancy: Uint16Array
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function createBuffers(count: number, hueShift: number): ParticleBuffers {
  const positions = new Float32Array(count * 3)
  const velocities = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const cellIndices = new Uint32Array(count)
  const occupancy = new Uint16Array(18 * 18 * 18)
  const color = new Color()

  for (let i = 0; i < count; i += 1) {
    const i3 = i * 3
    const radius = Math.cbrt(Math.random()) * 2.1
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    positions[i3] = radius * Math.sin(phi) * Math.cos(theta)
    positions[i3 + 1] = radius * Math.cos(phi)
    positions[i3 + 2] = radius * Math.sin(phi) * Math.sin(theta)

    velocities[i3] = (Math.random() - 0.5) * 0.05
    velocities[i3 + 1] = (Math.random() - 0.5) * 0.05
    velocities[i3 + 2] = (Math.random() - 0.5) * 0.05

    const hue = (0.58 + hueShift + Math.random() * 0.12) % 1
    color.setHSL(hue, 0.78, 0.62)
    colors[i3] = color.r
    colors[i3 + 1] = color.g
    colors[i3 + 2] = color.b
  }

  return { positions, velocities, colors, cellIndices, occupancy }
}

export function ParticleSystem({ count }: ParticleSystemProps) {
  const pointsRef = useRef<Points>(null)
  const {
    windSpeed,
    overallSpeed,
    turbulence,
    damping,
    handInfluenceRadius,
    handInfluenceStrength,
    thermalIntensity,
    thermalContrast,
    pointSize,
    hueShift,
    presetName,
    influencePoints,
    paused,
  } = useParticleStore(
    useShallow((state) => ({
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
      presetName: state.presetName,
      influencePoints: state.influencePoints,
      paused: state.paused,
    })),
  )

  const buffers = useMemo(() => createBuffers(count, hueShift), [count, hueShift])

  useFrame((state, delta) => {
    if (paused) {
      return
    }

    const points = pointsRef.current
    if (!points) {
      return
    }

    const dt = Math.min(delta, 1 / 24)
    const time = state.clock.elapsedTime
    const positions = buffers.positions
    const velocities = buffers.velocities
    const colors = buffers.colors
    const cellIndices = buffers.cellIndices
    const occupancy = buffers.occupancy
    const radius = Math.max(handInfluenceRadius, 0.15)
    const radiusSq = radius * radius
    const drag = clamp(1 - damping * dt * 3.2, 0.86, 1)
    const speedScale = overallSpeed * dt
    const gridSize = 18
    const span = BOUNDS * 2
    const invCell = gridSize / span
    const densityCap = 16
    const color = new Color()

    occupancy.fill(0)

    for (let i = 0; i < count; i += 1) {
      const i3 = i * 3
      let px = positions[i3]
      let py = positions[i3 + 1]
      let pz = positions[i3 + 2]
      let vx = velocities[i3]
      let vy = velocities[i3 + 1]
      let vz = velocities[i3 + 2]

      const baseForce = sampleFlowForce(px, py, pz, time, turbulence, windSpeed, presetName)
      vx += baseForce.fx * dt
      vy += baseForce.fy * dt
      vz += baseForce.fz * dt

      for (let j = 0; j < influencePoints.length; j += 1) {
        const hand = influencePoints[j]
        const dx = hand.x - px
        const dy = hand.y - py
        const dz = hand.z - pz
        const distSq = dx * dx + dy * dy + dz * dz

        if (distSq > radiusSq || distSq < 0.00001) {
          continue
        }

        const dist = Math.sqrt(distSq)
        const falloff = 1 - dist / radius
        const force = falloff * handInfluenceStrength * hand.strength
        const invDist = 1 / dist
        const nx = dx * invDist
        const ny = dy * invDist
        const nz = dz * invDist

        vx += nx * force * hand.polarity * dt * 4.8 + hand.vx * dt * 0.2
        vy += ny * force * hand.polarity * dt * 4.8 + hand.vy * dt * 0.2
        vz += nz * force * hand.polarity * dt * 4.8 + hand.vz * dt * 0.2
      }

      vx *= drag
      vy *= drag
      vz *= drag

      px += vx * speedScale
      py += vy * speedScale
      pz += vz * speedScale

      if (px > BOUNDS) px = -BOUNDS
      else if (px < -BOUNDS) px = BOUNDS

      if (py > BOUNDS) py = -BOUNDS
      else if (py < -BOUNDS) py = BOUNDS

      if (pz > BOUNDS) pz = -BOUNDS
      else if (pz < -BOUNDS) pz = BOUNDS

      positions[i3] = px
      positions[i3 + 1] = py
      positions[i3 + 2] = pz
      velocities[i3] = vx
      velocities[i3 + 1] = vy
      velocities[i3 + 2] = vz

      const gx = clamp(Math.floor((px + BOUNDS) * invCell), 0, gridSize - 1)
      const gy = clamp(Math.floor((py + BOUNDS) * invCell), 0, gridSize - 1)
      const gz = clamp(Math.floor((pz + BOUNDS) * invCell), 0, gridSize - 1)
      const cellIndex = gx + gy * gridSize + gz * gridSize * gridSize
      cellIndices[i] = cellIndex
      occupancy[cellIndex] += 1
    }

    for (let i = 0; i < count; i += 1) {
      const i3 = i * 3
      const vx = velocities[i3]
      const vy = velocities[i3 + 1]
      const vz = velocities[i3 + 2]
      const speed = Math.sqrt(vx * vx + vy * vy + vz * vz)
      const speedHeat = clamp(speed * 2.2, 0, 1)
      const crowdHeat = clamp(occupancy[cellIndices[i]] / densityCap, 0, 1)
      const baseHeat = clamp(speedHeat * 0.68 + crowdHeat * 0.52, 0, 1)
      const intensified = clamp(baseHeat * thermalIntensity, 0, 1)
      const heat = clamp(Math.pow(intensified, thermalContrast), 0, 1)

      // Thermal palette: cold blue -> warm yellow -> hot red
      const hue = clamp(0.67 - 0.72 * heat, 0, 0.67)
      const saturation = clamp(0.92 - heat * 0.18, 0.74, 0.95)
      const lightness = clamp(0.37 + heat * 0.3, 0.34, 0.7)
      color.setHSL(hue, saturation, lightness)
      colors[i3] = color.r
      colors[i3 + 1] = color.g
      colors[i3 + 2] = color.b
    }

    const attribute = points.geometry.getAttribute('position') as BufferAttribute | undefined
    if (attribute) {
      attribute.needsUpdate = true
    }
    const colorAttribute = points.geometry.getAttribute('color') as BufferAttribute | undefined
    if (colorAttribute) {
      colorAttribute.needsUpdate = true
    }
  })

  return (
    <points ref={pointsRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[buffers.positions, 3]}
        />
        <bufferAttribute
          attach="attributes-color"
          args={[buffers.colors, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        size={pointSize}
        sizeAttenuation
        transparent
        opacity={0.95}
        depthWrite={false}
        depthTest={false}
        blending={AdditiveBlending}
        vertexColors
      />
    </points>
  )
}
