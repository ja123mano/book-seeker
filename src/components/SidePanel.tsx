import { useEffect } from 'react'
import { useI18n } from '../i18n'

export type PanelItem = { label: string; onSelect: () => void }

export function SidePanel({ items, onClose }: { items: PanelItem[]; onClose: () => void }) {
  const { t } = useI18n()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="overlay side" onClick={onClose}>
      <nav
        className="panel"
        role="dialog"
        aria-modal="true"
        aria-label={t.menu}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-head">
          <strong>Book Seeker</strong>
          <button className="icon" onClick={onClose} aria-label={t.close}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <ul>
          {items.map((item) => (
            <li key={item.label}>
              <button
                autoFocus={item === items[0]}
                onClick={() => {
                  onClose()
                  item.onSelect()
                }}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
