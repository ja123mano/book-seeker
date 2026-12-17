import { useEffect, useRef, useState } from 'react'
import { BookCard } from './components/BookCard'
import { BookForm } from './components/BookForm'
import { AboutPage, HelpPage } from './components/InfoPages'
import { SettingsPage } from './components/SettingsPage'
import { SidePanel } from './components/SidePanel'
import { TrashPage } from './components/TrashPage'
import { detectLang, dictionaries, I18nContext } from './i18n'
import { mergeImport, parseExcel } from './importExcel'
import { applySettings, loadSettings, saveSettings, syncThemeColor, type Settings } from './settings'
import { diffLog, initialLog, localStore, type Book, type LogEntry } from './storage'
import { clamp } from './util'

const store = localStore

type View = 'home' | 'trash' | 'settings' | 'help' | 'about'

export default function App() {
  // Every stored book, including the ones in the trash.
  const [all, setAll] = useState<Book[] | null>(null)
  // The reading log is written on every change but not shown yet, so it stays out of state.
  const logRef = useRef<LogEntry[]>([])
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const [view, setView] = useState<View>('home')
  const [panelOpen, setPanelOpen] = useState(false)
  const [editing, setEditing] = useState<Book | 'new' | null>(null)
  const [notice, setNotice] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const lang = settings.language ?? detectLang()
  const t = dictionaries[lang]

  useEffect(() => {
    Promise.all([store.load(), store.loadLog()]).then(([books, log]) => {
      // First run with logging: give the books already stored their starting entries.
      logRef.current = log ?? initialLog(books)
      if (log === null) void store.saveLog(logRef.current)
      setAll(books)
    })
  }, [])

  useEffect(() => {
    applySettings(settings, lang)
  }, [settings, lang])

  // With the automatic theme, the page background follows the phone's light or dark mode.
  useEffect(() => {
    const dark = matchMedia('(prefers-color-scheme: dark)')
    dark.addEventListener('change', syncThemeColor)
    return () => dark.removeEventListener('change', syncThemeColor)
  }, [])

  if (all === null) return null

  const commit = (next: Book[]) => {
    const entries = diffLog(all, next)
    if (entries.length > 0) {
      logRef.current = [...logRef.current, ...entries]
      void store.saveLog(logRef.current)
    }
    setAll(next)
    void store.save(next)
  }

  const changeSettings = (next: Settings) => {
    setSettings(next)
    saveSettings(next)
  }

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
    setNotice(t.movedToTrash)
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
      setNotice(t.importUnreadable)
      return
    }
    if (rows.length === 0) {
      setNotice(t.importEmpty)
      return
    }
    const { next, added, updated } = mergeImport(all, rows)
    const summary = t.importSummary(added, updated)
    if (!confirm(t.importConfirm(rows.length, summary))) return
    commit(next)
    setNotice(t.importDone(summary))
  }

  const totalRead = books.reduce((sum, b) => sum + b.pagesRead, 0)
  const finished = books.filter((b) => b.totalPages > 0 && b.pagesRead >= b.totalPages).length
  const goHome = () => setView('home')

  return (
    <I18nContext.Provider value={{ lang, t }}>
      {view === 'trash' && (
        <TrashPage trash={trash} onRestore={restore} onPurge={purge} onBack={goHome} />
      )}
      {view === 'settings' && (
        <SettingsPage settings={settings} onChange={changeSettings} onBack={goHome} />
      )}
      {view === 'help' && <HelpPage onBack={goHome} />}
      {view === 'about' && <AboutPage onBack={goHome} />}

      {view === 'home' && (
        <main>
          <header>
            <div className="title-row">
              <button className="icon" onClick={() => setPanelOpen(true)} aria-label={t.openMenu}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              </button>
              <h1>{t.homeTitle}</h1>
            </div>
            <p className="summary">
              {t.summary(books.length, finished, totalRead.toLocaleString(lang))}
            </p>
            {notice && (
              <p className="notice" role="status">
                {notice}{' '}
                <button className="link" onClick={() => setNotice('')}>
                  {t.close}
                </button>
              </p>
            )}
          </header>

          {books.length === 0 && <p className="empty">{t.empty}</p>}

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

          <button className="fab" onClick={() => setEditing('new')} aria-label={t.addBook}>
            +
          </button>
        </main>
      )}

      {/* Stays mounted on every view so the side panel's import item can open it. */}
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

      {panelOpen && (
        <SidePanel
          onClose={() => setPanelOpen(false)}
          items={[
            { label: t.navImport, onSelect: () => fileRef.current?.click() },
            { label: t.navTrash(trash.length), onSelect: () => setView('trash') },
            { label: t.navSettings, onSelect: () => setView('settings') },
            { label: t.navHelp, onSelect: () => setView('help') },
            { label: t.navAbout, onSelect: () => setView('about') },
          ]}
        />
      )}

      {editing && (
        <BookForm
          book={editing === 'new' ? null : editing}
          onSave={upsert}
          onDelete={remove}
          onCancel={() => setEditing(null)}
        />
      )}
    </I18nContext.Provider>
  )
}
