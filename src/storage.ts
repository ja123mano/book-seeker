import type { Genre } from './profile'

export interface Book {
  id: string
  title: string
  author: string
  totalPages: number
  pagesRead: number
  updatedAt: string
  /** Cover image URL from Google Books (https, contains `zoom=1`). */
  cover?: string
  /** One genre from the profile's list; absent when the user picked none. */
  genre?: Genre
  /**
   * The day the book was finished: the day its last page was logged. It is
   * set when the user confirms the book as finished, and a book is finished
   * only while it is set; reaching the last page is not enough (see
   * completion.ts).
   */
  completedAt?: string
  /** Set while the book sits in the trash; absent on active books. */
  deletedAt?: string
}

/** One change to a book's pages read. The metrics charts are built from these. */
export interface LogEntry {
  bookId: string
  /**
   * ISO timestamp of the day the pages count for. It is the moment the change
   * was entered, unless the user picked an earlier reading day; then it is
   * noon of that day, since the time of day is not known.
   */
  date: string
  /** Pages added; negative when pages were removed. */
  pages: number
}

/**
 * Storage boundary. The UI only talks to this interface, so the backing store
 * can be swapped later (Capacitor native storage) without touching components.
 */
export interface BookStore {
  load(): Promise<Book[]>
  save(books: Book[]): Promise<void>
  /** Null when no log has ever been saved on this device. */
  loadLog(): Promise<LogEntry[] | null>
  saveLog(log: LogEntry[]): Promise<void>
}

const BOOKS_KEY = 'book-seeker:books:v1'
const LOG_KEY = 'book-seeker:log:v1'
// Which one-time data migrations have run on this device.
const SCHEMA_KEY = 'book-seeker:schema'
// 2: a book is finished when the user confirms it (`completedAt`).
const SCHEMA = '2'

// Until v0.4.0 a new install showed this sample book, and stored it only once
// the list first changed. Devices from that time may still depend on it.
const SAMPLE: Book[] = [
  {
    id: 'seed-personas-desconocidas',
    title: 'Personas Desconocidas',
    author: 'John Katzenbach',
    totalPages: 552,
    pagesRead: 320,
    updatedAt: new Date().toISOString(),
  },
]

export const localStore: BookStore = {
  async load() {
    const raw = localStorage.getItem(BOOKS_KEY)
    let books: Book[]
    if (raw === null) {
      // No stored list. A device that has a reading log opened the app before
      // v0.5.0 and was showing the unsaved sample: keep it as a normal book.
      // A device with no log is a new install and starts empty.
      books = localStorage.getItem(LOG_KEY) === null ? [] : SAMPLE
    } else {
      try {
        books = JSON.parse(raw) as Book[]
      } catch {
        // Leave the unreadable data in place; nothing is written over it here.
        return []
      }
    }

    const migrate = localStorage.getItem(SCHEMA_KEY) !== SCHEMA
    if (migrate) {
      // Books already at their last page were shown as finished before
      // completion needed confirming; they stay finished.
      books = books.map((b) =>
        atLastPage(b) && !b.completedAt ? { ...b, completedAt: b.updatedAt } : b,
      )
      localStorage.setItem(SCHEMA_KEY, SCHEMA)
    }
    // Storing the list on first load means the sample check above runs once.
    if (migrate || raw === null) localStorage.setItem(BOOKS_KEY, JSON.stringify(books))
    return books
  },
  async save(books) {
    localStorage.setItem(BOOKS_KEY, JSON.stringify(books))
  },
  async loadLog() {
    const raw = localStorage.getItem(LOG_KEY)
    if (raw === null) return null
    try {
      return JSON.parse(raw) as LogEntry[]
    } catch {
      return []
    }
  },
  async saveLog(log) {
    localStorage.setItem(LOG_KEY, JSON.stringify(log))
  },
}

/** True when every page of the book has been read. */
export const atLastPage = (book: Pick<Book, 'totalPages' | 'pagesRead'>) =>
  book.totalPages > 0 && book.pagesRead >= book.totalPages

/**
 * Log entries for every book whose pages read differ between two versions of
 * the list. A book missing from `next` produces nothing: erasing a book keeps
 * its past entries and adds none.
 */
export function diffLog(
  prev: Book[],
  next: Book[],
  /** When the pages count for; now, unless the user picked a reading day. */
  date: string = new Date().toISOString(),
): LogEntry[] {
  const before = new Map(prev.map((b) => [b.id, b.pagesRead]))
  return next.flatMap((book) => {
    const pages = book.pagesRead - (before.get(book.id) ?? 0)
    return pages === 0 ? [] : [{ bookId: book.id, date, pages }]
  })
}

/**
 * The first log for books stored before logging existed: each book's pages go
 * on the date the book was last updated.
 */
export function initialLog(books: Book[]): LogEntry[] {
  return books
    .filter((b) => b.pagesRead > 0)
    .map((b) => ({ bookId: b.id, date: b.updatedAt, pages: b.pagesRead }))
}
