import { useCallback, useEffect, useRef, useState } from 'react'
import KnowledgeIcon, { LEARN_AREAS } from './KnowledgeIcons'
import RichTextEditor from './RichTextEditor'
import FloatingWindow from './FloatingWindow'
import { AreaPicker } from './LearningForm'
import { LEARN_STATUS } from './LearningCard'
import { SaveState, useAutosave } from './autosave'
import { autoStatus, uid } from './useKnowledge'
import { Ring } from '../challenges/shared'
import { CheckIcon, CloseIcon, PencilIcon, PlusIcon, TrashIcon } from '../Icons'
import { relativeDay } from './shared'
import FocusChip, { FocusTime } from '../focus/FocusChip'
import { useFocus } from '../../hooks/focusContext'
import { minutesFor } from '../../utils/focusLog'

// Learning Workspace: ventana flotante que se expande desde la tarjeta.
// Izquierda: información, progreso y pasos. Derecha: bloc de notas con guardado automático.
export default function LearningWorkspace({ item, update, remove, onClose }) {
  const area = LEARN_AREAS[item.area] ?? LEARN_AREAS.mind
  const status = LEARN_STATUS[item.status] ? item.status : 'planned'
  const steps = item.steps
  const done = steps.filter((s) => s.done).length
  const pct = Math.min(100, Math.max(0, Math.round(item.progress ?? 0)))
  const focusCtx = useFocus()
  const focusMinutes = focusCtx ? minutesFor(focusCtx.log, 'learning', item.id) : 0
  const [editing, setEditing] = useState(false)
  const deleting = useRef(false)

  const card = useCallback(() => document.querySelector(`[data-learn-id="${CSS.escape(item.id)}"]`), [item.id])
  const notes = useAutosave((html) => update(item.id, { notes: html }))

  const endEditing = useCallback(() => {
    setEditing(false)
    requestAnimationFrame(() => document.querySelector('.lw-edit-btn')?.focus({ preventScroll: true }))
  }, [])
  // Escape primero termina la edición
  const onEscape = useCallback(() => {
    if (!editing) return false
    endEditing()
    return true
  }, [editing, endEditing])

  const handleClose = useCallback(() => {
    if (deleting.current) remove(item.id)
    onClose()
  }, [item.id, remove, onClose])

  // ---------- Pasos ----------
  const setSteps = (fn) =>
    update(item.id, (w) => {
      const next = fn(w.steps ?? [])
      return { ...w, steps: next, status: autoStatus(w.status ?? item.status, next) }
    })
  const addStep = (text) => setSteps((s) => [...s, { id: uid(), text, done: false }])
  const toggleStep = (id) => setSteps((s) => s.map((x) => (x.id === id ? { ...x, done: !x.done } : x)))
  const renameStep = (id, text) => setSteps((s) => s.map((x) => (x.id === id ? { ...x, text } : x)))
  const removeStep = (id) => setSteps((s) => s.filter((x) => x.id !== id))

  const togglePin = () => update(item.id, { pinned: !item.pinned }, { touch: false })

  const titleId = `lw-title-${item.id}`

  return (
    <FloatingWindow
      origin={card}
      onClose={handleClose}
      onBeforeClose={notes.flush}
      onEscape={onEscape}
      morphBack={() => !deleting.current}
      labelledBy={titleId}
      className={`s-${status}`}
      style={{ '--h': area.color }}
    >
      {(close) => (
        <>
          <header className="lw-head">
            <span className="habit-icon-tile">
              <KnowledgeIcon name={area.icon} size={22} />
            </span>
            <div className="lw-head-title">
              <h2 id={titleId}>{item.name}</h2>
              <span className="lw-head-meta">
                <span className={`c-status kh-status s-${status}`}>
                  {status === 'mastered' && <KnowledgeIcon name="check" size={12} strokeWidth={2.6} />}
                  {LEARN_STATUS[status].label}
                </span>
                <span className="lw-head-area">{area.label}</span>
                <FocusTime minutes={focusMinutes} />
              </span>
              {status !== 'mastered' && <FocusChip link={{ kind: 'learning', id: item.id }} title={item.name} label="Estudiar" className="lw-focus" />}
            </div>
            <div className="lw-head-progress" aria-label={`Progreso ${pct}%`}>
              <Ring pct={pct / 100} size={36} stroke={4} />
              <span>
                {pct}
                <small>%</small>
              </span>
            </div>
            <div className="lw-actions">
              <button
                type="button"
                className={`icon-btn lw-action ${item.pinned ? 'is-on' : ''}`}
                onClick={togglePin}
                aria-pressed={!!item.pinned}
                aria-label={item.pinned ? 'Desfijar' : 'Fijar'}
                title={item.pinned ? 'Desfijar' : 'Fijar'}
              >
                <KnowledgeIcon name="pin" size={18} fill={item.pinned ? 'currentColor' : 'none'} />
              </button>
              <button
                type="button"
                className={`icon-btn lw-action lw-edit-btn ${editing ? 'is-on' : ''}`}
                onClick={() => (editing ? endEditing() : setEditing(true))}
                aria-pressed={editing}
                aria-label={editing ? 'Terminar edición' : 'Editar'}
                title={editing ? 'Terminar edición' : 'Editar'}
              >
                {editing ? <CheckIcon width={17} height={17} /> : <PencilIcon width={17} height={17} />}
              </button>
              <button type="button" className="icon-btn lw-action lw-close" onClick={close} aria-label="Cerrar" title="Cerrar (Esc)">
                <CloseIcon width={15} height={15} />
              </button>
            </div>
          </header>

          <div className="lw-body">
            <div className="lw-col lw-info">
              {editing ? (
                <EditInfo
                  item={item}
                  status={status}
                  update={update}
                  onDone={endEditing}
                  onDelete={() => {
                    deleting.current = true
                    close()
                  }}
                />
              ) : (
                <p className={`lw-desc ${item.description ? '' : 'is-empty'}`}>
                  {item.description || 'Sin descripción. Toca editar para añadir una.'}
                </p>
              )}

              <div className="lw-progress">
                <div className="lw-progress-row">
                  <span>
                    {steps.length ? `${done} de ${steps.length} paso${steps.length === 1 ? '' : 's'} completado${done === 1 ? '' : 's'}` : 'Progreso'}
                  </span>
                  <span className="kh-learn-pct">
                    {pct}
                    <small>%</small>
                  </span>
                </div>
                <span className="kh-bar lw-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Progreso">
                  <span style={{ transform: `scaleX(${pct / 100})` }} />
                </span>
                <span className="lw-updated">
                  <KnowledgeIcon name="clock" size={12} />
                  Actualizado {relativeDay(item.updatedAt).toLowerCase()}
                </span>
              </div>

              <Steps steps={steps} onAdd={addStep} onToggle={toggleStep} onRename={renameStep} onRemove={removeStep} />
            </div>

            <div className="lw-col lw-notes">
              <div className="lw-notes-head">
                <h3>
                  <KnowledgeIcon name="note" size={15} />
                  Notas
                </h3>
                <SaveState state={notes.state} />
              </div>
              <RichTextEditor
                initialHtml={item.notes}
                onChange={notes.change}
                label={`Notas de ${item.name}`}
                placeholder="Escribe aquí tus apuntes, ideas y enlaces…"
              />
            </div>
          </div>
        </>
      )}
    </FloatingWindow>
  )
}

