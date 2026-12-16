import { useState } from 'react'
import Segmented from './ui/Segmented'
import { signIn, signOut, signUp, useCloud } from '../sync/cloud'

const MODES = [
  { value: 'in', label: 'Entrar' },
  { value: 'up', label: 'Crear cuenta' },
]

const ago = (t) => {
  if (!t) return ''
  const s = Math.round((Date.now() - t) / 1000)
  if (s < 45) return 'hace un momento'
  if (s < 3600) return `hace ${Math.round(s / 60)} min`
  return `hace ${Math.round(s / 3600)} h`
}

function statusText({ status, pending, lastSync, error }) {
  if (status === 'syncing' || status === 'connecting') return ['busy', 'Sincronizando…']
  if (status === 'offline') return ['warn', pending ? `Sin conexión · ${pending === 1 ? '1 cambio pendiente' : `${pending} cambios pendientes`}` : 'Sin conexión']
  if (status === 'error') return ['warn', error ?? 'No se pudo sincronizar']
  return ['ok', `Sincronizado ${ago(lastSync)}`.trim()]
}

/** Cuenta y sincronización (dentro de Ajustes) */
export default function AccountPanel() {
  const cloud = useCloud()
  const [mode, setMode] = useState('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null) // { kind: 'error' | 'info', text }

  if (cloud.user) {
    const [tone, text] = statusText(cloud)
    return (
      <div className="account">
        <div className="account-card">
          <span className="account-avatar" aria-hidden="true">
            {cloud.user.email?.[0]?.toUpperCase() ?? '?'}
          </span>
          <div className="account-info">
            <span className="account-email">{cloud.user.email}</span>
            <span className={`account-status is-${tone}`} role="status">
              <i className="account-dot" aria-hidden="true" />
              {text}
            </span>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-glass account-logout"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            await signOut()
            setBusy(false)
            setPassword('')
          }}
        >
          {busy ? 'Cerrando sesión…' : 'Cerrar sesión'}
        </button>
        <p className="settings-note">
          Tus tareas, hábitos, rutinas, retos, Coins, notas y learnings se sincronizan en todos los dispositivos donde inicies sesión. También se
          quedan guardados aquí, así que la app funciona sin conexión.
        </p>
      </div>
    )
  }

  const submit = async (e) => {
    e.preventDefault()
    setMessage(null)
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setMessage({ kind: 'error', text: 'Escribe un correo válido.' })
    if (password.length < 6) return setMessage({ kind: 'error', text: 'La contraseña debe tener al menos 6 caracteres.' })
    setBusy(true)
    const res = mode === 'in' ? await signIn(email, password) : await signUp(email, password)
    setBusy(false)
    if (!res.ok) return setMessage({ kind: 'error', text: res.error })
    if (res.confirm) {
      setMode('in')
      setMessage({ kind: 'info', text: `Te hemos enviado un correo a ${email.trim()}. Abre el enlace para confirmar la cuenta y después entra aquí.` })
    }
  }

  const shown = message ?? (cloud.error ? { kind: 'error', text: cloud.error } : null)

  return (
    <form className="account" onSubmit={submit} noValidate>
      <p className="settings-note account-intro">
        Inicia sesión para tener tus tareas, hábitos, rutinas, retos, Coins, notas y learnings en cualquier dispositivo. Lo que ya tienes aquí se
        conserva y se sube a tu cuenta.
      </p>
      <Segmented
        label="Cuenta"
        size="sm"
        options={MODES}
        value={mode}
        onChange={(m) => {
          setMode(m)
          setMessage(null)
        }}
      />
      <label className="habit-field">
        <span>Correo</span>
        <input
          className="habit-input"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          placeholder="tu@correo.com"
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label className="habit-field">
        <span>Contraseña</span>
        <input
          className="habit-input"
          type="password"
          autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
          value={password}
          placeholder={mode === 'in' ? 'Tu contraseña' : 'Mínimo 6 caracteres'}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <p className={`account-message ${shown ? `is-visible is-${shown.kind}` : ''}`} role={shown?.kind === 'error' ? 'alert' : 'status'}>
        {shown?.text}
      </p>
      <button type="submit" className="btn btn-primary account-submit" disabled={busy}>
        {busy ? (mode === 'in' ? 'Entrando…' : 'Creando cuenta…') : mode === 'in' ? 'Entrar' : 'Crear cuenta'}
      </button>
    </form>
  )
}
