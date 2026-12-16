import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronIcon } from '../Icons'
import { cellStatus, heatmapWeeks } from '../../utils/habits'
import { parseISO } from '../../utils/dates'
import { formatDate } from '../../utils/format'

const CELL = 14
const GAP = 4
const LABELS_W = 18
const DAY_LABELS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const STATUS_TEXT = {
  done: 'Completado',
  today: 'Hoy · pendiente',
  missed: 'No completado',
  before: 'Antes de crear el hábito',
  future: 'Todavía no ha llegado',
  off: 'No tocaba este día',
}

// Calendario de actividad tipo "contribuciones": columnas = semanas, filas = días.
// getStatus (opcional): calcula el estado de cada día (p. ej. rutinas con días que no tocan)
// texts (opcional): sustituye algunos textos del tooltip
export default function Heatmap({ days, today, start, color, getStatus, texts }) {
  const label = (status) => texts?.[status] ?? STATUS_TEXT[status]
  const wrapRef = useRef(null)
  const [weeks, setWeeks] = useState(16)
  const [offset, setOffset] = useState(0)
  const [direction, setDirection] = useState(0)
  const [tip, setTip] = useState(null)

  // Tantas semanas como quepan en el ancho disponible
  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const measure = () => {
      const w = el.getBoundingClientRect().width
      setWeeks(Math.max(8, Math.min(53, Math.floor((w - LABELS_W + GAP) / (CELL + GAP)))))
    }
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    measure()
    return () => ro.disconnect()
  }, [])

  const cols = heatmapWeeks(today, weeks, offset)
  const first = cols[0][0]
  const last = cols[cols.length - 1][6]
  const canGoBack = start && first > start
  const fmt = (iso, opts) => formatDate(parseISO(iso), opts).replace('.', '')
  const end = last > today ? today : last
  const sameYear = first.slice(0, 4) === end.slice(0, 4)
  const range = `${fmt(first, sameYear ? { month: 'short' } : { month: 'short', year: 'numeric' })} – ${fmt(end, { month: 'short', year: 'numeric' })}`
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1)

  // Etiquetas de mes en la primera semana de cada mes
  const months = cols.map((col, i) => {
    const m = parseISO(col[0]).getMonth()
    const prev = i > 0 ? parseISO(cols[i - 1][0]).getMonth() : null
    return i === 0 || m !== prev ? fmt(col[0], { month: 'short' }) : ''
  })

  const go = (n) => {
    setDirection(n)
    setTip(null)
    setOffset((o) => Math.max(0, o - n))
  }

  // En táctil el tooltip se queda un momento y se oculta solo
  const hideTimer = useRef(null)
  useEffect(() => () => clearTimeout(hideTimer.current), [])

  const onOver = (e) => {
    const iso = e.target.dataset?.iso
    if (!iso) return
    clearTimeout(hideTimer.current)
    if (e.pointerType && e.pointerType !== 'mouse') hideTimer.current = setTimeout(() => setTip(null), 2200)
    const r = e.target.getBoundingClientRect()
    const box = wrapRef.current.getBoundingClientRect()
    setTip({ iso, status: e.target.dataset.status, x: r.left - box.left + r.width / 2, y: r.top - box.top })
  }

  return (
    <div className="heatmap" ref={wrapRef} style={{ '--h': color }}>
      <div className="heatmap-head">
        <span key={range} className="heatmap-range">
          {range}
        </span>
        <div className="heatmap-nav">
          <button type="button" className="icon-btn" onClick={() => go(-1)} disabled={!canGoBack} aria-label="Periodo anterior">
            <ChevronIcon style={{ transform: 'rotate(90deg)' }} />
          </button>
          <button type="button" className="icon-btn" onClick={() => go(1)} disabled={offset === 0} aria-label="Periodo siguiente">
            <ChevronIcon style={{ transform: 'rotate(-90deg)' }} />
          </button>
        </div>
      </div>

      <div className="heatmap-body" onPointerOver={onOver} onPointerDown={onOver} onPointerLeave={(e) => e.pointerType === 'mouse' && setTip(null)}>
        <div className="heatmap-months" style={{ paddingLeft: LABELS_W }}>
          {months.map((m, i) => (
            <span key={i} style={{ width: CELL + GAP }}>
              {m}
            </span>
          ))}
        </div>
        <div className="heatmap-grid-wrap">
          <div className="heatmap-days">
            {DAY_LABELS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div key={offset} className={`heatmap-grid ${direction > 0 ? 'from-right' : direction < 0 ? 'from-left' : ''}`}>
            {cols.map((col, ci) => (
              <div className="heatmap-col" key={col[0]} style={{ '--ci': ci }}>
                {col.map((iso) => {
                  const status = getStatus ? getStatus(iso) : cellStatus(iso, days, today, start)
                  const isToday = iso === today
                  return (
                    <span
                      // La celda de hoy se vuelve a montar al cambiar para animar el cambio
                      key={isToday ? `${iso}-${status}` : iso}
                      className={`cell ${isToday ? 'is-today' : ''}`}
                      data-status={status}
                      data-iso={iso}
                      aria-label={`${fmt(iso, { dateStyle: 'full' })}: ${label(status)}`}
                    />
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div
        className={`heatmap-tip ${tip ? 'is-visible' : ''}`}
        style={tip ? { left: Math.max(70, Math.min(tip.x, (wrapRef.current?.clientWidth ?? 0) - 70)), top: tip.y } : undefined}
        aria-hidden="true"
      >
        {tip && (
          <>
            <strong>{cap(fmt(tip.iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</strong>
            <span className={`tip-status s-${tip.status}`}>{label(tip.status)}</span>
          </>
        )}
      </div>
    </div>
  )
}
