import { useState } from 'react'
import { useI18n } from '../i18n'
import type { Book } from '../storage'
import { clamp, percent } from '../util'

export function BookCard({
  book,
  onPages,
  onEdit,
}: {
  book: Book
  onPages: (pages: number) => void
  onEdit: () => void
}) {
  const { t } = useI18n()
  const [draft, setDraft] = useState(String(book.pagesRead))
  // Offline, a cover that was never cached fails to load; hide it then.
  const [coverFailed, setCoverFailed] = useState(false)

  const commitDraft = () => {
    const n = Number(draft)
    if (draft.trim() === '' || Number.isNaN(n)) {
      setDraft(String(book.pagesRead))
      return
    }
    onPages(n)
    setDraft(String(clamp(Math.round(n), 0, book.totalPages)))
  }

  const pct = percent(book)
  const left = book.totalPages - book.pagesRead
  const done = left <= 0 && book.totalPages > 0

  return (
    <li className={done ? 'card done' : 'card'}>
      <div className="card-head">
        {book.cover && !coverFailed && (
          <img
            className="cover"
            src={book.cover}
            alt=""
            width="48"
            height="72"
            loading="lazy"
            onError={() => setCoverFailed(true)}
          />
        )}
        <div className="card-title">
          <h2>{book.title}</h2>
          {book.author && <p className="author">{book.author}</p>}
        </div>
        <button className="link" onClick={onEdit}>
          {t.edit}
        </button>
      </div>

      <div
        className="bar"
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="bar-fill" style={{ width: `${pct}%` }} />
      </div>

      <p className="stats">
        <strong>{pct.toFixed(2)}%</strong>
        <span>{done ? t.finished : t.pagesLeft(left)}</span>
      </p>

      <div className="update">
        <label>
          {t.currentPage}
          <span className="page-input">
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={book.totalPages}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitDraft}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
              }}
            />
            <span>/ {book.totalPages}</span>
          </span>
        </label>
        <div className="quick">
          {[1, 10, 25].map((n) => (
            <button key={n} disabled={done} onClick={() => onPages(book.pagesRead + n)}>
              +{n}
            </button>
          ))}
        </div>
      </div>
    </li>
  )
}
