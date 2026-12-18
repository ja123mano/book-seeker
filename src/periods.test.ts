import { describe, expect, it } from 'vitest'
import {
  buildBuckets,
  inPeriod,
  pagesInPeriod,
  previousPeriod,
  rangePeriod,
  RANGES,
  type Period,
  type Range,
} from './metrics'
import type { LogEntry } from './storage'

const at = (iso: string, pages: number, bookId = 'a'): LogEntry => ({ bookId, date: iso, pages })
/** [start, end] of a period as local `y-m-d` time stamps; start null stays null. */
const stamps = (period: Period | null) =>
  period && [period.start === null ? null : period.start.getTime(), period.end.getTime()]
const day = (y: number, m: number, d: number) => new Date(y, m - 1, d).getTime()

// Monday 15 June 2026, 14:30.
const NOW = new Date(2026, 5, 15, 14, 30)

describe('rangePeriod', () => {
  it('day is today', () => {
    expect(stamps(rangePeriod('day', NOW))).toEqual([day(2026, 6, 15), day(2026, 6, 16)])
  })

  it('week is the last 7 days ending today', () => {
    expect(stamps(rangePeriod('week', NOW))).toEqual([day(2026, 6, 9), day(2026, 6, 16)])
  })

  it('month is the last 30 days ending today', () => {
    expect(stamps(rangePeriod('month', NOW))).toEqual([day(2026, 5, 17), day(2026, 6, 16)])
  })

  it('year is the last 12 calendar months ending this month', () => {
    expect(stamps(rangePeriod('year', NOW))).toEqual([day(2025, 7, 1), day(2026, 7, 1)])
  })

  it('max has no start', () => {
    expect(rangePeriod('max', NOW).start).toBeNull()
    expect(rangePeriod('max', NOW).end.getTime()).toBe(day(2026, 6, 16))
  })

  it('does not depend on the time of day', () => {
    const early = new Date(2026, 5, 15, 0, 0, 0)
    const late = new Date(2026, 5, 15, 23, 59, 59, 999)
    for (const range of RANGES) {
      expect(stamps(rangePeriod(range, early))).toEqual(stamps(rangePeriod(range, late)))
    }
  })

  it('at a month end', () => {
    const now = new Date(2026, 2, 31, 10)
    expect(stamps(rangePeriod('day', now))).toEqual([day(2026, 3, 31), day(2026, 4, 1)])
    expect(stamps(rangePeriod('week', now))).toEqual([day(2026, 3, 25), day(2026, 4, 1)])
    expect(stamps(rangePeriod('month', now))).toEqual([day(2026, 3, 2), day(2026, 4, 1)])
    expect(stamps(rangePeriod('year', now))).toEqual([day(2025, 4, 1), day(2026, 4, 1)])
  })

  it('in January, reaching into the previous year', () => {
    const now = new Date(2026, 0, 10, 10)
    expect(stamps(rangePeriod('week', now))).toEqual([day(2026, 1, 4), day(2026, 1, 11)])
    expect(stamps(rangePeriod('month', now))).toEqual([day(2025, 12, 12), day(2026, 1, 11)])
    expect(stamps(rangePeriod('year', now))).toEqual([day(2025, 2, 1), day(2026, 2, 1)])
  })

  it('in December the year ends at 1 January', () => {
    const now = new Date(2026, 11, 31, 23, 59)
    expect(stamps(rangePeriod('day', now))).toEqual([day(2026, 12, 31), day(2027, 1, 1)])
    expect(stamps(rangePeriod('year', now))).toEqual([day(2026, 1, 1), day(2027, 1, 1)])
  })

  it('with a leap day', () => {
    const now = new Date(2028, 2, 1, 9)
    expect(stamps(rangePeriod('week', now))).toEqual([day(2028, 2, 24), day(2028, 3, 2)])
    expect(stamps(rangePeriod('month', now))).toEqual([day(2028, 2, 1), day(2028, 3, 2)])
    const onLeapDay = new Date(2028, 1, 29, 9)
    expect(stamps(rangePeriod('day', onLeapDay))).toEqual([day(2028, 2, 29), day(2028, 3, 1)])
  })
})

