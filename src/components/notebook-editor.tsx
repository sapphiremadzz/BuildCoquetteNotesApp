'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { colors, emptyDraft, noteDraft, templates, type Category, type Draft, type Note } from '@/lib/notebook-model'
import { Dialog, field, Icon, iconButton, link, primary, soft, swatches } from './notebook-ui'

const writingSurface = 'min-h-[344px] min-w-0 w-full rounded-xl border border-line bg-panel p-3.5 text-base leading-[1.7] text-ink sm:p-5 md:min-h-[424px] lg:min-h-[500px]'

export const fullStamp = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))

export function download(name: string, content: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function noteText(d: Draft) {
  return [d.title, d.body, d.tasks.map(t => `${t.done ? '[x]' : '[ ]'} ${t.text}`).join('\n'), d.tags ? `Tags: ${d.tags}` : ''].filter(Boolean).join('\n\n')
}

export default function Editor({ note, categories, save, close, recent, onTemplate, print }: {
  note?: Note; categories: Category[]; recent: string[]
  save: (draft: Draft, old?: Note) => Promise<Note>
  close: () => void; onTemplate: (name: string) => void; print: (draft: Draft) => void
}) {
  const initial = note ? { ...noteDraft(note), category: categories.some(c => c.id === note.category) ? note.category : null } : emptyDraft
  const [timeline, setTimeline] = useState({ entries: [initial], cursor: 0 })
  const [saved, setSaved] = useState(note)
  const [lastDraft, setLastDraft] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [task, setTask] = useState('')
  const [preview, setPreview] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const writing = useRef(false)
  const content = useRef<HTMLTextAreaElement>(null)
  const draft = timeline.entries[timeline.cursor]
  const dirty = JSON.stringify(lastDraft) !== JSON.stringify(draft)
  const change = (next: Partial<Draft>) => {
    setError('')
    setTimeline(s => {
      const entries = [...s.entries.slice(0, s.cursor + 1), { ...s.entries[s.cursor], ...next }].slice(-160)
      return { entries, cursor: entries.length - 1 }
    })
  }
  const step = (n: number) => {
    setError('')
    setTimeline(s => ({ ...s, cursor: Math.min(s.entries.length - 1, Math.max(0, s.cursor + n)) }))
  }
  const persist = useCallback(async () => {
    if (writing.current) return false
    if (!draft.title.trim()) { setError('Enter a title before saving.'); return false }
    if (saved && !dirty) return true
    writing.current = true
    setBusy(true)
    setError('')
    try {
      const result = await save(draft, saved)
      setSaved(result)
      setLastDraft(draft)
      return true
    } catch (e) { setError((e as Error).message); return false }
    finally { writing.current = false; setBusy(false) }
  }, [dirty, draft, save, saved])

  useEffect(() => {
    if (!dirty || !draft.title.trim() || busy || error || leaving) return
    const timer = setTimeout(() => { void persist() }, 950)
    return () => clearTimeout(timer)
  }, [dirty, draft.title, persist, busy, error, leaving])

  useEffect(() => {
    if (!dirty && !busy) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, busy])

  function format(left: string, right = '') {
    const el = content.current
    if (!el) { setPreview(false); return }
    const a = el.selectionStart, b = el.selectionEnd
    const selection = draft.body.slice(a, b) || 'text'
    const body = draft.body.slice(0, a) + left + selection + right + draft.body.slice(b)
    if (body.length > 40000) return
    change({ body })
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + left.length, a + left.length + selection.length) })
  }

  const requestClose = () => { if (busy || dirty) setLeaving(true); else close() }
  return <Dialog title={note ? 'Edit note' : 'New note'} onClose={requestClose} wide>
    <div className="space-y-4" onKeyDown={e => {
      if (!e.ctrlKey && !e.metaKey) return
      const key = e.key.toLowerCase()
      if (key === 's') { e.preventDefault(); void persist() }
      if (key === 'z' || key === 'y') { e.preventDefault(); step(e.shiftKey || key === 'y' ? 1 : -1) }
    }}>
      {leaving && <div role="alert" className="rounded-xl border border-line bg-soft p-4">
        <p className="font-semibold">You have unsaved changes.</p>
        <p className="my-2 text-sm text-muted">Save before closing, or leave without your unsaved edits. Earlier autosaves are kept.</p>
        <div className="flex flex-wrap gap-2"><button className={soft} onClick={() => setLeaving(false)}>Keep editing</button><button disabled={busy} className={soft} onClick={close}>Discard unsaved edits</button><button disabled={busy} className={primary} onClick={async () => { if (await persist()) close() }}>Save and close</button></div>
      </div>}
      <div className={`grid gap-3 ${saved ? '' : 'sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'}`}>
      <label className="block min-w-0 text-sm font-medium">Title<input autoFocus className={`${field} mt-1 font-display text-xl!`} placeholder="Give your note a title" required maxLength={140} value={draft.title} onChange={e => change({ title: e.target.value })} /></label>
      {!saved && <label className="block min-w-0 text-sm font-medium">Start with a template
        <select className={`${field} mt-1`} value="" onChange={e => {
          const t = templates.find(([name]) => name === e.target.value)
          if (t) { change({ title: t[0], body: t[1], tasks: t[0] === 'To-Do List' ? [{ text: 'First task', done: false }] : [] }); onTemplate(t[0]) }
        }}><option value="">Blank note or choose a template</option>{[...new Set([...recent, ...templates.map(t => t[0])])].map(t => <option key={t} value={t}>{t}{recent.includes(t) ? ' (recent)' : ''}</option>)}</select>
      </label>}
      </div>
      <div className="min-w-0">
        <div className="sticky top-[61px] z-[5] mb-1 bg-panel pb-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            {preview ? <span className="text-sm font-semibold">Your note</span> : <label htmlFor="note-body" className="text-sm font-semibold">Your note</label>}
            <span className="text-sm text-muted" role="status">{busy ? 'Saving…' : dirty ? 'Unsaved changes' : saved ? `Saved · ${fullStamp(saved.updatedAt)}` : 'Not yet saved'}</span>
          </div>
          <div role="group" aria-label="Note editing tools" className="mt-1 flex flex-wrap items-center gap-x-1 gap-y-1 rounded-xl border border-line bg-paper px-0.5 py-0.5 sm:px-1">
            <div className="flex items-center border-r border-line pr-0.5 sm:pr-1">
              <button className={iconButton} disabled={timeline.cursor === 0} aria-label="Undo" title="Undo (Ctrl+Z)" onClick={() => step(-1)}><Icon name="undo" /></button>
              <button className={iconButton} disabled={timeline.cursor === timeline.entries.length - 1} aria-label="Redo" title="Redo (Ctrl+Y)" onClick={() => step(1)}><Icon name="redo" /></button>
            </div>
            <div className="flex items-center">
              <button className={iconButton} aria-label="Bold selection" disabled={preview} onClick={() => format('**', '**')}><b>B</b></button>
              <button className={iconButton} aria-label="Italicize selection" disabled={preview} onClick={() => format('*', '*')}><i>I</i></button>
              <button className={iconButton} aria-label="Add a heading" disabled={preview} onClick={() => format('\n## ')}>H</button>
            </div>
            <button className={`${soft} ml-auto px-2.5 sm:px-4`} aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? 'Edit text' : 'Preview'}</button>
          </div>
        </div>
        {preview ? <div className={`${writingSurface} whitespace-pre-wrap wrap-anywhere`} role="region" aria-label="Note preview">
          {draft.body ? draft.body.split('\n').map((line, i) => <div key={i} className={line.startsWith('## ') ? 'font-display text-lg font-semibold' : 'min-h-5'}>{line.replace(/^## /, '').split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, j) => part.startsWith('**') && part.endsWith('**') ? <strong key={j}>{part.slice(2, -2)}</strong> : part.startsWith('*') && part.endsWith('*') && part.length > 1 ? <em key={j}>{part.slice(1, -1)}</em> : part)}</div>) : 'Nothing written yet.'}
        </div> : <div className="grid min-w-0 grid-cols-[minmax(0,1fr)]">
          {/* Match the textarea's text metrics so the shared grid row grows with wrapped lines. */}
          <div aria-hidden="true" className={`${writingSurface} invisible col-start-1 row-start-1 whitespace-pre-wrap wrap-break-word`}>{draft.body}{'\u200b'}</div>
          <textarea ref={content} id="note-body" rows={1} maxLength={40000} className={`${writingSurface} col-start-1 row-start-1 h-full resize-none overflow-hidden whitespace-pre-wrap wrap-break-word placeholder:text-muted`} placeholder="Write whatever is on your mind…" value={draft.body} onChange={e => change({ body: e.target.value })} />
        </div>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">Category<select className={`${field} mt-1`} value={draft.category ?? ''} onChange={e => change({ category: e.target.value || null })}><option value="">Uncategorized</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="text-sm font-medium">Tags <span className="text-muted">(comma-separated)</span><input className={`${field} mt-1`} value={draft.tags} maxLength={400} onChange={e => change({ tags: e.target.value })} placeholder="e.g. weekend, ideas" /></label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">Note color</span>
        {colors.map(c => <button key={c} className={`${iconButton} ${c === draft.color ? 'border border-roseink' : 'border border-transparent'}`} title={c} aria-label={`${c} note color`} aria-pressed={c === draft.color} onClick={() => change({ color: c })}><span className={`size-5 rounded-full ${swatches[c].dot}`} /></button>)}
        <button className={`${soft} sm:ml-auto`} aria-pressed={draft.favorite} onClick={() => change({ favorite: !draft.favorite })}><Icon name="heart" filled={draft.favorite}/> Favorite</button>
        <button className={soft} aria-pressed={draft.pinned} onClick={() => change({ pinned: !draft.pinned })}><Icon name="pin" filled={draft.pinned}/> Pin</button>
      </div>
      <div className="rounded-xl border border-line p-3">
        <h3 className="font-semibold">Checklist</h3>
        {draft.tasks.map((t, i) => <div className="flex items-center gap-2" key={i}>
          <label className="flex min-h-11 flex-1 items-center gap-2 break-all text-sm"><input type="checkbox" className="size-5 shrink-0 accent-rosebutton" checked={t.done} onChange={e => change({ tasks: draft.tasks.map((item, j) => j === i ? { ...item, done: e.target.checked } : item) })} /><span className={t.done ? 'line-through' : ''}>{t.text}</span></label>
          <button aria-label={`Remove task ${t.text}`} className={iconButton} onClick={() => change({ tasks: draft.tasks.filter((_, j) => j !== i) })}><Icon name="close" /></button>
        </div>)}
        <form className="mt-2 flex gap-2" onSubmit={e => { e.preventDefault(); if (task.trim() && draft.tasks.length < 100) { change({ tasks: [...draft.tasks, { text: task.trim(), done: false }] }); setTask('') } }}>
          <input aria-label="New task" className={field} maxLength={300} value={task} onChange={e => setTask(e.target.value)} placeholder="Add a task" /><button disabled={!task.trim() || draft.tasks.length >= 100} className={soft}>Add</button>
        </form>
      </div>
      {saved && <div className="space-y-1 text-sm text-muted">
        <p>Created: {fullStamp(saved.createdAt)}</p><p>Last modified: {fullStamp(saved.updatedAt)}</p>
        {saved.history.length > 0 && <details><summary className={`${link} list-none`}>Previous saved versions ({saved.history.length})</summary><ul className="space-y-1">{saved.history.map((v, i) => <li key={`${v.at}-${i}`} className="flex flex-wrap items-center justify-between gap-2"><span>{v.draft.title} · {fullStamp(v.at)}</span><button className={soft} onClick={() => change({ ...v.draft, category: categories.some(c => c.id === v.draft.category) ? v.draft.category : null })}>Load into editor</button></li>)}</ul></details>}
      </div>}
      {error && <p role="alert" className="rounded-xl bg-soft p-3 text-sm font-semibold text-roseink">{error}</p>}
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <button className={soft} onClick={() => download(`${draft.title || 'note'}.txt`, noteText(draft))}>Export TXT</button>
        <button className={soft} onClick={() => print(draft)}>Print / Save PDF</button>
        <button className={`${primary} ml-auto`} disabled={busy} onClick={() => void persist()}><Icon name="check" />{busy ? 'Saving…' : 'Save note'}</button>
      </div>
    </div>
  </Dialog>
}
