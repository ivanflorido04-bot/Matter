// Focus Timer — lógica pura (sin React).
//
// El temporizador guarda el instante en que termina (endsAt), no una cuenta atrás en memoria:
// el tiempo restante se calcula siempre con el reloj real, así que es exacto aunque la tarjeta
// esté cerrada, la pestaña en segundo plano, el móvil bloqueado o la página recargada.

export const PRESETS = [15, 25, 45, 60]
export const MIN_MINUTES = 1
export const MAX_MINUTES = 180
const MIN = 60_000

export const IDLE = {
  status: 'idle', // idle | running | paused | finished
  durationMs: 25 * MIN,
  endsAt: null, // ms (cuando está en marcha)
  remainingMs: null, // ms (cuando está en pausa)
  taskId: null,
  taskTitle: null, // título de lo vinculado (tarea, learning o paso de rutina)
  link: null, // { kind: 'task' | 'learning' | 'routine', id, routineId?, stepId? }
}

const KINDS = ['task', 'learning', 'routine']
const str = (v) => (typeof v === 'string' && v ? v : null)
export function sanitizeLink(l) {
  if (!l || typeof l !== 'object' || !KINDS.includes(l.kind) || !str(l.id)) return null
  const out = { kind: l.kind, id: l.id }
  if (l.kind === 'routine') {
    if (!str(l.routineId) || !str(l.stepId)) return null
    out.routineId = l.routineId
    out.stepId = l.stepId
  }
  return out
}
/** ¿Este temporizador está vinculado a esto? */
export const sameLink = (a, b) => Boolean(a && b && a.kind === b.kind && a.id === b.id)

export const clampMinutes = (m) => Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, Math.round(Number(m) || 0)))

const num = (v) => typeof v === 'number' && Number.isFinite(v)

/** Valida el estado guardado; si está corrupto, vuelve al estado inicial. */
export function sanitizeFocus(s) {
  if (!s || typeof s !== 'object') return IDLE
  const status = ['idle', 'running', 'paused', 'finished'].includes(s.status) ? s.status : 'idle'
  const durationMs = num(s.durationMs) ? clampMinutes(s.durationMs / MIN) * MIN : IDLE.durationMs
  const base = {
    ...IDLE,
    durationMs,
    taskId: typeof s.taskId === 'string' ? s.taskId : null,
    taskTitle: typeof s.taskTitle === 'string' ? s.taskTitle.slice(0, 200) : null,
    link: sanitizeLink(s.link) ?? (typeof s.taskId === 'string' ? { kind: 'task', id: s.taskId } : null),
  }
  if (status === 'running' && num(s.endsAt)) return { ...base, status, endsAt: s.endsAt }
  if (status === 'paused' && num(s.remainingMs)) return { ...base, status, remainingMs: Math.min(Math.max(0, s.remainingMs), durationMs) }
  if (status === 'finished') return { ...base, status }
  return base
}

/** Tiempo restante en ms en el instante `now` */
export function remainingAt(s, now) {
  if (s.status === 'running') return Math.max(0, s.endsAt - now)
  if (s.status === 'paused') return s.remainingMs
  if (s.status === 'finished') return 0
  return s.durationMs
}

/** Progreso de 0 a 1 */
export const progressAt = (s, now) => (s.durationMs > 0 ? 1 - remainingAt(s, now) / s.durationMs : 0)

// Transiciones (puras): cada una devuelve el nuevo estado
export const actions = {
  setMinutes: (s, m) => (s.status === 'idle' || s.status === 'finished' ? { ...s, status: 'idle', durationMs: clampMinutes(m) * MIN } : s),
  setTask: (s, id, title) => ({ ...s, taskId: id, taskTitle: id ? title : null, link: id ? { kind: 'task', id } : null }),
  // Vincula cualquier cosa (tarea, learning o paso de rutina)
  setLink: (s, link, title) => {
    const l = sanitizeLink(link)
    return { ...s, link: l, taskId: l?.kind === 'task' ? l.id : null, taskTitle: l ? title ?? null : null }
  },
  start: (s, now) => (s.status === 'idle' || s.status === 'finished' ? { ...s, status: 'running', endsAt: now + s.durationMs, remainingMs: null } : s),
  pause: (s, now) => (s.status === 'running' ? { ...s, status: 'paused', remainingMs: Math.max(0, s.endsAt - now), endsAt: null } : s),
  resume: (s, now) => (s.status === 'paused' ? { ...s, status: 'running', endsAt: now + s.remainingMs, remainingMs: null } : s),
  stop: (s) => ({ ...s, status: 'idle', endsAt: null, remainingMs: null }),
  finish: (s) => ({ ...s, status: 'finished', endsAt: null, remainingMs: null }),
}

/** "24:05" */
export function formatClock(ms) {
  const total = Math.ceil(ms / 1000)
  const m = Math.floor(total / 60)
  const sec = total % 60
  return { m, s: sec, text: `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` }
}
