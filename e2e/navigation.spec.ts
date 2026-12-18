// F-030: the bottom navigation bar and the menu page.
import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import writeExcelFile from 'write-excel-file/node'
import { dummyBackup, dummyData, EXPECTED } from './fixtures/dummyData.ts'
import { blockNetwork, sideOverflow } from './feature-helpers.ts'
import { addBook, answerNextQuestion, bar, card, seedApp } from './helpers.ts'

const NAMES = ['Menu', 'Home', 'Profile', 'Settings']
const home = (page: Page) => page.getByRole('heading', { name: 'My books' })
const navButton = (page: Page, name: string) => bar(page).getByRole('button', { name, exact: true })
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true, level: 1 })

/** The names of the bar's buttons that are marked as the current screen. */
const currentButtons = (page: Page) =>
  bar(page)
    .locator('button[aria-current="page"]')
    .evaluateAll((buttons) => buttons.map((b) => b.getAttribute('aria-label')))

async function openFromMenu(page: Page, item: string | RegExp) {
  await navButton(page, 'Menu').click()
  await expect(heading(page, 'Menu')).toBeVisible()
  await page.locator('.menu-list').getByRole('button', { name: item }).click()
}

test.beforeEach(async ({ page }) => {
  await blockNetwork(page)
})

test.describe('with the dummy data', () => {
  test.beforeEach(async ({ page }) => {
    await seedApp(page, dummyData(new Date()))
  })

  test('the bar has four icon-only buttons in order: Menu, Home, Profile, Settings', async ({ page }) => {
    const nav = page.getByRole('navigation', { name: 'Navigation' })
    await expect(nav).toBeVisible()
    const buttons = nav.getByRole('button')
    await expect(buttons).toHaveCount(4)
    const names = await buttons.evaluateAll((list) => list.map((b) => b.getAttribute('aria-label')))
    expect(names).toEqual(NAMES)
    for (const name of NAMES) {
      await expect(navButton(page, name)).toHaveAccessibleName(name)
      // An icon, no visible text.
      await expect(navButton(page, name).locator('svg.glyph')).toHaveCount(1)
      expect((await navButton(page, name).innerText()).trim(), name).toBe('')
    }
  })

  test('the bar is on every screen and marks the current one', async ({ page }) => {
    const screens: [open: () => Promise<void>, title: string, current: string][] = [
      [async () => {}, 'My books', 'Home'],
      [() => navButton(page, 'Profile').click(), 'Profile', 'Profile'],
      [() => navButton(page, 'Settings').click(), 'Settings', 'Settings'],
      [() => navButton(page, 'Menu').click(), 'Menu', 'Menu'],
      [() => openFromMenu(page, 'Metrics'), 'Metrics', 'Menu'],
      [() => openFromMenu(page, `Trash (${EXPECTED.inTrash})`), 'Trash', 'Menu'],
      [() => openFromMenu(page, 'Help'), 'Help', 'Menu'],
      [() => openFromMenu(page, 'About'), 'About', 'Menu'],
      [() => navButton(page, 'Home').click(), 'My books', 'Home'],
    ]
    for (const [open, title, current] of screens) {
      await open()
      await expect(heading(page, title)).toBeVisible()
      await expect(bar(page)).toBeVisible()
      await expect(bar(page).getByRole('button')).toHaveCount(4)
      // Fixed to the bottom of the screen.
      const box = (await bar(page).boundingBox())!
      const viewport = page.viewportSize()!
      expect(Math.abs(box.y + box.height - viewport.height), title).toBeLessThanOrEqual(1)
      expect(await currentButtons(page), title).toEqual([current])
    }
  })

  test('there is no hamburger in the header and no side panel', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Open menu' })).toHaveCount(0)
    await navButton(page, 'Menu').click()
    await expect(heading(page, 'Menu')).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('dialog', { name: 'Menu' })).toHaveCount(0)
    // A page, not a panel over the book list.
    await expect(home(page)).toHaveCount(0)
    await expect(page.locator('.books')).toHaveCount(0)
  })

  test('the menu page lists the other options in order, each with an icon, and the name', async ({ page }) => {
    await navButton(page, 'Menu').click()
    const list = page.locator('.menu-list')
    const expected = [
      'Metrics',
      'Import Excel',
      'Export Excel',
      'Save backup',
      'Restore backup',
      `Trash (${EXPECTED.inTrash})`,
      'Help',
      'About',
    ]
    await expect(list.getByRole('button')).toHaveText(expected)
    for (const name of expected) {
      const item = list.getByRole('button', { name, exact: true })
      await expect(item.locator('svg.glyph')).toHaveCount(1)
      await expect(item).toContainText(name)
    }
    await expect(list.getByRole('button', { name: 'Profile' })).toHaveCount(0)
    await expect(list.getByRole('button', { name: 'Settings' })).toHaveCount(0)
    // The profile's name at the top, above the list.
    const name = page.getByText('Ana', { exact: true })
    await expect(name).toBeVisible()
    expect((await name.boundingBox())!.y).toBeLessThan((await list.boundingBox())!.y)
  })

  test('Export Excel and Save backup show their message on the menu page', async ({ page }) => {
    await navButton(page, 'Menu').click()
    let download = page.waitForEvent('download')
    await page.locator('.menu-list').getByRole('button', { name: 'Export Excel' }).click()
    await download
    const notice = page.locator('.notice[role=status]')
    await expect(notice).toContainText(`Excel file created with ${EXPECTED.books} books.`)
    await expect(heading(page, 'Menu')).toBeVisible()

    download = page.waitForEvent('download')
    await page.locator('.menu-list').getByRole('button', { name: 'Save backup' }).click()
    JSON.parse(await readFile(await (await download).path(), 'utf8'))
    await expect(notice).toContainText('Backup created.')
    await expect(heading(page, 'Menu')).toBeVisible()
  })

  test('the Add book button floats above the bar, only on the book list', async ({ page }) => {
    const fab = page.locator('.fab')
    await expect(fab).toBeVisible()
    await expect(fab).toHaveAccessibleName('Add book')
    const fabBox = (await fab.boundingBox())!
    const barBox = (await bar(page).boundingBox())!
    expect(fabBox.y + fabBox.height).toBeLessThanOrEqual(barBox.y)

    for (const open of [
      () => navButton(page, 'Profile').click(),
      () => navButton(page, 'Settings').click(),
      () => navButton(page, 'Menu').click(),
      () => openFromMenu(page, 'Metrics'),
    ]) {
      await open()
      await expect(page.getByRole('button', { name: 'Back', exact: true })).toBeVisible()
      await expect(page.locator('.fab')).toHaveCount(0)
    }
  })

  test('the last book card can be scrolled fully above the bar and the Add book button', async ({ page }) => {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    const last = page.locator('.books .card').last()
    await expect(last).toContainText('Sapiens')
    await expect
      .poll(() => page.evaluate(() => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1))
      .toBe(true)
    const cardBox = (await last.boundingBox())!
    const barBox = (await bar(page).boundingBox())!
    const fabBox = (await page.locator('.fab').boundingBox())!
    expect(cardBox.y + cardBox.height).toBeLessThanOrEqual(barBox.y)
    expect(cardBox.y + cardBox.height).toBeLessThanOrEqual(fabBox.y)
  })

  test('the book form and the completion banner cover the bar', async ({ page }) => {
    const coversBar = () =>
      bar(page).evaluate((nav) => {
        const box = nav.getBoundingClientRect()
        const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
        return Boolean(top?.closest('.overlay'))
      })
    expect(await coversBar()).toBe(false)

    await page.getByRole('button', { name: 'Add book' }).click()
    await expect(page.getByRole('dialog', { name: 'New book' })).toBeVisible()
    expect(await coversBar()).toBe(true)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: 'New book' })).toBeHidden()

    await card(page, 'El nombre del viento').getByRole('button', { name: 'Complete book?' }).click()
    await expect(page.getByRole('dialog', { name: 'Congratulations!' })).toBeVisible()
    expect(await coversBar()).toBe(true)
  })

  test('every screen but the book list has a Back button to the book list', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Back', exact: true })).toHaveCount(0)
    for (const [open, title] of [
      [() => navButton(page, 'Profile').click(), 'Profile'],
      [() => navButton(page, 'Settings').click(), 'Settings'],
      [() => navButton(page, 'Menu').click(), 'Menu'],
      [() => openFromMenu(page, 'Metrics'), 'Metrics'],
      [() => openFromMenu(page, `Trash (${EXPECTED.inTrash})`), 'Trash'],
      [() => openFromMenu(page, 'Help'), 'Help'],
      [() => openFromMenu(page, 'About'), 'About'],
    ] as const) {
      await open()
      await expect(heading(page, title)).toBeVisible()
      await page.getByRole('button', { name: 'Back', exact: true }).click()
      await expect(home(page)).toBeVisible()
      expect(await currentButtons(page)).toEqual(['Home'])
    }
  })

  test("the bar replaces the screen: one step back returns to the book list, the next leaves the app", async ({ page }) => {
    const url = page.url()
    await navButton(page, 'Profile').click()
    await expect(heading(page, 'Profile')).toBeVisible()
    await navButton(page, 'Settings').click()
    await expect(heading(page, 'Settings')).toBeVisible()
    await navButton(page, 'Menu').click()
    await expect(heading(page, 'Menu')).toBeVisible()
    await page.locator('.menu-list').getByRole('button', { name: 'Metrics' }).click()
    await expect(heading(page, 'Metrics')).toBeVisible()
    expect(page.url()).toBe(url)

    await page.goBack()
    await expect(home(page)).toBeVisible()
    await expect.poll(() => page.evaluate(() => history.state)).toEqual({ bsDepth: 0 })
    expect(page.url()).toBe(url)

    // Nothing of the app is left in the history: back leaves it.
    await page.goBack()
    await expect.poll(() => page.url()).not.toBe(url)
  })

  test('the menu page is one screen for the back button', async ({ page }) => {
    await navButton(page, 'Menu').click()
    await expect(heading(page, 'Menu')).toBeVisible()
    await page.goBack()
    await expect(home(page)).toBeVisible()
    await expect.poll(() => page.evaluate(() => history.state)).toEqual({ bsDepth: 0 })

    // From the menu to Help and back: one step, to the book list.
    await openFromMenu(page, 'Help')
    await expect(heading(page, 'Help')).toBeVisible()
    await page.goBack()
    await expect(home(page)).toBeVisible()
    await expect.poll(() => page.evaluate(() => history.state)).toEqual({ bsDepth: 0 })
  })

  test('nothing overflows sideways at 320px on any screen', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    expect(await sideOverflow(page), 'book list').toBe(0)
    for (const [open, title] of [
      [() => navButton(page, 'Menu').click(), 'Menu'],
      [() => openFromMenu(page, 'Metrics'), 'Metrics'],
      [() => openFromMenu(page, `Trash (${EXPECTED.inTrash})`), 'Trash'],
      [() => openFromMenu(page, 'Help'), 'Help'],
      [() => openFromMenu(page, 'About'), 'About'],
      [() => navButton(page, 'Profile').click(), 'Profile'],
      [() => navButton(page, 'Settings').click(), 'Settings'],
    ] as const) {
      await open()
      await expect(heading(page, title)).toBeVisible()
      expect(await sideOverflow(page), title).toBe(0)
    }
    // Metrics with every period's chart open.
    await openFromMenu(page, 'Metrics')
    for (const range of ['Day', 'Week', 'Month', 'Year', 'Max']) {
      await page.getByRole('button', { name: range, exact: true }).click()
      expect(await sideOverflow(page), `Metrics ${range}`).toBe(0)
    }
    await page.getByRole('button', { name: 'All time', exact: true }).click()
    expect(await sideOverflow(page), 'Metrics all time').toBe(0)
  })

  test('after an Excel import the book list shows with the message', async ({ page }, testInfo) => {
    const file = testInfo.outputPath('one-book.xlsx')
    await writeExcelFile([
      ['Title', 'Author', 'Total pages', 'Pages read'],
      ['Ficciones', 'Jorge Luis Borges', 174, 10],
    ]).toFile(file)
    await navButton(page, 'Menu').click()
    answerNextQuestion(page, true)
    const chooser = page.waitForEvent('filechooser')
    await page.locator('.menu-list').getByRole('button', { name: 'Import Excel' }).click()
    await (await chooser).setFiles(file)
    await expect(home(page)).toBeVisible()
    await expect(page.getByRole('status')).toContainText('Import done: 1 new, 0 updated.')
    await expect(card(page, 'Ficciones')).toBeVisible()
    expect(await currentButtons(page)).toEqual(['Home'])
  })
})

