import { beforeEach, describe, expect, it, vi } from 'vitest'
import { atLastPage, diffLog, initialLog, localStore, type Book } from './storage'

const book = (over: Partial<Book> = {}): Book => ({
  id: 'a',
  title: 'A',
  author: '',
  totalPages: 100,
  pagesRead: 0,
  updatedAt: '2026-01-01T10:00:00.000Z',
  ...over,
})

const BOOKS = 'book-seeker:books:v1'
const LOG = 'book-seeker:log:v1'

beforeEach(() => {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  })
})

describe('diffLog', () => {
  it('logs the pages added, removed and brought by a new book', () => {
    const prev = [book({ id: 'a', pagesRead: 10 }), book({ id: 'b', pagesRead: 50 })]
    const next = [
      book({ id: 'a', pagesRead: 25 }),
      book({ id: 'b', pagesRead: 40 }),
      book({ id: 'c', pagesRead: 7 }),
    ]
    expect(diffLog(prev, next).map((e) => [e.bookId, e.pages])).toEqual([
      ['a', 15],
      ['b', -10],
      ['c', 7],
    ])
  })

  it('logs nothing for unchanged or erased books', () => {
    const prev = [book({ id: 'a', pagesRead: 10 }), book({ id: 'b', pagesRead: 50 })]
    expect(diffLog(prev, [book({ id: 'a', pagesRead: 10 })])).toEqual([])
  })
})

describe('initialLog', () => {
  it('gives each book with pages one entry on its last update', () => {
    const books = [book({ id: 'a', pagesRead: 30 }), book({ id: 'b' })]
    expect(initialLog(books)).toEqual([{ bookId: 'a', date: '2026-01-01T10:00:00.000Z', pages: 30 }])
  })
})

describe('atLastPage', () => {
  it('needs a page count and every page read', () => {
    expect(atLastPage(book({ pagesRead: 100 }))).toBe(true)
    expect(atLastPage(book({ pagesRead: 99 }))).toBe(false)
    expect(atLastPage(book({ totalPages: 0, pagesRead: 0 }))).toBe(false)
  })
})

describe('localStore.load', () => {
  it('starts a new install with an empty list, and stores it', async () => {
    expect(await localStore.load()).toEqual([])
    expect(localStorage.getItem(BOOKS)).toBe('[]')
    // The reading log appears right after first load; the list must stay empty.
    localStorage.setItem(LOG, '[]')
    expect(await localStore.load()).toEqual([])
  })

  it('keeps the sample book on a device that was still showing it unsaved', async () => {
    localStorage.setItem(LOG, '[]')
    const books = await localStore.load()
    expect(books.map((b) => b.title)).toEqual(['Personas Desconocidas'])
    expect(JSON.parse(localStorage.getItem(BOOKS)!)).toHaveLength(1)
  })

  it('marks books already at their last page as finished, once', async () => {
    const done = book({ id: 'done', pagesRead: 100 })
    localStorage.setItem(BOOKS, JSON.stringify([done, book({ id: 'half', pagesRead: 50 })]))
    const first = await localStore.load()
    expect(first.map((b) => b.completedAt)).toEqual([done.updatedAt, undefined])

    // A book that reaches its last page later waits for the user to confirm.
    localStorage.setItem(BOOKS, JSON.stringify([book({ id: 'later', pagesRead: 100 })]))
    expect((await localStore.load())[0].completedAt).toBeUndefined()
  })

  it('returns no books, and overwrites nothing, when the stored list is unreadable', async () => {
    localStorage.setItem(BOOKS, '{broken')
    expect(await localStore.load()).toEqual([])
    expect(localStorage.getItem(BOOKS)).toBe('{broken')
  })
})
