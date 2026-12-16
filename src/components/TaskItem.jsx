import { memo, useState, useSyncExternalStore } from 'react'
import TaskForm from './TaskForm'
import { priorityLabel } from '../utils/constants'
import { formatRelative, todayISO } from '../utils/dates'
import { CalendarIcon, CheckIcon, ChecklistIcon, ChevronIcon, CloseIcon, LoopIcon, PencilIcon, PlusIcon, TrashIcon } from './Icons'
import { normalizeRepeat, repeatLabel } from '../utils/recurrence'
import { FocusTime } from './focus/FocusChip'
import { useFocus } from '../hooks/focusContext'
import { minutesFor } from '../utils/focusLog'
import { MAX_SUBTASK, MAX_SUBTASKS, addSubtask, listOf, progress, removeSubtask, toggleSubtask } from '../utils/subtasks'

// Subtareas abiertas o cerradas: solo en este dispositivo (no va en la tarea ni se sincroniza).
// Un único objeto compartido { [taskId]: true }; cada tarea solo se vuelve a pintar si cambia la suya.
const OPEN_KEY = 'todo.ui.openSubtasks'
let openMap = (() => {
  try {
    const v = JSON.parse(localStorage.getItem(OPEN_KEY))
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  } catch {
    return {}
  }
})()
const openListeners = new Set()
const subscribeOpen = (fn) => (openListeners.add(fn), () => openListeners.delete(fn))
function setSubsOpen(id, value) {
  if (Boolean(openMap[id]) === value) return
  openMap = { ...openMap }
  if (value) openMap[id] = true
  else delete openMap[id]
  try {
    localStorage.setItem(OPEN_KEY, JSON.stringify(openMap))
  } catch {
    /* almacenamiento no disponible: se recuerda hasta recargar */
  }
  openListeners.forEach((fn) => fn())
}
const useSubsOpen = (id) => useSyncExternalStore(subscribeOpen, () => Boolean(openMap[id]))

function isOverdue(task, today) {
  if (!task.dueDate || task.completed) return false
  return task.dueDate < today
}

