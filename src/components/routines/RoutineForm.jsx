import { useRef, useState } from 'react'
import HabitIcon from '../habits/HabitIcon'
import { ChevronIcon, CloseIcon, PlusIcon } from '../Icons'
import { HABIT_COLORS, HABIT_ICONS, onColor } from '../../utils/habits'
import { DAY_PRESETS, MAX_NAME, MAX_STEP, MAX_STEPS, WEEK, stepId } from '../../utils/routines'

const TEMPLATES = [
  { name: 'Mañana', icon: 'sun', days: [1, 2, 3, 4, 5], steps: ['Beber un vaso de agua', 'Estirar 5 minutos', 'Ducha', 'Planificar el día'] },
  { name: 'Noche', icon: 'moon', days: [0, 1, 2, 3, 4, 5, 6], steps: ['Preparar la ropa de mañana', 'Leer 10 minutos', 'Sin pantallas', 'Dormir'] },
  { name: 'Gimnasio', icon: 'dumbbell', days: [1, 3, 5], steps: ['Calentar', 'Fuerza', 'Cardio', 'Estirar'] },
  { name: 'Estudio', icon: 'study', days: [1, 2, 3, 4, 5], steps: ['Ordenar la mesa', 'Repasar lo de ayer', 'Pomodoro de estudio', 'Resumen en notas'] },
]

const sameDays = (a, b) => a.length === b.length && a.every((d) => b.includes(d))

