import { useEffect, useRef, useState } from 'react'
import { BookCard } from './components/BookCard'
import { BookForm, type BookFormHandle } from './components/BookForm'
import { BottomNav, type NavTarget } from './components/BottomNav'
import { Celebration, type CelebrationInfo } from './components/Celebration'
import { GoalBar } from './components/GoalBar'
import { AboutPage, HelpPage } from './components/InfoPages'
import { MenuPage } from './components/MenuPage'
import { MetricsPage } from './components/MetricsPage'
import { ProfilePage } from './components/ProfilePage'
import { SettingsPage } from './components/SettingsPage'
import { TrashPage } from './components/TrashPage'
import { buildBackup, parseBackup } from './backup'
import { completionDate, daysTaken, dropStaleCompletions, isFinished } from './completion'
import { downloadBlob, fileDate } from './download'
import { buildExcel } from './exportExcel'
import { detectLang, dictionaries, I18nContext } from './i18n'
import { mergeImport, parseExcel } from './importExcel'
import { loadProfile, saveProfile, type Profile } from './profile'
import { applySettings, loadSettings, saveSettings, syncThemeColor, type Settings } from './settings'
import { finishedInYear, pagesOnDay } from './stats'
import {
  atLastPage,
  diffLog,
  initialLog,
  localStore,
  type Book,
  type LogEntry,
} from './storage'
import { useBackButton } from './useBackButton'
import { useNow } from './useNow'
import { clamp } from './util'

const store = localStore

type View = 'home' | 'menu' | 'profile' | 'metrics' | 'trash' | 'settings' | 'help' | 'about'

// The bar's button that leads to each screen. Screens opened from the menu
// page light up the Menu button.
const NAV_OF: Record<View, NavTarget> = {
  home: 'home',
  profile: 'profile',
  settings: 'settings',
  menu: 'menu',
  metrics: 'menu',
  trash: 'menu',
  help: 'menu',
  about: 'menu',
}

