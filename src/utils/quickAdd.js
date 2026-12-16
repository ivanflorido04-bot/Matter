// Añadir tareas escribiendo de forma natural (sin símbolos), en español.
// "llamar al dentista mañana, es urgente" → título "Llamar al dentista", fecha mañana, prioridad alta.
//
// Todo se calcula aquí, sin internet ni IA. Cada cosa detectada guarda el trozo de texto
// de donde sale (span) para poder quitarlo del título o ignorarlo si el usuario quiere.

import { addDays, parseISO, toISO } from './dates'
import { splitList } from './subtasks'

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const NUMBERS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, quince: 15 }
const WD = '(lunes|martes|miercoles|jueves|viernes|sabado|domingo)'
const MO = `(${MONTHS.join('|')}|setiembre)`
const NUM = `(\\d{1,2}|${Object.keys(NUMBERS).join('|')})`

// Minúsculas y sin tildes, con la misma longitud que el texto original (así los índices coinciden)
export const normalize = (s) =>
  s
    .split('')
    .map((c) => c.normalize('NFD')[0].toLowerCase())
    .join('')

const num = (s) => (/^\d+$/.test(s) ? Number(s) : NUMBERS[s] ?? null)

function nextWeekday(today, wd, { includeToday = false, skipWeek = false } = {}) {
  const base = parseISO(today)
  let diff = (wd - base.getDay() + 7) % 7
  if (diff === 0 && !includeToday) diff = 7
  if (skipWeek && diff < 7) diff += 7
  return toISO(addDays(base, diff))
}

function dateFromDayMonth(today, day, month) {
  const t = parseISO(today)
  if (month == null) {
    let d = new Date(t.getFullYear(), t.getMonth(), day)
    if (d.getDate() !== day) return null
    if (toISO(d) < today) d = new Date(t.getFullYear(), t.getMonth() + 1, day)
    return d.getDate() === day ? toISO(d) : null
  }
  let d = new Date(t.getFullYear(), month, day)
  if (d.getMonth() !== month) return null
  if (toISO(d) < today) d = new Date(t.getFullYear() + 1, month, day)
  return toISO(d)
}

// Reglas: [expresión, (coincidencia) → valor]. Se prueban en orden y no se solapan.
// (?<![a-z]) y (?![a-z]) evitan coincidencias dentro de otras palabras.
const W = (s) => new RegExp(`(?<![a-z0-9])(?:${s})(?![a-z0-9])`, 'g')

const REPEAT_RULES = [
  [W(`(?:cada|todos los) ${WD}s?`), (m, t) => ({ repeat: 'weekly', dueDate: nextWeekday(t, WEEKDAYS.indexOf(m[1]), { includeToday: true }) })],
  [W('entre semana|de lunes a viernes|(?:los |cada )?dias? laborables?|cada dia laborable'), () => ({ repeat: 'weekdays' })],
  [W('cada dia|todos los dias|a diario|diariamente|cada manana|todas las mananas|cada noche|todas las noches|cada tarde|todas las tardes'), () => ({ repeat: 'daily' })],
  [W('cada semana|todas las semanas|semanalmente|una vez (?:a|por) semana'), () => ({ repeat: 'weekly' })],
]

