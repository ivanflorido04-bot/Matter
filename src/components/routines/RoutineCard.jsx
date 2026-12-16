import { useState } from 'react'
import HabitIcon from '../habits/HabitIcon'
import Heatmap from '../habits/Heatmap'
import RollingNumber from '../streak/RollingNumber'
import { Popover, usePopover } from '../ui/Popover'
import { CheckIcon, ChevronIcon, PencilIcon, TrashIcon } from '../Icons'
import { onColor } from '../../utils/habits'
import FocusChip from '../focus/FocusChip'
import { WEEK, createdDay, dayProgress, daysLabel, nextScheduled, routineCellStatus, routineStats } from '../../utils/routines'

function SmallFlame({ lit }) {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" className={`small-flame ${lit ? 'is-lit' : ''}`} aria-hidden="true">
      <path fill="currentColor" d="M12.6 2.2c.4 2.6-.5 4.4-1.9 5.9-1.5 1.6-3.7 3.3-3.7 6.6A5 5 0 0 0 12 19.8a5 5 0 0 0 5-5.1c0-1.9-.8-3.4-1.6-4.4-.2 1.3-.9 2.2-1.9 2.6.7-3.4-.2-7.6-.9-10.7Z" />
    </svg>
  )
}

function MoreIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="12" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="19" cy="12" r="1.8" />
    </svg>
  )
}

const HEATMAP_TEXTS = { before: 'Antes de crear la rutina', today: 'Hoy · pendiente', missed: 'No completada', done: 'Completada' }

