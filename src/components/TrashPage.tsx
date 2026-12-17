import { useI18n } from '../i18n'
import type { Book } from '../storage'
import { Page } from './Page'

export function TrashPage({
  trash,
  onRestore,
  onPurge,
  onBack,
}: {
  trash: Book[]
  onRestore: (id: string) => void
  onPurge: (ids: string[]) => void
  onBack: () => void
}) {
  const { t } = useI18n()
  return (
    <Page title={t.trashTitle} onBack={onBack}>
      {trash.length === 0 && <p className="empty">{t.trashEmpty}</p>}
      <ul className="trash">
        {trash.map((book) => (
          <li key={book.id} className="card">
            <div>
              <strong>{book.title}</strong>
              <p className="author">
                {book.author && `${book.author} · `}
                {t.pagesOf(book.pagesRead, book.totalPages)}
              </p>
            </div>
            <div className="quick">
              <button onClick={() => onRestore(book.id)}>{t.restore}</button>
              <button
                className="danger"
                aria-label={t.eraseAria(book.title)}
                onClick={() => {
                  if (confirm(t.eraseConfirm(book.title))) onPurge([book.id])
                }}
              >
                {t.erase}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {trash.length > 0 && (
        <div className="actions">
          <button
            className="danger"
            onClick={() => {
              if (confirm(t.emptyTrashConfirm)) onPurge(trash.map((b) => b.id))
            }}
          >
            {t.emptyTrash}
          </button>
        </div>
      )}
    </Page>
  )
}