test('after a backup restore the book list shows with the message', async ({ page }) => {
  await page.goto('/')
  await addBook(page, { title: 'Temporary', total: 100 })
  await navButton(page, 'Menu').click()
  answerNextQuestion(page, true)
  const chooser = page.waitForEvent('filechooser')
  await page.locator('.menu-list').getByRole('button', { name: 'Restore backup' }).click()
  await (await chooser).setFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(dummyBackup(new Date()))),
  })
  await expect(home(page)).toBeVisible()
  await expect(page.getByRole('status')).toContainText('Backup restored.')
  await expect(page.locator('.books .card')).toHaveCount(EXPECTED.books)
  expect(await currentButtons(page)).toEqual(['Home'])
})

test.describe('on a wide screen', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false })

  test('the bar stays at the bottom, at most 560px wide, centered on the content column', async ({ page }) => {
    await seedApp(page, dummyData(new Date()))
    for (const open of [async () => {}, () => navButton(page, 'Menu').click(), () => navButton(page, 'Profile').click()]) {
      await open()
      const nav = (await bar(page).boundingBox())!
      const main = (await page.locator('main').boundingBox())!
      expect(nav.width).toBeLessThanOrEqual(560)
      expect(Math.abs(nav.y + nav.height - 800)).toBeLessThanOrEqual(1)
      expect(Math.abs(nav.x + nav.width / 2 - (main.x + main.width / 2))).toBeLessThanOrEqual(1)
    }
  })
})

test('the bar and the menu page are in Spanish', async ({ page }) => {
  await seedApp(page, dummyData(new Date(), { language: 'es' }))
  const nav = page.getByRole('navigation', { name: 'Navegación' })
  await expect(nav).toBeVisible()
  const names = await nav.getByRole('button').evaluateAll((list) => list.map((b) => b.getAttribute('aria-label')))
  expect(names).toEqual(['Menú', 'Inicio', 'Perfil', 'Ajustes'])
  await expect(nav.locator('button[aria-current="page"]')).toHaveAccessibleName('Inicio')

  await nav.getByRole('button', { name: 'Menú' }).click()
  await expect(page.getByRole('heading', { name: 'Menú' })).toBeVisible()
  await expect(page.locator('.menu-list').getByRole('button')).toHaveText([
    'Métricas',
    'Importar Excel',
    'Exportar Excel',
    'Guardar copia de seguridad',
    'Restaurar copia de seguridad',
    `Papelera (${EXPECTED.inTrash})`,
    'Ayuda',
    'Acerca de',
  ])
  await expect(page.getByRole('button', { name: 'Volver' })).toBeVisible()
})
