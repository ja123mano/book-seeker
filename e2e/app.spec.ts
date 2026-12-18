import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

interface NewBook {
  title: string
  author?: string
  total: number
  read?: number
}

async function addBook(page: Page, { title, author = '', total, read = 0 }: NewBook) {
  await page.getByRole('button', { name: 'Add book' }).click()
  await page.getByLabel('Title', { exact: true }).fill(title)
  await page.getByLabel('Author', { exact: true }).fill(author)
  await page.getByLabel('Total pages').fill(String(total))
  await page.getByLabel('Pages read').fill(String(read))
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('.sheet')).toBeHidden()
}

const card = (page: Page, title: string) => page.locator('.books .card').filter({ hasText: title })

async function openMenu(page: Page, item: string | RegExp) {
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: item }).click()
}

const setPage = async (page: Page, title: string, value: number) => {
  const input = card(page, title).getByLabel('Current page')
  await input.fill(String(value))
  await input.press('Enter')
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('a new install starts with an empty list', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'My books' })).toBeVisible()
  await expect(page.getByText('No books yet. Add your first one.')).toBeVisible()
  await expect(page.locator('.summary')).toHaveText('0 books · 0 finished · 0 pages read')
  await page.reload()
  await expect(page.locator('.books .card')).toHaveCount(0)
})

test('a device that was showing the unsaved sample book keeps it', async ({ page }) => {
  // What a device that opened v0.2.0 to v0.4.0 and never changed its list has stored.
  await page.evaluate(() => {
    localStorage.clear()
    localStorage.setItem('book-seeker:log:v1', '[]')
  })
  await page.reload()
  await expect(card(page, 'Personas Desconocidas')).toBeVisible()
  await page.reload()
  await expect(page.locator('.books .card')).toHaveCount(1)
})

test('a book card shows progress, with the bar as wide as the card', async ({ page }) => {
  await addBook(page, { title: 'Dune', author: 'Frank Herbert', total: 200, read: 50 })
  const dune = card(page, 'Dune')
  await expect(dune).toContainText('Frank Herbert')
  await expect(dune).toContainText('25.00%')
  await expect(dune).toContainText('150 pages left')
  await expect(page.locator('.summary')).toHaveText('1 book · 0 finished · 50 pages read')

  // Layout check. v0.3.0 shipped with this bar shrunk to 24px by another screen's styles.
  const bar = dune.getByRole('progressbar')
  await expect(bar).toHaveAttribute('aria-valuenow', '25')
  const cardBox = (await dune.boundingBox())!
  const barBox = (await bar.boundingBox())!
  expect(barBox.width).toBeGreaterThan(cardBox.width - 40)
  expect(barBox.height).toBeGreaterThanOrEqual(8)
  await expect
    .poll(async () => (await bar.locator('.bar-fill').boundingBox())!.width / barBox.width)
    .toBeCloseTo(0.25, 2)
})

test('progress updates from the quick buttons and the page field', async ({ page }) => {
  await addBook(page, { title: 'Dune', total: 200, read: 50 })
  const dune = card(page, 'Dune')
  await dune.getByRole('button', { name: '+10' }).click()
  await expect(dune).toContainText('30.00%')
  await expect(dune.getByLabel('Current page')).toHaveValue('60')

  await setPage(page, 'Dune', 120)
  await expect(dune).toContainText('60.00%')

  // Above the total and below zero are capped.
  await setPage(page, 'Dune', 999)
  await expect(dune.getByLabel('Current page')).toHaveValue('200')
  await setPage(page, 'Dune', -5)
  await expect(dune.getByLabel('Current page')).toHaveValue('0')
  await expect(dune).toContainText('200 pages left')
})

