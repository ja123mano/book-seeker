// Dummy data for the browser tests and for trying the app by hand.
//
// Every date is counted back from `now`, so the charts always have pages in
// "today", "last 7 days" and so on. The numbers are chosen so that each new
// feature has something to show: books in progress, finished, waiting to be
// confirmed, not started and in the trash; a cover; a day with pages removed;
// books with and without a genre; a daily and a yearly reading goal.
//
// This file must stay free of imports: the tests load it through Playwright
// and `npm run dummy-data` runs it with plain Node.

export interface DummyBook {
  id: string
  title: string
  author: string
  totalPages: number
  pagesRead: number
  updatedAt: string
  cover?: string
  /** A genre key from src/profile.ts. Two books have none. */
  genre?: string
  completedAt?: string
  deletedAt?: string
}

export interface DummyLogEntry {
  bookId: string
  date: string
  pages: number
}

export interface DummyData {
  books: DummyBook[]
  log: DummyLogEntry[]
  profile: {
    name: string
    genres: string[]
    authors: string[]
    goals: { pagesPerDay?: number; booksPerYear?: number }
  }
  settings: { language?: 'en' | 'es'; theme?: string; fontSize?: string }
}

/** Reading sessions per book: [days ago, pages]. Their sum is the book's pages read. */
const SESSIONS: Record<string, [daysAgo: number, pages: number][]> = {
  personas: [[6, 100], [4, 90], [2, 80], [0, 82]],
  cien: [[70, 150], [55, 171], [40, 150]],
  dune: [[230, 200], [215, 212], [200, 200]],
  viento: [[12, 200], [8, 250], [3, 150], [1, 62]],
  rayuela: [[20, 150], [18, -30]],
  orwell: [[420, 326]],
}

export function dummyData(now: Date, settings: DummyData['settings'] = {}): DummyData {
  /** Noon, local time, that many days ago. Today's session is "now" itself. */
  const daysAgo = (days: number) =>
    days === 0
      ? now.toISOString()
      : new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, 12).toISOString()
  const pagesRead = (key: string) => (SESSIONS[key] ?? []).reduce((sum, [, pages]) => sum + pages, 0)
  const lastRead = (key: string) => daysAgo(Math.min(...SESSIONS[key].map(([days]) => days)))

  const books: DummyBook[] = [
    {
      // In progress, with a cover.
      id: 'dummy-personas',
      title: 'Personas desconocidas',
      author: 'John Katzenbach',
      totalPages: 552,
      pagesRead: pagesRead('personas'),
      updatedAt: lastRead('personas'),
      cover: 'https://books.google.com/books/content?id=nTyADQAAQBAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api',
      genre: 'thriller',
    },
    {
      // Finished and confirmed.
      id: 'dummy-cien',
      title: 'Cien años de soledad',
      author: 'Gabriel García Márquez',
      totalPages: 471,
      pagesRead: pagesRead('cien'),
      updatedAt: lastRead('cien'),
      genre: 'classics',
      completedAt: daysAgo(40),
    },
    {
      id: 'dummy-dune',
      title: 'Dune',
      author: 'Frank Herbert',
      totalPages: 612,
      pagesRead: pagesRead('dune'),
      updatedAt: lastRead('dune'),
      genre: 'scienceFiction',
      completedAt: daysAgo(200),
    },
    {
      // At its last page, started 12 days ago, not confirmed yet.
      id: 'dummy-viento',
      title: 'El nombre del viento',
      author: 'Patrick Rothfuss',
      totalPages: 662,
      pagesRead: pagesRead('viento'),
      updatedAt: lastRead('viento'),
      genre: 'fantasy',
    },
    {
      // Not started, and without a genre.
      id: 'dummy-sapiens',
      title: 'Sapiens',
      author: 'Yuval Noah Harari',
      totalPages: 496,
      pagesRead: 0,
      updatedAt: daysAgo(2),
    },
    {
      // In the trash, half read, without a genre. One of its sessions removed pages.
      id: 'dummy-rayuela',
      title: 'Rayuela',
      author: 'Julio Cortázar',
      totalPages: 600,
      pagesRead: pagesRead('rayuela'),
      updatedAt: lastRead('rayuela'),
      deletedAt: daysAgo(5),
    },
    {
      // In the trash, finished more than a year ago.
      id: 'dummy-1984',
      title: '1984',
      author: 'George Orwell',
      totalPages: 326,
      pagesRead: pagesRead('orwell'),
      updatedAt: lastRead('orwell'),
      genre: 'scienceFiction',
      completedAt: daysAgo(400),
      deletedAt: daysAgo(30),
    },
  ]

  const ids: Record<string, string> = {
    personas: 'dummy-personas',
    cien: 'dummy-cien',
    dune: 'dummy-dune',
    viento: 'dummy-viento',
    rayuela: 'dummy-rayuela',
    orwell: 'dummy-1984',
  }
  const log = Object.entries(SESSIONS)
    .flatMap(([key, sessions]) =>
      sessions.map(([days, pages]) => ({ bookId: ids[key], date: daysAgo(days), pages })),
    )
    .sort((a, b) => a.date.localeCompare(b.date))

  return {
    books,
    log,
    profile: {
      name: 'Ana',
      genres: ['fantasy', 'scienceFiction', 'mystery'],
      authors: ['Frank Herbert', 'Gabriel García Márquez'],
      // Today's 82 pages meet the daily goal.
      goals: { pagesPerDay: 30, booksPerYear: 12 },
    },
    settings,
  }
}