function TaskItem({ task, today = todayISO(), onToggle, onUpdate, onSubtasks, onDelete }) {
  const [editing, setEditing] = useState(false)
  const open = useSubsOpen(task.id)
  const setOpen = (v) => setSubsOpen(task.id, typeof v === 'function' ? v(open) : v)
  // El foco va al campo solo al abrir desde ☑, no al recargar con la tarea ya abierta
  const [focusAdd, setFocusAdd] = useState(false)
  const [draft, setDraft] = useState('')
  const subs = listOf(task)
  const sp = progress(task)
  const focusCtx = useFocus()
  const focusMinutes = focusCtx ? minutesFor(focusCtx.log, 'task', task.id) : 0
  const addSub = (e) => {
    e.preventDefault()
    if (!draft.trim()) return
    onSubtasks(task.id, (list) => addSubtask(list, draft))
    setDraft('')
  }

  if (editing) {
    return (
      <li className="task-enter">
        <TaskForm
          initial={task}
          submitLabel="Guardar"
          onCancel={() => setEditing(false)}
          onSubmit={(data) => {
            onUpdate(task.id, { ...data, title: data.title.trim(), dueDate: data.dueDate || null, repeat: normalizeRepeat(data.repeat) })
            setEditing(false)
          }}
        />
      </li>
    )
  }

  const overdue = isOverdue(task, today)
  // Solo la tarea recién creada entra con movimiento; las existentes se pintan en su sitio
  const isNew = Date.now() - Date.parse(task.createdAt ?? 0) < 1500

  return (
    <li className={`glass task-item ${isNew ? 'task-enter' : ''} priority-${task.priority} ${task.completed ? 'is-done' : ''} ${open ? 'is-open' : ''}`}>
      <button
        type="button"
        role="checkbox"
        aria-checked={task.completed}
        className={`check ${sp.all && !task.completed ? 'is-ready' : ''}`}
        onClick={() => onToggle(task.id)}
        aria-label={task.completed ? 'Marcar como pendiente' : 'Marcar como completada'}
        title={sp.all && !task.completed ? 'Todas las subtareas hechas: ¡complétala!' : undefined}
      >
        <CheckIcon width={13} height={13} />
      </button>

      <div className="task-body">
        <p className="task-title">{task.title}</p>
        <div className="task-meta">
          <span className={`tag tag-${task.priority}`}>
            <i className="dot" />
            {priorityLabel(task.priority)}
          </span>
          <span className="tag">{task.category}</span>
          {task.dueDate && (
            <span className={`tag ${overdue ? 'tag-overdue' : ''}`}>
              <CalendarIcon />
              {overdue ? 'Vencida · ' : ''}
              {formatRelative(task.dueDate)}
            </span>
          )}
          {repeatLabel(task.repeat) && (
            <span className="tag tag-repeat">
              <LoopIcon width={12} height={12} strokeWidth={2} />
              {repeatLabel(task.repeat)}
            </span>
          )}
          {focusMinutes > 0 && <FocusTime minutes={focusMinutes} className="tag" />}
          {sp.total > 0 && (
            <button type="button" className={`tag tag-subs ${sp.all ? 'is-all' : ''}`} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={`Subtareas: ${sp.done} de ${sp.total}. ${open ? 'Ocultar' : 'Mostrar'}`}>
              <ChecklistIcon width={12} height={12} />
              {sp.done}/{sp.total}
              <ChevronIcon className="subs-chevron" width={11} height={11} />
            </button>
          )}
        </div>
        {sp.total > 0 && (
          <div className="subs-bar" aria-hidden="true">
            <span style={{ transform: `scaleX(${sp.done / sp.total})` }} />
          </div>
        )}
      </div>

      <div className="task-actions">
        {sp.total === 0 && (
          <button className="icon-btn" onClick={() => { setFocusAdd(!open); setOpen((v) => !v) }} aria-label="Añadir subtareas" aria-expanded={open} title="Subtareas">
            <ChecklistIcon />
          </button>
        )}
        <button className="icon-btn" onClick={() => setEditing(true)} aria-label="Editar tarea" title="Editar">
          <PencilIcon />
        </button>
        <button className="icon-btn danger" onClick={() => onDelete(task.id)} aria-label="Eliminar tarea" title="Eliminar">
          <TrashIcon />
        </button>
      </div>

      <div className={`subs-reveal ${open ? 'is-open' : ''}`}>
        <div className="subs-clip">
          {open && (
            <div className="subs">
              {subs.length > 0 && (
                <ul className="subs-list">
                  {subs.map((s) => (
                    <li key={s.id} className={`sub ${s.done ? 'is-done' : ''}`}>
                      <button type="button" role="checkbox" aria-checked={s.done} className="sub-toggle" onClick={() => onSubtasks(task.id, (list) => toggleSubtask(list, s.id))}>
                        <span className={`td-tick ${s.done ? 'is-done' : ''}`}>
                          <CheckIcon width={11} height={11} />
                        </span>
                        <span className="sub-title">{s.title}</span>
                      </button>
                      <button type="button" className="icon-btn sub-remove" onClick={() => onSubtasks(task.id, (list) => removeSubtask(list, s.id))} aria-label={`Quitar ${s.title}`}>
                        <CloseIcon width={12} height={12} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {subs.length < MAX_SUBTASKS && (
                <form className="td-add subs-add" onSubmit={addSub}>
                  <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={subs.length ? 'Añadir otra subtarea' : 'Primera subtarea'} aria-label="Nueva subtarea" maxLength={MAX_SUBTASK} autoFocus={focusAdd && subs.length === 0} />
                  <button type="submit" className="icon-btn" disabled={!draft.trim()} aria-label="Añadir subtarea">
                    <PlusIcon width={16} height={16} />
                  </button>
                </form>
              )}
              <button type="button" className="subs-hide" onClick={() => setOpen(false)}>
                Ocultar subtareas
              </button>
            </div>
          )}
        </div>
      </div>
    </li>
  )
}

// Solo se vuelve a pintar si cambia su tarea (o el día, que se comprueba al renderizar)
export default memo(TaskItem)
