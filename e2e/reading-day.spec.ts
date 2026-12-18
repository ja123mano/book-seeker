// F-027: the date of a progress update. The clock is fixed at NOW (Wednesday
// 17 June 2026, 14:00), and the dummy data is built from the same moment.
import { expect, test, type Page } from '@playwright/test'
import { EXPECTED } from './fixtures/dummyData.ts'
import { isoDay, noonDaysAgo, NOW, openAtNow, pagesText, stored } from './feature-helpers.ts'
import { card, openMenu, setPage } from './helpers.ts'

const daySelect = (page: Page, title: string) => card(page, title).getByLabel('Reading day')
const dateField = (page: Page, title: string) => card(page, title).getByLabel('Date', { exact: true })
const lastEntry = async (page: Page) => (await stored(page)).log.at(-1)
const logLength = async (page: Page) => (await stored(page)).log.length

test.beforeEach(async ({ page }) => {
  await openAtNow(page)
})

test('cards not at their last page have the reading day select; cards at the last page do not', async ({ page }) => {
  for (const title of ['Personas desconocidas', 'Sapiens']) {
    const select = daySelect(page, title)
    await expect(select, title).toBeVisible()
    await expect(select).toHaveValue('today')
    const options = await select.locator('option').evaluateAll((list) =>
      list.map((o) => [(o as HTMLOptionElement).value, o.textContent]),
    )
    expect(options).toEqual([
      ['today', 'Today'],
      ['yesterday', 'Yesterday'],
      ['other', 'Other date…'],
    ])
  }
  // Finished, and at the last page waiting for confirmation.
  for (const title of ['Cien años de soledad', 'Dune', 'El nombre del viento']) {
    await expect(card(page, title)).toBeVisible()
    await expect(daySelect(page, title), title).toHaveCount(0)
  }
})

test('"Other date…" shows a date field on yesterday, with today as the latest day', async ({ page }) => {
  await expect(dateField(page, 'Sapiens')).toHaveCount(0)
  await daySelect(page, 'Sapiens').selectOption('other')
  const field = dateField(page, 'Sapiens')
  await expect(field).toBeVisible()
  await expect(field).toHaveValue(isoDay(noonDaysAgo(1)))
  await expect(field).toHaveAttribute('max', isoDay(NOW))
})

test('an update with "Today" is dated now', async ({ page }) => {
  const before = await logLength(page)
  await card(page, 'Sapiens').getByRole('button', { name: '+10' }).click()
  await expect.poll(() => logLength(page)).toBe(before + 1)
  expect(await lastEntry(page)).toEqual({ bookId: 'dummy-sapiens', date: NOW.toISOString(), pages: 10 })
})

test('an update for "Yesterday" is logged at noon yesterday, then the select goes back to Today', async ({ page }) => {
  const before = await logLength(page)
  await daySelect(page, 'Personas desconocidas').selectOption('yesterday')
  await setPage(page, 'Personas desconocidas', 360)
  await expect.poll(() => logLength(page)).toBe(before + 1)
  expect(await lastEntry(page)).toEqual({
    bookId: 'dummy-personas',
    date: noonDaysAgo(1).toISOString(),
    pages: 8,
  })
  await expect(daySelect(page, 'Personas desconocidas')).toHaveValue('today')

  // The next update counts for today again.
  await card(page, 'Personas desconocidas').getByRole('button', { name: '+1', exact: true }).click()
  await expect.poll(() => logLength(page)).toBe(before + 2)
  expect(await lastEntry(page)).toEqual({ bookId: 'dummy-personas', date: NOW.toISOString(), pages: 1 })
})

test('an update for another date is logged at noon that day, also from the quick buttons', async ({ page }) => {
  const before = await logLength(page)
  const day = noonDaysAgo(7)
  await daySelect(page, 'Sapiens').selectOption('other')
  await dateField(page, 'Sapiens').fill(isoDay(day))
  await card(page, 'Sapiens').getByRole('button', { name: '+25' }).click()
  await expect.poll(() => logLength(page)).toBe(before + 1)
  expect(await lastEntry(page)).toEqual({ bookId: 'dummy-sapiens', date: day.toISOString(), pages: 25 })
  await expect(daySelect(page, 'Sapiens')).toHaveValue('today')
  await expect(dateField(page, 'Sapiens')).toHaveCount(0)
})

