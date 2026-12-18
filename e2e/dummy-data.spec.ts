// Each feature added in v0.5.0, tested on the dummy data set
// (fixtures/dummyData.ts) instead of on books typed in by the test.
import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { readSheet } from 'read-excel-file/node'
import writeExcelFile from 'write-excel-file/node'
import {
  DUMMY_EXCEL_ROWS,
  dummyBackup,
  dummyData,
  EXPECTED,
  EXPECTED_AFTER_IMPORT,
} from './fixtures/dummyData.ts'
import { addBook, answerNextQuestion, card, menuPage, openMenu, seedApp } from './helpers.ts'

const summary = (page: Page) => page.locator('.summary')
const home = (page: Page) => page.getByRole('heading', { name: 'My books' })
const noBanner = (page: Page) => expect(page.getByRole('dialog')).toBeHidden()

// Covers are pictures on Google's servers; the tests answer with a blank one.
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==',
  'base64',
)

test.beforeEach(async ({ page }) => {
  await page.route('https://books.google.com/**', (route) =>
    route.fulfill({ contentType: 'image/png', body: PIXEL }),
  )
})

test.describe('with the dummy data stored', () => {
  test.beforeEach(async ({ page }) => {
    await seedApp(page, dummyData(new Date()))
  })

  test('the list shows every kind of book in the data', async ({ page }) => {
    await expect(summary(page)).toHaveText(
      `${EXPECTED.books} books · ${EXPECTED.finished} finished · 2,097 pages read`,
    )
    await expect(page.locator('.books .card h2')).toHaveText([
      'Personas desconocidas',
      'Cien años de soledad',
      'Dune',
      'El nombre del viento',
      'Sapiens',
    ])
    // In progress, with its cover.
    await expect(card(page, 'Personas desconocidas')).toContainText('63.77%')
    await expect(card(page, 'Personas desconocidas')).toContainText('200 pages left')
    await expect(card(page, 'Personas desconocidas').locator('img.cover')).toBeVisible()
    // Finished.
    for (const title of ['Cien años de soledad', 'Dune']) {
      await expect(card(page, title)).toHaveClass(/done/)
      await expect(card(page, title)).toContainText('Finished')
    }
    // At its last page, waiting for the user.
    await expect(card(page, 'El nombre del viento')).not.toHaveClass(/done/)
    await expect(card(page, 'El nombre del viento')).toContainText('All pages read')
    await expect(page.getByRole('button', { name: 'Complete book?' })).toHaveCount(1)
    // Not started.
    await expect(card(page, 'Sapiens')).toContainText('0.00%')
    await noBanner(page)

    const menu = await menuPage(page)
    await expect(menu).toContainText('Ana')
    await expect(menu.getByRole('button', { name: `Trash (${EXPECTED.inTrash})` })).toBeVisible()
  })

  test('completion (F-025): the banner counts pages, days from the reading log, and books read', async ({ page }) => {
    await card(page, 'El nombre del viento').getByRole('button', { name: 'Complete book?' }).click()
    const banner = page.getByRole('dialog', { name: 'Congratulations!' })
    await expect(banner).toContainText('You finished reading El nombre del viento')
    await expect(banner.locator('.facts li')).toHaveText([
      '662pages',
      `${EXPECTED.vientoDays}days`,
      `${EXPECTED.finished + 1}books read`,
    ])
    await banner.getByRole('button', { name: 'Continue' }).click()

    await expect(card(page, 'El nombre del viento')).toHaveClass(/done/)
    await expect(summary(page)).toContainText(`${EXPECTED.finished + 1} finished`)
    await openMenu(page, 'Metrics')
    await expect(page.locator('.tile').filter({ hasText: 'Books read' })).toContainText(
      String(EXPECTED.finished + 1),
    )
  })

  test('completion (F-025): a finished book that loses pages is unfinished again', async ({ page }) => {
    const dune = card(page, 'Dune')
    const field = dune.getByLabel('Current page')
    await field.fill('500')
    await field.press('Enter')
    await expect(dune).not.toHaveClass(/done/)
    await expect(dune).toContainText('112 pages left')
    await expect(summary(page)).toContainText(`${EXPECTED.finished - 1} finished`)

    await field.fill('612')
    await field.press('Enter')
    await expect(dune.getByRole('button', { name: 'Complete book?' })).toBeVisible()
    await noBanner(page)
    await expect(summary(page)).toContainText(`${EXPECTED.finished - 1} finished`)
  })

  test('metrics (F-009): tiles and every chart period add up to the reading log', async ({ page }) => {
    await openMenu(page, 'Metrics')
    await expect(page.locator('.tile').filter({ hasText: 'Books read' })).toContainText(
      String(EXPECTED.finished),
    )
    await expect(page.locator('.tile').filter({ hasText: 'Pages read' })).toContainText('2,097')

    const total = page.locator('.card > .tile strong')
    const columns = page.locator('.pages-chart .col')
    const pages = (n: number) => `${n.toLocaleString('en-US')} pages`

    await expect(total).toHaveText(pages(EXPECTED.week))
    await expect(columns).toHaveCount(7)
    await expect(columns.last()).toHaveAttribute('aria-label', /: 82 pages$/)

    await page.getByRole('button', { name: 'Day', exact: true }).click()
    await expect(total).toHaveText(pages(EXPECTED.today))
    await expect(columns).toHaveCount(24)

    await page.getByRole('button', { name: 'Month', exact: true }).click()
    await expect(total).toHaveText(pages(EXPECTED.month))
    await expect(columns).toHaveCount(30)
    // 18 days ago pages were removed: that day's bar hangs below zero.
    await expect(page.locator('.col-bar.negative')).toHaveCount(1)
    await expect(columns.nth(29 - 18)).toHaveAttribute('aria-label', /: -30 pages$/)

    await page.getByRole('button', { name: 'Year', exact: true }).click()
    await expect(total).toHaveText(pages(EXPECTED.year))
    await expect(columns).toHaveCount(12)

    await page.getByRole('button', { name: 'Max', exact: true }).click()
    await expect(total).toHaveText(pages(EXPECTED.allTime))
    // The oldest session is 420 days back: 14 or 15 monthly bars, by the calendar.
    expect([14, 15]).toContain(await columns.count())

    // The table view lists the same numbers as the bars.
    await page.locator('.pages-chart').getByText('View as table').click()
    const cells = await page.locator('.pages-chart .table-view tbody td').allTextContents()
    expect(cells).toHaveLength(await columns.count())
    const sum = cells.reduce((acc, text) => acc + Number(text.replace(/,/g, '')), 0)
    expect(sum).toBe(EXPECTED.allTime)
  })

  test('backup (F-021): the saved file holds exactly what is stored', async ({ page }) => {
    const stored = await page.evaluate(() => ({
      books: JSON.parse(localStorage.getItem('book-seeker:books:v1')!),
      log: JSON.parse(localStorage.getItem('book-seeker:log:v1')!),
    }))
    const download = page.waitForEvent('download')
    await openMenu(page, 'Save backup')
    const saved = JSON.parse(await readFile(await (await download).path(), 'utf8'))

    expect(saved).toMatchObject({ app: 'book-seeker', format: 1 })
    expect(saved.books).toEqual(stored.books)
    expect(saved.books).toHaveLength(EXPECTED.books + EXPECTED.inTrash)
    expect(saved.log).toEqual(stored.log)
    expect(saved.log).toHaveLength(EXPECTED.logEntries)
    expect(saved.profile).toEqual({
      name: 'Ana',
      genres: ['fantasy', 'scienceFiction', 'mystery'],
      authors: ['Frank Herbert', 'Gabriel García Márquez'],
      goals: { pagesPerDay: 30, booksPerYear: 12 },
    })
    expect(saved.settings).toEqual({})
    expect(Date.parse(saved.exportedAt)).not.toBeNaN()
  })

  test('Excel export (F-021): one row per book in the list, none from the trash', async ({ page }) => {
    const download = page.waitForEvent('download')
    await openMenu(page, 'Export Excel')
    const rows = await readSheet(await (await download).path())
    expect(rows).toEqual([
      ['Title', 'Author', 'Total pages', 'Pages read', 'Genre'],
      ['Personas desconocidas', 'John Katzenbach', 552, 352, 'Thriller and suspense'],
      ['Cien años de soledad', 'Gabriel García Márquez', 471, 471, 'Classics'],
      ['Dune', 'Frank Herbert', 612, 612, 'Science fiction'],
      ['El nombre del viento', 'Patrick Rothfuss', 662, 662, 'Fantasy'],
      // No genre: an empty cell.
      ['Sapiens', 'Yuval Noah Harari', 496, 0, null],
    ])
    await expect(page.getByRole('status')).toContainText(`Excel file created with ${EXPECTED.books} books.`)
  })

  test('Excel import (F-005): a sheet adds books, updates others and takes one out of the trash', async ({ page }, testInfo) => {
    const file = testInfo.outputPath('dummy-books.xlsx')
    await writeExcelFile(DUMMY_EXCEL_ROWS).toFile(file)

    // Saying no changes nothing.
    let asked = answerNextQuestion(page, false)
    await page.locator('input[type=file][accept*=xlsx]').setInputFiles(file)
    await expect.poll(() => asked.message).toBe(
      `The file has 5 books (${EXPECTED_AFTER_IMPORT.added} new, ${EXPECTED_AFTER_IMPORT.updated} updated). Import?`,
    )
    await expect(page.locator('.books .card')).toHaveCount(EXPECTED.books)

    asked = answerNextQuestion(page, true)
    await page.locator('input[type=file][accept*=xlsx]').setInputFiles(file)
    await expect(page.getByRole('status')).toContainText('Import done: 2 new, 3 updated.')
    await expect(summary(page)).toHaveText(
      `${EXPECTED_AFTER_IMPORT.books} books · ${EXPECTED_AFTER_IMPORT.finished} finished · 2,609 pages read`,
    )
    // More pages for a book in progress.
    await expect(card(page, 'Personas desconocidas').getByLabel('Current page')).toHaveValue('400')
    // Fewer pages for a finished book: it is no longer finished.
    await expect(card(page, 'DUNE')).not.toHaveClass(/done/)
    await expect(card(page, 'DUNE').getByLabel('Current page')).toHaveValue('300')
    // Back from the trash.
    await expect(card(page, 'Rayuela').getByLabel('Current page')).toHaveValue('200')
    // New and already at its last page: it asks to be confirmed, with no celebration.
    await expect(card(page, 'La sombra del viento').getByRole('button', { name: 'Complete book?' })).toBeVisible()
    await expect(card(page, 'Ficciones')).toContainText('0.00%')
    await noBanner(page)

    const menu = await menuPage(page)
    await expect(menu.getByRole('button', { name: `Trash (${EXPECTED_AFTER_IMPORT.inTrash})` })).toBeVisible()
  })

  test('trash (F-004): a finished book comes back finished, without a celebration', async ({ page }) => {
    await openMenu(page, `Trash (${EXPECTED.inTrash})`)
    const trashed = page.locator('.trash li')
    await expect(trashed).toHaveCount(2)
    await expect(trashed.filter({ hasText: 'Rayuela' })).toContainText('Julio Cortázar · 120 / 600 pages')
    await trashed.filter({ hasText: '1984' }).getByRole('button', { name: 'Restore' }).click()
    await expect(trashed).toHaveCount(1)
    await page.getByRole('button', { name: 'Back' }).click()

    await expect(card(page, '1984')).toHaveClass(/done/)
    await noBanner(page)
    await expect(summary(page)).toHaveText(
      `${EXPECTED.books + 1} books · ${EXPECTED.finished + 1} finished · 2,423 pages read`,
    )
  })

  test('back button (F-024): it leaves every screen, the form and the banner, one at a time', async ({ page }) => {
    for (const [item, heading] of [
      ['Profile', 'Profile'],
      ['Metrics', 'Metrics'],
      [`Trash (${EXPECTED.inTrash})`, 'Trash'],
      ['Settings', 'Settings'],
      ['Help', 'Help'],
      ['About', 'About'],
    ]) {
      await openMenu(page, item)
      await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
      await page.goBack()
      await expect(home(page)).toBeVisible()
    }

    await card(page, 'Sapiens').getByRole('button', { name: 'Edit' }).click()
    await expect(page.getByRole('dialog', { name: 'Edit book' })).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('dialog', { name: 'Edit book' })).toBeHidden()

    // Back closes the banner; the book stays finished.
    await card(page, 'El nombre del viento').getByRole('button', { name: 'Complete book?' }).click()
    await expect(page.getByRole('dialog', { name: 'Congratulations!' })).toBeVisible()
    await page.goBack()
    await noBanner(page)
    await expect(card(page, 'El nombre del viento')).toHaveClass(/done/)

    await expect(home(page)).toBeVisible()
    await expect.poll(() => page.evaluate(() => history.state)).toEqual({ bsDepth: 0 })
    await expect(page.locator('.books .card')).toHaveCount(EXPECTED.books)
  })

  test('book form (F-003): editing asks before discarding a change, and keeps the book as it was', async ({ page }) => {
    await card(page, 'Dune').getByRole('button', { name: 'Edit' }).click()
    const form = page.getByRole('dialog', { name: 'Edit book' })
    const title = page.getByLabel('Title', { exact: true })
    await expect(title).toHaveValue('Dune')
    await expect(page.getByLabel('Total pages')).toHaveValue('612')

    await title.fill('Dune Messiah')
    let asked = answerNextQuestion(page, false)
    await page.getByRole('button', { name: 'Cancel' }).click()
    await expect.poll(() => asked.message).toBe('Discard your unsaved changes?')
    await expect(form).toBeVisible()
    await expect(title).toHaveValue('Dune Messiah')

    asked = answerNextQuestion(page, true)
    await page.keyboard.press('Escape')
    await expect(form).toBeHidden()
    await expect(page.locator('.books .card h2')).toContainText(['Dune'])
    await expect(page.getByText('Dune Messiah')).toHaveCount(0)

    // Saving an edit that keeps the book at its last page keeps it finished.
    await card(page, 'Dune').getByRole('button', { name: 'Edit' }).click()
    await page.getByLabel('Author', { exact: true }).fill('F. Herbert')
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(card(page, 'Dune')).toContainText('F. Herbert')
    await expect(card(page, 'Dune')).toHaveClass(/done/)
  })
})

