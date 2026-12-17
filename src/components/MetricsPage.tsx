import { useState } from 'react'
import { useI18n } from '../i18n'
import { buildBuckets, RANGES, type Range } from '../metrics'
import type { Book, LogEntry } from '../storage'
import { BarChart } from './BarChart'
import { Choice } from './Choice'
import { Page } from './Page'

export function MetricsPage({
  books,
  log,
  onBack,
}: {
  /** Active books only; the trash does not count toward the totals. */
  books: Book[]
  log: LogEntry[]
  onBack: () => void
}) {
  const { t, lang } = useI18n()
  const [range, setRange] = useState<Range>('week')
  // "Now" is fixed when the page opens, so the buckets do not shift between renders.
  const [now] = useState(() => new Date())

  const number = (n: number) => n.toLocaleString(lang)
  const finished = books.filter((b) => b.totalPages > 0 && b.pagesRead >= b.totalPages).length
  const totalRead = books.reduce((sum, b) => sum + b.pagesRead, 0)

  const buckets = buildBuckets(log, range, now, lang)
  const rangeTotal = buckets.reduce((sum, b) => sum + b.pages, 0)
  const hasData = buckets.some((b) => b.pages !== 0)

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

      <Choice
        label={t.pagesOverTime}
        value={range}
        options={RANGES.map((name) => ({ value: name, label: t.rangeNames[name] }))}
        onChange={setRange}
      />

      <div className="card">
        <div className="tile">
          <span>{t.rangeTitles[range]}</span>
          <strong>{t.pagesCount(rangeTotal, number(rangeTotal))}</strong>
        </div>
        {hasData ? (
          <>
            <BarChart
              // A new range is a new chart: drop the previous range's active bar.
              key={range}
              buckets={buckets}
              ariaLabel={`${t.pagesOverTime}: ${t.rangeTitles[range]}`}
              formatValue={(pages) => t.pagesCount(pages, number(pages))}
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
    </Page>
  )
}