test('an update that changes nothing keeps the picked day', async ({ page }) => {
  const before = await logLength(page)
  await daySelect(page, 'Personas desconocidas').selectOption('yesterday')
  await setPage(page, 'Personas desconocidas', 352)
  await expect(card(page, 'Personas desconocidas').getByLabel('Current page')).toHaveValue('352')
  await expect(daySelect(page, 'Personas desconocidas')).toHaveValue('yesterday')
  expect(await logLength(page)).toBe(before)

  // The kept pick applies to the next real change.
  await setPage(page, 'Personas desconocidas', 355)
  await expect.poll(() => logLength(page)).toBe(before + 1)
  expect((await lastEntry(page))?.date).toBe(noonDaysAgo(1).toISOString())
})

test('a future date or today in the date field logs the pages now', async ({ page }) => {
  const before = await logLength(page)
  await daySelect(page, 'Sapiens').selectOption('other')
  await dateField(page, 'Sapiens').fill(isoDay(new Date(2026, 5, 20)))
  await card(page, 'Sapiens').getByRole('button', { name: '+10' }).click()
  await expect.poll(() => logLength(page)).toBe(before + 1)
  expect(await lastEntry(page)).toEqual({ bookId: 'dummy-sapiens', date: NOW.toISOString(), pages: 10 })

  await daySelect(page, 'Sapiens').selectOption('other')
  await dateField(page, 'Sapiens').fill(isoDay(NOW))
  await card(page, 'Sapiens').getByRole('button', { name: '+1', exact: true }).click()
  await expect.poll(() => logLength(page)).toBe(before + 2)
  expect(await lastEntry(page)).toEqual({ bookId: 'dummy-sapiens', date: NOW.toISOString(), pages: 1 })
})

test('the picked day belongs to one card', async ({ page }) => {
  await daySelect(page, 'Personas desconocidas').selectOption('yesterday')
  await expect(daySelect(page, 'Sapiens')).toHaveValue('today')
  const before = await logLength(page)
  await card(page, 'Sapiens').getByRole('button', { name: '+10' }).click()
  await expect.poll(() => logLength(page)).toBe(before + 1)
  expect((await lastEntry(page))?.date).toBe(NOW.toISOString())
  await expect(daySelect(page, 'Personas desconocidas')).toHaveValue('yesterday')
})

test('pages logged for yesterday count in the week and on yesterday, not in the day', async ({ page }) => {
  await daySelect(page, 'Sapiens').selectOption('yesterday')
  await setPage(page, 'Sapiens', 30)
  await expect(daySelect(page, 'Sapiens')).toHaveValue('today')

  await openMenu(page, 'Metrics')
  const total = page.locator('.pages-chart .tile strong')
  await expect(total).toHaveText(pagesText(EXPECTED.week + 30))
  const columns = page.locator('.pages-chart .col')
  await expect(columns).toHaveCount(7)
  // The fixture logged 62 pages yesterday; 30 more make 92. Today keeps its 82.
  await expect(columns.nth(5)).toHaveAttribute('aria-label', new RegExp(`: ${pagesText(92)}$`))
  await expect(columns.nth(6)).toHaveAttribute('aria-label', new RegExp(`: ${pagesText(82)}$`))
  const yesterday = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(noonDaysAgo(1))
  await expect(page.getByRole('button', { name: `${yesterday}: ${pagesText(92)}`, exact: true })).toHaveCount(1)

  await page.getByRole('button', { name: 'Day', exact: true }).click()
  await expect(total).toHaveText(pagesText(EXPECTED.today))
})

test('a book is finished on the day its last page was logged, not the day it is confirmed', async ({ page }) => {
  // Personas: first session 6 days ago; its last 200 pages logged for yesterday.
  await daySelect(page, 'Personas desconocidas').selectOption('yesterday')
  await setPage(page, 'Personas desconocidas', 552)
  await card(page, 'Personas desconocidas').getByRole('button', { name: 'Complete book?' }).click()
  const banner = page.getByRole('dialog', { name: 'Congratulations!' })
  // 11 to 16 June, both counted.
  await expect(banner.locator('.facts li').nth(1)).toHaveText('6days')
  await banner.getByRole('button', { name: 'Continue' }).click()
  const personas = (await stored(page)).books.find((b) => b.id === 'dummy-personas')
  expect(personas?.completedAt).toBe(noonDaysAgo(1).toISOString())
})

test('the dummy book waiting for confirmation is finished yesterday, after 12 days', async ({ page }) => {
  await card(page, 'El nombre del viento').getByRole('button', { name: 'Complete book?' }).click()
  const banner = page.getByRole('dialog', { name: 'Congratulations!' })
  await expect(banner.locator('.facts li').nth(1)).toHaveText(`${EXPECTED.vientoDays}days`)
  const viento = (await stored(page)).books.find((b) => b.id === 'dummy-viento')
  expect(viento?.completedAt).toBe(noonDaysAgo(1).toISOString())
})
