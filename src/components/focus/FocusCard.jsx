import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import RollingNumber from '../streak/RollingNumber'
import Select from '../ui/Select'
import { useNow } from '../../hooks/useFocusTimer'
import { ChevronIcon, MinusIcon, PauseIcon, PlayIcon, PlusIcon, StopIcon, TimerIcon } from '../Icons'
import { MAX_MINUTES, MIN_MINUTES, PRESETS, clampMinutes, formatClock, progressAt, remainingAt } from '../../utils/focus'
import { formatMinutes, weekSummary } from '../../utils/focusLog'

const R = 104
const C = 2 * Math.PI * R

const STATUS_TEXT = {
  idle: 'Listo para empezar',
  running: 'En curso',
  paused: 'En pausa',
  finished: 'Sesión completada',
}

function Clock({ ms, className }) {
  const { m, s } = formatClock(ms)
  return (
    <span className={`focus-clock ${className ?? ''}`} aria-label={formatClock(ms).text}>
      <RollingNumber value={m} pad={2} />
      <span className="focus-colon">:</span>
      <RollingNumber value={s} pad={2} />
    </span>
  )
}

/**
 * Tarjeta Focus: compacta por defecto; al pulsarla crece hacia abajo.
 * El estado del temporizador vive fuera (useFocusTimer en App), así que abrir o cerrar
 * la tarjeta nunca lo reinicia.
 */
const KIND_LABEL = { task: 'Tarea', learning: 'Learning', routine: 'Rutina' }
const DAY_LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

