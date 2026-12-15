import { useLayoutEffect, useRef, useState } from 'react'

// Control segmentado reutilizable (mismo estilo que el filtro de tareas).
// `fit`: en pantallas estrechas cada segmento ocupa lo que su texto necesita
// (útil con muchas opciones); la píldora se mide sobre el segmento activo.
export default function Segmented({ options, value, onChange, label, size, fit = false, className = '' }) {
  const index = Math.max(0, options.findIndex((o) => o.value === value))
  const ref = useRef(null)
  const [thumb, setThumb] = useState(null) // { x, w } en px (solo con fit)

  useLayoutEffect(() => {
    if (!fit) return
    const el = ref.current
    const measure = () => {
      const btn = el?.querySelectorAll('.segment')[index]
      if (btn) setThumb((t) => (t && t.x === btn.offsetLeft && t.w === btn.offsetWidth ? t : { x: btn.offsetLeft, w: btn.offsetWidth }))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    el.querySelectorAll('.segment').forEach((b) => ro.observe(b))
    return () => ro.disconnect()
  }, [fit, index, options.length])

  return (
    <div
      ref={ref}
      className={`segmented glass ${size === 'sm' ? 'segmented-sm' : ''} ${fit ? 'segmented-fit' : ''} ${fit && thumb ? 'is-measured' : ''} ${className}`}
      role="tablist"
      aria-label={label}
      style={{ '--count': options.length, '--index': index, ...(thumb && { '--thumb-x': `${thumb.x}px`, '--thumb-w': `${thumb.w}px` }) }}
    >
      <span className="segmented-thumb" aria-hidden="true" />
      {options.map((o) => (
        <button
          key={o.value}
          id={o.id}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          aria-controls={o.controls}
          className={`segment ${o.value === value ? 'active' : ''}`}
          onClick={() => onChange(o.value)}
        >
          {o.short ? (
            <>
              <span className="seg-long">{o.label}</span>
              <span className="seg-short">{o.short}</span>
            </>
          ) : (
            o.label
          )}
        </button>
      ))}
    </div>
  )
}
