import { useMemo, useState } from 'react'
import LineChart from './LineChart'
import Segmented from '../ui/Segmented'
import RollingNumber from '../streak/RollingNumber'
import { ArrowIcon, ChartIcon, LoopIcon } from '../Icons'
import { useToday } from '../../hooks/useToday'
import { productivity } from '../../utils/analytics'

const PERIODS = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
]
const MODES = [
  { value: 'overall', label: 'Overall' },
  { value: 'tasks', label: 'Tasks' },
  { value: 'habits', label: 'Habits' },
]
const PERIOD_TEXT = {
  weekly: { cur: 'Esta semana', prev: 'Semana anterior', vs: 'vs semana anterior' },
  monthly: { cur: 'Este mes', prev: 'Mes anterior', vs: 'vs mes anterior' },
  yearly: { cur: 'Este año', prev: 'Año anterior', vs: 'vs año anterior' },
}
const TREND_TEXT = { up: 'Mejorando', stable: 'Estable', down: 'A la baja', none: 'Sin comparación' }

const pct = (v) => (v == null ? '—' : `${Math.round(v)}%`)
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)

// Ticks del eje X según el periodo (en el mes, solo algunos días)
function ticksFor(period, buckets) {
  if (period === 'monthly') return buckets.map((b, i) => (i % 7 === 0 || i === buckets.length - 1 ? b.tick : ''))
  return buckets.map((b) => b.tick)
}

/**
 * Productivity Analytics.
 * habits: registros { id, day, done } de hábitos. La app todavía no tiene hábitos,
 * así que por defecto está vacío y no se inventa ningún dato.
 */
export default function ProductivityCard({ tasks, taskLog, habits = [] }) {
  const today = useToday()
  const [period, setPeriod] = useState('weekly')
  const [mode, setMode] = useState('overall')

  const stats = useMemo(() => productivity({ tasks, taskLog, habits, period, mode, today }), [tasks, taskLog, habits, period, mode, today])
  const { buckets, prevBuckets, current, previous, byCat, summary } = stats
  const text = PERIOD_TEXT[period]

  const todayIndex = buckets.findIndex((b) => b.start <= today && today <= b.end)
  const chartData = useMemo(
    () => ({
      current: current.values,
      previous: previous.values.slice(0, buckets.length),
      ticks: ticksFor(period, buckets),
      highlight: todayIndex,
    }),
    [current, previous, buckets, period, todayIndex],
  )

  const empty =
    mode === 'habits' && !stats.hasHabits
      ? {
          icon: <LoopIcon />,
          title: 'Aún no hay hábitos',
          sub: 'Cuando registres hábitos, aquí verás cómo evoluciona tu constancia.',
        }
      : !stats.hasCurrentData && !stats.hasPreviousData
        ? {
            icon: <ChartIcon />,
            title: 'Todavía no hay datos suficientes',
            sub: 'Completa tareas para empezar a ver tu evolución.',
          }
        : null

  const diffText = summary.diff == null ? '' : `${summary.diff > 0 ? '+' : summary.diff < 0 ? '−' : '±'}${Math.abs(Math.round(summary.diff))} pts`
  const unit = mode === 'habits' ? 'hábitos' : 'tareas'

  const renderTooltip = (i) => {
    const prevV = previous.values[i]
    const curV = current.values[i]
    return (
      <>
        <span className="tip-date">{cap(buckets[i].label.replace('.', ''))}</span>
        <span className="tip-row">
          <i className="tip-swatch" />
          <span className="tip-label">{text.cur}</span>
          <strong>{pct(curV)}</strong>
        </span>
        {curV != null && mode !== 'overall' && (
          <span className="tip-detail">
            {current.cumDone[i]} de {current.cumPlanned[i]} {unit}
          </span>
        )}
        {curV != null && mode === 'overall' && (
          <span className="tip-detail">
            Tasks {pct(byCat.tasks.current.values[i])}
            {stats.hasHabits && ` · Habits ${pct(byCat.habits.current.values[i])}`}
          </span>
        )}
        <span className="tip-row is-prev">
          <i className="tip-swatch" />
          <span className="tip-label">{cap(prevBuckets[i]?.label.replace('.', '') ?? text.prev)}</span>
          <strong>{pct(prevV)}</strong>
        </span>
      </>
    )
  }

  return (
    <section className="glass prod" data-tone={summary.tone} aria-label="Productivity">
      <div className="prod-head">
        <div className="prod-title">
          <span className="prod-eyebrow">PRODUCTIVITY</span>
          <span className="prod-value">
            {summary.value == null ? <span className="prod-dash">—</span> : <RollingNumber value={Math.round(summary.value)} />}
            {summary.value != null && <span className="prod-pct">%</span>}
          </span>
          <span className="prod-caption">
            {mode === 'habits' ? 'Hábitos cumplidos' : mode === 'tasks' ? 'Tareas completadas' : 'Constancia general'} ·{' '}
            {text.cur.toLowerCase()}
          </span>
        </div>

        <div className={`trend trend-${summary.trend}`} key={`${period}-${mode}`}>
          <span className="trend-icon">
            <ArrowIcon />
          </span>
          <span className="trend-text">
            <strong>{TREND_TEXT[summary.trend]}</strong>
            <span>{summary.trend === 'none' ? 'Faltan datos para comparar' : `${diffText} ${text.vs}`}</span>
          </span>
        </div>
      </div>

      <div className="prod-controls">
        <Segmented label="Periodo" options={PERIODS} value={period} onChange={setPeriod} size="sm" />
        <Segmented label="Categoría" options={MODES} value={mode} onChange={setMode} size="sm" />
      </div>

      <div className="prod-chart">
        <div className={`prod-chart-inner ${empty ? 'is-hidden' : ''}`}>
          <LineChart
            data={chartData}
            animKey={`${period}-${mode}`}
            renderTooltip={renderTooltip}
            ariaLabel={`${text.cur}: ${pct(summary.value)}. ${text.prev}: ${pct(summary.prevValue)}.`}
          />
          {!empty && !stats.hasCurrentData && <p className="prod-note-center">Aún no hay datos en este periodo</p>}
        </div>
        <div className={`prod-empty ${empty ? 'is-visible' : ''}`} aria-hidden={!empty}>
          {empty && (
            <>
              <span className="prod-empty-icon">{empty.icon}</span>
              <strong>{empty.title}</strong>
              <span>{empty.sub}</span>
            </>
          )}
        </div>
      </div>

      <div className={`prod-foot ${empty ? 'is-empty' : ''}`}>
        <span className="legend">
          <i className="legend-line" />
          {text.cur}
        </span>
        <span className="legend is-prev">
          <i className="legend-line" />
          {text.prev} <strong>{pct(summary.prevValue)}</strong>
        </span>
        {mode === 'overall' && !stats.hasHabits && stats.hasTasks && <span className="prod-hint">Solo tareas · aún no hay hábitos</span>}
      </div>
    </section>
  )
}