// Edición en línea del nombre, la descripción, el área y el estado (y eliminar)
function EditInfo({ item, status, update, onDone, onDelete }) {
  const [confirm, setConfirm] = useState(false)
  const [name, setName] = useState(item.name)
  const [desc, setDesc] = useState(item.description ?? '')
  const nameRef = useRef(null)
  const latest = useRef({})
  latest.current = { item, name, desc }

  const commit = (patch) => update(item.id, patch)
  const saveName = () => {
    const v = name.trim()
    if (v && v !== item.name) commit({ name: v })
    else setName(item.name)
  }
  const saveDesc = () => desc.trim() !== (item.description ?? '') && commit({ description: desc.trim() })

  useEffect(() => {
    nameRef.current?.focus()
    // Al terminar la edición (✓, Escape o cerrar) se guarda lo escrito
    return () => {
      const { item: it, name: n, desc: d } = latest.current
      const patch = {}
      if (n.trim() && n.trim() !== it.name) patch.name = n.trim()
      if (d.trim() !== (it.description ?? '')) patch.description = d.trim()
      if (Object.keys(patch).length) update(it.id, patch)
    }
  }, [update])

  return (
    <div className="lw-edit">
      <label className="habit-field">
        <span>Nombre</span>
        <input
          ref={nameRef}
          className="habit-input"
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
          onBlur={saveName}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              saveName()
              onDone()
            }
          }}
        />
      </label>
      <label className="habit-field">
        <span>Descripción</span>
        <textarea className="habit-input lw-textarea" value={desc} rows={3} maxLength={400} onChange={(e) => setDesc(e.target.value)} onBlur={saveDesc} />
      </label>
      <div className="habit-field">
        <span>Estado</span>
        <div className="lw-status-pick" role="radiogroup" aria-label="Estado">
          {Object.entries(LEARN_STATUS).map(([k, s]) => (
            <button key={k} type="button" role="radio" aria-checked={status === k} className={`chip lw-status-chip s-${k} ${status === k ? 'is-selected' : ''}`} onClick={() => commit({ status: k })}>
              <span className="kh-legend-dot" />
              {s.label}
            </button>
          ))}
        </div>
      </div>
      <div className="habit-field">
        <span>Área</span>
        <AreaPicker value={item.area} onChange={(area) => commit({ area })} />
      </div>
      <div className="lw-danger">
        {confirm ? (
          <>
            <span>¿Eliminar este conocimiento con sus pasos y notas?</span>
            <button type="button" className="btn btn-glass lw-danger-btn" onClick={() => setConfirm(false)}>
              Cancelar
            </button>
            <button type="button" className="btn btn-danger lw-danger-btn" onClick={onDelete}>
              Eliminar
            </button>
          </>
        ) : (
          <button type="button" className="lw-delete-link" onClick={() => setConfirm(true)}>
            <TrashIcon width={14} height={14} />
            Eliminar conocimiento
          </button>
        )}
      </div>
    </div>
  )
}

