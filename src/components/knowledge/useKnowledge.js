import { useCallback, useEffect, useState } from 'react'
import { useLocalStorage } from '../../hooks/useLocalStorage'

// Datos de Knowledge Hub: una colección por pestaña, guardada en localStorage.
//   knowledge.notes    → { id, title, body (HTML), tag, color, pinned, createdAt, updatedAt }
//   knowledge.learning → { id, name, description, area, status, pinned, steps[], notes (HTML), createdAt, updatedAt }

export const uid = () => crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
const now = () => new Date().toISOString()

function useCollection(key) {
  const [stored, setItems] = useLocalStorage(key, [])
  const items = Array.isArray(stored) ? stored : []
  const add = useCallback((item) => setItems((prev) => [item, ...(Array.isArray(prev) ? prev : [])]), [setItems])
  // `touch: false` guarda sin cambiar la fecha de edición (p. ej. fijar)
  const update = useCallback(
    (id, patch, { touch = true } = {}) =>
      setItems((prev) =>
        prev.map((it) => {
          if (it.id !== id) return it
          const next = typeof patch === 'function' ? patch(it) : { ...it, ...patch }
          return touch ? { ...next, updatedAt: now() } : next
        }),
      ),
    [setItems],
  )
  const remove = useCallback((id) => setItems((prev) => prev.filter((it) => it.id !== id)), [setItems])
  return { items, add, update, remove }
}

export const useNotes = () => useCollection('knowledge.notes')
export const useLearning = () => useCollection('knowledge.learning')

export const NOTE_COLORS = ['#ffd60a', '#ff9f0a', '#30d158', '#64d2ff', '#0a84ff', '#bf5af2', '#ff375f']

export function newNote() {
  const t = now()
  return { id: uid(), title: '', body: '', tag: '', color: NOTE_COLORS[0], pinned: false, createdAt: t, updatedAt: t }
}

export function newLearning({ name, description = '', area = 'mind', status = 'planned' }) {
  const t = now()
  return { id: uid(), name, description, area, status, pinned: false, steps: [], notes: '', createdAt: t, updatedAt: t }
}

export const stepsProgress = (steps) =>
  steps.length ? Math.round((steps.filter((s) => s.done).length / steps.length) * 100) : null

// Progreso calculado a partir de los pasos (sin pasos: 100 % solo si está dominado)
export function withProgress(item) {
  const steps = Array.isArray(item.steps) ? item.steps : []
  return { ...item, steps, notes: item.notes ?? '', progress: stepsProgress(steps) ?? (item.status === 'mastered' ? 100 : 0) }
}

// Estado coherente con los pasos: todos hechos → dominado; al empezar → aprendiendo
export function autoStatus(status, steps) {
  if (!steps.length) return status
  const done = steps.filter((s) => s.done).length
  if (done === steps.length) return 'mastered'
  if (status === 'mastered') return 'learning'
  if (done > 0 && status === 'planned') return 'learning'
  return status
}

// ---------- Estado de vista de cada pestaña ----------
// Vive en memoria (fuera de React): sobrevive al cambiar de pestaña y de sección,
// y se reinicia al recargar. Una sola fuente por clave: no se duplica en ningún otro sitio.
const viewState = new Map()

export function useViewState(key, initial) {
  const [value, setValue] = useState(() => (viewState.has(key) ? viewState.get(key) : initial))
  useEffect(() => {
    viewState.set(key, value)
  }, [key, value])
  return [value, setValue]
}

// Posición de scroll de cada pestaña (no provoca renders)
export const scrollMemory = new Map()