// Resumen de la semana: cuánto Focus y en qué se ha invertido
function WeekFocus({ log, today }) {
  const w = useMemo(() => weekSummary(log, today), [log, today])
  const maxDay = Math.max(1, ...w.days.map((d) => d.minutes))
  const top = w.items.slice(0, 5)
  const maxItem = Math.max(1, ...top.map((i) => i.minutes))
  return (
    <div className="fw">
      <div className="fw-head">
        <span className="focus-label">Esta semana</span>
        <span className="fw-total">
          {w.total ? formatMinutes(w.total) : 'Sin sesiones todavía'}
          {w.sessions > 0 && <small> · {w.sessions} sesi{w.sessions === 1 ? 'ón' : 'ones'}</small>}
        </span>
      </div>
      <div className="fw-days" aria-hidden="true">
        {w.days.map((d, i) => (
          <span key={d.iso} className={`fw-day ${d.iso === today ? 'is-today' : ''}`}>
            <i style={{ '--v': d.minutes / maxDay }} />
            <b>{DAY_LETTERS[i]}</b>
          </span>
        ))}
      </div>
      {top.length > 0 && (
        <ul className="fw-items" aria-label="En qué has invertido el tiempo esta semana">
          {top.map((it, i) => (
            <li key={it.key} style={{ '--i': i }}>
              <div className="fw-item-row">
                <span className="fw-item-title">
                  {it.title}
                  {it.kind && <small>{KIND_LABEL[it.kind]}</small>}
                </span>
                <span className="fw-item-min">{formatMinutes(it.minutes)}</span>
              </div>
              <span className={`fw-bar k-${it.kind ?? 'free'}`}>
                <i style={{ transform: `scaleX(${it.minutes / maxItem})` }} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function FocusCard({ focus, tasks, log = [], today }) {
  const { state } = focus
  const [open, setOpen] = useState(false)
  const minutes = Math.round(state.durationMs / 60000)
  const [customOpen, setCustomOpen] = useState(() => !PRESETS.includes(minutes))

  const running = state.status === 'running'
  const locked = running || state.status === 'paused'
  // El reloj se actualiza una vez por segundo (justo al cambiar de segundo)…
  const now = useNow(running, { alignTo: state.endsAt })
  const remaining = remainingAt(state, now)

  // …y el anillo (abierta, cada fotograma) y la barra fina (cerrada, 4 veces por segundo)
  // se pintan directamente, sin volver a renderizar la tarjeta entera.
  const ringRef = useRef(null)
  const barRef = useRef(null)
  useLayoutEffect(() => {
    const paint = () => {
      const p = progressAt(state, Date.now())
      ringRef.current?.setAttribute('stroke-dashoffset', C * (1 - p))
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`
    }
    paint()
    if (!running) return
    let raf, id
    if (open) {
      const loop = () => {
        paint()
        raf = requestAnimationFrame(loop)
      }
      raf = requestAnimationFrame(loop)
    } else id = setInterval(paint, 250)
    return () => {
      cancelAnimationFrame(raf)
      clearInterval(id)
    }
  }, [state, running, open])

  const taskOptions = [
    { value: '', label: 'Sin tarea' },
    ...tasks.filter((t) => !t.completed || t.id === state.taskId).map((t) => ({ value: t.id, label: t.title })),
  ]
  // La tarea vinculada puede haberse borrado: se conserva su nombre
  if (state.taskId && !taskOptions.some((o) => o.value === state.taskId)) {
    taskOptions.push({ value: state.taskId, label: state.taskTitle ?? 'Tarea' })
  }
  // Vinculado a un learning o a un paso de rutina (empezado desde allí)
  const otherLink = state.link && state.link.kind !== 'task'
  if (otherLink) taskOptions.push({ value: '__link', label: `${state.taskTitle ?? ''} · ${KIND_LABEL[state.link.kind]}` })

  const primary = () => {
    if (state.status === 'running') focus.pause()
    else if (state.status === 'paused') focus.resume()
    else focus.start()
  }
  const primaryLabel = running ? 'Pausar' : state.status === 'paused' ? 'Reanudar' : state.status === 'finished' ? 'Nueva sesión' : 'Iniciar'

  const pickPreset = (m) => {
    setCustomOpen(false)
    focus.setMinutes(m)
  }
  const stepCustom = (delta) => focus.setMinutes(clampMinutes(minutes + delta))

  return (
    <section className={`glass focus ${open ? 'is-open' : ''}`} data-status={state.status} aria-label="Focus">
      {/* Cabecera compacta: toda la zona expande/contrae, salvo el botón de iniciar */}
      <div className="focus-head">
        <button
          type="button"
          className="focus-hit"
          aria-expanded={open}
          aria-controls="focus-panel"
          aria-label={open ? 'Contraer Focus' : 'Expandir Focus'}
          onClick={() => setOpen((v) => !v)}
        />
        <span className="focus-icon" aria-hidden="true">
          <TimerIcon />
        </span>
        <span className="focus-title">
          <span className="focus-name">Focus</span>
          <span className="focus-state">
            {STATUS_TEXT[state.status]}
            {state.taskTitle && <span className="focus-state-task"> · {state.taskTitle}</span>}
          </span>
        </span>
        <Clock ms={remaining} className="focus-mini-clock" />
        <button type="button" className={`focus-play ${running ? 'is-running' : ''}`} onClick={primary} aria-label={primaryLabel}>
          <span className="focus-play-icon">{running ? <PauseIcon /> : <PlayIcon />}</span>
        </button>
        <span className="focus-chevron" aria-hidden="true">
          <ChevronIcon />
        </span>
        <span className="focus-mini-bar" aria-hidden="true">
          <span ref={barRef} />
        </span>
      </div>

      {/* Zona desplegable */}
      <div className="focus-reveal" id="focus-panel" inert={!open}>
        <div className="focus-clip">
          <div className="focus-body">
            <div className="focus-ring f-ring" role="timer" aria-live="off">
              <svg viewBox="0 0 240 240" aria-hidden="true">
                <circle className="focus-track" cx="120" cy="120" r={R} />
                <circle ref={ringRef} className="focus-progress" cx="120" cy="120" r={R} strokeDasharray={C} />
              </svg>
              <div className="focus-center">
                <Clock ms={remaining} className="focus-big-clock" />
                <span className="focus-center-label">
                  {state.status === 'idle' ? `${minutes} min` : STATUS_TEXT[state.status]}
                </span>
                {state.taskTitle && <span className="focus-center-task">{state.taskTitle}</span>}
              </div>
            </div>

            <div className="f-item" style={{ '--i': 1 }}>
              <span className="focus-label">Duración</span>
              <div className={`focus-presets ${locked ? 'is-locked' : ''}`} role="radiogroup" aria-label="Duración">
                {PRESETS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={!customOpen && minutes === m}
                    className={`chip ${!customOpen && minutes === m ? 'is-selected' : ''}`}
                    disabled={locked}
                    onClick={() => pickPreset(m)}
                  >
                    {m} min
                  </button>
                ))}
                <button
                  type="button"
                  role="radio"
                  aria-checked={customOpen}
                  className={`chip ${customOpen ? 'is-selected' : ''}`}
                  disabled={locked}
                  onClick={() => setCustomOpen(true)}
                >
                  Personalizar
                </button>
              </div>
              <div className={`focus-custom ${customOpen ? 'is-open' : ''}`} inert={!customOpen}>
                <div className="focus-custom-clip">
                  <div className="focus-stepper">
                    <button type="button" className="icon-btn" onClick={() => stepCustom(-5)} disabled={locked || minutes <= MIN_MINUTES} aria-label="Restar 5 minutos">
                      <MinusIcon width={16} height={16} />
                    </button>
                    <label className="focus-minutes">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={MIN_MINUTES}
                        max={MAX_MINUTES}
                        value={minutes}
                        disabled={locked}
                        onChange={(e) => e.target.value !== '' && focus.setMinutes(clampMinutes(e.target.value))}
                        aria-label="Minutos"
                      />
                      <span>min</span>
                    </label>
                    <button type="button" className="icon-btn" onClick={() => stepCustom(5)} disabled={locked || minutes >= MAX_MINUTES} aria-label="Sumar 5 minutos">
                      <PlusIcon width={16} height={16} />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="f-item" style={{ '--i': 2 }}>
              <span className="focus-label">Vinculado a</span>
              <Select
                label="Vinculado a"
                value={otherLink ? '__link' : state.taskId ?? ''}
                options={taskOptions}
                onChange={(id) => id !== '__link' && focus.setTask(id || null, taskOptions.find((o) => o.value === id)?.label ?? null)}
                className="focus-task-select"
              />
            </div>

            <div className="f-item focus-controls" style={{ '--i': 3 }}>
              {locked ? (
                <>
                  <button type="button" className={`btn ${running ? 'btn-glass' : 'btn-primary'} focus-main-btn`} onClick={primary}>
                    {running ? <PauseIcon /> : <PlayIcon />}
                    {primaryLabel}
                  </button>
                  <button type="button" className="btn btn-glass focus-stop" onClick={focus.stop}>
                    <StopIcon />
                    Finalizar
                  </button>
                </>
              ) : (
                <button type="button" className="btn btn-primary focus-main-btn is-wide" onClick={primary}>
                  <PlayIcon />
                  {state.status === 'finished' ? 'Nueva sesión' : 'Iniciar sesión'}
                </button>
              )}
            </div>

            <div className="f-item" style={{ '--i': 4 }}>
              <WeekFocus log={log} today={today} />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
