import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import NotesTab from './NotesTab'
import LearningTab from './LearningTab'
import NoteEditor from './NoteEditor'
import LearningWorkspace from './LearningWorkspace'
import LearningForm from './LearningForm'
import { newLearning, newNote, scrollMemory, useLearning, useNotes, useViewState, withProgress } from './useKnowledge'
import Segmented from '../ui/Segmented'
import Sheet from '../ui/Sheet'
import { PlusIcon } from '../Icons'

const TAB_KEY = 'knowledge.tab'
const TABS = ['notes', 'learning']
const readTab = () => {
  try {
    return localStorage.getItem(TAB_KEY) === 'learning' ? 'learning' : 'notes'
  } catch {
    return 'notes'
  }
}

const TAB_OPTIONS = [
  { value: 'notes', label: 'Notes', id: 'kh-tab-notes', controls: 'kh-panel-notes' },
  { value: 'learning', label: 'Learning', id: 'kh-tab-learning', controls: 'kh-panel-learning' },
]

// Knowledge Hub: dos pestañas independientes (Notes y Learning).
// Las dos permanecen montadas una vez visitadas (la inactiva solo se oculta), así cada una
// conserva búsqueda, filtros, scroll y ventana abierta exactamente donde se dejó.
export default function KnowledgeSection() {
  const notesApi = useNotes()
  const learnApi = useLearning()
  const notes = notesApi.items
  const learning = useMemo(() => learnApi.items.map(withProgress), [learnApi.items])

  const [tab, setTab] = useState(readTab)
  const [visited, setVisited] = useState(() => new Set([readTab()]))
  const panels = useRef({})
  const animateTab = useRef(0) // dirección de la animación pendiente (0: ninguna)

  // Ventana abierta en cada pestaña (se conserva al cambiar de pestaña o de sección)
  const [openNoteId, setOpenNoteId] = useViewState('notes.open', null)
  const [openLearnId, setOpenLearnId] = useViewState('learning.open', null)
  const [formOpen, setFormOpen] = useState(false)
  const [formKey, setFormKey] = useState(0) // formulario limpio en cada apertura

  const openNote = openNoteId ? notes.find((n) => n.id === openNoteId) : null
  const openItem = openLearnId ? learning.find((i) => i.id === openLearnId) : null
  const tags = useMemo(() => [...new Set(notes.map((n) => n.tag?.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')), [notes])

  // ---------- Pestañas ----------
  const switchTab = (t) => {
    if (t === tab || !TABS.includes(t)) return
    scrollMemory.set(tab, window.scrollY)
    animateTab.current = t === 'learning' ? 1 : -1
    setVisited((v) => (v.has(t) ? v : new Set(v).add(t)))
    setTab(t)
    try {
      localStorage.setItem(TAB_KEY, t)
    } catch {
      /* sin almacenamiento */
    }
  }

  // Al mostrar una pestaña: recupera su scroll y desliza el panel (antes del primer pintado)
  useLayoutEffect(() => {
    const y = scrollMemory.get(tab)
    if (y != null) window.scrollTo(0, y)
    const dir = animateTab.current
    animateTab.current = 0
    const el = panels.current[tab]
    if (!dir || !el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    el.animate([{ transform: `translateX(${dir * 24}px)` }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
  }, [tab])

  // Mientras la pestaña está visible, su posición de scroll se va guardando
  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => scrollMemory.set(tab, window.scrollY))
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
    }
  }, [tab])

  // ---------- Crear ----------
  const createNote = () => {
    const note = newNote()
    notesApi.add(note)
    setOpenNoteId(note.id)
  }
  const openForm = () => {
    setFormKey((k) => k + 1)
    setFormOpen(true)
  }
  const createLearning = (data) => {
    learnApi.add(newLearning(data))
    setFormOpen(false)
  }

  const closeNote = useCallback(() => setOpenNoteId(null), [setOpenNoteId])
  const closeLearning = useCallback(() => setOpenLearnId(null), [setOpenLearnId])

  const isNotes = tab === 'notes'
  const onNew = isNotes ? createNote : openForm
  const pinned = notes.filter((n) => n.pinned).length
  const inProgress = learning.filter((i) => i.status === 'learning').length
  const sub = isNotes
    ? notes.length === 0
      ? 'Apunta ideas y guarda lo que no quieras olvidar'
      : `${notes.length} nota${notes.length === 1 ? '' : 's'} · ${pinned} fijada${pinned === 1 ? '' : 's'}`
    : learning.length === 0
      ? 'Registra lo que quieres aprender y sigue tu avance'
      : `${inProgress} aprendiendo · ${learning.length} conocimiento${learning.length === 1 ? '' : 's'}`

  return (
    <div className="knowledge" data-tab={tab}>
      <header className="hero habits-hero">
        <div>
          <p className="hero-date">Knowledge Hub</p>
          <h1>Tu conocimiento</h1>
          <p key={tab} className="hero-sub kh-sub">{sub}</p>
        </div>
        <button type="button" className={`btn new-habit kh-new ${isNotes ? 'btn-notes' : 'btn-learn'}`} onClick={onNew}>
          <PlusIcon width={16} height={16} />
          <span key={tab} className="kh-new-label">{isNotes ? 'Nueva nota' : 'Nuevo conocimiento'}</span>
        </button>
      </header>

      <div className="c-tabs">
        <Segmented label="Knowledge Hub" options={TAB_OPTIONS} value={tab} onChange={switchTab} />
      </div>

      {TABS.map(
        (t) =>
          visited.has(t) && (
            <div
              key={t}
              ref={(el) => (panels.current[t] = el)}
              id={`kh-panel-${t}`}
              className="c-list kh-panel"
              role="tabpanel"
              aria-labelledby={`kh-tab-${t}`}
              hidden={tab !== t}
            >
              {t === 'notes' ? (
                <NotesTab notes={notes} onNew={createNote} onOpen={setOpenNoteId} openId={openNote ? openNoteId : null} />
              ) : (
                <LearningTab items={learning} onNew={openForm} onOpen={setOpenLearnId} openId={openItem ? openLearnId : null} />
              )}
            </div>
          ),
      )}

      {isNotes && openNote && (
        <NoteEditor key={openNote.id} note={openNote} tags={tags} update={notesApi.update} remove={notesApi.remove} onClose={closeNote} />
      )}
      {!isNotes && openItem && (
        <LearningWorkspace key={openItem.id} item={openItem} update={learnApi.update} remove={learnApi.remove} onClose={closeLearning} />
      )}

      <Sheet open={formOpen} onClose={() => setFormOpen(false)} labelledBy="learning-form-title" size="wide">
        <LearningForm key={formKey} onSubmit={createLearning} onCancel={() => setFormOpen(false)} />
      </Sheet>
    </div>
  )
}
