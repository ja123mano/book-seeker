import type { Lang } from './i18n'
import { inPeriod, type Bucket, type Period } from './metrics'
import type { Genre } from './profile'
import type { Book, LogEntry } from './storage'

// Figures for the Metrics screen and the goals, all computed from what the app
// already stores: the reading log and the books. Days are the device's local
// days. A day's pages are the net of that day's log entries.

/** Midnight at the start of a date's local day. */
export const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate())

/** Midnight of the local day `days` after a date's day; negative goes back. */
export const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)

/** A local day as `YYYY-MM-DD`, for use as a map key. */
export function dayKey(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

/** Net pages per local day, keyed by `dayKey`. */
export function pagesByDay(log: LogEntry[]): Map<string, number> {
  const days = new Map<string, number>()
  for (const entry of log) {
    const key = dayKey(new Date(entry.date))
    days.set(key, (days.get(key) ?? 0) + entry.pages)
  }
  return days
}

/** Net pages logged on one local day. */
export const pagesOnDay = (log: LogEntry[], day: Date) => pagesByDay(log).get(dayKey(day)) ?? 0

// ---- Reading streak ---------------------------------------------------------

/** A run of days in a row, each with more than zero pages. */
export interface Streak {
  days: number
  /** First and last day of the run; null when the run is empty. */
  start: Date | null
  end: Date | null
}

const NO_STREAK: Streak = { days: 0, start: null, end: null }

/**
 * The current and the longest reading streak. A day counts when its net pages
 * are above zero.
 *
 * - Current: the run that ends today. Before any pages are logged today, the
 *   run that ends yesterday, so an unbroken streak does not read as zero in
 *   the morning. Otherwise empty.
 * - Longest: the longest run up to today. Of two equally long runs, the later.
 */
export function readingStreaks(log: LogEntry[], now: Date): { current: Streak; longest: Streak } {
  const days = pagesByDay(log)
  const counts = (day: Date) => (days.get(dayKey(day)) ?? 0) > 0
  const today = startOfDay(now)

  /** The run of counting days that ends on `end`. */
  const runEndingOn = (end: Date): Streak => {
    if (!counts(end)) return NO_STREAK
    let start = end
    let length = 1
    while (counts(addDays(start, -1))) {
      start = addDays(start, -1)
      length++
    }
    return { days: length, start, end }
  }

  const current = counts(today) ? runEndingOn(today) : runEndingOn(addDays(today, -1))

  // Every run ends on a counting day whose next day does not count.
  let longest = NO_STREAK
  const ends = [...days.keys()]
    .map((key) => {
      const [y, m, d] = key.split('-').map(Number)
      return new Date(y, m - 1, d)
    })
    .filter((day) => day <= today && counts(day) && (!counts(addDays(day, 1)) || +day === +today))
    .sort((a, b) => +a - +b)
  for (const end of ends) {
    const run = runEndingOn(end)
    if (run.days >= longest.days) longest = run
  }
  return { current, longest }
}

// ---- Year calendar ----------------------------------------------------------

export interface CalendarDay {
  date: Date
  /** Net pages of the day. */
  pages: number
  /** 0 for a day without pages; 1 (lightest) to 4 (darkest) otherwise. */
  level: 0 | 1 | 2 | 3 | 4
}

/** Weeks shown by the year calendar: 52 full weeks and the current one. */
export const CALENDAR_WEEKS = 53

/**
 * The year calendar: one column per week, oldest first, each with seven slots
 * from Monday to Sunday. It ends with the current week, whose days after today
 * are null, and starts on the Monday 52 weeks before this week's Monday.
 *
 * The shade of a day with pages comes from where it stands among the user's
 * own days with pages in the calendar: the share of those days with as many
 * pages or fewer, in quarters. The top quarter is level 4. Ranking, rather
 * than a fixed scale, keeps one huge day (an Excel import, say) from turning
 * every other day pale.
 */
export function buildCalendar(log: LogEntry[], now: Date): (CalendarDay | null)[][] {
  const days = pagesByDay(log)
  const today = startOfDay(now)
  // getDay() counts from Sunday; this counts from Monday.
  const sinceMonday = (today.getDay() + 6) % 7
  const first = addDays(today, -sinceMonday - (CALENDAR_WEEKS - 1) * 7)

  const shown: { date: Date; pages: number }[] = []
  for (let date = first; date <= today; date = addDays(date, 1)) {
    shown.push({ date, pages: days.get(dayKey(date)) ?? 0 })
  }
  const withPages = shown.map((day) => day.pages).filter((pages) => pages > 0)
  const level = (pages: number): CalendarDay['level'] => {
    if (pages <= 0) return 0
    const atOrBelow = withPages.filter((other) => other <= pages).length
    return Math.ceil((4 * atOrBelow) / withPages.length) as CalendarDay['level']
  }

  return Array.from({ length: CALENDAR_WEEKS }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const day = shown[week * 7 + weekday]
      return day ? { ...day, level: level(day.pages) } : null
    }),
  )
}

// ---- Pages per book and per genre -------------------------------------------

/** Net pages of one book inside a period. */
export interface BookPages {
  /** The book's id, or `erased` for the row that groups erased books. */
  id: string
  /** Null for the row that groups the entries of books since erased. */
  title: string | null
  pages: number
}

/**
 * The books whose pages were logged inside a period, with the net pages of
 * each, most pages first. `books` is every stored book, the trash included: a
 * book in the trash keeps its title. Entries of books that were erased share
 * one last row. A book whose pages in the period net to zero is left out, so
 * the rows always add up to the period's total.
 */
