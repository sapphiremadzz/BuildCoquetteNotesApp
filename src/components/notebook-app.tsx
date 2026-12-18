'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { categoriesDefault, dayKey, emptyDraft, noteDraft, type Avatar, type Category, type Draft, type Mood, type MoodDay, type Note, type Notebook, type Profile } from '@/lib/notebook-model'
import { appName, tagline } from '@/lib/blushnote'
import Editor, { download, fullStamp, noteText } from './notebook-editor'
import { badge, Dialog, field, HeroArt, Icon, iconButton, link, MoodArt, panel, primary, ProfileAvatar, soft, swatches, type IconName } from './notebook-ui'
import { AuthDialog, CategoriesView, MoodView, ProfileView } from './notebook-views'

const nav = [
  ['Dashboard', 'home'], ['All Notes', 'notes'], ['Favorites', 'heart'], ['Categories', 'folder'], ['Mood Tracker', 'mood'],
  ['Calendar', 'calendar'], ['Archive', 'archive'], ['Trash', 'trash'], ['Profile', 'user'], ['Settings', 'settings'],
] as const
type View = typeof nav[number][0] | 'Help'
type NoteState = Partial<Pick<Note, 'favorite' | 'pinned' | 'archived' | 'trashed'>>
type Toast = { text: string; undo?: () => void }
const shortStamp = (value: string) => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
const tagList = (tags: string) => tags.split(',').map(t => t.trim()).filter(Boolean)
const noteOrder = (a: Note, b: Note) => b.updatedAt.localeCompare(a.updatedAt)
const replaceItem = <T extends { id: string }>(items: T[], next: T) => items.some(x => x.id === next.id) ? items.map(x => x.id === next.id ? next : x) : [next, ...items]

function sampleNotebook(now: Date): Notebook {
  const rows = [
    ['Little things to be grateful for', 'Slow mornings, freshly brewed coffee, and sunlight finding its way through the curtains. A little reminder to notice the good.', 'Journal', 'rose', true, true, 0],
    ['A gentler Sunday reset', 'Fresh sheets, a tidy desk, and a cup of tea before planning the week ahead.', 'Personal', 'cream', true, false, 0],
    ['Ideas for a cozy desk', 'A little vase of flowers, a warm lamp, and a home for every pen.', 'Ideas', 'lavender', false, false, 1],
    ['Weekly study plan', 'Review the lecture notes and leave space for breaks.', 'School', 'sage', false, false, 2],
    ['A weekend reading list', 'A few novels to borrow from the library.', 'Personal', 'peach', true, false, 12],
    ['Project check-in', 'Write a short summary and collect questions for Monday.', 'Work', 'lavender', false, false, 14],
    ['Things to bring', 'A sweater, a notebook, and a reusable water bottle.', 'To-Do', 'cream', false, false, 20],
    ['A tiny spring ritual', 'Open the windows, water the plants, and write a line about the day.', 'Journal', 'rose', false, false, 28],
  ] as const
  const notes: Note[] = rows.map(([title, body, category, color, favorite, pinned, days], i) => {
    const date = new Date(now.getTime())
    date.setDate(date.getDate() - days)
    if (i === 1) date.setHours(0, 0, 0, 0)
    const stamp = date.toISOString()
    return { ...emptyDraft, id: `sample-${i}`, title, body, category, color, favorite, pinned, tags: i === 0 ? 'gratitude, slow living' : '', archived: false, trashed: false, createdAt: stamp, updatedAt: stamp, history: [] }
  })
  return { profile: null, notes, categories: categoriesDefault.map(name => ({ name, id: name })), days: [] }
}

