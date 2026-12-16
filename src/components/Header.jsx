import { useEffect, useRef, useState } from 'react'
import { CheckIcon } from './Icons'
import { formatDate } from '../utils/format'

function ProgressRing({ value }) {
  const r = 16
  const c = 2 * Math.PI * r
  return (
    <span className="ring" aria-hidden="true">
      <svg viewBox="0 0 40 40">
        <circle className="ring-track" cx="20" cy="20" r={r} />
        <circle className="ring-value" cx="20" cy="20" r={r} strokeDasharray={c} strokeDashoffset={c - (value / 100) * c} />
      </svg>
      <span className="ring-label">
        {value}
        <small>%</small>
      </span>
    </span>
  )
}

// Cabecera estilo Dynamic Island.
// Modos: compact (cápsula) · activity (aviso al completar) · expanded (resumen).
// Regla de esquinas concéntricas: radio del logo = radio de la isla − padding.
export default function Header({ total, pending, overdue, activity }) {
  const done = total - pending
  const progress = total ? Math.round((done / total) * 100) : 0
  const summary =
    total === 0
      ? 'Sin tareas todavía'
      : `${pending} pendiente${pending === 1 ? '' : 's'} · ${done} completada${done === 1 ? '' : 's'}`

  const [expanded, setExpanded] = useState(false)
  const [liveOn, setLiveOn] = useState(false)
  const [liveTitle, setLiveTitle] = useState('')
  const [liveVariant, setLiveVariant] = useState('done')
  const [liveLevel, setLiveLevel] = useState(null)
  const islandRef = useRef(null)

  // Aviso temporal al completar una tarea
  useEffect(() => {
    if (!activity) return
    setLiveTitle(activity.title)
    setLiveVariant(activity.variant ?? 'done')
    setLiveLevel(activity.level ?? null)
    setLiveOn(true)
    const t = setTimeout(() => setLiveOn(false), activity.variant === 'level' ? 4200 : 3200)
    return () => clearTimeout(t)
  }, [activity])

  // Cerrar al pulsar fuera o con Escape
  useEffect(() => {
    if (!expanded) return
    const onDown = (e) => !islandRef.current?.contains(e.target) && setExpanded(false)
    const onKey = (e) => e.key === 'Escape' && setExpanded(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [expanded])

  const mode = expanded ? 'expanded' : liveOn ? 'activity' : 'compact'

  return (
    <div className="island-wrap">
        <button
          ref={islandRef}
          type="button"
          className="island theme-dark"
          data-mode={mode}
          data-variant={liveVariant}
          aria-expanded={expanded}
          aria-label={`Resumen: ${summary}, ${progress}% completado`}
          onClick={() => setExpanded((v) => !v)}
        >
          <span className="island-row">
            <span className="island-logo">
              <img src="/logo.png" alt="" />
              <span className="island-check">
                {liveVariant === 'level' ? <span className="island-level-num">{liveLevel}</span> : <CheckIcon width={16} height={16} />}
              </span>
            </span>

            <span className="island-title">
              <span className="island-layer island-default">
                <span className="island-name">To-Do List</span>
                <span className="island-reveal">
                  <span className="island-sub">{summary}</span>
                </span>
              </span>
              <span className="island-layer island-live" aria-live="polite">
                <span className="island-live-label">{liveVariant === 'level' ? 'Nuevo nivel' : 'Completada'}</span>
                <span className="island-live-title">{liveTitle}</span>
              </span>
            </span>

            <ProgressRing value={progress} />
          </span>

          <span className="island-details">
            <span className="island-details-clip">
              <span className="island-details-inner">
                <span className="scrubber">
                  <span>{done}</span>
                  <span className="scrubber-track">
                    <span className="scrubber-fill" style={{ width: `${progress}%` }} />
                  </span>
                  <span>{total}</span>
                </span>
                <span className="island-stats">
                  <span className="stat">
                    <strong>{pending}</strong>
                    <span>Pendientes</span>
                  </span>
                  <span className="stat">
                    <strong>{done}</strong>
                    <span>Completadas</span>
                  </span>
                  <span className={`stat ${overdue ? 'is-alert' : ''}`}>
                    <strong>{overdue}</strong>
                    <span>Vencidas</span>
                  </span>
                </span>
              </span>
            </span>
          </span>
        </button>
    </div>
  )
}

// Título grande de la sección To-Do List
export function TasksHero({ total, pending, action }) {
  const done = total - pending
  const today = formatDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })
  const summary = `${pending} pendiente${pending === 1 ? '' : 's'} · ${done} completada${done === 1 ? '' : 's'}`
  return (
    <header className={`hero ${action ? 'hero-with-action' : ''}`}>
      <div>
        <p className="hero-date">{today}</p>
        <h1>Mis tareas</h1>
        <p className="hero-sub">{total === 0 ? 'Empieza añadiendo tu primera tarea' : summary}</p>
      </div>
      {action}
    </header>
  )
}
