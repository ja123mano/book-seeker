// F-029: reading goals. The clock is fixed at NOW (Wednesday 17 June 2026,
// 14:00) and the dummy data is built from the same moment.
import { readFile } from 'node:fs/promises'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { dummyBackup, dummyData } from './fixtures/dummyData.ts'
import {
  customData,
  netByDaysAgo,
  noonDaysAgo,
  NOW,
  openAtNow,
  openEmptyAtNow,
  stored,
} from './feature-helpers.ts'
import { addBook, answerNextQuestion, card, openMenu, seedApp, setPage } from './helpers.ts'

const YEAR = NOW.getFullYear()
const homeGoals = (page: Page) => page.locator('header .goals')
const goalLine = (scope: Locator, text: string) => scope.locator('.goal').filter({ hasText: text })
const storedGoals = async (page: Page) => (await stored(page)).profile?.goals

/** Checks one goal line: its text, its bar's name and values, and whether it is met. */
async function expectGoal(scope: Locator, text: string, done: number, goal: number) {
  const line = goalLine(scope, text)
  await expect(line).toHaveCount(1)
  await expect(line.locator('span').first()).toHaveText(text)
  const bar = line.getByRole('progressbar', { name: text, exact: true })
  await expect(bar).toHaveAttribute('aria-valuenow', String(Math.max(0, done)))
  await expect(bar).toHaveAttribute('aria-valuemax', String(goal))
  if (done >= goal) await expect(line).toHaveClass(/\bmet\b/)
  else await expect(line).not.toHaveClass(/\bmet\b/)
}

/** On how many of the last 30 days, today included, the net pages reached `goal`. */
function daysMet(goal: number) {
  const net = netByDaysAgo(dummyData(NOW).log)
  let met = 0
  for (let back = 0; back < 30; back++) if ((net.get(back) ?? 0) >= goal) met++
  return met
}

test.describe('the profile', () => {
  test.beforeEach(async ({ page }) => {
    await openEmptyAtNow(page)
    await openMenu(page, 'Profile')
  })

  test('has a Goals group whose fields save at once; empty or 0 removes the goal', async ({ page }) => {
    const group = page.getByRole('group', { name: 'Goals' })
    const perDay = group.getByLabel('Pages per day')
    const perYear = group.getByLabel('Books per year')
    await expect(perDay).toHaveValue('')
    await expect(perYear).toHaveValue('')

    await perDay.fill('20')
    await expect.poll(() => storedGoals(page)).toEqual({ pagesPerDay: 20 })
    await perYear.fill('5')
    await expect.poll(() => storedGoals(page)).toEqual({ pagesPerDay: 20, booksPerYear: 5 })
    await perDay.fill('')
    await expect.poll(() => storedGoals(page)).toEqual({ booksPerYear: 5 })
    await perYear.fill('0')
    await expect.poll(() => storedGoals(page)).toEqual({})

    // Kept after a reload.
    await perDay.fill('35')
    await page.reload()
    await openMenu(page, 'Profile')
    await expect(page.getByLabel('Pages per day')).toHaveValue('35')
    await expect(page.getByLabel('Books per year')).toHaveValue('')
  })

  test('with no goal the book list shows nothing extra', async ({ page }) => {
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await addBook(page, { title: 'Dune', total: 100, read: 10 })
    await expect(page.locator('.summary')).toBeVisible()
    await expect(homeGoals(page)).toHaveCount(0)
    await expect(page.getByRole('group', { name: 'Goals' })).toHaveCount(0)
  })
})

