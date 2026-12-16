// Subtareas: checklist dentro de una tarea. Funciones puras (sin React).
// task.subtasks → [{ id, title, done }] (opcional; sin subtareas el campo no existe)

export const MAX_SUBTASKS = 30
export const MAX_SUBTASK = 80

const uid = () => crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
const clean = (t) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_SUBTASK)
const cap = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t)

export const listOf = (task) => (Array.isArray(task?.subtasks) ? task.subtasks : [])

export function progress(task) {
  const list = listOf(task)
  const done = list.filter((s) => s.done).length
  return { done, total: list.length, all: list.length > 0 && done === list.length }
}

export function makeSubtasks(titles) {
  return titles.map(clean).filter(Boolean).slice(0, MAX_SUBTASKS).map((title) => ({ id: uid(), title: cap(title), done: false }))
}

export function addSubtask(list, title) {
  const t = clean(title)
  if (!t || list.length >= MAX_SUBTASKS) return list
  return [...list, { id: uid(), title: cap(t), done: false }]
}
export const toggleSubtask = (list, id) => list.map((s) => (s.id === id ? { ...s, done: !s.done } : s))
export const removeSubtask = (list, id) => list.filter((s) => s.id !== id)
export const renameSubtask = (list, id, title) => {
  const t = clean(title)
  return t ? list.map((s) => (s.id === id ? { ...s, title: t } : s)) : list
}
/** Copia para la siguiente repetición: mismas subtareas, sin marcar */
export const resetSubtasks = (list) => list.map((s) => ({ id: uid(), title: s.title, done: false }))

/**
 * "Preparar examen: tema 1, tema 2 y tema 3" → { title: 'Preparar examen', items: ['Tema 1', 'Tema 2', 'Tema 3'] }
 * Solo si tras los dos puntos hay al menos dos elementos cortos. Si no, null.
 */
export function splitList(text) {
  const m = String(text ?? '').match(/^(.{2,}?)\s*:\s*(.+)$/)
  if (!m) return null
  const items = m[2]
    .split(/\s*[,;]\s*|\s+y\s+(?=[^,;]*$)/)
    .map((s) => s.replace(/^(?:y|e)\s+/i, '').trim())
    .filter(Boolean)
  if (items.length < 2 || items.some((s) => s.length > MAX_SUBTASK)) return null
  return { title: cap(m[1].trim()), items: items.map(cap) }
}
