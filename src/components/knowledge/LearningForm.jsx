import { useState } from 'react'
import KnowledgeIcon, { LEARN_AREAS } from './KnowledgeIcons'

const MAX_NAME = 80

// Selector de área de conocimiento (formulario y edición del workspace)
export function AreaPicker({ value, onChange }) {
  return (
    <div className="kh-area-pick" role="radiogroup" aria-label="Área">
      {Object.entries(LEARN_AREAS).map(([k, a]) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={value === k}
          className={`kh-area-choice ${value === k ? 'is-selected' : ''}`}
          style={{ '--h': a.color }}
          onClick={() => onChange(k)}
        >
          <KnowledgeIcon name={a.icon} size={17} />
          <span>{a.label}</span>
        </button>
      ))}
    </div>
  )
}

// Formulario para crear un conocimiento nuevo (se muestra dentro de <Sheet>)
export default function LearningForm({ onSubmit, onCancel }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [area, setArea] = useState('code')
  const [status, setStatus] = useState('planned')
  const color = LEARN_AREAS[area].color

  const submit = (e) => {
    e.preventDefault()
    if (!name.trim()) return
    onSubmit({ name: name.trim(), description: description.trim(), area, status })
  }

  return (
    <form className="habit-form" onSubmit={submit} style={{ '--h': color, '--on-h': '#00151c' }}>
      <div className="habit-form-head">
        <h2 id="learning-form-title">Nuevo conocimiento</h2>
        <p>Divídelo después en pasos para seguir tu progreso</p>
      </div>

      <div className="habit-preview">
        <span className="habit-icon-tile">
          <KnowledgeIcon name={LEARN_AREAS[area].icon} size={22} />
        </span>
        <span className="habit-preview-name">{name.trim() || '¿Qué quieres aprender?'}</span>
      </div>

      <label className="habit-field">
        <span>Nombre</span>
        <input className="habit-input" value={name} maxLength={MAX_NAME} placeholder="Ej. TypeScript avanzado" autoFocus onChange={(e) => setName(e.target.value)} />
        <span className="habit-field-meta">{`${name.length}/${MAX_NAME}`}</span>
      </label>

      <label className="habit-field">
        <span>Descripción (opcional)</span>
        <textarea className="habit-input lw-textarea" rows={2} maxLength={400} value={description} placeholder="Qué quieres conseguir" onChange={(e) => setDescription(e.target.value)} />
      </label>

      <div className="habit-field">
        <span>Área</span>
        <AreaPicker value={area} onChange={setArea} />
      </div>

      <div className="habit-field">
        <span>Estado inicial</span>
        <div className="lw-status-pick" role="radiogroup" aria-label="Estado inicial">
          {[
            ['planned', 'Por aprender'],
            ['learning', 'Aprendiendo'],
          ].map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={status === k} className={`chip lw-status-chip s-${k} ${status === k ? 'is-selected' : ''}`} onClick={() => setStatus(k)}>
              <span className="kh-legend-dot" />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="habit-form-actions">
        <button type="button" className="btn btn-glass" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-habit" disabled={!name.trim()}>
          Crear conocimiento
        </button>
      </div>
    </form>
  )
}