test.describe('with the dummy data', () => {
  test.beforeEach(async ({ page }) => {
    await openAtNow(page)
  })

  test('the book list shows both goals under the summary', async ({ page }) => {
    const group = page.getByRole('group', { name: 'Goals' })
    await expect(group).toBeVisible()
    await expect(homeGoals(page)).toHaveCount(1)
    expect((await group.boundingBox())!.y).toBeGreaterThan((await page.locator('.summary').boundingBox())!.y)
    await expect(group.locator('.goal')).toHaveCount(2)
    // 82 pages today; of the finished books in the list only Cien años was finished this year.
    await expectGoal(group, 'Today: 82 of 30 pages', 82, 30)
    await expectGoal(group, `${YEAR}: 1 of 12 books`, 1, 12)
  })

  test('a met goal takes the finished color, in two themes', async ({ page }) => {
    const color = (locator: Locator) =>
      locator.evaluate((el) => {
        ;(el as HTMLElement).style.transition = 'none'
        return getComputedStyle(el).backgroundColor
      })
    const metFill = page.locator('header .goal.met .bar-fill')
    const openFill = page.locator('header .goal:not(.met) .bar-fill')
    const doneFill = card(page, 'Dune').locator('.bar-fill')
    await expect(card(page, 'Dune')).toHaveClass(/done/)
    for (const theme of ['light', 'blue']) {
      await page.evaluate((name) => (document.documentElement.dataset.theme = name), theme)
      expect(await color(metFill), theme).toBe(await color(doneFill))
      expect(await color(openFill), theme).not.toBe(await color(doneFill))
    }
  })

  test('the daily line follows net pages: removed pages lower it, never below 0 on the bar', async ({ page }) => {
    // 352 → 252: 100 pages removed today, net -18.
    await setPage(page, 'Personas desconocidas', 252)
    await expectGoal(homeGoals(page), 'Today: -18 of 30 pages', -18, 30)
  })

  test('pages for yesterday do not change the daily line', async ({ page }) => {
    await card(page, 'Sapiens').getByLabel('Reading day').selectOption('yesterday')
    await card(page, 'Sapiens').getByRole('button', { name: '+25' }).click()
    await expect(card(page, 'Sapiens').getByLabel('Current page')).toHaveValue('25')
    await expectGoal(homeGoals(page), 'Today: 82 of 30 pages', 82, 30)
  })

  test('the yearly line counts by completion date, without the trash, and updates on confirmation', async ({ page }) => {
    // 1984, finished last year, back from the trash: still 1 this year.
    await openMenu(page, 'Trash (2)')
    await page.locator('.trash li').filter({ hasText: '1984' }).getByRole('button', { name: 'Restore' }).click()
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await expectGoal(homeGoals(page), `${YEAR}: 1 of 12 books`, 1, 12)

    await card(page, 'El nombre del viento').getByRole('button', { name: 'Complete book?' }).click()
    await expectGoal(homeGoals(page), `${YEAR}: 2 of 12 books`, 2, 12)

    // A book finished this year that goes to the trash stops counting.
    await page.getByRole('button', { name: 'Continue' }).click()
    await card(page, 'Cien años de soledad').getByRole('button', { name: 'Edit' }).click()
    await page.getByRole('button', { name: 'Delete' }).click()
    await expectGoal(homeGoals(page), `${YEAR}: 1 of 12 books`, 1, 12)
  })

  test('Metrics shows the goals card and the days the daily goal was met (goal 30)', async ({ page }) => {
    await openMenu(page, 'Metrics')
    const goals = page.locator('.card.goals')
    await expect(goals.getByRole('heading', { name: 'Goals' })).toBeVisible()
    await expectGoal(goals, 'Today: 82 of 30 pages', 82, 30)
    await expectGoal(goals, `${YEAR}: 1 of 12 books`, 1, 12)
    // Worked out by hand from the fixture: 0, 1, 2, 3, 4, 6, 8, 12 and 20 days ago.
    expect(daysMet(30)).toBe(9)
    await expect(goals).toContainText(`Daily goal met on ${daysMet(30)} of the last 30 days`)
  })

  test('the goals come in the backup file', async ({ page }) => {
    const download = page.waitForEvent('download')
    await openMenu(page, 'Save backup')
    const saved = JSON.parse(await readFile(await (await download).path(), 'utf8'))
    expect(saved.profile.goals).toEqual({ pagesPerDay: 30, booksPerYear: 12 })
  })
})

test('Metrics counts the days against the goal as it is now (goal 100)', async ({ page }) => {
  const data = dummyData(NOW)
  data.profile.goals = { pagesPerDay: 100 }
  await openAtNow(page, data)
  await openMenu(page, 'Metrics')
  const goals = page.locator('.card.goals')
  // 3, 6, 8, 12 and 20 days ago; 100 pages exactly counts.
  expect(daysMet(100)).toBe(5)
  await expect(goals).toContainText(`Daily goal met on ${daysMet(100)} of the last 30 days`)
  await expectGoal(goals, 'Today: 82 of 100 pages', 82, 100)
  await expect(goals.locator('.goal')).toHaveCount(1)
})

test('Metrics: days outside the last 30 do not count, today does', async ({ page }) => {
  const books = [
    { id: 'b', title: 'Book', author: '', totalPages: 1000, pagesRead: 150, updatedAt: NOW.toISOString() },
  ]
  // 30 days ago is outside the last 30 days; 29 days ago and today are inside.
  const log = [
    { bookId: 'b', date: noonDaysAgo(30).toISOString(), pages: 50 },
    { bookId: 'b', date: noonDaysAgo(29).toISOString(), pages: 50 },
    { bookId: 'b', date: NOW.toISOString(), pages: 50 },
  ]
  await openAtNow(page, customData(books, log, { profile: { name: '', genres: [], authors: [], goals: { pagesPerDay: 50 } } }))
  await openMenu(page, 'Metrics')
  await expect(page.locator('.card.goals')).toContainText('Daily goal met on 2 of the last 30 days')
})

