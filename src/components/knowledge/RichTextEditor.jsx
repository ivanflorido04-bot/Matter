import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import KnowledgeIcon from './KnowledgeIcons'
import { CheckIcon, CloseIcon } from '../Icons'

// Editor Rich Text minimalista (contentEditable, sin dependencias).
// No controlado: el HTML inicial se carga una vez y cada cambio se avisa con onChange(html).

const ALLOWED = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'H2', 'H3', 'UL', 'OL', 'LI', 'A', 'DIV'])
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'svg', 'SVG', 'TEMPLATE'])
const SAFE_URL = /^(https?:|mailto:)/i

// Deja solo el formato que el editor sabe crear (y enlaces seguros)
export function sanitizeHtml(html) {
  if (!html) return ''
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  const clean = (node) => {
    for (const c of [...node.childNodes]) {
      if (c.nodeType === Node.TEXT_NODE) continue
      if (c.nodeType !== Node.ELEMENT_NODE || DROP.has(c.tagName)) {
        c.remove()
        continue
      }
      clean(c)
      if (!ALLOWED.has(c.tagName)) {
        c.replaceWith(...c.childNodes)
        continue
      }
      for (const a of [...c.attributes]) if (!(c.tagName === 'A' && a.name === 'href')) c.removeAttribute(a.name)
      if (c.tagName === 'A' && !SAFE_URL.test(c.getAttribute('href') ?? '')) c.removeAttribute('href')
    }
  }
  clean(doc.body)
  return doc.body.innerHTML
}

function normalizeUrl(raw) {
  const v = raw.trim()
  if (!v || /\s/.test(v)) return null
  if (SAFE_URL.test(v)) return v
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return null // otros esquemas (javascript:, data:…)
  if (/^[^@/]+@[^@/]+\.[^@/]+$/.test(v)) return `mailto:${v}`
  return `https://${v}`
}

const esc = (s) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch])
const isEmptyHtml = (el) => !el.textContent.trim() && !el.querySelector('li')
const closestLink = (node, root) => {
  for (let n = node; n && n !== root; n = n.parentNode) if (n.nodeName === 'A') return n
  return null
}

