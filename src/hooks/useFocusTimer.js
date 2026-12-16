import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocalStorage } from './useLocalStorage'
import { actions, remainingAt, sanitizeFocus } from '../utils/focus'

// Estado del temporizador Focus. Vive en App (siempre montado), así que sigue
// funcionando aunque la tarjeta esté cerrada o estés en la sección de hábitos.
// No provoca renders continuos: el refresco visual lo hace la tarjeta con useNow.
export function useFocusTimer({ onComplete, onStop } = {}) {
  const [stored, setStored] = useLocalStorage('todo.focus', null)
  const state = useMemo(() => sanitizeFocus(stored), [stored])
  const onCompleteRef = useRef(onComplete)
  onCompleteRef.current = onComplete
  const onStopRef = useRef(onStop)
  onStopRef.current = onStop

  // Detecta el final de la sesión en el momento exacto (también tras volver a la pestaña)
  const [, force] = useState(0)
  useEffect(() => {
    if (state.status !== 'running') return
    const check = () => {
      if (Date.now() >= state.endsAt) {
        setStored(actions.finish(state))
        onCompleteRef.current?.(state)
      }
    }
    const t = setTimeout(check, Math.max(0, state.endsAt - Date.now()) + 30)
    const onVisible = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(t)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [state, setStored])

  // Si al abrir la app la sesión ya había terminado, se marca como terminada (sin aviso)
  useEffect(() => {
    if (state.status === 'running' && Date.now() >= state.endsAt) setStored(actions.finish(state))
    force(1)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const run = (fn) => (...args) => setStored(fn(state, ...args))

  return {
    state,
    setMinutes: run(actions.setMinutes),
    setTask: run(actions.setTask),
    start: () => setStored(actions.start(state, Date.now())),
    // Vincula algo (tarea, learning o paso de rutina) y empieza en un solo paso
    startLink: (link, title) => setStored(actions.start(actions.setLink(state, link, title), Date.now())),
    setLink: run(actions.setLink),
    pause: () => setStored(actions.pause(state, Date.now())),
    resume: () => setStored(actions.resume(state, Date.now())),
    // Finalizar antes de tiempo: se avisa con el tiempo realmente dedicado
    stop: () => {
      if (state.status === 'running' || state.status === 'paused') {
        const elapsed = state.durationMs - remainingAt(state, Date.now())
        onStopRef.current?.(state, elapsed)
      }
      setStored(actions.stop(state))
    },
  }
}

// Reloj para la interfaz: se actualiza justo cuando cambia el segundo que se muestra
// (alineado con `alignTo`, el final de la sesión). Nada de renders por fotograma:
// las partes que se mueven de forma continua (anillo, barra) se pintan aparte.
export function useNow(active, { alignTo = 0 } = {}) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    setNow(Date.now())
    if (!active) return
    let id
    const tick = () => {
      const t = Date.now()
      setNow(t)
      const ms = ((((alignTo - t) % 1000) + 1000) % 1000) || 1000
      id = setTimeout(tick, ms + 4)
    }
    const t = Date.now()
    id = setTimeout(tick, ((((alignTo - t) % 1000) + 1000) % 1000) + 4)
    return () => clearTimeout(id)
  }, [active, alignTo])
  return now
}
