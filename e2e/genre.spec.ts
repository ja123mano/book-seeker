// F-028: a genre per book. Metrics tests use the fixed clock (NOW) and the
// dummy data built from it.
import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { readSheet } from 'read-excel-file/node'
import writeExcelFile from 'write-excel-file/node'
import { dummyBackup, dummyData } from './fixtures/dummyData.ts'
import { amount, barRows, blockNetwork, NOW, openAtNow, stored } from './feature-helpers.ts'
import { addBook, answerNextQuestion, card, openMenu, seedApp } from './helpers.ts'

const FICTION = [
  'Romance',
  'Mystery',
  'Thriller and suspense',
  'Fantasy',
  'Science fiction',
  'Historical fiction',
  'Horror',
  'Literary fiction',
  'Young adult',
  'Graphic novels and comics',
  'Adventure',
  'Classics',
  'Poetry',
  "Children's",
]
const NONFICTION = [
  'Biography and memoir',
  'Self-help',
  'History',
  'True crime',
  'Science',
  'Religion and spirituality',
  'Business',
  'Health and wellness',
  'Travel',
  'Philosophy',
]

const genreSelect = (page: Page) => page.getByRole('dialog').getByRole('combobox', { name: /^Genre\b/ })
const bookById = async (page: Page, id: string) => (await stored(page)).books.find((b) => b.id === id)

test.beforeEach(async ({ page }) => {
  await blockNetwork(page)
})

