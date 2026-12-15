import { useEffect, useState } from 'react'
import RewardCard from './RewardCard'
import RewardForm from './RewardForm'
import RewardsHistory from './RewardsHistory'
import RollingNumber from '../streak/RollingNumber'
import Segmented from '../ui/Segmented'
import Sheet from '../ui/Sheet'
import { PlusIcon } from '../Icons'
import { CoinIcon, GiftIcon, UndoIcon, XpIcon } from './RewardIcons'

export default function RewardsSection({ game }) {
  const { items, ledger, summary } = game
  const { level } = summary
  const [tab, setTab] = useState('store')
  const [tabDir, setTabDir] = useState(0) // 0: recién montada, sin desplazamiento (ya se mueve la sección)
  const [category, setCategory] = useState('all')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [snack, setSnack] = useState(null) // { text, redemptionId }

  const categories = [...new Set(items.map((i) => i.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'))
  const visible = category === 'all' ? items : items.filter((i) => i.category === category)
  useEffect(() => {
    if (category !== 'all' && !categories.includes(category)) setCategory('all')
  }, [categories, category])

  // Aviso con "Deshacer" tras canjear
  useEffect(() => {
    if (!snack) return
    const t = setTimeout(() => setSnack(null), 6000)
    return () => clearTimeout(t)
  }, [snack])

  const redeem = (item) => {
    const res = game.redeem(item)
    if (res.ok) setSnack({ id: Date.now(), text: `Has canjeado ${item.name}`, redemptionId: res.redemption.id })
    return res
  }
  const refund = (id) => {
    const res = game.refund(id)
    if (res.ok) setSnack({ id: Date.now(), text: 'Canje deshecho: Coins devueltas', redemptionId: null })
    return res
  }
  const openNew = () => {
    setEditing(null)
    setSheetOpen(true)
  }
  const submit = (input) => {
    const res = game.saveItem(input, editing?.id ?? null)
    if (res.ok) setSheetOpen(false)
    return res
  }
  const switchTab = (t) => {
    setTabDir(t === 'history' ? 1 : -1)
    setTab(t)
  }

  return (
    <div className="rewards">
      <header className="hero habits-hero">
        <div>
          <p className="hero-date">Rewards</p>
          <h1>Tu tienda</h1>
          <p className="hero-sub">Gana Coins completando tareas, hábitos, sesiones de Focus y retos.</p>
        </div>
        {tab === 'store' && (
          <button type="button" className="btn btn-coin new-habit" onClick={openNew}>
            <PlusIcon width={16} height={16} />
            Nueva recompensa
          </button>
        )}
      </header>

      {/* Monedero: saldo y nivel */}
      <div className="glass wallet">
        <div className="wallet-coins">
          <span className="wallet-label">Saldo</span>
          <span className="wallet-amount">
            <CoinIcon size={28} />
            <RollingNumber value={summary.coins} />
          </span>
          <span className="wallet-sub">Coins disponibles</span>
        </div>
        <div className="wallet-level">
          <div className="wallet-level-top">
            <span className="wallet-badge">Nivel {level.level}</span>
            <strong>{level.title}</strong>
          </div>
          <span className="wallet-bar" aria-hidden="true">
            <span style={{ transform: `scaleX(${level.progress})` }} />
          </span>
          <span className="wallet-sub">
            <XpIcon size={12} /> {summary.xp.toLocaleString('es-ES')} XP · faltan {level.toNext} para {level.nextTitle}
          </span>
        </div>
      </div>

      <div className="c-tabs">
        <Segmented
          label="Rewards"
          options={[
            { value: 'store', label: 'Tienda' },
            { value: 'history', label: 'Historial' },
          ]}
          value={tab}
          onChange={switchTab}
        />
      </div>

      <div key={tab} className={`c-list ${tabDir > 0 ? 'from-right' : tabDir < 0 ? 'from-left' : ''}`}>
        {tab === 'store' ? (
          items.length === 0 ? (
            <div className="glass habits-empty c-empty">
              <span className="habits-empty-icon is-coin"><GiftIcon width={28} height={28} /></span>
              <strong>Crea tu propia tienda</strong>
              <p>Añade recompensas que te apetezcan —una película, un capricho, una tarde libre— y ponles un precio en Coins.</p>
              <button type="button" className="btn btn-coin" onClick={openNew}>
                <PlusIcon width={16} height={16} /> Nueva recompensa
              </button>
            </div>
          ) : (
            <>
              {categories.length > 0 && (
                <div className="rh-filters store-filters" role="radiogroup" aria-label="Categorías">
                  {['all', ...categories].map((c) => (
                    <button key={c} type="button" role="radio" aria-checked={category === c} className={`chip ${category === c ? 'is-selected' : ''}`} onClick={() => setCategory(c)}>
                      {c === 'all' ? 'Todas' : c}
                    </button>
                  ))}
                </div>
              )}
              <div className="reward-grid">
                {visible.map((it, i) => (
                  <RewardCard
                    key={it.id}
                    item={it}
                    ledger={ledger}
                    index={i}
                    onRedeem={redeem}
                    onRefund={refund}
                    onEdit={(item) => (setEditing(item), setSheetOpen(true))}
                    onDelete={game.deleteItem}
                  />
                ))}
              </div>
            </>
          )
        ) : (
          <RewardsHistory ledger={ledger} summary={summary} onRefund={refund} />
        )}
      </div>

      <div className={`snack glass ${snack ? 'is-visible' : ''}`} role="status">
        {snack && (
          <>
            <span>{snack.text}</span>
            {snack.redemptionId && (
              <button type="button" className="chip" onClick={() => refund(snack.redemptionId)}>
                <UndoIcon /> Deshacer
              </button>
            )}
          </>
        )}
      </div>

      <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} labelledBy="reward-form-title">
        <RewardForm key={editing?.id ?? `new-${sheetOpen}`} initial={editing} categories={categories} onSubmit={submit} onCancel={() => setSheetOpen(false)} />
      </Sheet>
    </div>
  )
}
