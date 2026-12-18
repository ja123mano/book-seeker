import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { dummyData } from './e2e/fixtures/dummyData.ts'

const { version } = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string }

/**
 * For `npm run dev:dummy` only: puts the dummy data set in a browser that has
 * no books stored for this address, so every screen has something to show.
 * It writes nothing once books exist, and it is never part of a build.
 * The keys are the app's own (src/storage.ts, profile.ts, settings.ts).
 */
function dummyDataOnFirstVisit(): Plugin {
  return {
    name: 'book-seeker:dummy-data',
    apply: 'serve',
    transformIndexHtml() {
      // Built on each page load, so the reading dates count back from today.
      const data = JSON.stringify(dummyData(new Date())).replace(/</g, '\\u003c')
      return [
        {
          tag: 'script',
          injectTo: 'head-prepend',
          children: `{
  const stored = localStorage.getItem('book-seeker:books:v1')
  if (stored === null || stored === '[]') {
    const data = ${data}
    localStorage.setItem('book-seeker:books:v1', JSON.stringify(data.books))
    localStorage.setItem('book-seeker:log:v1', JSON.stringify(data.log))
    localStorage.setItem('book-seeker:profile:v1', JSON.stringify(data.profile))
    localStorage.setItem('book-seeker:settings:v1', JSON.stringify(data.settings))
    localStorage.setItem('book-seeker:schema', '2')
  }
}`,
        },
      ]
    },
  }
}

export default defineConfig(({ mode }) => ({
  // Shown on the About page.
  define: { __APP_VERSION__: JSON.stringify(version) },
  // Relative base: works under a GitHub Pages subpath and inside a Capacitor shell.
  base: './',
  plugins: [
    mode === 'dummy' && dummyDataOnFirstVisit(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      workbox: {
        runtimeCaching: [
          {
            // Book covers from Google Books, kept on the device so they show
            // offline. Only `zoom=1` images are stored: that is the size saved
            // on a book. The search list uses a smaller size, which is not.
            // The images allow no cross-site reads, so the responses are
            // opaque (status 0) and must be allowed explicitly.
            urlPattern: /^https:\/\/books\.google\.com\/books\/content\?.*zoom=1/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'book-covers',
              cacheableResponse: { statuses: [0, 200] },
              expiration: { maxEntries: 300, purgeOnQuotaError: true },
            },
          },
        ],
      },
      manifest: {
        name: 'Book Seeker',
        short_name: 'Libros',
        description: 'Registro de libros y páginas leídas',
        lang: 'es',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        theme_color: '#b4532a',
        background_color: '#faf7f2',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
}))
