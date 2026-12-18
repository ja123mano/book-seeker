// F-026: more metrics on the Metrics screen. The clock is fixed at NOW
// (Wednesday 17 June 2026, 14:00) and the dummy data is built from the same
// moment. The fixture's sessions, as [days ago, pages]:
//   personas: [6, 100] [4, 90] [2, 80] [0, 82]       (thriller)
//   cien:     [70, 150] [55, 171] [40, 150]          (classics, finished 40 days ago)
//   dune:     [230, 200] [215, 212] [200, 200]       (science fiction, finished 200 days ago)
//   viento:   [12, 200] [8, 250] [3, 150] [1, 62]    (fantasy, at its last page)
//   rayuela:  [20, 150] [18, -30]                    (no genre, in the trash)
//   orwell:   [420, 326]                             (science fiction, in the trash, finished 400 days ago)
import { expect, test, type Page } from '@playwright/test'
import { dummyData, EXPECTED, type DummyLogEntry } from './fixtures/dummyData.ts'
import {
  amount,
  barRows,
  booksText,
  customData,
  dayStart,
  NOW,
  noonDaysAgo,
  openAtNow,
  openEmptyAtNow,
  pagesText,
  sideOverflow,
} from './feature-helpers.ts'
import { answerNextQuestion, card, openMenu, setPage } from './helpers.ts'

const total = (page: Page) => page.locator('.pages-chart .tile strong')
const comparison = (page: Page) => page.locator('.comparison')
const streak = (page: Page, name: string) => page.locator('.tile.streak').filter({ hasText: name })
const range = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()
const back = (page: Page) => page.getByRole('button', { name: 'Back', exact: true }).click()

const fullDay = new Intl.DateTimeFormat('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const shortDay = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short' })

/** One book with the given log, for tests that need their own reading days. */
function oneBook(log: [daysAgo: number, pages: number][]) {
  const entries: DummyLogEntry[] = log.map(([days, pages]) => ({
    bookId: 'b',
    date: (days === 0 ? NOW : noonDaysAgo(days)).toISOString(),
    pages,
  }))
  const read = entries.reduce((sum, e) => sum + e.pages, 0)
  return customData(
    [{ id: 'b', title: 'Book', author: '', totalPages: 5000, pagesRead: read, updatedAt: NOW.toISOString() }],
    entries,
  )
}

async function expectStreak(page: Page, name: string, days: number, first?: Date, last?: Date) {
  const tile = streak(page, name)
  await expect(tile.locator('strong')).toHaveText(`${days} ${days === 1 ? 'day' : 'days'}`)
  if (!first || !last) {
    await expect(tile.locator('small')).toHaveText('')
    return
  }
  const small = tile.locator('small')
  await expect(small).toContainText(shortDay.format(first))
  await expect(small).toContainText(shortDay.format(last))
}

// ---- Streaks -------------------------------------------------------------------

test.describe('streaks', () => {
  test('the dummy data: a 5-day run ending today is both the current and the longest', async ({ page }) => {
    await openAtNow(page)
    await openMenu(page, 'Metrics')
    await expect(page.locator('.tile.streak')).toHaveCount(2)
    // Pages on 0, 1, 2, 3 and 4 days ago; none 5 days ago.
    await expectStreak(page, 'Current streak', 5, dayStart(4), dayStart(0))
    await expectStreak(page, 'Longest streak', 5, dayStart(4), dayStart(0))
    await expect(streak(page, 'Current streak').locator('small')).toHaveText(
      `${shortDay.format(dayStart(4))} – ${shortDay.format(dayStart(0))}`,
    )
  })

  test('an empty app: 0 days and no dates', async ({ page }) => {
    await openEmptyAtNow(page)
    await openMenu(page, 'Metrics')
    await expectStreak(page, 'Current streak', 0)
    await expectStreak(page, 'Longest streak', 0)
  })

  test('a run ending yesterday is current until today; logging today extends it', async ({ page }) => {
    // Current: 3, 2, 1 days ago. Longest: 13 to 10 days ago. A day with pages removed does not count.
    await openAtNow(page, oneBook([[13, 10], [12, 10], [11, 10], [10, 10], [5, 20], [5, -20], [3, 5], [2, 5], [1, 5]]))
    await openMenu(page, 'Metrics')
    await expectStreak(page, 'Current streak', 3, dayStart(3), dayStart(1))
    await expectStreak(page, 'Longest streak', 4, dayStart(13), dayStart(10))

    await back(page)
    await card(page, 'Book').getByRole('button', { name: '+1', exact: true }).click()
    await openMenu(page, 'Metrics')
    await expectStreak(page, 'Current streak', 4, dayStart(3), dayStart(0))
    // Two runs of 4 days now; which one is shown is not part of the rule.
    await expect(streak(page, 'Longest streak').locator('strong')).toHaveText('4 days')
  })

  test('a run that ended before yesterday is not current', async ({ page }) => {
    await openAtNow(page, oneBook([[2, 10]]))
    await openMenu(page, 'Metrics')
    await expectStreak(page, 'Current streak', 0)
    await expectStreak(page, 'Longest streak', 1, dayStart(2), dayStart(2))
  })
})

