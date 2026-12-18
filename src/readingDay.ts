import { dayKey } from './stats'

/** The reading day picked on a book card for the next progress update. */
export type DayChoice = 'today' | 'yesterday' | 'other'

/** A local day in the form an `<input type="date">` uses: `YYYY-MM-DD`. */
export const toDateInput = dayKey

/**
 * The date a progress update counts for, or null for "now".
 *
 * A picked earlier day gives noon of that day: the time of day is not known.
 * Today, a day in the future and text that is not a date all give null, so
 * pages can never be logged ahead of time.
 */
export function readingDate(choice: DayChoice, other: string, now: Date): Date | null {
  const y = now.getFullYear()
  const m = now.getMonth()
  const d = now.getDate()
  if (choice === 'today') return null
  if (choice === 'yesterday') return new Date(y, m, d - 1, 12)
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(other)
  if (!match) return null
  const picked = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12)
  // Rejects dates that do not exist, which Date would roll over (Feb 31).
  if (toDateInput(picked) !== other) return null
  return picked < new Date(y, m, d) ? picked : null
}
