import { APIError, type Access, type CollectionConfig, type CollectionBeforeChangeHook, type Field } from 'payload'
import { avatars, colors, moods, noteDraft, type Note, type Task, type Reflection } from '../lib/notebook-model'
import { avatarDataLimit } from '../lib/blushnote'

const appUser: Access = ({ req }) => req.user?.collection === 'users'
const ownProfile: Access = ({ req }) => req.user?.collection === 'users' ? { id: { equals: req.user.id } } : false
const ownRecord: Access = ({ req }) => req.user?.collection === 'users' ? { owner: { equals: req.user.id } } : false
const owner: Field = { name: 'owner', type: 'relationship', relationTo: 'users', index: true, required: true, access: { create: () => false, update: () => false } }
const setOwner: CollectionBeforeChangeHook = ({ data, operation, req }) => {
  if (operation === 'create') data.owner = req.user?.id
  return data
}
const privateAccess = { create: appUser, read: ownRecord, update: ownRecord, delete: ownRecord }
const text = (value: unknown, max: number) => typeof value === 'string' && value.length <= max

export const Users: CollectionConfig = {
  slug: 'users',
  admin: { hidden: true },
  auth: {
    loginWithUsername: { allowEmailLogin: false, requireEmail: false, requireUsername: true },
    maxLoginAttempts: 7, lockTime: 600_000, tokenExpiration: 14_400, useSessions: true,
  },
  access: { create: ({ req }) => req.context?.coquetteSignup === true, read: ownProfile, update: ownProfile, delete: () => false, admin: () => false },
  hooks: {
    beforeValidate: [({ operation, data, req }) => {
      if (data && operation === 'create') {
        if (!req.context?.coquetteSignup || !/^[a-z0-9_-]{3,24}$/.test(data.username ?? '') || typeof data.password !== 'string' || data.password.length < 8 || data.password.length > 128) {
          throw new APIError('Use 3–24 letters, numbers, underscores, or hyphens for your username and 8–128 characters for your password.', 400)
        }
      }
      return data
    }],
  },
  fields: [
    { name: 'avatar', type: 'select', defaultValue: 'Bow', required: true, options: [...avatars] },
    {
      name: 'avatarPhoto', type: 'textarea', maxLength: avatarDataLimit,
      access: {
        create: () => false,
        update: ({ req }) => req.user?.collection === 'users' && req.context?.verifiedAvatarCrop === true,
        read: ({ req, doc }) => req.user?.collection === 'users' && req.user.id === doc?.id,
      },
    },
    { name: 'theme', type: 'select', defaultValue: 'light', required: true, options: ['light', 'dark'] },
  ],
}

export const NotebookCategories: CollectionConfig = {
  slug: 'notebook-categories',
  admin: { hidden: true },
  access: privateAccess,
  indexes: [{ fields: ['owner', 'key'], unique: true }],
  hooks: {
    beforeChange: [setOwner, ({ data }) => {
      if (typeof data.name === 'string') {
        data.name = data.name.trim()
        if (!data.name) throw new APIError('Enter a category name.', 400)
        data.key = data.name.toLowerCase()
      }
      return data
    }],
  },
  fields: [owner, { name: 'name', type: 'text', maxLength: 36, required: true }, { name: 'key', type: 'text', access: { create: () => false, update: () => false } }],
}

export const Notes: CollectionConfig = {
  slug: 'notes',
  admin: { hidden: true },
  access: { ...privateAccess, delete: ({ req }) => req.user?.collection === 'users' ? { owner: { equals: req.user.id }, trashed: { equals: true } } : false },
  hooks: {
    beforeChange: [setOwner, async ({ data, originalDoc, operation, req }) => {
      if (typeof data.title === 'string') {
        data.title = data.title.trim()
        if (!data.title) throw new APIError('Give your note a title before saving.', 400)
      }
      if (data.category) {
        const result = await req.payload.find({ req, collection: 'notebook-categories', overrideAccess: false, depth: 0, limit: 1, where: { id: { equals: data.category } } })
        if (!result.docs.length) throw new APIError('That category is no longer available. Choose another category.', 400)
      }
      if (operation === 'create') data.history = []
      else if (originalDoc) {
        const old = originalDoc as Note
        const changed = (['title', 'body', 'category', 'tags', 'color', 'favorite', 'pinned', 'tasks'] as const)
          .some(key => data[key] !== undefined && JSON.stringify(data[key]) !== JSON.stringify(old[key]))
        if (changed) data.history = [{ at: old.updatedAt, draft: noteDraft(old) }, ...(old.history ?? [])].slice(0, 10)
      }
      return data
    }],
  },
  fields: [
    owner, { name: 'title', type: 'text', required: true, maxLength: 140 },
    { name: 'body', type: 'textarea', maxLength: 40000, defaultValue: '' },
    { name: 'category', type: 'relationship', relationTo: 'notebook-categories', index: true, maxDepth: 0 },
    { name: 'tags', type: 'text', maxLength: 400, defaultValue: '' },
    { name: 'color', type: 'select', options: [...colors], defaultValue: 'rose', required: true },
    ...(['favorite', 'pinned', 'archived', 'trashed'].map(name => ({ name, type: 'checkbox', defaultValue: false }) as const)),
    { name: 'tasks', type: 'json', defaultValue: [], validate: (v: unknown) => Array.isArray(v) && v.length <= 100 && v.every((t: Task) => t && text(t.text, 300) && typeof t.done === 'boolean') || 'Checklists support up to 100 tasks of 300 characters each.' },
    { name: 'history', type: 'json', defaultValue: [], access: { create: () => false, update: () => false } },
  ],
}

export const MoodDays: CollectionConfig = {
  slug: 'mood-days',
  admin: { hidden: true },
  access: privateAccess,
  indexes: [{ fields: ['owner', 'day'], unique: true }],
  hooks: { beforeChange: [setOwner] },
  fields: [
    owner,
    { name: 'day', type: 'text', required: true, index: true, access: { update: () => false }, validate: (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v || 'Choose a valid date.' },
    { name: 'mood', type: 'select', options: [...moods], required: true },
    { name: 'reflections', type: 'json', defaultValue: [], validate: (v: unknown) => Array.isArray(v) && v.length <= 100 && v.every((r: Reflection) => r && text(r.text, 4000) && text(r.at, 40) && !Number.isNaN(Date.parse(r.at))) || 'Use up to 100 reflections of 4,000 characters each.' },
  ],
}