// ---- Comparison ----------------------------------------------------------------

test.describe('comparison with the period before', () => {
  test.beforeEach(async ({ page }) => {
    await openAtNow(page)
    await openMenu(page, 'Metrics')
  })

  // Worked out from the fixture's sessions.
  const CASES: [range: string, total: number, text: string][] = [
    // Today 82, yesterday 62: +20, 20/62 = 32%.
    ['Day', 82, '+20 pages (+32%) vs. yesterday'],
    // Days 0-6: 564. Days 7-13: 250 + 200 = 450. +114, 25%.
    ['Week', 564, '+114 pages (+25%) vs. the 7 days before'],
    // Days 0-29: 1,134. Days 30-59: 150 + 171 = 321. +813, 253%.
    ['Month', 1134, '+813 pages (+253%) vs. the 30 days before'],
    // July 2025 to June 2026: 2,217. July 2024 to June 2025: 326 (1984). +1,891, 580%.
    ['Year', 2217, '+1,891 pages (+580%) vs. the 12 months before'],
  ]

  for (const [name, pages, text] of CASES) {
    test(`${name}: ${text}`, async ({ page }) => {
      await range(page, name)
      await expect(total(page)).toHaveText(pagesText(pages))
      await expect(comparison(page)).toHaveText(text)
      // Under the period's total.
      const tileBox = (await page.locator('.pages-chart .tile').boundingBox())!
      expect((await comparison(page).boundingBox())!.y).toBeGreaterThanOrEqual(tileBox.y + tileBox.height - 1)
    })
  }

  test('Max has no comparison', async ({ page }) => {
    await range(page, 'Max')
    await expect(total(page)).toHaveText(pagesText(EXPECTED.allTime))
    await expect(comparison(page)).toHaveCount(0)
  })
})

test('comparison: a drop shows a minus sign; no percentage when the period before is empty', async ({ page }) => {
  await openAtNow(page, oneBook([[1, 50], [0, 10]]))
  await openMenu(page, 'Metrics')
  await range(page, 'Day')
  await expect(comparison(page)).toHaveText(/^[-−]40 pages \([-−]80%\) vs\. yesterday$/)
  await range(page, 'Week')
  await expect(comparison(page)).toHaveText('+60 pages vs. the 7 days before')
})

// ---- Pages per book -------------------------------------------------------------

