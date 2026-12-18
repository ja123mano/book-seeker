import { useEffect, useRef, useState } from 'react'
import { BookCard } from './components/BookCard'
import { BookForm, type BookFormHandle } from './components/BookForm'
import { Celebration, type CelebrationInfo } from './components/Celebration'
import { AboutPage, HelpPage } from './components/InfoPages'
import { MetricsPage } from './components/MetricsPage'
import { ProfilePage } from './components/ProfilePage'
import { SettingsPage } from './components/SettingsPage'
import { SidePanel } from './components/SidePanel'
import { TrashPage } from './components/TrashPage'
import { buildBackup, parseBackup } from './backup'
import { daysTaken, dropStaleCompletions, isFinished } from './completion'
import { downloadBlob, fileDate } from './download'
import { buildExcel } from './exportExcel'
import { detectLang, dictionaries, I18nContext } from './i18n'
import { mergeImport, parseExcel } from './importExcel'
import { loadProfile, saveProfile, type Profile } from './profile'
import { applySettings, loadSettings, saveSettings, syncThemeColor, type Settings } from './settings'
import {
  atLastPage,
  diffLog,
  initialLog,
  localStore,
  type Book,
  type LogEntry,
} from './storage'
import { useBackButton } from './useBackButton'
import { clamp } from './util'

const store = localStore

type View = 'home' | 'profile' | 'metrics' | 'trash' | 'settings' | 'help' | 'about'

export default function App() {
  // Every stored book, including the ones in the trash.
  const [all, setAll] = useState<Book[] | null>(null)
  // Every change to pages read, with its date. The metrics charts read it.
  const [log, setLog] = useState<LogEntry[]>([])
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const [profile, setProfile] = useState<Profile>(loadProfile)
  const [view, setView] = useState<View>('home')
  const [panelOpen, setPanelOpen] = useState(false)
  const [editing, setEditing] = useState<Book | 'new' | null>(null)
  const [notice, setNotice] = useState('')
  const [celebration, setCelebration] = useState<CelebrationInfo | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const backupRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<BookFormHandle>(null)

  const lang = settings.language ?? detectLang()
  const t = dictionaries[lang]

  useEffect(() => {
    Promise.all([store.load(), store.loadLog()]).then(([books, saved]) => {
      // First run with logging: give the books already stored their starting entries.
      const loaded = saved ?? initialLog(books)
      if (saved === null) void store.saveLog(loaded)
      setLog(loaded)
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

  // The phone's back button closes whatever is open, topmost first.
  useBackButton([
    { open: view !== 'home', close: () => setView('home') },
    { open: panelOpen, close: () => setPanelOpen(false) },
    // The form asks before it closes with unsaved changes, and may stay open.
    { open: editing !== null, close: () => formRef.current?.requestClose() },
    { open: celebration !== null, close: () => setCelebration(null) },
  ])

  if (all === null) return null

  const commit = (changed: Book[]) => {
    // A book that is no longer at its last page stops being finished.
    const next = dropStaleCompletions(changed)
    const entries = diffLog(all, next)
    if (entries.length > 0) {
      const nextLog = [...log, ...entries]
      setLog(nextLog)
      void store.saveLog(nextLog)
    }
    setAll(next)
    void store.save(next)
  }

  const changeSettings = (next: Settings) => {
    setSettings(next)
    saveSettings(next)
  }

  const changeProfile = (next: Profile) => {
    setProfile(next)
    saveProfile(next)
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

  // The user confirmed a book at its last page as finished.
  const complete = (book: Book) => {
    if (!atLastPage(book) || book.completedAt) return
    const now = new Date()
    const next = all.map((b) => (b.id === book.id ? { ...b, completedAt: now.toISOString() } : b))
    commit(next)
    setCelebration({
      title: book.title,
      pages: book.totalPages,
      days: daysTaken(log, book.id, now),
      booksRead: next.filter((b) => !b.deletedAt && isFinished(b)).length,
    })
  }

  const exportExcel = async () => {
    if (books.length === 0) {
      setNotice(t.exportEmpty)
      return
    }
    try {
      const blob = await buildExcel(books, [
        t.fieldTitle,
        t.fieldAuthor,
        t.fieldTotalPages,
        t.fieldPagesRead,
      ])
      downloadBlob(blob, `book-seeker-${fileDate(new Date())}.xlsx`)
      setNotice(t.exportDone(books.length))
    } catch {
      setNotice(t.exportFailed)
    }
  }

  const saveBackup = () => {
    const now = new Date()
    const backup = buildBackup({ books: all, log, profile, settings }, __APP_VERSION__, now)
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
    downloadBlob(blob, `book-seeker-backup-${fileDate(now)}.json`)
    setNotice(t.backupSaved)
  }

  // Restoring replaces everything stored on the device with the file's data.
  const restoreBackup = async (file: File) => {
    const backup = await file.text().then(parseBackup, () => null)
    if (!backup) {
      setNotice(t.restoreUnreadable)
      return
    }
    const inTrash = backup.books.filter((b) => b.deletedAt).length
    const date = new Date(backup.exportedAt).toLocaleDateString(lang, { dateStyle: 'long' })
    const contents = t.restoreContents(backup.books.length - inTrash, inTrash, backup.log.length)
    if (!confirm(t.restoreConfirm(date, contents))) return
    setAll(backup.books)
    setLog(backup.log)
    void store.save(backup.books)
    void store.saveLog(backup.log)
    changeSettings(backup.settings)
    changeProfile(backup.profile)
    setView('home')
    // In the language the backup just brought, not the one it replaced.
    setNotice(dictionaries[backup.settings.language ?? detectLang()].restoreDone)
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
  const finished = books.filter(isFinished).length
  const goHome = () => setView('home')

  return (
    <I18nContext.Provider value={{ lang, t }}>
      {view === 'profile' && (
        <ProfilePage profile={profile} onChange={changeProfile} onBack={goHome} />
      )}
      {view === 'metrics' && <MetricsPage books={books} log={log} onBack={goHome} />}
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
                key={book.id}
                book={book}
                onPages={(pages) => setPagesRead(book, pages)}
                onComplete={() => complete(book)}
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
      <input
        ref={backupRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void restoreBackup(file)
        }}
      />

      {panelOpen && (
        <SidePanel
          onClose={() => setPanelOpen(false)}
          userName={profile.name.trim()}
          items={[
            { label: t.navProfile, onSelect: () => setView('profile') },
            { label: t.navMetrics, onSelect: () => setView('metrics') },
            { label: t.navImport, onSelect: () => fileRef.current?.click() },
            { label: t.navExport, onSelect: () => void exportExcel() },
            { label: t.navBackup, onSelect: saveBackup },
            { label: t.navRestore, onSelect: () => backupRef.current?.click() },
            { label: t.navTrash(trash.length), onSelect: () => setView('trash') },
            { label: t.navSettings, onSelect: () => setView('settings') },
            { label: t.navHelp, onSelect: () => setView('help') },
            { label: t.navAbout, onSelect: () => setView('about') },
          ]}
        />
      )}

      {editing && (
        <BookForm
          ref={formRef}
          book={editing === 'new' ? null : editing}
          onSave={upsert}
          onDelete={remove}
          onCancel={() => setEditing(null)}
        />
      )}

      {celebration && <Celebration info={celebration} onClose={() => setCelebration(null)} />}
    </I18nContext.Provider>
  )
}
