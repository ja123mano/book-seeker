// Shared by the browser tests of F-026 to F-030. Every expected value in those
// tests is worked out from the rules and from the data the test stored, never
// read back from what the app shows.
import { expect, type Locator, type Page } from '@playwright/test'
import { dummyData, type DummyBook, type DummyData, type DummyLogEntry } from './fixtures/dummyData.ts'
import { seedApp } from './helpers.ts'

/**
 * The fixed "now" of the tests that depend on the calendar: Wednesday
 * 17 June 2026, 14:00 local time. A Wednesday, so the year calendar's last
 * column has days both before and after today.
 */
export const NOW = new Date(2026, 5, 17, 14, 0)

/** Noon, local time, `days` before NOW. */
export const noonDaysAgo = (days: number) =>
  new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - days, 12)

/** Midnight at the start of the local day `days` before NOW. */
export const dayStart = (days: number) => new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - days)

/** `YYYY-MM-DD`, as a date input holds it. */
export const isoDay = (date: Date) => {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

/** "82 pages" / "1 page" / "1,134 pages", in en-US. */
export const pagesText = (n: number) =>
  `${n.toLocaleString('en-US')} ${Math.abs(n) === 1 ? 'page' : 'pages'}`

/** "3 books" / "1 book", in en-US. */
export const booksText = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'book' : 'books'}`

/** The covers in the dummy data live on Google's servers; nothing may leave localhost. */
export async function blockNetwork(page: Page) {
  const pixel = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==',
    'base64',
  )
  await page.route('https://books.google.com/**', (route) =>
    route.fulfill({ contentType: 'image/png', body: pixel }),
  )
}

/** Fixes the browser's clock at NOW, then stores `data` (the dummy data by default). */
export async function openAtNow(page: Page, data: DummyData = dummyData(NOW)) {
  await page.clock.setFixedTime(NOW)
  await blockNetwork(page)
  await seedApp(page, data)
}

/** Fixes the browser's clock at NOW and opens an empty app. */
export async function openEmptyAtNow(page: Page) {
  await page.clock.setFixedTime(NOW)
  await blockNetwork(page)
  await page.goto('/')
}

/** A data set built by the test: books and a reading log, no profile goals. */
export function customData(
  books: DummyBook[],
  log: DummyLogEntry[],
  extra: Partial<Pick<DummyData, 'profile' | 'settings'>> = {},
): DummyData {
  return {
    books,
    log,
    profile: extra.profile ?? { name: '', genres: [], authors: [], goals: {} },
    settings: extra.settings ?? {},
  }
}

/** What the app has in storage right now. */
export async function stored(page: Page) {
  return page.evaluate(() => ({
    books: JSON.parse(localStorage.getItem('book-seeker:books:v1') ?? '[]') as {
      id: string
      title: string
      genre?: string
      completedAt?: string
      deletedAt?: string
      pagesRead: number
    }[],
    log: JSON.parse(localStorage.getItem('book-seeker:log:v1') ?? '[]') as {
      bookId: string
      date: string
      pages: number
    }[],
    profile: JSON.parse(localStorage.getItem('book-seeker:profile:v1') ?? 'null') as {
      name: string
      goals: { pagesPerDay?: number; booksPerYear?: number }
    } | null,
  }))
}

/** The rows of a bar list as `[label, value text]`. */
export async function barRows(list: Locator): Promise<[string, string][]> {
  await expect(list).toBeVisible()
  return list.locator('li').evaluateAll((items) =>
    items.map((li) => [
      li.querySelector('.bar-list-label')?.textContent ?? '',
      li.querySelector('.bar-list-value')?.textContent ?? '',
    ]),
  )
}

/** The number at the start of a text like "1,134 pages". */
export const amount = (text: string) => Number(text.replace(/[^\d-]/g, ''))

/** How far the page reaches past the screen's right edge. */
export const sideOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

/** Net pages per local day `days ago` from NOW, from a reading log. */
export function netByDaysAgo(log: DummyLogEntry[]): Map<number, number> {
  const days = new Map<number, number>()
  for (const entry of log) {
    const date = new Date(entry.date)
    const start = new Date(date.getFullYear(), date.getMonth(), date.getDate())
    const back = Math.round((+dayStart(0) - +start) / 86_400_000)
    days.set(back, (days.get(back) ?? 0) + entry.pages)
  }
  return days
}
