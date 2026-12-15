import { formatDate } from '../../utils/format'

// "Hoy", "Ayer", "Hace 3 días" o la fecha corta
export function relativeDay(iso) {
  const d = new Date(iso)
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const days = Math.round((start(new Date()) - start(d)) / 86400000)
  if (days <= 0) return 'Hoy'
  if (days === 1) return 'Ayer'
  if (days < 7) return `Hace ${days} días`
  return formatDate(d, { day: 'numeric', month: 'short' }).replace('.', '')
}

// Texto plano de una nota guardada como HTML (vista previa y búsqueda)
const textCache = new Map()
export function htmlToText(html) {
  if (!html) return ''
  if (textCache.has(html)) return textCache.get(html)
  const spaced = html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h2|h3|li)>/gi, '$&\n')
  const text = new DOMParser().parseFromString(spaced, 'text/html').body.textContent.replace(/\n{3,}/g, '\n\n').trim()
  if (textCache.size > 500) textCache.clear()
  textCache.set(html, text)
  return text
}
