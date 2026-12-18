'use client'

import { useState, type FormEvent } from 'react'
import { avatars, dayKey, moods, type Avatar, type Category, type Mood, type MoodDay, type Note, type Notebook } from '@/lib/notebook-model'
import { appName, tagline } from '@/lib/blushnote'
import { fullStamp } from './notebook-editor'
import { AvatarArt, Dialog, field, Icon, iconButton, link, MoodArt, panel, primary, ProfileAvatar, soft } from './notebook-ui'
import AvatarCrop from './avatar-crop'

export function AuthDialog({ initialMode, close, submit }: { initialMode: 'login' | 'signup'; close: () => void; submit: (data: Record<string, unknown>) => Promise<void> }) {
  const [mode, setMode] = useState(initialMode)
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const signup = mode === 'signup'
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const values = Object.fromEntries(new FormData(e.currentTarget))
    if (signup && values.password !== values.confirm) return setErr('The passwords don’t match. Try typing them again.')
    setBusy(true); setErr('')
    try { await submit({ action: mode, ...values }) }
    catch (e) { setErr((e as Error).message) }
    finally { setBusy(false) }
  }
  return <Dialog title={signup ? 'Create an account' : 'Sign in'} onClose={() => { if (!busy) close() }}>
    <div className="mb-5 text-center"><div className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-soft text-roseink"><Icon name="brand" className="size-8" /></div><p className="font-display text-2xl">{appName}</p><p className="mt-2 text-sm text-muted">{tagline}</p>{signup && <p className="mt-1 text-sm text-muted">No email needed.</p>}</div>
    <form onSubmit={send} className="space-y-4">
      <label className="block text-sm font-medium">Username<input autoFocus className={`${field} mt-1`} name="username" required minLength={3} maxLength={24} pattern={'[A-Za-z0-9_\\-]{3,24}'} autoComplete="username" placeholder="e.g. rosywriter" /></label>
      <label className="block text-sm font-medium" htmlFor="auth-password">Password</label>
      <div className="-mt-3 flex gap-2"><input id="auth-password" name="password" className={field} required minLength={signup ? 8 : undefined} maxLength={128} autoComplete={signup ? 'new-password' : 'current-password'} type={passwordVisible ? 'text' : 'password'} /><button type="button" aria-label={passwordVisible ? 'Hide password' : 'Show password'} aria-pressed={passwordVisible} className={iconButton} onClick={() => setPasswordVisible(!passwordVisible)}><Icon name="eye" /></button></div>
      {signup && <label className="block text-sm font-medium">Confirm password<input className={`${field} mt-1`} name="confirm" required minLength={8} maxLength={128} autoComplete="new-password" type={passwordVisible ? 'text' : 'password'} /></label>}
      {err && <p role="alert" className="rounded-xl bg-soft p-3 text-sm text-roseink">{err}</p>}
      <button className={`${primary} w-full`} disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}</button>
    </form>
    <div className="mt-2 text-center text-sm text-muted">{signup ? 'Already have an account? ' : 'New here? '}<button className={link} disabled={busy} onClick={() => { setMode(signup ? 'login' : 'signup'); setErr('') }}>{signup ? 'Sign in' : 'Create an account'}</button></div>
  </Dialog>
}

