import { describe, expect, it } from 'vitest'
import { awaitsCompletion, daysTaken, dropStaleCompletions, isFinished } from './completion'
import type { Book, LogEntry } from './storage'

const book = (over: Partial<Book> = {}): Book => ({
  id: 'a',
  title: 'A',
  author: '',
  totalPages: 100,
  pagesRead: 100,
  updatedAt: '2026-01-01T10:00:00.000Z',
  ...over,
})

describe('finished state', () => {
  it('is finished only once confirmed', () => {
    expect(isFinished(book())).toBe(false)
    expect(awaitsCompletion(book())).toBe(true)
    const confirmed = book({ completedAt: '2026-01-02T10:00:00.000Z' })
    expect(isFinished(confirmed)).toBe(true)
    expect(awaitsCompletion(confirmed)).toBe(false)
    expect(awaitsCompletion(book({ pagesRead: 99 }))).toBe(false)
  })
})

describe('dropStaleCompletions', () => {
  const completedAt = '2026-01-02T10:00:00.000Z'

  it('keeps the completion of a book still at its last page', () => {
    const books = [book({ completedAt })]
    expect(dropStaleCompletions(books)).toEqual(books)
  })

  it('removes it when pages read drop or the total grows', () => {
    const [lower, longer] = dropStaleCompletions([
      book({ completedAt, pagesRead: 90 }),
      book({ completedAt, totalPages: 120 }),
    ])
    expect('completedAt' in lower).toBe(false)
    expect('completedAt' in longer).toBe(false)
    expect(lower.pagesRead).toBe(90)
  })
})

describe('daysTaken', () => {
  const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h)
  const entry = (date: Date, bookId = 'a'): LogEntry => ({ bookId, date: date.toISOString(), pages: 10 })

  it('counts both the first day and the last', () => {
    const log = [entry(at(2026, 3, 5, 23)), entry(at(2026, 3, 1, 9)), entry(at(2026, 2, 1), 'other')]
    expect(daysTaken(log, 'a', at(2026, 3, 10, 1))).toBe(10)
  })

  it('is 1 for a book started and finished the same day, or with no log', () => {
    expect(daysTaken([entry(at(2026, 3, 1, 8))], 'a', at(2026, 3, 1, 22))).toBe(1)
    expect(daysTaken([], 'a', at(2026, 3, 1))).toBe(1)
  })
})
