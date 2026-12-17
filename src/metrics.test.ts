import { describe, expect, it } from 'vitest'
import { buildBuckets, niceScale } from './metrics'
import type { LogEntry } from './storage'

// Local time, as the chart buckets are.
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h)
const entry = (date: Date, pages: number): LogEntry => ({ bookId: 'a', date: date.toISOString(), pages })
const now = at(2026, 6, 15, 18)

describe('buildBuckets', () => {
  it('week: 7 days ending today, net pages per day', () => {
    const log = [
      entry(at(2026, 6, 15, 9), 20),
      entry(at(2026, 6, 15, 10), -5),
      entry(at(2026, 6, 9, 0), 7),
      entry(at(2026, 6, 8, 23), 100), // 8 days ago: outside the week
    ]
    const buckets = buildBuckets(log, 'week', now, 'en')
    expect(buckets.map((b) => b.pages)).toEqual([7, 0, 0, 0, 0, 0, 15])
    expect(buckets.every((b) => b.tick !== '')).toBe(true)
  })

  it('day: 24 hours of today', () => {
    const buckets = buildBuckets([entry(at(2026, 6, 15, 7), 12), entry(at(2026, 6, 14, 7), 9)], 'day', now, 'en')
    expect(buckets).toHaveLength(24)
    expect(buckets[7].pages).toBe(12)
    expect(buckets.reduce((sum, b) => sum + b.pages, 0)).toBe(12)
  })

  it('month: 30 days', () => {
    expect(buildBuckets([], 'month', now, 'en')).toHaveLength(30)
  })

  it('year: the last 12 months', () => {
    const buckets = buildBuckets([entry(at(2025, 7, 1, 0), 40), entry(at(2025, 6, 30), 99)], 'year', now, 'en')
    expect(buckets).toHaveLength(12)
    expect(buckets[0].pages).toBe(40)
    expect(buckets.reduce((sum, b) => sum + b.pages, 0)).toBe(40)
  })

  it('max: by month for a young log, by year once it spans 24 months', () => {
    expect(buildBuckets([entry(at(2026, 5, 1), 1)], 'max', now, 'en')).toHaveLength(12)
    expect(buildBuckets([entry(at(2025, 1, 10), 1)], 'max', now, 'en')).toHaveLength(18)
    const years = buildBuckets([entry(at(2023, 3, 1), 5), entry(at(2026, 1, 1), 8)], 'max', now, 'en')
    expect(years.map((b) => [b.label, b.pages])).toEqual([
      ['2023', 5],
      ['2024', 0],
      ['2025', 0],
      ['2026', 8],
    ])
  })

  it('ignores entries dated after the range ends', () => {
    const buckets = buildBuckets([entry(at(2026, 6, 16, 1), 50)], 'week', now, 'en')
    expect(buckets.every((b) => b.pages === 0)).toBe(true)
  })
})

describe('niceScale', () => {
  it('starts at zero with round steps that cover the data', () => {
    expect(niceScale(0, 156)).toEqual({ lo: 0, hi: 200, ticks: [0, 100, 200] })
    expect(niceScale(0, 0)).toEqual({ lo: 0, hi: 1, ticks: [0, 1] })
  })

  it('reaches below zero when pages were removed', () => {
    const { lo, hi, ticks } = niceScale(-12, 30)
    expect(lo).toBeLessThanOrEqual(-12)
    expect(hi).toBeGreaterThanOrEqual(30)
    expect(ticks).toContain(0)
  })
})
