import { useMemo, useRef, useState } from 'react'
import { CATEGORIES, PRIORITIES, priorityLabel } from '../utils/constants'
import { CalendarIcon, ChecklistIcon, CloseIcon, LoopIcon, MicIcon, PlusIcon } from './Icons'
import Select from './ui/Select'
import DatePicker from './ui/DatePicker'
import { REPEAT_OPTIONS, repeatLabel } from '../utils/recurrence'
import { quickTask } from '../utils/quickAdd'
import { formatRelative, todayISO } from '../utils/dates'
import { useDictation } from '../hooks/useDictation'

const EMPTY = { title: '', category: CATEGORIES[0], priority: 'medium', dueDate: '', repeat: 'none' }

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c, label: c }))
const PRIORITY_COLORS = { high: 'var(--red)', medium: 'var(--orange)', low: 'var(--green)' }
const PRIORITY_OPTIONS = PRIORITIES.map((p) => ({
  value: p.value,
  label: `Prioridad ${p.label.toLowerCase()}`,
  color: PRIORITY_COLORS[p.value],
}))

// Campo del formulario ↔ campo que detecta el intérprete de frases
const FIELDS = [
  { key: 'dueDate', parsed: 'date' },
  { key: 'priority', parsed: 'priority' },
  { key: 'category', parsed: 'category' },
  { key: 'repeat', parsed: 'repeat' },
]

export default function TaskForm({ onSubmit, initial = EMPTY, submitLabel = 'Añadir', onCancel }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial, dueDate: initial.dueDate ?? '', repeat: initial.repeat ?? 'none' })
  const editing = Boolean(onCancel)
  const canSubmit = Boolean(form.title.trim())
  const titleRef = useRef(null)

  // Escritura natural (solo al crear): lo que el usuario cambia a mano manda,
  // y cada cosa detectada se puede descartar con su ×.
  const [touched, setTouched] = useState(() => new Set())
  const [ignored, setIgnored] = useState(() => new Set())
  const today = todayISO()
  const quick = useMemo(
    () => (!editing && form.title.trim() ? quickTask(form.title, today, { ignore: ignored }) : null),
    [editing, form.title, today, ignored],
  )
  const detected = (key) => {
    if (!quick || touched.has(key)) return undefined
    const p = quick.parsed
    if (key === 'dueDate') return p.date && !ignored.has('date') ? p.date.value : undefined
    if (key === 'category') return p.category && !ignored.has('category') ? p.category.value : p.hint && !ignored.has('category') ? p.hint : undefined
    return p[key] && !ignored.has(key) ? p[key].value : undefined
  }
  const value = (key) => detected(key) ?? form[key]

  const setField = (field) => (v) => {
    setForm((f) => ({ ...f, [field]: v }))
    if (field !== 'title') setTouched((t) => new Set(t).add(field))
  }
  const ignore = (parsedKey) => setIgnored((s) => new Set(s).add(parsedKey))

  const dictation = useDictation({ onText: (text) => setForm((f) => ({ ...f, title: text })) })

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!canSubmit) return
    if (dictation.listening) dictation.stop()
    onSubmit({
      title: quick ? quick.title : form.title,
      category: value('category'),
      priority: value('priority'),
      dueDate: value('dueDate'),
      repeat: value('repeat'),
      subtasks: quick?.subtasks ?? [],
    })
    if (!editing) {
      setForm(EMPTY)
      setTouched(new Set())
      setIgnored(new Set())
    }
  }

  // Lo que la app ha entendido de la frase (chips con × para descartar)
  const chips = []
  if (quick) {
    const d = detected('dueDate')
    if (d) chips.push({ key: 'date', icon: <CalendarIcon />, label: formatRelative(d) })
    const r = detected('repeat')
    if (r && r !== 'none') chips.push({ key: 'repeat', icon: <LoopIcon width={12} height={12} strokeWidth={2} />, label: repeatLabel(r) })
    const p = detected('priority')
    if (p) chips.push({ key: 'priority', dot: PRIORITY_COLORS[p], label: `Prioridad ${priorityLabel(p).toLowerCase()}` })
    const c = detected('category')
    if (c) chips.push({ key: 'category', label: c })
    if (quick.subtasks.length) chips.push({ key: 'subtasks', icon: <ChecklistIcon width={12} height={12} />, label: `${quick.subtasks.length} subtareas` })
  }
  const showTitle = quick && quick.title !== form.title.trim() && chips.length > 0

  return (
    <form className={`glass task-form ${editing ? 'is-editing' : ''}`} onSubmit={handleSubmit}>
      <div className="task-form-main">
        <input
          ref={titleRef}
          className="task-form-title"
          type="text"
          placeholder={editing ? 'Título de la tarea' : dictation.listening ? 'Te escucho…' : 'Nueva tarea'}
          value={form.title}
          onChange={(e) => setField('title')(e.target.value)}
          aria-label="Título de la tarea"
          autoFocus={editing}
        />
        {!editing && dictation.supported && (
          <button
            type="button"
            className={`mic-btn ${dictation.listening ? 'is-listening' : ''}`}
            onClick={() => (dictation.listening ? dictation.stop() : dictation.start(form.title))}
            aria-label={dictation.listening ? 'Dejar de dictar' : 'Dictar la tarea'}
            aria-pressed={dictation.listening}
            title={dictation.listening ? 'Dejar de dictar' : 'Dictar la tarea'}
          >
            <MicIcon width={19} height={19} />
          </button>
        )}
        {!editing && (
          <button type="submit" className={`add-btn ${canSubmit ? 'is-ready' : ''}`} disabled={!canSubmit} aria-label="Añadir tarea">
            <PlusIcon />
          </button>
        )}
      </div>

      {!editing && (
        <div className={`qa-reveal ${chips.length || dictation.error ? 'is-open' : ''}`}>
          <div className="qa-clip">
            <div className="qa-row" aria-live="polite">
              {dictation.error ? (
                <span className="qa-error">{dictation.error}</span>
              ) : (
                <>
                  {showTitle && <span className="qa-title">«{quick.title}»</span>}
                  {chips.map((c) => (
                    <span key={c.key} className="qa-chip">
                      {c.dot && <i className="dot" style={{ background: c.dot }} />}
                      {c.icon}
                      {c.label}
                      <button type="button" onClick={() => ignore(c.key)} aria-label={`No usar «${c.label}»`} title="Descartar">
                        <CloseIcon width={10} height={10} />
                      </button>
                    </span>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="task-form-row">
        <Select label="Categoría" value={value('category')} onChange={setField('category')} options={CATEGORY_OPTIONS} />
        <Select label="Prioridad" value={value('priority')} onChange={setField('priority')} options={PRIORITY_OPTIONS} />
        <DatePicker value={value('dueDate')} onChange={setField('dueDate')} />
        <Select label="Repetir" value={value('repeat')} onChange={setField('repeat')} options={REPEAT_OPTIONS} />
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
