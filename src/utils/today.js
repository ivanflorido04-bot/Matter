// "Mi día" — lógica pura (sin React).
// Reúne lo que toca hoy en todas las secciones, calcula el progreso del día y decide
// qué es "lo siguiente". No guarda nada propio: todo sale de los datos de cada sección.

import { toISO } from './dates'
import { isScheduled, dayProgress } from './routines'
import { dailyState, status as challengeStatus } from './challenges'

const PRIORITY = { high: 0, medium: 1, low: 2 }
const localDay = (ts) => {
  const d = new Date(ts)
  return Number.isNaN(d.getTime()) ? null : toISO(d)
}

/** Saludo según la hora */
export function greeting(hour) {
  if (hour < 6) return 'Buenas noches'
  if (hour < 13) return 'Buenos días'
  if (hour < 21) return 'Buenas tardes'
  return 'Buenas noches'
}

/** Coins y XP ganadas hoy (los canjes de la tienda no cuentan) */
export function earnedToday(ledger, today) {
  const out = { coins: 0, xp: 0 }
  for (const e of Array.isArray(ledger) ? ledger : []) {
    if (e.type === 'redeem' || e.type === 'refund' || localDay(e.at) !== today) continue
    if (e.kind === 'coins') out.coins += e.amount
    else if (e.kind === 'xp') out.xp += e.amount
  }
  return { coins: Math.max(0, out.coins), xp: Math.max(0, out.xp) }
}

/**
 * Todo lo de hoy.
 * - Tareas: vencidas o con fecha de hoy pendientes, y las de hasta hoy completadas hoy.
 * - Rutinas que tocan hoy, hábitos activos y retos diarios en marcha.
 */
export function buildToday({ tasks = [], habits = [], habitLog = {}, routines = [], routineLog = {}, challenges = [], today }) {
  const taskItems = tasks
    .filter((t) => t.dueDate && t.dueDate <= today && (!t.completed || localDay(t.completedAt) === today))
    .map((t) => ({ task: t, done: t.completed, overdue: !t.completed && t.dueDate < today }))
    .sort(
      (a, b) =>
        Number(a.done) - Number(b.done) ||
        Number(b.overdue) - Number(a.overdue) ||
        (PRIORITY[a.task.priority] ?? 1) - (PRIORITY[b.task.priority] ?? 1) ||
        a.task.title.localeCompare(b.task.title),
    )

  const routineItems = routines
    .filter((r) => isScheduled(r, today))
    .map((r) => {
      const progress = dayProgress(r, routineLog[r.id]?.[today])
      return { routine: r, progress, done: progress.complete }
    })

  const habitItems = habits.map((h) => ({ habit: h, done: Boolean(habitLog[h.id]?.[today]) }))

  const challengeItems = challenges
    .filter((c) => c.type === 'daily' && ['active', 'overdue'].includes(challengeStatus(c, today)))
    .map((c) => ({ challenge: c, state: dailyState(c, today).today }))
    .filter((x) => x.state === 'pending' || x.state === 'done')
    .map((x) => ({ challenge: x.challenge, done: x.state === 'done' }))

  const all = [...taskItems, ...routineItems, ...habitItems, ...challengeItems]
  const total = all.length
  const done = all.filter((x) => x.done).length

  return {
    tasks: taskItems,
    routines: routineItems,
    habits: habitItems,
    challenges: challengeItems,
    total,
    done,
    pct: total ? Math.round((done / total) * 100) : 0,
    allDone: total > 0 && done === total,
    next: nextUp({ taskItems, routineItems, habitItems, challengeItems }),
  }
}

/**
 * Lo siguiente que conviene hacer:
 * 1. el siguiente paso de una rutina ya empezada · 2. tareas vencidas · 3. rutinas sin empezar
 * 4. tareas de hoy (por prioridad) · 5. retos diarios · 6. hábitos
 */
export function nextUp({ taskItems, routineItems, habitItems, challengeItems }) {
  const routineStep = (x) => ({ kind: 'routine', routine: x.routine, step: x.progress.next, index: x.routine.steps.indexOf(x.progress.next), total: x.progress.total })
  const started = routineItems.find((x) => !x.done && x.progress.done > 0)
  if (started) return routineStep(started)
  const overdue = taskItems.find((x) => !x.done && x.overdue)
  if (overdue) return { kind: 'task', task: overdue.task, overdue: true }
  const fresh = routineItems.find((x) => !x.done)
  if (fresh) return routineStep(fresh)
  const task = taskItems.find((x) => !x.done)
  if (task) return { kind: 'task', task: task.task, overdue: false }
  const challenge = challengeItems.find((x) => !x.done)
  if (challenge) return { kind: 'challenge', challenge: challenge.challenge }
  const habit = habitItems.find((x) => !x.done)
  if (habit) return { kind: 'habit', habit: habit.habit }
  return null
}