test('a book is finished only after the user confirms it', async ({ page }) => {
  await addBook(page, { title: 'Dune', total: 200, read: 190 })
  await addBook(page, { title: 'Emma', total: 300, read: 10 })
  const dune = card(page, 'Dune')
  await dune.getByRole('button', { name: '+10' }).click()

  // At the last page: a button, no celebration, not counted as finished.
  await expect(dune).toContainText('All pages read')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(dune).not.toHaveClass(/done/)
  await expect(page.locator('.summary')).toContainText('0 finished')

  await dune.getByRole('button', { name: 'Complete book?' }).click()
  const banner = page.getByRole('dialog', { name: 'Congratulations!' })
  await expect(banner).toContainText('You finished reading Dune')
  await expect(banner.locator('.facts li')).toHaveText(['200pages', '1day', '1book read'])
  await expect(page.locator('.confetti span')).not.toHaveCount(0)
  await banner.getByRole('button', { name: 'Continue' }).click()
  await expect(banner).toBeHidden()

  await expect(dune).toHaveClass(/done/)
  await expect(dune).toContainText('Finished')
  await expect(dune.getByRole('button', { name: 'Complete book?' })).toBeHidden()
  await expect(page.locator('.summary')).toContainText('1 finished')
  await openMenu(page, 'Metrics')
  await expect(page.locator('.tile').filter({ hasText: 'Books read' })).toContainText('1')
  await page.getByRole('button', { name: 'Back' }).click()

  // It stays finished after a reload, without celebrating again.
  await page.reload()
  await expect(dune).toHaveClass(/done/)
  await expect(page.getByRole('dialog')).toBeHidden()

  // Lowering the pages makes it unfinished; reaching the end asks again.
  await setPage(page, 'Dune', 150)
  await expect(dune).not.toHaveClass(/done/)
  await expect(page.locator('.summary')).toContainText('0 finished')
  await setPage(page, 'Dune', 200)
  await expect(dune.getByRole('button', { name: 'Complete book?' })).toBeVisible()
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('the finished color differs from the progress color in every theme', async ({ page }) => {
  await addBook(page, { title: 'Dune', total: 10, read: 10 })
  await addBook(page, { title: 'Emma', total: 10, read: 5 })
  await card(page, 'Dune').getByRole('button', { name: 'Complete book?' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()

  for (const theme of ['light', 'dark', 'orange', 'blue', 'green']) {
    await page.evaluate((name) => (document.documentElement.dataset.theme = name), theme)
    const color = (title: string) =>
      card(page, title).locator('.bar-fill').evaluate((el) => {
        el.style.transition = 'none'
        return getComputedStyle(el).backgroundColor
      })
    expect(await color('Dune'), theme).not.toBe(await color('Emma'))
  }
})

test('a deleted book goes to the trash and can be restored', async ({ page }) => {
  await addBook(page, { title: 'Dune', total: 200, read: 50 })
  await card(page, 'Dune').getByRole('button', { name: 'Edit' }).click()
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByRole('status')).toContainText('Book moved to the trash.')
  await expect(page.locator('.books .card')).toHaveCount(0)

  await openMenu(page, 'Trash (1)')
  await expect(page.getByRole('heading', { name: 'Trash' })).toBeVisible()
  await page.getByRole('button', { name: 'Restore' }).click()
  await expect(page.getByText('No deleted books.')).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(card(page, 'Dune')).toContainText('25.00%')
})

test('settings apply and survive a reload', async ({ page }) => {
  await openMenu(page, 'Settings')
  await page.getByRole('button', { name: 'Dark' }).click()
  await page.getByRole('button', { name: 'Large' }).click()
  await page.getByRole('button', { name: 'Español' }).click()
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible()

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('html')).toHaveAttribute('data-font', 'large')
  await expect(page.getByRole('heading', { name: 'Libros leídos' })).toBeVisible()
})

test('metrics show the totals and a chart of the pages read', async ({ page }) => {
  await addBook(page, { title: 'Dune', total: 200, read: 50 })
  await card(page, 'Dune').getByRole('button', { name: '+25' }).click()
  await openMenu(page, 'Metrics')

  await expect(page.locator('.tile').filter({ hasText: 'Pages read' })).toContainText('75')
  await expect(page.locator('.tile').filter({ hasText: 'Books read' })).toContainText('0')
  // One column per day of the week; only today's, the last, has a bar.
  const columns = page.locator('.chart .col')
  await expect(columns).toHaveCount(7)
  await expect(columns.last()).toHaveAttribute('aria-label', /: 75 pages$/)
  await expect(page.locator('.col-bar')).toHaveCount(1)
  const bar = (await columns.last().locator('.col-bar').boundingBox())!
  expect(bar.height).toBeGreaterThan(20)
  expect(bar.width).toBeGreaterThan(4)
  expect(bar.width).toBeLessThanOrEqual(24)

  // Axis numbers read left to right, on one line each. A page-wide wrapping
  // rule once broke them into one digit per line.
  const axis = page.locator('.gridline span')
  await expect(axis).toHaveText(['0', '50', '100'])
  for (const label of await axis.all()) {
    const box = (await label.boundingBox())!
    expect(box.height).toBeLessThan(18)
  }
  expect((await axis.last().boundingBox())!.width).toBeGreaterThan(14)

  await page.getByRole('button', { name: 'Month' }).click()
  await expect(columns).toHaveCount(30)
  await page.getByText('View as table').click()
  await expect(page.locator('table')).toContainText('75')
})

test("the phone's back button closes what is open instead of leaving the app", async ({ page }) => {
  const home = page.getByRole('heading', { name: 'My books' })

  await openMenu(page, 'Settings')
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
  await page.goBack()
  await expect(home).toBeVisible()

  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeHidden()

  await page.getByRole('button', { name: 'Add book' }).click()
  await expect(page.locator('.sheet')).toBeVisible()
  await page.goBack()
  await expect(page.locator('.sheet')).toBeHidden()
  await expect(home).toBeVisible()

  // Closing on screen leaves no stale history entries behind: after going in
  // and out several times, one step back still closes exactly one screen.
  for (const name of ['Help', 'About', 'Profile']) {
    await openMenu(page, name)
    await page.getByRole('button', { name: 'Back' }).click()
    await expect(home).toBeVisible()
  }
  await openMenu(page, 'Help')
  await page.goBack()
  await expect(home).toBeVisible()
  expect(await page.evaluate(() => history.state)).toEqual({ bsDepth: 0 })
  expect(page.url()).toBe('http://localhost:4173/')
})

test('a backup restores books, trash, reading log, profile and settings', async ({ page }) => {
  await addBook(page, { title: 'Dune', total: 200, read: 200 })
  await addBook(page, { title: 'Emma', total: 300, read: 10 })
  await addBook(page, { title: 'Gone', total: 50 })
  await card(page, 'Dune').getByRole('button', { name: 'Complete book?' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await card(page, 'Gone').getByRole('button', { name: 'Edit' }).click()
  await page.getByRole('button', { name: 'Delete' }).click()
  await openMenu(page, 'Profile')
  await page.getByLabel('Name or nickname').fill('Ana')
  await page.getByRole('button', { name: 'Back' }).click()
  await openMenu(page, 'Settings')
  await page.getByRole('button', { name: 'Blue' }).click()
  await page.getByRole('button', { name: 'Back' }).click()

  const download = page.waitForEvent('download')
  await openMenu(page, 'Save backup')
  const file = await (await download).path()
  expect((await download).suggestedFilename()).toMatch(/^book-seeker-backup-\d{4}-\d{2}-\d{2}\.json$/)
  const saved = JSON.parse(await readFile(file, 'utf8'))
  expect(saved.books).toHaveLength(3)
  expect(saved.log).toHaveLength(2)

  // Lose everything, as clearing the site data would.
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(page.locator('.books .card')).toHaveCount(0)
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'blue')

  // A file that is not a backup is refused and changes nothing.
  await page.locator('input[type=file][accept*=json]').setInputFiles({
    name: 'other.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"hello":"world"}'),
  })
  await expect(page.getByRole('status')).toContainText('The file is not a Book Seeker backup.')

  let question = ''
  page.once('dialog', (dialog) => {
    question = dialog.message()
    void dialog.accept()
  })
  await page.locator('input[type=file][accept*=json]').setInputFiles(file)
  await expect(page.getByRole('status')).toContainText('Backup restored.')
  expect(question).toContain('2 books, 1 in the trash and 2 reading log entries')
  expect(question).toContain('replaces all the data on this phone')

  await expect(page.locator('.books .card')).toHaveCount(2)
  await expect(card(page, 'Dune')).toHaveClass(/done/)
  await expect(page.locator('.summary')).toHaveText('2 books · 1 finished · 210 pages read')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'blue')
  await page.getByRole('button', { name: 'Open menu' }).click()
  const menu = page.getByRole('dialog', { name: 'Menu' })
  await expect(menu).toContainText('Ana')
  await expect(menu.getByRole('button', { name: 'Trash (1)' })).toBeVisible()
  await page.reload()
  await expect(page.locator('.books .card')).toHaveCount(2)
})

test('an exported Excel file imports back without changing anything', async ({ page }) => {
  await addBook(page, { title: 'Dune', author: 'Frank Herbert', total: 200, read: 50 })
  await addBook(page, { title: 'Sin autor', total: 80, read: 80 })

  const download = page.waitForEvent('download')
  await openMenu(page, 'Export Excel')
  const file = await (await download).path()
  expect((await download).suggestedFilename()).toMatch(/^book-seeker-\d{4}-\d{2}-\d{2}\.xlsx$/)
  await expect(page.getByRole('status')).toContainText('Excel file created with 2 books.')

  let question = ''
  page.once('dialog', (dialog) => {
    question = dialog.message()
    void dialog.accept()
  })
  await page.locator('input[type=file][accept*=xlsx]').setInputFiles(file)
  await expect(page.getByRole('status')).toContainText('Import done: 0 new, 2 updated.')
  expect(question).toContain('The file has 2 books')
  await expect(page.locator('.books .card')).toHaveCount(2)
  await expect(page.locator('.summary')).toHaveText('2 books · 0 finished · 130 pages read')
  await expect(card(page, 'Dune')).toContainText('25.00%')
})

test('a Google Books result fills in a new book and gives it a cover', async ({ page }) => {
  // The real service is never called: the test answers in its place.
  await page.route('https://www.googleapis.com/books/v1/volumes**', (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: 'x1',
            volumeInfo: {
              title: 'Personas desconocidas',
              authors: ['John Katzenbach'],
              pageCount: 449,
              imageLinks: {
                smallThumbnail: 'http://books.google.com/books/content?id=x1&img=1&zoom=5&edge=curl',
                thumbnail: 'http://books.google.com/books/content?id=x1&img=1&zoom=1&edge=curl',
              },
            },
          },
        ],
      },
    }),
  )
  const pixel = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==',
    'base64',
  )
  await page.route('https://books.google.com/**', (route) =>
    route.fulfill({ contentType: 'image/png', body: pixel }),
  )

  await page.getByRole('button', { name: 'Add book' }).click()
  await expect(page.getByRole('button', { name: 'Search Google Books' })).toBeDisabled()
  await page.getByLabel('Title', { exact: true }).fill('personas')
  await page.getByRole('button', { name: 'Search Google Books' }).click()
  await page.getByRole('button', { name: /Personas desconocidas.*449 pages/ }).click()

  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Personas desconocidas')
  await expect(page.getByLabel('Author', { exact: true })).toHaveValue('John Katzenbach')
  await expect(page.getByLabel('Total pages')).toHaveValue('449')
  await page.getByRole('button', { name: 'Save' }).click()

  await expect(card(page, 'Personas desconocidas').locator('img.cover')).toHaveAttribute(
    'src',
    'https://books.google.com/books/content?id=x1&img=1&zoom=1',
  )
})

