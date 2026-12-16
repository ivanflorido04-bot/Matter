import { useCallback } from 'react'
import { useLocalStorage } from './useLocalStorage'
import { normalizeRepeat, toggleWithRepeat } from '../utils/recurrence'
import { makeSubtasks } from '../utils/subtasks'

// Toda la lógica de tareas en un solo sitio. Más adelante se puede
// sustituir localStorage por una API o base de datos sin tocar los componentes.
export function useTasks() {
  const [tasks, setTasks] = useLocalStorage('todo.tasks', [])

  const addTask = useCallback((data) => {
    const task = {
      id: crypto.randomUUID(),
      title: data.title.trim(),
      category: data.category,
      priority: data.priority,
      dueDate: data.dueDate || null,
      repeat: normalizeRepeat(data.repeat),
      completed: false,
      completedAt: null,
      createdAt: new Date().toISOString(),
    }
    if (data.subtasks?.length) task.subtasks = makeSubtasks(data.subtasks)
    setTasks((prev) => [task, ...prev])
  }, [setTasks])

  const updateTask = useCallback(
    (id, changes) => setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...changes } : t))),
    [setTasks],
  )

  // completedAt guarda cuándo se completó (lo usa el sistema de rachas).
  // Si la tarea se repite, al completarla se crea la siguiente (utils/recurrence.js)
  const toggleTask = useCallback((id) => setTasks((prev) => toggleWithRepeat(prev, id)), [setTasks])

  // Subtareas: `change` recibe la lista actual y devuelve la nueva (funciones de utils/subtasks.js)
  const updateSubtasks = useCallback(
    (id, change) =>
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t
          const next = change(Array.isArray(t.subtasks) ? t.subtasks : [])
          const { subtasks, ...rest } = t // eslint-disable-line no-unused-vars
          return next.length ? { ...rest, subtasks: next } : rest
        }),
      ),
    [setTasks],
  )

  const deleteTask = useCallback((id) => setTasks((prev) => prev.filter((t) => t.id !== id)), [setTasks])

  const clearCompleted = useCallback(() => setTasks((prev) => prev.filter((t) => !t.completed)), [setTasks])

  return { tasks, addTask, updateTask, updateSubtasks, toggleTask, deleteTask, clearCompleted }
}
