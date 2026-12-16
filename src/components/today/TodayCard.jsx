import { memo, useMemo, useState } from 'react'
import HabitIcon from '../habits/HabitIcon'
import RollingNumber from '../streak/RollingNumber'
import { CheckIcon, ChevronIcon, PlusIcon, TimerIcon } from '../Icons'
import { onColor } from '../../utils/habits'
import { buildToday, earnedToday, greeting } from '../../utils/today'
import { quickTask } from '../../utils/quickAdd'
import { progress as subProgress } from '../../utils/subtasks'

const MAX_TASKS = 5
const C = 2 * Math.PI * 30

// Círculo de check pequeño (mismo lenguaje que las tareas y los pasos de rutina)
function Tick({ done }) {
  return (
    <span className={`td-tick ${done ? 'is-done' : ''}`} aria-hidden="true">
      <CheckIcon width={11} height={11} />
    </span>
  )
}

function NextUp({ next, focusIdle, onTask, onStep, onHabit, onChallenge, onFocus, onFocusStep }) {
  let icon, color, title, context, act
  if (next.kind === 'routine') {
    icon = next.routine.icon
    color = next.routine.color
    title = next.step.title
    context = `Rutina ${next.routine.name} · paso ${next.index + 1} de ${next.total}`
    act = () => onStep(next.routine.id, next.step.id)
  } else if (next.kind === 'task') {
    icon = 'pen'
    color = next.overdue ? 'var(--red)' : 'var(--accent)'
    title = next.task.title
    const sp = subProgress(next.task)
    context = `${next.overdue ? 'Tarea · vencida' : 'Tarea · para hoy'}${sp.total ? ` · ${sp.done}/${sp.total} subtareas` : ''}`
    act = () => onTask(next.task.id)
  } else if (next.kind === 'challenge') {
    icon = next.challenge.icon
    color = next.challenge.color
    title = next.challenge.name
    context = 'Reto · marcar el día de hoy'
    act = () => onChallenge(next.challenge.id)
  } else {
    icon = next.habit.icon
    color = next.habit.color
    title = next.habit.name
    context = 'Hábito · pendiente hoy'
    act = () => onHabit(next.habit.id)
  }
  const key = `${next.kind}-${next.step?.id ?? next.task?.id ?? next.challenge?.id ?? next.habit?.id}`
  return (
    <div key={key} className="td-next" style={{ '--h': color }}>
      <span className="habit-icon-tile">
        <HabitIcon name={icon} size={20} />
      </span>
      <div className="td-next-body">
        <span className="td-eyebrow">Lo siguiente</span>
        <strong>{title}</strong>
        <span className="td-next-context">{context}</span>
      </div>
      {(next.kind === 'task' || next.kind === 'routine') && focusIdle && (
        <button
          type="button"
          className="icon-btn td-focus"
          onClick={() => (next.kind === 'task' ? onFocus(next.task) : onFocusStep(next.routine, next.step))}
          aria-label={`Empezar Focus con ${title}`}
          title="Empezar Focus"
        >
          <TimerIcon width={18} height={18} />
        </button>
      )}
      <button type="button" className="td-next-do" onClick={act} aria-label={`Completar ${title}`}>
        <CheckIcon width={18} height={18} />
      </button>
    </div>
  )
}