test('migration (F-025): on a device from an earlier version, books at their last page are finished', async ({ page }) => {
  await seedApp(page, dummyData(new Date()), { migrated: false })
  // No button and no celebration: before v0.5.0 such a book already read "Finished".
  await expect(card(page, 'El nombre del viento')).toHaveClass(/done/)
  await expect(page.getByRole('button', { name: 'Complete book?' })).toHaveCount(0)
  await noBanner(page)
  await expect(summary(page)).toContainText(`${EXPECTED.finished + 1} finished`)

  // It happens once. A book that reaches its last page afterwards asks.
  await page.reload()
  await card(page, 'Personas desconocidas').getByLabel('Current page').fill('552')
  await card(page, 'Personas desconocidas').getByLabel('Current page').press('Enter')
  await expect(card(page, 'Personas desconocidas').getByRole('button', { name: 'Complete book?' })).toBeVisible()
})

test('finished color (F-025) and language come from the stored settings', async ({ page }) => {
  await seedApp(page, dummyData(new Date(), { language: 'es', theme: 'blue' }))
  await expect(page.getByRole('heading', { name: 'Libros leídos' })).toBeVisible()
  await expect(summary(page)).toHaveText(/^5 libros · 2 terminados · 2\.?097 páginas leídas$/)
  await expect(card(page, 'Personas desconocidas').locator('.stats strong')).toHaveText(/^63,77\s%$/)
  await expect(card(page, 'El nombre del viento').getByRole('button', { name: '¿Completar libro?' })).toBeVisible()

  const barColor = (title: string) =>
    card(page, title).locator('.bar-fill').evaluate((el) => getComputedStyle(el).backgroundColor)
  // The Blue theme: blue while reading, dark gold once finished.
  expect(await barColor('Personas desconocidas')).toBe('rgb(31, 95, 196)')
  expect(await barColor('Dune')).toBe('rgb(149, 90, 6)')

  // The Spanish banner.
  await card(page, 'El nombre del viento').getByRole('button', { name: '¿Completar libro?' }).click()
  const banner = page.getByRole('dialog', { name: '¡Felicidades!' })
  await expect(banner).toContainText('Terminaste de leer El nombre del viento')
  await expect(banner.locator('.facts li')).toHaveText(['662páginas', `${EXPECTED.vientoDays}días`, '3libros leídos'])
  await banner.getByRole('button', { name: 'Continuar' }).click()
  await expect(card(page, 'El nombre del viento')).toContainText('Terminado')
})

