import { useMemo } from 'react'
import NoteCard from './NoteCard'
import KnowledgeIcon from './KnowledgeIcons'
import { useViewState } from './useKnowledge'
import { htmlToText } from './shared'
import { PlusIcon, SearchIcon } from '../Icons'

// Pestaña Notes: buscador, filtros por etiqueta y notas fijadas / recientes.
// La búsqueda y el filtro se conservan al cambiar de pestaña o de sección.
export default function NotesTab({ notes, onNew, onOpen, openId }) {
  const [query, setQuery] = useViewState('notes.query', '')
  const [filter, setFilter] = useViewState('notes.filter', 'all')

  // Texto plano de cada nota (vista previa y búsqueda)
  const texts = useMemo(() => new Map(notes.map((n) => [n.id, htmlToText(n.body)])), [notes])
  const tags = useMemo(
    () => [...new Set(notes.map((n) => n.tag?.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')),
    [notes],
  )

  if (notes.length === 0) {
    return (
      <div className="glass habits-empty c-empty">
        <span className="habits-empty-icon is-notes"><KnowledgeIcon name="note" size={28} /></span>
        <strong>Tus notas, en un solo lugar</strong>
        <p>Guarda ideas, apuntes y todo lo que no quieras olvidar. Fija las importantes para tenerlas siempre a mano.</p>
        <button type="button" className="btn btn-notes" onClick={onNew}>
          <PlusIcon width={16} height={16} /> Nueva nota
        </button>
      </div>
    )
  }

  // Si la etiqueta filtrada ya no existe, se muestran todas (sin perder la elección guardada)
  const active = filter === 'all' || filter === 'pinned' || tags.includes(filter) ? filter : 'all'
  const q = query.trim().toLowerCase()
  const visible = notes
    .filter(
      (n) =>
        (active === 'all' || (active === 'pinned' ? n.pinned : n.tag?.trim() === active)) &&
        (!q || `${n.title} ${texts.get(n.id)} ${n.tag ?? ''}`.toLowerCase().includes(q)),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const pinned = visible.filter((n) => n.pinned)
  const others = visible.filter((n) => !n.pinned)

  const card = (n) => <NoteCard key={n.id} note={n} text={texts.get(n.id)} onOpen={onOpen} isOrigin={n.id === openId} />

  return (
    <div className="kh-tab">
      <div className="kh-toolbar">
        <label className="glass search">
          <SearchIcon />
          <input type="search" placeholder="Buscar en notas" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar en notas" />
        </label>
      </div>

      <div className="rh-filters kh-filters" role="radiogroup" aria-label="Filtrar notas">
        {[['all', 'Todas'], ['pinned', 'Fijadas'], ...tags.map((t) => [t, t])].map(([v, label]) => (
          <button key={v} type="button" role="radio" aria-checked={active === v} className={`chip ${active === v ? 'is-selected' : ''}`} onClick={() => setFilter(v)}>
            {label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="kh-no-results">{q ? 'No hay notas que coincidan con la búsqueda.' : 'No hay notas en este filtro.'}</p>
      ) : (
        <>
          {pinned.length > 0 && (
            <section className="kh-group">
              <h4>Fijadas</h4>
              <div className="kh-notes-grid">{pinned.map(card)}</div>
            </section>
          )}
          {others.length > 0 && (
            <section className="kh-group">
              <h4>Recientes</h4>
              <div className="kh-notes-grid">{others.map(card)}</div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