/** What the dummy data should add up to, for the tests to check against. */
export const EXPECTED = {
  books: 5,
  finished: 2,
  inTrash: 2,
  logEntries: 17,
  /** Pages read of the books in the list (the trash does not count). */
  pagesRead: 2097,
  /** Chart totals per period, from the sessions above. */
  today: 82,
  week: 564,
  month: 1134,
  year: 2217,
  allTime: 2543,
  /**
   * "El nombre del viento": first session 12 days ago, last page logged
   * yesterday. A book is finished on the day its last page was logged, so
   * confirming it today still gives 12 days.
   */
  vientoDays: 12,
}

/** The dummy data as a backup file's contents (see src/backup.ts for the layout). */
export function dummyBackup(now: Date, settings: DummyData['settings'] = {}) {
  return {
    app: 'book-seeker',
    format: 1,
    appVersion: '0.6.0',
    exportedAt: now.toISOString(),
    ...dummyData(now, settings),
  }
}

/**
 * Rows of a spreadsheet like the original "Libros leídos" sheet, extra columns
 * included. Imported over the dummy data, it brings 2 new books and updates 3:
 * more pages for one, fewer for a finished one (which stops being finished),
 * and new pages for one in the trash (which comes back to the list).
 */
export const DUMMY_EXCEL_ROWS: (string | number)[][] = [
  ['Título', 'Autor', 'Páginas totales', 'Páginas leídas', 'Porcentaje', 'Progreso'],
  ['Personas desconocidas', 'John Katzenbach', 552, 400, 0.7246, '███████░░░'],
  ['Rayuela', 'Julio Cortázar', 600, 200, 0.3333, '███░░░░░░░'],
  ['La sombra del viento', 'Carlos Ruiz Zafón', 576, 576, 1, '██████████'],
  ['Ficciones', 'Jorge Luis Borges', 174, 0, 0, '░░░░░░░░░░'],
  ['DUNE', 'frank herbert', 612, 300, 0.4902, '█████░░░░░'],
]

/** What the list adds up to after importing DUMMY_EXCEL_ROWS over the dummy data. */
export const EXPECTED_AFTER_IMPORT = { added: 2, updated: 3, books: 8, finished: 1, inTrash: 1, pagesRead: 2609 }