export default function RoutineForm({ initial, onSubmit, onCancel }) {
  const editing = Boolean(initial)
  const [name, setName] = useState(initial?.name ?? '')
  const [icon, setIcon] = useState(initial?.icon ?? 'sun')
  const [color, setColor] = useState(initial?.color ?? HABIT_COLORS[2])
  const [days, setDays] = useState(initial?.days ?? [0, 1, 2, 3, 4, 5, 6])
  const [steps, setSteps] = useState(() => initial?.steps?.map((s) => ({ ...s })) ?? [])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const draftRef = useRef(null)

  const clearError = () => setError('')
  const toggleDay = (d) => (clearError(), setDays((list) => (list.includes(d) ? list.filter((x) => x !== d) : [...list, d])))
  const addStep = () => {
    const title = draft.trim()
    if (!title || steps.length >= MAX_STEPS) return
    setSteps((list) => [...list, { id: stepId(), title }])
    setDraft('')
    clearError()
    draftRef.current?.focus()
  }
  const editStep = (id, title) => setSteps((list) => list.map((s) => (s.id === id ? { ...s, title } : s)))
  const removeStep = (id) => setSteps((list) => list.filter((s) => s.id !== id))
  const moveStep = (i, dir) =>
    setSteps((list) => {
      const j = i + dir
      if (j < 0 || j >= list.length) return list
      const next = [...list]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
  const useTemplate = (t) => {
    setName(t.name)
    setIcon(t.icon)
    setDays(t.days)
    setSteps(t.steps.map((title) => ({ id: stepId(), title })))
    clearError()
  }

  const submit = (e) => {
    e.preventDefault()
    // Un paso escrito sin pulsar "Añadir" también cuenta
    const all = draft.trim() ? [...steps, { id: stepId(), title: draft.trim() }] : steps
    const res = onSubmit({ name, icon, color, days, steps: all })
    if (res && !res.ok) setError(res.error)
  }

  return (
    <form className="habit-form routine-form" onSubmit={submit} style={{ '--h': color, '--on-h': onColor(color) }}>
      <div className="habit-form-head">
        <h2 id="routine-form-title">{editing ? 'Editar rutina' : 'Nueva rutina'}</h2>
        <p>Una lista de pasos que sigues en orden</p>
      </div>

      <div className="habit-preview">
        <span className="habit-icon-tile">
          <HabitIcon name={icon} size={22} />
        </span>
        <span className="habit-preview-name">{name.trim() || 'Nombre de la rutina'}</span>
      </div>

      {!editing && !name && !steps.length && (
        <div className="habit-suggestions">
          {TEMPLATES.map((t) => (
            <button key={t.name} type="button" className="chip" onClick={() => useTemplate(t)}>
              {t.name}
            </button>
          ))}
        </div>
      )}

      <label className="habit-field">
        <span>Nombre</span>
        <input
          className="habit-input"
          value={name}
          maxLength={MAX_NAME}
          placeholder="Ej. Rutina de mañana"
          autoFocus={!editing}
          onChange={(e) => (setName(e.target.value), clearError())}
        />
      </label>

      <div className="habit-field">
        <span>
          Pasos <em className="routine-field-count">{steps.length}/{MAX_STEPS}</em>
        </span>
        {steps.length > 0 && (
          <ol className="routine-edit-steps">
            {steps.map((s, i) => (
              <li key={s.id} className="routine-edit-step">
                <span className="routine-step-num">{i + 1}</span>
                <input
                  className="habit-input"
                  value={s.title}
                  maxLength={MAX_STEP}
                  aria-label={`Paso ${i + 1}`}
                  onChange={(e) => editStep(s.id, e.target.value)}
                />
                <button type="button" className="icon-btn" onClick={() => moveStep(i, -1)} disabled={i === 0} aria-label={`Subir paso ${i + 1}`}>
                  <ChevronIcon style={{ transform: 'rotate(180deg)' }} />
                </button>
                <button type="button" className="icon-btn" onClick={() => moveStep(i, 1)} disabled={i === steps.length - 1} aria-label={`Bajar paso ${i + 1}`}>
                  <ChevronIcon />
                </button>
                <button type="button" className="icon-btn danger" onClick={() => removeStep(s.id)} aria-label={`Quitar paso ${i + 1}`}>
                  <CloseIcon width={14} height={14} />
                </button>
              </li>
            ))}
          </ol>
        )}
        {steps.length < MAX_STEPS && (
          <div className="routine-add-step">
            <input
              ref={draftRef}
              className="habit-input"
              value={draft}
              maxLength={MAX_STEP}
              placeholder={steps.length ? 'Añadir otro paso' : 'Primer paso, ej. Beber agua'}
              aria-label="Nuevo paso"
              onChange={(e) => (setDraft(e.target.value), clearError())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addStep()
                }
              }}
            />
            <button type="button" className="btn btn-glass routine-add-btn" onClick={addStep} disabled={!draft.trim()} aria-label="Añadir paso">
              <PlusIcon width={16} height={16} />
            </button>
          </div>
        )}
      </div>

      <div className="habit-field">
        <span>Días</span>
        <div className="routine-day-picker" role="group" aria-label="Días de la semana">
          {WEEK.map((w) => (
            <button
              key={w.day}
              type="button"
              aria-pressed={days.includes(w.day)}
              aria-label={w.name}
              className={`routine-day-toggle ${days.includes(w.day) ? 'is-on' : ''}`}
              onClick={() => toggleDay(w.day)}
            >
              {w.short}
            </button>
          ))}
        </div>
        <div className="habit-suggestions routine-presets">
          {DAY_PRESETS.map((p) => (
            <button key={p.label} type="button" className={`chip ${sameDays(days, p.days) ? 'is-selected' : ''}`} onClick={() => (setDays(p.days), clearError())}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="habit-field">
        <span>Icono</span>
        <div className="icon-grid" role="radiogroup" aria-label="Icono">
          {HABIT_ICONS.map((i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={icon === i}
              aria-label={i}
              className={`icon-choice ${icon === i ? 'is-selected' : ''}`}
              onClick={() => setIcon(i)}
            >
              <HabitIcon name={i} size={19} />
            </button>
          ))}
        </div>
      </div>

      <div className="habit-field">
        <span>Color</span>
        <div className="color-row" role="radiogroup" aria-label="Color">
          {HABIT_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={color === c}
              aria-label={c}
              className={`color-choice ${color === c ? 'is-selected' : ''}`}
              style={{ '--c': c }}
              onClick={() => setColor(c)}
            />
          ))}
        </div>
      </div>

      <p className={`habit-field-meta is-error routine-error ${error ? 'is-visible' : ''}`} role="alert">
        {error}
      </p>

      <div className="habit-form-actions">
        <button type="button" className="btn btn-glass" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-habit" disabled={!name.trim()}>
          {editing ? 'Guardar' : 'Crear rutina'}
        </button>
      </div>
    </form>
  )
}
