import { useLayoutEffect, useRef, useState } from 'react'
import { GearIcon } from '../Icons'

// Floating Liquid Glass Navigation Bar
// - Pastilla de cristal fija con las secciones y una burbuja aparte para Ajustes.
// - La cápsula de la sección activa se puede arrastrar (ratón o dedo) entre las secciones:
//   al soltarla se ajusta a la más cercana y navega. Un clic la desplaza igual, estirándose.

const DRAG_THRESHOLD = 6 // px en horizontal: por debajo es un clic

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Curva de muelle real (masa-muelle-amortiguador) expresada con linear() de CSS
function spring(stiffness, damping) {
  const dt = 1 / 240
  let x = 0
  let v = 0
  const pts = []
  for (let t = 0; t < 2.5; t += dt) {
    v += (-stiffness * (x - 1) - damping * v) * dt
    x += v * dt
    pts.push(x)
    if (t > 0.1 && Math.abs(x - 1) < 0.0015 && Math.abs(v) < 0.02) break
  }
  const n = 48
  const samples = Array.from({ length: n + 1 }, (_, i) => +pts[Math.round((i / n) * (pts.length - 1))].toFixed(4))
  samples[n] = 1
  return { easing: `linear(${samples.join(', ')})`, duration: Math.round(pts.length * dt * 1000) }
}
const supportsLinear = typeof CSS !== 'undefined' && CSS.supports?.('transition-timing-function', 'linear(0, 1)')
const THUMB_FAST = supportsLinear ? spring(320, 26) : { easing: 'cubic-bezier(0.3, 1.25, 0.6, 1)', duration: 420 }
const THUMB_SLOW = supportsLinear ? spring(200, 22) : { easing: 'cubic-bezier(0.3, 1.15, 0.6, 1)', duration: 620 }

const ICONS = {
  todo: <><rect x="4" y="4" width="16" height="16" rx="4.5" /><path d="m8.5 12.2 2.4 2.4 4.6-5" /></>,
  habits: <><path d="M4.5 12a7.5 7.5 0 0 1 12.8-5.3L19.5 9" /><path d="M19.5 4.5V9H15" /><path d="M19.5 12a7.5 7.5 0 0 1-12.8 5.3L4.5 15" /><path d="M4.5 19.5V15H9" /></>,
  routines: <><path d="M9 6h11M9 12h11M9 18h11" /><path d="m3.5 6 1.2 1.2L7 5" /><path d="m3.5 12 1.2 1.2L7 11" /><circle cx="5" cy="18" r="1.4" /></>,
  challenges: <><path d="M8 4h8v5a4 4 0 0 1-8 0Z" /><path d="M8 6H5.5a2.5 2.5 0 0 0 2.6 3.5M16 6h2.5a2.5 2.5 0 0 1-2.6 3.5M12 13v3.5M8.5 20h7M9.5 20l.6-3.5h3.8l.6 3.5" /></>,
  rewards: <><rect x="4" y="9" width="16" height="11" rx="2.5" /><path d="M3.5 9h17M12 9v11" /><path d="M12 9c-1.2-3.4-5.5-4.3-5.5-1.6C6.5 9 9.5 9 12 9Zm0 0c1.2-3.4 5.5-4.3 5.5-1.6C17.5 9 14.5 9 12 9Z" /></>,
  knowledge: <><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H5.5A1.5 1.5 0 0 1 4 16.5Z" /><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H14a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h4.5a1.5 1.5 0 0 0 1.5-1.5Z" /></>,
}
const NavIcon = ({ name }) => (
  <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICONS[name]}
  </svg>
)

// Geometría de los botones dentro de la pastilla
function measureItems(pill) {
  return [...pill.querySelectorAll('.fn-item')].map((b) => ({ l: b.offsetLeft, w: b.offsetWidth, c: b.offsetLeft + b.offsetWidth / 2 }))
}

