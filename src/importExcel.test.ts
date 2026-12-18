import { readSheet } from 'read-excel-file/universal'
import { describe, expect, it } from 'vitest'
import { buildExcel } from './exportExcel'
import { mergeImport, rowsToBooks, type Cell } from './importExcel'
import type { Book } from './storage'

const book = (over: Partial<Book> = {}): Book => ({
  id: 'a',
  title: 'Dune',
  author: 'Frank Herbert',
  totalPages: 600,
  pagesRead: 100,
  updatedAt: '2026-01-01T10:00:00.000Z',
  ...over,
})

describe('rowsToBooks', () => {
  it('finds columns by Spanish headers in any order', () => {
    const rows: Cell[][] = [
      ['Autor', 'Páginas leídas', 'Título', 'Páginas totales', 'Porcentaje'],
      ['John Katzenbach', 320, ' Personas Desconocidas ', 552, 0.58],
    ]
    expect(rowsToBooks(rows)).toEqual([
      { title: 'Personas Desconocidas', author: 'John Katzenbach', totalPages: 552, pagesRead: 320 },
    ])
  })

  it('finds columns by English headers', () => {
    const rows: Cell[][] = [
      ['Title', 'Author', 'Total pages', 'Pages read'],
      ['Dune', 'Frank Herbert', 600, 100],
    ]
    expect(rowsToBooks(rows)[0]).toEqual({ title: 'Dune', author: 'Frank Herbert', totalPages: 600, pagesRead: 100 })
  })

  it('assumes columns A to D when there is no header row', () => {
    expect(rowsToBooks([['Dune', 'Frank Herbert', 600, 100]])).toHaveLength(1)
  })

  it('caps pages read at the total, reads numbers typed as text, skips untitled rows', () => {
    const rows: Cell[][] = [
      ['Title', 'Author', 'Total pages', 'Pages read'],
      ['Short', null, '120', 500],
      ['', 'Nobody', 10, 1],
      ['No total', 'X', null, 30],
    ]
    expect(rowsToBooks(rows)).toEqual([
      { title: 'Short', author: '', totalPages: 120, pagesRead: 120 },
      { title: 'No total', author: 'X', totalPages: 0, pagesRead: 30 },
    ])
    expect(rowsToBooks([])).toEqual([])
  })
})

describe('mergeImport', () => {
  it('updates a book with the same title and author, ignoring case and accents', () => {
    const { next, added, updated } = mergeImport(
      [book()],
      [{ title: 'DUNE', author: 'frank herbert', totalPages: 600, pagesRead: 250 }],
    )
    expect([added, updated]).toEqual([0, 1])
    expect(next).toHaveLength(1)
    expect(next[0]).toMatchObject({ id: 'a', pagesRead: 250 })
  })

  it('adds other rows as new books and removes nothing', () => {
    const { next, added, updated } = mergeImport(
      [book()],
      [{ title: 'Emma', author: 'Jane Austen', totalPages: 400, pagesRead: 0 }],
    )
    expect([added, updated]).toEqual([1, 0])
    expect(next.map((b) => b.title)).toEqual(['Dune', 'Emma'])
  })

  it('takes an updated book out of the trash', () => {
    const { next } = mergeImport(
      [book({ deletedAt: '2026-02-01T00:00:00.000Z' })],
      [{ title: 'Dune', author: 'Frank Herbert', totalPages: 600, pagesRead: 100 }],
    )
    expect('deletedAt' in next[0]).toBe(false)
  })
})

describe('Excel export', () => {
  it('writes a file the import reads back unchanged, in either language', async () => {
    const books = [book(), book({ id: 'b', title: 'Sin autor', author: '', totalPages: 80, pagesRead: 80 })]
    const headerSets: [string, string, string, string, string][] = [
      ['Título', 'Autor', 'Páginas totales', 'Páginas leídas', 'Género'],
      ['Title', 'Author', 'Total pages', 'Pages read', 'Genre'],
    ]
    for (const headers of headerSets) {
      const blob = await buildExcel(books, headers, (genre) => genre)
      const rows: Cell[][] = await readSheet(blob)
      expect(rows[0]).toEqual(headers)
      const imported = rowsToBooks(rows)
      expect(imported).toEqual(
        books.map(({ title, author, totalPages, pagesRead }) => ({ title, author, totalPages, pagesRead })),
      )
      const { next, added, updated } = mergeImport(books, imported)
      expect([added, updated]).toEqual([0, 2])
      expect(next.map(({ updatedAt: _updatedAt, ...rest }) => rest)).toEqual(
        books.map(({ updatedAt: _updatedAt, ...rest }) => rest),
      )
    }
  })
})
