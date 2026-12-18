import { APIError, type Payload } from 'payload'
import type { User } from '@/payload-types'
import { appAuth, getNotebookPayload } from '@/lib/app-auth'
import { normalizeAvatarThumbnail } from '@/lib/avatar-thumbnail'
import { appName } from '@/lib/blushnote'
import { avatars, categoriesDefault, colors, emptyDraft, moods, type Draft, type MoodDay, type Note, type Profile, type Revision, type Reflection, type Task } from '@/lib/notebook-model'

const answer = (value: unknown, status = 200) => Response.json(value, { status, headers: { 'Cache-Control': 'private, no-store' } })
const fail = (message: string, status = 400) => { throw new APIError(message, status) }
const str = (value: unknown, max: number) => typeof value === 'string' && value.length <= max ? value : fail('One of the fields is missing or too long.')
const id = (value: unknown) => str(value, 100)
const access = (user: User) => ({ user, overrideAccess: false as const, depth: 0 })
const profileView = ({ id, username, avatar, avatarPhoto, theme, createdAt }: User): Profile => ({ id, username, avatar, avatarPhoto: avatarPhoto ?? null, theme, createdAt })
const noteView = (n: Omit<Note, 'category' | 'body' | 'tags' | 'tasks' | 'history' | 'favorite' | 'archived' | 'pinned' | 'trashed'> & {
  category?: string | { id: string } | null; body?: string | null; tags?: string | null;
  tasks?: unknown; history?: unknown; favorite?: boolean | null; archived?: boolean | null; pinned?: boolean | null; trashed?: boolean | null
}): Note => ({
  ...emptyDraft, id: n.id, title: n.title, body: n.body ?? '', category: typeof n.category === 'object' ? n.category?.id ?? null : n.category ?? null,
  tags: n.tags ?? '', color: n.color, tasks: (n.tasks as Task[]) ?? [], history: (n.history as Revision[]) ?? [],
  favorite: !!n.favorite, pinned: !!n.pinned, archived: !!n.archived, trashed: !!n.trashed, createdAt: n.createdAt, updatedAt: n.updatedAt,
})
const moodView = (m: Omit<MoodDay, 'reflections'> & { reflections?: unknown }): MoodDay => ({
  id: m.id, day: m.day, mood: m.mood, reflections: (m.reflections as Reflection[]) ?? [], createdAt: m.createdAt, updatedAt: m.updatedAt,
})

async function notebook(payload: Payload, user: User | null) {
  if (!user) return { profile: null, notes: [], categories: [], days: [] }
  const opts = { ...access(user), pagination: false as const }
  const [self, notes, categories, days] = await Promise.all([
    payload.findByID({ ...access(user), collection: 'users', id: user.id }),
    payload.find({ ...opts, collection: 'notes', sort: '-updatedAt' }),
    payload.find({ ...opts, collection: 'notebook-categories', sort: 'createdAt' }),
    payload.find({ ...opts, collection: 'mood-days', sort: '-day' }),
  ])
  return { profile: profileView(self), notes: notes.docs.map(noteView), categories: categories.docs.map(({ id, name }) => ({ id, name })), days: days.docs.map(moodView) }
}

export async function GET() {
  try {
    const payload = await getNotebookPayload()
    return answer(await notebook(payload, await appAuth.current(payload)))
  } catch {
    return answer({ error: 'Your notebook could not load. Please try again.' }, 503)
  }
}

