import { describe, expect, it } from 'vitest'
import { buildBackup, parseBackup } from './backup'
import type { Book } from './storage'

const book = (over: Partial<Book> = {}): Book => ({
  id: 'a',
  title: 'Dune',
  author: 'Frank Herbert',
  totalPages: 600,
  pagesRead: 600,
  updatedAt: '2026-01-01T10:00:00.000Z',
  ...over,
})

const data = {
  books: [
    book({ completedAt: '2026-01-05T10:00:00.000Z', cover: 'https://books.google.com/books/content?id=a&zoom=1' }),
    book({ id: 'b', title: 'Emma', pagesRead: 10, deletedAt: '2026-02-01T00:00:00.000Z' }),
  ],
  log: [{ bookId: 'a', date: '2026-01-01T10:00:00.000Z', pages: 600 }],
  profile: { name: 'Ana', genres: ['fantasy' as const], authors: ['Frank Herbert'], goals: {} },
  settings: { theme: 'blue' as const, language: 'es' as const },
}
const now = new Date('2026-03-01T12:00:00.000Z')

describe('backup', () => {
  it('restores exactly what was saved', () => {
    const backup = buildBackup(data, '0.5.0', now)
    expect(parseBackup(JSON.stringify(backup))).toEqual(backup)
    expect(backup).toMatchObject({ app: 'book-seeker', format: 1, exportedAt: now.toISOString() })
  })

  it('rejects files that are not a Book Seeker backup', () => {
    expect(parseBackup('not json')).toBeNull()
    expect(parseBackup('[]')).toBeNull()
    expect(parseBackup(JSON.stringify({ books: [] }))).toBeNull()
    expect(parseBackup(JSON.stringify({ app: 'book-seeker', format: 2, books: [] }))).toBeNull()
    expect(parseBackup(JSON.stringify({ app: 'book-seeker', format: 1 }))).toBeNull()
  })

  it('leaves out invalid entries and repairs bad values', () => {
    const backup = parseBackup(
      JSON.stringify({
        app: 'book-seeker',
        format: 1,
        books: [
          { id: 'ok', title: 'Ok', totalPages: 100, pagesRead: 500, cover: 'http://insecure.example/x.jpg' },
          { id: 'ok', title: 'Same id again', totalPages: 1, pagesRead: 1 },
          { title: 'No id' },
          'junk',
          // Marked finished but not at its last page: the mark does not survive.
          { id: 'stale', title: 'Stale', totalPages: 100, pagesRead: 40, completedAt: '2026-01-05T10:00:00.000Z' },
        ],
        log: [{ bookId: 'ok', date: 'never', pages: 5 }, { bookId: 'ok', date: '2026-01-01T00:00:00.000Z', pages: 5 }, 7],
        profile: { name: 5, genres: ['fantasy', 'nonsense', 'horror', 'poetry', 'travel'], authors: 'x' },
        settings: { theme: 'neon', language: 'es', fontSize: 'large' },
      }),
    )!
    expect(backup.books.map((b) => b.id)).toEqual(['ok', 'stale'])
    expect(backup.books[0]).toMatchObject({ author: '', pagesRead: 100 })
    expect('cover' in backup.books[0]).toBe(false)
    expect('completedAt' in backup.books[1]).toBe(false)
    expect(backup.log).toEqual([{ bookId: 'ok', date: '2026-01-01T00:00:00.000Z', pages: 5 }])
    expect(backup.profile).toEqual({ name: '', genres: ['fantasy', 'horror', 'poetry'], authors: [], goals: {} })
    expect(backup.settings).toEqual({ language: 'es', fontSize: 'large' })
  })
})
