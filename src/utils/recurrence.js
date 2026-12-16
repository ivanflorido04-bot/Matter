import { addDays, parseISO, toISO } from './dates'
import { listOf, resetSubtasks } from './subtasks'

/**
 * Tareas que se repiten.
 * Al completar una tarea con repetición, se queda completada (cuenta para Coins, racha y
 * estadísticas) y se crea la siguiente con la próxima fecha. Funciones puras, sin React.
 */
export const REPEAT_OPTIONS = [
  { value: 'none', label: 'No se repite' },
  { value: 'daily', label: 'Cada día' },
  { value: 'weekdays', label: 'Entre semana' },
  { value: 'weekly', label: 'Cada semana' },
]

const SHORT = { daily: 'Cada día', weekdays: 'Lun–vie', weekly: 'Cada semana' }
export const repeatLabel = (repeat) => SHORT[repeat] ?? null

/** Normaliza lo que llega del formulario: 'none' o valores desconocidos → null */
export const normalizeRepeat = (repeat) => (SHORT[repeat] ? repeat : null)

function step(repeat, date) {
  if (repeat === 'weekly') return addDays(date, 7)
  let d = addDays(date, 1)
  if (repeat === 'weekdays') while (d.getDay() === 0 || d.getDay() === 6) d = addDays(d, 1)
  return d
}

/**
 * Próxima fecha a partir de la fecha límite (o de hoy si no tenía).
 * Nunca cae en el pasado ni hoy: si la tarea estaba vencida, salta a la siguiente fecha futura
 * (como Recordatorios de Apple o Todoist).
 */
export function nextDueDate(repeat, dueDate, today) {
  if (!SHORT[repeat]) return null
  let d = step(repeat, parseISO(dueDate ?? today))
  for (let i = 0; i < 400 && toISO(d) <= today; i++) d = step(repeat, d)
  return toISO(d)
}

// Datos que, si no se han tocado, significan que la siguiente tarea sigue tal cual se creó
const sameAsSpawned = (next, from) =>
  !next.completed && next.title === from.title && next.category === from.category && next.priority === from.priority && next.repeat === from.repeat

/**
 * Marca o desmarca una tarea; si se repite, crea (o retira) la siguiente.
 * El id de cada repetición es fijo (serie@fecha): completar la misma en dos dispositivos
 * sin conexión no la duplica al sincronizar.
 */
export function toggleWithRepeat(tasks, id, now = new Date()) {
  const task = tasks.find((t) => t.id === id)
  if (!task) return tasks
  const today = toISO(now)

  if (!task.completed) {
    const done = { ...task, completed: true, completedAt: now.toISOString() }
    const repeat = normalizeRepeat(task.repeat)
    if (!repeat) return tasks.map((t) => (t.id === id ? done : t))
    const seriesId = task.seriesId ?? task.id
    const due = nextDueDate(repeat, task.dueDate, today)
    const nextId = `${seriesId}@${due}`
    done.nextId = nextId
    const rest = tasks.map((t) => (t.id === id ? done : t))
    if (tasks.some((t) => t.id === nextId)) return rest
    const next = {
      id: nextId,
      seriesId,
      title: task.title,
      category: task.category,
      priority: task.priority,
      repeat,
      dueDate: due,
      completed: false,
      completedAt: null,
      createdAt: now.toISOString(),
    }
    // Las subtareas se copian sin marcar para la siguiente vez
    if (listOf(task).length) next.subtasks = resetSubtasks(listOf(task))
    return [next, ...rest]
  }

  // Desmarcar: si la siguiente no se ha tocado, se retira (fue un toque por error)
  const next = task.nextId ? tasks.find((t) => t.id === task.nextId) : null
  const undone = { ...task, completed: false, completedAt: null }
  const removeNext = next && sameAsSpawned(next, task)
  if (removeNext || !next) delete undone.nextId
  return tasks.filter((t) => !(removeNext && t.id === next.id)).map((t) => (t.id === id ? undone : t))
}