export default function RoutineCard({ routine, days, today, index, onToggleStep, onEdit, onArchive }) {
  const stats = routineStats(routine, days, today)
  const entry = days[today]
  const progress = dayProgress(routine, entry)
  const checked = new Set(entry?.steps ?? [])
  const active = stats.scheduledToday
  const next = active ? null : nextScheduled(routine, today)
  const pop = usePopover()
  const [confirming, setConfirming] = useState(false)
  const [burst, setBurst] = useState(0)
  const [historyOpen, setHistoryOpen] = useState(false)

  const toggle = (stepId) => {
    const res = onToggleStep(routine.id, stepId)
    if (res.completed) setBurst(Date.now())
  }

  const state = !active
    ? next
      ? `Hoy no toca · ${next.inDays === 1 ? 'mañana' : `el ${next.name}`}`
      : 'Hoy no toca'
    : progress.complete
      ? 'Completada hoy'
      : progress.done
        ? `${progress.done} de ${progress.total} pasos`
        : 'Pendiente hoy'

  return (
    <article
      className={`glass habit-card routine-card ${progress.complete ? 'is-done' : ''} ${active ? '' : 'is-off'}`}
      style={{ '--h': routine.color, '--on-h': onColor(routine.color), '--i': index }}
    >
      <header className="habit-head">
        <span className="habit-icon-tile">
          <HabitIcon name={routine.icon} size={22} />
        </span>
        <div className="habit-title">
          <h3>{routine.name}</h3>
          <span className="habit-state">{state}</span>
        </div>

        <button
          type="button"
          ref={pop.triggerRef}
          className="icon-btn habit-more"
          aria-label={`Opciones de ${routine.name}`}
          aria-expanded={pop.open}
          onClick={() => {
            setConfirming(false)
            pop.toggle()
          }}
        >
          <MoreIcon />
        </button>

        {/* Anillo de progreso del día */}
        <span className={`routine-ring ${progress.complete ? 'is-complete' : ''}`} style={{ '--p': progress.total ? progress.done / progress.total : 0 }} aria-hidden="true">
          {burst > 0 && progress.complete && <span key={burst} className="habit-check-burst" />}
          <svg viewBox="0 0 44 44">
            <circle className="routine-ring-track" cx="22" cy="22" r="19" />
            <circle className="routine-ring-fill" cx="22" cy="22" r="19" pathLength="1" />
          </svg>
          {progress.complete ? <CheckIcon width={18} height={18} /> : <span className="routine-ring-count">{progress.done}/{progress.total}</span>}
        </span>
      </header>

      <div className="routine-days" aria-label={`Días: ${daysLabel(routine.days)}`}>
        {WEEK.map((w) => (
          <span key={w.day} className={`routine-day ${routine.days.includes(w.day) ? 'is-on' : ''} ${w.day === new Date().getDay() ? 'is-today' : ''}`} aria-hidden="true">
            {w.short}
          </span>
        ))}
        <span className="routine-days-label">{daysLabel(routine.days)}</span>
      </div>

      <ol className="routine-steps" aria-label={`Pasos de ${routine.name}`}>
        {routine.steps.map((s, i) => {
          const done = checked.has(s.id)
          const isNext = active && !progress.complete && progress.next?.id === s.id
          return (
            <li key={s.id} className={`routine-step ${done ? 'is-done' : ''} ${isNext ? 'is-next' : ''}`} style={{ '--si': i }}>
              <button
                type="button"
                role="checkbox"
                aria-checked={done}
                disabled={!active}
                onClick={() => toggle(s.id)}
                aria-label={`${done ? 'Desmarcar' : 'Marcar'} ${s.title}`}
              >
                <span className="routine-step-check">
                  <CheckIcon width={12} height={12} />
                </span>
                <span className="routine-step-num">{i + 1}</span>
                <span className="routine-step-title">{s.title}</span>
                {isNext && <span className="routine-step-next">Siguiente</span>}
              </button>
              {isNext && <FocusChip link={{ kind: 'routine', id: `${routine.id}:${s.id}`, routineId: routine.id, stepId: s.id }} title={`${s.title} · ${routine.name}`} label="" className="routine-step-focus" />}
            </li>
          )
        })}
      </ol>

      <dl className="habit-stats">
        <div>
          <dt>Racha</dt>
          <dd>
            <SmallFlame lit={stats.current > 0} />
            <RollingNumber value={stats.current} />
          </dd>
        </div>
        <div>
          <dt>Mejor</dt>
          <dd>
            <RollingNumber value={stats.best} />
          </dd>
        </div>
        <div>
          <dt>Total</dt>
          <dd>
            <RollingNumber value={stats.total} />
          </dd>
        </div>
        <div>
          <dt>Cumplimiento</dt>
          <dd>
            {stats.rate == null ? (
              <span className="habit-na">—</span>
            ) : (
              <>
                <RollingNumber value={stats.rate} />
                <small>%</small>
              </>
            )}
          </dd>
        </div>
      </dl>

      <div className="routine-history">
        <button type="button" className={`history-toggle ${historyOpen ? 'is-open' : ''}`} onClick={() => setHistoryOpen((v) => !v)} aria-expanded={historyOpen}>
          Historial
          <ChevronIcon />
        </button>
        <div className={`history-reveal ${historyOpen ? 'is-open' : ''}`}>
          <div className="history-clip">
            {historyOpen && (
              <div className="routine-heatmap">
                <Heatmap days={days} today={today} start={createdDay(routine)} color={routine.color} getStatus={routineCellStatus(routine, days, today)} texts={HEATMAP_TEXTS} />
              </div>
            )}
          </div>
        </div>
      </div>

      <Popover open={pop.open} triggerRef={pop.triggerRef} panelRef={pop.panelRef} align="end" matchWidth={false}>
        {!confirming ? (
          <ul className="menu" role="menu">
            <li
              role="menuitem"
              tabIndex={0}
              className="menu-item"
              style={{ '--i': 0 }}
              onClick={() => {
                pop.close()
                onEdit(routine)
              }}
              onKeyDown={(e) => e.key === 'Enter' && (pop.close(), onEdit(routine))}
            >
              <PencilIcon width={16} height={16} />
              <span>Editar</span>
            </li>
            <li
              role="menuitem"
              tabIndex={0}
              className="menu-item is-danger"
              style={{ '--i': 1 }}
              onClick={() => setConfirming(true)}
              onKeyDown={(e) => e.key === 'Enter' && setConfirming(true)}
            >
              <TrashIcon width={16} height={16} />
              <span>Eliminar</span>
            </li>
          </ul>
        ) : (
          <div className="menu-confirm">
            <p>
              ¿Eliminar <strong>{routine.name}</strong>? Su historial se conserva y podrás restaurarla.
            </p>
            <div>
              <button type="button" className="btn btn-glass" onClick={() => setConfirming(false)}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  pop.close()
                  onArchive(routine.id)
                }}
              >
                Eliminar
              </button>
            </div>
          </div>
        )}
      </Popover>
    </article>
  )
}