const DATE_RULES = [
  [W('pasado manana'), (m, t) => toISO(addDays(parseISO(t), 2))],
  // "mañana" es fecha salvo en "esta/la/por la/de la mañana" (momento del día)
  [/(?<![a-z0-9])(?<!(?:esta|la) )manana(?![a-z0-9])/g, (m, t) => toISO(addDays(parseISO(t), 1))],
  [W('hoy mismo|hoy|esta tarde|esta noche|esta manana|ahora|luego'), (m, t) => t],
  [W(`(?:dentro de|en) ${NUM} (dias?|semanas?)`), (m, t) => {
    const n = num(m[1])
    return n == null ? null : toISO(addDays(parseISO(t), m[2].startsWith('semana') ? n * 7 : n))
  }],
  [W('(?:la )?semana que viene|(?:la )?proxima semana|(?:la )?semana proxima'), (m, t) => nextWeekday(t, 1)],
  [W('(?:este |el )?(?:fin de semana|finde)'), (m, t) => nextWeekday(t, 6, { includeToday: true })],
  [W('(?:a )?final(?:es)? de mes|fin de mes'), (m, t) => {
    const d = parseISO(t)
    return toISO(new Date(d.getFullYear(), d.getMonth() + 1, 0))
  }],
  [W(`(?:el )?${WD} que viene|(?:el )?proximo ${WD}|(?:el )?${WD} proximo`), (m, t) => {
    const name = m[1] || m[2] || m[3]
    return nextWeekday(t, WEEKDAYS.indexOf(name), { skipWeek: false })
  }],
  [W(`este ${WD}`), (m, t) => nextWeekday(t, WEEKDAYS.indexOf(m[1]), { includeToday: true })],
  [W(`(?:el )?(?:dia )?(\\d{1,2}) de ${MO}`), (m, t) => dateFromDayMonth(t, Number(m[1]), m[2] === 'setiembre' ? 8 : MONTHS.indexOf(m[2]))],
  [W('(\\d{1,2})[/-](\\d{1,2})(?:[/-](\\d{2,4}))?'), (m, t) => {
    const day = Number(m[1])
    const month = Number(m[2]) - 1
    if (month < 0 || month > 11) return null
    if (m[3]) {
      const y = Number(m[3].length === 2 ? `20${m[3]}` : m[3])
      const d = new Date(y, month, day)
      return d.getMonth() === month ? toISO(d) : null
    }
    return dateFromDayMonth(t, day, month)
  }],
  [W(`(?:el )?${WD}`), (m, t) => nextWeekday(t, WEEKDAYS.indexOf(m[1]))],
  [W('el (?:dia )?(\\d{1,2})'), (m, t) => dateFromDayMonth(t, Number(m[1]), null)],
]

const PRIORITY_RULES = [
  [W('no es urgente|sin prisa|cuando pueda|cuando tenga tiempo|si (?:me )?da tiempo|poco importante|no es importante|prioridad baja|baja prioridad|algun dia'), 'low'],
  [W('prioridad media|prioridad normal'), 'medium'],
  [W('(?:es )?muy urgente|urgente(?:mente)?|(?:es )?(?:muy )?importante|prioridad alta|alta prioridad|cuanto antes|lo antes posible|sin falta|que no se me olvide|no (?:se me puede )?olvidar|asap'), 'high'],
]

// Categoría dicha de forma explícita (se quita del título) …
const CATEGORY_RULES = [
  [W('(?:para|del?) (?:el )?(?:trabajo|curro|la oficina)|(?:en el |de )trabajo'), 'Trabajo'],
  [W('(?:para|de) (?:la )?(?:clase|uni|universidad|facultad|instituto|escuela)|(?:para|de) (?:los )?estudios'), 'Estudios'],
  [W('(?:para|de) (?:la )?lista de la compra|(?:para|de) la compra'), 'Compras'],
  [W('(?:es )?personal|(?:para|de) casa'), 'Personal'],
]
// … o deducida por palabras clave (se queda en el título)
const CATEGORY_HINTS = [
  [W('comprar|compra|supermercado|super|mercadona|carrefour|lidl|pedir|encargar|amazon'), 'Compras'],
  [W('reunion|informe|cliente|jefe|jefa|presentacion|factura|oficina|proyecto|entrega|correo|email|mail|curro|trabajo'), 'Trabajo'],
  [W('estudiar|examen|examenes|apuntes|deberes|clase|tema|practicas?|tfg|tfm|universidad|uni|repasar|asignatura|profe|profesor|ejercicios'), 'Estudios'],
]

// Muletillas al principio que no forman parte del título
const LEADING = /^(?:\s|,)*(?:(?:oye|vale|bueno|porfa|por favor)[, ]+)*(?:recuerdame(?: que)?|recordar(?: que)?|acuerdate de|no te olvides de|no olvides|tengo que|tenemos que|hay que|necesito|debo|deberia|quiero|me toca|apuntame(?: que)?|apunta(?: que)?|anota(?: que)?|anade|pon(?: una tarea)?(?: de| para)?|crear? (?:una )?tarea(?: de| para)?|nueva tarea(?: de| para)?)\s+/

function findAll(norm, rules, taken, map) {
  const out = []
  for (const [re, fn] of rules) {
    re.lastIndex = 0
    for (let m; (m = re.exec(norm)); ) {
      const start = m.index
      const end = start + m[0].length
      if (taken.some(([a, b]) => start < b && end > a)) continue
      const value = map(fn, m)
      if (value == null) continue
      out.push({ start, end, value, text: m[0] })
      taken.push([start, end])
    }
  }
  return out
}

/**
 * Analiza una frase. Devuelve los campos detectados con su trozo de texto:
 *   { date, priority, category, repeat } → cada uno { value, spans:[{start,end}] } o null
 * y `hint` (categoría deducida por palabras, sin quitarla del título).
 */
