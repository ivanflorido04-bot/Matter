import { useEffect, useRef, useState } from 'react'

// Dictado por voz con el reconocimiento del propio navegador (Web Speech API): gratis,
// sin claves ni servidores. Funciona en Chrome, Edge y Safari; si no está disponible,
// el botón no se muestra (en el móvil siempre queda el micrófono del teclado).
const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null

const ERRORS = {
  'not-allowed': 'Permite el micrófono para dictar (o usa el del teclado)',
  'service-not-allowed': 'El dictado no está disponible aquí: usa el micrófono del teclado',
  'audio-capture': 'No se encuentra ningún micrófono',
  'no-speech': 'No te he oído, prueba otra vez',
  network: 'El dictado necesita conexión a internet',
}

export function useDictation({ onText, lang = 'es-ES' }) {
  const [listening, setListening] = useState(false)
  const [error, setError] = useState(null)
  const rec = useRef(null)
  const onTextRef = useRef(onText)
  onTextRef.current = onText

  useEffect(() => () => rec.current?.abort(), [])
  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(null), 4000)
    return () => clearTimeout(t)
  }, [error])

  const start = (base = '') => {
    if (!SR || listening) return
    setError(null)
    const r = new SR()
    r.lang = lang
    r.interimResults = true
    r.continuous = false
    r.maxAlternatives = 1
    const prefix = base.trim() ? `${base.trim()} ` : ''
    r.onresult = (e) => {
      const text = Array.from(e.results, (res) => res[0].transcript).join('')
      onTextRef.current(prefix + text.trim())
    }
    r.onerror = (e) => e.error !== 'aborted' && setError(ERRORS[e.error] ?? 'No se pudo usar el dictado')
    r.onend = () => setListening(false)
    try {
      r.start()
      rec.current = r
      setListening(true)
    } catch {
      setError('No se pudo usar el dictado')
    }
  }
  const stop = () => rec.current?.stop()

  return { supported: Boolean(SR), listening, error, start, stop }
}
