import { useEffect, useState } from 'react'

const SECTIONS = ['todo', 'habits', 'routines', 'challenges', 'rewards', 'knowledge']
const KEY = 'todo.section'

const fromHash = () => {
  const h = window.location.hash.replace('#', '')
  return SECTIONS.includes(h) ? h : null
}
const fromStorage = () => {
  try {
    const v = localStorage.getItem(KEY)
    return SECTIONS.includes(v) ? v : null
  } catch {
    return null
  }
}

// Sección activa sincronizada con la URL (#todo / #habits / #knowledge…).
// Se conserva al recargar y funciona con los botones atrás/adelante.
export function useSection() {
  const [section, setSection] = useState(() => fromHash() ?? fromStorage() ?? 'todo')

  useEffect(() => {
    if (!fromHash()) history.replaceState(null, '', `#${section}`)
    const onHash = () => {
      const s = fromHash()
      if (s) setSection(s)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    try {
      localStorage.setItem(KEY, section)
    } catch {
      /* sin almacenamiento */
    }
  }, [section])

  // La sección cambia en el mismo clic (sin esperar al evento hashchange, que llega en
  // otra tarea y retrasaba un fotograma el contenido nuevo). pushState crea la entrada del
  // historial; atrás/adelante siguen llegando por hashchange.
  const go = (s) => {
    if (!SECTIONS.includes(s) || s === section) return
    setSection(s)
    history.pushState(null, '', `#${s}`)
  }

  return [section, go]
}
