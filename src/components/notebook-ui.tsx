'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import type { Avatar, Mood } from '@/lib/notebook-model'

const paths = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z',
  notes: 'M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm8 0v5h5M8 12h7m-7 4h7',
  heart: 'M20.8 4.6a5.4 5.4 0 0 0-7.6 0L12 5.8l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6l1.2 1.2L12 21l7.6-7.6 1.2-1.2a5.4 5.4 0 0 0 0-7.6Z',
  folder: 'M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z',
  mood: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM8 14c2 3 6 3 8 0M8.5 9h.01m7 0h.01',
  calendar: 'M4 6h16a1 1 0 0 1 1 1v13H3V7a1 1 0 0 1 1-1Zm3-3v6m10-6v6M3 11h18m-13 5h2m4 0h2',
  archive: 'M4 8v12h16V8M3 4h18v4H3Zm7 8h4',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2',
  settings: 'M4 7h16M4 17h16M8 4v6m8 4v6',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4 2.8c-1 .4-1 1.2-1 2.2m0 3h.01',
  plus: 'M12 5v14M5 12h14',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  angle: 'm9 5 7 7-7 7',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Zm-10-6v6l4 2',
  sparkle: 'M12 2c0 7-3 10-10 10 7 0 10 3 10 10 0-7 3-10 10-10C15 12 12 9 12 2Z',
  pin: 'm15 3 6 6-4 1-3 4v3l-2 2-7-7 2-2h3l4-3 1-4ZM8 16l-5 5',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  close: 'm6 6 12 12M18 6 6 18',
  check: 'm5 12 4 4L19 6',
  undo: 'm9 6-5 5 5 5M4 11h10a5 5 0 0 1 5 5v2',
  redo: 'm15 6 5 5-5 5m5-5H10a5 5 0 0 0-5 5v2',
  eye: 'M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  lock: 'M5 10h14v11H5Zm3 0V7a4 4 0 1 1 8 0v3m-4 4v3',
  logout: 'M10 3H4v18h6m4-14 5 5-5 5M8 12h11',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  moon: 'M20 16A9 9 0 0 1 8 4a9 9 0 1 0 12 12Z',
  pencil: 'm4 16 12-12 4 4L8 20H4Zm10-10 4 4',
  menu: 'M4 6h16M4 12h16M4 18h16',
  bow: 'M10.7 11C6 4 1.7 5 3 10c.8 3 4 3 7.7 1Zm2.6 0C18 4 22.3 5 21 10c-.8 3-4 3-7.7 1ZM11 13c-2 4-3 6-6 7m8-7c2 4 3 6 6 7m-5.5-8.5a1.5 2 0 1 1-3 0 1.5 2 0 1 1 3 0Z',
} as const

