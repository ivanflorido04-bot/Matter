import { useViewState } from './useKnowledge'
import LearningCard, { LEARN_STATUS } from './LearningCard'
import KnowledgeIcon from './KnowledgeIcons'
import { Ring } from '../challenges/shared'
import { PlusIcon } from '../Icons'

const ORDER = Object.keys(LEARN_STATUS)

// Pestaña Learning: resumen global, filtro por estado y una tarjeta por conocimiento.
// El filtro se conserva al cambiar de pestaña o de sección.
export default function LearningTab({ items, onNew, onOpen, openId }) {
  const [filter, setFilter] = useViewState('learning.filter', 'all')

  if (items.length === 0) {
    return (
      <div className="glass habits-empty c-empty">
        <span className="habits-empty-icon is-learn"><KnowledgeIcon name="course" size={28} /></span>
        <strong>¿Qué quieres aprender?</strong>
        <p>Crea una tarjeta por cada conocimiento que quieras dominar y sigue tu progreso hasta completarlo.</p>
        <button type="button" className="btn btn-learn" onClick={onNew}>
          <PlusIcon width={16} height={16} /> Nuevo conocimiento
        </button>
      </div>
    )
  }

  const counts = Object.fromEntries(ORDER.map((s) => [s, items.filter((i) => i.status === s).length]))
  const sorted = [...items].sort(
    (a, b) =>
      (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) ||
      ORDER.indexOf(a.status) - ORDER.indexOf(b.status) ||
      b.updatedAt.localeCompare(a.updatedAt),
  )
  // Si el estado filtrado se queda sin conocimientos, se muestran todos (sin perder la elección)
  const active = filter === 'all' || counts[filter] > 0 ? filter : 'all'
  const visible = active === 'all' ? sorted : sorted.filter((i) => i.status === active)

  return (
    <div className="kh-tab">
      <Overview items={items} counts={counts} />

      <div className="rh-filters kh-filters" role="radiogroup" aria-label="Filtrar por estado">
        {['all', ...ORDER].map((s) => {
          const n = s === 'all' ? items.length : counts[s]
          if (s !== 'all' && n === 0) return null
          return (
            <button key={s} type="button" role="radio" aria-checked={active === s} className={`chip kh-chip ${active === s ? 'is-selected' : ''}`} onClick={() => setFilter(s)}>
              {s === 'all' ? 'Todos' : LEARN_STATUS[s].plural}
              <span className="kh-chip-count">{n}</span>
            </button>
          )
        })}
      </div>

      <div className="kh-learn-grid">
        {visible.map((it, i) => <LearningCard key={it.id} item={it} index={i} onOpen={onOpen} isOrigin={it.id === openId} />)}
      </div>
    </div>
  )
}

// Resumen: progreso medio y reparto de los conocimientos por estado
function Overview({ items, counts }) {
  const avg = Math.round(items.reduce((s, i) => s + (i.progress ?? 0), 0) / items.length)
  const learning = counts.learning
  return (
    <section className="glass kh-overview" aria-label="Resumen de aprendizaje">
      <Ring pct={avg / 100} size={88} stroke={8}>
        <span className="kh-ring-pct">{avg}<small>%</small></span>
      </Ring>
      <div className="kh-overview-body">
        <span className="kh-eyebrow">Progreso global</span>
        <strong>
          {learning > 0
            ? `${learning} conocimiento${learning === 1 ? '' : 's'} en marcha`
            : 'Nada en marcha ahora mismo'}
        </strong>
        <span className="kh-dist" aria-hidden="true">
          {ORDER.map((s) => counts[s] > 0 && <span key={s} className={`s-${s}`} style={{ flexGrow: counts[s] }} />)}
        </span>
        <ul className="kh-legend">
          {ORDER.map((s) => (
            <li key={s} className={`s-${s}`}>
              <span className="kh-legend-dot" />
              {LEARN_STATUS[s].plural}
              <b>{counts[s]}</b>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
