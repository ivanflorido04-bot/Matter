import { useState } from 'react'
import RoutineCard from './RoutineCard'
import RoutineForm from './RoutineForm'
import HabitIcon from '../habits/HabitIcon'
import Sheet from '../ui/Sheet'
import { ChevronIcon, PlusIcon } from '../Icons'
import { MAX_ROUTINES, daysLabel, isScheduled } from '../../utils/routines'
import { formatDate } from '../../utils/format'

export default function RoutinesSection({ api, onCompleted, onReopened }) {
  const { today, routines, archived, log, addRoutine, updateRoutine, archiveRoutine, restoreRoutine, toggleStepToday } = api
  // El contenido del panel se conserva mientras se anima el cierre
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheet, setSheetData] = useState(null) // { mode: 'new' } | { mode: 'edit', routine }
  const setSheet = (value) => {
    if (value) setSheetData(value)
    setSheetOpen(Boolean(value))
  }
  const [showArchived, setShowArchived] = useState(false)

  const todayList = routines.filter((r) => isScheduled(r, today))
  const otherList = routines.filter((r) => !isScheduled(r, today))
  const doneToday = todayList.filter((r) => log[r.id]?.[today]?.done).length
  const dateText = formatDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })
  const full = routines.length >= MAX_ROUTINES

  const handleToggle = (routineId, stepId) => {
    const res = toggleStepToday(routineId, stepId)
    const routine = routines.find((r) => r.id === routineId)
    if (res.completed) onCompleted?.(routine)
    if (res.reopened) onReopened?.(routine)
    return res
  }

  const submit = (input) => {
    const res = sheet?.mode === 'edit' ? updateRoutine(sheet.routine.id, input) : addRoutine(input)
    if (res.ok) setSheet(null)
    return res
  }

  const card = (r, i) => (
    <RoutineCard
      key={r.id}
      routine={r}
      index={i}
      days={log[r.id] ?? {}}
      today={today}
      onToggleStep={handleToggle}
      onEdit={(routine) => setSheet({ mode: 'edit', routine })}
      onArchive={archiveRoutine}
    />
  )

  return (
    <div className="habits routines">
      <header className="hero habits-hero">
        <div>
          <p className="hero-date">{dateText}</p>
          <h1>Mis rutinas</h1>
          <p className="hero-sub">
            {routines.length === 0
              ? 'Crea tu primera rutina para empezar'
              : todayList.length === 0
                ? 'Hoy no te toca ninguna rutina'
                : `${doneToday} de ${todayList.length} completada${todayList.length === 1 ? '' : 's'} hoy`}
          </p>
        </div>
        {routines.length > 0 && (
          <button type="button" className="btn btn-primary new-habit" onClick={() => setSheet({ mode: 'new' })} disabled={full} title={full ? `Máximo ${MAX_ROUTINES} rutinas` : undefined}>
            <PlusIcon width={16} height={16} />
            Nueva rutina
          </button>
        )}
      </header>

      {todayList.length > 0 && (
        <div className="habits-progress" aria-hidden="true">
          <span style={{ width: `${(doneToday / todayList.length) * 100}%` }} />
        </div>
      )}

      {routines.length === 0 ? (
        <div className="glass habits-empty">
          <span className="habits-empty-icon">
            <HabitIcon name="sun" size={28} />
          </span>
          <strong>Tus rutinas, paso a paso</strong>
          <p>Crea rutinas como la de mañana o la de noche, elige qué días tocan y márcalas paso a paso cada día.</p>
          <button type="button" className="btn btn-primary" onClick={() => setSheet({ mode: 'new' })}>
            <PlusIcon width={16} height={16} />
            Crear rutina
          </button>
        </div>
      ) : (
        <>
          {todayList.length > 0 && (
            <section className="routine-group" aria-labelledby="routines-today">
              <h2 id="routines-today" className="routine-group-title">Hoy</h2>
              <div className="habits-grid">{todayList.map(card)}</div>
            </section>
          )}
          {otherList.length > 0 && (
            <section className="routine-group" aria-labelledby="routines-other">
              <h2 id="routines-other" className="routine-group-title">Otros días</h2>
              <div className="habits-grid">{otherList.map((r, i) => card(r, i + todayList.length))}</div>
            </section>
          )}
        </>
      )}

      {archived.length > 0 && (
        <div className="archived">
          <button type="button" className={`history-toggle ${showArchived ? 'is-open' : ''}`} onClick={() => setShowArchived((v) => !v)} aria-expanded={showArchived}>
            Eliminadas ({archived.length})
            <ChevronIcon />
          </button>
          <div className={`history-reveal ${showArchived ? 'is-open' : ''}`}>
            <div className="history-clip">
              <ul className="archived-list">
                {archived.map((r) => (
                  <li key={r.id} style={{ '--h': r.color }}>
                    <span className="habit-icon-tile is-small">
                      <HabitIcon name={r.icon} size={16} />
                    </span>
                    <span className="archived-name">{r.name}</span>
                    <span className="archived-meta">{daysLabel(r.days)}</span>
                    <button type="button" className="chip" onClick={() => restoreRoutine(r.id)} disabled={full}>
                      Restaurar
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      <Sheet open={sheetOpen} onClose={() => setSheet(null)} labelledBy="routine-form-title">
        {sheet && (
          <RoutineForm
            key={sheet.mode === 'edit' ? sheet.routine.id : `new-${sheetOpen}`}
            initial={sheet.mode === 'edit' ? sheet.routine : null}
            onSubmit={submit}
            onCancel={() => setSheet(null)}
          />
        )}
      </Sheet>
    </div>
  )
}
