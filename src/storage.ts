export interface Book {
  id: string
  title: string
  author: string
  totalPages: number
  pagesRead: number
  updatedAt: string
  /** Set while the book sits in the trash; absent on active books. */
  deletedAt?: string
}

/**
 * Storage boundary. The UI only talks to this interface, so the backing store
 * can be swapped later (Google Sheets sync, Capacitor native storage) without
 * touching components.
 */
export interface BookStore {
  load(): Promise<Book[]>
  save(books: Book[]): Promise<void>
}

const KEY = 'book-seeker:books:v1'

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
    const raw = localStorage.getItem(KEY)
    if (raw === null) return SEED
    try {
      return JSON.parse(raw) as Book[]
    } catch {
      return []
    }
  },
  async save(books) {
    localStorage.setItem(KEY, JSON.stringify(books))
  },
}
