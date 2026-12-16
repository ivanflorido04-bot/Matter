// Gamificación — Coins, XP, niveles y tienda de recompensas (lógica pura, sin React).
//
// Todo sale de un REGISTRO de movimientos (ledger), guardado en 'todo.rewards.ledger':
//   { id, op, at, kind: 'coins' | 'xp' | 'level', amount, type, key, source, reason, ref, level, title }
//   type: earn | revoke | bonus | redeem | refund | level
// Saldo, XP, nivel e historial se calculan a partir de él: no hay contadores que puedan
// desincronizarse. Cada actividad tiene una clave única (key) para no premiarla dos veces.

/* ================================================================
   Configuración centralizada (único sitio donde cambiar cantidades)
   ================================================================ */
export const REWARDS = {
  task: { coins: 10, xp: 15 },
  habit: { coins: 15, xp: 20 },
  routine: { coins: 20, xp: 30 }, // rutina completa (todos sus pasos del día)
  focus: { coins: 10, xp: 25 },
  challenge: { coins: 50, xp: 120 },
  // Hitos especiales
  streak: {
    7: { coins: 30, xp: 50 },
    30: { coins: 100, xp: 150 },
    100: { coins: 300, xp: 400 },
  },
  levelUpCoins: 20, // bonificación en Coins por cada nivel nuevo
}

// XP acumulada necesaria para cada nivel (curva suave y creciente)
export const LEVELS = [
  { level: 1, xp: 0, title: 'Beginner' },
  { level: 2, xp: 100, title: 'Getting Started' },
  { level: 3, xp: 250, title: 'On Track' },
  { level: 4, xp: 500, title: 'Consistent' },
  { level: 5, xp: 850, title: 'Focused' },
  { level: 6, xp: 1300, title: 'Disciplined' },
  { level: 7, xp: 1900, title: 'Dedicated' },
  { level: 8, xp: 2700, title: 'Expert' },
  { level: 9, xp: 3700, title: 'Master' },
  { level: 10, xp: 5000, title: 'Grandmaster' },
]
const STEP_AFTER_MAX = 1500 // a partir del nivel 10, cada nivel pide 1500 XP más

export const STORE_LIMITS = { name: 50, description: 160, category: 24, price: 1_000_000, imageChars: 450_000, items: 200 }

/* ================================================================ niveles */

export function levelAt(level) {
  if (level <= LEVELS.length) return LEVELS[level - 1]
  const last = LEVELS[LEVELS.length - 1]
  return { level, xp: last.xp + (level - LEVELS.length) * STEP_AFTER_MAX, title: `Legend ${level - LEVELS.length + 1}` }
}

/** Nivel para una cantidad de XP, con progreso hacia el siguiente */
export function levelFor(xp) {
  let level = 1
  while (levelAt(level + 1).xp <= xp) level++
  const cur = levelAt(level)
  const next = levelAt(level + 1)
  return { level, title: cur.title, min: cur.xp, next: next.xp, nextTitle: next.title, progress: (xp - cur.xp) / (next.xp - cur.xp), toNext: next.xp - xp }
}

/* ================================================================ lectura del registro */

export function summarize(ledger) {
  let coins = 0
  let xp = 0
  let earned = 0
  let spent = 0
  let refunded = 0
  let redemptions = 0
  for (const e of ledger) {
    if (e.kind === 'coins') {
      coins += e.amount
      if (e.type === 'earn' || e.type === 'bonus') earned += e.amount
      if (e.type === 'revoke') earned += e.amount
      if (e.type === 'redeem') {
        spent += -e.amount
        redemptions++
      }
      if (e.type === 'refund') refunded += e.amount
    } else if (e.kind === 'xp') xp += e.amount
  }
  return { coins: Math.max(0, coins), xp: Math.max(0, xp), earned, spent: spent - refunded, redemptions, level: levelFor(Math.max(0, xp)) }
}

