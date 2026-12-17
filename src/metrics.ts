import type { Lang } from './i18n'
import type { LogEntry } from './storage'

/** Time ranges of the pages chart, as in the range picker. */
export const RANGES = ['day', 'week', 'month', 'year', 'max'] as const
export type Range = (typeof RANGES)[number]

/** One bar of the chart: the pages entered during one slice of time. */
export interface Bucket {
  start: Date
  /** Short text under the axis; empty when this bucket carries no tick label. */
  tick: string
  /** Full text for the tooltip and the table view. */
  label: string
  /** Net pages: additions minus removals. Can be negative. */
  pages: number
}

type Slice = { start: Date; tick: string; label: string }

/**
 * Splits the log into the chart's buckets for a range. All boundaries are in
 * the device's local time.
 *
 * - day: today, by hour.
 * - week / month: the last 7 / 30 days, by day, ending today.
 * - year: the last 12 months, by month, ending this month.
 * - max: from the first entry to now; by month up to 24 months, else by year.
 */
export function buildBuckets(log: LogEntry[], range: Range, now: Date, lang: Lang): Bucket[] {
  const format = (options: Intl.DateTimeFormatOptions) => {
    const formatter = new Intl.DateTimeFormat(lang, options)
    return (date: Date) => formatter.format(date)
  }
  const y = now.getFullYear()
  const m = now.getMonth()
  const d = now.getDate()

  let slices: Slice[]
  /** End of the last slice. */
  let end: Date

  if (range === 'day') {
    const hour = format({ hour: '2-digit', minute: '2-digit' })
    slices = Array.from({ length: 24 }, (_, h) => {
      const start = new Date(y, m, d, h)
      return { start, tick: h % 6 === 0 ? String(h).padStart(2, '0') : '', label: hour(start) }
    })
    end = new Date(y, m, d + 1)
  } else if (range === 'week' || range === 'month') {
    const days = range === 'week' ? 7 : 30
    const weekday = format({ weekday: 'short' })
    const full = format({ weekday: 'short', day: 'numeric', month: 'short' })
    slices = Array.from({ length: days }, (_, i) => {
      const start = new Date(y, m, d - (days - 1 - i))
      const tick =
        range === 'week'
          ? weekday(start)
          : // Every fifth day, counted back from today so today is labeled.
            (days - 1 - i) % 5 === 0
            ? String(start.getDate())
            : ''
      return { start, tick, label: full(start) }
    })
    end = new Date(y, m, d + 1)
  } else {
    const first = log.reduce((min, entry) => (entry.date < min ? entry.date : min), now.toISOString())
    const firstDate = new Date(first)
    const monthsBack = (y - firstDate.getFullYear()) * 12 + (m - firstDate.getMonth())

    if (range === 'max' && monthsBack >= 24) {
      const years = y - firstDate.getFullYear() + 1
      const every = Math.ceil(years / 8)
      slices = Array.from({ length: years }, (_, i) => {
        const year = y - (years - 1 - i)
        const label = String(year)
        return { start: new Date(year, 0, 1), tick: (years - 1 - i) % every === 0 ? label : '', label }
      })
      end = new Date(y + 1, 0, 1)
    } else {
      // Never fewer than 12 months, so a new log still gets a full chart.
      const months = range === 'year' ? 12 : Math.max(12, monthsBack + 1)
      const every = Math.ceil(months / 6)
      const short = format(range === 'year' ? { month: 'short' } : { month: 'short', year: '2-digit' })
      const full = format({ month: 'long', year: 'numeric' })
      slices = Array.from({ length: months }, (_, i) => {
        const start = new Date(y, m - (months - 1 - i), 1)
        return { start, tick: (months - 1 - i) % every === 0 ? short(start) : '', label: full(start) }
      })
      end = new Date(y, m + 1, 1)
    }
  }

  const buckets: Bucket[] = slices.map((slice) => ({ ...slice, pages: 0 }))
  for (const entry of log) {
    const date = new Date(entry.date)
    if (date >= end) continue
    // The last bucket that starts at or before the entry.
    for (let i = buckets.length - 1; i >= 0; i--) {
      if (date >= buckets[i].start) {
        buckets[i].pages += entry.pages
        break
      }
    }
  }
  return buckets
}

/**
 * A y-axis that always includes zero, with round tick values and at most a
 * handful of ticks. Pages are whole numbers, so steps are too.
 */
export function niceScale(min: number, max: number) {
  const low = Math.min(0, min)
  const high = Math.max(0, max)
  const rough = (high - low || 1) / 3
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = Math.max(1, [1, 2, 5, 10].map((n) => n * power).find((s) => s >= rough) ?? 1)
  const lo = Math.floor(low / step) * step
  const hi = Math.max(lo + step, Math.ceil(high / step) * step)
  const ticks: number[] = []
  for (let t = lo; t <= hi; t += step) ticks.push(t)
  return { lo, hi, ticks }
}