async function request<T>(data?: Record<string, unknown>): Promise<T> {
  const response = await fetch('/api/notebook', data ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Notebook-Request': '1' }, body: JSON.stringify(data), cache: 'no-store' } : { cache: 'no-store' })
  const value = await response.json()
  if (!response.ok) throw new Error(value.error ?? 'Something went wrong. Please try again.')
  return value as T
}

function Heading({ title, subtitle, action }: { title: string; subtitle: string; action?: React.ReactNode }) {
  return <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 className="font-display text-[36px] leading-tight font-semibold tracking-[-.035em] sm:text-[45px]">{title}</h1><p className="mt-2 text-sm text-muted sm:text-base">{subtitle}</p></div>{action}</div>
}

export default function NotebookApp() {
  const [now, setNow] = useState<Date | null>(null)
  const [book, setBook] = useState<Notebook>(() => sampleNotebook(new Date('2026-01-01T12:00:00Z')))
  const [view, setView] = useState<View>('Dashboard')
  const [auth, setAuth] = useState<'login' | 'signup'>()
  const [editor, setEditor] = useState<{ note?: Note }>()
  const [toast, setToast] = useState<Toast>()
  const [confirmDelete, setConfirmDelete] = useState<Note>()
  const [menu, setMenu] = useState(false)
  const [moodPreset, setMoodPreset] = useState<Mood>()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [tag, setTag] = useState('')
  const [range, setRange] = useState('')
  const [sort, setSort] = useState('modified')
  const [searchHistory, setSearchHistory] = useState<string[]>([])
  const [calDate, setCalDate] = useState('')
  const [calMonth, setCalMonth] = useState('')
  const [calMode, setCalMode] = useState<'createdAt' | 'updatedAt'>('createdAt')
  const [guestTheme, setGuestTheme] = useState<'light' | 'dark'>('light')
  const [guestAvatar, setGuestAvatar] = useState<Avatar>('Bow')
  const [recentTemplates, setRecentTemplates] = useState<string[]>([])
  const [print, setPrint] = useState<Draft>()
  const [busy, setBusy] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const profile = book.profile
  const theme = profile?.theme ?? guestTheme
  const today = now ? dayKey(now) : ''
  const active = book.notes.filter(n => !n.archived && !n.trashed)
  const recentCutoff = now ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime() : 0
  const todaysMood = book.days.find(x => x.day === today)
  const notify = (text: string, undo?: () => void) => setToast({ text, undo })
  const report = (e: unknown) => notify(e instanceof Error ? e.message : 'Something went wrong. Please try again.')

  useEffect(() => {
    document.title = `${auth ? (auth === 'login' ? 'Sign in' : 'Create an account') : view} | ${appName}`
  }, [auth, view])

  useEffect(() => {
    const current = new Date()
    setNow(current); setCalDate(dayKey(current)); setCalMonth(dayKey(current).slice(0, 7))
    setBook(sampleNotebook(current))
    let live = true
    request<Notebook>().then(value => { if (live && value.profile) setBook(value) }).catch(() => { if (live) setToast({ text: 'Account storage could not be reached. You can still explore the sample notebook.' }) })
    const timer = setInterval(() => setNow(new Date()), 20_000)
    return () => { live = false; clearInterval(timer) }
  }, [])

  useEffect(() => {
    if (!toast || toast.undo) return
    const timer = setTimeout(() => setToast(undefined), 6000)
    return () => clearTimeout(timer)
  }, [toast])

  function go(next: View, options?: { category?: string; range?: string; mood?: Mood; keepQuery?: boolean }) {
    setView(next); setMenu(false); setMoodPreset(options?.mood); setTag(''); setCategory(options?.category ?? ''); setRange(options?.range ?? '')
    if (!options?.keepQuery) setQuery('')
    window.scrollTo(0, 0)
  }
  function findNotes() {
    go('All Notes', { keepQuery: true })
    requestAnimationFrame(() => searchRef.current?.focus())
  }
  const start = () => setEditor({})
  const closeEditor = () => setEditor(undefined)

  const saveNote = useCallback(async (draft: Draft, old?: Note): Promise<Note> => {
    const timestamp = new Date().toISOString()
    const data = { ...draft, title: draft.title.trim() }
    const saved = profile
      ? await request<Note>({ action: 'note', ...data, id: old?.id, expected: old?.updatedAt })
      : { ...data, id: old?.id ?? crypto.randomUUID(), createdAt: old?.createdAt ?? timestamp, updatedAt: timestamp, archived: old?.archived ?? false, trashed: false, history: old ? [{ at: old.updatedAt, draft: noteDraft(old) }, ...old.history].slice(0, 10) : [] }
    setBook(b => ({ ...b, notes: replaceItem(b.notes, saved) }))
    if (!old) setToast({ text: profile ? 'Note created.' : 'Note added to the sample notebook.' })
    return saved
  }, [profile])

  async function stateNote(note: Note, state: NoteState, message: string) {
    try {
      setBusy(true)
      const next = profile ? await request<Note>({ action: 'note-state', id: note.id, expected: note.updatedAt, ...state }) : { ...note, ...state, updatedAt: new Date().toISOString() }
      setBook(b => ({ ...b, notes: replaceItem(b.notes, next) }))
      notify(message, state.trashed === true ? () => { void stateNote(next, { trashed: false }, 'Note restored.') } : undefined)
    } catch (e) { report(e) } finally { setBusy(false) }
  }
  async function deleteNote(note: Note) {
    setBusy(true)
    try {
      if (profile) await request({ action: 'remove-note', id: note.id })
      setBook(b => ({ ...b, notes: b.notes.filter(n => n.id !== note.id) }))
      setConfirmDelete(undefined); notify('Note permanently deleted.')
    } catch (e) { setConfirmDelete(undefined); report(e) } finally { setBusy(false) }
  }
  async function saveCategory(name: string, id?: string) {
    name = name.trim()
    if (book.categories.some(c => c.id !== id && c.name.toLowerCase() === name.toLowerCase())) throw new Error('You already have a category with that name.')
    const saved = profile ? await request<Category>({ action: 'category', name, id }) : { name, id: id ?? crypto.randomUUID() }
    setBook(b => ({ ...b, categories: replaceItem(b.categories, saved) }))
    notify(id ? 'Category renamed.' : 'Category added.')
  }
  async function removeCategory(id: string) {
    if (profile) await request({ action: 'remove-category', id })
    setBook(b => ({ ...b, categories: b.categories.filter(c => c.id !== id), notes: b.notes.map(n => n.category === id ? { ...n, category: null } : n) }))
    notify('Category deleted. Your notes were kept.')
  }
  async function saveMood(day: string, mood: Mood, reflection: string, at?: string) {
    const old = book.days.find(d => d.day === day)
    const timestamp = new Date().toISOString()
    const text = reflection.trim()
    const reflections = at ? (old?.reflections ?? []).flatMap(r => r.at !== at ? [r] : text ? [{ ...r, text }] : []) : [...(old?.reflections ?? []), ...(text ? [{ at: timestamp, text }] : [])]
    const next = profile ? await request<MoodDay>({ action: 'mood', day, mood, reflection, reflectionAt: at }) : { id: old?.id ?? day, day, mood, reflections, createdAt: old?.createdAt ?? timestamp, updatedAt: timestamp }
    setBook(b => ({ ...b, days: replaceItem(b.days, next) }))
  }
  async function saveAvatar(avatar: Avatar, avatarPhoto: string | null) {
    if (!profile) { setGuestAvatar(avatar); return }
    const next = await request<Profile>({ action: 'profile', avatar, avatarPhoto })
    setBook(b => ({ ...b, profile: next }))
  }
  async function saveTheme(value: 'light' | 'dark') {
    if (!profile) { setGuestTheme(value); return }
    try {
      const next = await request<Profile>({ action: 'profile', theme: value })
      setBook(b => ({ ...b, profile: next })); notify('Appearance saved.')
    } catch (e) { report(e) }
  }
  async function logout() {
    try {
      await request({ action: 'logout' })
      setBook(sampleNotebook(new Date())); setGuestAvatar('Bow'); setGuestTheme('light')
      setSearchHistory([]); setRecentTemplates([]); go('Dashboard'); notify('You signed out.')
    } catch (e) { report(e) }
  }
  const add = <button className={primary} onClick={start}><Icon name="plus" /> New note</button>
  const tagOptions = [...new Set(active.flatMap(n => tagList(n.tags)))].sort()
  const list = book.notes.filter(n => {
    if (view === 'Trash' ? !n.trashed : view === 'Archive' ? n.trashed || !n.archived : n.trashed || n.archived) return false
    if (view === 'Favorites' && !n.favorite) return false
    if (view === 'Calendar' && dayKey(n[calMode]) !== calDate) return false
    if (range === 'recent' && Date.parse(n.updatedAt) < recentCutoff) return false
    if (range === 'today' && dayKey(n.createdAt) !== today) return false
    if (category && n.category !== category) return false
    if (tag && !tagList(n.tags).includes(tag)) return false
    const haystack = [n.title, n.body, n.tags, book.categories.find(c => c.id === n.category)?.name, ...n.tasks.map(t => t.text)].join(' ').toLowerCase()
    return haystack.includes(query.trim().toLowerCase())
  }).sort((a, b) => Number(b.pinned) - Number(a.pinned) || (sort === 'oldest' ? a.createdAt.localeCompare(b.createdAt) : sort === 'newest' ? b.createdAt.localeCompare(a.createdAt) : sort === 'az' ? a.title.localeCompare(b.title) : noteOrder(a, b)))

  const noteCards = (notes: Note[]) => notes.map(n => {
    const swatch = swatches[n.color]
    const cat = book.categories.find(c => c.id === n.category)?.name
    return <article key={n.id} className={`relative flex min-h-[186px] min-w-0 flex-col rounded-[18px] border p-4 ${swatch.panel}`}>
      <div className="flex min-h-9 items-center justify-between gap-1 pr-9">
        <span className={`${badge} ${swatch.label}`}><span className={`size-1.5 rounded-full ${swatch.dot}`} />{cat ?? 'Uncategorized'}</span>{n.pinned && <span title="Pinned note"><Icon name="pin" className="size-4 text-roseink" /></span>}
      </div>
      {n.trashed ? <h3 className="mt-2 break-words font-display text-[20px] leading-tight font-semibold">{n.title}</h3>
        : <button className="mt-0.5 min-h-11 w-full rounded-md text-left font-display text-[20px] leading-tight font-semibold break-words hover:text-roseink" onClick={() => setEditor({ note: n })}>{n.title}</button>}
      <p className="mt-1 mb-3 line-clamp-2 flex-1 text-sm leading-relaxed break-words text-muted">{n.body || (n.tasks.length ? `${n.tasks.filter(t => t.done).length} of ${n.tasks.length} tasks complete` : 'No text yet.')}</p>
      {n.trashed ? <div className="mt-auto flex flex-wrap gap-2"><button className={soft} disabled={busy} onClick={() => void stateNote(n, { trashed: false }, 'Note restored.')}>Restore</button><button className={link} disabled={busy} onClick={() => setConfirmDelete(n)}>Delete forever</button></div> :
        <div className="mt-auto flex items-center justify-between gap-1 border-t border-line pt-1">
          <time dateTime={n.updatedAt} title={`Modified: ${fullStamp(n.updatedAt)} · Created: ${fullStamp(n.createdAt)}`} className="flex items-center gap-1.5 text-sm text-muted"><Icon name="clock" className="size-4" />{shortStamp(n.updatedAt)}</time>
          <button className={`${iconButton} ${n.favorite ? 'text-roseink' : ''}`} aria-label={n.favorite ? `Remove ${n.title} from favorites` : `Favorite ${n.title}`} aria-pressed={n.favorite} disabled={busy} onClick={() => void stateNote(n, { favorite: !n.favorite }, n.favorite ? 'Removed from favorites.' : 'Added to favorites.')}><Icon name="heart" className="size-[17px]" filled={n.favorite} /></button>
        </div>}
      {!n.trashed && <details className="absolute top-2 right-2">
        <summary aria-label={`Actions for ${n.title}`} className={`${iconButton} list-none [&::-webkit-details-marker]:hidden`}><Icon name="more" /></summary>
        <div className="absolute top-full right-0 z-20 min-w-44 rounded-xl border border-line bg-panel p-1 shadow-lg">
          {[
            [n.pinned ? 'Unpin note' : 'Pin note', () => stateNote(n, { pinned: !n.pinned }, n.pinned ? 'Note unpinned.' : 'Note pinned.')],
            [n.archived ? 'Unarchive note' : 'Archive note', () => stateNote(n, { archived: !n.archived }, n.archived ? 'Note unarchived.' : 'Note archived.')],
            ['Move to Trash', () => stateNote(n, { trashed: true }, 'Note moved to Trash.')],
          ].map(([label, fn]) => <button key={label as string} disabled={busy} className="block min-h-11 w-full rounded-lg px-3 text-left text-sm hover:bg-soft" onClick={e => { e.currentTarget.closest('details')?.removeAttribute('open'); void (fn as () => Promise<void>)() }}>{label as string}</button>)}
        </div>
      </details>}
    </article>
  })
  const empty = (title: string, copy: string, action?: React.ReactNode) => <div className={`${panel} p-7 text-center sm:p-9`}><div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-soft text-roseink"><Icon name="notes" /></div><h3 className="font-display text-[22px] font-semibold">{title}</h3><p className="mx-auto my-3 max-w-md text-sm leading-relaxed text-muted">{copy}</p>{action}</div>
  const filtersOn = !!(query || category || tag || range)
  const notesView = ['All Notes', 'Favorites', 'Archive', 'Trash'].includes(view)
  const metrics: [string, number, IconName, keyof typeof swatches, () => void][] = [
    ['Total notes', active.length, 'notes', 'rose', () => go('All Notes')],
    ['Recently modified', active.filter(n => Date.parse(n.updatedAt) >= recentCutoff).length, 'clock', 'lavender', () => go('All Notes', { range: 'recent' })],
    ['Favorite notes', active.filter(n => n.favorite).length, 'heart', 'peach', () => go('Favorites')],
    ["Today's notes", active.filter(n => today ? dayKey(n.createdAt) === today : n.id === 'sample-0' || n.id === 'sample-1').length, 'calendar', 'sage', () => go('All Notes', { range: 'today' })],
  ]
  const navButton = (label: View, icon: IconName) => <button key={label} onClick={() => go(label)} aria-current={view === label ? 'page' : undefined} className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium ${view === label ? 'bg-soft font-bold text-roseink' : 'text-muted hover:bg-soft hover:text-ink'}`}><Icon name={icon} className="size-[19px]" />{label}</button>
  const hero = <section className="relative isolate overflow-hidden rounded-[25px] border border-[#f0cedd] bg-[linear-gradient(105deg,#fce7ef_0%,#fceaf2_55%,#f6d6e4_100%)] text-[#442733]">
    <div className="pointer-events-none absolute inset-0 hidden bg-[radial-gradient(circle_at_85%_32%,#fff1f7_0,transparent_48%)] sm:block" />
    <div className="pointer-events-none absolute right-[-27px] bottom-[-7px] hidden h-[109%] w-[45%] sm:block lg:right-[0px]"><HeroArt /></div>
    <div className="relative px-5 py-7 sm:w-[68%] sm:px-8 sm:py-8 lg:px-9">
      <p suppressHydrationWarning className="flex items-center gap-2 text-sm font-semibold text-[#8d3e5e]"><Icon name="calendar" className="size-[17px]" />{now ? now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : 'Your daily notebook'}</p>
      <h1 className="mt-3 font-display text-[42px] leading-[1.05] font-semibold tracking-[-.055em] break-words sm:text-[54px] xl:text-[62px]">Hello, <em className="font-medium text-[#9b4568]">{profile?.username ?? 'lovely'}!</em></h1>
      <p className="mt-3 max-w-[345px] text-sm leading-relaxed text-[#6b4354] sm:text-base">{tagline}</p>
      <div className="mt-5 flex flex-wrap gap-2">{add}<button className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#e7b7ca] bg-[#fff4f8] px-4 py-2 text-sm font-semibold text-[#813556] hover:bg-white" onClick={findNotes}><Icon name="search" className="size-[17px]" /> Search notes</button></div>
    </div>
  </section>

  const showNotes = (items: Note[], cols = 'sm:grid-cols-2 xl:grid-cols-3') => <div className={`grid gap-4 ${cols}`}>{noteCards(items)}</div>
  return <div data-appearance={theme} className="min-h-dvh bg-paper font-sans text-ink">
    <a href="#notebook-content" className="fixed top-2 left-2 z-50 -translate-y-20 rounded-xl bg-panel p-3 focus:translate-y-0">Skip to notebook</a>
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-[226px] flex-col overflow-y-auto border-r border-line bg-panel px-[15px] pt-6 pb-4 lg:flex xl:w-[244px] xl:px-5">
      <button className="mb-7 flex min-h-12 items-center gap-2.5 rounded-xl text-left" onClick={() => go('Dashboard')}><span className="grid size-[43px] shrink-0 place-items-center rounded-[14px] bg-soft text-roseink"><Icon name="brand" className="size-[25px]" /></span><span className="min-w-0 font-display text-[23px] leading-tight font-semibold tracking-[-.045em]">{appName}</span></button>
      <p className="mb-2 px-3 text-xs font-bold tracking-[.16em] text-muted uppercase">Workspace</p>
      <nav aria-label="Workspace" className="space-y-0.5">{nav.slice(0, 8).map(([label, icon]) => navButton(label, icon))}</nav>
      <div className="my-4 border-t border-line" />
      <p className="mb-2 px-3 text-xs font-bold tracking-[.16em] text-muted uppercase">Personal</p>
      <nav aria-label="Personal" className="space-y-0.5">{nav.slice(8).map(([label, icon]) => navButton(label, icon))}{navButton('Help', 'help')}</nav>
      <div className="mt-auto pt-6"><button className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-line bg-paper px-3 py-2 text-left hover:bg-soft" onClick={() => profile ? go('Profile') : setAuth('login')}><ProfileAvatar avatar={profile?.avatar ?? guestAvatar} photo={profile?.avatarPhoto} /><span className="min-w-0 flex-1"><b className="block truncate text-sm">{profile?.username ?? 'Guest notebook'}</b><span className="block text-sm text-muted">{profile ? 'Your profile' : 'Sign in to save'}</span></span><Icon name="angle" className="size-4 text-muted" /></button></div>
    </aside>
    <div className="min-w-0 lg:ml-[226px] xl:ml-[244px]">
      <header className="border-b border-line bg-panel">
        <div className="mx-auto flex min-h-[69px] max-w-[1380px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 sm:flex-nowrap sm:px-7 xl:px-9">
          <div className="flex items-center gap-1.5 sm:gap-2.5"><button className={`${iconButton} lg:hidden`} aria-label="More navigation" onClick={() => setMenu(true)}><Icon name="menu" /></button><span className="hidden items-center gap-2 font-display text-[19px] font-semibold whitespace-nowrap lg:flex">{view}</span><button className="inline-flex min-h-11 items-center gap-1.5 rounded-xl font-display text-[19px] font-semibold tracking-tight lg:hidden" onClick={() => go('Dashboard')}><Icon name="brand" className="size-5 text-roseink" />{appName}</button></div>
          <div className="flex min-h-11 items-center gap-2 sm:order-3">
            {!profile && <span className={`${badge} hidden bg-soft text-roseink xl:inline-flex`}><Icon name="sparkle" className="size-3.5" /> Sample notebook</span>}
            {profile ? <button className={iconButton} onClick={() => go('Profile')} aria-label="Open your profile"><ProfileAvatar avatar={profile.avatar} photo={profile.avatarPhoto} /></button> : <button className={soft} onClick={() => setAuth('login')}><Icon name="user" className="size-[17px]" /> Sign in</button>}
          </div>
          <form className="relative flex w-full max-w-[410px] items-center gap-2 rounded-xl border border-line bg-paper pl-3 text-muted sm:mx-auto" onSubmit={e => { e.preventDefault(); findNotes(); if (query.trim()) setSearchHistory(h => [query.trim(), ...h.filter(q => q !== query.trim())].slice(0, 5)) }}>
            <Icon name="search" className="size-[18px]" /><input ref={searchRef} id="notebook-search" aria-label="Search notes" value={query} onChange={e => { setQuery(e.target.value); if (view !== 'All Notes') go('All Notes', { keepQuery: true }) }} placeholder="Search notes, tags, categories…" className="min-h-11 min-w-0 flex-1 rounded-lg pr-1 text-sm placeholder:text-muted focus-visible:ring-2 focus-visible:ring-roseink focus-visible:outline-none" />
            {query ? <button className={iconButton} type="button" aria-label="Clear search" onClick={() => { setQuery(''); searchRef.current?.focus() }}><Icon name="close" className="size-4" /></button> : <button type="submit" aria-label="Open note search" className={iconButton}><Icon name="arrow" className="size-4" /></button>}
          </form>
        </div>
      </header>
      <main id="notebook-content" tabIndex={-1} className="mx-auto max-w-[1380px] px-4 pt-5 pb-28 sm:px-7 sm:pt-7 lg:pb-10 xl:px-9">
        {view === 'Dashboard' && <>
          {hero}
          <section className="mt-7" aria-label="Quick overview">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-[25px] font-semibold tracking-[-.03em]">Your overview</h2><p suppressHydrationWarning className="hidden items-center gap-1.5 text-sm text-muted sm:flex"><Icon name="clock" className="size-4" />{now ? now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : 'Local time'}</p></div>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 min-[1050px]:grid-cols-4">{metrics.map(([label, count, icon, color, open]) => <button key={label} className={`${panel} flex min-h-[93px] min-w-0 items-center gap-3 px-3 py-3 text-left hover:border-roseink sm:px-4`} onClick={open}><span className={`${swatches[color].label} grid size-10 shrink-0 place-items-center rounded-xl sm:size-11`}><Icon name={icon} /></span><span className="min-w-0"><strong className="block font-display text-[29px] leading-tight font-semibold">{count}</strong><span className="block text-sm leading-tight text-muted">{label}</span></span></button>)}</div>
          </section>
          <div className="mt-7 grid items-start gap-5 min-[1100px]:grid-cols-[minmax(0,1.65fr)_minmax(290px,1fr)] xl:gap-6">
            <section>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2"><h2 className="font-display text-[25px] font-semibold tracking-[-.03em]">Recent notes</h2><button className={link} onClick={() => go('All Notes')}>View all notes <Icon name="arrow" className="size-4" /></button></div>
              {active.length ? showNotes([...active].sort(noteOrder).slice(0, 4), 'sm:grid-cols-2') : empty('Your first page awaits', "You don’t have any notes yet. Let’s create your first one!", add)}
            </section>
            <section className={`${panel} relative mt-2 p-5 sm:p-[22px] min-[1100px]:mt-[46px]`}>
              <div className="mb-3 flex items-center gap-2"><span className="grid size-8 place-items-center rounded-lg bg-soft text-roseink"><Icon name="sparkle" className="size-[17px]" /></span><p className="text-xs font-bold tracking-[.12em] text-roseink uppercase">Daily check-in</p></div>
              <h2 className="font-display text-[25px] leading-tight font-semibold tracking-[-.025em]">How are you feeling today?</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{todaysMood ? `Today you checked in as ${todaysMood.mood.toLowerCase()}. You can update your entry anytime.` : 'Take a moment to check in with yourself.'}</p>
              <div className="mt-4 grid grid-cols-5 gap-1">{(['Happy', 'Excited', 'Calm', 'Loved', 'Tired'] as const).map(m => <button key={m} onClick={() => go('Mood Tracker', { mood: m })} aria-pressed={todaysMood?.mood === m} className={`flex min-h-[60px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-sm hover:bg-soft ${todaysMood?.mood === m ? 'bg-soft font-bold text-roseink' : 'text-muted'}`}><MoodArt mood={m} className="size-9 sm:size-[40px]" /><span className="leading-tight">{m}</span></button>)}</div>
              <button className={`${soft} mt-4 w-full border-[#e7c8d6] text-roseink`} onClick={() => go('Mood Tracker')}>{todaysMood ? 'View today’s entry' : 'Open mood tracker'} <Icon name="arrow" className="size-4" /></button>
            </section>
          </div>
          {!profile && <p className="mt-6 flex flex-wrap items-center gap-x-2 text-sm text-muted"><Icon name="lock" className="size-4" /> This is a sample notebook. Changes here reset when you reload. <button className={link} onClick={() => setAuth('signup')}>Create your private notebook <Icon name="arrow" className="size-4" /></button></p>}
        </>}
        {notesView && <>
          <Heading title={view} subtitle={view === 'Trash' ? 'Restore notes or remove them permanently.' : view === 'Archive' ? 'Keep notes out of sight without deleting them.' : view === 'Favorites' ? 'The notes you’ve saved close to heart.' : 'Find, organize, and revisit everything you’ve written.'} action={view === 'All Notes' ? add : undefined} />
          <div className={`${panel} mb-5 flex flex-wrap items-end gap-3 p-4`}>
            {view === 'All Notes' && <label className="min-w-36 flex-1 text-sm font-medium">Show<select className={`${field} mt-1`} value={range} onChange={e => setRange(e.target.value)}><option value="">All notes</option><option value="recent">Recent notes (7 days)</option><option value="today">Today’s notes</option></select></label>}
            <label className="min-w-36 flex-1 text-sm font-medium">Category<select className={`${field} mt-1`} value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{book.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label className="min-w-36 flex-1 text-sm font-medium">Tag<select className={`${field} mt-1`} value={tag} onChange={e => setTag(e.target.value)}><option value="">All tags</option>{[...new Set([...tagOptions, ...list.flatMap(n => tagList(n.tags)), ...(tag ? [tag] : [])])].map(t => <option key={t}>{t}</option>)}</select></label>
            <label className="min-w-36 flex-1 text-sm font-medium">Sort by<select className={`${field} mt-1`} value={sort} onChange={e => setSort(e.target.value)}><option value="modified">Recently modified</option><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="az">Alphabetical</option></select></label>
            {filtersOn && <button className={soft} onClick={() => { setRange(''); setCategory(''); setTag(''); setQuery('') }}>Clear filters</button>}
          </div>
          {view === 'All Notes' && !query && searchHistory.length > 0 && <div className="mb-3 flex flex-wrap items-center gap-2 text-sm text-muted">Recent searches: {searchHistory.map(q => <button key={q} className={soft} onClick={() => setQuery(q)}>{q}</button>)}</div>}
          <p role="status" className="mb-3 text-sm text-muted">{list.length} {list.length === 1 ? 'note' : 'notes'}{query ? ` matching “${query}”` : ''}</p>
          {list.length ? showNotes(list) : filtersOn ? empty('No matching notes', 'Try a different search or clear your filters.', <button className={soft} onClick={() => { setRange(''); setCategory(''); setTag(''); setQuery('') }}>Clear filters</button>) :
            empty(view === 'Favorites' ? 'No favorites yet' : view === 'Archive' ? 'Nothing archived' : view === 'Trash' ? 'Trash is empty' : 'No notes yet', view === 'Favorites' ? 'Tap the heart on a note to keep it here.' : view === 'Archive' ? 'Archived notes will appear here.' : view === 'Trash' ? 'Notes you move to Trash will appear here until you restore or delete them.' : 'Start with a quick thought or pick a template.', view === 'All Notes' ? add : <button className={soft} onClick={() => go('All Notes')}>Browse notes</button>)}
        </>}
        {view === 'Categories' && <><Heading title="Categories" subtitle="Give your notes a place of their own." /><CategoriesView categories={book.categories} notes={book.notes} open={category => go('All Notes', { category })} save={saveCategory} remove={removeCategory} /></>}
        {view === 'Mood Tracker' && <><Heading title="Mood tracker" subtitle="Make a little room for how you feel." />{today && <MoodView key={moodPreset ?? 'default'} days={book.days} today={today} selected={moodPreset} save={saveMood} />}</>}
        {view === 'Calendar' && <>
          <Heading title="Calendar" subtitle="Find notes by the day they were written or updated." action={add} />
          <section className={`${panel} mb-5 max-w-3xl p-4 sm:p-6`}>
            <div className="mb-4 flex flex-wrap items-end gap-3"><label className="min-w-36 flex-1 text-sm font-medium">Month<input type="month" className={`${field} mt-1`} value={calMonth} onChange={e => { if (e.target.value) { setCalMonth(e.target.value); setCalDate(`${e.target.value}-01`) } }} /></label><label className="min-w-36 flex-1 text-sm font-medium">Use date<select className={`${field} mt-1`} value={calMode} onChange={e => setCalMode(e.target.value as typeof calMode)}><option value="createdAt">Created</option><option value="updatedAt">Last modified</option></select></label></div>
            <div className="grid grid-cols-7 gap-1 text-center">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <span className="py-2 text-sm font-semibold text-muted" key={d}>{d}</span>)}
              {calMonth && Array.from({ length: new Date(`${calMonth}-01T12:00`).getDay() }, (_, i) => <span key={`offset${i}`} />)}
              {calMonth && Array.from({ length: new Date(Number(calMonth.slice(0, 4)), Number(calMonth.slice(5)), 0).getDate() }, (_, i) => {
                const key = `${calMonth}-${String(i + 1).padStart(2, '0')}`
                const count = active.filter(n => dayKey(n[calMode]) === key).length
                return <button key={key} aria-label={`${key}, ${count} ${count === 1 ? 'note' : 'notes'}`} aria-pressed={calDate === key} className={`flex min-h-11 flex-col items-center justify-center rounded-lg border text-sm hover:bg-soft ${calDate === key ? 'border-roseink bg-soft font-bold' : 'border-transparent'}`} onClick={() => setCalDate(key)}>{i + 1}{count > 0 && <span className="text-xs font-semibold text-roseink">{count}</span>}</button>
              })}
            </div>
          </section>
          <h2 className="mb-3 font-display text-2xl font-semibold">{calDate ? new Date(`${calDate}T12:00`).toLocaleDateString(undefined, { dateStyle: 'long' }) : 'Selected date'}</h2>
          {list.length ? showNotes(list) : empty('No notes on this date', 'Choose another date or switch between created and last modified dates.')}
        </>}
        {view === 'Profile' && <><Heading title="Your profile" subtitle="Make your notebook feel like yours." action={profile ? <button className={soft} onClick={() => void logout()}><Icon name="logout" /> Sign out</button> : undefined} /><ProfileView key={profile?.id ?? 'guest'} book={book} guestAvatar={guestAvatar} signIn={() => setAuth('login')} save={saveAvatar} /></>}
        {view === 'Settings' && <><Heading title="Settings" subtitle="Adjust how your notebook looks and keep a copy of your work." />
          <div className="grid gap-4 sm:grid-cols-2">
            <section className={`${panel} p-5`}><Icon name="moon" className="size-6 text-roseink" /><h2 className="my-2 font-display text-2xl">Appearance</h2><p className="mb-4 text-sm text-muted">Choose a light or dark notebook.</p><div className="flex flex-wrap gap-2">{(['light', 'dark'] as const).map(t => <button className={theme === t ? primary : soft} aria-pressed={theme === t} key={t} onClick={() => void saveTheme(t)}>{t === 'light' ? 'Light' : 'Dark'}</button>)}</div></section>
            <section className={`${panel} p-5`}><Icon name="download" className="size-6 text-roseink" /><h2 className="my-2 font-display text-2xl">Back up your notes</h2><p className="mb-4 text-sm text-muted">Download all notes, including archived and trashed notes, and your categories in a JSON file. Keep this file private.</p><button className={soft} onClick={() => { download(`blushnote-${today || 'backup'}.json`, JSON.stringify({ exportedAt: new Date().toISOString(), notes: book.notes, categories: book.categories }, null, 2), 'application/json'); notify('Notebook export started.') }}>Download backup</button></section>
            <section className={`${panel} p-5`}><Icon name="user" className="size-6 text-roseink" /><h2 className="my-2 font-display text-2xl">Account</h2><p className="mb-4 text-sm text-muted">{profile ? `Signed in as ${profile.username}.` : 'You’re exploring the sample notebook. Sign in to save your own notes.'}</p><button className={soft} onClick={() => profile ? void logout() : setAuth('login')}><Icon name={profile ? 'logout' : 'lock'} />{profile ? 'Sign out' : 'Sign in'}</button></section>
          </div>
        </>}
        {view === 'Help' && <><Heading title="Notebook guide" subtitle={`A short guide to making the most of ${appName}.`} />
          <div className={`${panel} divide-y divide-line px-5`}>{[
            ['Write, edit, and find a note', 'Choose New note to start blank or use a template. Enter a title and write your note. Click any note title to edit. Search from the top bar, or use categories, tags, dates, and sorting under All Notes.'],
            ['Save, undo, and redo', 'Changes autosave after a brief pause once you enter a title. Use the editor buttons or Ctrl/⌘ + Z to undo, Ctrl/⌘ + Shift + Z or Ctrl + Y to redo, and Ctrl/⌘ + S to save. Open Previous saved versions to load an earlier version into the editor.'],
            ['Archive, delete, and restore', 'Open the three-dot menu on a note to pin, archive, or send it to Trash. Use Undo in the notification or Restore in Trash. Delete forever requires confirmation and cannot be undone.'],
            ['Mood tracking and reflections', 'Choose a mood and save it with an optional reflection. One summary appears for each day. You can add more reflections, or revisit past entries from Mood history.'],
            ['Personalize and export', 'Under Profile, pick an illustration or upload a photo and adjust its crop. Save to apply it, or save an illustration to remove your photo. Change appearance or back up your notes in Settings. In the editor, choose Export TXT or Print / Save PDF.'],
          ].map(([title, copy]) => <details key={title}><summary className="min-h-12 py-3 font-semibold">{title}</summary><p className="max-w-3xl pb-4 text-sm leading-relaxed text-muted">{copy}</p></details>)}</div>
        </>}
      </main>
    </div>
    <nav aria-label={`${appName} mobile navigation`} className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-panel px-1 pt-1 pb-[max(.25rem,env(safe-area-inset-bottom))] lg:hidden">
      {([['Home', 'home', 'Dashboard'], ['Notes', 'notes', 'All Notes'], ['Add note', 'plus', null], ['Mood', 'mood', 'Mood Tracker'], ['Profile', 'user', 'Profile']] as const).map(([label, icon, target]) => <button key={label} className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 rounded-xl text-sm ${view === target ? 'font-bold text-roseink' : 'text-muted'} hover:bg-soft`} aria-current={view === target ? 'page' : undefined} onClick={() => target ? go(target) : start()}><span className={target ? 'grid size-7 place-items-center' : 'grid size-8 place-items-center rounded-xl bg-rosebutton text-white'}>{target === 'Profile' && profile ? <ProfileAvatar avatar={profile.avatar} photo={profile.avatarPhoto} className="size-6" /> : <Icon name={icon} />}</span>{label}</button>)}
    </nav>
    {menu && <Dialog title="Notebook menu" onClose={() => setMenu(false)}><nav aria-label="All sections" className="grid gap-1 sm:grid-cols-2">{nav.map(([label, icon]) => navButton(label, icon))}{navButton('Help', 'help')}</nav></Dialog>}
    {auth && <AuthDialog initialMode={auth} close={() => setAuth(undefined)} submit={async data => { const next = await request<Notebook>(data); setBook(next); setAuth(undefined); setRecentTemplates([]); setSearchHistory([]); go('Dashboard'); notify(data.action === 'signup' ? 'Your private notebook is ready.' : 'Welcome back!') }} />}
    {editor && <Editor note={editor.note} categories={book.categories} recent={recentTemplates} onTemplate={name => setRecentTemplates(t => [name, ...t.filter(x => x !== name)].slice(0, 4))} close={closeEditor} save={saveNote} print={draft => { setPrint(draft); requestAnimationFrame(() => requestAnimationFrame(() => window.print())) }} />}
    {confirmDelete && <Dialog title="Permanently delete this note?" onClose={() => { if (!busy) setConfirmDelete(undefined) }}><p className="mb-5 break-words text-sm text-muted">“{confirmDelete.title}” and its saved versions will be removed. This cannot be undone.</p><div className="flex flex-wrap justify-end gap-2"><button className={soft} disabled={busy} onClick={() => setConfirmDelete(undefined)}>Cancel</button><button className={primary} disabled={busy} onClick={() => void deleteNote(confirmDelete)}>Delete forever</button></div></Dialog>}
    {toast && <div className="fixed inset-x-3 bottom-[76px] z-40 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-xl border border-line bg-panel py-1 pr-1 pl-3 shadow-lg sm:inset-x-auto sm:right-5 lg:bottom-5" role="status"><Icon name="sparkle" className="size-4 text-roseink" /><span className="text-sm">{toast.text}</span>{toast.undo && <button className={link} onClick={toast.undo}>Undo</button>}<button className={iconButton} aria-label="Dismiss notification" onClick={() => setToast(undefined)}><Icon name="close" className="size-4" /></button></div>}
    {print && <div id="print-note" className="hidden whitespace-pre-wrap break-words">{noteText(print)}</div>}
  </div>
}
