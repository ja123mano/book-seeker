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
