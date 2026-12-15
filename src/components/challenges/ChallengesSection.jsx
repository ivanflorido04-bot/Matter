import { useState } from 'react'
import ChallengeCard from './ChallengeCard'
import ChallengeDetail from './ChallengeDetail'
import ChallengeForm from './ChallengeForm'
import HabitIcon from '../habits/HabitIcon'
import Segmented from '../ui/Segmented'
import Sheet from '../ui/Sheet'
import { ChevronIcon, PlusIcon } from '../Icons'
import { StatusChip, fmtDate } from './shared'
import { dailyState, endedOn, status } from '../../utils/challenges'
import { formatDate } from '../../utils/format'

const ORDER = { active: 0, overdue: 1, scheduled: 2, paused: 3 }

export default function ChallengesSection({ api }) {
  const { today, all } = api
  const [tab, setTab] = useState('active')
  const [tabDir, setTabDir] = useState(0) // 0: recién montada, sin desplazamiento (ya se mueve la sección)
  const [showHistory, setShowHistory] = useState(false)
  // Paneles (el contenido se conserva durante la animación de cierre)
  const [formOpen, setFormOpen] = useState(false)
  const [formData, setFormData] = useState(null) // { editing: challenge | null }
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailId, setDetailId] = useState(null)

  const withStatus = all.map((c) => ({ c, st: status(c, today) }))
  const active = withStatus
    .filter((x) => x.st in ORDER)
    .sort((a, b) => {
      const pa = a.c.type === 'daily' && dailyState(a.c, today).today === 'pending' ? -1 : 0
      const pb = b.c.type === 'daily' && dailyState(b.c, today).today === 'pending' ? -1 : 0
      return pa - pb || ORDER[a.st] - ORDER[b.st]
    })
  const completed = withStatus.filter((x) => x.st === 'completed').sort((a, b) => String(endedOn(b.c, today)).localeCompare(String(endedOn(a.c, today))))
  const history = withStatus
    .filter((x) => ['completed', 'failed', 'deleted'].includes(x.st))
    .sort((a, b) => String(endedOn(b.c, today)).localeCompare(String(endedOn(a.c, today))))
  const list = tab === 'active' ? active : completed

  const openNew = () => {
    setFormData({ editing: null })
    setFormOpen(true)
  }
  const openEdit = (c) => {
    setDetailOpen(false)
    setFormData({ editing: c })
    setTimeout(() => setFormOpen(true), 260)
  }
  const openDetail = (id) => {
    setDetailId(id)
    setDetailOpen(true)
  }
  const submit = (input) => {
    const res = formData?.editing ? api.edit(formData.editing.id, input) : api.create(input)
    if (res.ok) {
      setFormOpen(false)
      if (!formData?.editing) {
        setTabDir(-1)
        setTab('active')
      }
    }
    return res
  }
  const switchTab = (t) => {
    setTabDir(t === 'completed' ? 1 : -1)
    setTab(t)
  }

  const detail = all.find((c) => c.id === detailId)
  const dateText = formatDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="challenges">
      <header className="hero habits-hero">
        <div>
          <p className="hero-date">{dateText}</p>
          <h1>Mis retos</h1>
          <p className="hero-sub">
            {all.length === 0 ? 'Crea tu primer reto personal' : `${active.length} en curso · ${completed.length} completado${completed.length === 1 ? '' : 's'}`}
          </p>
        </div>
        <button type="button" className="btn btn-primary new-habit" onClick={openNew}>
          <PlusIcon width={16} height={16} />
          New Challenge
        </button>
      </header>

      <div className="c-tabs">
        <Segmented
          label="Retos"
          options={[
            { value: 'active', label: `Active · ${active.length}` },
            { value: 'completed', label: `Completed · ${completed.length}` },
          ]}
          value={tab}
          onChange={switchTab}
        />
      </div>

      <div key={tab} className={`c-list ${tabDir > 0 ? 'from-right' : tabDir < 0 ? 'from-left' : ''}`}>
        {list.length === 0 ? (
          <div className="glass habits-empty c-empty">
            <span className="habits-empty-icon"><HabitIcon name={tab === 'active' ? 'run' : 'sparkle'} size={28} /></span>
            <strong>{tab === 'active' ? 'No tienes retos en curso' : 'Aún no has completado ningún reto'}</strong>
            <p>{tab === 'active' ? 'Ponte un objetivo: unos días seguidos, una cantidad o una meta con hitos.' : 'Cuando completes un reto, aparecerá aquí.'}</p>
            {tab === 'active' && (
              <button type="button" className="btn btn-primary" onClick={openNew}><PlusIcon width={16} height={16} /> New Challenge</button>
            )}
          </div>
        ) : (
          <div className="habits-grid">
            {list.map(({ c }, i) => (
              <ChallengeCard key={c.id} challenge={c} today={today} index={i} onOpen={openDetail} onToggleToday={api.toggleToday} onAdd={api.addQuantity} />
            ))}
          </div>
        )}
      </div>

      {history.length > 0 && (
        <div className="archived">
          <button type="button" className={`history-toggle ${showHistory ? 'is-open' : ''}`} onClick={() => setShowHistory((v) => !v)} aria-expanded={showHistory}>
            Historial de retos ({history.length})
            <ChevronIcon />
          </button>
          <div className={`history-reveal ${showHistory ? 'is-open' : ''}`}>
            <div className="history-clip">
              <ul className="archived-list">
                {history.map(({ c, st }) => (
                  <li key={c.id} style={{ '--h': c.color }}>
                    <button type="button" className="c-hist-row" onClick={() => openDetail(c.id)}>
                      <span className="habit-icon-tile is-small"><HabitIcon name={c.icon} size={16} /></span>
                      <span className="archived-name">{c.name}</span>
                      <span className="archived-meta">{fmtDate(endedOn(c, today), { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                      <StatusChip status={st} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      <Sheet open={formOpen} onClose={() => setFormOpen(false)} labelledBy="challenge-form-title" size="wide">
        {formData && (
          <ChallengeForm
            key={formData.editing ? `e-${formData.editing.id}-${formOpen}` : `new-${formOpen}`}
            initial={formData.editing}
            today={today}
            onSubmit={submit}
            onCancel={() => setFormOpen(false)}
          />
        )}
      </Sheet>

      <Sheet open={detailOpen && Boolean(detail)} onClose={() => setDetailOpen(false)} labelledBy="challenge-detail-title" size="wide">
        {detail && <ChallengeDetail challenge={detail} today={today} api={api} onEdit={openEdit} onClose={() => setDetailOpen(false)} />}
      </Sheet>
    </div>
  )
}