export function pagesPerBook(log: LogEntry[], books: Book[], period: Period): BookPages[] {
  const totals = new Map<string, number>()
  for (const entry of log) {
    if (!inPeriod(new Date(entry.date), period)) continue
    totals.set(entry.bookId, (totals.get(entry.bookId) ?? 0) + entry.pages)
  }
  const byId = new Map(books.map((book) => [book.id, book]))
  const rows: BookPages[] = []
  let erased = 0
  for (const [id, pages] of totals) {
    const book = byId.get(id)
    if (!book) erased += pages
    else if (pages !== 0) rows.push({ id, title: book.title, pages })
  }
  rows.sort((a, b) => b.pages - a.pages || (a.title ?? '').localeCompare(b.title ?? ''))
  if (erased !== 0) rows.push({ id: 'erased', title: null, pages: erased })
  return rows
}

/** A genre, `none` for books without one, or `erased` for books since erased. */
export type GenreGroup = Genre | 'none' | 'erased'

/**
 * Net pages per genre inside a period, most pages first; "no genre" and then
 * "erased books" come last. Built like `pagesPerBook`, so it adds up to the
 * same total.
 */
export function pagesPerGenre(
  log: LogEntry[],
  books: Book[],
  period: Period,
): { genre: GenreGroup; pages: number }[] {
  const genreOf = new Map(books.map((book) => [book.id, book.genre ?? ('none' as const)]))
  const totals = new Map<GenreGroup, number>()
  for (const row of pagesPerBook(log, books, period)) {
    const genre = row.title === null ? 'erased' : (genreOf.get(row.id) ?? 'none')
    totals.set(genre, (totals.get(genre) ?? 0) + row.pages)
  }
  return sortGroups([...totals].map(([genre, pages]) => ({ genre, pages })), (row) => row.pages)
}

/**
 * Finished books per genre, most books first; "no genre" comes last. `books`
 * is the list without the trash, as in "total books read".
 */
export function finishedPerGenre(books: Book[]): { genre: Genre | 'none'; books: number }[] {
  const totals = new Map<Genre | 'none', number>()
  for (const book of books) {
    if (!book.completedAt || book.deletedAt) continue
    const genre = book.genre ?? 'none'
    totals.set(genre, (totals.get(genre) ?? 0) + 1)
  }
  return sortGroups([...totals].map(([genre, count]) => ({ genre, books: count })), (row) => row.books)
}

const LAST: readonly string[] = ['none', 'erased']

/** Largest value first; the `none` and `erased` groups always last, in that order. */
function sortGroups<T extends { genre: string }>(rows: T[], value: (row: T) => number): T[] {
  return rows
    .filter((row) => value(row) !== 0)
    .sort(
      (a, b) =>
        LAST.indexOf(a.genre) - LAST.indexOf(b.genre) ||
        value(b) - value(a) ||
        a.genre.localeCompare(b.genre),
    )
}

// ---- Books finished over time -----------------------------------------------

export const FINISHED_SCOPES = ['year', 'all'] as const
export type FinishedScope = (typeof FINISHED_SCOPES)[number]

/**
 * Books finished per slice of time, as chart buckets (`pages` holds the number
 * of books). A book counts in the slice of its completion date. Books in the
 * trash do not count.
 *
 * - year: the last 12 months, one bucket per month, ending this month.
 * - all: one bucket per year, from the year of the first completion to this year.
 */
export function finishedBuckets(
  books: Book[],
  scope: FinishedScope,
  now: Date,
  lang: Lang,
): Bucket[] {
  const dates = books
    .filter((book) => book.completedAt && !book.deletedAt)
    .map((book) => new Date(book.completedAt!))
    .filter((date) => date <= now)
  const y = now.getFullYear()
  const m = now.getMonth()

  let buckets: Bucket[]
  if (scope === 'year') {
    const short = new Intl.DateTimeFormat(lang, { month: 'short' })
    const full = new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric' })
    buckets = Array.from({ length: 12 }, (_, i) => {
      const start = new Date(y, m - (11 - i), 1)
      // Every other month is labeled, counted back from this month.
      return { start, tick: (11 - i) % 2 === 0 ? short.format(start) : '', label: full.format(start), pages: 0 }
    })
  } else {
    const firstYear = dates.reduce((min, date) => Math.min(min, date.getFullYear()), y)
    const years = y - firstYear + 1
    const every = Math.ceil(years / 8)
    buckets = Array.from({ length: years }, (_, i) => {
      const year = firstYear + i
      const label = String(year)
      return { start: new Date(year, 0, 1), tick: (years - 1 - i) % every === 0 ? label : '', label, pages: 0 }
    })
  }

  for (const date of dates) {
    // The last bucket that starts at or before the completion.
    const bucket = buckets.findLast((candidate) => date >= candidate.start)
    if (bucket) bucket.pages++
  }
  return buckets
}

// ---- Goals --------------------------------------------------------------------

/** Books finished in a calendar year, by completion date. The trash does not count. */
export const finishedInYear = (books: Book[], year: number) =>
  books.filter(
    (book) =>
      book.completedAt && !book.deletedAt && new Date(book.completedAt).getFullYear() === year,
  ).length

/**
 * On how many of the last `days` days, today included, the day's net pages
 * reached the daily goal. Every day is measured against the goal as it is now.
 */
export function daysGoalMet(log: LogEntry[], goal: number, now: Date, days = 30): number {
  const perDay = pagesByDay(log)
  let met = 0
  for (let back = 0; back < days; back++) {
    if ((perDay.get(dayKey(addDays(now, -back))) ?? 0) >= goal) met++
  }
  return met
}
