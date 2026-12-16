// Rutinas — lógica pura (sin React).
//
// Datos (localStorage, sincronizados con Supabase):
//   todo.routines     → [{ id, name, icon, color, days: [0-6], steps: [{ id, title }], createdAt, updatedAt, archivedAt }]
//                        days usa getDay(): 0 = domingo … 6 = sábado
//   todo.routines.log → { [routineId]: { 'AAAA-MM-DD': { steps: [stepId…], done: bool } } }
// Solo se marca el día de hoy. Un día cuenta como completado cuando se marcan todos los pasos.
// La racha solo tiene en cuenta los días en los que toca la rutina.

import { addDays, parseISO, toISO } from './dates'
import { HABIT_COLORS, HABIT_ICONS, cleanName } from './habits'

export const MAX_ROUTINES = 30
export const MAX_NAME = 40
export const MAX_STEPS = 20
export const MAX_STEP = 60

// Orden de la semana en la interfaz (lunes primero) con su número de getDay()
export const WEEK = [
  { day: 1, short: 'L', name: 'lunes' },
  { day: 2, short: 'M', name: 'martes' },
  { day: 3, short: 'X', name: 'miércoles' },
  { day: 4, short: 'J', name: 'jueves' },
  { day: 5, short: 'V', name: 'viernes' },
  { day: 6, short: 'S', name: 'sábado' },
  { day: 0, short: 'D', name: 'domingo' },
]
export const DAY_PRESETS = [
  { label: 'Todos los días', days: [0, 1, 2, 3, 4, 5, 6] },
  { label: 'Entre semana', days: [1, 2, 3, 4, 5] },
  { label: 'Fin de semana', days: [0, 6] },
]

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/
const localDay = (ts) => {
  const d = new Date(ts)
  return Number.isNaN(d.getTime()) ? null : toISO(d)
}
const sortDays = (days) => [...new Set(days)].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))

export const stepId = () => crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

/** Texto de los días: "Todos los días", "Entre semana", "Fin de semana" o "L · X · V" */
export function daysLabel(days) {
  const d = sortDays(days ?? [])
  const preset = DAY_PRESETS.find((p) => p.days.length === d.length && p.days.every((x) => d.includes(x)))
  if (preset) return preset.label
  return WEEK.filter((w) => d.includes(w.day)).map((w) => w.short).join(' · ')
}

/** Valida los datos del formulario. Devuelve { ok, value, error }. */
export function validateRoutineInput(input) {
  const name = cleanName(input?.name)
  if (!name) return { ok: false, error: 'Ponle un nombre a tu rutina' }
  if (name.length > MAX_NAME) return { ok: false, error: `Máximo ${MAX_NAME} caracteres` }
  const steps = (Array.isArray(input?.steps) ? input.steps : [])
    .map((s) => ({ id: typeof s?.id === 'string' && s.id ? s.id : stepId(), title: cleanName(s?.title).slice(0, MAX_STEP) }))
    .filter((s) => s.title)
  if (!steps.length) return { ok: false, error: 'Añade al menos un paso' }
  if (steps.length > MAX_STEPS) return { ok: false, error: `Máximo ${MAX_STEPS} pasos` }
  const days = sortDays(Array.isArray(input?.days) ? input.days : [])
  if (!days.length) return { ok: false, error: 'Elige al menos un día' }
  const icon = HABIT_ICONS.includes(input?.icon) ? input.icon : 'sun'
  const color = HABIT_COLORS.includes(input?.color) ? input.color : HABIT_COLORS[2]
  return { ok: true, value: { name, icon, color, days, steps } }
}

/** Filtra rutinas guardadas con formato inválido (datos corruptos no rompen la app) */
export function sanitizeRoutines(list) {
  if (!Array.isArray(list)) return []
  const seen = new Set()
  const out = []
  for (const r of list) {
    if (!r || typeof r.id !== 'string' || seen.has(r.id) || !cleanName(r.name) || !localDay(r.createdAt)) continue
    const steps = (Array.isArray(r.steps) ? r.steps : []).filter((s) => s && typeof s.id === 'string' && cleanName(s.title))
    const days = sortDays(Array.isArray(r.days) ? r.days : [])
    if (!steps.length || !days.length) continue
    seen.add(r.id)
    out.push({ ...r, steps, days })
  }
  return out
}

