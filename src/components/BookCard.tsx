import { useState } from 'react'
import { useI18n } from '../i18n'
import { isFinished } from '../completion'
import { readingDate, toDateInput, type DayChoice } from '../readingDay'
import { addDays } from '../stats'
import { atLastPage, type Book } from '../storage'
import { clamp, percent } from '../util'

export function BookCard({
  book,
  onPages,
  onComplete,
  onEdit,
}: {
  book: Book
  /** `day` is the reading day the pages count for; null means now. */
  onPages: (pages: number, day: Date | null) => void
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

  // The day the next update counts for. It applies to one update and then
  // goes back to today, so a forgotten choice cannot misdate later reading.
  const [dayChoice, setDayChoice] = useState<DayChoice>('today')
  const [otherDate, setOtherDate] = useState('')
  // The latest date the field accepts: today, as of when the field opened.
  const [latestDate, setLatestDate] = useState('')

  const pickDay = (choice: DayChoice) => {
    setDayChoice(choice)
    // The date field opens on yesterday: a valid day, close to the likely one.
    if (choice === 'other') {
      setOtherDate(toDateInput(addDays(new Date(), -1)))
      setLatestDate(toDateInput(new Date()))
    }
  }

  const update = (pages: number) => {
    onPages(pages, readingDate(dayChoice, otherDate, new Date()))
    if (clamp(Math.round(pages), 0, book.totalPages) !== book.pagesRead) setDayChoice('today')
  }

  const commitDraft = () => {
    const n = Number(draft)
    if (draft.trim() === '' || Number.isNaN(n)) {
      setDraft(String(book.pagesRead))
      return
    }
    update(n)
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
            <button key={n} disabled={atEnd} onClick={() => update(book.pagesRead + n)}>
              +{n}
            </button>
          ))}
        </div>
      </div>

      {/* Not at the last page: no pages can be added there, so no day to pick. */}
      {!atEnd && (
        <div className="reading-day">
          <label>
            {t.readingDay}
            <select value={dayChoice} onChange={(e) => pickDay(e.target.value as DayChoice)}>
              <option value="today">{t.today}</option>
              <option value="yesterday">{t.yesterday}</option>
              <option value="other">{t.otherDate}</option>
            </select>
          </label>
          {dayChoice === 'other' && (
            <label>
              {t.dateField}
              <input
                type="date"
                value={otherDate}
                max={latestDate}
                // An emptied field keeps its last date, so there is always a valid one.
                onChange={(e) => e.target.value && setOtherDate(e.target.value)}
              />
            </label>
          )}
        </div>
      )}
    </li>
  )
}
