/** Genre keys, in display order. Their names live in the i18n dictionaries. */
export const FICTION_GENRES = [
  'romance',
  'mystery',
  'thriller',
  'fantasy',
  'scienceFiction',
  'historicalFiction',
  'horror',
  'literaryFiction',
  'youngAdult',
  'graphicNovels',
  'adventure',
  'classics',
  'poetry',
  'childrens',
] as const

export const NONFICTION_GENRES = [
  'biography',
  'selfHelp',
  'history',
  'trueCrime',
  'science',
  'religion',
  'business',
  'health',
  'travel',
  'philosophy',
] as const

export type Genre = (typeof FICTION_GENRES)[number] | (typeof NONFICTION_GENRES)[number]

export const MAX_GENRES = 3
export const MAX_AUTHORS = 5

export interface Profile {
  name: string
  genres: Genre[]
  authors: string[]
}

const KEY = 'book-seeker:profile:v1'
const EMPTY: Profile = { name: '', genres: [], authors: [] }

export function loadProfile(): Profile {
  try {
    return { ...EMPTY, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Profile>) }
  } catch {
    return EMPTY
  }
}

export function saveProfile(profile: Profile) {
  localStorage.setItem(KEY, JSON.stringify(profile))
}