describe('previousPeriod', () => {
  it('day is the whole of yesterday', () => {
    expect(stamps(previousPeriod('day', NOW))).toEqual([day(2026, 6, 14), day(2026, 6, 15)])
  })

  it('week is the 7 days before the last 7', () => {
    expect(stamps(previousPeriod('week', NOW))).toEqual([day(2026, 6, 2), day(2026, 6, 9)])
  })

  it('month is the 30 days before the last 30', () => {
    expect(stamps(previousPeriod('month', NOW))).toEqual([day(2026, 4, 17), day(2026, 5, 17)])
  })

  it('year is the 12 calendar months before the last 12', () => {
    expect(stamps(previousPeriod('year', NOW))).toEqual([day(2024, 7, 1), day(2025, 7, 1)])
  })

  it('max has none', () => {
    expect(previousPeriod('max', NOW)).toBeNull()
  })

  it('in January, in the previous year', () => {
    const now = new Date(2026, 0, 1, 8)
    expect(stamps(previousPeriod('day', now))).toEqual([day(2025, 12, 31), day(2026, 1, 1)])
    expect(stamps(previousPeriod('week', now))).toEqual([day(2025, 12, 19), day(2025, 12, 26)])
    expect(stamps(previousPeriod('month', now))).toEqual([day(2025, 11, 3), day(2025, 12, 3)])
    expect(stamps(previousPeriod('year', now))).toEqual([day(2024, 2, 1), day(2025, 2, 1)])
  })

  it('with a leap day', () => {
    const now = new Date(2028, 2, 1, 9)
    expect(stamps(previousPeriod('day', now))).toEqual([day(2028, 2, 29), day(2028, 3, 1)])
    expect(stamps(previousPeriod('week', now))).toEqual([day(2028, 2, 17), day(2028, 2, 24)])
    expect(stamps(previousPeriod('month', now))).toEqual([day(2028, 1, 2), day(2028, 2, 1)])
  })

  it('ends exactly where the current period starts, for every range and many dates', () => {
    const dates = [
      NOW,
      new Date(2026, 0, 1, 0, 0),
      new Date(2026, 0, 31, 23, 59),
      new Date(2026, 2, 31, 12),
      new Date(2026, 11, 31, 23, 59),
      new Date(2028, 1, 29, 12),
      new Date(2028, 2, 1, 12),
      new Date(2026, 9, 25, 12),
      new Date(2026, 2, 29, 12),
    ]
    for (const now of dates) {
      for (const range of RANGES) {
        const previous = previousPeriod(range, now)
        if (range === 'max') continue
        expect(previous, `${range} ${now.toISOString()}`).not.toBeNull()
        expect(previous!.end.getTime(), `${range} ${now.toISOString()}`).toBe(
          rangePeriod(range, now).start!.getTime(),
        )
        expect(previous!.start!.getTime()).toBeLessThan(previous!.end.getTime())
      }
    }
  })

  it('has the same length in days as the current period (day, week, month)', () => {
    const days = (period: Period) => Math.round((period.end.getTime() - period.start!.getTime()) / 86_400_000)
    for (const [range, length] of [['day', 1], ['week', 7], ['month', 30]] as const) {
      expect(days(rangePeriod(range, NOW))).toBe(length)
      expect(days(previousPeriod(range, NOW)!)).toBe(length)
    }
  })
})

describe('inPeriod', () => {
  const period: Period = { start: new Date(2026, 5, 9), end: new Date(2026, 5, 16) }

  it('includes the start and excludes the end', () => {
    expect(inPeriod(new Date(2026, 5, 9), period)).toBe(true)
    expect(inPeriod(new Date(2026, 5, 9, 0, 0, 0, 1), period)).toBe(true)
    expect(inPeriod(new Date(2026, 5, 8, 23, 59, 59, 999), period)).toBe(false)
    expect(inPeriod(new Date(2026, 5, 15, 23, 59, 59, 999), period)).toBe(true)
    expect(inPeriod(new Date(2026, 5, 16), period)).toBe(false)
  })

  it('has no lower limit when start is null', () => {
    const open: Period = { start: null, end: new Date(2026, 5, 16) }
    expect(inPeriod(new Date(1970, 0, 1), open)).toBe(true)
    expect(inPeriod(new Date(2026, 5, 15, 23, 59), open)).toBe(true)
    expect(inPeriod(new Date(2026, 5, 16), open)).toBe(false)
  })
})

