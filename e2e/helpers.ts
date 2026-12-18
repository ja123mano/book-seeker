import { expect, type Page } from '@playwright/test'
import type { DummyData } from './fixtures/dummyData.ts'

export interface NewBook {
  title: string
  author?: string
  total: number
  read?: number
}

export async function addBook(page: Page, { title, author = '', total, read = 0 }: NewBook) {
  await page.getByRole('button', { name: 'Add book' }).click()
  await page.getByLabel('Title', { exact: true }).fill(title)
  await page.getByLabel('Author', { exact: true }).fill(author)
  await page.getByLabel('Total pages').fill(String(total))
  await page.getByLabel('Pages read').fill(String(read))
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('.sheet')).toBeHidden()
}

export const card = (page: Page, title: string) =>
  page.locator('.books .card').filter({ hasText: title })

// Screens with their own button on the bottom bar, in either language.
const ON_THE_BAR = /^(Home|Inicio|Profile|Perfil|Settings|Ajustes)$/

/** The bottom navigation bar. Its buttons show icons; these are their names. */
export const bar = (page: Page) => page.getByRole('navigation')

/** Opens the menu page from the bottom bar and returns it. */
export async function menuPage(page: Page) {
  await bar(page).getByRole('button', { name: /^(Menu|Menú)$/ }).click()
  await expect(page.locator('.menu-list')).toBeVisible()
  return page.locator('main')
}

/**
 * Goes to a screen or runs a menu action by its name, in either language:
 * through the bottom bar when the screen has a button there, otherwise
 * through the menu page.
 */
export async function openMenu(page: Page, item: string | RegExp) {
  if (typeof item === 'string' && ON_THE_BAR.test(item)) {
    await bar(page).getByRole('button', { name: item, exact: true }).click()
    return
  }
  const menu = await menuPage(page)
  await menu.locator('.menu-list').getByRole('button', { name: item }).click()
}

export async function setPage(page: Page, title: string, value: number) {
  const input = card(page, title).getByLabel('Current page')
  await input.fill(String(value))
  await input.press('Enter')
}

/**
 * Puts data straight into the app's storage, as if the app had saved it, and
 * reloads. The keys are the app's own (src/storage.ts, profile.ts, settings.ts).
 * `migrated: false` leaves out the marker of the v0.5.0 data migration, which
 * is what a device coming from an earlier version looks like.
 */
export async function seedApp(page: Page, data: DummyData, { migrated = true } = {}) {
  await page.goto('/')
  await page.evaluate(
    ({ data, migrated }) => {
      localStorage.clear()
      localStorage.setItem('book-seeker:books:v1', JSON.stringify(data.books))
      localStorage.setItem('book-seeker:log:v1', JSON.stringify(data.log))
      localStorage.setItem('book-seeker:profile:v1', JSON.stringify(data.profile))
      localStorage.setItem('book-seeker:settings:v1', JSON.stringify(data.settings))
      if (migrated) localStorage.setItem('book-seeker:schema', '2')
    },
    { data, migrated },
  )
  await page.reload()
}

/** Answers the app's next yes/no question and returns what it asked. */
export function answerNextQuestion(page: Page, accept: boolean) {
  const asked = { message: '' }
  page.once('dialog', (dialog) => {
    asked.message = dialog.message()
    void (accept ? dialog.accept() : dialog.dismiss())
  })
  return asked
}
