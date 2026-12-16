import KnowledgeIcon, { LEARN_AREAS } from './KnowledgeIcons'
import { relativeDay } from './shared'
import FocusChip, { FocusTime } from '../focus/FocusChip'
import { useFocus } from '../../hooks/focusContext'
import { minutesFor } from '../../utils/focusLog'

// Estados de un conocimiento, en el orden en que se muestran
export const LEARN_STATUS = {
  learning: { label: 'Aprendiendo', plural: 'Aprendiendo' },
  planned: { label: 'Por aprender', plural: 'Por aprender' },
  paused: { label: 'En pausa', plural: 'En pausa' },
  mastered: { label: 'Dominado', plural: 'Dominados' },
}

const PROGRESS_HINT = {
  learning: 'Progreso',
  planned: 'Aún sin empezar',
  paused: 'Progreso en pausa',
  mastered: 'Completado',
}

// Tarjeta independiente de un conocimiento: nombre, descripción, progreso y estado.
// Al pulsarla se abre su Learning Workspace (`isOrigin`: la ventana está abierta desde aquí).
export default function LearningCard({ item, index = 0, onOpen, isOrigin = false }) {
  const area = LEARN_AREAS[item.area] ?? LEARN_AREAS.mind
  const status = LEARN_STATUS[item.status] ? item.status : 'planned'
  const pct = Math.min(100, Math.max(0, Math.round(item.progress ?? 0)))
  const focus = useFocus()
  const focusMinutes = focus ? minutesFor(focus.log, 'learning', item.id) : 0

  return (
    <article
      className={`glass c-card kh-learn s-${status} ${isOrigin ? 'is-origin' : ''}`}
      style={{ '--h': area.color, '--i': index }}
      data-learn-id={item.id}
      tabIndex={0}
      role="button"
      aria-haspopup="dialog"
      aria-label={`${item.name}. ${LEARN_STATUS[status].label}, ${pct}%${item.pinned ? '. Fijado' : ''}`}
      onClick={() => onOpen?.(item.id)}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          onOpen?.(item.id)
        }
      }}
    >
      <header className="kh-learn-head">
        <span className="habit-icon-tile">
          <KnowledgeIcon name={area.icon} size={22} />
        </span>
        <div className="kh-learn-title">
          <h3>{item.name}</h3>
          <span className="c-type">{area.label}</span>
        </div>
        {item.pinned && (
          <span className="kh-pin kh-learn-pin" title="Fijado">
            <KnowledgeIcon name="pin" size={13} />
          </span>
        )}
        <span className={`c-status kh-status s-${status}`}>
          {status === 'mastered' && <KnowledgeIcon name="check" size={12} strokeWidth={2.6} />}
          {LEARN_STATUS[status].label}
        </span>
      </header>

      <p className="kh-learn-desc">{item.description}</p>

      <div className="kh-learn-progress">
        <div className="kh-learn-progress-row">
          <span className="c-progress-label">{PROGRESS_HINT[status]}</span>
          <span className="kh-learn-pct">
            {pct}
            <small>%</small>
          </span>
        </div>
        <span className="kh-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <span style={{ transform: `scaleX(${pct / 100})` }} />
        </span>
      </div>

      <footer className="kh-learn-foot">
        <KnowledgeIcon name="clock" size={13} />
        <span>
          {status === 'mastered' ? 'Dominado' : 'Actualizado'} {relativeDay(item.updatedAt).toLowerCase()}
        </span>
        <FocusTime minutes={focusMinutes} />
        {status !== 'mastered' && <FocusChip link={{ kind: 'learning', id: item.id }} title={item.name} label="Estudiar" className="kh-learn-focus" />}
      </footer>
    </article>
  )
}