describe('pagesInPeriod', () => {
  it('sums the net pages of the entries inside the period', () => {
    const period = rangePeriod('week', NOW)
    const log = [
      at(new Date(2026, 5, 8, 23, 59, 59, 999).toISOString(), 1000),
      at(new Date(2026, 5, 9).toISOString(), 10),
      at(new Date(2026, 5, 12, 12).toISOString(), -3),
      at(new Date(2026, 5, 15, 23, 59, 59, 999).toISOString(), 5, 'b'),
      at(new Date(2026, 5, 16).toISOString(), 2000),
    ]
    expect(pagesInPeriod(log, period)).toBe(12)
    expect(pagesInPeriod([], period)).toBe(0)
  })

  it('counts everything before the end when there is no start', () => {
    const log = [at(new Date(2001, 0, 1).toISOString(), 4), at(new Date(2026, 5, 15, 9).toISOString(), 6)]
    expect(pagesInPeriod(log, rangePeriod('max', NOW))).toBe(10)
  })
})

describe('periods and chart buckets agree', () => {
  const sum = (log: LogEntry[], range: Range, now: Date) =>
    buildBuckets(log, range, now, 'en').reduce((total, bucket) => total + bucket.pages, 0)

  const nows = [
    NOW,
    new Date(2026, 0, 10, 9),
    new Date(2026, 2, 31, 23, 59),
    new Date(2028, 2, 1, 0, 0),
    new Date(2026, 11, 31, 12),
  ]

  it('totals match for day, week, month and year with entries on the boundaries', () => {
    for (const now of nows) {
      for (const range of ['day', 'week', 'month', 'year'] as const) {
        const { start, end } = rangePeriod(range, now)
        const edge = (date: Date, offset: number) => new Date(date.getTime() + offset).toISOString()
        // Distinct sizes, so a wrong inclusion shows in the sum.
        const log = [
          at(edge(start!, -1), 1),
          at(edge(start!, 0), 2),
          at(edge(start!, 1), 4),
          at(edge(new Date((start!.getTime() + end.getTime()) / 2), 0), 8),
          at(edge(end, -1), 16),
          at(edge(end, 0), 32),
          at(edge(end, 1), 64),
        ]
        const label = `${range} ${now.toISOString()}`
        expect(pagesInPeriod(log, rangePeriod(range, now)), label).toBe(2 + 4 + 8 + 16)
        expect(sum(log, range, now), label).toBe(2 + 4 + 8 + 16)
      }
    }
  })

  it('totals match for max, short and long histories', () => {
    for (const now of nows) {
      const shortLog = [
        at(new Date(now.getFullYear(), now.getMonth() - 5, 3).toISOString(), 3),
        at(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0).toISOString(), 5),
        at(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12).toISOString(), 7),
      ]
      const longLog = [at(new Date(now.getFullYear() - 6, 0, 1).toISOString(), 11), ...shortLog]
      for (const log of [shortLog, longLog]) {
        const period = rangePeriod('max', now)
        const total = log.filter((e) => new Date(e.date) <= now).reduce((t, e) => t + e.pages, 0)
        expect(pagesInPeriod(log.filter((e) => new Date(e.date) <= now), period), now.toISOString()).toBe(total)
        expect(sum(log.filter((e) => new Date(e.date) <= now), 'max', now), now.toISOString()).toBe(total)
      }
    }
  })

  it('the previous period of every range is adjacent to the buckets of the current one', () => {
    // An entry in the last millisecond before the current start belongs to the
    // previous period only, and an entry at the start only to the current one.
    for (const range of ['day', 'week', 'month', 'year'] as const) {
      const start = rangePeriod(range, NOW).start!
      const before = at(new Date(start.getTime() - 1).toISOString(), 3)
      const first = at(start.toISOString(), 9)
      const previous = previousPeriod(range, NOW)!
      expect(pagesInPeriod([before, first], previous), range).toBe(3)
      expect(pagesInPeriod([before, first], rangePeriod(range, NOW)), range).toBe(9)
    }
  })
})
