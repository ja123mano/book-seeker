import { dictionaries } from './i18n'
import { FICTION_GENRES, NONFICTION_GENRES, type Genre } from './profile'
import type { Book } from './storage'

/** `genre` is present only when the sheet names a genre the app knows. */
export type ImportedRow = Pick<Book, 'title' | 'author' | 'totalPages' | 'pagesRead' | 'genre'>

type Field = 'title' | 'author' | 'totalPages' | 'pagesRead' | 'genre'

export type Cell = string | number | boolean | Date | null

/** Lowercase, no accents, trimmed: "Título " and "titulo" compare equal. */
const norm = (value: unknown) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

// Header keywords per field, Spanish and English, already normalized.
const HEADER_KEYWORDS: [Field, string[]][] = [
  ['genre', ['genero', 'genre']],
  ['totalPages', ['total']],
  ['pagesRead', ['leid', 'read']],
  ['author', ['autor', 'author']],
  ['title', ['titulo', 'title', 'libro', 'book', 'nombre', 'name']],
]

const toInt = (cell: Cell) => {
  if (typeof cell === 'number') return Math.max(0, Math.round(cell))
  if (typeof cell === 'string') return Math.max(0, Math.round(parseFloat(cell.replace(',', '.')) || 0))
  return 0
}

/**
 * Finds which column holds each field from the header row. Returns null when
 * the first row has no recognizable title header.
 */
function mapHeaders(header: Cell[]): Record<Field, number> | null {
  const used = new Set<number>()
  const columns: Partial<Record<Field, number>> = {}
  for (const [field, keywords] of HEADER_KEYWORDS) {
    const index = header.findIndex(
      (cell, i) => !used.has(i) && keywords.some((k) => norm(cell).includes(k)),
    )
    if (index >= 0) {
      columns[field] = index
      used.add(index)
    }
  }
  if (columns.title === undefined) return null
  return {
    title: columns.title,
    author: columns.author ?? -1,
    totalPages: columns.totalPages ?? -1,
    pagesRead: columns.pagesRead ?? -1,
    genre: columns.genre ?? -1,
  }
}

// Every genre name in every language of the app, normalized, with its key.
const GENRE_BY_NAME = new Map<string, Genre>(
  Object.values(dictionaries).flatMap((t) =>
    [...FICTION_GENRES, ...NONFICTION_GENRES].map((genre) => [norm(t.genres[genre]), genre] as const),
  ),
)

/** The genre a cell names, in English or Spanish; undefined for any other text. */
export const genreFromName = (cell: unknown) => GENRE_BY_NAME.get(norm(cell))

/** Reads the first sheet of an .xlsx file into book rows. */
export async function parseExcel(file: File): Promise<ImportedRow[]> {
  // Loaded on demand so the parser is not part of the initial bundle.
  const { readSheet } = await import('read-excel-file/browser')
  return rowsToBooks(await readSheet(file))
}

/** Turns a sheet's rows into book rows. Rows with no title are left out. */
export function rowsToBooks(rows: Cell[][]): ImportedRow[] {
  if (rows.length === 0) return []

  // With no recognizable header, assume the original sheet's order: A to D.
  const mapped = mapHeaders(rows[0])
  const columns = mapped ?? { title: 0, author: 1, totalPages: 2, pagesRead: 3, genre: -1 }
  const dataRows = mapped ? rows.slice(1) : rows

  return dataRows
    .map((row) => {
      const totalPages = toInt(row[columns.totalPages] ?? null)
      const pagesRead = toInt(row[columns.pagesRead] ?? null)
      const genre = genreFromName(row[columns.genre])
      return {
        title: String(row[columns.title] ?? '').trim(),
        author: String(row[columns.author] ?? '').trim(),
        totalPages,
        pagesRead: totalPages > 0 ? Math.min(pagesRead, totalPages) : pagesRead,
        // No key at all without a known genre, so an update keeps the stored one.
        ...(genre ? { genre } : {}),
      }
    })
    .filter((row) => row.title !== '')
}

/**
 * Merges imported rows into the stored books. A row with the same title and
 * author as a stored book updates it (and takes it out of the trash); any
 * other row becomes a new book. Nothing is removed.
 */
export function mergeImport(books: Book[], rows: ImportedRow[]) {
  const key = (b: { title: string; author: string }) => `${norm(b.title)}|${norm(b.author)}`
  const next = [...books]
  const now = new Date().toISOString()
  let added = 0
  let updated = 0

  for (const row of rows) {
    const index = next.findIndex((b) => key(b) === key(row))
    if (index >= 0) {
      const { deletedAt: _deletedAt, ...kept } = next[index]
      next[index] = { ...kept, ...row, updatedAt: now }
      updated++
    } else {
      next.push({ id: crypto.randomUUID(), ...row, updatedAt: now })
      added++
    }
  }
  return { next, added, updated }
}