export function parseTask(text, today) {
  const norm = normalize(text)
  const taken = []
  const res = { date: null, priority: null, category: null, repeat: null, hint: null }

  // 1. Repetición (puede fijar también el día: "cada lunes")
  const rep = findAll(norm, REPEAT_RULES, taken, (fn, m) => fn(m, today))
  if (rep.length) {
    res.repeat = { value: rep[0].value.repeat, spans: rep.map(({ start, end }) => ({ start, end })) }
    if (rep[0].value.dueDate) res.date = { value: rep[0].value.dueDate, spans: [] }
  }
  // 2. Fecha
  const dates = findAll(norm, DATE_RULES, taken, (fn, m) => fn(m, today))
  if (dates.length) {
    // Si hay varias, gana la primera que aparece en la frase; las demás se quedan en el título
    dates.sort((a, b) => a.start - b.start)
    res.date = { value: dates[0].value, spans: [{ start: dates[0].start, end: dates[0].end }] }
  }
  // 3. Prioridad
  const pr = findAll(norm, PRIORITY_RULES, taken, (fn) => fn)
  if (pr.length) res.priority = { value: pr[0].value, spans: pr.map(({ start, end }) => ({ start, end })) }
  // 4. Categoría explícita y, si no, deducida
  const cat = findAll(norm, CATEGORY_RULES, taken, (fn) => fn)
  if (cat.length) res.category = { value: cat[0].value, spans: cat.map(({ start, end }) => ({ start, end })) }
  else {
    for (const [re, value] of CATEGORY_HINTS) {
      re.lastIndex = 0
      if (re.test(norm)) {
        res.hint = value
        break
      }
    }
  }
  // Con repetición y sin fecha: empieza hoy
  if (res.repeat && !res.date) res.date = { value: today, spans: [] }
  return res
}

// Quita puntuación y conectores que se quedan colgando al final ("…, y es", "para el", "el")
const DANGLING = '(?:y|e|o|que|es|para|el|la|los|las|de|del|a|al|en|por|con|pero)'
function tidy(text) {
  let out = text
  for (let i = 0; i < 4; i++) {
    out = out
      .replace(/\s*[,;:.]+\s*(?=[,;:.]|$)/g, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+([,.;:])/g, '$1')
      .trim()
    const m = normalize(out).match(new RegExp(`(?:[\\s,;:.]+|^)${DANGLING}$`))
    if (m) out = out.slice(0, m.index)
    out = out.replace(/^[\s,;:.]+|[\s,;:.]+$/g, '')
  }
  return out
}

/** Título limpio: quita los trozos detectados (salvo los ignorados), muletillas y conectores sueltos */
export function cleanTitle(text, parsed, ignore = new Set()) {
  const spans = ['date', 'priority', 'category', 'repeat']
    .filter((k) => parsed[k] && !ignore.has(k))
    .flatMap((k) => parsed[k].spans)
    .sort((a, b) => b.start - a.start)
  let out = text
  for (const { start, end } of spans) out = `${out.slice(0, start)} ${out.slice(end)}`
  out = tidy(out)
  // Muletillas del principio
  for (let i = 0; i < 3; i++) {
    const m = normalize(out).match(LEADING)
    if (!m || m[0].length >= out.length) break
    out = out.slice(m[0].length)
  }
  out = out.replace(/\s{2,}/g, ' ').trim()
  return out ? out.charAt(0).toUpperCase() + out.slice(1) : ''
}

/** Atajo: analiza y devuelve los datos de la tarea listos para crearla */
export function quickTask(text, today, { defaults = {}, ignore = new Set() } = {}) {
  const p = parseTask(text, today)
  const pick = (k) => (p[k] && !ignore.has(k) ? p[k].value : undefined)
  let title = cleanTitle(text, p, ignore) || text.trim()
  // "Preparar examen: tema 1, tema 2 y tema 3" → subtareas
  let subtasks = []
  const list = ignore.has('subtasks') ? null : splitList(title)
  if (list) {
    title = tidy(list.title)
    subtasks = list.items
  }
  return {
    parsed: p,
    subtasks,
    title,
    dueDate: pick('date') ?? defaults.dueDate ?? null,
    priority: pick('priority') ?? defaults.priority ?? 'medium',
    category: pick('category') ?? (!ignore.has('category') && p.hint) ?? defaults.category,
    repeat: pick('repeat') ?? defaults.repeat ?? null,
  }
}