test.describe('the book form', () => {
  test.beforeEach(async ({ page }) => {
    await seedApp(page, dummyData(new Date()))
  })

  test('has a Genre select: No genre, then Fiction (14) and Nonfiction (10)', async ({ page }) => {
    await page.getByRole('button', { name: 'Add book' }).click()
    const select = genreSelect(page)
    await expect(select).toHaveValue('')
    const shape = await select.evaluate((el) => {
      const first = el.firstElementChild as HTMLOptionElement
      const groups = [...el.querySelectorAll('optgroup')].map((g) => ({
        label: g.label,
        options: [...g.querySelectorAll('option')].map((o) => o.textContent),
      }))
      return { first: [first.tagName, first.value, first.textContent], groups }
    })
    expect(shape.first).toEqual(['OPTION', '', 'No genre'])
    expect(shape.groups).toEqual([
      { label: 'Fiction', options: FICTION },
      { label: 'Nonfiction', options: NONFICTION },
    ])
  })

  test('saving stores the genre key; "No genre" stores no genre', async ({ page }) => {
    await page.getByRole('button', { name: 'Add book' }).click()
    await page.getByLabel('Title', { exact: true }).fill('With genre')
    await page.getByLabel('Total pages').fill('100')
    await genreSelect(page).selectOption({ label: 'Fantasy' })
    await page.getByRole('button', { name: 'Save' }).click()
    await addBook(page, { title: 'Without genre', total: 50 })

    const books = (await stored(page)).books
    expect(books.find((b) => b.title === 'With genre')?.genre).toBe('fantasy')
    const without = books.find((b) => b.title === 'Without genre')!
    expect('genre' in without).toBe(false)

    // Setting a genre back to "No genre" removes the key.
    await card(page, 'With genre').getByRole('button', { name: 'Edit' }).click()
    await genreSelect(page).selectOption('')
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    const edited = (await stored(page)).books.find((b) => b.title === 'With genre')!
    expect('genre' in edited).toBe(false)
  })

  test('editing a book shows its genre; changing only the genre asks before discarding', async ({ page }) => {
    await card(page, 'Dune').getByRole('button', { name: 'Edit' }).click()
    await expect(genreSelect(page)).toHaveValue('scienceFiction')
    await genreSelect(page).selectOption('horror')
    const asked = answerNextQuestion(page, false)
    await page.getByRole('button', { name: 'Cancel' }).click()
    await expect.poll(() => asked.message).toMatch(/^Discard (your|the) unsaved changes\?$/)
    await expect(page.getByRole('dialog', { name: 'Edit book' })).toBeVisible()
    await expect(genreSelect(page)).toHaveValue('horror')

    answerNextQuestion(page, true)
    await page.getByRole('button', { name: 'Cancel' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    expect((await bookById(page, 'dummy-dune'))?.genre).toBe('scienceFiction')

    // A book without a genre opens on "No genre".
    await card(page, 'Sapiens').getByRole('button', { name: 'Edit' }).click()
    await expect(genreSelect(page)).toHaveValue('')
  })

  test('the genre is not shown on the book card', async ({ page }) => {
    for (const [title, genre] of [
      ['Personas desconocidas', 'Thriller and suspense'],
      ['Cien años de soledad', 'Classics'],
      ['Dune', 'Science fiction'],
      ['El nombre del viento', 'Fantasy'],
    ]) {
      await expect(card(page, title)).toBeVisible()
      await expect(card(page, title), title).not.toContainText(genre)
    }
  })
})

test.describe('metrics', () => {
  test.beforeEach(async ({ page }) => {
    await openAtNow(page)
    await openMenu(page, 'Metrics')
  })

  // From the fixture's sessions, NOW being Wednesday 17 June 2026.
  const PER_PERIOD: [range: string, rows: [string, number][]][] = [
    ['Day', [['Thriller and suspense', 82]]],
    ['Week', [['Thriller and suspense', 352], ['Fantasy', 212]]],
    ['Month', [['Fantasy', 662], ['Thriller and suspense', 352], ['No genre', 120]]],
    [
      'Year',
      [['Fantasy', 662], ['Science fiction', 612], ['Classics', 471], ['Thriller and suspense', 352], ['No genre', 120]],
    ],
    // 1984, in the trash, still counts as science fiction.
    [
      'Max',
      [['Science fiction', 938], ['Fantasy', 662], ['Classics', 471], ['Thriller and suspense', 352], ['No genre', 120]],
    ],
  ]

  for (const [range, rows] of PER_PERIOD) {
    test(`pages per genre follow the period picker: ${range}`, async ({ page }) => {
      await page.getByRole('button', { name: range, exact: true }).click()
      const list = page.locator('.per-genre')
      await expect(list.getByRole('heading', { name: 'Pages per genre' })).toBeVisible()
      await expect
        .poll(() => barRows(list))
        .toEqual(rows.map(([name, pages]) => [name, `${pages.toLocaleString('en-US')} pages`]))
      const total = amount(await page.locator('.pages-chart .tile strong').innerText())
      expect(rows.reduce((sum, [, pages]) => sum + pages, 0)).toBe(total)
    })
  }

  test('pages of a book erased for good show as "Erased books", last', async ({ page }) => {
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await openMenu(page, 'Trash (2)')
    answerNextQuestion(page, true)
    await page.getByRole('button', { name: 'Erase 1984 for good' }).click()
    await expect(page.locator('.trash li')).toHaveCount(1)
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await openMenu(page, 'Metrics')
    await page.getByRole('button', { name: 'Max', exact: true }).click()
    await expect
      .poll(() => barRows(page.locator('.per-genre')))
      .toEqual([
        ['Fantasy', '662 pages'],
        ['Science fiction', '612 pages'],
        ['Classics', '471 pages'],
        ['Thriller and suspense', '352 pages'],
        ['No genre', '120 pages'],
        ['Erased books', '326 pages'],
      ])
  })

  test('books finished per genre count the finished books in the list, not the trash', async ({ page }) => {
    const list = page.locator('.finished-genre')
    await expect(list.getByRole('heading', { name: 'Books finished per genre' })).toBeVisible()
    // Cien años (classics) and Dune (science fiction); 1984 is in the trash.
    const rows = await barRows(list)
    expect(rows).toHaveLength(2)
    expect(rows).toEqual(expect.arrayContaining([['Classics', '1 book'], ['Science fiction', '1 book']]))
  })

  test('books finished per genre: largest first, "No genre" last', async ({ page }) => {
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    // 1984 back from the trash: a second science fiction book.
    await openMenu(page, 'Trash (2)')
    await page.locator('.trash li').filter({ hasText: '1984' }).getByRole('button', { name: 'Restore' }).click()
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    // A finished book without a genre.
    await addBook(page, { title: 'Short', total: 10, read: 10 })
    await card(page, 'Short').getByRole('button', { name: 'Complete book?' }).click()
    await page.getByRole('button', { name: 'Continue' }).click()
    await openMenu(page, 'Metrics')
    await expect
      .poll(() => barRows(page.locator('.finished-genre')))
      .toEqual([
        ['Science fiction', '2 books'],
        ['Classics', '1 book'],
        ['No genre', '1 book'],
      ])
  })
})

test('Excel export in Spanish writes the genre names in Spanish', async ({ page }) => {
  await seedApp(page, dummyData(new Date(), { language: 'es' }))
  const download = page.waitForEvent('download')
  await openMenu(page, 'Exportar Excel')
  const rows = await readSheet(await (await download).path())
  expect(rows.map((row) => row[4])).toEqual([
    'Género',
    'Thriller y suspenso',
    'Clásicos',
    'Ciencia ficción',
    'Fantasía',
    null,
  ])
})

test('Excel import reads the genre in English or Spanish and keeps a stored genre when the cell is empty', async ({ page }, testInfo) => {
  await seedApp(page, dummyData(new Date()))
  const file = testInfo.outputPath('genres.xlsx')
  await writeExcelFile([
    ['Título', 'Autor', 'Páginas totales', 'Páginas leídas', 'Género'],
    ['Sapiens', 'Yuval Noah Harari', 496, 10, 'Historia'],
    ['Ficciones', 'Jorge Luis Borges', 174, 0, 'Fantasy'],
    ['Nuevo', 'Alguien', 100, 0, 'Not a genre at all'],
    ['Personas desconocidas', 'John Katzenbach', 552, 360, null],
    ['Otro', 'Alguien', 90, 0, 'ciencia ficcion'],
  ]).toFile(file)
  answerNextQuestion(page, true)
  await page.locator('input[type=file][accept*=xlsx]').setInputFiles(file)
  await expect(page.getByRole('status')).toContainText('Import done: 3 new, 2 updated.')

  const books = (await stored(page)).books
  const genreOf = (title: string) => books.find((b) => b.title === title)
  expect(genreOf('Sapiens')?.genre).toBe('history')
  expect(genreOf('Ficciones')?.genre).toBe('fantasy')
  expect('genre' in genreOf('Nuevo')!).toBe(false)
  expect(genreOf('Personas desconocidas')?.genre).toBe('thriller')
  expect(genreOf('Personas desconocidas')?.pagesRead).toBe(360)
  // Accents and case do not matter.
  expect(genreOf('Otro')?.genre).toBe('scienceFiction')
})

test('Excel import reads an English "Genre" column', async ({ page }, testInfo) => {
  await seedApp(page, dummyData(new Date()))
  const file = testInfo.outputPath('genres-en.xlsx')
  await writeExcelFile([
    ['Title', 'Author', 'Total pages', 'Pages read', 'Genre'],
    ['Dune', 'Frank Herbert', 612, 612, 'Adventure'],
    ['Emma', 'Jane Austen', 400, 0, 'Romance'],
  ]).toFile(file)
  answerNextQuestion(page, true)
  await page.locator('input[type=file][accept*=xlsx]').setInputFiles(file)
  await expect(page.getByRole('status')).toContainText('Import done: 1 new, 1 updated.')
  const books = (await stored(page)).books
  expect(books.find((b) => b.id === 'dummy-dune')?.genre).toBe('adventure')
  expect(books.find((b) => b.title === 'Emma')?.genre).toBe('romance')
})

test('the backup carries each book’s genre and restoring keeps it', async ({ page }) => {
  await seedApp(page, dummyData(new Date()))
  const expected = Object.fromEntries(dummyData(new Date()).books.map((b) => [b.id, b.genre ?? null]))
  const download = page.waitForEvent('download')
  await openMenu(page, 'Save backup')
  const saved = JSON.parse(await readFile(await (await download).path(), 'utf8')) as {
    books: { id: string; genre?: string }[]
  }
  expect(Object.fromEntries(saved.books.map((b) => [b.id, b.genre ?? null]))).toEqual(expected)

  await page.evaluate(() => localStorage.clear())
  await page.reload()
  answerNextQuestion(page, true)
  await page.locator('input[type=file][accept*=json]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(saved)),
  })
  await expect(page.getByRole('status')).toContainText('Backup restored.')
  const restored = (await stored(page)).books
  expect(Object.fromEntries(restored.map((b) => [b.id, b.genre ?? null]))).toEqual(expected)
  // And the restored books show it in the form.
  await card(page, 'Personas desconocidas').getByRole('button', { name: 'Edit' }).click()
  await expect(genreSelect(page)).toHaveValue('thriller')
})

test('a backup from another source keeps the genre too', async ({ page }) => {
  await page.goto('/')
  answerNextQuestion(page, true)
  await page.locator('input[type=file][accept*=json]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(dummyBackup(NOW))),
  })
  await expect(page.getByRole('status')).toContainText('Backup restored.')
  expect((await bookById(page, 'dummy-viento'))?.genre).toBe('fantasy')
  expect((await bookById(page, 'dummy-1984'))?.genre).toBe('scienceFiction')
})

