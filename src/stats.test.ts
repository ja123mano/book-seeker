import { describe, expect, it } from 'vitest'
import { pagesInPeriod, rangePeriod } from './metrics'
import {
  addDays,
  buildCalendar,
  dayKey,
  daysGoalMet,
  finishedBuckets,
  finishedInYear,
  finishedPerGenre,
  pagesByDay,
  pagesOnDay,
  pagesPerBook,
  pagesPerGenre,
  readingStreaks,
  startOfDay,
} from './stats'
import type { Book, LogEntry } from './storage'

const book = (over: Partial<Book> = {}): Book => ({
  id: 'a',
  title: 'Dune',
  author: '',
  totalPages: 600,
  pagesRead: 0,
  updatedAt: '2026-01-01T10:00:00.000Z',
  ...over,
})

/** A log entry at a local date and hour; the month is 1 to 12 here. */
const entry = (y: number, month: number, d: number, pages: number, bookId = 'a', h = 12): LogEntry => ({
  bookId,
  date: new Date(y, month - 1, d, h).toISOString(),
  pages,
})

// Monday 15 June 2026, in the afternoon.
const NOW = new Date(2026, 5, 15, 14, 30)

describe('day helpers', () => {
  it('startOfDay drops the time', () => {
    expect(startOfDay(new Date(2026, 5, 15, 23, 59, 59)).getTime()).toBe(new Date(2026, 5, 15).getTime())
  })

  it('addDays crosses month, year and leap day ends, forwards and back', () => {
    expect(addDays(new Date(2026, 0, 31, 15), 1).getTime()).toBe(new Date(2026, 1, 1).getTime())
    expect(addDays(new Date(2025, 11, 31, 23), 1).getTime()).toBe(new Date(2026, 0, 1).getTime())
    expect(addDays(new Date(2028, 2, 1, 9), -1).getTime()).toBe(new Date(2028, 1, 29).getTime())
    expect(addDays(new Date(2026, 5, 15, 14), 0).getTime()).toBe(new Date(2026, 5, 15).getTime())
    expect(addDays(new Date(2026, 5, 15), -15).getTime()).toBe(new Date(2026, 4, 31).getTime())
  })

  it('dayKey pads month and day', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(dayKey(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31')
  })

  it('pagesByDay sums the net pages of each local day', () => {
    const log = [
      entry(2026, 6, 10, 30),
      entry(2026, 6, 10, -5, 'b', 23),
      entry(2026, 6, 11, 7, 'a', 0),
    ]
    const days = pagesByDay(log)
    expect(days.size).toBe(2)
    expect(days.get('2026-06-10')).toBe(25)
    expect(days.get('2026-06-11')).toBe(7)
    expect(pagesByDay([]).size).toBe(0)
  })

  it('pagesOnDay is zero for a day without entries', () => {
    const log = [entry(2026, 6, 10, 30), entry(2026, 6, 10, -5)]
    expect(pagesOnDay(log, new Date(2026, 5, 10, 8))).toBe(25)
    expect(pagesOnDay(log, new Date(2026, 5, 9))).toBe(0)
  })
})

describe('readingStreaks', () => {
  const none = { days: 0, start: null, end: null }

  it('is empty with an empty log', () => {
    expect(readingStreaks([], NOW)).toEqual({ current: none, longest: none })
  })

  it('counts a day with a single page, the smallest amount above zero', () => {
    const log = [entry(2026, 6, 13, 1), entry(2026, 6, 14, 1), entry(2026, 6, 15, 1)]
    expect(readingStreaks(log, NOW).current.days).toBe(3)
    // Ten pages added and nine removed the same day still leave one.
    const net = [entry(2026, 6, 15, 10), entry(2026, 6, 15, -9, 'a', 13)]
    expect(readingStreaks(net, NOW).current.days).toBe(1)
  })

  it('counts the run that ends today', () => {
    const log = [entry(2026, 6, 13, 5), entry(2026, 6, 14, 5), entry(2026, 6, 15, 5)]
    const { current, longest } = readingStreaks(log, NOW)
    expect(current.days).toBe(3)
    expect(current.start?.getTime()).toBe(new Date(2026, 5, 13).getTime())
    expect(current.end?.getTime()).toBe(new Date(2026, 5, 15).getTime())
    expect(longest.days).toBe(3)
    expect(longest.start?.getTime()).toBe(new Date(2026, 5, 13).getTime())
  })

  it('keeps a streak that ends yesterday as the current one', () => {
    const log = [entry(2026, 6, 12, 5), entry(2026, 6, 13, 5), entry(2026, 6, 14, 5)]
    const { current } = readingStreaks(log, NOW)
    expect(current.days).toBe(3)
    expect(current.start?.getTime()).toBe(new Date(2026, 5, 12).getTime())
    expect(current.end?.getTime()).toBe(new Date(2026, 5, 14).getTime())
  })

  it('has no current streak after a gap of one full day, but keeps the longest', () => {
    const log = [entry(2026, 6, 12, 5), entry(2026, 6, 13, 5)]
    const { current, longest } = readingStreaks(log, NOW)
    expect(current).toEqual(none)
    expect(longest.days).toBe(2)
    expect(longest.end?.getTime()).toBe(new Date(2026, 5, 13).getTime())
  })

  it('a gap of one day splits a run: today alone is a streak of 1', () => {
    const log = [entry(2026, 6, 12, 5), entry(2026, 6, 13, 5), entry(2026, 6, 15, 5)]
    const { current, longest } = readingStreaks(log, NOW)
    expect(current.days).toBe(1)
    expect(current.start?.getTime()).toBe(new Date(2026, 5, 15).getTime())
    expect(longest.days).toBe(2)
  })

  it('a day whose pages net to zero breaks the streak', () => {
    const log = [
      entry(2026, 6, 12, 5),
      entry(2026, 6, 13, 20),
      entry(2026, 6, 13, -20, 'a', 13),
      entry(2026, 6, 14, 5),
      entry(2026, 6, 15, 5),
    ]
    const { current, longest } = readingStreaks(log, NOW)
    expect(current.days).toBe(2)
    expect(current.start?.getTime()).toBe(new Date(2026, 5, 14).getTime())
    expect(longest.days).toBe(2)
    expect(longest.end?.getTime()).toBe(new Date(2026, 5, 15).getTime())
  })

  it('a day whose pages net below zero breaks the streak', () => {
    const log = [entry(2026, 6, 13, 5), entry(2026, 6, 14, -10), entry(2026, 6, 15, 5)]
    const { current } = readingStreaks(log, NOW)
    expect(current.days).toBe(1)
  })

  it('a net-zero today does not count, so the run ending yesterday is current', () => {
    const log = [
      entry(2026, 6, 13, 5),
      entry(2026, 6, 14, 5),
      entry(2026, 6, 15, 10),
      entry(2026, 6, 15, -10),
    ]
    const { current } = readingStreaks(log, NOW)
    expect(current.days).toBe(2)
    expect(current.end?.getTime()).toBe(new Date(2026, 5, 14).getTime())
  })

  it('runs across a month end', () => {
    const now = new Date(2026, 1, 1, 9)
    const log = [entry(2026, 1, 30, 5), entry(2026, 1, 31, 5), entry(2026, 2, 1, 5)]
    const { current } = readingStreaks(log, now)
    expect(current.days).toBe(3)
    expect(current.start?.getTime()).toBe(new Date(2026, 0, 30).getTime())
  })

  it('runs across a year end', () => {
    const now = new Date(2026, 0, 1, 9)
    const log = [entry(2025, 12, 30, 5), entry(2025, 12, 31, 5), entry(2026, 1, 1, 5)]
    const { current, longest } = readingStreaks(log, now)
    expect(current.days).toBe(3)
    expect(current.start?.getTime()).toBe(new Date(2025, 11, 30).getTime())
    expect(longest.days).toBe(3)
  })

  it('runs across a leap day', () => {
    const now = new Date(2028, 2, 1, 9)
    const log = [entry(2028, 2, 28, 5), entry(2028, 2, 29, 5), entry(2028, 3, 1, 5)]
    expect(readingStreaks(log, now).current.days).toBe(3)
  })

  it('uses local days: 23:59 and 00:01 are two different days', () => {
    const log = [entry(2026, 6, 14, 5, 'a', 23), entry(2026, 6, 15, 5, 'a', 0)]
    const late: LogEntry = { bookId: 'a', date: new Date(2026, 5, 14, 23, 59).toISOString(), pages: 5 }
    const early: LogEntry = { bookId: 'a', date: new Date(2026, 5, 15, 0, 1).toISOString(), pages: 5 }
    expect(readingStreaks([late, early], NOW).current.days).toBe(2)
    expect(readingStreaks(log, NOW).current.days).toBe(2)
  })

  it('an entry just before midnight yesterday is not today at 00:05', () => {
    const late: LogEntry = { bookId: 'a', date: new Date(2026, 5, 14, 23, 59).toISOString(), pages: 5 }
    const now = new Date(2026, 5, 15, 0, 5)
    const { current } = readingStreaks([late], now)
    expect(current.days).toBe(1)
    expect(current.end?.getTime()).toBe(new Date(2026, 5, 14).getTime())
  })

  it('the longest streak can differ from the current one', () => {
    const log = [
      ...[1, 2, 3, 4, 5].map((d) => entry(2026, 6, d, 5)),
      entry(2026, 6, 14, 5),
      entry(2026, 6, 15, 5),
    ]
    const { current, longest } = readingStreaks(log, NOW)
    expect(current.days).toBe(2)
    expect(longest.days).toBe(5)
    expect(longest.start?.getTime()).toBe(new Date(2026, 5, 1).getTime())
    expect(longest.end?.getTime()).toBe(new Date(2026, 5, 5).getTime())
  })

  it('of two equally long runs the longest is the later one', () => {
    const log = [
      ...[1, 2, 3].map((d) => entry(2026, 6, d, 5)),
      ...[8, 9, 10].map((d) => entry(2026, 6, d, 5)),
    ]
    const { longest } = readingStreaks(log, NOW)
    expect(longest.days).toBe(3)
    expect(longest.start?.getTime()).toBe(new Date(2026, 5, 8).getTime())
    expect(longest.end?.getTime()).toBe(new Date(2026, 5, 10).getTime())
  })

  it('a tie with the current run picks the current run', () => {
    const log = [
      ...[1, 2].map((d) => entry(2026, 6, d, 5)),
      ...[14, 15].map((d) => entry(2026, 6, d, 5)),
    ]
    const { current, longest } = readingStreaks(log, NOW)
    expect(current.days).toBe(2)
    expect(longest.start?.getTime()).toBe(new Date(2026, 5, 14).getTime())
  })

  it('ignores days after today', () => {
    const log = [entry(2026, 6, 14, 5), entry(2026, 6, 15, 5), entry(2026, 6, 16, 5), entry(2026, 6, 17, 5)]
    const { current, longest } = readingStreaks(log, NOW)
    expect(current.days).toBe(2)
    expect(longest.days).toBe(2)
    expect(readingStreaks([entry(2026, 6, 20, 5)], NOW)).toEqual({ current: none, longest: none })
  })

  it('adds up several entries of one day before judging it', () => {
    const log = [entry(2026, 6, 15, 3), entry(2026, 6, 15, -1, 'b', 15), entry(2026, 6, 15, 1, 'c', 16)]
    expect(readingStreaks(log, NOW).current.days).toBe(1)
  })
})

describe('buildCalendar', () => {
  const flat = (cal: ReturnType<typeof buildCalendar>) => cal.flat().filter((day) => day !== null)
  const MONDAY_FIRST = new Date(2025, 5, 16).getTime()

  it('has 53 weeks of seven slots, ending with the current week (now on a Monday)', () => {
    const cal = buildCalendar([], NOW)
    expect(cal).toHaveLength(53)
    expect(cal.every((week) => week.length === 7)).toBe(true)
    expect(cal[0][0]?.date.getTime()).toBe(MONDAY_FIRST)
    expect(cal[52][0]?.date.getTime()).toBe(new Date(2026, 5, 15).getTime())
    expect(cal[52].slice(1).every((day) => day === null)).toBe(true)
    expect(flat(cal)).toHaveLength(52 * 7 + 1)
  })

  it('now on a Sunday fills the whole last week', () => {
    const now = new Date(2026, 5, 21, 20)
    const cal = buildCalendar([], now)
    expect(cal[0][0]?.date.getTime()).toBe(MONDAY_FIRST)
    expect(cal[52].every((day) => day !== null)).toBe(true)
    expect(cal[52][0]?.date.getTime()).toBe(new Date(2026, 5, 15).getTime())
    expect(cal[52][6]?.date.getTime()).toBe(new Date(2026, 5, 21).getTime())
    expect(flat(cal)).toHaveLength(53 * 7)
  })

  it('the Sunday before: last week is the one starting Monday 8 June', () => {
    const now = new Date(2026, 5, 14, 8)
    const cal = buildCalendar([], now)
    expect(cal[0][0]?.date.getTime()).toBe(new Date(2025, 5, 9).getTime())
    expect(cal[52][0]?.date.getTime()).toBe(new Date(2026, 5, 8).getTime())
    expect(cal[52][6]?.date.getTime()).toBe(new Date(2026, 5, 14).getTime())
  })

  it('now midweek: days after today are null', () => {
    const now = new Date(2026, 5, 17, 10)
    const cal = buildCalendar([], now)
    expect(cal[52].map((day) => day !== null)).toEqual([true, true, true, false, false, false, false])
    expect(cal[52][2]?.date.getTime()).toBe(new Date(2026, 5, 17).getTime())
    expect(cal[0][0]?.date.getTime()).toBe(MONDAY_FIRST)
  })

  it('days are consecutive, Monday to Sunday in every column', () => {
    const cal = buildCalendar([], NOW)
    const days = flat(cal)
    for (let i = 1; i < days.length; i++) {
      expect(days[i]!.date.getTime()).toBe(addDays(days[i - 1]!.date, 1).getTime())
    }
    for (const week of cal) {
      week.forEach((day, weekday) => {
        if (day) expect(day.date.getDay()).toBe((weekday + 1) % 7)
      })
    }
  })

  it('shows an entry on the first day and leaves out the day before it', () => {
    const log = [entry(2025, 6, 16, 10), entry(2025, 6, 15, 99)]
    const cal = buildCalendar(log, NOW)
    expect(cal[0][0]).toMatchObject({ pages: 10, level: 4 })
    expect(flat(cal).reduce((sum, day) => sum + day!.pages, 0)).toBe(10)
  })

  it('pages outside the calendar do not count towards the shades', () => {
    // Were the 100 pages counted, the 50 would rank second of two: level 2.
    const log = [entry(2025, 6, 15, 100), entry(2026, 6, 1, 50)]
    const cal = buildCalendar(log, NOW)
    expect(flat(cal).find((day) => day!.pages === 50)!.level).toBe(4)
  })

  it('a single reading day is level 4; days without pages are level 0', () => {
    const cal = buildCalendar([entry(2026, 6, 10, 3)], NOW)
    const days = flat(cal)
    expect(days.filter((day) => day!.level === 4)).toHaveLength(1)
    expect(days.filter((day) => day!.level === 0)).toHaveLength(days.length - 1)
    expect(days.find((day) => day!.pages === 3)!.date.getTime()).toBe(new Date(2026, 5, 10).getTime())
  })

  it('today shows its pages and level', () => {
    const cal = buildCalendar([entry(2026, 6, 15, 8)], NOW)
    expect(cal[52][0]).toMatchObject({ pages: 8, level: 4 })
  })

  it('five different days get levels 1, 2, 3, 4, 4', () => {
    const log = [10, 20, 30, 40, 50].map((pages, i) => entry(2026, 6, 1 + i, pages))
    const days = flat(buildCalendar(log, NOW))
    const level = (d: number) => days.find((day) => day!.date.getTime() === new Date(2026, 5, d).getTime())!.level
    expect([1, 2, 3, 4, 5].map(level)).toEqual([1, 2, 3, 4, 4])
  })

  it('eight different days: ceil(k / 2)', () => {
    const log = [1, 2, 3, 4, 5, 6, 7, 8].map((pages, i) => entry(2026, 6, 1 + i, pages))
    const days = flat(buildCalendar(log, NOW))
    const levels = [1, 2, 3, 4, 5, 6, 7, 8].map(
      (d) => days.find((day) => day!.date.getTime() === new Date(2026, 5, d).getTime())!.level,
    )
    expect(levels).toEqual([1, 1, 2, 2, 3, 3, 4, 4])
  })

  it('days with equal pages share the level of the highest rank they cover', () => {
    // 10, 10, 20, 30: both tens have k = 2 of n = 4.
    const log = [10, 10, 20, 30].map((pages, i) => entry(2026, 6, 1 + i, pages))
    const days = flat(buildCalendar(log, NOW))
    const levels = [1, 2, 3, 4].map(
      (d) => days.find((day) => day!.date.getTime() === new Date(2026, 5, d).getTime())!.level,
    )
    expect(levels).toEqual([2, 2, 3, 4])
  })

  it('every day tied for the most pages is level 4', () => {
    const log = [5, 50, 50].map((pages, i) => entry(2026, 6, 1 + i, pages))
    const days = flat(buildCalendar(log, NOW))
    expect(days.filter((day) => day!.pages === 50).map((day) => day!.level)).toEqual([4, 4])
    // 5 is k = 1 of n = 3.
    expect(days.find((day) => day!.pages === 5)!.level).toBe(2)
  })

  it('one enormous day does not make the others level 1', () => {
    const log = [1, 2, 3, 100000].map((pages, i) => entry(2026, 6, 1 + i, pages))
    const days = flat(buildCalendar(log, NOW))
    const levels = [1, 2, 3, 4].map(
      (d) => days.find((day) => day!.date.getTime() === new Date(2026, 5, d).getTime())!.level,
    )
    expect(levels).toEqual([1, 2, 3, 4])
  })

  it('a day with negative net pages is level 0 and is not ranked', () => {
    const log = [entry(2026, 6, 1, 10), entry(2026, 6, 2, 10), entry(2026, 6, 2, -30, 'b', 13), entry(2026, 6, 3, 20)]
    const days = flat(buildCalendar(log, NOW))
    const day2 = days.find((day) => day!.date.getTime() === new Date(2026, 5, 2).getTime())!
    expect(day2).toMatchObject({ pages: -20, level: 0 })
    // Only June 1 (10) and June 3 (20) are ranked: n = 2.
    const day1 = days.find((day) => day!.date.getTime() === new Date(2026, 5, 1).getTime())!
    const day3 = days.find((day) => day!.date.getTime() === new Date(2026, 5, 3).getTime())!
    expect([day1.level, day3.level]).toEqual([2, 4])
  })

  it('a day whose pages net to exactly zero is level 0', () => {
    const log = [entry(2026, 6, 1, 5), entry(2026, 6, 1, -5, 'b', 13)]
    const days = flat(buildCalendar(log, NOW))
    expect(days.filter((day) => day!.level !== 0)).toHaveLength(0)
    expect(days.find((day) => day!.date.getTime() === new Date(2026, 5, 1).getTime())!.pages).toBe(0)
  })

  it('entries after today are not shown', () => {
    const cal = buildCalendar([entry(2026, 6, 16, 40), entry(2026, 6, 15, 10)], NOW)
    expect(flat(cal).reduce((sum, day) => sum + day!.pages, 0)).toBe(10)
  })
})

describe('pagesPerBook', () => {
  // 17 May to 16 June 2026.
  const period = rangePeriod('month', NOW)
  const books = [
    book({ id: 'a', title: 'Dune' }),
    book({ id: 'b', title: 'Emma', deletedAt: '2026-06-10T00:00:00.000Z' }),
    book({ id: 'c', title: 'Alpha' }),
    book({ id: 'd', title: 'Zed' }),
  ]

  it('sums per book, most pages first, ties by title, the trash keeps its title', () => {
    const log = [
      entry(2026, 6, 3, 50, 'b'),
      entry(2026, 6, 1, 30, 'a'),
      entry(2026, 6, 2, 20, 'a'),
      entry(2026, 6, 4, 10, 'c'),
      entry(2026, 6, 5, -10, 'c'),
      entry(2026, 6, 6, 7, 'x'),
      entry(2026, 6, 7, 3, 'y'),
      entry(2026, 6, 8, -4, 'd'),
    ]
    expect(pagesPerBook(log, books, period)).toEqual([
      { id: 'a', title: 'Dune', pages: 50 },
      { id: 'b', title: 'Emma', pages: 50 },
      { id: 'd', title: 'Zed', pages: -4 },
      { id: 'erased', title: null, pages: 10 },
    ])
    expect(pagesPerBook(log, books, period).reduce((sum, row) => sum + row.pages, 0)).toBe(
      pagesInPeriod(log, period),
    )
  })

  it('ignores entries outside the period, the end being exclusive', () => {
    const log = [
      entry(2026, 5, 16, 100, 'a'),
      { bookId: 'a', date: new Date(2026, 5, 16).toISOString(), pages: 5 },
      { bookId: 'a', date: new Date(2026, 4, 17).toISOString(), pages: 1 },
      { bookId: 'a', date: new Date(2026, 4, 16, 23, 59, 59, 999).toISOString(), pages: 1000 },
    ]
    expect(pagesPerBook(log, books, period)).toEqual([{ id: 'a', title: 'Dune', pages: 1 }])
  })

  it('puts the erased row last even when it has the most pages; zero-net erased is left out', () => {
    const big = [entry(2026, 6, 1, 500, 'x'), entry(2026, 6, 2, 5, 'a')]
    expect(pagesPerBook(big, books, period)).toEqual([
      { id: 'a', title: 'Dune', pages: 5 },
      { id: 'erased', title: null, pages: 500 },
    ])
    const zero = [entry(2026, 6, 1, 5, 'x'), entry(2026, 6, 2, -5, 'y'), entry(2026, 6, 3, 2, 'a')]
    expect(pagesPerBook(zero, books, period)).toEqual([{ id: 'a', title: 'Dune', pages: 2 }])
  })

  it('leaves out a book whose pages net to zero and handles an empty log', () => {
    const log = [entry(2026, 6, 1, 9, 'a'), entry(2026, 6, 2, -9, 'a')]
    expect(pagesPerBook(log, books, period)).toEqual([])
    expect(pagesPerBook([], books, period)).toEqual([])
  })

  it('works with a period that has no start', () => {
    const log = [entry(2020, 1, 1, 8, 'a'), entry(2026, 6, 1, 2, 'a')]
    expect(pagesPerBook(log, books, rangePeriod('max', NOW))).toEqual([{ id: 'a', title: 'Dune', pages: 10 }])
  })
})

describe('pagesPerGenre', () => {
  const period = rangePeriod('month', NOW)
  const books = [
    book({ id: 'a', title: 'Dune', genre: 'fantasy' }),
    book({ id: 'b', title: 'Emma', genre: 'fantasy', deletedAt: '2026-06-10T00:00:00.000Z' }),
    book({ id: 'c', title: 'Alpha' }),
    book({ id: 'e', title: 'It', genre: 'horror' }),
  ]

  it('groups by genre, trash included; none and erased last, in that order', () => {
    const log = [
      entry(2026, 6, 1, 50, 'a'),
      entry(2026, 6, 2, 20, 'b'),
      entry(2026, 6, 3, 10, 'c'),
      entry(2026, 6, 4, 80, 'e'),
      entry(2026, 6, 5, 7, 'x'),
      entry(2026, 6, 6, 3, 'y'),
    ]
    expect(pagesPerGenre(log, books, period)).toEqual([
      { genre: 'horror', pages: 80 },
      { genre: 'fantasy', pages: 70 },
      { genre: 'none', pages: 10 },
      { genre: 'erased', pages: 10 },
    ])
  })

  it('keeps none and erased last when they have more pages', () => {
    const log = [
      entry(2026, 6, 1, 5, 'e'),
      entry(2026, 6, 2, 100, 'c'),
      entry(2026, 6, 3, 90, 'x'),
    ]
    expect(pagesPerGenre(log, books, period).map((row) => row.genre)).toEqual(['horror', 'none', 'erased'])
  })

  it('orders genres with equal pages by genre key', () => {
    const log = [entry(2026, 6, 1, 5, 'e'), entry(2026, 6, 2, 5, 'a')]
    expect(pagesPerGenre(log, books, period).map((row) => row.genre)).toEqual(['fantasy', 'horror'])
  })

  it('adds up to the total of the period', () => {
    const log = [
      entry(2026, 6, 1, 50, 'a'),
      entry(2026, 6, 2, -20, 'b'),
      entry(2026, 6, 3, 10, 'c'),
      entry(2026, 6, 4, 80, 'e'),
      entry(2026, 6, 5, 7, 'x'),
      entry(2026, 5, 1, 999, 'a'),
    ]
    const rows = pagesPerGenre(log, books, period)
    expect(rows.reduce((sum, row) => sum + row.pages, 0)).toBe(pagesInPeriod(log, period))
    expect(pagesInPeriod(log, period)).toBe(127)
  })

  it('leaves out a genre whose books net to zero', () => {
    const log = [entry(2026, 6, 1, 5, 'a'), entry(2026, 6, 2, -5, 'b'), entry(2026, 6, 3, 4, 'e')]
    expect(pagesPerGenre(log, books, period)).toEqual([{ genre: 'horror', pages: 4 }])
    expect(pagesPerGenre([], books, period)).toEqual([])
  })
})

describe('finishedPerGenre', () => {
  const done = (id: string, genre?: Book['genre'], over: Partial<Book> = {}) =>
    book({ id, title: id, ...(genre ? { genre } : {}), completedAt: '2026-03-01T10:00:00.000Z', ...over })

  it('counts finished books per genre, most first, none last', () => {
    const books = [
      done('1', 'romance'),
      done('2', 'romance'),
      done('3', 'fantasy'),
      done('4', 'fantasy'),
      done('5', 'fantasy'),
      done('6'),
      done('7'),
      done('8'),
      done('9'),
      book({ id: 'u', genre: 'horror' }),
      done('t', 'fantasy', { deletedAt: '2026-04-01T00:00:00.000Z' }),
    ]
    expect(finishedPerGenre(books)).toEqual([
      { genre: 'fantasy', books: 3 },
      { genre: 'romance', books: 2 },
      { genre: 'none', books: 4 },
    ])
  })

  it('breaks ties by genre key and is empty without finished books', () => {
    expect(finishedPerGenre([done('1', 'romance'), done('2', 'fantasy')]).map((row) => row.genre)).toEqual([
      'fantasy',
      'romance',
    ])
    expect(finishedPerGenre([])).toEqual([])
    expect(finishedPerGenre([book({ genre: 'horror' })])).toEqual([])
  })
})

describe('finishedBuckets', () => {
  const done = (id: string, completedAt: Date, over: Partial<Book> = {}) =>
    book({ id, title: id, completedAt: completedAt.toISOString(), ...over })

  describe('year', () => {
    it('has 12 monthly buckets ending this month', () => {
      const buckets = finishedBuckets([], 'year', NOW, 'en')
      expect(buckets).toHaveLength(12)
      expect(buckets[0].start.getTime()).toBe(new Date(2025, 6, 1).getTime())
      expect(buckets[11].start.getTime()).toBe(new Date(2026, 5, 1).getTime())
      expect(buckets.every((bucket) => bucket.pages === 0)).toBe(true)
      expect(buckets[11].label).toBe('June 2026')
      expect(buckets[11].tick).toBe('Jun')
      expect(buckets[10].tick).toBe('')
      expect(buckets[9].tick).toBe('Apr')
    })

    it('puts each book in the month of its completion', () => {
      const books = [
        done('a', new Date(2025, 6, 1)),
        done('b', new Date(2025, 5, 30, 23, 59)),
        done('c', new Date(2025, 11, 31, 23, 59)),
        done('d', new Date(2026, 0, 1)),
        done('e', new Date(2026, 0, 31, 12)),
        done('f', new Date(2026, 5, 1)),
        done('g', new Date(2026, 5, 15, 14, 30)),
        done('h', new Date(2026, 5, 16)),
        done('t', new Date(2026, 5, 2), { deletedAt: '2026-06-03T00:00:00.000Z' }),
        book({ id: 'u' }),
      ]
      const counts = finishedBuckets(books, 'year', NOW, 'en').map((bucket) => bucket.pages)
      // Jul 2025 = 1; Dec 2025 = 1 (index 5); Jan 2026 = 2 (index 6); Jun 2026 = 2.
      expect(counts).toEqual([1, 0, 0, 0, 0, 1, 2, 0, 0, 0, 0, 2])
    })

    it('labels months in Spanish', () => {
      const buckets = finishedBuckets([], 'year', NOW, 'es')
      expect(buckets[11].tick.toLowerCase()).toContain('jun')
      expect(buckets[11].label.toLowerCase()).toContain('junio')
      expect(buckets[11].label).toContain('2026')
    })

    it('crosses the year end when now is in January', () => {
      const now = new Date(2026, 0, 10)
      const buckets = finishedBuckets([done('a', new Date(2025, 1, 5))], 'year', now, 'en')
      expect(buckets[0].start.getTime()).toBe(new Date(2025, 1, 1).getTime())
      expect(buckets[11].start.getTime()).toBe(new Date(2026, 0, 1).getTime())
      expect(buckets[0].pages).toBe(1)
    })
  })

  describe('all', () => {
    it('is just this year when nothing is finished', () => {
      const buckets = finishedBuckets([book()], 'all', NOW, 'en')
      expect(buckets).toHaveLength(1)
      expect(buckets[0].label).toBe('2026')
      expect(buckets[0].start.getTime()).toBe(new Date(2026, 0, 1).getTime())
      expect(buckets[0].pages).toBe(0)
    })

    it('has one bucket per year from the first completion', () => {
      const books = [
        done('a', new Date(2023, 2, 1)),
        done('b', new Date(2023, 10, 30)),
        done('c', new Date(2025, 0, 1)),
        done('d', new Date(2026, 5, 15, 10)),
        done('t', new Date(2019, 0, 1), { deletedAt: '2026-01-01T00:00:00.000Z' }),
      ]
      const buckets = finishedBuckets(books, 'all', NOW, 'en')
      expect(buckets.map((bucket) => bucket.label)).toEqual(['2023', '2024', '2025', '2026'])
      expect(buckets.map((bucket) => bucket.pages)).toEqual([2, 0, 1, 1])
      expect(buckets.map((bucket) => bucket.tick)).toEqual(['2023', '2024', '2025', '2026'])
    })

    it('thins the ticks when there are more than eight years', () => {
      const buckets = finishedBuckets([done('a', new Date(2017, 3, 1))], 'all', NOW, 'en')
      expect(buckets).toHaveLength(10)
      expect(buckets[9].tick).toBe('2026')
      expect(buckets[8].tick).toBe('')
      expect(buckets[7].tick).toBe('2024')
      expect(buckets[0].pages).toBe(1)
    })
  })
})

describe('finishedInYear', () => {
  it('counts completions by local year, without the trash', () => {
    const done = (id: string, at: Date, over: Partial<Book> = {}) =>
      book({ id, completedAt: at.toISOString(), ...over })
    const books = [
      done('a', new Date(2025, 11, 31, 23, 59)),
      done('b', new Date(2026, 0, 1, 0, 0)),
      done('c', new Date(2026, 11, 31, 23, 59)),
      done('t', new Date(2026, 5, 1), { deletedAt: '2026-07-01T00:00:00.000Z' }),
      book({ id: 'u' }),
    ]
    expect(finishedInYear(books, 2026)).toBe(2)
    expect(finishedInYear(books, 2025)).toBe(1)
    expect(finishedInYear(books, 2024)).toBe(0)
    expect(finishedInYear([], 2026)).toBe(0)
  })
})

describe('daysGoalMet', () => {
  it('counts the last 30 days, today included, with net pages at or above the goal', () => {
    const log = [
      entry(2026, 6, 15, 10),
      entry(2026, 6, 14, 9),
      entry(2026, 6, 13, 15),
      entry(2026, 6, 13, -5, 'b'),
      entry(2026, 5, 17, 10),
      entry(2026, 5, 16, 50),
    ]
    // 15 June, 13 June and 17 May (29 days back) meet 10; 16 May is day 31.
    expect(daysGoalMet(log, 10, NOW)).toBe(3)
    expect(daysGoalMet(log, 11, NOW)).toBe(0)
    expect(daysGoalMet(log, 9, NOW)).toBe(4)
  })

  it('takes a days argument', () => {
    const log = [entry(2026, 6, 15, 10), entry(2026, 6, 14, 10), entry(2026, 6, 12, 10)]
    expect(daysGoalMet(log, 10, NOW, 2)).toBe(2)
    expect(daysGoalMet(log, 10, NOW, 3)).toBe(2)
    expect(daysGoalMet(log, 10, NOW, 4)).toBe(3)
    expect(daysGoalMet([], 10, NOW)).toBe(0)
  })

  it('works over a month end', () => {
    const now = new Date(2026, 2, 1, 9)
    const log = [entry(2026, 2, 28, 5), entry(2026, 3, 1, 5), entry(2026, 1, 31, 5)]
    expect(daysGoalMet(log, 5, now)).toBe(3)
    expect(daysGoalMet(log, 5, now, 2)).toBe(2)
  })
})
