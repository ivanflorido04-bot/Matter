// Iconos SVG ligeros (sin dependencias), con trazo al estilo SF Symbols.
const base = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
}

export const PencilIcon = (p) => (
  <svg {...base} {...p}>
    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
  </svg>
)

export const TrashIcon = (p) => (
  <svg {...base} {...p}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
  </svg>
)

export const SearchIcon = (p) => (
  <svg {...base} {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
)

export const PlusIcon = (p) => (
  <svg {...base} strokeWidth={2.5} {...p}>
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export const CalendarIcon = (p) => (
  <svg {...base} width={13} height={13} {...p}>
    <rect x="3" y="5" width="18" height="16" rx="3" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </svg>
)

export const CheckIcon = (p) => (
  <svg {...base} strokeWidth={3} {...p}>
    <path d="M5 12.25l4.5 4.5L19 7.25" />
  </svg>
)

export const SparkleIcon = (p) => (
  <svg {...base} width={34} height={34} strokeWidth={1.6} {...p}>
    <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />
  </svg>
)

export const ChevronIcon = (p) => (
  <svg {...base} width={14} height={14} strokeWidth={2.5} {...p}>
    <path d="m6 9 6 6 6-6" />
  </svg>
)

export const FlameIcon = (p) => (
  <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden="true" {...p}>
    <defs>
      <linearGradient id="flame-grad" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor="var(--flame-a, #ff6a00)" />
        <stop offset="1" stopColor="var(--flame-b, #ffb340)" />
      </linearGradient>
    </defs>
    <path
      fill="url(#flame-grad)"
      d="M12.6 2.2c.4 2.6-.5 4.4-1.9 5.9-1.5 1.6-3.7 3.3-3.7 6.6A5 5 0 0 0 12 19.8a5 5 0 0 0 5-5.1c0-1.9-.8-3.4-1.6-4.4-.2 1.3-.9 2.2-1.9 2.6.7-3.4-.2-7.6-.9-10.7Z"
    />
    <path fill="rgb(255 255 255 / 0.55)" d="M12.2 13.6c.2 1.2-.3 2-.9 2.6-.4.4-.6.9-.6 1.4a1.6 1.6 0 0 0 3.2.1c0-1.4-.8-2.6-1.7-4.1Z" />
  </svg>
)

export const CloseIcon = (p) => (
  <svg {...base} width={14} height={14} strokeWidth={2.5} {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
)

export const ArrowIcon = (p) => (
  <svg {...base} width={14} height={14} strokeWidth={2.5} {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

export const ChartIcon = (p) => (
  <svg {...base} width={26} height={26} strokeWidth={1.7} {...p}>
    <path d="M3 17c3-1 4-7 7-7s3 4 6 4 3-6 5-8" />
    <path d="M3 21h18" opacity="0.4" />
  </svg>
)

export const LoopIcon = (p) => (
  <svg {...base} width={26} height={26} strokeWidth={1.7} {...p}>
    <path d="M17 2l3 3-3 3" />
    <path d="M4 11V9a4 4 0 0 1 4-4h12" />
    <path d="M7 22l-3-3 3-3" />
    <path d="M20 13v2a4 4 0 0 1-4 4H4" />
  </svg>
)

export const TimerIcon = (p) => (
  <svg {...base} width={20} height={20} strokeWidth={1.9} {...p}>
    <circle cx="12" cy="13.5" r="7.5" />
    <path d="M12 9.5v4l2.5 2M10 2.5h4" />
  </svg>
)

export const PlayIcon = (p) => (
  <svg width={16} height={16} viewBox="0 0 24 24" aria-hidden="true" {...p}>
    <path fill="currentColor" d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6Z" />
  </svg>
)

export const PauseIcon = (p) => (
  <svg width={16} height={16} viewBox="0 0 24 24" aria-hidden="true" {...p}>
    <rect x="6" y="5" width="4.2" height="14" rx="1.2" fill="currentColor" />
    <rect x="13.8" y="5" width="4.2" height="14" rx="1.2" fill="currentColor" />
  </svg>
)

export const StopIcon = (p) => (
  <svg width={14} height={14} viewBox="0 0 24 24" aria-hidden="true" {...p}>
    <rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" />
  </svg>
)

export const MinusIcon = (p) => (
  <svg {...base} strokeWidth={2.5} {...p}>
    <path d="M5 12h14" />
  </svg>
)

export const GearIcon = (p) => (
  <svg {...base} width={19} height={19} strokeWidth={1.9} {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
  </svg>
)

export const MicIcon = (p) => (
  <svg {...base} {...p}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
  </svg>
)

export const ChecklistIcon = (p) => (
  <svg {...base} {...p}>
    <path d="m3.5 6.5 1.6 1.6L8 5M3.5 13.5l1.6 1.6L8 12" />
    <path d="M11 7h9.5M11 14h9.5M11 20h9.5M5 20h.01" />
  </svg>
)