test.describe('Google Books suggests a genre for a new book', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('https://www.googleapis.com/books/v1/volumes**', (route) =>
      route.fulfill({
        json: {
          items: [
            { id: 'k', volumeInfo: { title: 'Kid Book', authors: ['A'], pageCount: 40, categories: ['Juvenile Fiction'] } },
            { id: 's', volumeInfo: { title: 'Space Book', authors: ['B'], pageCount: 300, categories: ['Science Fiction'] } },
            { id: 'f', volumeInfo: { title: 'Plain Book', authors: ['C'], pageCount: 200, categories: ['Fiction'] } },
          ],
        },
      }),
    )
    await page.goto('/')
  })

  async function pickResult(page: Page, title: string, before?: string) {
    await page.getByRole('button', { name: 'Add book' }).click()
    await page.getByLabel('Title', { exact: true }).fill('book')
    if (before) await genreSelect(page).selectOption(before)
    await page.getByRole('button', { name: 'Search Google Books' }).click()
    await page.getByRole('button', { name: new RegExp(title) }).click()
    await expect(page.getByLabel('Title', { exact: true })).toHaveValue(title)
  }

  test('"Juvenile Fiction" suggests Children\'s', async ({ page }) => {
    await pickResult(page, 'Kid Book')
    await expect(genreSelect(page)).toHaveValue('childrens')
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    expect((await stored(page)).books[0].genre).toBe('childrens')
  })

  test('"Science Fiction" suggests Science fiction', async ({ page }) => {
    await pickResult(page, 'Space Book')
    await expect(genreSelect(page)).toHaveValue('scienceFiction')
  })

  test('a bare "Fiction" suggests nothing', async ({ page }) => {
    await pickResult(page, 'Plain Book')
    await expect(genreSelect(page)).toHaveValue('')
  })

  test('a genre the user already picked is never replaced', async ({ page }) => {
    await pickResult(page, 'Space Book', 'horror')
    await expect(genreSelect(page)).toHaveValue('horror')
  })
})