export function MoodView({ days, today, selected, save }: { days: MoodDay[]; today: string; selected?: Mood; save: (day: string, mood: Mood, reflection: string, at?: string) => Promise<void> }) {
  const [day, setDay] = useState(today)
  const current = days.find(d => d.day === day)
  const [mood, setMood] = useState<Mood | undefined>(selected ?? current?.mood)
  const [reflection, setReflection] = useState('')
  const [at, setAt] = useState<string>()
  const [status, setStatus] = useState('')
  const [pending, setPending] = useState(false)
  function load(d: string) {
    if (reflection.trim() && !window.confirm('Discard this unsaved reflection?')) return
    setDay(d); setMood(days.find(x => x.day === d)?.mood); setReflection(''); setAt(undefined); setStatus('')
  }
  async function send(e: FormEvent) {
    e.preventDefault()
    if (!mood) return setStatus('Choose the mood that fits best.')
    setPending(true); setStatus('')
    try { await save(day, mood, reflection, at); setReflection(''); setAt(undefined); setStatus('Mood entry saved.') }
    catch (e) { setStatus((e as Error).message) }
    finally { setPending(false) }
  }
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${today}T12:00`)
    d.setDate(d.getDate() - 6 + i)
    return { key: dayKey(d), label: d.toLocaleDateString(undefined, { weekday: 'short' }), entry: days.find(m => m.day === dayKey(d)) }
  })
  return <div className="grid items-start gap-5 xl:grid-cols-[1.12fr_1fr]">
    <form className={`${panel} space-y-4 p-5 sm:p-6`} onSubmit={send}>
      <h2 className="font-display text-2xl">How are you feeling today?</h2>
      <p className="text-sm text-muted">There’s no right answer. Pick what feels closest, then add a reflection if you’d like.</p>
      <label className="block text-sm font-medium">Entry date<input className={`${field} mt-1 max-w-52`} type="date" required max={today} value={day} onChange={e => { if (e.target.value) load(e.target.value) }} /></label>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{moods.map(m => <button type="button" key={m} aria-pressed={m === mood} onClick={() => setMood(m)} className={`flex min-h-20 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border py-2 text-sm ${m === mood ? 'border-roseink bg-soft font-bold text-roseink' : 'border-line hover:bg-soft'}`}><MoodArt mood={m} /><span className="break-words">{m}</span></button>)}</div>
      <label className="block text-sm font-medium">{at ? 'Edit reflection' : 'Reflection (optional)'}<textarea className={`${field} mt-1 resize-y`} placeholder="What’s on your mind?" rows={4} maxLength={4000} value={reflection} onChange={e => setReflection(e.target.value)} /></label>
      {at && <p className="text-sm text-muted">To remove this reflection, clear its text and save.</p>}
      <div className="flex flex-wrap gap-2"><button className={primary} disabled={!mood || pending}><Icon name="check" />{pending ? 'Saving…' : 'Save mood entry'}</button>{at && <button type="button" className={soft} onClick={() => { setAt(undefined); setReflection('') }}>Cancel reflection edit</button>}</div>
      {status && <p role="status" className="text-sm font-semibold text-roseink">{status}</p>}
      {current && <div className="space-y-2 border-t border-line pt-3 text-sm"><p className="font-semibold">Recorded as {current.mood}</p><p className="text-muted">Recorded {fullStamp(current.createdAt)} · Updated {fullStamp(current.updatedAt)}</p>
        {current.reflections.map(r => <div key={r.at} className="rounded-xl bg-soft p-3"><p className="whitespace-pre-wrap break-words">{r.text}</p><div className="flex flex-wrap items-center justify-between gap-2"><time className="text-muted">{fullStamp(r.at)}</time><button type="button" className={link} onClick={() => { setAt(r.at); setReflection(r.text); setStatus('Editing the selected reflection.') }}>Edit reflection</button></div></div>)}
      </div>}
    </form>
    <div className="space-y-5">
      <section className={`${panel} p-5`}><h2 className="font-display text-2xl">The last seven days</h2>
        <div className="mt-4 grid grid-cols-7 gap-1 text-center">{week.map(d => <button key={d.key} className={`flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-sm hover:bg-soft ${d.key === day ? 'bg-soft' : ''}`} aria-label={`${d.key}: ${d.entry?.mood ?? 'no mood recorded'}`} aria-pressed={d.key === day} onClick={() => load(d.key)}>{d.entry ? <MoodArt mood={d.entry.mood} className="size-7" /> : <span className="grid size-7 place-items-center text-muted">–</span>}{d.label}</button>)}</div>
      </section>
      <section className={`${panel} p-5`}><h2 className="font-display text-2xl">Mood history</h2>
        {days.length === 0 ? <p className="mt-3 text-sm text-muted">No entries yet. Your first check-in will appear here.</p> : <ul className="mt-3 divide-y divide-line">{[...days].sort((a, b) => b.day.localeCompare(a.day)).map(d => <li key={d.id}><button className="flex min-h-14 w-full items-center gap-3 rounded-xl px-2 text-left hover:bg-soft" onClick={() => load(d.day)}><MoodArt mood={d.mood} className="size-8" /><span className="min-w-0 flex-1"><strong className="block text-sm">{d.mood}</strong><span className="text-sm text-muted">{new Date(`${d.day}T12:00`).toLocaleDateString(undefined, { dateStyle: 'medium' })}</span></span><Icon name="angle" className="size-4" /></button></li>)}</ul>}
      </section>
    </div>
  </div>
}

export function CategoriesView({ categories, notes, open, save, remove }: { categories: Category[]; notes: Note[]; open: (id: string) => void; save: (name: string, id?: string) => Promise<void>; remove: (id: string) => Promise<void> }) {
  const [name, setName] = useState('')
  const [editing, setEditing] = useState<string>()
  const [deleting, setDeleting] = useState<Category>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return <>
    <form className={`${panel} mb-5 flex flex-wrap items-end gap-3 p-5`} onSubmit={async e => { e.preventDefault(); setBusy(true); setError(''); try { await save(name, editing); setName(''); setEditing(undefined) } catch (e) { setError((e as Error).message) } finally { setBusy(false) } }}>
      <label className="min-w-36 flex-1 text-sm font-medium">{editing ? 'Rename category' : 'New category'}<input className={`${field} mt-1`} value={name} onChange={e => setName(e.target.value)} maxLength={36} required placeholder="e.g. Weekend plans" /></label>
      {editing && <button type="button" className={soft} onClick={() => { setEditing(undefined); setName('') }}>Cancel</button>}
      <button className={primary} disabled={busy || !name.trim()}><Icon name={editing ? 'check' : 'plus'} />{editing ? 'Save name' : 'Add category'}</button>
      {error && <p role="alert" className="w-full text-sm text-roseink">{error}</p>}
    </form>
    {!categories.length && <p className={`${panel} p-5 text-muted`}>No categories yet. Add one above to organize your notes.</p>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{categories.map(c => <div key={c.id} className={`${panel} flex items-center gap-1 p-3`}>
      <button className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 text-left hover:bg-soft" onClick={() => open(c.id)}><Icon name="folder" className="size-5 text-roseink" /><span className="min-w-0 break-words"><b className="block">{c.name}</b><span className="text-sm text-muted">{notes.filter(n => n.category === c.id && !n.trashed && !n.archived).length} notes</span></span></button>
      <button className={iconButton} aria-label={`Rename ${c.name}`} onClick={() => { setEditing(c.id); setName(c.name); setError(''); window.scrollTo(0, 0) }}><Icon name="pencil" /></button>
      <button className={iconButton} aria-label={`Delete ${c.name}`} onClick={() => setDeleting(c)}><Icon name="trash" /></button>
    </div>)}</div>
    {deleting && <Dialog title="Delete category?" onClose={() => { if (!busy) setDeleting(undefined) }}><p className="mb-4 text-muted">Remove “{deleting.name}”? Its notes will stay in your notebook without this category.</p><div className="flex flex-wrap justify-end gap-2"><button className={soft} onClick={() => setDeleting(undefined)} disabled={busy}>Cancel</button><button className={primary} disabled={busy} onClick={async () => { setBusy(true); try { await remove(deleting.id); setDeleting(undefined) } catch (e) { setError((e as Error).message); setDeleting(undefined) } finally { setBusy(false) } }}>Delete category</button></div></Dialog>}
  </>
}

const avatarLabels: Partial<Record<Avatar, string>> = { Bow: 'Ribbon', Cat: 'Bow Cat', Bear: 'Teddy', Berry: 'Strawberry' }

export function ProfileView({ book, guestAvatar, signIn, save }: { book: Notebook; guestAvatar: Avatar; signIn: () => void; save: (avatar: Avatar, photo: string | null) => Promise<void> }) {
  const [chosen, setChosen] = useState<Avatar>(book.profile?.avatar ?? guestAvatar)
  const [showPhoto, setShowPhoto] = useState(!!book.profile?.avatarPhoto)
  const [cropOpen, setCropOpen] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const savedPhoto = book.profile?.avatarPhoto
  const photo = showPhoto ? savedPhoto : null
  return <div className="grid items-start gap-5 lg:grid-cols-[.8fr_1.2fr]">
    <section className={`${panel} p-6 text-center`}><ProfileAvatar avatar={chosen} photo={photo} className="mx-auto size-24" alt="Your profile photo" /><h2 className="mt-3 break-words font-display text-2xl">{book.profile?.username ?? 'Sample notebook'}</h2><p className="mt-2 text-sm text-muted">{book.profile ? `Joined ${fullStamp(book.profile.createdAt)}` : 'Sign in to create a private profile.'}</p>
      <div className="mt-5 grid grid-cols-2 gap-3 text-sm"><div className="rounded-xl bg-soft p-3"><b className="block text-lg">{book.notes.length}</b>Notes in notebook</div><div className="rounded-xl bg-soft p-3"><b className="block text-lg">{book.days.length}</b>Mood entries</div></div>
      {!book.profile && <button className={`${primary} mt-5`} onClick={signIn}>Sign in</button>}
    </section>
    <section className={`${panel} p-5 sm:p-6`}><h2 className="font-display text-2xl">Choose your avatar</h2><p className="mt-2 text-sm text-muted">Choose an illustration or use a photo from your device.</p>
      <div className="my-5 grid grid-cols-3 gap-2 sm:grid-cols-4">{avatars.map(a => <button key={a} className={`flex min-h-20 min-w-0 flex-col items-center justify-center gap-2 rounded-xl border px-0.5 py-2 text-sm ${!photo && a === chosen ? 'border-roseink bg-soft font-semibold' : 'border-line hover:bg-soft'}`} aria-pressed={!photo && a === chosen} disabled={busy} onClick={() => { setChosen(a); setShowPhoto(false); setStatus(''); setError('') }}><AvatarArt avatar={a} />{avatarLabels[a] ?? a}</button>)}</div>
      <div className="flex flex-wrap gap-2">
        {!photo && <button className={primary} disabled={busy} onClick={async () => { setBusy(true); setError(''); setStatus(''); try { await save(chosen, null); setStatus(book.profile ? 'Illustrated avatar saved.' : 'Avatar preview updated for this session.') } catch (e) { setError((e as Error).message) } finally { setBusy(false) } }}>{busy ? 'Saving…' : savedPhoto ? 'Use illustration instead' : 'Save avatar'}</button>}
        {savedPhoto && !photo && <button className={soft} disabled={busy} onClick={() => { setShowPhoto(true); setStatus(''); setError('') }}>Keep current photo</button>}
      </div>
      <div className="mt-5 border-t border-line pt-4">
        <h3 className="font-display text-lg font-semibold">Your own photo</h3>
        <p className="mt-1 mb-3 text-sm text-muted">{book.profile ? 'Crop and preview a PNG or JPG from your gallery before saving.' : 'Sign in to upload and save a private profile photo.'}</p>
        <div className="flex flex-wrap gap-2">
          <button className={soft} disabled={busy} onClick={() => { if (!book.profile) { signIn(); return } setStatus(''); setError(''); setCropOpen(true) }}><Icon name={book.profile ? 'photo' : 'lock'} />{!book.profile ? 'Sign in to upload' : savedPhoto ? 'Replace photo' : 'Upload photo'}</button>
          {photo && <button className={soft} disabled={busy} onClick={() => { setShowPhoto(false); setStatus('Illustration preview. Save it to remove your current photo.') }}><Icon name="trash" />Remove photo</button>}
        </div>
      </div>
      {status && <p role="status" className="mt-3 text-sm text-roseink">{status}</p>}
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-roseink">{error}</p>}
    </section>
    {cropOpen && <AvatarCrop close={() => setCropOpen(false)} save={async next => { await save(chosen, next); setShowPhoto(true); setStatus('Profile photo saved.') }} />}
  </div>
}