const exec = (cmd, value = null) => {
  try {
    return document.execCommand(cmd, false, value)
  } catch {
    return false
  }
}
const state = (cmd) => {
  try {
    return document.queryCommandState(cmd)
  } catch {
    return false
  }
}
const blockOf = () => {
  try {
    return String(document.queryCommandValue('formatBlock') || '').toLowerCase().replace(/[<>]/g, '')
  } catch {
    return ''
  }
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const MOD = isMac ? '⌘' : 'Ctrl+'

function ToolBtn({ icon, text, title, on, onPress }) {
  return (
    <button
      type="button"
      className={`rte-btn ${on ? 'is-on' : ''}`}
      aria-label={title}
      aria-pressed={on === undefined ? undefined : !!on}
      title={title}
      onMouseDown={(e) => e.preventDefault()} // conserva la selección del texto
      onClick={onPress}
    >
      {icon ? <KnowledgeIcon name={icon} size={17} strokeWidth={2} /> : <span className="rte-btn-text">{text}</span>}
    </button>
  )
}

export default function RichTextEditor({ initialHtml, onChange, placeholder, label }) {
  const ref = useRef(null)
  const savedRange = useRef(null)
  const [active, setActive] = useState({})
  const [empty, setEmpty] = useState(true)
  const [linkOpen, setLinkOpen] = useState(false)
  const [url, setUrl] = useState('')
  const urlRef = useRef(null)

  useLayoutEffect(() => {
    const el = ref.current
    el.innerHTML = sanitizeHtml(initialHtml)
    setEmpty(isEmptyHtml(el))
    // Solo al montar: el editor no se controla desde fuera
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Botones activos según la posición del cursor
  useEffect(() => {
    const el = ref.current
    const refresh = () => {
      const sel = document.getSelection()
      if (!sel?.rangeCount || !el.contains(sel.anchorNode)) return
      const block = blockOf()
      setActive({
        bold: state('bold'),
        italic: state('italic'),
        underline: state('underline'),
        ul: state('insertUnorderedList'),
        ol: state('insertOrderedList'),
        h2: block === 'h2',
        h3: block === 'h3',
        link: !!closestLink(sel.anchorNode, el),
      })
    }
    document.addEventListener('selectionchange', refresh)
    return () => document.removeEventListener('selectionchange', refresh)
  }, [])

  useEffect(() => {
    if (linkOpen) urlRef.current?.focus()
  }, [linkOpen])

  const emit = () => {
    const el = ref.current
    setEmpty(isEmptyHtml(el))
    onChange(el.innerHTML)
  }

  const run = (cmd, value) => {
    ref.current.focus()
    exec('styleWithCSS', false)
    exec(cmd, value)
    emit()
    document.dispatchEvent(new Event('selectionchange'))
  }

  const toggleBlock = (tag) => run('formatBlock', blockOf() === tag ? '<p>' : `<${tag}>`)

  // Guarda la selección para recuperarla tras escribir la URL
  const openLink = () => {
    const el = ref.current
    const sel = document.getSelection()
    const inside = sel?.rangeCount && el.contains(sel.anchorNode)
    const a = inside ? closestLink(sel.anchorNode, el) : null
    if (a) {
      // Ya es un enlace: quitarlo
      const r = document.createRange()
      r.selectNodeContents(a)
      sel.removeAllRanges()
      sel.addRange(r)
      run('unlink')
      return
    }
    if (inside) savedRange.current = sel.getRangeAt(0).cloneRange()
    else {
      const r = document.createRange()
      r.selectNodeContents(el)
      r.collapse(false)
      savedRange.current = r
    }
    setUrl('')
    setLinkOpen(true)
  }

  const closeLink = () => {
    setLinkOpen(false)
    const el = ref.current
    el.focus()
    if (savedRange.current) {
      const sel = document.getSelection()
      sel.removeAllRanges()
      sel.addRange(savedRange.current)
    }
  }

  const applyLink = (e) => {
    e.preventDefault()
    const href = normalizeUrl(url)
    if (!href) return
    closeLink()
    const range = savedRange.current
    if (range && !range.collapsed) run('createLink', href)
    else run('insertHTML', `<a href="${esc(href)}">${esc(url.trim())}</a>&nbsp;`)
  }

  const onKeyDown = (e) => {
    const mod = e.metaKey || e.ctrlKey
    if (!mod) return
    const k = e.key.toLowerCase()
    if (k === 'k') {
      e.preventDefault()
      openLink()
    } else if (k === 'b' || k === 'i' || k === 'u') {
      e.preventDefault()
      run({ b: 'bold', i: 'italic', u: 'underline' }[k])
    }
  }

  // Pegar siempre como texto: el bloc conserva su estilo limpio
  const onPaste = (e) => {
    e.preventDefault()
    const text = e.clipboardData.getData('text/plain')
    if (text) run('insertText', text)
  }

  // Los enlaces se abren con ⌘/Ctrl + clic (un clic normal coloca el cursor)
  const onClick = (e) => {
    const a = closestLink(e.target, ref.current)
    if (a && (e.metaKey || e.ctrlKey) && a.getAttribute('href')) {
      e.preventDefault()
      window.open(a.getAttribute('href'), '_blank', 'noopener,noreferrer')
    }
  }

  return (
    <div className="rte">
      <div className="rte-toolbar" role="toolbar" aria-label="Formato">
        {linkOpen ? (
          <form className="rte-link" onSubmit={applyLink}>
            <KnowledgeIcon name="link" size={16} />
            <input
              ref={urlRef}
              type="text"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="Pega o escribe un enlace"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault()
                  closeLink()
                }
              }}
              aria-label="Dirección del enlace"
            />
            <button type="submit" className="rte-btn is-confirm" disabled={!normalizeUrl(url)} aria-label="Añadir enlace">
              <CheckIcon width={15} height={15} />
            </button>
            <button type="button" className="rte-btn" onClick={closeLink} aria-label="Cancelar">
              <CloseIcon width={13} height={13} />
            </button>
          </form>
        ) : (
          <>
            <div className="rte-group">
              <ToolBtn icon="bold" title={`Negrita (${MOD}B)`} on={active.bold} onPress={() => run('bold')} />
              <ToolBtn icon="italic" title={`Cursiva (${MOD}I)`} on={active.italic} onPress={() => run('italic')} />
              <ToolBtn icon="underline" title={`Subrayado (${MOD}U)`} on={active.underline} onPress={() => run('underline')} />
            </div>
            <span className="rte-sep" aria-hidden="true" />
            <div className="rte-group">
              <ToolBtn text="H1" title="Título" on={active.h2} onPress={() => toggleBlock('h2')} />
              <ToolBtn text="H2" title="Subtítulo" on={active.h3} onPress={() => toggleBlock('h3')} />
            </div>
            <span className="rte-sep" aria-hidden="true" />
            <div className="rte-group">
              <ToolBtn icon="list" title="Lista" on={active.ul} onPress={() => run('insertUnorderedList')} />
              <ToolBtn icon="ordered" title="Lista numerada" on={active.ol} onPress={() => run('insertOrderedList')} />
              <ToolBtn icon="link" title={active.link ? 'Quitar enlace' : `Enlace (${MOD}K)`} on={active.link} onPress={openLink} />
            </div>
            <div className="rte-group rte-history">
              <ToolBtn icon="undo" title={`Deshacer (${MOD}Z)`} onPress={() => run('undo')} />
              <ToolBtn icon="redo" title={`Rehacer (${MOD}${isMac ? '⇧Z' : 'Y'})`} onPress={() => run('redo')} />
            </div>
          </>
        )}
      </div>

      <div
        ref={ref}
        className={`rte-content ${empty ? 'is-empty' : ''}`}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        data-placeholder={placeholder}
        spellCheck
        onFocus={() => exec('defaultParagraphSeparator', 'p')}
        onInput={emit}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        onClick={onClick}
      />
    </div>
  )
}
