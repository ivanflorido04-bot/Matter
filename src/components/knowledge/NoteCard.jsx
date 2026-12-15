import { memo } from 'react'
import KnowledgeIcon from './KnowledgeIcons'
import { relativeDay } from './shared'

// Tarjeta de nota: al pulsarla se abre su editor (`isOrigin`: el editor está abierto desde aquí)
function NoteCard({ note, text, onOpen, isOrigin = false }) {
  const title = note.title.trim()
  const open = () => onOpen(note.id)
  return (
    <article
      className={`glass kh-note ${isOrigin ? 'is-origin' : ''}`}
      style={{ '--h': note.color }}
      data-note-id={note.id}
      tabIndex={0}
      role="button"
      aria-haspopup="dialog"
      aria-label={`${title || 'Nota sin título'}${note.pinned ? '. Fijada' : ''}`}
      onClick={open}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          open()
        }
      }}
    >
      <header className="kh-note-head">
        <h3 className={title ? '' : 'is-untitled'}>{title || 'Sin título'}</h3>
        {note.pinned && (
          <span className="kh-pin" title="Fijada">
            <KnowledgeIcon name="pin" size={14} />
          </span>
        )}
      </header>
      <p className={`kh-note-body ${text ? '' : 'is-empty'}`}>{text || 'Nota vacía'}</p>
      <footer className="kh-note-foot">
        {note.tag?.trim() && (
          <span className="kh-tag">
            <span className="kh-tag-dot" aria-hidden="true" />
            {note.tag.trim()}
          </span>
        )}
        <span className="kh-date">{relativeDay(note.updatedAt)}</span>
      </footer>
    </article>
  )
}

export default memo(NoteCard)
