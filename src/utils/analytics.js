// Productivity Analytics — cálculo puro (sin React), probado aparte.
//
// Fuente de datos: los registros reales de la app, sin almacenamiento paralelo.
//   Tasks  → tareas de useTasks (createdAt, dueDate, completed, completedAt)
//            + el registro de rachas (completadas por día), para no perder las
//              tareas completadas que luego se borran
//   Habits → la app aún no tiene hábitos; el cálculo admite registros con la
//            misma forma { id, day, done } para cuando existan.
//
// Métrica: porcentaje de cumplimiento ACUMULADO dentro del periodo
// (completadas / previstas × 100 desde el inicio del periodo hasta cada punto).

import { addDays, parseISO, toISO } from './dates'
import { weekDays } from './streak'
import { formatDate } from './format'

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/
const DAY_LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const MONTH_LETTERS = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']

// Fecha local (AAAA-MM-DD) de una marca de tiempo; null si no es válida
const localDay = (ts) => {
  if (!ts) return null
  const d = new Date(ts)
  return Number.isNaN(d.getTime()) ? null : toISO(d)
}

/**
 * Convierte tareas en registros { id, day, done }.
 * - Día previsto: fecha límite; si no tiene, el día en que se creó.
 * - Si se completó antes de su día previsto, cuenta el día en que se completó.
 * - Las tareas futuras no cuentan como pendientes.
 * - Una tarea de hoy sin completar no cuenta como fallo: el día no ha terminado.
 * - Sin duplicados (una entrada por id).
 */
export function taskRecords(tasks, today, completionLog = {}) {
  const byId = new Map()
  const doneByDay = {}
  for (const t of Array.isArray(tasks) ? tasks : []) {
    if (!t || t.id == null || byId.has(t.id)) continue
    const due = typeof t.dueDate === 'string' && ISO_RE.test(t.dueDate) ? t.dueDate : null
    const doneDay = t.completed ? localDay(t.completedAt) : null
    let day = due ?? localDay(t.createdAt)
    if (doneDay && (!day || doneDay < day)) day = doneDay
    if (!day || day > today) continue
    if (!t.completed && day === today) continue
    byId.set(t.id, { id: t.id, day, done: Boolean(t.completed) })
    if (doneDay) doneByDay[doneDay] = (doneByDay[doneDay] ?? 0) + 1
  }
  // Tareas completadas que ya no están en la lista (se borraron): el registro de rachas
  // guarda cuántas se completaron cada día, así que siguen contando como hechas.
  const out = [...byId.values()]
  for (const [day, n] of Object.entries(completionLog && typeof completionLog === 'object' ? completionLog : {})) {
    if (!ISO_RE.test(day) || day > today) continue
    const missing = Math.floor(Number(n) || 0) - (doneByDay[day] ?? 0)
    for (let i = 0; i < missing; i++) out.push({ id: `log:${day}:${i}`, day, done: true })
  }
  return out
}

// Valida registros externos (hábitos) con la misma forma
export function sanitizeRecords(records, today) {
  const byId = new Map()
  for (const r of Array.isArray(records) ? records : []) {
    if (!r || r.id == null || typeof r.day !== 'string' || !ISO_RE.test(r.day)) continue
    if (r.day > today || (!r.done && r.day === today)) continue
    const key = `${r.id}|${r.day}`
    if (!byId.has(key)) byId.set(key, { id: r.id, day: r.day, done: Boolean(r.done) })
  }
  return [...byId.values()]
}

/** Intervalos (buckets) de un periodo. offset 0 = actual, -1 = anterior. */
export function periodBuckets(period, today, offset = 0) {
  const t = parseISO(today)

  if (period === 'weekly') {
    return weekDays(today, offset).map((iso, i) => ({
      key: iso,
      start: iso,
      end: iso,
      tick: DAY_LETTERS[i],
      label: formatDate(parseISO(iso), { weekday: 'short', day: 'numeric', month: 'short' }),
    }))
  }

  if (period === 'monthly') {
    const first = new Date(t.getFullYear(), t.getMonth() + offset, 1)
    const n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
    return Array.from({ length: n }, (_, i) => {
      const iso = toISO(addDays(first, i))
      return {
        key: iso,
        start: iso,
        end: iso,
        tick: String(i + 1),
        label: formatDate(parseISO(iso), { weekday: 'short', day: 'numeric', month: 'short' }),
      }
    })
  }

  // yearly: 12 meses
  const year = t.getFullYear() + offset
  return Array.from({ length: 12 }, (_, m) => {
    const start = new Date(year, m, 1)
    const end = new Date(year, m + 1, 0)
    return {
      key: toISO(start).slice(0, 7),
      start: toISO(start),
      end: toISO(end),
      tick: MONTH_LETTERS[m],
      label: formatDate(start, { month: 'long', year: 'numeric' }),
    }
  })
}

