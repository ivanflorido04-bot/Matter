import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTasks } from './hooks/useTasks'
import { useStreak } from './hooks/useStreak'
import { toISO, todayISO } from './utils/dates'
import Header, { TasksHero } from './components/Header'
import TaskForm from './components/TaskForm'
import TasksBoard from './components/TasksBoard'
import StreakCard from './components/streak/StreakCard'
import ProductivityCard from './components/analytics/ProductivityCard'
import FloatingNav from './components/nav/FloatingNav'
import TodayCard from './components/today/TodayCard'
import CalendarButton from './components/calendar/CalendarButton'
import TaskCalendar from './components/calendar/TaskCalendar'
import { useHabits } from './hooks/useHabits'
import { useRoutines } from './hooks/useRoutines'
import { useSection } from './hooks/useSection'
import { useFocusTimer } from './hooks/useFocusTimer'
import { useLocalStorage } from './hooks/useLocalStorage'
import { FocusContext } from './hooks/focusContext'
import { addSession, sanitizeLog, sessionFrom } from './utils/focusLog'
import FocusCard from './components/focus/FocusCard'
import SettingsSheet from './components/SettingsSheet'
import { useTheme } from './hooks/useTheme'
import { useChallenges } from './hooks/useChallenges'
import ChallengesDashCard from './components/challenges/ChallengesDashCard'
import { useGamification } from './hooks/useGamification'
import RewardToasts from './components/rewards/RewardToasts'
import ProgressCard from './components/rewards/ProgressCard'
import { REWARDS } from './utils/gamification'
import { habitRecordsForAnalytics } from './utils/habits'

// Las secciones secundarias se descargan aparte (el panel principal carga antes) y se
// precargan en cuanto el navegador queda libre. Una vez precargadas se pintan directamente,
// sin pasar por Suspense (que añadiría una pausa de ~300 ms la primera vez).
function preloadable(load) {
  let Loaded = null
  const get = () => load().then((m) => (Loaded = m.default, m))
  const Lazy = lazy(get)
  function Section(props) {
    const [Comp] = useState(() => Loaded ?? Lazy) // fijo durante todo el montaje
    return <Comp {...props} />
  }
  Section.preload = () => get().catch(() => {})
  return Section
}
const HabitsSection = preloadable(() => import('./components/habits/HabitsSection'))
const RoutinesSection = preloadable(() => import('./components/routines/RoutinesSection'))
const ChallengesSection = preloadable(() => import('./components/challenges/ChallengesSection'))
const RewardsSection = preloadable(() => import('./components/rewards/RewardsSection'))
const KnowledgeSection = preloadable(() => import('./components/knowledge/KnowledgeSection'))

// Función con identidad estable que siempre llama a la versión más reciente
// (así las tarjetas memorizadas no se vuelven a pintar en cada render de App)
function useStable(fn) {
  const ref = useRef(fn)
  ref.current = fn
  return useCallback((...args) => ref.current(...args), [])
}

const SECTIONS = [
  { value: 'todo', label: 'To-Do List', short: 'To-Do' },
  { value: 'habits', label: 'Habit Tracker', short: 'Habits' },
  { value: 'routines', label: 'Routines', short: 'Routines' },
  { value: 'challenges', label: 'Challenges', short: 'Challenges' },
  { value: 'rewards', label: 'Rewards', short: 'Rewards' },
  { value: 'knowledge', label: 'Knowledge Hub', short: 'Hub' },
]

