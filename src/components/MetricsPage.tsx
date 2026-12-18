import { useState } from 'react'
import { isFinished } from '../completion'
import { useI18n } from '../i18n'
import {
  buildBuckets,
  pagesInPeriod,
  previousPeriod,
  rangePeriod,
  RANGES,
  type Range,
} from '../metrics'
import type { Goals } from '../profile'
import {
  buildCalendar,
  daysGoalMet,
  FINISHED_SCOPES,
  finishedBuckets,
  finishedInYear,
  finishedPerGenre,
  pagesOnDay,
  pagesPerBook,
  pagesPerGenre,
  readingStreaks,
  type FinishedScope,
  type Streak,
} from '../stats'
import type { Book, LogEntry } from '../storage'
import { BarChart } from './BarChart'
import { BarList } from './BarList'
import { Choice } from './Choice'
import { GoalBar } from './GoalBar'
import { Page } from './Page'
import { YearCalendar } from './YearCalendar'

export function MetricsPage({
  books,
  allBooks,
  log,
  goals,
  onBack,
}: {
  /** Active books only; the trash does not count toward the totals. */
  books: Book[]
  /** Every stored book, the trash included: the log still names those books. */
  allBooks: Book[]
  log: LogEntry[]
  goals: Goals
  onBack: () => void
}) {
  const { t, lang } = useI18n()
  const [range, setRange] = useState<Range>('week')
  const [scope, setScope] = useState<FinishedScope>('year')
  // "Now" is fixed when the page opens, so the buckets do not shift between renders.
  const [now] = useState(() => new Date())

  const number = (n: number) => n.toLocaleString(lang)
  const pagesText = (pages: number) => t.pagesCount(pages, number(pages))
  const booksText = (count: number) => t.booksCount(count, number(count))
  const signed = new Intl.NumberFormat(lang, { signDisplay: 'exceptZero' })
  const signedPercent = new Intl.NumberFormat(lang, {
    style: 'percent',
    signDisplay: 'exceptZero',
    maximumFractionDigits: 0,
  })
  const shortDate = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', year: 'numeric' })
  const dayMonth = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short' })
  const dayDate = new Intl.DateTimeFormat(lang, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

  const finished = books.filter(isFinished).length
  const totalRead = books.reduce((sum, b) => sum + b.pagesRead, 0)

  const { current, longest } = readingStreaks(log, now)
  // The year is left out when the whole streak is in the current year.
  const streakDates = (streak: Streak) => {
    if (!streak.start || !streak.end) return ''
    const thisYear = streak.start.getFullYear() === now.getFullYear()
    const date = thisYear ? dayMonth : shortDate
    return streak.days > 1
      ? t.dateRange(date.format(streak.start), date.format(streak.end))
      : date.format(streak.end)
  }

  const buckets = buildBuckets(log, range, now, lang)
  const rangeTotal = buckets.reduce((sum, b) => sum + b.pages, 0)
  const hasData = buckets.some((b) => b.pages !== 0)

  // The period just before this one, of the same length.
  const before = previousPeriod(range, now)
  const previous = before ? pagesInPeriod(log, before) : 0
  const difference = rangeTotal - previous
  const comparison =
    before &&
    t.comparison(
      t.pagesCount(difference, signed.format(difference)),
      // A percentage needs something to be a percentage of.
      previous > 0 ? signedPercent.format(difference / previous) : null,
      range,
    )

  const period = rangePeriod(range, now)
  const perBook = pagesPerBook(log, allBooks, period)
  const perGenre = pagesPerGenre(log, allBooks, period)
  const genreName = (genre: (typeof perGenre)[number]['genre']) =>
    genre === 'none' ? t.noGenre : genre === 'erased' ? t.erasedBooks : t.genres[genre]

  const weeks = buildCalendar(log, now)
  const calendarDays = weeks
    .flat()
    .filter((day) => day !== null && day.pages !== 0)
    .reverse()

  const finishedOverTime = finishedBuckets(books, scope, now, lang)
  const finishedByGenre = finishedPerGenre(books)

  const year = now.getFullYear()
  const todayPages = pagesOnDay(log, now)
  const yearBooks = finishedInYear(books, year)

  return (
    <Page title={t.metricsTitle} onBack={onBack}>
      <div className="tiles">
        <div className="card tile">
          <span>{t.booksRead}</span>
          <strong>{number(finished)}</strong>
        </div>
        <div className="card tile">
          <span>{t.totalPagesRead}</span>
          <strong>{number(totalRead)}</strong>
        </div>
      </div>

      {(goals.pagesPerDay || goals.booksPerYear) && (
        <section className="card goals" aria-label={t.goalsTitle}>
          <h2>{t.goalsTitle}</h2>
          {goals.pagesPerDay && (
            <>
              <GoalBar
                text={t.goalToday(number(todayPages), number(goals.pagesPerDay))}
                done={todayPages}
                goal={goals.pagesPerDay}
              />
              <p className="hint">{t.goalDaysMet(daysGoalMet(log, goals.pagesPerDay, now), 30)}</p>
            </>
          )}
          {goals.booksPerYear && (
            <GoalBar
              text={t.goalYear(year, number(yearBooks), number(goals.booksPerYear))}
              done={yearBooks}
              goal={goals.booksPerYear}
            />
          )}
        </section>
      )}

      <div className="tiles">
        <div className="card tile streak">
          <span>{t.streakCurrent}</span>
          <strong>{t.daysCount(current.days, number(current.days))}</strong>
          <small>{streakDates(current)}</small>
        </div>
        <div className="card tile streak">
          <span>{t.streakLongest}</span>
          <strong>{t.daysCount(longest.days, number(longest.days))}</strong>
          <small>{streakDates(longest)}</small>
        </div>
      </div>

      <Choice
        label={t.pagesOverTime}
        value={range}
        options={RANGES.map((name) => ({ value: name, label: t.rangeNames[name] }))}
        onChange={setRange}
      />

      <div className="card pages-chart">
        <div className="tile">
          <span>{t.rangeTitles[range]}</span>
          <strong>{pagesText(rangeTotal)}</strong>
        </div>
        {comparison && <p className="hint comparison">{comparison}</p>}
        {hasData ? (
          <>
            <BarChart
              // A new range is a new chart: drop the previous range's active bar.
              key={range}
              buckets={buckets}
              ariaLabel={`${t.pagesOverTime}: ${t.rangeTitles[range]}`}
              formatValue={pagesText}
              formatTick={number}
            />
            <details className="table-view">
              <summary>{t.viewTable}</summary>
              <table>
                <thead>
                  <tr>
                    <th scope="col">{t.tablePeriod}</th>
                    <th scope="col">{t.tablePages}</th>
                  </tr>
                </thead>
                <tbody>
                  {buckets.map((bucket) => (
                    <tr key={bucket.start.getTime()}>
                      <th scope="row">{bucket.label}</th>
                      <td>{number(bucket.pages)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </>
        ) : (
          <p className="empty">{t.noPagesInRange}</p>
        )}
      </div>

      <section className="card per-book">
        <h2>{t.pagesPerBook}</h2>
        <p className="hint">{t.rangeTitles[range]}</p>
        {perBook.length > 0 ? (
          <BarList
            ariaLabel={`${t.pagesPerBook}: ${t.rangeTitles[range]}`}
            rows={perBook.map((row) => ({
              key: row.id,
              label: row.title ?? t.erasedBooks,
              value: row.pages,
              text: pagesText(row.pages),
            }))}
          />
        ) : (
          <p className="empty">{t.noPagesInRange}</p>
        )}
      </section>

      <section className="card per-genre">
        <h2>{t.pagesPerGenre}</h2>
        <p className="hint">{t.rangeTitles[range]}</p>
        {perGenre.length > 0 ? (
          <BarList
            ariaLabel={`${t.pagesPerGenre}: ${t.rangeTitles[range]}`}
            rows={perGenre.map((row) => ({
              key: row.genre,
              label: genreName(row.genre),
              value: row.pages,
              text: pagesText(row.pages),
            }))}
          />
        ) : (
          <p className="empty">{t.noPagesInRange}</p>
        )}
      </section>

      <section className="card year-calendar">
        <h2>{t.calendarTitle}</h2>
        <YearCalendar weeks={weeks} ariaLabel={t.calendarTitle} formatValue={pagesText} />
        {calendarDays.length > 0 && (
          <details className="table-view">
            <summary>{t.viewTable}</summary>
            <table>
              <thead>
                <tr>
                  <th scope="col">{t.tableDay}</th>
                  <th scope="col">{t.tablePages}</th>
                </tr>
              </thead>
              <tbody>
                {calendarDays.map((day) => (
                  <tr key={day!.date.getTime()}>
                    <th scope="row">{dayDate.format(day!.date)}</th>
                    <td>{number(day!.pages)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        )}
      </section>

      <Choice
        label={t.booksFinished}
        value={scope}
        options={FINISHED_SCOPES.map((name) => ({ value: name, label: t.finishedScopes[name] }))}
        onChange={setScope}
      />

      <section className="card finished-chart">
        {finishedOverTime.some((bucket) => bucket.pages > 0) ? (
          <>
            <BarChart
              key={scope}
              buckets={finishedOverTime}
              ariaLabel={`${t.booksFinished}: ${t.finishedScopes[scope]}`}
              formatValue={booksText}
              formatTick={number}
            />
            <details className="table-view">
              <summary>{t.viewTable}</summary>
              <table>
                <thead>
                  <tr>
                    <th scope="col">{t.tablePeriod}</th>
                    <th scope="col">{t.tableBooks}</th>
                  </tr>
                </thead>
                <tbody>
                  {finishedOverTime.map((bucket) => (
                    <tr key={bucket.start.getTime()}>
                      <th scope="row">{bucket.label}</th>
                      <td>{number(bucket.pages)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </>
        ) : (
          <p className="empty">{t.noBooksFinished}</p>
        )}
      </section>

      {finishedByGenre.length > 0 && (
        <section className="card finished-genre">
          <h2>{t.finishedPerGenre}</h2>
          <BarList
            ariaLabel={t.finishedPerGenre}
            rows={finishedByGenre.map((row) => ({
              key: row.genre,
              label: genreName(row.genre),
              value: row.books,
              text: booksText(row.books),
            }))}
          />
        </section>
      )}
    </Page>
  )
}
