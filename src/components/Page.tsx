import type { ReactNode } from 'react'
import { useI18n } from '../i18n'

/** Shell for the screens opened from the side panel: a back button and a title. */
export function Page({
  title,
  onBack,
  children,
}: {
  title: string
  onBack: () => void
  children: ReactNode
}) {
  const { t } = useI18n()
  return (
    <main>
      <header className="title-row">
        <button className="icon" onClick={onBack} aria-label={t.back}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <h1>{title}</h1>
      </header>
      <div className="page-body">{children}</div>
    </main>
  )
}