/** ¿Está ahora mismo premiada esta clave? (el último movimiento manda) */
export function isAwarded(ledger, key) {
  for (let i = ledger.length - 1; i >= 0; i--) {
    const e = ledger[i]
    if (e.key === key && (e.type === 'earn' || e.type === 'bonus')) return true
    if (e.key === key && e.type === 'revoke') return false
  }
  return false
}

const celebrated = (ledger) => new Set(ledger.filter((e) => e.type === 'level').map((e) => e.level))

let seq = 0
const uid = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : `g-${Date.now()}-${++seq}`)

/* ================================================================ escritura (inmutable) */

/**
 * Premia una actividad una sola vez. Devuelve { ledger, events }.
 * events: { coins, xp, levelUps: [{ level, title }] } para las animaciones.
 */
export function award(ledger, { key, source, reason, coins = 0, xp = 0, type = 'earn' }, now = new Date()) {
  const none = { ledger, events: null }
  if (!key || isAwarded(ledger, key)) return none
  const at = now.toISOString()
  const op = uid()
  const add = []
  if (coins > 0) add.push({ id: uid(), op, at, kind: 'coins', amount: Math.round(coins), type, key, source, reason })
  if (xp > 0) add.push({ id: uid(), op, at, kind: 'xp', amount: Math.round(xp), type, key, source, reason })
  if (!add.length) return none
  let next = [...ledger, ...add]

  // Subidas de nivel: cada nivel se celebra (y bonifica) una sola vez en la vida
  const before = summarize(ledger).level.level
  const after = summarize(next).level.level
  const done = celebrated(ledger)
  const levelUps = []
  let bonusCoins = 0
  for (let l = before + 1; l <= after; l++) {
    if (done.has(l)) continue
    const info = levelAt(l)
    const lop = uid()
    next.push({ id: uid(), op: lop, at, kind: 'level', amount: 0, type: 'level', level: l, title: info.title, reason: `Nivel ${l} · ${info.title}` })
    if (REWARDS.levelUpCoins > 0) {
      next.push({ id: uid(), op: lop, at, kind: 'coins', amount: REWARDS.levelUpCoins, type: 'bonus', key: `level:${l}`, source: 'level', reason: `Bonificación por nivel ${l}` })
      bonusCoins += REWARDS.levelUpCoins
    }
    levelUps.push({ level: l, title: info.title })
  }
  return { ledger: next, events: { coins: Math.round(coins) + bonusCoins, xp: Math.round(xp), levelUps } }
}

/**
 * Retira el premio de una actividad que se ha deshecho (tarea desmarcada, reto reabierto…).
 * Nunca deja el saldo ni la XP en negativo.
 */
export function revoke(ledger, key, reason, now = new Date()) {
  if (!isAwarded(ledger, key)) return { ledger, events: null }
  // Último premio de esa clave (pueden ser 2 entradas: coins y xp con el mismo op)
  let op = null
  for (let i = ledger.length - 1; i >= 0; i--) if (ledger[i].key === key && ledger[i].type === 'earn') { op = ledger[i].op; break }
  const given = ledger.filter((e) => e.op === op)
  const s = summarize(ledger)
  const coins = Math.min(given.find((e) => e.kind === 'coins')?.amount ?? 0, s.coins)
  const xp = Math.min(given.find((e) => e.kind === 'xp')?.amount ?? 0, s.xp)
  const at = now.toISOString()
  const rop = uid()
  const source = given[0]?.source
  const add = [{ id: uid(), op: rop, at, kind: 'coins', amount: -coins, type: 'revoke', key, source, reason }]
  if (xp > 0) add.push({ id: uid(), op: rop, at, kind: 'xp', amount: -xp, type: 'revoke', key, source, reason })
  return { ledger: [...ledger, ...add], events: { coins: -coins, xp: -xp, levelUps: [] } }
}

/* ================================================================ tienda */

/** Canjes de una recompensa todavía vigentes (no devueltos) */
export function activeRedemptions(ledger, rewardId) {
  const refunded = new Set(ledger.filter((e) => e.type === 'refund').map((e) => e.ref))
  return ledger.filter((e) => e.type === 'redeem' && e.ref === rewardId && !refunded.has(e.id))
}

