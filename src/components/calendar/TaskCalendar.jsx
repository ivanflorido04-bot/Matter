import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { CheckIcon, ChevronIcon, CloseIcon, LoopIcon, PlusIcon } from '../Icons'
import { buildMonth, dayTitle, shiftMonth } from '../../utils/calendar'
import { quickTask } from '../../utils/quickAdd'
import { repeatLabel } from '../../utils/recurrence'
import { parseISO } from '../../utils/dates'

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const PRIORITY_DOT = { high: 'var(--red)', medium: 'var(--orange)', low: 'var(--green)' }

// Color de la barra de carga semanal: verde → naranja → rojo
const loadTone = (ratio) => (ratio > 0.75 ? 'high' : ratio > 0.4 ? 'mid' : 'low')

function TaskCalendar({ tasks, today, onToggle, onAddTask, onClose }) {
  const t0 = parseISO(today)
  const [view, setView] = useState({ year: t0.getFullYear(), month: t0.getMonth() })
  const [dir, setDir] = useState(0)
  const [selected, setSelected] = useState(today)
  const [draft, setDraft] = useState('')
  const swipe = useRef(null)

  const month = useMemo(() => buildMonth(view.year, view.month, tasks, today), [view, tasks, today])
  const sel = month.weeks.flatMap((w) => w.days).find((d) => d.iso === selected)
  const isCurrent = view.year === t0.getFullYear() && view.month === t0.getMonth()

  const go = (n) => {
    setDir(n)
    setView((v) => shiftMonth(v, n))
  }
  const goToday = () => {
    setDir(isCurrent ? 0 : view.year * 12 + view.month > t0.getFullYear() * 12 + t0.getMonth() ? -1 : 1)
    setView({ year: t0.getFullYear(), month: t0.getMonth() })
    setSelected(today)
  }
  const pick = (d) => {
    setSelected(d.iso)
    // Tocar un día del mes anterior/siguiente lleva a ese mes
    if (d.outside) go(d.iso < `${view.year}-${String(view.month + 1).padStart(2, '0')}-01` ? -1 : 1)
  }

  // Esc cierra
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Deslizar a los lados en el móvil cambia de mes
  const onPointerDown = (e) => (swipe.current = { x: e.clientX, y: e.clientY })
  const onPointerUp = (e) => {
    const s = swipe.current
    swipe.current = null
    if (!s) return
    const dx = e.clientX - s.x
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(e.clientY - s.y) * 1.5) go(dx < 0 ? 1 : -1)
  }

  const add = (e) => {
    e.preventDefault()
    if (!draft.trim()) return
    const t = quickTask(draft, today, { defaults: { dueDate: selected, category: 'Personal' } })
    onAddTask({ title: t.title, category: t.category, priority: t.priority, dueDate: t.dueDate, repeat: t.repeat ?? 'none', subtasks: t.subtasks })
    setDraft('')
  }

  const selTitle = dayTitle(selected, today)
  const selItems = sel ? sel.items : []
  const selProjected = sel ? sel.projected : []

  return (
    <section id="task-calendar" className="glass tc" aria-label="Calendario de tareas">
      <header className="tc-head">
        <h2 key={month.title} className="tc-title">{month.title}</h2>
        <div className="tc-nav">
          {(!isCurrent || selected !== today) && (
            <button type="button" className="chip tc-today" onClick={goToday}>
              Hoy
            </button>
          )}
          <button type="button" className="icon-btn" onClick={() => go(-1)} aria-label="Mes anterior">
            <ChevronIcon style={{ transform: 'rotate(90deg)' }} />
          </button>
          <button type="button" className="icon-btn" onClick={() => go(1)} aria-label="Mes siguiente">
            <ChevronIcon style={{ transform: 'rotate(-90deg)' }} />
          </button>
          <button type="button" className="icon-btn tc-close" onClick={onClose} aria-label="Cerrar el calendario">
            <CloseIcon />
          </button>
        </div>
      </header>

      <div className="tc-weekdays" aria-hidden="true">
        {WEEKDAYS.map((d) => (
          <span key={d}>{d}</span>
        ))}
        <span className="tc-load-head" title="Carga de la semana" />
      </div>

      <div
        key={`${view.year}-${view.month}`}
        className={`tc-grid ${dir > 0 ? 'from-right' : dir < 0 ? 'from-left' : ''}`}
        role="grid"
        aria-label={month.title}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
      >
        {month.weeks.map((w, wi) => (
          <div key={w.days[0].iso} className="tc-week" role="row" style={{ '--wi': wi }}>
            {w.days.map((d) => {
              const dots = [...d.items.filter((x) => !x.task.completed).map((x) => PRIORITY_DOT[x.task.priority] ?? 'var(--text-3)')]
              const doneOnly = d.items.length > 0 && dots.length === 0
              const n = d.items.length + d.projected.length
              return (
                <button
                  key={d.iso}
                  type="button"
                  role="gridcell"
                  aria-selected={d.iso === selected}
                  className={`tc-day ${d.outside ? 'is-outside' : ''} ${d.isToday ? 'is-today' : ''} ${d.iso === selected ? 'is-selected' : ''} ${d.isPast ? 'is-past' : ''} ${d.overdue ? 'is-overdue' : ''}`}
                  onClick={() => pick(d)}
                  aria-label={`${dayTitle(d.iso, today)}${n ? `: ${n} tarea${n === 1 ? '' : 's'}` : ''}`}
                >
                  <span className="tc-num">{d.day}</span>
                  <span className="tc-dots" aria-hidden="true">
                    {dots.slice(0, 3).map((c, i) => (
                      <i key={i} style={{ background: c }} />
                    ))}
                    {dots.length < 3 && d.projected.length > 0 && <i className="is-projected" />}
                    {doneOnly && <i className="is-done" />}
                  </span>
                </button>
              )
            })}
            <span
              className={`tc-load is-${loadTone(w.load / month.maxLoad)}`}
              style={{ '--l': w.load / month.maxLoad }}
              role="img"
              aria-label={`Semana: ${w.load} tarea${w.load === 1 ? '' : 's'} pendiente${w.load === 1 ? '' : 's'}`}
              title={`${w.load} pendiente${w.load === 1 ? '' : 's'} esta semana`}
            >
              <i />
            </span>
          </div>
        ))}
      </div>

      <div key={selected} className="tc-agenda">
        <div className="tc-agenda-head">
          <h3>{selTitle}</h3>
          {selItems.length + selProjected.length > 0 && (
            <span>
              {selItems.filter((x) => !x.task.completed).length + selProjected.length} pendiente
              {selItems.filter((x) => !x.task.completed).length + selProjected.length === 1 ? '' : 's'}
            </span>
          )}
        </div>
        {selItems.length + selProjected.length === 0 ? (
          <p className="tc-empty">Nada para este día</p>
        ) : (
          <ul className="td-list">
            {selItems.map(({ task, overdue }) => (
              <li key={task.id}>
                <button type="button" role="checkbox" aria-checked={task.completed} className={`td-row ${task.completed ? 'is-done' : ''}`} onClick={() => onToggle(task.id)}>
                  <span className={`td-tick ${task.completed ? 'is-done' : ''}`} aria-hidden="true">
                    <CheckIcon width={11} height={11} />
                  </span>
                  <span className="td-row-title">{task.title}</span>
                  {overdue && <span className="td-badge is-overdue">Vencida</span>}
                  {!task.completed && !overdue && <i className="tc-pdot" style={{ background: PRIORITY_DOT[task.priority] }} aria-hidden="true" />}
                </button>
              </li>
            ))}
            {selProjected.map(({ task }) => (
              <li key={`p-${task.id}`}>
                <div className="td-row tc-projected">
                  <LoopIcon width={14} height={14} strokeWidth={2} />
                  <span className="td-row-title">
                    {task.title}
                    <small>Se repite · {repeatLabel(task.repeat)?.toLowerCase()}</small>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
        {!sel?.isPast && (
          <form className="td-add" onSubmit={add}>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={`Añadir tarea para ${selTitle === 'Hoy' || selTitle === 'Mañana' ? selTitle.toLowerCase() : 'este día'}`} aria-label="Añadir tarea para el día seleccionado" maxLength={120} />
            <button type="submit" className="icon-btn" disabled={!draft.trim()} aria-label="Añadir tarea">
              <PlusIcon width={16} height={16} />
            </button>
          </form>
        )}
        {month.undated > 0 && (
          <p className="tc-undated">
            {month.undated} tarea{month.undated === 1 ? '' : 's'} sin fecha
          </p>
        )}
      </div>
    </section>
  )
}

export default memo(TaskCalendar)
