import { useMemo } from 'react'
import { useLocalStorage } from './useLocalStorage'
import { useToday } from './useToday'
import { MAX_ROUTINES, sanitizeRoutineLog, sanitizeRoutines, toggleStep, validateRoutineInput, isScheduled } from '../utils/routines'

// Rutinas y su registro diario. Mismo almacenamiento que el resto de la app
// (localStorage vía useLocalStorage, sincronizado con Supabase).
export function useRoutines() {
  const today = useToday()
  const [stored, setRoutines] = useLocalStorage('todo.routines', [])
  const [storedLog, setLog] = useLocalStorage('todo.routines.log', {})

  const all = useMemo(() => sanitizeRoutines(stored), [stored])
  const log = useMemo(() => sanitizeRoutineLog(storedLog), [storedLog])
  const routines = useMemo(() => all.filter((r) => !r.archivedAt), [all])
  const archived = useMemo(() => all.filter((r) => r.archivedAt), [all])

  const now = () => new Date().toISOString()

  const addRoutine = (input) => {
    const res = validateRoutineInput(input)
    if (!res.ok) return res
    if (routines.length >= MAX_ROUTINES) return { ok: false, error: `Puedes tener hasta ${MAX_ROUTINES} rutinas activas` }
    const t = now()
    const routine = { id: crypto.randomUUID(), ...res.value, createdAt: t, updatedAt: t, archivedAt: null }
    setRoutines([...all, routine])
    return { ok: true, value: routine }
  }

  const updateRoutine = (id, input) => {
    const res = validateRoutineInput(input)
    if (!res.ok) return res
    setRoutines(all.map((r) => (r.id === id ? { ...r, ...res.value, updatedAt: now() } : r)))
    return { ok: true }
  }

  // "Eliminar" archiva: desaparece de la vista pero su historial se conserva
  const archiveRoutine = (id) => setRoutines(all.map((r) => (r.id === id ? { ...r, archivedAt: now(), updatedAt: now() } : r)))
  const restoreRoutine = (id) => {
    if (routines.length >= MAX_ROUTINES) return
    setRoutines(all.map((r) => (r.id === id ? { ...r, archivedAt: null, updatedAt: now() } : r)))
  }

  // Solo se marca HOY y solo si la rutina toca hoy. Devuelve { completed, reopened }.
  const toggleStepToday = (routineId, stepId) => {
    const routine = routines.find((r) => r.id === routineId)
    if (!routine || !isScheduled(routine, today)) return { completed: false, reopened: false }
    const days = { ...(log[routineId] ?? {}) }
    const res = toggleStep(routine, days[today], stepId)
    if (res.entry) days[today] = res.entry
    else delete days[today]
    setLog({ ...log, [routineId]: days })
    return res
  }

  return { today, routines, archived, all, log, addRoutine, updateRoutine, archiveRoutine, restoreRoutine, toggleStepToday }
}
