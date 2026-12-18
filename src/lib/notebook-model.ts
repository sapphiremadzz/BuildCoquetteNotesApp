export const categoriesDefault = ['Personal', 'School', 'Work', 'Ideas', 'To-Do', 'Journal']
export const colors = ['rose', 'cream', 'lavender', 'sage', 'peach'] as const
export const moods = ['Happy', 'Excited', 'Calm', 'Loved', 'Grateful', 'Tired', 'Sad', 'Stressed', 'Anxious', 'Unmotivated'] as const
export const avatars = ['Bow', 'Bunny', 'Cat', 'Bear', 'Cherries', 'Flower', 'Heart', 'Berry', 'Rosie', 'Cleo', 'Ivy', 'Sunny'] as const
export type Color = typeof colors[number]
export type Mood = typeof moods[number]
export type Avatar = typeof avatars[number]
export type Task = { text: string; done: boolean }
export type Draft = { title: string; body: string; category: string | null; tags: string; color: Color; favorite: boolean; pinned: boolean; tasks: Task[] }
export type Revision = { at: string; draft: Draft }
export type Note = Draft & { id: string; archived: boolean; trashed: boolean; createdAt: string; updatedAt: string; history: Revision[] }
export type Category = { id: string; name: string }
export type Reflection = { text: string; at: string }
export type MoodDay = { id: string; day: string; mood: Mood; reflections: Reflection[]; createdAt: string; updatedAt: string }
export type Profile = { id: string; username: string; avatar: Avatar; avatarPhoto: string | null; theme: 'light' | 'dark'; createdAt: string }
export type Notebook = { profile: Profile | null; notes: Note[]; categories: Category[]; days: MoodDay[] }

export const emptyDraft: Draft = { title: '', body: '', category: null, tags: '', color: 'rose', favorite: false, pinned: false, tasks: [] }
export const templates = [
  ['Daily Journal', 'Today I’m grateful for…\n\nA moment I want to remember…'],
  ['Class Notes', 'Topic:\n\nKey ideas:\n\nQuestions to revisit:'],
  ['Meeting Notes', 'Agenda:\n\nDecisions:\n\nNext steps:'],
  ['To-Do List', 'My priorities for today:'],
  ['Weekly Planner', 'This week’s priorities:\n\nMonday:\nTuesday:\nWednesday:\nThursday:\nFriday:'],
  ['Personal Reflection', 'What’s on my mind?\n\nWhat do I need right now?'],
] as const

export function dayKey(value: Date | string) {
  const d = typeof value === 'string' ? new Date(value) : value
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function noteDraft(note: Draft): Draft {
  const { title, body, category, tags, color, favorite, pinned, tasks } = note
  return { title, body, category, tags, color, favorite, pinned, tasks }
}
