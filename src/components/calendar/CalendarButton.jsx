import { formatDate } from '../../utils/format'

// Botón con forma del icono de Calendario de Apple: día de la semana en rojo y el número del día
export default function CalendarButton({ open, onClick }) {
  const now = new Date()
  const weekday = formatDate(now, { weekday: 'short' }).replace('.', '').toUpperCase()
  return (
    <button
      type="button"
      className={`tc-button ${open ? 'is-open' : ''}`}
      onClick={onClick}
      aria-expanded={open}
      aria-controls="task-calendar"
      aria-label={open ? 'Cerrar el calendario' : 'Abrir el calendario de tareas'}
      title="Calendario"
    >
      <span className="tc-button-weekday">{weekday}</span>
      <span className="tc-button-day">{now.getDate()}</span>
    </button>
  )
}
