import { atLastPage, type Book, type LogEntry } from './storage'

/** A book is finished once the user has confirmed it, not merely at its last page. */
export const isFinished = (book: Book) => Boolean(book.completedAt)

/** At its last page and waiting for the user to confirm it as finished. */
export const awaitsCompletion = (book: Book) => atLastPage(book) && !book.completedAt

/**
 * Removes the completion of every book that is no longer at its last page, so
 * lowering the pages read (or raising the total) makes a book unfinished again.
 */
export function dropStaleCompletions(books: Book[]): Book[] {
  return books.map((book) => {
    if (!book.completedAt || atLastPage(book)) return book
    const { completedAt: _completedAt, ...rest } = book
    return rest
  })
}

/**
 * The day a book at its last page was finished: the day of its latest reading
 * log entry, which is the update that reached the last page. The user may
 * confirm the book days later, or may have logged the last pages for an
 * earlier reading day; the book was finished then, not at the confirmation.
 * With no entry, or an entry dated after `now`, it is `now`.
 */
export function completionDate(log: LogEntry[], bookId: string, now: Date): Date {
  // Latest by position: the log is kept in the order the changes were entered.
  const last = log.findLast((entry) => entry.bookId === bookId)
  if (!last) return now
  const date = new Date(last.date)
  return date.getTime() <= now.getTime() ? date : now
}

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()

/**
 * Calendar days from the book's first reading log entry to `end`, counting
 * both: a book started and finished on the same day took 1 day.
 */
export function daysTaken(log: LogEntry[], bookId: string, end: Date): number {
  const dates = log.filter((entry) => entry.bookId === bookId).map((entry) => entry.date)
  if (dates.length === 0) return 1
  const first = new Date(dates.reduce((min, date) => (date < min ? date : min)))
  // Rounded, because a day with a clock change is not 24 hours long.
  const days = Math.round((startOfDay(end) - startOfDay(first)) / 86_400_000)
  return Math.max(1, days + 1)
}
