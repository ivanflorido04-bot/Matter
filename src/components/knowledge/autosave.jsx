import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckIcon } from '../Icons'

const SAVE_DELAY = 700

// Guardado automático con espera: agrupa los cambios y guarda al dejar de escribir.
// flush() guarda al instante lo pendiente (se llama también al desmontar).
export function useAutosave(save) {
  const [state, setState] = useState('idle') // idle | saving | saved
  const pending = useRef(null)
  const timer = useRef(null)
  const saveRef = useRef(save)
  saveRef.current = save

  const flush = useCallback(() => {
    clearTimeout(timer.current)
    if (pending.current === null) return
    const value = pending.current
    pending.current = null
    saveRef.current(value)
    setState('saved')
  }, [])

  const change = useCallback(
    (value) => {
      pending.current = value
      setState('saving')
      clearTimeout(timer.current)
      timer.current = setTimeout(flush, SAVE_DELAY)
    },
    [flush],
  )

  useEffect(() => flush, [flush]) // nada se pierde al cerrar
  return { state, change, flush, pending }
}

// Indicador discreto del estado del guardado
export function SaveState({ state }) {
  const text = { idle: 'Guardado automático', saving: 'Guardando…', saved: 'Guardado' }[state]
  return (
    <span key={state} className={`lw-save is-${state}`} role="status" aria-live="polite">
      {state === 'saved' && <CheckIcon width={11} height={11} />}
      {state === 'saving' && <span className="lw-save-dot" aria-hidden="true" />}
      {text}
    </span>
  )
}
