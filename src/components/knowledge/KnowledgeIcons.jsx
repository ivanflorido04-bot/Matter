// Iconos de Knowledge Hub (trazo fino, estilo SF Symbols, como HabitIcon)
const PATHS = {
  note: <><path d="M6 3h9l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M14 3v5h5M8 13h8M8 17h5" /></>,
  pin: <><path d="M9 4h6l-1 6 3 3v1H7v-1l3-3z" /><path d="M12 14v6" /></>,
  course: <><path d="m2 9 10-5 10 5-10 5z" /><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  grid: <><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></>,
  list: <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />,
  code: <><path d="m8 7-5 5 5 5M16 7l5 5-5 5" /><path d="m13.5 4-3 16" /></>,
  language: <><path d="M4 5h9M8.5 3v2M6 5c.6 3.5 3 6.5 6 8M11 5c-.8 4-3.4 7.2-7 9" /><path d="m13 21 4-9 4 9M14.5 18h5" /></>,
  palette: <><path d="M12 3a9 9 0 1 0 0 18c1.2 0 2-.8 2-1.9 0-.5-.2-.9-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-1.9 2-1.9h2.3A3.7 3.7 0 0 0 21 11c0-4.4-4-8-9-8Z" /><circle cx="7.5" cy="11" r="1.1" /><circle cx="10.5" cy="7" r="1.1" /><circle cx="15.5" cy="7.5" r="1.1" /></>,
  music: <><path d="M9 18V5l11-2v13" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></>,
  finance: <><path d="M4 20h16" /><path d="M6 16v-4M10 16V9M14 16v-6M18 16V5" /></>,
  mind: <><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1.1 1.3 1.1 2.2h5c0-.9.5-1.7 1.1-2.2A6 6 0 0 0 12 3Z" /></>,
  science: <><path d="M9.5 3h5M10 3v6l-5.5 9.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3" /><path d="M7.5 15h9" /></>,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  // Editor de notas
  bold: <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" />,
  italic: <path d="M10 5h8M6 19h8M14 5l-4 14" />,
  underline: <path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14" />,
  ordered: <><path d="M10 6h10M10 12h10M10 18h10" /><path d="M4 4.5h1.5V9M4 14.6a1.5 1.5 0 0 1 2.9.4c0 1.2-2.9 2.2-2.9 4h3" /></>,
  link: <><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1" /><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" /></>,
  undo: <><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></>,
  redo: <><path d="m15 14 5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" /></>,
}

export default function KnowledgeIcon({ name, size = 20, ...p }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
      {PATHS[name] ?? PATHS.note}
    </svg>
  )
}

// Áreas de conocimiento de Learning: etiqueta, icono y color propio
export const LEARN_AREAS = {
  code: { label: 'Programación', icon: 'code', color: '#64d2ff' },
  language: { label: 'Idiomas', icon: 'language', color: '#ff9f0a' },
  design: { label: 'Diseño', icon: 'palette', color: '#ff375f' },
  music: { label: 'Música', icon: 'music', color: '#bf5af2' },
  finance: { label: 'Finanzas', icon: 'finance', color: '#30d158' },
  science: { label: 'Ciencia', icon: 'science', color: '#5e5ce6' },
  mind: { label: 'Desarrollo personal', icon: 'mind', color: '#ffd60a' },
}
