import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useParticleStore } from '../state/useParticleStore'
import { ParticleSystem } from './ParticleSystem'

function TrackingDebugPoints() {
  const showDebug = useParticleStore((state) => state.showDebug)
  const influencePoints = useParticleStore((state) => state.influencePoints)
  if (!showDebug) {
    return null
  }

  return (
    <group>
      {influencePoints.map((point) => (
        <mesh key={point.id} position={[point.x, point.y, point.z]}>
          <sphereGeometry args={[0.06, 10, 10]} />
          <meshBasicMaterial color="#f9f871" />
        </mesh>
      ))}
    </group>
  )
}

export function ParticleScene() {
  const particleCount = useParticleStore((state) => state.particleCount)
  const resetTick = useParticleStore((state) => state.resetTick)

  return (
    <Canvas
      className="particle-canvas"
      camera={{ position: [0, 0, 4.8], fov: 55, near: 0.1, far: 50 }}
      dpr={[1, 2]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      fallback={
        <div className="scene-fallback">
          <h2>WebGL unavailable</h2>
          <p>Your browser or GPU context could not initialize 3D rendering.</p>
        </div>
      }
    >
      <color attach="background" args={['#0a1020']} />
      <ambientLight intensity={0.45} />
      <directionalLight position={[1.2, 2, 3]} intensity={0.8} color="#88aaff" />
      <ParticleSystem key={`${particleCount}-${resetTick}`} count={particleCount} />
      <TrackingDebugPoints />
      <OrbitControls
        enablePan={false}
        enableZoom={false}
        enableRotate={false}
      />
    </Canvas>
  )
}
