import { afterEach, describe, expect, it, vi } from 'vitest'
import { completionDate, daysTaken } from './completion'
import { diffLog, type Book, type LogEntry } from './storage'

const entry = (bookId: string, date: Date, pages = 10): LogEntry => ({
  bookId,
  date: date.toISOString(),
  pages,
})

const NOW = new Date(2026, 5, 15, 14, 30)

describe('completionDate', () => {
  it('is now when the book has no entry', () => {
    expect(completionDate([], 'a', NOW).getTime()).toBe(NOW.getTime())
    expect(completionDate([entry('b', new Date(2026, 5, 1))], 'a', NOW).getTime()).toBe(NOW.getTime())
  })

  it('is the date of the only entry', () => {
    const date = new Date(2026, 5, 10, 21, 5)
    expect(completionDate([entry('a', date)], 'a', NOW).getTime()).toBe(date.getTime())
  })

  it('takes the latest entry by position, not by date', () => {
    // The last pages were logged for an earlier reading day: that is the finish day.
    const log = [
      entry('a', new Date(2026, 5, 10, 12)),
      entry('a', new Date(2026, 5, 12, 12)),
      entry('a', new Date(2026, 5, 5, 12)),
    ]
    expect(completionDate(log, 'a', NOW).getTime()).toBe(new Date(2026, 5, 5, 12).getTime())
  })

  it('ignores the entries of other books, even later ones', () => {
    const log = [
      entry('a', new Date(2026, 5, 3, 12)),
      entry('b', new Date(2026, 5, 9, 12)),
      entry('b', new Date(2026, 5, 14, 12)),
    ]
    expect(completionDate(log, 'a', NOW).getTime()).toBe(new Date(2026, 5, 3, 12).getTime())
  })

  it('counts a removal entry as the latest entry too', () => {
    const log = [entry('a', new Date(2026, 5, 3, 12)), entry('a', new Date(2026, 5, 4, 12), -5)]
    expect(completionDate(log, 'a', NOW).getTime()).toBe(new Date(2026, 5, 4, 12).getTime())
  })

  it('is now when the latest entry is dated after now', () => {
    const log = [entry('a', new Date(2026, 5, 10, 12)), entry('a', new Date(2026, 5, 16, 12))]
    expect(completionDate(log, 'a', NOW).getTime()).toBe(NOW.getTime())
  })

  it('keeps an entry dated exactly now', () => {
    const log = [entry('a', new Date(NOW.getTime()))]
    expect(completionDate(log, 'a', NOW).getTime()).toBe(NOW.getTime())
  })

  it('a later-position entry in the future wins over an earlier one in the past', () => {
    const log = [entry('a', new Date(2026, 5, 1, 12)), entry('a', new Date(2026, 5, 20, 12))]
    expect(completionDate(log, 'a', NOW).getTime()).toBe(NOW.getTime())
  })
})

describe('daysTaken', () => {
  it('is 1 for a book started and finished on the same day', () => {
    const log = [entry('a', new Date(2026, 5, 10, 8)), entry('a', new Date(2026, 5, 10, 22))]
    expect(daysTaken(log, 'a', new Date(2026, 5, 10, 23))).toBe(1)
  })

  it('counts both the first and the last day', () => {
    const log = [entry('a', new Date(2026, 5, 10, 22))]
    expect(daysTaken(log, 'a', new Date(2026, 5, 12, 1))).toBe(3)
    expect(daysTaken(log, 'a', new Date(2026, 5, 11, 0, 0))).toBe(2)
  })

  it('uses the earliest entry whatever its position', () => {
    const log = [entry('a', new Date(2026, 5, 12)), entry('a', new Date(2026, 5, 8)), entry('a', new Date(2026, 5, 11))]
    expect(daysTaken(log, 'a', new Date(2026, 5, 12, 20))).toBe(5)
  })

  it('ignores other books', () => {
    const log = [entry('b', new Date(2026, 5, 1)), entry('a', new Date(2026, 5, 10))]
    expect(daysTaken(log, 'a', new Date(2026, 5, 10, 9))).toBe(1)
  })

  it('crosses month, year and leap days', () => {
    expect(daysTaken([entry('a', new Date(2026, 0, 30, 12))], 'a', new Date(2026, 1, 2, 12))).toBe(4)
    expect(daysTaken([entry('a', new Date(2025, 11, 31, 12))], 'a', new Date(2026, 0, 1, 12))).toBe(2)
    expect(daysTaken([entry('a', new Date(2028, 1, 28, 12))], 'a', new Date(2028, 2, 1, 12))).toBe(3)
  })

  it('is 1 with no entry, and never less than 1', () => {
    expect(daysTaken([], 'a', NOW)).toBe(1)
    expect(daysTaken([entry('a', new Date(2026, 5, 20))], 'a', NOW)).toBe(1)
  })

  it('works together with completionDate for a finish logged for an earlier day', () => {
    const log = [entry('a', new Date(2026, 5, 1, 12)), entry('a', new Date(2026, 5, 4, 12))]
    expect(daysTaken(log, 'a', completionDate(log, 'a', NOW))).toBe(4)
  })
})

describe('diffLog with a reading day', () => {
  const book = (over: Partial<Book> = {}): Book => ({
    id: 'a',
    title: 'A',
    author: '',
    totalPages: 100,
    pagesRead: 0,
    updatedAt: '2026-01-01T10:00:00.000Z',
    ...over,
  })

  afterEach(() => vi.useRealTimers())

  it('gives every entry the date it is passed', () => {
    const date = new Date(2026, 5, 1, 12).toISOString()
    const prev = [book({ id: 'a', pagesRead: 10 }), book({ id: 'b', pagesRead: 50 }), book({ id: 'd', pagesRead: 9 })]
    const next = [
      book({ id: 'a', pagesRead: 25 }),
      book({ id: 'b', pagesRead: 40 }),
      book({ id: 'c', pagesRead: 7 }),
      book({ id: 'd', pagesRead: 9 }),
    ]
    expect(diffLog(prev, next, date)).toEqual([
      { bookId: 'a', date, pages: 15 },
      { bookId: 'b', date, pages: -10 },
      { bookId: 'c', date, pages: 7 },
    ])
  })

  it('uses the current time without a date', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-15T10:00:00.000Z'))
    const log = diffLog([book({ pagesRead: 1 })], [book({ pagesRead: 4 })])
    expect(log).toEqual([{ bookId: 'a', date: '2026-06-15T10:00:00.000Z', pages: 3 }])
  })

  it('does not use the current time when a date is passed', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-15T10:00:00.000Z'))
    const log = diffLog([book()], [book({ pagesRead: 4 })], '2026-06-01T12:00:00.000Z')
    expect(log[0].date).toBe('2026-06-01T12:00:00.000Z')
  })

  it('adds nothing for a book missing from the next list or unchanged', () => {
    const date = '2026-06-01T12:00:00.000Z'
    expect(diffLog([book({ pagesRead: 5 })], [], date)).toEqual([])
    expect(diffLog([book({ pagesRead: 5 })], [book({ pagesRead: 5 })], date)).toEqual([])
  })
})
