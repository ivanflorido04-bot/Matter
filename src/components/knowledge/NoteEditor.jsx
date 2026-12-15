import { useCallback, useEffect, useRef, useState } from 'react'
import KnowledgeIcon from './KnowledgeIcons'
import RichTextEditor from './RichTextEditor'
import FloatingWindow from './FloatingWindow'
import { SaveState, useAutosave } from './autosave'
import { NOTE_COLORS } from './useKnowledge'
import { htmlToText, relativeDay } from './shared'
import { CloseIcon, TrashIcon } from '../Icons'

// Editor de una nota: ventana flotante que se expande desde su tarjeta.
// Todo se guarda solo; una nota que se cierra vacía se descarta.
export default function NoteEditor({ note, tags, update, remove, onClose }) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const deleting = useRef(false)
  const body = useAutosave((html) => update(note.id, { body: html }))

  const card = useCallback(() => document.querySelector(`[data-note-id="${CSS.escape(note.id)}"]`), [note.id])

  // Vacía = sin título ni texto (teniendo en cuenta lo que aún no se ha guardado)
  const latest = useRef(note)
  latest.current = note
  const isEmpty = () => {
    const html = body.pending.current ?? latest.current.body
    return !latest.current.title.trim() && !htmlToText(html)
  }
  const discard = () => deleting.current || isEmpty()

  const handleClose = useCallback(() => {
    if (deleting.current || isEmpty()) remove(note.id)
    onClose()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note.id, remove, onClose])

  // La confirmación de borrado se retira sola
  useEffect(() => {
    if (!confirmDelete) return
    const t = setTimeout(() => setConfirmDelete(false), 3500)
    return () => clearTimeout(t)
  }, [confirmDelete])

  const set = (patch, opts) => update(note.id, patch, opts)
  const titleId = `note-title-${note.id}`
  const listId = `note-tags-${note.id}`

  return (
    <FloatingWindow
      origin={card}
      onClose={handleClose}
      onBeforeClose={body.flush}
      morphBack={() => !discard()}
      labelledBy={titleId}
      className="ne-panel"
      style={{ '--h': note.color }}
    >
      {(close) => (
        <>
          <header className="lw-head ne-head">
            <span className="ne-dot" aria-hidden="true" />
            <span className="ne-edited">
              {note.title || htmlToText(note.body) ? `Editada ${relativeDay(note.updatedAt).toLowerCase()}` : 'Nota nueva'}
            </span>
            <SaveState state={body.state} />
            <div className="lw-actions">
              <button
                type="button"
                className={`icon-btn lw-action ${note.pinned ? 'is-on' : ''}`}
                onClick={() => set({ pinned: !note.pinned }, { touch: false })}
                aria-pressed={!!note.pinned}
                aria-label={note.pinned ? 'Desfijar' : 'Fijar'}
                title={note.pinned ? 'Desfijar' : 'Fijar'}
              >
                <KnowledgeIcon name="pin" size={18} fill={note.pinned ? 'currentColor' : 'none'} />
              </button>
              {confirmDelete ? (
                <button
                  type="button"
                  className="ne-confirm"
                  onClick={() => {
                    deleting.current = true
                    close()
                  }}
                  autoFocus
                >
                  Eliminar
                </button>
              ) : (
                <button type="button" className="icon-btn lw-action danger" onClick={() => setConfirmDelete(true)} aria-label="Eliminar nota" title="Eliminar nota">
                  <TrashIcon width={17} height={17} />
                </button>
              )}
              <button type="button" className="icon-btn lw-action lw-close" onClick={close} aria-label="Cerrar" title="Cerrar (Esc)">
                <CloseIcon width={15} height={15} />
              </button>
            </div>
          </header>

          <div className="ne-body">
            <input
              id={titleId}
              className="ne-title"
              value={note.title}
              placeholder="Título"
              maxLength={120}
              autoFocus={!note.title && !note.body}
              onChange={(e) => set({ title: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  e.currentTarget.closest('.ne-body')?.querySelector('.rte-content')?.focus()
                }
              }}
              aria-label="Título de la nota"
            />

            <div className="ne-meta">
              <label className="ne-tag">
                <span className="kh-tag-dot" aria-hidden="true" />
                <input
                  value={note.tag ?? ''}
                  placeholder="Añadir etiqueta"
                  maxLength={24}
                  list={listId}
                  onChange={(e) => set({ tag: e.target.value })}
                  onBlur={(e) => e.target.value !== e.target.value.trim() && set({ tag: e.target.value.trim() })}
                  aria-label="Etiqueta"
                />
                <datalist id={listId}>
                  {tags.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </label>
              <div className="ne-colors" role="radiogroup" aria-label="Color">
                {NOTE_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={note.color === c}
                    aria-label={`Color ${c}`}
                    className={`ne-color ${note.color === c ? 'is-selected' : ''}`}
                    style={{ '--c': c }}
                    onClick={() => set({ color: c })}
                  />
                ))}
              </div>
            </div>

            <RichTextEditor initialHtml={note.body} onChange={body.change} label="Contenido de la nota" placeholder="Empieza a escribir…" />
          </div>
        </>
      )}
    </FloatingWindow>
  )
}
