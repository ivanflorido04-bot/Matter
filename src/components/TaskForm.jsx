import { useState } from 'react'
import { CATEGORIES, PRIORITIES } from '../utils/constants'
import { PlusIcon } from './Icons'
import Select from './ui/Select'
import DatePicker from './ui/DatePicker'
import { REPEAT_OPTIONS } from '../utils/recurrence'

const EMPTY = { title: '', category: CATEGORIES[0], priority: 'medium', dueDate: '', repeat: 'none' }

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c, label: c }))
const PRIORITY_COLORS = { high: 'var(--red)', medium: 'var(--orange)', low: 'var(--green)' }
const PRIORITY_OPTIONS = PRIORITIES.map((p) => ({
  value: p.value,
  label: `Prioridad ${p.label.toLowerCase()}`,
  color: PRIORITY_COLORS[p.value],
}))

export default function TaskForm({ onSubmit, initial = EMPTY, submitLabel = 'Añadir', onCancel }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial, dueDate: initial.dueDate ?? '', repeat: initial.repeat ?? 'none' })
  const editing = Boolean(onCancel)
  const canSubmit = Boolean(form.title.trim())

  const setField = (field) => (value) => setForm((f) => ({ ...f, [field]: value }))

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!canSubmit) return
    onSubmit(form)
    if (!editing) setForm(EMPTY)
  }

  return (
    <form className={`glass task-form ${editing ? 'is-editing' : ''}`} onSubmit={handleSubmit}>
      <div className="task-form-main">
        <input
          className="task-form-title"
          type="text"
          placeholder={editing ? 'Título de la tarea' : 'Nueva tarea'}
          value={form.title}
          onChange={(e) => setField('title')(e.target.value)}
          aria-label="Título de la tarea"
          autoFocus={editing}
        />
        {!editing && (
          <button type="submit" className={`add-btn ${canSubmit ? 'is-ready' : ''}`} disabled={!canSubmit} aria-label="Añadir tarea">
            <PlusIcon />
          </button>
        )}
      </div>

      <div className="task-form-row">
        <Select label="Categoría" value={form.category} onChange={setField('category')} options={CATEGORY_OPTIONS} />
        <Select label="Prioridad" value={form.priority} onChange={setField('priority')} options={PRIORITY_OPTIONS} />
        <DatePicker value={form.dueDate} onChange={setField('dueDate')} />
        <Select label="Repetir" value={form.repeat} onChange={setField('repeat')} options={REPEAT_OPTIONS} />
      </div>

      {editing && (
        <div className="task-form-actions">
          <button type="button" className="btn btn-glass" onClick={onCancel}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
            {submitLabel}
          </button>
        </div>
      )}
    </form>
  )
}