export async function POST(req: Request) {
  if (req.headers.get('x-notebook-request') !== '1' || !req.headers.get('content-type')?.startsWith('application/json')) {
    return answer({ error: `This request must come from ${appName}.` }, 403)
  }
  let action: unknown
  try {
    const raw = await req.text()
    if (raw.length > 300_000) return answer({ error: 'This change is too large to save.' }, 413)
    let data: Record<string, unknown>
    try { data = JSON.parse(raw); if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error() }
    catch { return answer({ error: 'The submitted change was not readable.' }, 400) }
    action = data.action
    const payload = await getNotebookPayload()
    const secure = req.headers.get('x-forwarded-proto') === 'https' || req.url.startsWith('https:') || process.env.NODE_ENV === 'production' || !!process.env.FIGMA_PUBLIC_URL?.startsWith('https:')

    if (action === 'login' || action === 'signup') {
      const username = str(data.username, 24).trim().toLowerCase()
      const password = str(data.password, 128)
      if (!/^[a-z0-9_-]{3,24}$/.test(username)) return answer({ error: 'Use 3–24 letters, numbers, underscores, or hyphens for your username.' }, 400)
      if (action === 'signup') {
        if (password.length < 8) return answer({ error: 'Choose a password with at least 8 characters.' }, 400)
        if (password !== data.confirm) return answer({ error: 'The passwords do not match.' }, 400)
        try {
          await payload.create({ collection: 'users', overrideAccess: false, context: { coquetteSignup: true }, data: { username, password, avatar: 'Bow', theme: 'light' } })
        } catch (error) {
          if (error instanceof APIError && error.status >= 500) throw error
          return answer({ error: 'That username may already be in use. Choose a different username or sign in.' }, 409)
        }
      }
      let user: User
      try { user = await appAuth.login(payload, username, password, secure) as User }
      catch { return answer({ error: 'Username or password is incorrect, or there have been too many attempts. Check your details or try again in a few minutes.' }, 401) }
      if (action === 'signup') {
        for (const name of categoriesDefault) {
          await payload.create({ ...access(user), collection: 'notebook-categories', data: { name, owner: user.id } })
        }
      }
      return answer(await notebook(payload, user))
    }
    if (action === 'logout') {
      await appAuth.logout(payload, secure)
      return answer({ ok: true })
    }
    const user = await appAuth.current(payload)
    if (!user) return answer({ error: 'Sign in again to save your changes.' }, 401)
    const opts = access(user)
    if (action === 'profile') {
      const avatar = avatars.find(a => a === data.avatar)
      const theme = data.theme === 'light' || data.theme === 'dark' ? data.theme : undefined
      let avatarPhoto: string | null | undefined
      if (data.avatarPhoto === null) avatarPhoto = null
      else if (data.avatarPhoto !== undefined) {
        avatarPhoto = normalizeAvatarThumbnail(data.avatarPhoto)
        if (!avatarPhoto) return answer({ error: 'This crop could not be saved. Choose a PNG or JPG photo and try again.' }, 400)
      }
      if (!avatar && !theme && avatarPhoto === undefined) return answer({ error: 'Choose an avatar or appearance first.' }, 400)
      return answer(profileView(await payload.update({
        ...opts, collection: 'users', id: user.id, context: { verifiedAvatarCrop: avatarPhoto !== undefined },
        data: { ...(avatar && { avatar }), ...(theme && { theme }), ...(avatarPhoto !== undefined && { avatarPhoto }) },
      })))
    }
    if (action === 'category') {
      const name = str(data.name, 36).trim()
      if (!name) return answer({ error: 'Enter a category name.' }, 400)
      const exists = await payload.find({ ...opts, collection: 'notebook-categories', limit: 1, where: { key: { equals: name.toLowerCase() } } })
      if (exists.docs.some(c => c.id !== data.id)) return answer({ error: 'You already have a category with that name.' }, 409)
      const saved = data.id ? await payload.update({ ...opts, collection: 'notebook-categories', id: id(data.id), data: { name } })
        : await payload.create({ ...opts, collection: 'notebook-categories', data: { name, owner: user.id } })
      return answer({ id: saved.id, name: saved.name })
    }
    if (action === 'remove-category') {
      await payload.delete({ ...opts, collection: 'notebook-categories', id: id(data.id) })
      return answer({ ok: true })
    }
    if (action === 'mood') {
      const day = str(data.day, 10)
      const mood = moods.find(m => m === data.mood) ?? fail('Choose a mood first.')
      const reflection = str(data.reflection, 4000).trim()
      const { docs: [old] } = await payload.find({ ...opts, collection: 'mood-days', limit: 1, where: { day: { equals: day } } })
      const reflections = [...((old?.reflections as Reflection[]) ?? [])]
      if (data.reflectionAt) {
        const index = reflections.findIndex(r => r.at === data.reflectionAt)
        if (index < 0) return answer({ error: 'This reflection has changed. Reopen the entry and try again.' }, 409)
        if (reflection) reflections[index] = { ...reflections[index], text: reflection }
        else reflections.splice(index, 1)
      } else if (reflection) reflections.push({ text: reflection, at: new Date().toISOString() })
      const fields = { mood, reflections }
      const saved = old ? await payload.update({ ...opts, collection: 'mood-days', id: old.id, data: fields })
        : await payload.create({ ...opts, collection: 'mood-days', data: { day, ...fields, owner: user.id } })
      return answer(moodView(saved))
    }
    if (action === 'remove-note') {
      await payload.delete({ ...opts, collection: 'notes', id: id(data.id) })
      return answer({ ok: true })
    }
    if (action === 'note' || action === 'note-state') {
      let fields: Partial<Draft & { archived: boolean; trashed: boolean }>
      if (action === 'note') {
        if (!Array.isArray(data.tasks) || data.tasks.length > 100) return answer({ error: 'Use no more than 100 checklist tasks.' }, 400)
        fields = {
          title: str(data.title, 140).trim() || fail('Give your note a title before saving.'),
          body: str(data.body, 40000), category: data.category ? id(data.category) : null, tags: str(data.tags, 400),
          color: colors.find(c => c === data.color) ?? fail('Choose an available note color.'),
          favorite: data.favorite === true, pinned: data.pinned === true,
          tasks: data.tasks.map(task => ({ text: str(task?.text, 300), done: task?.done === true })),
        }
      } else {
        fields = Object.fromEntries(['favorite', 'pinned', 'archived', 'trashed'].filter(key => typeof data[key] === 'boolean').map(key => [key, data[key]]))
        if (!data.id || !Object.keys(fields).length) return answer({ error: 'Choose a valid note action.' }, 400)
      }
      if (!data.id) return answer(noteView(await payload.create({ ...opts, collection: 'notes', data: { ...fields as Draft, owner: user.id } })))
      const { docs } = await payload.update({
        ...opts, collection: 'notes', limit: 1, data: fields,
        where: { id: { equals: id(data.id) }, updatedAt: { equals: str(data.expected, 64) }, ...(action === 'note' && { trashed: { not_equals: true } }) },
      })
      if (!docs[0]) return answer({ error: 'This note changed since you opened it, or could not be saved. Copy your edits before reopening the latest version.' }, 409)
      return answer(noteView(docs[0]))
    }
    return answer({ error: 'This action isn’t available.' }, 400)
  } catch (error) {
    if (error instanceof APIError && error.status < 500) {
      return answer({ error: error.status === 404 || error.status === 403 ? 'That item is unavailable or belongs to a different account.' : error.message }, error.status)
    }
    return answer({ error: 'That change could not be saved. Check your connection and try again.' }, 503)
  }
}
