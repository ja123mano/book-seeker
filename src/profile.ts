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

const GENRES: readonly string[] = [...FICTION_GENRES, ...NONFICTION_GENRES]

/** A valid profile from data of unknown shape, such as a backup file. */
export function cleanProfile(value: unknown): Profile {
  const data = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  const strings = (list: unknown) =>
    Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : []
  return {
    name: typeof data.name === 'string' ? data.name : '',
    genres: strings(data.genres)
      .filter((genre): genre is Genre => GENRES.includes(genre))
      .slice(0, MAX_GENRES),
    authors: strings(data.authors).slice(0, MAX_AUTHORS),
  }
}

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