test.describe('pages per book', () => {
  test.beforeEach(async ({ page }) => {
    await openAtNow(page)
  })

  const PER_BOOK: [range: string, rows: [string, number][]][] = [
    ['Day', [['Personas desconocidas', 82]]],
    ['Week', [['Personas desconocidas', 352], ['El nombre del viento', 212]]],
    ['Month', [['El nombre del viento', 662], ['Personas desconocidas', 352], ['Rayuela', 120]]],
    [
      'Year',
      [['El nombre del viento', 662], ['Dune', 612], ['Cien años de soledad', 471], ['Personas desconocidas', 352], ['Rayuela', 120]],
    ],
    [
      'Max',
      [
        ['El nombre del viento', 662],
        ['Dune', 612],
        ['Cien años de soledad', 471],
        ['Personas desconocidas', 352],
        ['1984', 326],
        ['Rayuela', 120],
      ],
    ],
  ]

  for (const [name, rows] of PER_BOOK) {
    test(`${name}: one row per book, largest first, adding up to the total`, async ({ page }) => {
      await openMenu(page, 'Metrics')
      await range(page, name)
      await expect(page.locator('.per-book').getByRole('heading', { name: 'Pages per book' })).toBeVisible()
      await expect
        .poll(() => barRows(page.locator('.per-book')))
        .toEqual(rows.map(([title, pages]) => [title, pagesText(pages)]))
      const sum = rows.reduce((acc, [, pages]) => acc + pages, 0)
      expect(amount(await total(page).innerText())).toBe(sum)
    })
  }

  test('a book erased for good becomes the last row, "Erased books"', async ({ page }) => {
    await openMenu(page, 'Trash (2)')
    answerNextQuestion(page, true)
    await page.getByRole('button', { name: 'Erase Rayuela for good' }).click()
    await expect(page.locator('.trash li')).toHaveCount(1)
    await back(page)
    await openMenu(page, 'Metrics')
    await range(page, 'Month')
    await expect
      .poll(() => barRows(page.locator('.per-book')))
      .toEqual([
        ['El nombre del viento', pagesText(662)],
        ['Personas desconocidas', pagesText(352)],
        ['Erased books', pagesText(120)],
      ])
  })

  test('a book whose pages in the period net to zero is left out', async ({ page }) => {
    await card(page, 'Sapiens').getByRole('button', { name: '+10' }).click()
    await setPage(page, 'Sapiens', 0)
    await expect(card(page, 'Sapiens').getByLabel('Current page')).toHaveValue('0')
    await openMenu(page, 'Metrics')
    await range(page, 'Day')
    await expect.poll(() => barRows(page.locator('.per-book'))).toEqual([['Personas desconocidas', pagesText(82)]])
  })
})

// ---- Year calendar ---------------------------------------------------------------

/** The calendar as the rules describe it, from the dummy data at NOW. */
function expectedCalendar() {
  const net = new Map<string, number>()
  for (const entry of dummyData(NOW).log) {
    const d = new Date(entry.date)
    const key = new Date(d.getFullYear(), d.getMonth(), d.getDate()).toDateString()
    net.set(key, (net.get(key) ?? 0) + entry.pages)
  }
  const today = dayStart(0)
  const sinceMonday = (today.getDay() + 6) % 7
  const first = new Date(today.getFullYear(), today.getMonth(), today.getDate() - sinceMonday - 52 * 7)
  const days: { date: Date; pages: number }[] = []
  for (let i = 0; ; i++) {
    const date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i)
    if (date > today) break
    days.push({ date, pages: net.get(date.toDateString()) ?? 0 })
  }
  const positive = days.map((d) => d.pages).filter((p) => p > 0)
  const level = (pages: number) =>
    pages <= 0 ? 0 : Math.ceil((4 * positive.filter((p) => p <= pages).length) / positive.length)
  return { first, days: days.map((d) => ({ ...d, label: `${fullDay.format(d.date)}: ${pagesText(d.pages)}`, level: level(d.pages) })) }
}

