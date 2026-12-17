import { LANGS, type Lang } from './i18n'

export const THEMES = ['light', 'dark', 'orange', 'blue', 'green'] as const
export type Theme = (typeof THEMES)[number]

export const FONT_SIZES = ['small', 'medium', 'large'] as const
export type FontSize = (typeof FONT_SIZES)[number]

/** An absent field means "use the default": phone language, automatic theme, medium text. */
export interface Settings {
  language?: Lang
  theme?: Theme
  fontSize?: FontSize
}

// index.html reads this same key before first paint; keep the two in step.
const KEY = 'book-seeker:settings:v1'

/** Valid settings from data of unknown shape, such as a backup file. */
export function cleanSettings(value: unknown): Settings {
  const data = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  const oneOf = <T extends string>(options: readonly T[], item: unknown) =>
    options.find((option) => option === item)
  const language = oneOf(LANGS, data.language)
  const theme = oneOf(THEMES, data.theme)
  const fontSize = oneOf(FONT_SIZES, data.fontSize)
  return {
    ...(language ? { language } : {}),
    ...(theme ? { theme } : {}),
    ...(fontSize ? { fontSize } : {}),
  }
}

export function loadSettings(): Settings {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Settings
  } catch {
    return {}
  }
}

export function saveSettings(settings: Settings) {
  localStorage.setItem(KEY, JSON.stringify(settings))
}

/** Reflects the settings on <html>, where the stylesheet picks them up. */
export function applySettings(settings: Settings, lang: Lang) {
  const root = document.documentElement
  root.lang = lang
  if (settings.theme) root.dataset.theme = settings.theme
  else delete root.dataset.theme
  if (settings.fontSize) root.dataset.font = settings.fontSize
  else delete root.dataset.font
  syncThemeColor()
}

/** Makes the browser and status bar color match the page background. */
export function syncThemeColor() {
  const meta = document.querySelector('meta[name="theme-color"]')
  meta?.setAttribute('content', getComputedStyle(document.body).backgroundColor)
}
