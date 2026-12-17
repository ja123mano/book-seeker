import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const { version } = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string }

export default defineConfig({
  // Shown on the About page.
  define: { __APP_VERSION__: JSON.stringify(version) },
  // Relative base: works under a GitHub Pages subpath and inside a Capacitor shell.
  base: './',
  plugins: [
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
})
