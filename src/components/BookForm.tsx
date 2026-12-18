import { useEffect, useImperativeHandle, useState, type FormEvent, type Ref } from 'react'
import { searchBooks, SearchOfflineError, type BookResult } from '../googleBooks'
import { useI18n } from '../i18n'
import { FICTION_GENRES, NONFICTION_GENRES, type Genre } from '../profile'
import type { Book } from '../storage'
import { clamp } from '../util'

type Search =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; results: BookResult[] }
  | { status: 'error'; offline: boolean }

/** What the app can ask of an open form. */
export interface BookFormHandle {
  /** Closes the form, asking first when it holds changes that would be lost. */
  requestClose: () => void
}

export function BookForm({
  book,
  onSave,
  onDelete,
  onCancel,
  ref,
}: {
  book: Book | null
  onSave: (book: Book) => void
  onDelete: (id: string) => void
  onCancel: () => void
  ref?: Ref<BookFormHandle>
}) {
  const { t } = useI18n()
  const [title, setTitle] = useState(book?.title ?? '')
  const [author, setAuthor] = useState(book?.author ?? '')
  const [totalPages, setTotalPages] = useState(book ? String(book.totalPages) : '')
  const [pagesRead, setPagesRead] = useState(book ? String(book.pagesRead) : '0')
  const [cover, setCover] = useState(book?.cover)
  const [genre, setGenre] = useState<Genre | ''>(book?.genre ?? '')
  const [search, setSearch] = useState<Search>({ status: 'idle' })

  const query = `${title} ${author}`.trim()

  // Anything typed or picked that differs from what the form opened with.
  const dirty =
    title !== (book?.title ?? '') ||
    author !== (book?.author ?? '') ||
    totalPages !== (book ? String(book.totalPages) : '') ||
    pagesRead !== (book ? String(book.pagesRead) : '0') ||
    cover !== book?.cover ||
    genre !== (book?.genre ?? '')

  // Every way of leaving without saving goes through here: Cancel, a tap
  // outside, the Escape key and the back button.
  const requestClose = () => {
    if (!dirty || confirm(t.discardConfirm)) onCancel()
  }
  useImperativeHandle(ref, () => ({ requestClose }))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  const runSearch = async () => {
    if (query === '') return
    setSearch({ status: 'loading' })
    try {
      setSearch({ status: 'done', results: await searchBooks(query) })
    } catch (err) {
      setSearch({ status: 'error', offline: err instanceof SearchOfflineError })
    }
  }

  const pick = (result: BookResult) => {
    // A new book takes everything from the result. A stored book keeps its own
    // details (its edition may differ) and only takes the cover.
    if (!book) {
      setTitle(result.title)
      setAuthor(result.author)
      if (result.totalPages > 0) setTotalPages(String(result.totalPages))
    }
    if (result.cover) setCover(result.cover)
    // A suggestion only: it never replaces a genre the user already picked.
    if (result.genre && genre === '') setGenre(result.genre)
    setSearch({ status: 'idle' })
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const total = Math.max(1, Math.round(Number(totalPages) || 0))
    onSave({
      id: book?.id ?? crypto.randomUUID(),
      title: title.trim(),
      author: author.trim(),
      totalPages: total,
      pagesRead: clamp(Math.round(Number(pagesRead) || 0), 0, total),
      updatedAt: new Date().toISOString(),
      ...(cover ? { cover } : {}),
      ...(genre ? { genre } : {}),
      // Kept only while the book stays at its last page (see completion.ts).
      ...(book?.completedAt ? { completedAt: book.completedAt } : {}),
    })
  }

  return (
    <div className="overlay" onClick={requestClose}>
      <form
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-form-title"
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="book-form-title">{book ? t.editBook : t.newBook}</h2>
        <label>
          {t.fieldTitle}
          <input value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus />
        </label>
        <label>
          {t.fieldAuthor}
          <input value={author} onChange={(e) => setAuthor(e.target.value)} />
        </label>

        <div className="search">
          <button
            type="button"
            onClick={() => void runSearch()}
            disabled={query === '' || search.status === 'loading'}
          >
            {search.status === 'loading' ? t.searching : t.searchGoogleBooks}
          </button>
          <p className="hint">{book ? t.searchHintEdit : t.searchHintNew}</p>
          {search.status === 'error' && (
            <p className="error" role="alert">
              {search.offline ? t.searchOffline : t.searchFailed}
            </p>
          )}
          {search.status === 'done' && search.results.length === 0 && (
            <p className="hint" role="status">
              {t.searchNoResults}
            </p>
          )}
          {search.status === 'done' && search.results.length > 0 && (
            <ul className="results">
              {search.results.map((result) => (
                <li key={result.id}>
                  <button type="button" onClick={() => pick(result)}>
                    {result.thumb ? (
                      <img src={result.thumb} alt="" width="36" height="54" loading="lazy" />
                    ) : (
                      <span className="no-cover" />
                    )}
                    <span>
                      <strong>{result.title}</strong>
                      <small>
                        {[result.author, result.totalPages > 0 && t.pagesShort(result.totalPages)]
                          .filter(Boolean)
                          .join(' · ')}
                      </small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {cover && (
          <div className="cover-row">
            <img className="cover" src={cover} alt={t.coverAlt} width="48" height="72" />
            <button type="button" className="link" onClick={() => setCover(undefined)}>
              {t.removeCover}
            </button>
          </div>
        )}

        <div className="row">
          <label>
            {t.fieldTotalPages}
            <input
              type="number"
              inputMode="numeric"
              min={1}
              value={totalPages}
              onChange={(e) => setTotalPages(e.target.value)}
              required
            />
          </label>
          <label>
            {t.fieldPagesRead}
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={pagesRead}
              onChange={(e) => setPagesRead(e.target.value)}
            />
          </label>
        </div>
        <label>
          {t.fieldGenre}
          <select value={genre} onChange={(e) => setGenre(e.target.value as Genre | '')}>
            <option value="">{t.noGenre}</option>
            <optgroup label={t.fiction}>
              {FICTION_GENRES.map((key) => (
                <option key={key} value={key}>
                  {t.genres[key]}
                </option>
              ))}
            </optgroup>
            <optgroup label={t.nonfiction}>
              {NONFICTION_GENRES.map((key) => (
                <option key={key} value={key}>
                  {t.genres[key]}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <div className="actions">
          {book && (
            <button
              type="button"
              className="danger"
              // No confirmation: the book goes to the trash and can be restored.
              onClick={() => onDelete(book.id)}
            >
              {t.delete}
            </button>
          )}
          <button type="button" className="ghost" onClick={requestClose}>
            {t.cancel}
          </button>
          <button type="submit" className="primary">
            {t.save}
          </button>
        </div>
      </form>
    </div>
  )
}
