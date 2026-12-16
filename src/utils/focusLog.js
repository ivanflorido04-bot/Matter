// Registro de sesiones de Focus — lógica pura (sin React).
// todo.focus.log → [{ id, at, minutes, kind, ref, title, complete }]
//   kind: 'task' | 'learning' | 'routine' | null (sin vincular) · ref: id de lo vinculado
//   at: cuándo terminó · complete: false si se finalizó antes de tiempo (cuenta el tiempo real)

import { startOfWeek, toISO, addDays, parseISO } from './dates'

export const MAX_SESSIONS = 3000
const KINDS = ['task', 'learning', 'routine']

const uid = () => crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
const localDay = (ts) => {
  const d = new Date(ts)
  return Number.isNaN(d.getTime()) ? null : toISO(d)
}

/** Sesión a partir del estado del temporizador al terminar o finalizar */
export function sessionFrom(state, ms, complete, now = new Date()) {
  const link = state.link && KINDS.includes(state.link.kind) ? state.link : null
  return {
    id: uid(),
    at: now.toISOString(),
    minutes: Math.max(1, Math.round(ms / 60000)),
    kind: link?.kind ?? null,
    ref: link?.id ?? null,
    title: state.taskTitle ?? null,
    complete: Boolean(complete),
  }
}

export function addSession(log, entry) {
  const list = Array.isArray(log) ? log : []
  const next = [...list, entry]
  return next.length > MAX_SESSIONS ? next.slice(next.length - MAX_SESSIONS) : next
}

export function sanitizeLog(log) {
  if (!Array.isArray(log)) return []
  return log.filter((e) => e && typeof e.id === 'string' && localDay(e.at) && Number(e.minutes) > 0)
}

/** Minutos totales dedicados a algo (p. ej. un learning) */
export function minutesFor(log, kind, ref) {
  let m = 0
  for (const e of log) if (e.kind === kind && e.ref === ref) m += e.minutes
  return m
}

/** Mapa ref → minutos para un tipo (para pintar muchas tarjetas de una vez) */
export function minutesByRef(log, kind) {
  const map = new Map()
  for (const e of log) if (e.kind === kind && e.ref) map.set(e.ref, (map.get(e.ref) ?? 0) + e.minutes)
  return map
}

/**
 * Resumen de la semana (lunes a domingo) que contiene `today`:
 * total, sesiones, minutos por día y en qué se ha invertido (de más a menos).
 */
export function weekSummary(log, today) {
  const start = toISO(startOfWeek(parseISO(today)))
  const end = toISO(addDays(parseISO(start), 6))
  const days = Array.from({ length: 7 }, (_, i) => ({ iso: toISO(addDays(parseISO(start), i)), minutes: 0 }))
  const items = new Map()
  let total = 0
  let sessions = 0
  for (const e of log) {
    const day = localDay(e.at)
    if (!day || day < start || day > end) continue
    total += e.minutes
    sessions++
    days.find((d) => d.iso === day).minutes += e.minutes
    const key = e.kind && e.ref ? `${e.kind}:${e.ref}` : 'free'
    const it = items.get(key) ?? { key, kind: e.kind && e.ref ? e.kind : null, ref: e.ref ?? null, title: e.kind && e.ref ? e.title : 'Sin vincular', minutes: 0 }
    it.minutes += e.minutes
    if (e.title && it.kind) it.title = e.title // el título más reciente
    items.set(key, it)
  }
  return { start, end, total, sessions, days, items: [...items.values()].sort((a, b) => b.minutes - a.minutes) }
}

/** "45 min", "1 h 20 min", "3 h" */
export function formatMinutes(m) {
  const n = Math.round(m)
  if (n < 60) return `${n} min`
  const h = Math.floor(n / 60)
  const r = n % 60
  return r ? `${h} h ${r} min` : `${h} h`
}
