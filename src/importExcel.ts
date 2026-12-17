import type { Book } from './storage'

export type ImportedRow = Pick<Book, 'title' | 'author' | 'totalPages' | 'pagesRead'>

export type Cell = string | number | boolean | Date | null

/** Lowercase, no accents, trimmed: "Título " and "titulo" compare equal. */
const norm = (value: unknown) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

// Header keywords per field, Spanish and English, already normalized.
const HEADER_KEYWORDS: [keyof ImportedRow, string[]][] = [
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
function mapHeaders(header: Cell[]): Record<keyof ImportedRow, number> | null {
  const used = new Set<number>()
  const columns: Partial<Record<keyof ImportedRow, number>> = {}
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
  }
}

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
  const columns = mapped ?? { title: 0, author: 1, totalPages: 2, pagesRead: 3 }
  const dataRows = mapped ? rows.slice(1) : rows

  return dataRows
    .map((row) => {
      const totalPages = toInt(row[columns.totalPages] ?? null)
      const pagesRead = toInt(row[columns.pagesRead] ?? null)
      return {
        title: String(row[columns.title] ?? '').trim(),
        author: String(row[columns.author] ?? '').trim(),
        totalPages,
        pagesRead: totalPages > 0 ? Math.min(pagesRead, totalPages) : pagesRead,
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
