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

/** Reading goals. An absent field means no goal of that kind. */
export interface Goals {
  booksPerYear?: number
  pagesPerDay?: number
}

/** The highest goal the profile accepts, per kind. */
export const MAX_GOAL = { booksPerYear: 999, pagesPerDay: 9999 } as const

export interface Profile {
  name: string
  genres: Genre[]
  authors: string[]
  goals: Goals
}

const KEY = 'book-seeker:profile:v1'
const EMPTY: Profile = { name: '', genres: [], authors: [], goals: {} }

const GENRES: readonly string[] = [...FICTION_GENRES, ...NONFICTION_GENRES]

export const isGenre = (value: unknown): value is Genre =>
  typeof value === 'string' && GENRES.includes(value)

/** A goal is a whole number from 1 to its maximum; anything else is no goal. */
export function cleanGoal(value: unknown, max: number): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined
  const goal = Math.round(value)
  return goal >= 1 ? Math.min(goal, max) : undefined
}

/** A valid profile from data of unknown shape, such as a backup file. */
export function cleanProfile(value: unknown): Profile {
  const data = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  const strings = (list: unknown) =>
    Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : []
  return {
    name: typeof data.name === 'string' ? data.name : '',
    genres: strings(data.genres).filter(isGenre).slice(0, MAX_GENRES),
    authors: strings(data.authors).slice(0, MAX_AUTHORS),
    goals: cleanGoals(data.goals),
  }
}

function cleanGoals(value: unknown): Goals {
  const data = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  const booksPerYear = cleanGoal(data.booksPerYear, MAX_GOAL.booksPerYear)
  const pagesPerDay = cleanGoal(data.pagesPerDay, MAX_GOAL.pagesPerDay)
  return {
    ...(booksPerYear ? { booksPerYear } : {}),
    ...(pagesPerDay ? { pagesPerDay } : {}),
  }
}

export function loadProfile(): Profile {
  try {
    // Cleaned on the way in: a profile stored by an earlier version has no goals.
    return cleanProfile(JSON.parse(localStorage.getItem(KEY) ?? '{}'))
  } catch {
    return EMPTY
  }
}

export function saveProfile(profile: Profile) {
  localStorage.setItem(KEY, JSON.stringify(profile))
}
