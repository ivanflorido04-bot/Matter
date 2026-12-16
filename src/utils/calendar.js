// Calendario de tareas — lógica pura (sin React).
// Construye el mes visible con las tareas de cada día, las próximas fechas de las tareas
// que se repiten (previstas, aún no creadas) y la carga de cada semana.

import { monthCells, parseISO } from './dates'
import { nextDueDate, normalizeRepeat } from './recurrence'
import { formatDate } from './format'

const PRIORITY = { high: 0, medium: 1, low: 2 }

const byPriority = (a, b) =>
  Number(a.task.completed) - Number(b.task.completed) ||
  (PRIORITY[a.task.priority] ?? 1) - (PRIORITY[b.task.priority] ?? 1) ||
  a.task.title.localeCompare(b.task.title)

/** Título del mes: "Diciembre 2026" */
export function monthTitle(year, month) {
  const t = formatDate(new Date(year, month, 1), { month: 'long', year: 'numeric' })
  return t.charAt(0).toUpperCase() + t.slice(1).replace(' de ', ' ')
}

/**
 * Mes visible.
 * - weeks: semanas (lunes a domingo); se omite la 6.ª si es entera del mes siguiente.
 * - Cada día: tareas reales (items) y repeticiones previstas (projected).
 * - load: tareas pendientes de la semana (reales + previstas), para ver lo cargada que va.
 */
export function buildMonth(year, month, tasks, today) {
  const cells = monthCells(new Date(year, month, 1))
  const first = cells[0].iso
  const last = cells[cells.length - 1].iso
  const byDay = new Map(cells.map((c) => [c.iso, { items: [], projected: [] }]))
  let undated = 0

  for (const task of Array.isArray(tasks) ? tasks : []) {
    if (!task?.dueDate) {
      if (!task?.completed) undated++
      continue
    }
    const slot = byDay.get(task.dueDate)
    if (slot) slot.items.push({ task, overdue: !task.completed && task.dueDate < today })
    // Próximas repeticiones de una tarea pendiente (desde la siguiente a su fecha, sin pasado)
    const repeat = normalizeRepeat(task.repeat)
    if (repeat && !task.completed) {
      let d = task.dueDate
      for (let i = 0; i < 62; i++) {
        d = nextDueDate(repeat, d, d)
        if (!d || d > last) break
        if (d < first || d < today) continue
        byDay.get(d)?.projected.push({ task })
      }
    }
  }

  let weeks = Array.from({ length: 6 }, (_, w) => {
    const days = cells.slice(w * 7, w * 7 + 7).map((c) => {
      const slot = byDay.get(c.iso)
      slot.items.sort(byPriority)
      return {
        iso: c.iso,
        day: c.date.getDate(),
        outside: c.outside,
        isToday: c.iso === today,
        isPast: c.iso < today,
        items: slot.items,
        projected: slot.projected,
        pending: slot.items.filter((x) => !x.task.completed).length + slot.projected.length,
        overdue: slot.items.some((x) => x.overdue),
      }
    })
    return { days, load: days.reduce((n, d) => n + d.pending, 0) }
  })
  // Fuera las semanas que son enteras del mes siguiente (meses de 4 o 5 semanas)
  while (weeks.length > 4 && weeks[weeks.length - 1].days.every((d) => d.outside)) weeks = weeks.slice(0, -1)
  const maxLoad = Math.max(1, ...weeks.map((w) => w.load))
  return { title: monthTitle(year, month), weeks, maxLoad, undated }
}

/** Texto del día seleccionado: "Hoy", "Mañana", "Ayer" o "Viernes, 18 de diciembre" */
export function dayTitle(iso, today) {
  const diff = Math.round((parseISO(iso) - parseISO(today)) / 86400000)
  if (diff === 0) return 'Hoy'
  if (diff === 1) return 'Mañana'
  if (diff === -1) return 'Ayer'
  const t = formatDate(parseISO(iso), { weekday: 'long', day: 'numeric', month: 'long' })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** Mes siguiente/anterior: { year, month } */
export const shiftMonth = ({ year, month }, n) => {
  const d = new Date(year, month + n, 1)
  return { year: d.getFullYear(), month: d.getMonth() }
}
