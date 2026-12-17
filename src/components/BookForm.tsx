import { useState, type FormEvent } from 'react'
import { useI18n } from '../i18n'
import type { Book } from '../storage'
import { clamp } from '../util'

export function BookForm({
  book,
  onSave,
  onDelete,
  onCancel,
}: {
  book: Book | null
  onSave: (book: Book) => void
  onDelete: (id: string) => void
  onCancel: () => void
}) {
  const { t } = useI18n()
  const [title, setTitle] = useState(book?.title ?? '')
  const [author, setAuthor] = useState(book?.author ?? '')
  const [totalPages, setTotalPages] = useState(book ? String(book.totalPages) : '')
  const [pagesRead, setPagesRead] = useState(book ? String(book.pagesRead) : '0')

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
    })
  }

  return (
    <div className="overlay" onClick={onCancel}>
      <form className="sheet" onSubmit={submit} onClick={(e) => e.stopPropagation()}>
        <h2>{book ? t.editBook : t.newBook}</h2>
        <label>
          {t.fieldTitle}
          <input value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus />
        </label>
        <label>
          {t.fieldAuthor}
          <input value={author} onChange={(e) => setAuthor(e.target.value)} />
        </label>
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
          <button type="button" className="ghost" onClick={onCancel}>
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
