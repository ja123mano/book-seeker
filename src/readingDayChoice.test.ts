import { describe, expect, it } from 'vitest'
import { readingDate, toDateInput } from './readingDay'

const t = (date: Date | null) => date?.getTime()

describe('toDateInput', () => {
  it('gives the local day, zero-padded', () => {
    expect(toDateInput(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(toDateInput(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31')
    expect(toDateInput(new Date(2019, 6, 4, 12))).toBe('2019-07-04')
  })
})

describe('readingDate', () => {
  const NOW = new Date(2026, 5, 15, 14, 30)

  it('today is null whatever the other field holds', () => {
    expect(readingDate('today', '', NOW)).toBeNull()
    expect(readingDate('today', '2026-06-01', NOW)).toBeNull()
    expect(readingDate('today', 'abc', NOW)).toBeNull()
  })

  it('yesterday is noon of the day before', () => {
    expect(t(readingDate('yesterday', '', NOW))).toBe(new Date(2026, 5, 14, 12).getTime())
    expect(t(readingDate('yesterday', '2019-01-01', NOW))).toBe(new Date(2026, 5, 14, 12).getTime())
  })

  it('yesterday on the 1st of a month', () => {
    expect(t(readingDate('yesterday', '', new Date(2026, 6, 1, 10)))).toBe(new Date(2026, 5, 30, 12).getTime())
  })

  it('yesterday on 1 January', () => {
    expect(t(readingDate('yesterday', '', new Date(2026, 0, 1, 10)))).toBe(new Date(2025, 11, 31, 12).getTime())
  })

  it('yesterday on 1 March of a leap year and of a normal year', () => {
    expect(t(readingDate('yesterday', '', new Date(2028, 2, 1, 10)))).toBe(new Date(2028, 1, 29, 12).getTime())
    expect(t(readingDate('yesterday', '', new Date(2026, 2, 1, 10)))).toBe(new Date(2026, 1, 28, 12).getTime())
  })

  it('yesterday just after midnight and just before it', () => {
    expect(t(readingDate('yesterday', '', new Date(2026, 5, 15, 0, 5)))).toBe(new Date(2026, 5, 14, 12).getTime())
    expect(t(readingDate('yesterday', '', new Date(2026, 5, 15, 23, 55)))).toBe(new Date(2026, 5, 14, 12).getTime())
  })

  it('an earlier day is noon of that day', () => {
    expect(t(readingDate('other', '2026-06-14', NOW))).toBe(new Date(2026, 5, 14, 12).getTime())
    expect(t(readingDate('other', '2026-01-01', NOW))).toBe(new Date(2026, 0, 1, 12).getTime())
    expect(t(readingDate('other', '2024-02-29', NOW))).toBe(new Date(2024, 1, 29, 12).getTime())
  })

  it('a date far in the past is noon of that day', () => {
    expect(t(readingDate('other', '2019-07-04', NOW))).toBe(new Date(2019, 6, 4, 12).getTime())
  })

  it("today's own date is null, at any time of day", () => {
    expect(readingDate('other', '2026-06-15', NOW)).toBeNull()
    expect(readingDate('other', '2026-06-15', new Date(2026, 5, 15, 0, 5))).toBeNull()
    expect(readingDate('other', '2026-06-15', new Date(2026, 5, 15, 23, 55))).toBeNull()
  })

  it('a future date is null', () => {
    expect(readingDate('other', '2026-06-16', NOW)).toBeNull()
    expect(readingDate('other', '2027-01-01', NOW)).toBeNull()
    expect(readingDate('other', '2099-12-31', NOW)).toBeNull()
  })

  it('text that is not a date is null', () => {
    for (const text of ['', 'abc', '2026-13-01', '2026-02-31', '26-1-5', '2026-1-5', '2026-00-10', '2026-06-00', ' 2026-06-01', '2026-06-01 ', '2026/06/01']) {
      expect(readingDate('other', text, NOW), JSON.stringify(text)).toBeNull()
    }
  })

  it('a nonexistent leap day is null', () => {
    expect(readingDate('other', '2026-02-29', new Date(2026, 5, 15))).toBeNull()
  })
})
