import { useEffect, useState, type CSSProperties } from 'react'
import { useI18n } from '../i18n'

/** What the completion banner shows about the book just finished. */
export interface CelebrationInfo {
  title: string
  pages: number
  /** Calendar days from the first reading log entry to completion. */
  days: number
  /** Finished books in the list, this one included. */
  booksRead: number
}

const COLORS = ['var(--accent)', 'var(--done)', '#f2b705', '#e0457b', '#3a86ff']

// One falling piece each. The values go to CSS through custom properties.
const makeConfetti = () =>
  Array.from({ length: 48 }, (_, i) => ({
    '--x': `${Math.random() * 100}%`,
    '--drift': `${Math.round(Math.random() * 120 - 60)}px`,
    '--spin': `${Math.round(Math.random() * 720 - 360)}deg`,
    '--size': `${Math.round(7 + Math.random() * 6)}px`,
    '--delay': `${(Math.random() * 0.5).toFixed(2)}s`,
    '--time': `${(1.6 + Math.random() * 1.2).toFixed(2)}s`,
    '--color': COLORS[i % COLORS.length],
  })) as CSSProperties[]

/**
 * The banner shown when the user confirms a book as finished, with a short
 * confetti burst. The stylesheet hides the confetti when the device asks for
 * reduced motion; the banner still shows.
 */
export function Celebration({ info, onClose }: { info: CelebrationInfo; onClose: () => void }) {
  const { t, lang } = useI18n()
  const [confetti] = useState(makeConfetti)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const facts = [
    { value: info.pages, label: t.pagesLabel(info.pages) },
    { value: info.days, label: t.daysLabel(info.days) },
    { value: info.booksRead, label: t.booksReadLabel(info.booksRead) },
  ]

  return (
    <div className="overlay center" onClick={onClose}>
      <div
        className="celebration"
        role="dialog"
        aria-modal="true"
        aria-labelledby="celebration-title"
        onClick={(e) => e.stopPropagation()}
      >
        <svg className="celebration-mark" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
        <h2 id="celebration-title">{t.celebrationTitle}</h2>
        <p>
          {t.celebrationText} <strong>{info.title}</strong>
        </p>
        <ul className="facts">
          {facts.map((fact) => (
            <li key={fact.label}>
              <strong>{fact.value.toLocaleString(lang)}</strong>
              <span>{fact.label}</span>
            </li>
          ))}
        </ul>
        <button className="primary" autoFocus onClick={onClose}>
          {t.celebrationClose}
        </button>
      </div>
      <div className="confetti" aria-hidden="true">
        {confetti.map((style, i) => (
          <span key={i} style={style} />
        ))}
      </div>
    </div>
  )
}