export default function App() {
  const { tasks, addTask, updateTask, updateSubtasks, toggleTask, deleteTask, clearCompleted } = useTasks()
  const streak = useStreak()
  const habitsApi = useHabits()
  const routinesApi = useRoutines()
  const [section, setSection] = useSection()
  const themeApi = useTheme()
  const [settingsOpen, setSettingsOpen] = useState(false)
  // Calendario de tareas: abierto o cerrado se recuerda solo en este dispositivo
  const [calendarOpen, setCalendarOpen] = useState(() => {
    try {
      return localStorage.getItem('todo.ui.calendarOpen') === '1'
    } catch {
      return false
    }
  })
  // Sigue montado mientras dura la animación de cierre
  const [calendarMounted, setCalendarMounted] = useState(calendarOpen)
  useEffect(() => {
    if (calendarOpen) return setCalendarMounted(true)
    const t = setTimeout(() => setCalendarMounted(false), 750)
    return () => clearTimeout(t)
  }, [calendarOpen])
  const toggleCalendar = useCallback(() => setCalendarOpen((v) => !v), [])
  const closeCalendar = useCallback(() => setCalendarOpen(false), [])
  useEffect(() => {
    try {
      localStorage.setItem('todo.ui.calendarOpen', calendarOpen ? '1' : '0')
    } catch {
      /* sin almacenamiento */
    }
  }, [calendarOpen])
  const openSettings = useCallback(() => setSettingsOpen(true), [])

  // Registros reales de hábitos para Productivity (Habits / Overall)
  // (solo se calculan cuando se ve el panel: marcar hábitos en su sección no los recalcula)
  const onDashboard = section === 'todo'
  const habitRecords = useMemo(
    () => (onDashboard ? habitRecordsForAnalytics(habitsApi.all, habitsApi.log, habitsApi.today) : null),
    [onDashboard, habitsApi.all, habitsApi.log, habitsApi.today],
  )

  const pending = tasks.filter((t) => !t.completed).length
  const overdue = tasks.filter((t) => !t.completed && t.dueDate && t.dueDate < todayISO()).length

  // Aviso en la isla al completar algo (o al subir de nivel)
  const [activity, setActivity] = useState(null)

  // Coins, XP y niveles: toda la lógica vive en utils/gamification.js
  const game = useGamification({
    onLevelUp: (l) => setActivity({ id: Date.now() + 1, variant: 'level', level: l.level, title: `Nivel ${l.level} · ${l.title}` }),
  })

  // Challenges: datos propios; al completar un reto, la isla lo celebra y se premia una sola vez
  const challengesApi = useChallenges({
    onCompleted: (c) => {
      setActivity({ id: Date.now(), title: `Reto: ${c.name}` })
      game.awardActivity('challenge', `challenge:${c.id}`, `Reto completado: ${c.name}`)
    },
    onReopened: (c) => game.revokeActivity(`challenge:${c.id}`, `Reto reabierto: ${c.name}`),
  })

  // Focus: el temporizador vive aquí para seguir funcionando con la tarjeta cerrada o en otra sección
  // Registro de sesiones: en qué se invierte el tiempo (se sincroniza como el resto)
  const [storedFocusLog, setFocusLog] = useLocalStorage('todo.focus.log', [])
  const focusLog = useMemo(() => sanitizeLog(storedFocusLog), [storedFocusLog])
  const focus = useFocusTimer({
    onComplete: (session) => {
      const label = session.taskTitle || `Focus · ${Math.round(session.durationMs / 60000)} min`
      setActivity({ id: Date.now(), title: label })
      game.awardActivity('focus', `focus:${session.endsAt}`, `Sesión de Focus: ${label}`)
      setFocusLog((log) => addSession(log, sessionFrom(session, session.durationMs, true)))
      // Si era un paso de rutina, queda marcado al terminar
      const l = session.link
      if (l?.kind === 'routine') {
        const checked = routinesApi.log[l.routineId]?.[routinesApi.today]?.steps ?? []
        if (!checked.includes(l.stepId)) todayToggleStep(l.routineId, l.stepId)
      }
    },
    // Finalizada antes de tiempo: no da Coins, pero el tiempo dedicado cuenta (desde 1 minuto)
    onStop: (session, elapsed) => {
      if (elapsed >= 60000) setFocusLog((log) => addSession(log, sessionFrom(session, elapsed, false)))
    },
  })
  const focusCtx = useMemo(
    () => ({ state: focus.state, startLink: focus.startLink, pause: focus.pause, resume: focus.resume, log: focusLog }),
    [focus.state, focusLog], // eslint-disable-line react-hooks/exhaustive-deps
  )

  useEffect(() => {
    const preload = () => [HabitsSection, RoutinesSection, ChallengesSection, RewardsSection, KnowledgeSection].forEach((S) => S.preload())
    if (typeof requestIdleCallback === 'function') {
      const id = requestIdleCallback(preload, { timeout: 3000 })
      return () => cancelIdleCallback(id)
    }
    const t = setTimeout(preload, 1500)
    return () => clearTimeout(t)
  }, [])

  // Hitos especiales: rachas de 7, 30 y 100 días (una vez por racha)
  useEffect(() => {
    const { count, start } = streak.current
    for (const n of Object.keys(REWARDS.streak).map(Number)) {
      if (count >= n && start) game.awardBonus(`streak:${n}:${start}`, `Racha de ${n} días`, REWARDS.streak[n])
    }
  }, [streak.current.count, streak.current.start]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleToggle = (id) => {
    const task = tasks.find((t) => t.id === id)
    if (!task) return
    if (!task.completed) {
      setActivity({ id: Date.now(), title: task.title })
      streak.recordCompletion()
      game.awardActivity('task', `task:${task.id}`, `Tarea: ${task.title}`)
    } else {
      game.revokeActivity(`task:${task.id}`, `Tarea desmarcada: ${task.title}`)
    }
    if (task.completed && task.completedAt && toISO(new Date(task.completedAt)) === streak.today) {
      // Solo se descuenta si se completó hoy: los días pasados ya son historial
      streak.undoCompletion()
    }
    toggleTask(id)
  }
  // Hábitos y rutinas: la misma lógica sirve para su sección y para "Mi día"
  const onHabitCompleted = (h) => h && setActivity({ id: Date.now(), title: h.name })
  const onHabitToggled = (h, done) => {
    if (!h) return
    const key = `habit:${h.id}:${habitsApi.today}`
    if (done) game.awardActivity('habit', key, `Hábito: ${h.name}`)
    else game.revokeActivity(key, `Hábito desmarcado: ${h.name}`)
  }
  const onRoutineCompleted = (r) => {
    if (!r) return
    setActivity({ id: Date.now(), title: `Rutina: ${r.name}` })
    game.awardActivity('routine', `routine:${r.id}:${routinesApi.today}`, `Rutina completada: ${r.name}`)
  }
  const onRoutineReopened = (r) => r && game.revokeActivity(`routine:${r.id}:${routinesApi.today}`, `Rutina desmarcada: ${r.name}`)

  // Acciones de "Mi día"
  const todayToggleHabit = useStable((id) => {
    const done = habitsApi.toggleToday(id)
    const habit = habitsApi.habits.find((h) => h.id === id)
    if (done) onHabitCompleted(habit)
    onHabitToggled(habit, done)
  })
  const todayToggleStep = useStable((routineId, stepId) => {
    const res = routinesApi.toggleStepToday(routineId, stepId)
    const routine = routinesApi.routines.find((r) => r.id === routineId)
    if (res.completed) onRoutineCompleted(routine)
    if (res.reopened) onRoutineReopened(routine)
  })
  const todayToggleChallenge = useStable((id) => challengesApi.toggleToday(id))
  const todayFocusTask = useStable((task) => focus.startLink({ kind: 'task', id: task.id }, task.title))
  const todayFocusStep = useStable((routine, step) =>
    focus.startLink({ kind: 'routine', id: `${routine.id}:${step.id}`, routineId: routine.id, stepId: step.id }, `${step.title} · ${routine.name}`),
  )

  // Referencia estable: las tareas que no cambian no se vuelven a pintar
  const toggleRef = useRef(handleToggle)
  toggleRef.current = handleToggle
  const onToggleTask = useCallback((id) => toggleRef.current(id), [])

  return (
    <FocusContext.Provider value={focusCtx}>
      <div className="app">
        <div className="backdrop" aria-hidden="true">
          <span className="blob blob-1" />
          <span className="blob blob-2" />
          <span className="blob blob-3" />
        </div>
        <Header total={tasks.length} pending={pending} overdue={overdue} activity={activity} />

        <FloatingNav sections={SECTIONS} value={section} onChange={setSection} onSettings={openSettings} />
        <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} themeApi={themeApi} />

        {section === 'todo' ? (
          <div key="todo" className="section section-from-left">
            <TasksHero total={tasks.length} pending={pending} action={<CalendarButton open={calendarOpen} onClick={toggleCalendar} />} />
            <main className="container">
              <div className={`tc-reveal ${calendarOpen ? 'is-open' : ''}`}>
                <div className="tc-clip">
                  {calendarMounted && <TaskCalendar tasks={tasks} today={streak.today} onToggle={onToggleTask} onAddTask={addTask} onClose={closeCalendar} />}
                </div>
              </div>
              <TodayCard
                tasks={tasks}
                habits={habitsApi.habits}
                habitLog={habitsApi.log}
                routines={routinesApi.routines}
                routineLog={routinesApi.log}
                challenges={challengesApi.all}
                ledger={game.ledger}
                today={streak.today}
                focusState={focus.state}
                onToggleTask={onToggleTask}
                onAddTask={addTask}
                onToggleHabit={todayToggleHabit}
                onToggleStep={todayToggleStep}
                onToggleChallenge={todayToggleChallenge}
                onFocusTask={todayFocusTask}
                onFocusStep={todayFocusStep}
              />
              <ProgressCard summary={game.summary} onOpen={() => setSection('rewards')} />
              <StreakCard streak={streak} />
              <FocusCard focus={focus} tasks={tasks} log={focusLog} today={streak.today} />
              <ChallengesDashCard api={challengesApi} onOpenSection={() => setSection('challenges')} />
              <ProductivityCard tasks={tasks} taskLog={streak.log} habits={habitRecords} />
              <TaskForm onSubmit={addTask} />
              <TasksBoard tasks={tasks} today={streak.today} onToggle={onToggleTask} onUpdate={updateTask} onSubtasks={updateSubtasks} onDelete={deleteTask} onClearCompleted={clearCompleted} />
            </main>
          </div>
        ) : (
          <Suspense fallback={null}>
            {section === 'habits' ? (
            <main key="habits" className="section section-from-right habits-container">
              <HabitsSection
                habitsApi={habitsApi}
                onCompleted={onHabitCompleted}
                onToggled={onHabitToggled}
              />
            </main>
          ) : section === 'routines' ? (
            <main key="routines" className="section section-from-right habits-container">
              <RoutinesSection
                api={routinesApi}
                onCompleted={onRoutineCompleted}
                onReopened={onRoutineReopened}
              />
            </main>
          ) : section === 'challenges' ? (
            <main key="challenges" className="section section-from-right habits-container">
              <ChallengesSection api={challengesApi} />
            </main>
          ) : section === 'rewards' ? (
            <main key="rewards" className="section section-from-right habits-container">
              <RewardsSection game={game} />
            </main>
          ) : (
            <main key="knowledge" className="section section-from-right habits-container">
              <KnowledgeSection />
            </main>
          )}
          </Suspense>
        )}

        <RewardToasts burst={game.burst} level={game.summary.level} />
      </div>
    </FocusContext.Provider>
  )
}