function TodayCard({ tasks, habits, habitLog, routines, routineLog, challenges, ledger, today, focusState, onToggleTask, onAddTask, onToggleHabit, onToggleStep, onToggleChallenge, onFocusTask, onFocusStep }) {
  const day = useMemo(
    () => buildToday({ tasks, habits, habitLog, routines, routineLog, challenges, today }),
    [tasks, habits, habitLog, routines, routineLog, challenges, today],
  )
  const earned = useMemo(() => earnedToday(ledger, today), [ledger, today])
  const [showAllTasks, setShowAllTasks] = useState(false)
  const [openRoutine, setOpenRoutine] = useState(null)
  const [draft, setDraft] = useState('')
  const focusIdle = focusState.status === 'idle' || focusState.status === 'finished'

  const addForToday = (e) => {
    e.preventDefault()
    const title = draft.trim()
    if (!title) return
    // También entiende frases naturales ("llamar a Juan, es urgente"); sin fecha, es para hoy
    const t = quickTask(title, today, { defaults: { dueDate: today, category: 'Personal' } })
    onAddTask({ title: t.title, category: t.category, priority: t.priority, dueDate: t.dueDate, repeat: t.repeat ?? 'none', subtasks: t.subtasks })
    setDraft('')
  }

  const visibleTasks = showAllTasks ? day.tasks : day.tasks.slice(0, MAX_TASKS)
  const hidden = day.tasks.length - visibleTasks.length
  const doneOf = (list) => list.filter((x) => x.done).length
  const pendingCount = day.total - day.done

  return (
    <section className={`glass today-card ${day.allDone ? 'is-complete' : ''}`} aria-labelledby="today-title">
      <header className="td-head">
        <div className="td-head-text">
          <h2 id="today-title">{greeting(new Date().getHours())}</h2>
          <p>
            {day.total === 0
              ? 'Nada programado para hoy'
              : day.allDone
                ? 'Has completado todo lo de hoy'
                : `${pendingCount} ${pendingCount === 1 ? 'cosa pendiente' : 'cosas pendientes'} · ${day.done} de ${day.total} hechas`}
          </p>
          {(earned.coins > 0 || earned.xp > 0) && (
            <p className="td-earned" aria-label={`Hoy has ganado ${earned.coins} Coins y ${earned.xp} XP`}>
              <span className="td-earned-coins">+{earned.coins} Coins</span>
              <span className="td-earned-xp">+{earned.xp} XP</span>
            </p>
          )}
        </div>
        <div className="td-ring" role="img" aria-label={`Progreso del día: ${day.pct}%`}>
          <svg viewBox="0 0 72 72" aria-hidden="true">
            <circle className="td-ring-track" cx="36" cy="36" r="30" />
            <circle className="td-ring-fill" cx="36" cy="36" r="30" strokeDasharray={C} strokeDashoffset={C * (1 - day.pct / 100)} />
          </svg>
          {day.allDone ? (
            <CheckIcon width={26} height={26} className="td-ring-check" />
          ) : (
            <span className="td-ring-value">
              <RollingNumber value={day.pct} />
              <small>%</small>
            </span>
          )}
        </div>
      </header>

      {day.next ? (
        <NextUp
          next={day.next}
          focusIdle={focusIdle}
          onTask={onToggleTask}
          onStep={onToggleStep}
          onHabit={onToggleHabit}
          onChallenge={onToggleChallenge}
          onFocus={onFocusTask}
          onFocusStep={onFocusStep}
        />
      ) : day.allDone ? (
        <div className="td-done-banner">
          <span aria-hidden="true">🎉</span>
          <div>
            <strong>¡Día completado!</strong>
            <span>Tareas, rutinas, hábitos y retos de hoy, todo hecho.</span>
          </div>
        </div>
      ) : null}

      <div className="td-groups">
        <div className="td-group">
          <div className="td-group-head">
            <h3>Tareas</h3>
            {day.tasks.length > 0 && <span className="td-count">{doneOf(day.tasks)}/{day.tasks.length}</span>}
          </div>
          {day.tasks.length > 0 && (
            <ul className="td-list">
              {visibleTasks.map(({ task, done, overdue }) => (
                <li key={task.id}>
                  <button type="button" role="checkbox" aria-checked={done} className={`td-row ${done ? 'is-done' : ''}`} onClick={() => onToggleTask(task.id)}>
                    <Tick done={done} />
                    <span className="td-row-title">{task.title}</span>
                    {subProgress(task).total > 0 && !done && <span className="td-badge">{subProgress(task).done}/{subProgress(task).total}</span>}
                    {overdue && <span className="td-badge is-overdue">Vencida</span>}
                    {task.priority === 'high' && !done && !overdue && <span className="td-badge">Alta</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {hidden > 0 && (
            <button type="button" className="td-more" onClick={() => setShowAllTasks(true)}>
              Ver {hidden} más
            </button>
          )}
          {showAllTasks && day.tasks.length > MAX_TASKS && (
            <button type="button" className="td-more" onClick={() => setShowAllTasks(false)}>
              Ver menos
            </button>
          )}
          <form className="td-add" onSubmit={addForToday}>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Añadir tarea para hoy" aria-label="Añadir tarea para hoy" maxLength={120} />
            <button type="submit" className="icon-btn" disabled={!draft.trim()} aria-label="Añadir tarea para hoy">
              <PlusIcon width={16} height={16} />
            </button>
          </form>
        </div>

        {day.routines.length > 0 && (
          <div className="td-group">
            <div className="td-group-head">
              <h3>Rutinas</h3>
              <span className="td-count">{doneOf(day.routines)}/{day.routines.length}</span>
            </div>
            <ul className="td-list">
              {day.routines.map(({ routine, progress, done }) => {
                const open = openRoutine === routine.id
                return (
                  <li key={routine.id} className={`td-routine ${open ? 'is-open' : ''}`} style={{ '--h': routine.color, '--on-h': onColor(routine.color) }}>
                    <button type="button" className={`td-row ${done ? 'is-done' : ''}`} onClick={() => setOpenRoutine(open ? null : routine.id)} aria-expanded={open}>
                      <span className="td-mini-ring" style={{ '--p': progress.total ? progress.done / progress.total : 0 }} aria-hidden="true">
                        {done ? <CheckIcon width={11} height={11} /> : null}
                      </span>
                      <span className="td-row-title">
                        {routine.name}
                        <small>{done ? 'Completada' : `${progress.done}/${progress.total} · ${progress.next?.title ?? ''}`}</small>
                      </span>
                      <ChevronIcon className="td-chevron" />
                    </button>
                    <div className={`history-reveal ${open ? 'is-open' : ''}`}>
                      <div className="history-clip">
                        <ol className="td-steps">
                          {routine.steps.map((s) => {
                            const checked = (routineLog[routine.id]?.[today]?.steps ?? []).includes(s.id)
                            return (
                              <li key={s.id}>
                                <button type="button" role="checkbox" aria-checked={checked} tabIndex={open ? 0 : -1} className={`td-row td-step ${checked ? 'is-done' : ''}`} onClick={() => onToggleStep(routine.id, s.id)}>
                                  <Tick done={checked} />
                                  <span className="td-row-title">{s.title}</span>
                                </button>
                              </li>
                            )
                          })}
                        </ol>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {(day.habits.length > 0 || day.challenges.length > 0) && (
          <div className="td-group">
            <div className="td-group-head">
              <h3>{day.challenges.length ? 'Hábitos y retos' : 'Hábitos'}</h3>
              <span className="td-count">{doneOf(day.habits) + doneOf(day.challenges)}/{day.habits.length + day.challenges.length}</span>
            </div>
            <div className="td-chips">
              {day.habits.map(({ habit, done }) => (
                <button
                  key={habit.id}
                  type="button"
                  role="checkbox"
                  aria-checked={done}
                  className={`td-chip ${done ? 'is-done' : ''}`}
                  style={{ '--h': habit.color, '--on-h': onColor(habit.color) }}
                  onClick={() => onToggleHabit(habit.id)}
                >
                  <HabitIcon name={habit.icon} size={15} />
                  <span>{habit.name}</span>
                </button>
              ))}
              {day.challenges.map(({ challenge, done }) => (
                <button
                  key={challenge.id}
                  type="button"
                  role="checkbox"
                  aria-checked={done}
                  className={`td-chip is-challenge ${done ? 'is-done' : ''}`}
                  style={{ '--h': challenge.color, '--on-h': onColor(challenge.color) }}
                  onClick={() => onToggleChallenge(challenge.id)}
                >
                  <HabitIcon name={challenge.icon} size={15} />
                  <span>{challenge.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

export default memo(TodayCard)