test('the lines update as pages are logged and a book is confirmed, with no banner for a goal', async ({ page }) => {
  await openEmptyAtNow(page)
  await openMenu(page, 'Profile')
  await page.getByLabel('Pages per day').fill('30')
  await page.getByLabel('Books per year').fill('1')
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expectGoal(homeGoals(page), 'Today: 0 of 30 pages', 0, 30)
  await expectGoal(homeGoals(page), `${YEAR}: 0 of 1 books`, 0, 1)

  await addBook(page, { title: 'Dune', total: 100 })
  await card(page, 'Dune').getByRole('button', { name: '+25' }).click()
  await expectGoal(homeGoals(page), 'Today: 25 of 30 pages', 25, 30)
  await card(page, 'Dune').getByRole('button', { name: '+10' }).click()
  await expectGoal(homeGoals(page), 'Today: 35 of 30 pages', 35, 30)
  // Reaching a goal celebrates nothing.
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.confetti')).toHaveCount(0)

  await setPage(page, 'Dune', 100)
  await expectGoal(homeGoals(page), 'Today: 100 of 30 pages', 100, 30)
  await card(page, 'Dune').getByRole('button', { name: 'Complete book?' }).click()
  await expectGoal(homeGoals(page), `${YEAR}: 1 of 1 books`, 1, 1)
})

test('restoring a backup brings the goals back', async ({ page }) => {
  await openEmptyAtNow(page)
  await openMenu(page, 'Profile')
  await page.getByLabel('Pages per day').fill('45')
  await page.getByLabel('Books per year').fill('7')
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  const download = page.waitForEvent('download')
  await openMenu(page, 'Save backup')
  const file = await (await download).path()

  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(homeGoals(page)).toHaveCount(0)
  answerNextQuestion(page, true)
  await page.locator('input[type=file][accept*=json]').setInputFiles(file)
  await expect(page.getByRole('status')).toContainText('Backup restored.')
  await expectGoal(homeGoals(page), 'Today: 0 of 45 pages', 0, 45)
  await expectGoal(homeGoals(page), `${YEAR}: 0 of 7 books`, 0, 7)
  await openMenu(page, 'Profile')
  await expect(page.getByLabel('Pages per day')).toHaveValue('45')
  await expect(page.getByLabel('Books per year')).toHaveValue('7')
})

test('the dummy backup restores its goals', async ({ page }) => {
  await openEmptyAtNow(page)
  answerNextQuestion(page, true)
  await page.locator('input[type=file][accept*=json]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(dummyBackup(NOW))),
  })
  await expect(page.getByRole('status')).toContainText('Backup restored.')
  expect(await storedGoals(page)).toEqual({ pagesPerDay: 30, booksPerYear: 12 })
  await expectGoal(homeGoals(page), 'Today: 82 of 30 pages', 82, 30)
})

test('the yearly goal starts again on 1 January', async ({ page }) => {
  const newYear = new Date(2027, 0, 1, 10)
  const lastDay = new Date(2026, 11, 31, 12)
  await page.clock.setFixedTime(newYear)
  await seedApp(
    page,
    customData(
      [
        {
          id: 'b',
          title: 'Book',
          author: '',
          totalPages: 10,
          pagesRead: 10,
          updatedAt: lastDay.toISOString(),
          completedAt: lastDay.toISOString(),
        },
      ],
      [{ bookId: 'b', date: lastDay.toISOString(), pages: 10 }],
      { profile: { name: '', genres: [], authors: [], goals: { booksPerYear: 3 } } },
    ),
  )
  await expectGoal(homeGoals(page), '2027: 0 of 3 books', 0, 3)
  await expect(homeGoals(page).locator('.goal')).toHaveCount(1)
})

test('goals in Spanish', async ({ page }) => {
  await openAtNow(page, dummyData(NOW, { language: 'es' }))
  const group = page.getByRole('group', { name: 'Metas' })
  await expectGoal(group, 'Hoy: 82 de 30 páginas', 82, 30)
  await expectGoal(group, `${YEAR}: 1 de 12 libros`, 1, 12)
  await openMenu(page, 'Métricas')
  const goals = page.locator('.card.goals')
  await expect(goals.getByRole('heading', { name: 'Metas' })).toBeVisible()
  await expectGoal(goals, 'Hoy: 82 de 30 páginas', 82, 30)
  await expect(goals).toContainText(`Meta diaria cumplida en ${daysMet(30)} de los últimos 30 días`)
})

