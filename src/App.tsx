import { Component, type ErrorInfo, type ReactNode } from 'react'
import { ParticleScene } from './scene/ParticleScene'
import { useTracking } from './tracking/useTracking'
import { sceneToTrackingNormalized } from './tracking/landmarkMapping'
import { Sidebar } from './ui/Sidebar'
import { useParticleStore } from './state/useParticleStore'

interface SceneBoundaryState {
  hasError: boolean
}

class SceneBoundary extends Component<{ children: ReactNode }, SceneBoundaryState> {
  state: SceneBoundaryState = { hasError: false }

  static getDerivedStateFromError(): SceneBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('Scene render failed:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="scene-fallback">
          <h2>3D renderer failed</h2>
          <p>UI is still active. Try lowering particle count and refresh.</p>
        </div>
      )
    }
    return this.props.children
  }
}

function App() {
  const { videoRef } = useTracking()
  const webcamEnabled = useParticleStore((state) => state.webcamEnabled)
  const trackingStatus = useParticleStore((state) => state.trackingStatus)
  const influencePoints = useParticleStore((state) => state.influencePoints)

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="scene-pane">
        <SceneBoundary>
          <ParticleScene />
        </SceneBoundary>
        <div className={`tracking-pip ${webcamEnabled ? 'tracking-pip--visible' : ''}`}>
          <video ref={videoRef} className="tracking-video" playsInline muted />
          <div className="tracking-overlay">
            {influencePoints.map((point) => {
              const mapped = sceneToTrackingNormalized(point.x, point.y)
              return (
                <div
                  key={point.id}
                  className="tracking-dot"
                  style={{
                    left: `${mapped.x * 100}%`,
                    top: `${mapped.y * 100}%`,
                    boxShadow:
                      point.markerColor === 'red'
                        ? '0 0 0 3px rgba(255, 112, 112, 0.25)'
                        : point.markerColor === 'green'
                          ? '0 0 0 3px rgba(117, 255, 130, 0.25)'
                          : '0 0 0 3px rgba(242, 255, 116, 0.2)',
                    background:
                      point.markerColor === 'red'
                        ? 'rgba(255, 82, 82, 0.95)'
                        : point.markerColor === 'green'
                          ? 'rgba(69, 234, 90, 0.95)'
                          : point.handOpen
                            ? 'rgba(242, 255, 116, 0.9)'
                            : 'rgba(136, 200, 255, 0.95)',
                    borderColor:
                      point.markerColor === 'red'
                        ? '#ffb6b6'
                        : point.markerColor === 'green'
                          ? '#b6ffc2'
                          : point.handOpen
                            ? '#f4ff9f'
                            : '#9dd6ff',
                  }}
                  title={point.id}
                />
              )
            })}
          </div>
          <div className="tracking-status-pill">
            {webcamEnabled ? `Tracking: ${trackingStatus}` : 'Tracking: disabled'}
          </div>
        </div>
        <div className="ui-health-chip">UI active</div>
      </main>
    </div>
  )
}

export default App
