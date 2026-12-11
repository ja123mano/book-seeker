import { useEffect, useRef, useState, type FormEvent } from 'react'
import { mergeImport, parseExcel } from './importExcel'
import { localStore, type Book } from './storage'

const store = localStore

const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max)
const percent = (b: Book) => (b.totalPages > 0 ? (b.pagesRead / b.totalPages) * 100 : 0)

export default function App() {
  // Every stored book, including the ones in the trash.
  const [all, setAll] = useState<Book[] | null>(null)
  const [editing, setEditing] = useState<Book | 'new' | null>(null)
  const [trashOpen, setTrashOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    store.load().then(setAll)
  }, [])

  const commit = (next: Book[]) => {
    setAll(next)
    void store.save(next)
  }

  if (all === null) return null

  const books = all.filter((b) => !b.deletedAt)
  const trash = all.filter((b) => b.deletedAt)

  const upsert = (book: Book) => {
    const exists = all.some((b) => b.id === book.id)
    commit(exists ? all.map((b) => (b.id === book.id ? book : b)) : [...all, book])
    setEditing(null)
  }

  // Deleting only moves the book to the trash, so it can be restored.
  const remove = (id: string) => {
    commit(all.map((b) => (b.id === id ? { ...b, deletedAt: new Date().toISOString() } : b)))
    setEditing(null)
    setNotice('Libro movido a la papelera.')
  }

  const restore = (id: string) => {
    commit(
      all.map((b) => {
        if (b.id !== id) return b
        const { deletedAt: _deletedAt, ...kept } = b
        return kept
      }),
    )
  }

  const purge = (ids: string[]) => {
    commit(all.filter((b) => !ids.includes(b.id)))
  }

  const setPagesRead = (book: Book, pages: number) => {
    const pagesRead = clamp(Math.round(pages), 0, book.totalPages)
    if (pagesRead === book.pagesRead) return
    commit(
      all.map((b) =>
        b.id === book.id ? { ...b, pagesRead, updatedAt: new Date().toISOString() } : b,
      ),
    )
  }

  const importFile = async (file: File) => {
    let rows
    try {
      rows = await parseExcel(file)
    } catch {
      setNotice('No se pudo leer el archivo. Debe ser un Excel .xlsx.')
      return
    }
    if (rows.length === 0) {
      setNotice('No se encontraron libros en el archivo.')
      return
    }
    const { next, added, updated } = mergeImport(all, rows)
    const summary = `${added} ${added === 1 ? 'nuevo' : 'nuevos'}, ${updated} ${updated === 1 ? 'actualizado' : 'actualizados'}`
    if (!confirm(`El archivo tiene ${rows.length} libros (${summary}). ¿Importar?`)) return
    commit(next)
    setNotice(`Importación lista: ${summary}.`)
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
        <div className="tools">
          <button className="link" onClick={() => fileRef.current?.click()}>
            Importar Excel
          </button>
          <button className="link" onClick={() => setTrashOpen(true)}>
            Papelera ({trash.length})
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0]
              // Reset so picking the same file again fires the event.
              e.target.value = ''
              if (file) void importFile(file)
            }}
          />
        </div>
        {notice && (
          <p className="notice" role="status">
            {notice}{' '}
            <button className="link" onClick={() => setNotice('')}>
              Cerrar
            </button>
          </p>
        )}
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

      {trashOpen && (
        <TrashSheet
          trash={trash}
          onRestore={restore}
          onPurge={purge}
          onClose={() => setTrashOpen(false)}
        />
      )}
    </main>
  )
}

function TrashSheet({
  trash,
  onRestore,
  onPurge,
  onClose,
}: {
  trash: Book[]
  onRestore: (id: string) => void
  onPurge: (ids: string[]) => void
  onClose: () => void
}) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2>Papelera</h2>
        {trash.length === 0 && <p className="author">No hay libros eliminados.</p>}
        <ul className="trash">
          {trash.map((book) => (
            <li key={book.id}>
              <div>
                <strong>{book.title}</strong>
                <p className="author">
                  {book.author && `${book.author} · `}
                  {book.pagesRead} / {book.totalPages} páginas
                </p>
              </div>
              <div className="quick">
                <button onClick={() => onRestore(book.id)}>Restaurar</button>
                <button
                  className="danger"
                  aria-label={`Borrar definitivamente ${book.title}`}
                  onClick={() => {
                    if (confirm(`¿Borrar "${book.title}" para siempre? No se puede deshacer.`))
                      onPurge([book.id])
                  }}
                >
                  Borrar
                </button>
              </div>
            </li>
          ))}
        </ul>
        <div className="actions">
          {trash.length > 0 && (
            <button
              className="danger"
              onClick={() => {
                if (confirm('¿Vaciar la papelera? No se puede deshacer.'))
                  onPurge(trash.map((b) => b.id))
              }}
            >
              Vaciar papelera
            </button>
          )}
          <button className="primary" onClick={onClose}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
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
              // No confirmation: the book goes to the trash and can be restored.
              onClick={() => onDelete(book.id)}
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