/** Serie acumulada de una categoría sobre unos buckets. */
export function buildSeries(records, buckets, today) {
  const n = buckets.length
  const planned = new Array(n).fill(0)
  const done = new Array(n).fill(0)
  const yearly = buckets[0] && buckets[0].key.length === 7
  const index = new Map(buckets.map((b, i) => [b.key, i]))

  for (const r of records) {
    const i = index.get(yearly ? r.day.slice(0, 7) : r.day)
    if (i === undefined) continue
    planned[i]++
    if (r.done) done[i]++
  }

  let p = 0
  let d = 0
  const values = []
  const cumPlanned = []
  const cumDone = []
  buckets.forEach((b, i) => {
    if (b.start > today) {
      // El futuro no se dibuja
      values.push(null)
      cumPlanned.push(null)
      cumDone.push(null)
      return
    }
    p += planned[i]
    d += done[i]
    cumPlanned.push(p)
    cumDone.push(d)
    values.push(p > 0 ? (d / p) * 100 : null) // sin datos → sin punto (nunca dividir entre 0)
  })

  return { values, cumPlanned, cumDone, total: p }
}

const mean = (xs) => {
  const v = xs.filter((x) => x != null)
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
}

// Overall: media equilibrada de categorías (mismo peso), ignorando las que no tienen dato
function combine(seriesList) {
  const n = seriesList[0].values.length
  const values = []
  const cumPlanned = []
  for (let i = 0; i < n; i++) {
    values.push(mean(seriesList.map((s) => s.values[i])))
    const ps = seriesList.map((s) => s.cumPlanned[i]).filter((x) => x != null)
    cumPlanned.push(ps.length ? ps.reduce((a, b) => a + b, 0) : null)
  }
  return { values, cumPlanned, total: seriesList.reduce((a, s) => a + s.total, 0) }
}

const lastIndex = (values, upTo = values.length - 1) => {
  for (let i = Math.min(upTo, values.length - 1); i >= 0; i--) if (values[i] != null) return i
  return -1
}

/**
 * Valor actual, comparación con el periodo anterior en el mismo punto y tendencia.
 * Umbrales con zona muerta para que pequeñas oscilaciones no cambien el color.
 */
export function summarize(current, previous) {
  const i = lastIndex(current.values)
  if (i < 0) return { index: -1, value: null, prevValue: null, diff: null, trend: 'none', tone: 'lime' }

  const value = current.values[i]
  const j = lastIndex(previous.values, i)
  const prevValue = j >= 0 ? previous.values[j] : null
  const enough = (current.cumPlanned[i] ?? 0) >= 3 && j >= 0 && (previous.cumPlanned[j] ?? 0) >= 3

  if (!enough || prevValue == null) {
    return { index: i, value, prevValue, diff: null, trend: 'none', tone: 'lime' }
  }

  const diff = value - prevValue
  let trend = 'stable'
  if (diff >= 3) trend = 'up'
  else if (diff <= -12) trend = 'down'

  let tone = 'yellow'
  if (trend === 'up' || (trend === 'stable' && value >= 80 && diff > -3)) tone = 'lime'
  if (trend === 'down') tone = 'red'

  return { index: i, value, prevValue, diff, trend, tone }
}

/** Todo lo que necesita el gráfico para un periodo y un modo. */
export function productivity({ tasks, taskLog = {}, habits = [], period, mode, today }) {
  const cur = periodBuckets(period, today, 0)
  const prev = periodBuckets(period, today, -1)

  const sources = {
    tasks: taskRecords(tasks, today, taskLog),
    habits: sanitizeRecords(habits, today),
  }
  const series = (recs) => ({ current: buildSeries(recs, cur, today), previous: buildSeries(recs, prev, today) })
  const byCat = { tasks: series(sources.tasks), habits: series(sources.habits) }

  const hasHabits = sources.habits.length > 0
  const hasTasks = sources.tasks.length > 0

  let current
  let previous
  if (mode === 'overall') {
    const cats = [byCat.tasks, byCat.habits]
    current = combine(cats.map((c) => c.current))
    previous = combine(cats.map((c) => c.previous))
  } else {
    current = byCat[mode].current
    previous = byCat[mode].previous
  }

  const categoryAvailable = mode === 'habits' ? hasHabits : mode === 'tasks' ? hasTasks : hasTasks || hasHabits

  return {
    buckets: cur,
    prevBuckets: prev,
    current,
    previous,
    byCat,
    summary: summarize(current, previous),
    categoryAvailable,
    hasHabits,
    hasTasks,
    hasCurrentData: current.values.some((v) => v != null),
    hasPreviousData: previous.values.some((v) => v != null),
  }
}
