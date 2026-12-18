import { useState } from 'react'
import { useI18n } from '../i18n'
import { isFinished } from '../completion'
import { atLastPage, type Book } from '../storage'
import { clamp, percent } from '../util'

export function BookCard({
  book,
  onPages,
  onComplete,
  onEdit,
}: {
  book: Book
  onPages: (pages: number) => void
  /** The user confirms the book, which is at its last page, as finished. */
  onComplete: () => void
  onEdit: () => void
}) {
  const { t, lang } = useI18n()
  const [draft, setDraft] = useState(String(book.pagesRead))
  // When the stored page changes, the field shows it. This is done while
  // rendering, not by remounting the card, so the progress bar can animate.
  const [shownPage, setShownPage] = useState(book.pagesRead)
  if (shownPage !== book.pagesRead) {
    setShownPage(book.pagesRead)
    setDraft(String(book.pagesRead))
  }
  const finished = isFinished(book)
  // Only a book finished while its card is on screen plays the card animation.
  const [startedFinished] = useState(finished)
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
  // Written the way the language writes it: 63.77% in English, 63,77 % in Spanish.
  const pctText = new Intl.NumberFormat(lang, {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(pct / 100)
  const left = book.totalPages - book.pagesRead
  const atEnd = atLastPage(book)

  return (
    <li className={finished ? (startedFinished ? 'card done' : 'card done pop') : 'card'}>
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
        <strong>{pctText}</strong>
        <span>{finished ? t.finished : atEnd ? t.allPagesRead : t.pagesLeft(left)}</span>
      </p>

      {atEnd && !finished && (
        // Reaching the last page is not enough: the user confirms, so pages
        // entered by mistake can be corrected without a celebration.
        <button className="primary complete" onClick={onComplete}>
          {t.completeBook}
        </button>
      )}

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
            <button key={n} disabled={atEnd} onClick={() => onPages(book.pagesRead + n)}>
              +{n}
            </button>
          ))}
        </div>
      </div>
    </li>
  )
}
