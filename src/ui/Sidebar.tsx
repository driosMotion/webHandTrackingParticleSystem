import type { ParticlePresetName, TrackingMode } from '../state/useParticleStore'
import { useShallow } from 'zustand/react/shallow'
import { particlePresets, useParticleStore } from '../state/useParticleStore'

interface SliderProps {
  label: string
  min: number
  max: number
  step: number
  value: number
  onChange: (value: number) => void
}

function Slider({ label, min, max, step, value, onChange }: SliderProps) {
  return (
    <label className="control-group">
      <span className="control-title">{label}</span>
      <div className="slider-row">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <span className="control-value">{value.toFixed(2)}</span>
      </div>
    </label>
  )
}

const PRESET_NAMES = Object.keys(particlePresets) as ParticlePresetName[]

export function Sidebar() {
  const {
    presetName,
    particleCount,
    windSpeed,
    overallSpeed,
    turbulence,
    damping,
    handInfluenceRadius,
    handInfluenceStrength,
    thermalIntensity,
    thermalContrast,
    paused,
    webcamEnabled,
    showDebug,
    trackingMode,
    trackingStatus,
    trackingError,
    setPreset,
    setNumericParam,
    setPaused,
    setWebcamEnabled,
    setShowDebug,
    setTrackingMode,
    resetSimulation,
  } = useParticleStore(
    useShallow((state) => ({
      presetName: state.presetName,
      particleCount: state.particleCount,
      windSpeed: state.windSpeed,
      overallSpeed: state.overallSpeed,
      turbulence: state.turbulence,
      damping: state.damping,
      handInfluenceRadius: state.handInfluenceRadius,
      handInfluenceStrength: state.handInfluenceStrength,
      thermalIntensity: state.thermalIntensity,
      thermalContrast: state.thermalContrast,
      paused: state.paused,
      webcamEnabled: state.webcamEnabled,
      showDebug: state.showDebug,
      trackingMode: state.trackingMode,
      trackingStatus: state.trackingStatus,
      trackingError: state.trackingError,
      setPreset: state.setPreset,
      setNumericParam: state.setNumericParam,
      setPaused: state.setPaused,
      setWebcamEnabled: state.setWebcamEnabled,
      setShowDebug: state.setShowDebug,
      setTrackingMode: state.setTrackingMode,
      resetSimulation: state.resetSimulation,
    })),
  )

  return (
    <aside className="sidebar">
      <h1>Particle Controller</h1>
      <p className="sidebar-copy">
        Use color LEDs for control: green pulls particles closer, red pushes them away.
      </p>

      <section className="panel">
        <h2>Systems</h2>
        <div className="preset-grid">
          {PRESET_NAMES.map((name) => (
            <button
              key={name}
              type="button"
              className={`preset-button ${name === presetName ? 'is-active' : ''}`}
              onClick={() => setPreset(name)}
            >
              {name}
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>Simulation</h2>
        <Slider
          label="Wind speed"
          min={-3}
          max={6}
          step={0.01}
          value={windSpeed}
          onChange={(value) => setNumericParam('windSpeed', value)}
        />
        <label className="control-group">
          <span className="control-title">Particle count</span>
          <div className="slider-row">
            <input
              type="range"
              min={1000}
              max={80000}
              step={1000}
              value={particleCount}
              onChange={(event) =>
                setNumericParam('particleCount', Number(event.target.value))
              }
            />
            <span className="control-value">{Math.round(particleCount).toLocaleString()}</span>
          </div>
        </label>
        <Slider
          label="Overall speed"
          min={0.05}
          max={8}
          step={0.01}
          value={overallSpeed}
          onChange={(value) => setNumericParam('overallSpeed', value)}
        />
        <Slider
          label="Turbulence"
          min={0}
          max={5}
          step={0.01}
          value={turbulence}
          onChange={(value) => setNumericParam('turbulence', value)}
        />
        <Slider
          label="Damping"
          min={0}
          max={1}
          step={0.005}
          value={damping}
          onChange={(value) => setNumericParam('damping', value)}
        />
        <Slider
          label="Heat intensity"
          min={0.2}
          max={5}
          step={0.01}
          value={thermalIntensity}
          onChange={(value) => setNumericParam('thermalIntensity', value)}
        />
        <Slider
          label="Heat contrast"
          min={0.5}
          max={3}
          step={0.01}
          value={thermalContrast}
          onChange={(value) => setNumericParam('thermalContrast', value)}
        />
      </section>

      <section className="panel">
        <h2>Hand influence</h2>
        <Slider
          label="Radius"
          min={0.1}
          max={3}
          step={0.01}
          value={handInfluenceRadius}
          onChange={(value) => setNumericParam('handInfluenceRadius', value)}
        />
        <Slider
          label="Strength"
          min={0}
          max={12}
          step={0.01}
          value={handInfluenceStrength}
          onChange={(value) => setNumericParam('handInfluenceStrength', value)}
        />
        <p className="mode-hint">
          In LED mode, green attracts and red repels. In hand mode, open repels and closed
          attracts.
        </p>
      </section>

      <section className="panel">
        <h2>Runtime</h2>
        <label className="control-group">
          <span className="control-title">Tracking mode</span>
          <select
            className="mode-select"
            value={trackingMode}
            onChange={(event) => setTrackingMode(event.target.value as TrackingMode)}
          >
            <option value="hand">Hand landmarks (default)</option>
            <option value="color-led">Color LEDs (green attract, red repel)</option>
          </select>
        </label>
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={webcamEnabled}
            onChange={(event) => setWebcamEnabled(event.target.checked)}
          />
          <span>Enable webcam tracking</span>
        </label>
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={showDebug}
            onChange={(event) => setShowDebug(event.target.checked)}
          />
          <span>Show landmarks debug</span>
        </label>
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={paused}
            onChange={(event) => setPaused(event.target.checked)}
          />
          <span>Pause simulation</span>
        </label>
        <button className="reset-button" type="button" onClick={resetSimulation}>
          Reset particles
        </button>
      </section>

      <section className="panel panel--status">
        <h2>Tracking status</h2>
        <p className="status-badge">Status: {trackingStatus}</p>
        {trackingError ? <p className="status-error">{trackingError}</p> : null}
      </section>
    </aside>
  )
}
