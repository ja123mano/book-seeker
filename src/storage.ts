export interface Book {
  id: string
  title: string
  author: string
  totalPages: number
  pagesRead: number
  updatedAt: string
  /** Cover image URL from Google Books (https, contains `zoom=1`). */
  cover?: string
  /** Set while the book sits in the trash; absent on active books. */
  deletedAt?: string
}

/** One change to a book's pages read. The metrics charts are built from these. */
export interface LogEntry {
  bookId: string
  /** ISO timestamp of when the change was entered in the app. */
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

// First-run data, taken from the original "Libros leídos" spreadsheet.
const SEED: Book[] = [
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
    if (raw === null) return SEED
    try {
      return JSON.parse(raw) as Book[]
    } catch {
      return []
    }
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

/**
 * Log entries for every book whose pages read differ between two versions of
 * the list. A book missing from `next` produces nothing: erasing a book keeps
 * its past entries and adds none.
 */
export function diffLog(prev: Book[], next: Book[]): LogEntry[] {
  const before = new Map(prev.map((b) => [b.id, b.pagesRead]))
  const date = new Date().toISOString()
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
