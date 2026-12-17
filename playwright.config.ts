import { defineConfig, devices } from '@playwright/test'

const PORT = 4173

// Browser tests of the main flows, against the production build on a
// phone-sized screen. Each test gets a fresh browser profile, so no test sees
// another's stored books.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    // The app follows the browser's language; the tests read English text.
    locale: 'en-US',
    // The service worker would serve cached files and reload the page on update.
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'phone', use: { ...devices['Pixel 7'] } }],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
