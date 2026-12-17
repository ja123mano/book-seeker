import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.tsx'

// The service worker serves the app from its cache, so right after a release
// the page that opens is still the old version. Registering through this
// module reloads the page once the new version is installed, instead of
// leaving the old one on screen until the next visit.
registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