export default function FloatingNav({ sections, value, onChange, onSettings }) {
  const pillRef = useRef(null)
  const drag = useRef(null)
  const suppressClick = useRef(false)
  const index = Math.max(0, sections.findIndex((s) => s.value === value))

  // ---------- Posición de la cápsula ----------
  const [thumb, setThumb] = useState(null) // { l, r, dir } en reposo sobre la sección activa
  const [scrub, setScrubState] = useState(null) // { l, r, target } mientras se arrastra
  const scrubRef = useRef(null)
  const setScrub = (v) => {
    scrubRef.current = v
    setScrubState(v)
  }
  const releasedFrom = useRef(null) // posición al soltar: decide hacia dónde se estira

  useLayoutEffect(() => {
    const pill = pillRef.current
    const measure = () => {
      const it = measureItems(pill)[index]
      if (!it) return
      const l = it.l
      const r = pill.clientWidth - (it.l + it.w)
      const from = releasedFrom.current
      releasedFrom.current = null
      setThumb((t) => {
        if (t && t.l === l && t.r === r && !from) return t
        const prevL = from?.l ?? t?.l ?? l
        return { l, r, dir: Math.sign(l - prevL) }
      })
    }
    measure()
    const ro = new ResizeObserver(() => !drag.current?.active && measure())
    ro.observe(pill)
    return () => ro.disconnect()
  }, [index, sections.length])

  // ---------- Arrastrar la cápsula ----------
  const onPointerDown = (e) => {
    if (e.button !== 0 || drag.current || !thumb) return
    const pill = pillRef.current
    const box = pill.getBoundingClientRect()
    const x = e.clientX - box.left
    // Solo se arrastra si se agarra la propia cápsula
    if (x < thumb.l || x > pill.clientWidth - thumb.r) return
    const items = measureItems(pill)
    drag.current = { id: e.pointerId, x0: e.clientX, active: false, items, width: pill.clientWidth, c0: items[index].c }

    const move = (ev) => {
      const d = drag.current
      if (!d || ev.pointerId !== d.id) return
      const dx = ev.clientX - d.x0
      if (!d.active) {
        if (Math.abs(dx) < DRAG_THRESHOLD) return
        d.active = true
        try {
          pill.setPointerCapture(d.id)
        } catch {
          /* puntero ya liberado */
        }
      }
      ev.preventDefault()
      // Centro de la cápsula bajo el dedo, limitado a la primera y la última sección
      // (más allá, una pequeña resistencia elástica)
      const first = d.items[0].c
      const last = d.items[d.items.length - 1].c
      let c = d.c0 + dx
      if (c < first) c = first - (first - c) ** 0.6
      if (c > last) c = last + (c - last) ** 0.6
      // Ancho interpolado entre las dos secciones vecinas
      const cc = Math.min(last, Math.max(first, c))
      let i = d.items.findIndex((it, k) => k === d.items.length - 1 || cc <= d.items[k + 1].c)
      i = Math.max(0, Math.min(d.items.length - 2, i))
      const a = d.items[i]
      const b = d.items[i + 1] ?? a
      const t = b.c === a.c ? 0 : Math.min(1, Math.max(0, (cc - a.c) / (b.c - a.c)))
      const w = a.w + (b.w - a.w) * t
      const target = d.items.reduce((best, it, k) => (Math.abs(it.c - c) < Math.abs(d.items[best].c - c) ? k : best), 0)
      setScrub({ l: c - w / 2, r: d.width - (c + w / 2), target })
    }

    const end = (ev) => {
      const d = drag.current
      if (!d || ev.pointerId !== d.id) return
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      drag.current = null
      if (!d.active) return // fue un clic: lo gestiona el botón
      suppressClick.current = true
      setTimeout(() => (suppressClick.current = false), 0)
      const s = scrubRef.current
      setScrub(null)
      // Se ajusta a la sección más cercana y navega (si se cancela, vuelve a su sitio)
      if (s && ev.type === 'pointerup' && s.target !== index) {
        releasedFrom.current = s
        onChange(sections[s.target].value)
      }
    }

    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  // Tras arrastrar no cuenta el clic del botón donde se suelta
  const onClickCapture = (e) => {
    if (!suppressClick.current) return
    e.preventDefault()
    e.stopPropagation()
    suppressClick.current = false
  }

  // Flechas: moverse entre secciones
  const onKeyDown = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const next = (index + (e.key === 'ArrowRight' ? 1 : -1) + sections.length) % sections.length
    onChange(sections[next].value)
    requestAnimationFrame(() => pillRef.current?.querySelectorAll('.fn-item')[next]?.focus())
  }

  // El borde que va delante se adelanta y el de detrás le sigue: la cápsula se estira
  const pos = scrub ?? thumb
  const timing =
    scrub || reducedMotion()
      ? null
      : thumb?.dir
        ? {
            '--fn-l-dur': `${(thumb.dir < 0 ? THUMB_FAST : THUMB_SLOW).duration}ms`,
            '--fn-r-dur': `${(thumb.dir > 0 ? THUMB_FAST : THUMB_SLOW).duration}ms`,
            '--fn-l-ease': (thumb.dir < 0 ? THUMB_FAST : THUMB_SLOW).easing,
            '--fn-r-ease': (thumb.dir > 0 ? THUMB_FAST : THUMB_SLOW).easing,
          }
        : { '--fn-l-dur': `${THUMB_FAST.duration}ms`, '--fn-r-dur': `${THUMB_FAST.duration}ms`, '--fn-l-ease': THUMB_FAST.easing, '--fn-r-ease': THUMB_FAST.easing }
  const lit = scrub ? scrub.target : index // sección resaltada (la que está bajo la cápsula)

  return (
    <nav className="fn" aria-label="Secciones" onClickCapture={onClickCapture}>
      <div
        ref={pillRef}
        className={`fn-pill ${scrub ? 'is-scrubbing' : ''}`}
        role="tablist"
        aria-label="Sección"
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
      >
        {pos && (
          <span
            className={`fn-thumb ${scrub ? 'is-dragging' : ''}`}
            aria-hidden="true"
            style={{ '--fn-l': `${pos.l}px`, '--fn-r': `${pos.r}px`, ...timing }}
          />
        )}
        {sections.map((s, i) => (
          <button
            key={s.value}
            type="button"
            role="tab"
            aria-selected={i === index}
            tabIndex={i === index ? 0 : -1}
            className={`fn-item ${i === lit ? 'is-active' : ''}`}
            onClick={() => onChange(s.value)}
            title={s.label}
          >
            <NavIcon name={s.value} />
            <span className="fn-label">
              <span className="fn-long">{s.label}</span>
              <span className="fn-short">{s.short}</span>
            </span>
          </button>
        ))}
      </div>
      <button type="button" className="fn-bubble" onClick={onSettings} aria-label="Ajustes" title="Ajustes">
        <GearIcon />
      </button>
    </nav>
  )
}