export function isRefunded(ledger, redemptionId) {
  return ledger.some((e) => e.type === 'refund' && e.ref === redemptionId)
}

/** Estado de una recompensa según el saldo y si ya está canjeada */
export function rewardState(ledger, item) {
  const { coins } = summarize(ledger)
  const active = activeRedemptions(ledger, item.id)
  const claimed = !item.repeatable && active.length > 0
  return { coins, claimed, times: active.length, lastRedemption: active.at(-1) ?? null, affordable: coins >= item.price, missing: Math.max(0, item.price - coins) }
}

export function redeem(ledger, item, now = new Date()) {
  const st = rewardState(ledger, item)
  if (st.claimed) return { ok: false, error: 'Esta recompensa ya está canjeada' }
  if (!st.affordable) return { ok: false, error: `Te faltan ${st.missing} Coins` }
  const entry = { id: uid(), op: uid(), at: now.toISOString(), kind: 'coins', amount: -item.price, type: 'redeem', ref: item.id, source: 'store', reason: `Canje: ${item.name}`, name: item.name }
  return { ok: true, ledger: [...ledger, entry], redemption: entry }
}

/** Deshace un canje: devuelve exactamente lo gastado, una sola vez */
export function refund(ledger, redemptionId, now = new Date()) {
  const r = ledger.find((e) => e.id === redemptionId && e.type === 'redeem')
  if (!r) return { ok: false, error: 'No se encontró el canje' }
  if (isRefunded(ledger, redemptionId)) return { ok: false, error: 'Este canje ya se deshizo' }
  const entry = { id: uid(), op: uid(), at: now.toISOString(), kind: 'coins', amount: -r.amount, type: 'refund', ref: r.id, source: 'store', reason: `Devolución: ${r.name}`, name: r.name }
  return { ok: true, ledger: [...ledger, entry] }
}

/* ================================================================ validación y saneado */

const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
const isImage = (v) => typeof v === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length <= STORE_LIMITS.imageChars

export function validateReward(input) {
  const name = clean(input?.name, STORE_LIMITS.name + 1)
  if (!name) return { ok: false, error: 'Ponle un nombre a la recompensa' }
  if (name.length > STORE_LIMITS.name) return { ok: false, error: `Máximo ${STORE_LIMITS.name} caracteres` }
  const price = Math.round(Number(input?.price))
  if (!Number.isFinite(price) || price < 1 || price > STORE_LIMITS.price) return { ok: false, error: 'El precio debe ser de al menos 1 Coin' }
  if (input?.image && !isImage(input.image)) return { ok: false, error: 'La imagen no es válida o es demasiado grande' }
  return {
    ok: true,
    value: {
      name,
      description: String(input?.description ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, STORE_LIMITS.description),
      price,
      category: clean(input?.category, STORE_LIMITS.category),
      image: input?.image || null,
      repeatable: Boolean(input?.repeatable),
    },
  }
}

const TYPES = ['earn', 'revoke', 'bonus', 'redeem', 'refund', 'level']
export function sanitizeLedger(list) {
  if (!Array.isArray(list)) return []
  const seen = new Set()
  return list.filter((e) => {
    if (!e || typeof e.id !== 'string' || seen.has(e.id)) return false
    if (!['coins', 'xp', 'level'].includes(e.kind) || !TYPES.includes(e.type) || !Number.isFinite(e.amount) || typeof e.at !== 'string') return false
    seen.add(e.id)
    return true
  })
}

export function sanitizeItems(list) {
  if (!Array.isArray(list)) return []
  const seen = new Set()
  const out = []
  for (const it of list) {
    if (!it || typeof it.id !== 'string' || seen.has(it.id)) continue
    const res = validateReward({ ...it, image: isImage(it.image) ? it.image : null })
    if (!res.ok) continue
    seen.add(it.id)
    out.push({ id: it.id, createdAt: typeof it.createdAt === 'string' ? it.createdAt : new Date(0).toISOString(), ...res.value })
  }
  return out
}

export const newRewardId = uid