export function sanitizeRoutineLog(log) {
  if (!log || typeof log !== 'object' || Array.isArray(log)) return {}
  const out = {}
  for (const [id, days] of Object.entries(log)) {
    if (!days || typeof days !== 'object' || Array.isArray(days)) continue
    const clean = {}
    for (const [day, v] of Object.entries(days)) {
      if (!ISO_RE.test(day) || !v || typeof v !== 'object') continue
      const steps = Array.isArray(v.steps) ? [...new Set(v.steps.filter((s) => typeof s === 'string'))] : []
      if (steps.length || v.done) clean[day] = { steps, done: Boolean(v.done) }
    }
    out[id] = clean
  }
  return out
}

export const createdDay = (r) => localDay(r.createdAt)
export const isScheduled = (routine, iso) => routine.days.includes(parseISO(iso).getDay())

/**
 * Marca o desmarca un paso hoy. Devuelve el nuevo registro del día y si la rutina
 * acaba de completarse (completed) o de dejar de estarlo (reopened).
 */
export function toggleStep(routine, entry, id) {
  const valid = new Set(routine.steps.map((s) => s.id))
  const checked = new Set((entry?.steps ?? []).filter((s) => valid.has(s)))
  if (!valid.has(id)) return { entry: entry ?? null, completed: false, reopened: false }
  if (checked.has(id)) checked.delete(id)
  else checked.add(id)
  const wasDone = Boolean(entry?.done)
  const done = routine.steps.every((s) => checked.has(s.id))
  const steps = routine.steps.filter((s) => checked.has(s.id)).map((s) => s.id) // en el orden de la rutina
  return { entry: steps.length || done ? { steps, done } : null, completed: done && !wasDone, reopened: wasDone && !done }
}

/** Progreso de hoy: pasos hechos, total y el siguiente pendiente (en orden) */
export function dayProgress(routine, entry) {
  const checked = new Set(entry?.steps ?? [])
  const done = routine.steps.filter((s) => checked.has(s.id)).length
  const next = routine.steps.find((s) => !checked.has(s.id)) ?? null
  return { done, total: routine.steps.length, next, complete: Boolean(entry?.done) }
}

// Días en los que tocaba la rutina, del más reciente al más antiguo (hasta su creación)
function* scheduledBackwards(routine, fromISO) {
  const start = createdDay(routine)
  for (let d = parseISO(fromISO), i = 0; start && toISO(d) >= start && i < 3700; d = addDays(d, -1), i++) {
    const iso = toISO(d)
    if (isScheduled(routine, iso)) yield iso
  }
}

/**
 * Estadísticas con los días que tocaba la rutina.
 * - Racha actual: días programados seguidos completados. Hoy, si aún no está hecha, no la rompe.
 * - Cumplimiento: completados / días programados transcurridos (hoy solo cuenta si ya está hecha).
 */
export function routineStats(routine, days = {}, today) {
  const isDone = (iso) => Boolean(days[iso]?.done)
  const doneToday = isDone(today)
  const scheduledToday = isScheduled(routine, today)

  let current = 0
  for (const iso of scheduledBackwards(routine, today)) {
    if (isDone(iso)) current++
    else if (iso === today) continue
    else break
  }

  let best = 0
  let run = 0
  let scheduled = 0
  let total = 0
  const list = [...scheduledBackwards(routine, today)].reverse()
  for (const iso of list) {
    if (iso === today && !doneToday) continue
    scheduled++
    if (isDone(iso)) {
      total++
      run++
      best = Math.max(best, run)
    } else run = 0
  }
  return { doneToday, scheduledToday, current, best: Math.max(best, current), total, rate: scheduled ? Math.round((total / scheduled) * 100) : null }
}

/** Próximo día (a partir de mañana) en que toca la rutina */
export function nextScheduled(routine, today) {
  for (let i = 1; i <= 7; i++) {
    const d = addDays(parseISO(today), i)
    if (routine.days.includes(d.getDay())) return { iso: toISO(d), inDays: i, name: WEEK.find((w) => w.day === d.getDay()).name }
  }
  return null
}

/** Estado de cada día para el calendario de historial (mismos estados que el de hábitos + 'off') */
export function routineCellStatus(routine, days, today) {
  const start = createdDay(routine)
  return (iso) => {
    if (iso > today) return 'future'
    if (days[iso]?.done) return 'done'
    if (!start || iso < start) return 'before'
    if (!isScheduled(routine, iso)) return 'off'
    if (iso === today) return 'today'
    return 'missed'
  }
}
