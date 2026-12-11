import { useEffect, useState, type FormEvent } from 'react'
import { localStore, type Book } from './storage'

const store = localStore

const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max)
const percent = (b: Book) => (b.totalPages > 0 ? (b.pagesRead / b.totalPages) * 100 : 0)

export default function App() {
  const [books, setBooks] = useState<Book[] | null>(null)
  const [editing, setEditing] = useState<Book | 'new' | null>(null)

  useEffect(() => {
    store.load().then(setBooks)
  }, [])

  const commit = (next: Book[]) => {
    setBooks(next)
    void store.save(next)
  }

  if (books === null) return null

  const upsert = (book: Book) => {
    const exists = books.some((b) => b.id === book.id)
    commit(exists ? books.map((b) => (b.id === book.id ? book : b)) : [...books, book])
    setEditing(null)
  }

  const remove = (id: string) => {
    commit(books.filter((b) => b.id !== id))
    setEditing(null)
  }

  const setPagesRead = (book: Book, pages: number) => {
    const pagesRead = clamp(Math.round(pages), 0, book.totalPages)
    if (pagesRead === book.pagesRead) return
    commit(
      books.map((b) =>
        b.id === book.id ? { ...b, pagesRead, updatedAt: new Date().toISOString() } : b,
      ),
    )
  }

  const totalRead = books.reduce((sum, b) => sum + b.pagesRead, 0)
  const finished = books.filter((b) => b.totalPages > 0 && b.pagesRead >= b.totalPages).length

  return (
    <main>
      <header>
        <h1>Libros leídos</h1>
        <p className="summary">
          {books.length} {books.length === 1 ? 'libro' : 'libros'} · {finished}{' '}
          {finished === 1 ? 'terminado' : 'terminados'} · {totalRead.toLocaleString('es')} páginas
          leídas
        </p>
      </header>

      {books.length === 0 && <p className="empty">Aún no hay libros. Agrega el primero.</p>}

      <ul className="books">
        {books.map((book) => (
          <BookCard
            // Remount when the stored page changes so the input draft resets to it.
            key={`${book.id}:${book.pagesRead}`}
            book={book}
            onPages={(pages) => setPagesRead(book, pages)}
            onEdit={() => setEditing(book)}
          />
        ))}
      </ul>

      <button className="fab" onClick={() => setEditing('new')} aria-label="Agregar libro">
        +
      </button>

      {editing && (
        <BookForm
          book={editing === 'new' ? null : editing}
          onSave={upsert}
          onDelete={remove}
          onCancel={() => setEditing(null)}
        />
      )}
    </main>
  )
}

function BookCard({
  book,
  onPages,
  onEdit,
}: {
  book: Book
  onPages: (pages: number) => void
  onEdit: () => void
}) {
  const [draft, setDraft] = useState(String(book.pagesRead))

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
        <div>
          <h2>{book.title}</h2>
          {book.author && <p className="author">{book.author}</p>}
        </div>
        <button className="link" onClick={onEdit}>
          Editar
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
        <span>{done ? 'Terminado' : `Faltan ${left} páginas`}</span>
      </p>

      <div className="update">
        <label>
          Página actual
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

function BookForm({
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
        <h2>{book ? 'Editar libro' : 'Nuevo libro'}</h2>
        <label>
          Título
          <input value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus />
        </label>
        <label>
          Autor
          <input value={author} onChange={(e) => setAuthor(e.target.value)} />
        </label>
        <div className="row">
          <label>
            Páginas totales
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
            Páginas leídas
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
              onClick={() => {
                if (confirm(`¿Eliminar "${book.title}"?`)) onDelete(book.id)
              }}
            >
              Eliminar
            </button>
          )}
          <button type="button" className="ghost" onClick={onCancel}>
            Cancelar
          </button>
          <button type="submit" className="primary">
            Guardar
          </button>
        </div>
      </form>
    </div>
  )
}