function Steps({ steps, onAdd, onToggle, onRename, onRemove }) {
  const [draft, setDraft] = useState('')
  const submit = (e) => {
    e.preventDefault()
    const v = draft.trim()
    if (!v) return
    onAdd(v)
    setDraft('')
  }
  return (
    <section className="lw-steps" aria-label="Pasos y conceptos">
      <h3 className="lw-section-title">Pasos y conceptos</h3>
      {steps.length === 0 && <p className="lw-steps-empty">Divide lo que quieres aprender en pasos. El progreso se calculará solo al completarlos.</p>}
      <ul className="lw-step-list">
        {steps.map((s) => (
          <StepRow key={s.id} step={s} onToggle={onToggle} onRename={onRename} onRemove={onRemove} />
        ))}
      </ul>
      <form className="lw-add" onSubmit={submit}>
        <PlusIcon width={15} height={15} />
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Añadir paso o concepto" maxLength={140} aria-label="Nuevo paso" />
        <button type="submit" className={`lw-add-btn ${draft.trim() ? 'is-ready' : ''}`} disabled={!draft.trim()}>
          Añadir
        </button>
      </form>
    </section>
  )
}

function StepRow({ step, onToggle, onRename, onRemove }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(step.text)
  const cancelled = useRef(false)
  const finish = () => {
    setEditing(false)
    if (cancelled.current) {
      cancelled.current = false
      return
    }
    const v = text.trim()
    if (!v) onRemove(step.id)
    else if (v !== step.text) onRename(step.id, v)
  }
  return (
    <li className={`lw-step ${step.done ? 'is-done' : ''}`}>
      <button type="button" className="lw-check" role="checkbox" aria-checked={step.done} aria-label={step.text} onClick={() => onToggle(step.id)}>
        <CheckIcon width={13} height={13} />
      </button>
      {editing ? (
        <input
          className="lw-step-input"
          value={text}
          autoFocus
          maxLength={140}
          onChange={(e) => setText(e.target.value)}
          onBlur={finish}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') {
              e.preventDefault()
              cancelled.current = true
              setText(step.text)
              setEditing(false)
            }
          }}
          aria-label="Editar paso"
        />
      ) : (
        <button
          type="button"
          className="lw-step-text"
          onClick={() => {
            cancelled.current = false
            setText(step.text)
            setEditing(true)
          }}
          title="Editar"
        >
          {step.text}
        </button>
      )}
      <button type="button" className="icon-btn danger lw-step-del" onClick={() => onRemove(step.id)} aria-label={`Eliminar «${step.text}»`}>
        <TrashIcon width={15} height={15} />
      </button>
    </li>
  )
}
