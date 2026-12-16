import { memo, useState } from 'react'
import TaskForm from './TaskForm'
import { priorityLabel } from '../utils/constants'
import { formatRelative, todayISO } from '../utils/dates'
import { CalendarIcon, CheckIcon, LoopIcon, PencilIcon, TrashIcon } from './Icons'
import { normalizeRepeat, repeatLabel } from '../utils/recurrence'

function isOverdue(task, today) {
  if (!task.dueDate || task.completed) return false
  return task.dueDate < today
}

function TaskItem({ task, today = todayISO(), onToggle, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false)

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
    <li className={`glass task-item ${isNew ? 'task-enter' : ''} priority-${task.priority} ${task.completed ? 'is-done' : ''}`}>
      <button
        type="button"
        role="checkbox"
        aria-checked={task.completed}
        className="check"
        onClick={() => onToggle(task.id)}
        aria-label={task.completed ? 'Marcar como pendiente' : 'Marcar como completada'}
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
        </div>
      </div>

      <div className="task-actions">
        <button className="icon-btn" onClick={() => setEditing(true)} aria-label="Editar tarea" title="Editar">
          <PencilIcon />
        </button>
        <button className="icon-btn danger" onClick={() => onDelete(task.id)} aria-label="Eliminar tarea" title="Eliminar">
          <TrashIcon />
        </button>
      </div>
    </li>
  )
}

// Solo se vuelve a pintar si cambia su tarea (o el día, que se comprueba al renderizar)
export default memo(TaskItem)
