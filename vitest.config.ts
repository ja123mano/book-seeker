import { defineConfig } from 'vitest/config'

// Logic tests only; they run in Node. The browser tests are in e2e/ and run
// with Playwright (see playwright.config.ts).
export default defineConfig({
  test: { include: ['src/**/*.test.ts'] },
})