test('restore (F-021): the dummy backup replaces what was on the device', async ({ page }) => {
  await page.goto('/')
  await addBook(page, { title: 'Temporary', total: 100, read: 40 })
  const backup = {
    name: 'dummy-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(dummyBackup(new Date(), { language: 'es', theme: 'green' }))),
  }
  const input = page.locator('input[type=file][accept*=json]')

  // The question says what the file holds. Saying no changes nothing.
  let asked = answerNextQuestion(page, false)
  await input.setInputFiles(backup)
  await expect
    .poll(() => asked.message)
    .toContain(`${EXPECTED.books} books, ${EXPECTED.inTrash} in the trash and ${EXPECTED.logEntries} reading log entries`)
  await expect(card(page, 'Temporary')).toBeVisible()
  await expect(page.locator('.books .card')).toHaveCount(1)

  asked = answerNextQuestion(page, true)
  await input.setInputFiles(backup)
  // The backup's own settings apply at once: Spanish, Green theme.
  await expect(page.getByRole('status')).toContainText('Copia de seguridad restaurada.')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'green')
  await expect(card(page, 'Temporary')).toHaveCount(0)
  await expect(page.locator('.books .card')).toHaveCount(EXPECTED.books)
  await expect(summary(page)).toHaveText(/^5 libros · 2 terminados · 2\.?097 páginas leídas$/)
  await expect(card(page, 'Dune')).toHaveClass(/done/)

  // Profile, trash and reading log came with it, and survive a reload.
  await page.reload()
  await openMenu(page, 'Métricas')
  await expect(page.locator('.card > .tile strong')).toHaveText(/^564 páginas$/)
  await page.getByRole('button', { name: 'Volver' }).click()
  await openMenu(page, 'Perfil')
  await expect(page.getByLabel('Nombre o apodo')).toHaveValue('Ana')
  await expect(page.getByRole('button', { name: 'Fantasía' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.authors li')).toHaveText(['Frank Herbert', 'Gabriel García Márquez'])
  await page.getByRole('button', { name: 'Volver' }).click()
  await openMenu(page, 'Papelera (2)')
  await expect(page.locator('.trash li')).toHaveCount(EXPECTED.inTrash)
})