test.describe('year calendar', () => {
  test.beforeEach(async ({ page }) => {
    await openAtNow(page)
    await openMenu(page, 'Metrics')
  })

  test('53 week columns, Monday to Sunday, one button per day up to today', async ({ page }) => {
    const calendar = page.locator('.year-calendar')
    await expect(calendar.getByRole('heading', { name: 'Pages per day, last 12 months' })).toBeVisible()
    const weeks = calendar.locator('.calendar-week')
    await expect(weeks).toHaveCount(53)
    const { first, days } = expectedCalendar()
    expect(first.getDay()).toBe(1)
    // 52 full weeks and Monday to Wednesday of this week.
    expect(days).toHaveLength(52 * 7 + 3)

    const shown = await weeks.evaluateAll((columns) =>
      columns.map((column) =>
        [...column.querySelectorAll('.calendar-day')].map((el) => ({
          button: el.tagName === 'BUTTON',
          label: el.getAttribute('aria-label'),
          level: /level-(\d)/.exec(el.className)?.[1] ?? null,
        })),
      ),
    )
    expect(shown.every((column) => column.length === 7)).toBe(true)
    const flat = shown.flat()
    const buttons = flat.filter((d) => d.button)
    expect(buttons.map((d) => d.label)).toEqual(days.map((d) => d.label))
    expect(buttons.map((d) => Number(d.level))).toEqual(days.map((d) => d.level))
    // The last column: Monday to Wednesday are days, Thursday to Sunday are not.
    expect(shown[52].map((d) => d.button)).toEqual([true, true, true, false, false, false, false])
    // Every column starts on a Monday.
    for (let week = 0; week < 53; week++) expect(shown[week][0].label ?? '').toMatch(/^Mon, /)
  })

  test('shades: no pages is level 0, the top day is level 4', async ({ page }) => {
    const day = (daysAgo: number, pages: number) =>
      page.getByRole('button', { name: `${fullDay.format(dayStart(daysAgo))}: ${pagesText(pages)}`, exact: true })
    // 8 days ago: 250 pages, the most. 18 days ago: -30, no pages. 5 days ago: nothing.
    await expect(day(8, 250)).toHaveClass(/\blevel-4\b/)
    await expect(day(18, -30)).toHaveClass(/\blevel-0\b/)
    await expect(day(5, 0)).toHaveClass(/\blevel-0\b/)
    // Yesterday, 62 pages, the fewest of 15 days with pages: ceil(4 × 1/15) = 1.
    await expect(day(1, 62)).toHaveClass(/\blevel-1\b/)
  })

  test('tapping a day shows its date and pages below', async ({ page }) => {
    const label = `${fullDay.format(dayStart(8))}: ${pagesText(250)}`
    await page.getByRole('button', { name: label, exact: true }).click()
    await expect(page.locator('.calendar-status')).toHaveText(label)
    const today = `${fullDay.format(dayStart(0))}: ${pagesText(82)}`
    await page.getByRole('button', { name: today, exact: true }).click()
    await expect(page.locator('.calendar-status')).toHaveText(today)
  })

  test('the table lists the days with pages, newest first, adding up to the calendar', async ({ page }) => {
    const calendar = page.locator('.year-calendar')
    await calendar.getByText('View as table').click()
    const rows = await calendar.locator('.table-view tbody tr').evaluateAll((trs) =>
      trs.map((tr) => [tr.querySelector('th')?.textContent ?? '', tr.querySelector('td')?.textContent ?? '']),
    )
    const { days } = expectedCalendar()
    const withPages = days.filter((d) => d.pages !== 0).reverse()
    expect(rows).toEqual(withPages.map((d) => [fullDay.format(d.date), d.pages.toLocaleString('en-US')]))
    const sum = rows.reduce((acc, [, pages]) => acc + amount(pages), 0)
    expect(sum).toBe(days.reduce((acc, d) => acc + d.pages, 0))
    // Everything but 1984's session, 420 days ago, is inside the calendar.
    expect(sum).toBe(EXPECTED.allTime - 326)
  })

  test('it scrolls sideways inside its card and opens on the newest week', async ({ page }) => {
    const scroller = page.locator('.year-calendar .calendar-scroll')
    const sizes = await scroller.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth, left: el.scrollLeft }))
    expect(sizes.scroll).toBeGreaterThan(sizes.client)
    expect(sizes.left).toBeGreaterThan(0)
    expect(await sideOverflow(page)).toBe(0)
    const box = (await scroller.boundingBox())!
    const today = page.getByRole('button', { name: `${fullDay.format(dayStart(0))}: ${pagesText(82)}`, exact: true })
    const todayBox = (await today.boundingBox())!
    expect(todayBox.x).toBeGreaterThanOrEqual(box.x)
    expect(todayBox.x + todayBox.width).toBeLessThanOrEqual(box.x + box.width)
  })
})

// ---- Books finished ----------------------------------------------------------------