test('the book form asks before closing with unsaved changes', async ({ page }) => {
  const form = page.getByRole('dialog', { name: 'New book' })
  const title = page.getByLabel('Title', { exact: true })
  let asked = 0
  let answer = false
  page.on('dialog', (dialog) => {
    asked++
    expect(dialog.message()).toBe('Discard your unsaved changes?')
    void (answer ? dialog.accept() : dialog.dismiss())
  })

  // Untouched, it closes without a question: outside tap, Escape, Cancel.
  await page.getByRole('button', { name: 'Add book' }).click()
  await page.locator('.overlay').click({ position: { x: 10, y: 10 } })
  await expect(form).toBeHidden()
  await page.getByRole('button', { name: 'Add book' }).click()
  await page.keyboard.press('Escape')
  await expect(form).toBeHidden()
  expect(asked).toBe(0)

  // With something typed, each way out asks, and "no" keeps the form and the text.
  await page.getByRole('button', { name: 'Add book' }).click()
  await title.fill('Dune')
  await page.locator('.overlay').click({ position: { x: 10, y: 10 } })
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await page.goBack()
  await expect.poll(() => asked).toBe(4)
  await expect(form).toBeVisible()
  await expect(title).toHaveValue('Dune')

  // Refusing the back button did not use up the form's history entry:
  // going back again still closes the form instead of leaving the app.
  await expect.poll(() => page.evaluate(() => history.state)).toEqual({ bsDepth: 1 })
  answer = true
  await page.goBack()
  await expect(form).toBeHidden()
  await expect(page.getByRole('heading', { name: 'My books' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => history.state)).toEqual({ bsDepth: 0 })
  await expect(page.locator('.books .card')).toHaveCount(0)

  // Saving never asks.
  asked = 0
  await addBook(page, { title: 'Dune', total: 200 })
  expect(asked).toBe(0)
})

test('the percentage is written the way the language writes it', async ({ page }) => {
  await addBook(page, { title: 'Dune', total: 552, read: 352 })
  await expect(card(page, 'Dune').locator('.stats strong')).toHaveText('63.77%')
  await openMenu(page, 'Settings')
  await page.getByRole('button', { name: 'Español' }).click()
  await page.getByRole('button', { name: 'Volver' }).click()
  await expect(card(page, 'Dune').locator('.stats strong')).toHaveText(/^63,77\s%$/)
})

test('the page behind an open sheet does not scroll, and buttons do not zoom on double tap', async ({ page }) => {
  for (const n of [1, 2, 3, 4, 5]) await addBook(page, { title: `Book ${n}`, total: 100 })
  const scrolls = () => page.evaluate(() => getComputedStyle(document.body).overflowY !== 'hidden')
  expect(await scrolls()).toBe(true)
  await page.getByRole('button', { name: 'Open menu' }).click()
  expect(await scrolls()).toBe(false)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Add book' }).click()
  expect(await scrolls()).toBe(false)
  await page.keyboard.press('Escape')
  expect(await scrolls()).toBe(true)

  const plusOne = card(page, 'Book 1').getByRole('button', { name: '+1', exact: true })
  expect(await plusOne.evaluate((el) => getComputedStyle(el).touchAction)).toBe('manipulation')
})

test('nothing overflows sideways on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await addBook(page, { title: 'A book with quite a long title to wrap', author: 'An Author', total: 10, read: 10 })
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(await overflow()).toBe(0)
  await card(page, 'A book').getByRole('button', { name: 'Complete book?' }).click()
  await expect(page.getByRole('dialog', { name: 'Congratulations!' })).toBeVisible()
  expect(await overflow()).toBe(0)
  await page.getByRole('button', { name: 'Continue' }).click()
  await openMenu(page, 'Metrics')
  expect(await overflow()).toBe(0)
  await page.getByRole('button', { name: 'Back' }).click()

  // A title and names typed as one long word wrap instead of widening the page.
  const word = 'Supercalifragilisticexpialidocious'.repeat(3)
  await addBook(page, { title: word, author: word, total: 10 })
  expect(await overflow()).toBe(0)
  await card(page, word).getByRole('button', { name: 'Edit' }).click()
  await page.getByRole('button', { name: 'Delete' }).click()
  await openMenu(page, 'Trash (1)')
  await expect(page.getByText(word).first()).toBeVisible()
  expect(await overflow()).toBe(0)
  await page.getByRole('button', { name: 'Back' }).click()
  await openMenu(page, 'Profile')
  await page.getByPlaceholder('Author name').fill(word)
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.locator('.authors li')).toHaveCount(1)
  expect(await overflow()).toBe(0)
})
