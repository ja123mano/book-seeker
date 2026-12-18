import { dropStaleCompletions } from './completion'
import { cleanProfile, isGenre, type Profile } from './profile'
import { cleanSettings, type Settings } from './settings'
import type { Book, LogEntry } from './storage'

/** Everything the app stores, as written to a backup file. */
export interface Backup {
  app: 'book-seeker'
  /** Version of this file layout. */
  format: 1
  appVersion: string
  exportedAt: string
  /** Every book, including the ones in the trash. */
  books: Book[]
  log: LogEntry[]
  profile: Profile
  settings: Settings
}

export function buildBackup(
  data: Pick<Backup, 'books' | 'log' | 'profile' | 'settings'>,
  appVersion: string,
  now: Date,
): Backup {
  return { app: 'book-seeker', format: 1, appVersion, exportedAt: now.toISOString(), ...data }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isDate = (value: unknown): value is string =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value))

const wholeNumber = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0

function cleanBook(value: unknown): Book | null {
  if (!isRecord(value)) return null
  const { id, title, author, cover, genre, updatedAt, completedAt, deletedAt } = value
  if (typeof id !== 'string' || id === '' || typeof title !== 'string') return null
  const totalPages = wholeNumber(value.totalPages)
  const pagesRead = wholeNumber(value.pagesRead)
  return {
    id,
    title,
    author: typeof author === 'string' ? author : '',
    totalPages,
    pagesRead: totalPages > 0 ? Math.min(pagesRead, totalPages) : pagesRead,
    updatedAt: isDate(updatedAt) ? updatedAt : new Date().toISOString(),
    // The file comes from outside the app: only secure image addresses are kept.
    ...(typeof cover === 'string' && cover.startsWith('https://') ? { cover } : {}),
    // A genre this version does not know is dropped; the book stays.
    ...(isGenre(genre) ? { genre } : {}),
    ...(isDate(completedAt) ? { completedAt } : {}),
    ...(isDate(deletedAt) ? { deletedAt } : {}),
  }
}

function cleanEntry(value: unknown): LogEntry | null {
  if (!isRecord(value)) return null
  const { bookId, date, pages } = value
  if (typeof bookId !== 'string' || !isDate(date)) return null
  if (typeof pages !== 'number' || !Number.isFinite(pages)) return null
  return { bookId, date, pages }
}

/**
 * Reads a backup file's text. Returns null when it is not a Book Seeker
 * backup. Entries that are not valid books or log entries are left out.
 */
export function parseBackup(text: string): Backup | null {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return null
  }
  if (!isRecord(data) || data.app !== 'book-seeker' || data.format !== 1) return null
  if (!Array.isArray(data.books)) return null

  const seen = new Set<string>()
  const books = data.books.flatMap((value) => {
    const book = cleanBook(value)
    if (!book || seen.has(book.id)) return []
    seen.add(book.id)
    return [book]
  })
  const log = Array.isArray(data.log)
    ? data.log.flatMap((value) => {
        const entry = cleanEntry(value)
        return entry ? [entry] : []
      })
    : []

  return {
    app: 'book-seeker',
    format: 1,
    appVersion: typeof data.appVersion === 'string' ? data.appVersion : '',
    exportedAt: isDate(data.exportedAt) ? data.exportedAt : new Date().toISOString(),
    books: dropStaleCompletions(books),
    log,
    profile: cleanProfile(data.profile),
    settings: cleanSettings(data.settings),
  }
}