test.describe('books finished', () => {
  const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' })
  /** The last 12 months ending this month, with the books finished in each. */
  const months = (finished: Date[]) =>
    Array.from({ length: 12 }, (_, i) => {
      const start = new Date(NOW.getFullYear(), NOW.getMonth() - (11 - i), 1)
      const count = finished.filter((d) => d.getFullYear() === start.getFullYear() && d.getMonth() === start.getMonth()).length
      return `${monthLabel.format(start)}: ${booksText(count)}`
    })
  const columns = (page: Page) =>
    page.locator('.finished-chart .col').evaluateAll((cols) => cols.map((c) => c.getAttribute('aria-label')))

  test('last 12 months and all time, from the completion dates, without the trash', async ({ page }) => {
    await openAtNow(page)
    await openMenu(page, 'Metrics')
    await expect(page.getByRole('button', { name: 'Last 12 months', exact: true })).toBeVisible()
    // Cien años, 40 days ago (May 2026), and Dune, 200 days ago (November 2025). 1984 is in the trash.
    const expected = months([noonDaysAgo(40), noonDaysAgo(200)])
    expect(expected).toContain('May 2026: 1 book')
    expect(expected).toContain('November 2025: 1 book')
    await expect.poll(() => columns(page)).toEqual(expected)

    await page.locator('.finished-chart').getByText('View as table').click()
    const cells = await page.locator('.finished-chart .table-view tbody tr').evaluateAll((trs) =>
      trs.map((tr) => `${tr.querySelector('th')?.textContent}: ${tr.querySelector('td')?.textContent}`),
    )
    expect(cells).toEqual(expected.map((text) => text.replace(/ books?$/, '')))

    await page.getByRole('button', { name: 'All time', exact: true }).click()
    await expect.poll(() => columns(page)).toEqual(['2025: 1 book', '2026: 1 book'])
  })

  test('a book back from the trash counts again', async ({ page }) => {
    await openAtNow(page)
    await openMenu(page, 'Trash (2)')
    await page.locator('.trash li').filter({ hasText: '1984' }).getByRole('button', { name: 'Restore' }).click()
    await back(page)
    await openMenu(page, 'Metrics')
    // 1984 was finished 400 days ago: May 2025, outside the last 12 months.
    await expect.poll(() => columns(page)).toEqual(months([noonDaysAgo(40), noonDaysAgo(200)]))
    await page.getByRole('button', { name: 'All time', exact: true }).click()
    await expect.poll(() => columns(page)).toEqual(['2025: 2 books', '2026: 1 book'])
  })

  test('with nothing finished in the period the card says so', async ({ page }) => {
    const data = oneBook([[400, 10]])
    data.books[0] = { ...data.books[0], totalPages: 10, completedAt: noonDaysAgo(400).toISOString() }
    await openAtNow(page, data)
    await openMenu(page, 'Metrics')
    const chart = page.locator('.finished-chart')
    await expect(chart).toHaveText('No books finished in this period.')
    await expect(chart.locator('.col')).toHaveCount(0)
    await page.getByRole('button', { name: 'All time', exact: true }).click()
    await expect.poll(() => columns(page)).toEqual(['2025: 1 book', '2026: 0 books'])
  })

  test('an empty app has no books finished', async ({ page }) => {
    await openEmptyAtNow(page)
    await openMenu(page, 'Metrics')
    await expect(page.locator('.finished-chart')).toHaveText('No books finished in this period.')
  })
})

// ---- The existing pages chart ------------------------------------------------------

test('the period picker recomputes everything and leaves the pages chart as it was', async ({ page }) => {
  await openAtNow(page)
  await openMenu(page, 'Metrics')
  const cols = page.locator('.pages-chart .col')
  for (const [name, pages, count] of [
    ['Day', EXPECTED.today, 24],
    ['Week', EXPECTED.week, 7],
    ['Month', EXPECTED.month, 30],
    ['Year', EXPECTED.year, 12],
  ] as const) {
    await range(page, name)
    await expect(total(page)).toHaveText(pagesText(pages))
    await expect(cols).toHaveCount(count)
    const perBook = await barRows(page.locator('.per-book'))
    const perGenre = await barRows(page.locator('.per-genre'))
    expect(perBook.reduce((sum, [, text]) => sum + amount(text), 0), name).toBe(pages)
    expect(perGenre.reduce((sum, [, text]) => sum + amount(text), 0), name).toBe(pages)
    await expect(page.locator('.per-book .hint')).toHaveText(
      { Day: 'Today', Week: 'Last 7 days', Month: 'Last 30 days', Year: 'Last 12 months' }[name],
    )
  }
})