export type IconName = keyof typeof paths
export function Icon({ name, className = 'size-5', filled = false }: { name: IconName; className?: string; filled?: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
}

export const panel = 'rounded-[22px] border border-line bg-panel shadow-[0_3px_12px_#62314705]'
export const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rosebutton px-4 py-2 text-sm font-semibold text-white hover:brightness-95 disabled:opacity-60'
export const soft = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-panel px-4 py-2 text-sm font-semibold text-ink hover:bg-soft disabled:opacity-55'
export const iconButton = 'inline-grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-soft hover:text-roseink disabled:opacity-40'
export const field = 'min-h-11 w-full rounded-xl border border-line bg-panel px-3 py-2 text-sm text-ink placeholder:text-muted/90'
export const link = 'inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-semibold text-roseink hover:underline'
export const badge = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold'
export const swatches = {
  rose: { panel: 'bg-[#fff0f5] border-[#f0d9e4] dark:bg-[#3b2835] dark:border-line', label: 'bg-[#f8dce7] text-[#843654]', dot: 'bg-[#e6a5bc]' },
  cream: { panel: 'bg-[#fffaee] border-[#eee3ca] dark:bg-[#342c29] dark:border-line', label: 'bg-[#f4e7c5] text-[#624b24]', dot: 'bg-[#dfc78e]' },
  lavender: { panel: 'bg-[#f7f1fb] border-[#ebdff3] dark:bg-[#35283e] dark:border-line', label: 'bg-[#eee0f5] text-[#69437d]', dot: 'bg-[#cdb3df]' },
  sage: { panel: 'bg-[#f1f7ed] border-[#dce9d7] dark:bg-[#29342e] dark:border-line', label: 'bg-[#dfecd8] text-[#3c5733]', dot: 'bg-[#b4cdae]' },
  peach: { panel: 'bg-[#fff3eb] border-[#f4dfd3] dark:bg-[#382b29] dark:border-line', label: 'bg-[#fae1d4] text-[#823f2d]', dot: 'bg-[#ebb49d]' },
}

export function Dialog({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} aria-label={title} onCancel={e => { e.preventDefault(); onClose() }} className={`fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] ${wide ? 'max-w-[720px]' : 'max-w-[510px]'} overflow-y-auto rounded-[24px] border border-line bg-panel text-ink shadow-2xl backdrop:bg-[#351523]/35`}>
    <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-panel px-5 py-2 sm:px-6">
      <h2 className="font-display text-[23px] font-semibold">{title}</h2>
      <button className={iconButton} onClick={onClose} aria-label="Close dialog"><Icon name="close" /></button>
    </div>
    <div className="p-5 sm:p-6">{children}</div>
  </dialog>
}

export function AvatarArt({ avatar, className = 'size-9' }: { avatar: Avatar; className?: string }) {
  const drawings: Record<Avatar, ReactNode> = {
    Bow: <path d="M23 25C11 10 6 16 9 24c2 5 9 4 14 1Zm4 0c12-15 17-9 14-1-2 5-9 4-14 1Zm-4 2c-3 6-5 8-9 10m13-10c3 6 5 8 9 10" />,
    Bunny: <><path fill="#fff9f7" d="M17 24C9 6 22 4 23 20h4c1-16 14-14 6 4 9 7 5 16-8 16s-17-9-8-16Z"/><path d="M20 30h.1m10 0h.1m-7 4 2 1 2-1" /></>,
    Cat: <><path fill="#fff9f7" d="M12 16l8 5h11l8-5-1 15c0 12-26 12-26 0Z"/><path d="M20 30h.1m11 0h.1m-8 4 2 1 2-1m8-13 6 1m-4-4 3 6" /></>,
    Bear: <><circle cx="15" cy="20" r="6" fill="#efc6ac"/><circle cx="35" cy="20" r="6" fill="#efc6ac"/><ellipse cx="25" cy="29" rx="14" ry="11" fill="#efc6ac"/><path d="M20 27h.1m10 0h.1m-7 7 2-1 2 1" /></>,
    Cherries: <><path d="M16 30q9-4 11-17 5 3 8 14m-9-14q8-8 14-3-5 5-14 3" /><circle cx="15" cy="33" r="7" fill="#e191a7"/><circle cx="34" cy="33" r="7" fill="#e191a7"/></>,
    Flower: <><path fill="#f4b4cb" d="M25 17c-8-13-19 1-9 6-13 3-5 17 5 10 0 14 17 10 13-1 12 4 16-12 3-12 5-11-10-16-12-3Z"/><circle cx="26" cy="25" r="5" fill="#f9deb0"/></>,
    Heart: <path fill="#f4a9c4" d="M25 38 11 25c-8-8 4-18 14-8 10-10 22 0 14 8Z"/>,
    Berry: <><path fill="#ed9db3" d="M25 18C4 12 8 29 25 41c17-12 21-29 0-23Z"/><path fill="#dbebc6" d="m18 13 6 3 4-7 2 7 6 1-11 5Z"/><path d="M18 26h.1m12 0h.1m-6 6h.1" /></>,
  }
  return <svg aria-hidden="true" viewBox="0 0 50 50" className={`shrink-0 ${className}`}><circle cx="25" cy="25" r="25" fill="#f6dce8"/><g fill="none" stroke="#9a4969" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{drawings[avatar]}</g></svg>
}

const moodPaint: Record<Mood, [string, string, string]> = {
  Happy: ['#f9e4ae', '#9b602e', 'M17 24q5 7 10 0'], Excited: ['#f9dbe7', '#9b4666', 'M17 23q5 12 10 0Z'],
  Calm: ['#e4ddf4', '#665183', 'M18 24q4 4 8 0'], Loved: ['#f7cddd', '#a34468', 'M17 24q5 7 10 0'],
  Grateful: ['#e4ecd6', '#547044', 'M18 24q4 5 8 0'], Tired: ['#ece1f1', '#725a7e', 'M20 26h4'],
  Sad: ['#e0ebf7', '#4b6685', 'M17 28q5-7 10 0'], Stressed: ['#f6dccc', '#925334', 'm17 25 3-2 3 3 4-2'],
  Anxious: ['#eee1f3', '#725284', 'M18 27q4-6 8 0'], Unmotivated: ['#e9e2dd', '#745e55', 'M18 25h8'],
}

export function MoodArt({ mood, className = 'size-10' }: { mood: Mood; className?: string }) {
  const [fill, ink, mouth] = moodPaint[mood]
  return <svg aria-hidden="true" viewBox="0 0 44 44" className={className}>
    <circle cx="22" cy="22" r="19" fill={fill}/><circle cx="12" cy="24" r="2.5" fill="#d97593" opacity=".42"/><circle cx="32" cy="24" r="2.5" fill="#d97593" opacity=".42"/>
    <g stroke={ink} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" fill="none">
      {mood === 'Loved' ? <path fill={ink} d="M15 21c-7-4-3-8 0-5 3-3 7 1 0 5Zm14 0c-7-4-3-8 0-5 3-3 7 1 0 5Z"/> :
      ['Calm','Tired','Excited','Grateful'].includes(mood) ? <path d={mood === 'Tired' ? 'M12 18q3 4 6 0m8 0q3 4 6 0' : 'M12 19q3-5 6 0m8 0q3-5 6 0'}/> : <path d="M15 18v1m14-1v1"/>}
      <path d={mouth}/>
    </g>
  </svg>
}

export function HeroArt() {
  return <svg aria-hidden="true" viewBox="0 0 435 270" className="h-full w-full">
    <defs>
      <linearGradient id="hero-cover" x2="1" y2="1"><stop stopColor="#ffe5ee"/><stop offset="1" stopColor="#eaa9c0"/></linearGradient>
      <linearGradient id="hero-ribbon" x2="1" y2="1"><stop stopColor="#f9cedd"/><stop offset=".5" stopColor="#e69eb8"/><stop offset="1" stopColor="#c67798"/></linearGradient>
      <pattern id="hero-dots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1" fill="#d98ca7" opacity=".17"/></pattern>
      <filter id="hero-shadow" x="-40%" y="-30%" width="180%" height="170%"><feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#9c4768" floodOpacity=".16"/></filter>
    </defs>
    <ellipse cx="241" cy="140" rx="153" ry="105" fill="#f9dce8" opacity=".83"/>
    <ellipse cx="241" cy="140" rx="153" ry="105" fill="url(#hero-dots)"/>
    <ellipse cx="241" cy="140" rx="165" ry="116" fill="none" stroke="#fff5f8" strokeWidth="2" strokeDasharray="2 5"/>
    <g transform="rotate(-12 233 144)" filter="url(#hero-shadow)">
      <rect x="163" y="54" width="142" height="170" rx="13" fill="#c8809c"/>
      <rect x="169" y="59" width="132" height="159" rx="10" fill="#fff9ed"/>
      <path d="M173 206h122m-122 5h121" stroke="#e8c5ce"/>
      <rect x="161" y="48" width="139" height="154" rx="12" fill="url(#hero-cover)" stroke="#d494ad"/>
      <path d="M177 49v152" stroke="#d58dac" strokeWidth="2"/>
      <rect x="185" y="62" width="101" height="125" rx="9" fill="none" stroke="#fff2f6" strokeWidth="1.5" strokeDasharray="2 3"/>
      <rect x="193" y="86" width="83" height="61" rx="8" fill="#fff4f6" stroke="#e6b3c7"/>
      <path d="M234 121c-24-15-6-25 0-14 7-11 24-1 0 14Z" fill="#d887a6"/>
      <path d="M215 130h38m-31 5h24" stroke="#e4a7bb" strokeLinecap="round"/>
      <path d="M262 200v37l8-7 8 7v-36" fill="#cf7799"/>
      {[74, 99, 124, 149, 174].map(y => <path key={y} d={`M167 ${y}c-24-7-24 12 0 7`} fill="none" stroke="#a65a7a" strokeWidth="3.5" strokeLinecap="round"/>)}
    </g>
    <g transform="rotate(23 314 79)" stroke="#ba6e8c" strokeWidth="1.2">
      <path d="M313 85q-8 25-32 44l18-2 1 12q18-23 21-52m-3-4q15 28 33 34l-15 4 2 11q-24-15-24-43" fill="url(#hero-ribbon)"/>
      <path d="M312 86c-18 6-45 2-45-12 0-22 27-12 45 5Zm9-6c12-17 38-29 43-12 5 16-23 24-43 17Z" fill="url(#hero-ribbon)"/>
      <path d="M308 81q-15-9-31-5m47 7q15-10 30-10" fill="none"/>
      <rect x="308" y="75" width="16" height="17" rx="6" fill="#e5a0b9"/>
    </g>
    <g fill="none" stroke="#b75c81" strokeWidth="1.4" strokeLinecap="round">
      <path d="M105 73q0 12-12 12 12 0 12 12 0-12 12-12-12 0-12-12Zm262 87q0 10-10 10 10 0 10 10 0-10 10-10-10 0-10-10Zm-25 38q0 6-6 6 6 0 6 6 0-6 6-6-6 0-6-6Z"/>
      <path d="M113 174c-16-10-4-18 0-10 4-8 16 0 0 10ZM389 121c-10-6-3-11 0-6 3-5 10 0 0 6Z" fill="#e8a1ba" stroke="none"/>
    </g>
  </svg>
}