export default function App() {
  // Every stored book, including the ones in the trash.
  const [all, setAll] = useState<Book[] | null>(null)
  // Every change to pages read, with its date. The metrics charts read it.
  const [log, setLog] = useState<LogEntry[]>([])
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const [profile, setProfile] = useState<Profile>(loadProfile)
  const [view, setView] = useState<View>('home')
  const [editing, setEditing] = useState<Book | 'new' | null>(null)
  const [notice, setNotice] = useState('')
  const [celebration, setCelebration] = useState<CelebrationInfo | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const backupRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<BookFormHandle>(null)
  // Which day it is, for the goals on the book list.
  const now = useNow()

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

  // The phone's back button closes whatever is open, topmost first. Every
  // screen is one layer, whichever screen it is: moving between screens with
  // the bar replaces the screen, so back always returns to the book list.
  useBackButton([
    { open: view !== 'home', close: () => setView('home') },
    // The form asks before it closes with unsaved changes, and may stay open.
    { open: editing !== null, close: () => formRef.current?.requestClose() },
    { open: celebration !== null, close: () => setCelebration(null) },
  ])

  if (all === null) return null

  /** `day` is the reading day the changed pages count for; without it, now. */
  const commit = (changed: Book[], day?: Date | null) => {
    // A book that is no longer at its last page stops being finished.
    const next = dropStaleCompletions(changed)
    const entries = diffLog(all, next, day?.toISOString())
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

  const setPagesRead = (book: Book, pages: number, day: Date | null) => {
    const pagesRead = clamp(Math.round(pages), 0, book.totalPages)
    if (pagesRead === book.pagesRead) return
    commit(
      all.map((b) =>
        b.id === book.id ? { ...b, pagesRead, updatedAt: new Date().toISOString() } : b,
      ),
      day,
    )
  }

  // The user confirmed a book at its last page as finished.
  const complete = (book: Book) => {
    if (!atLastPage(book) || book.completedAt) return
    // Finished on the day the last page was logged, not the day of this tap.
    const when = completionDate(log, book.id, new Date())
    const next = all.map((b) => (b.id === book.id ? { ...b, completedAt: when.toISOString() } : b))
    commit(next)
    setCelebration({
      title: book.title,
      pages: book.totalPages,
      days: daysTaken(log, book.id, when),
      booksRead: next.filter((b) => !b.deletedAt && isFinished(b)).length,
    })
  }

  const exportExcel = async () => {
    if (books.length === 0) {
      setNotice(t.exportEmpty)
      return
    }
    try {
      const blob = await buildExcel(
        books,
        [t.fieldTitle, t.fieldAuthor, t.fieldTotalPages, t.fieldPagesRead, t.fieldGenre],
        (genre) => t.genres[genre],
      )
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
    // To the book list, where the imported books are.
    setView('home')
    setNotice(t.importDone(summary))
  }

  const totalRead = books.reduce((sum, b) => sum + b.pagesRead, 0)
  const finished = books.filter(isFinished).length
  const goHome = () => setView('home')

  const { pagesPerDay, booksPerYear } = profile.goals
  const todayPages = pagesOnDay(log, now)
  const yearBooks = finishedInYear(books, now.getFullYear())
  const number = (n: number) => n.toLocaleString(lang)

  // The app's message about the last action. Shown on the book list and on
  // the menu page, where the actions that produce it are.
  const noticeLine = notice && (
    <p className="notice" role="status">
      {notice}{' '}
      <button className="link" onClick={() => setNotice('')}>
        {t.close}
      </button>
    </p>
  )

  return (
    <I18nContext.Provider value={{ lang, t }}>
      {view === 'menu' && (
        <MenuPage
          onBack={goHome}
          userName={profile.name.trim()}
          notice={noticeLine}
          items={[
            { icon: 'metrics', label: t.navMetrics, onSelect: () => setView('metrics') },
            { icon: 'import', label: t.navImport, onSelect: () => fileRef.current?.click() },
            { icon: 'export', label: t.navExport, onSelect: () => void exportExcel() },
            { icon: 'backup', label: t.navBackup, onSelect: saveBackup },
            { icon: 'restore', label: t.navRestore, onSelect: () => backupRef.current?.click() },
            { icon: 'trash', label: t.navTrash(trash.length), onSelect: () => setView('trash') },
            { icon: 'help', label: t.navHelp, onSelect: () => setView('help') },
            { icon: 'about', label: t.navAbout, onSelect: () => setView('about') },
          ]}
        />
      )}
      {view === 'profile' && (
        <ProfilePage profile={profile} onChange={changeProfile} onBack={goHome} />
      )}
      {view === 'metrics' && (
        <MetricsPage
          books={books}
          allBooks={all}
          log={log}
          goals={profile.goals}
          onBack={goHome}
        />
      )}
      {view === 'trash' && (
        <TrashPage trash={trash} onRestore={restore} onPurge={purge} onBack={goHome} />
      )}
      {view === 'settings' && (
        <SettingsPage settings={settings} onChange={changeSettings} onBack={goHome} />
      )}
      {view === 'help' && <HelpPage onBack={goHome} />}
      {view === 'about' && <AboutPage onBack={goHome} />}

      {view === 'home' && (
        <main className="home">
          <header>
            <h1>{t.homeTitle}</h1>
            <p className="summary">
              {t.summary(books.length, finished, totalRead.toLocaleString(lang))}
            </p>
            {(pagesPerDay || booksPerYear) && (
              <div className="goals" role="group" aria-label={t.goalsTitle}>
                {pagesPerDay && (
                  <GoalBar
                    text={t.goalToday(number(todayPages), number(pagesPerDay))}
                    done={todayPages}
                    goal={pagesPerDay}
                  />
                )}
                {booksPerYear && (
                  <GoalBar
                    text={t.goalYear(now.getFullYear(), number(yearBooks), number(booksPerYear))}
                    done={yearBooks}
                    goal={booksPerYear}
                  />
                )}
              </div>
            )}
            {noticeLine}
          </header>

          {books.length === 0 && <p className="empty">{t.empty}</p>}

          <ul className="books">
            {books.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                onPages={(pages, day) => setPagesRead(book, pages, day)}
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

      {/* Stays mounted on every view so the menu page's import item can open it. */}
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

      <BottomNav current={NAV_OF[view]} onGo={setView} />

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
