import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

// Ventana flotante de Knowledge Hub (Learning Workspace y editor de notas):
// se expande desde su tarjeta, desenfoca el fondo, bloquea el scroll y atrapa el foco.
// `children(close)`: el contenido recibe la función para cerrar (con o sin volver a la tarjeta).

const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
const OPEN_MS = 560
const CLOSE_MS = 420
const FOCUSABLE = 'button:not(:disabled), input, textarea, [contenteditable="true"], [tabindex]:not([tabindex="-1"])'

// Anima la opacidad de la tarjeta de origen (por encima de su "is-origin"), sin tocar sus otras animaciones
const cardFades = new WeakMap()
function fadeCard(card, keyframes, options) {
  cardFades.get(card)?.cancel()
  const a = card.animate(keyframes, options)
  cardFades.set(card, a)
  return a
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Transformación que lleva el panel (en su sitio final) a la posición de la tarjeta
function fromCard(card, panel) {
  const a = card.getBoundingClientRect()
  const b = panel.getBoundingClientRect()
  if (!a.width || a.bottom < 0 || a.top > window.innerHeight) return null
  return `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`
}

export default function FloatingWindow({ origin, onClose, onBeforeClose, onEscape, morphBack, labelledBy, className = '', style, children }) {
  const backdropRef = useRef(null)
  const panelRef = useRef(null)
  const contentRef = useRef(null)
  const closing = useRef(false)
  const returnFocus = useRef(null)

  // ---------- Apertura: expansión desde la tarjeta ----------
  useLayoutEffect(() => {
    returnFocus.current = document.activeElement
    const panel = panelRef.current
    const root = document.documentElement
    const prevOverflow = root.style.overflow
    root.style.overflow = 'hidden'

    const stop = () => [panel, contentRef.current, backdropRef.current].forEach((el) => el?.getAnimations().forEach((x) => x.cancel()))
    stop() // se mide sin transformaciones en curso
    const card = origin()
    const from = !reducedMotion() && card ? fromCard(card, panel) : null
    backdropRef.current.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' })
    if (from) {
      // Fundido cruzado: la tarjeta se desvanece mientras la ventana aparece encima de ella,
      // y el contenido entra cuando la ventana ya casi tiene su tamaño (nunca hay una caja vacía)
      fadeCard(card, [{ opacity: 1 }, { opacity: 0 }], { duration: OPEN_MS * 0.4, easing: 'ease-out' })
      panel.animate([{ transform: from, borderRadius: '28px', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'none', opacity: 1 }], { duration: OPEN_MS, easing: EASE })
      contentRef.current.animate([{ opacity: 0 }, { opacity: 0, offset: 0.2 }, { opacity: 1, offset: 0.75 }, { opacity: 1 }], { duration: OPEN_MS, easing: 'ease-out' })
    } else {
      panel.animate([{ opacity: 0, transform: 'scale(0.96) translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: EASE })
    }
    if (!panel.contains(document.activeElement)) panel.focus({ preventScroll: true })
    return () => {
      stop()
      root.style.overflow = prevOverflow
    }
    // Solo al abrir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---------- Cierre: vuelve a la tarjeta (o se desvanece) ----------
  const close = useCallback(() => {
    if (closing.current) return
    closing.current = true
    onBeforeClose?.()
    const panel = panelRef.current
    const card = origin()
    const to = !reducedMotion() && card && (morphBack?.() ?? true) ? fromCard(card, panel) : null
    backdropRef.current.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CLOSE_MS, easing: 'ease-in', fill: 'forwards' })
    contentRef.current.animate([{ opacity: 1 }, { opacity: 0, offset: 0.35 }, { opacity: 0 }], { duration: CLOSE_MS, fill: 'forwards' })
    // Fundido cruzado: mientras la ventana encoge, la tarjeta reaparece debajo y la ventana se desvanece
    // sobre ella, así al terminar ya está todo en su sitio (sin hueco ni salto)
    const cardAnim = to ? fadeCard(card, [{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1 }], { duration: CLOSE_MS, easing: 'ease-out', fill: 'forwards' }) : null
    const anim = to
      ? panel.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.5 }, { transform: to, borderRadius: '28px', opacity: 0 }], { duration: CLOSE_MS, easing: EASE, fill: 'forwards' })
      : panel.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(0.96)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' })
    anim.finished.catch(() => {}).finally(() => {
      onClose()
      const back = origin() ?? returnFocus.current
      back?.focus?.({ preventScroll: true })
      // La tarjeta ya es visible por sí misma (sin "is-origin"): se suelta la animación tras pintarse
      if (cardAnim) requestAnimationFrame(() => requestAnimationFrame(() => cardAnim.cancel()))
    })
  }, [origin, onBeforeClose, morphBack, onClose])

  // Escape: primero lo que la ventana quiera hacer (p. ej. salir de edición); si no, cerrar
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      e.preventDefault()
      if (!onEscape?.()) close()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onEscape, close])

  // El foco no sale de la ventana
  const onKeyDown = (e) => {
    if (e.key !== 'Tab') return
    const f = [...panelRef.current.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null)
    if (!f.length) return
    const first = f[0]
    const last = f[f.length - 1]
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  return createPortal(
    <div className="lw-layer" onKeyDown={onKeyDown}>
      <div ref={backdropRef} className="lw-backdrop" onClick={close} />
      <section ref={panelRef} className={`lw-panel ${className}`} style={style} role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1}>
        <div ref={contentRef} className="lw-content">
          {children(close)}
        </div>
      </section>
    </div>,
    document.body,
  )
}
