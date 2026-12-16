import { useFocus } from '../../hooks/focusContext'
import { useNow } from '../../hooks/useFocusTimer'
import { formatClock, remainingAt, sameLink } from '../../utils/focus'
import { PauseIcon, PlayIcon, TimerIcon } from '../Icons'

/**
 * Botón ⏱ para empezar un Focus vinculado a algo. Si ese Focus está en marcha muestra la
 * cuenta atrás (pulsar pausa); en pausa, reanuda. Si hay otro Focus en marcha, queda desactivado.
 */
export default function FocusChip({ link, title, label = 'Focus', className = '' }) {
  const focus = useFocus()
  const state = focus?.state
  const mine = state ? sameLink(state.link, link) : false
  const running = state?.status === 'running'
  const paused = state?.status === 'paused'
  const busy = (running || paused) && !mine
  const now = useNow(mine && running, { alignTo: state?.endsAt ?? 0 })
  if (!focus) return null

  const minutes = Math.round(state.durationMs / 60000)
  const onClick = (e) => {
    e.stopPropagation()
    if (mine && running) focus.pause()
    else if (mine && paused) focus.resume()
    else if (!busy) focus.startLink(link, title)
  }
  const text = mine && (running || paused) ? formatClock(remainingAt(state, now)).text : `${label} ${minutes} min`
  const aria = mine && running ? `Pausar Focus de ${title}` : mine && paused ? `Reanudar Focus de ${title}` : busy ? 'Ya hay un Focus en marcha' : `Empezar ${minutes} minutos de Focus con ${title}`

  return (
    <button
      type="button"
      className={`focus-chip ${mine && running ? 'is-running' : ''} ${mine && paused ? 'is-paused' : ''} ${className}`}
      onClick={onClick}
      onKeyDown={(e) => e.stopPropagation()}
      disabled={busy}
      aria-label={aria}
      title={busy ? 'Ya hay un Focus en marcha' : undefined}
    >
      {mine && running ? <PauseIcon width={13} height={13} /> : mine && paused ? <PlayIcon width={13} height={13} /> : <TimerIcon width={14} height={14} />}
      <span>{text}</span>
    </button>
  )
}

/** "⏱ 4 h 30 min" dedicados a algo (no se muestra si aún no hay tiempo) */
export function FocusTime({ minutes, className = '' }) {
  if (!minutes) return null
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  const text = minutes < 60 ? `${minutes} min` : m ? `${h} h ${m} min` : `${h} h`
  return (
    <span className={`focus-time ${className}`} title="Tiempo de Focus dedicado">
      <TimerIcon width={12} height={12} />
      {text}
    </span>
  )
}
