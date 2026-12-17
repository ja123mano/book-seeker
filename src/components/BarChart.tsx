import { useState } from 'react'
import { niceScale, type Bucket } from '../metrics'

/**
 * Column chart of one series. Built from HTML so text keeps its real size at
 * any width. Each column is a button: hovering, focusing or tapping it shows
 * its value in a tooltip. The caller renders the table view beside it.
 */
export function BarChart({
  buckets,
  ariaLabel,
  formatValue,
  formatTick,
}: {
  buckets: Bucket[]
  ariaLabel: string
  /** Value with its unit, for the tooltip and the accessible names. */
  formatValue: (pages: number) => string
  /** Bare number for the y-axis. */
  formatTick: (value: number) => string
}) {
  const [active, setActive] = useState<number | null>(null)

  const values = buckets.map((b) => b.pages)
  const { lo, hi, ticks } = niceScale(Math.min(...values), Math.max(...values))
  const span = hi - lo
  const fromBottom = (value: number) => `${((value - lo) / span) * 100}%`

  // The buckets can change under a stale index (another range has fewer bars),
  // so the active bucket is looked up, never assumed to exist.
  const current = active === null ? undefined : buckets[active]

  // Keep the tooltip inside the plot: near an edge it hangs from that edge.
  const center = active === null ? 0 : ((active + 0.5) / buckets.length) * 100
  const tipSide = center < 22 ? 'start' : center > 78 ? 'end' : 'middle'

  return (
    <div className="chart" role="group" aria-label={ariaLabel}>
      <div className="plot" onPointerLeave={() => setActive(null)}>
        {ticks.map((tick) => (
          <div key={tick} className="gridline" style={{ bottom: fromBottom(tick) }}>
            <span>{formatTick(tick)}</span>
          </div>
        ))}
        <div className="cols">
          {buckets.map((bucket, i) => (
            <button
              key={bucket.start.getTime()}
              type="button"
              className={i === active ? 'col active' : 'col'}
              aria-label={`${bucket.label}: ${formatValue(bucket.pages)}`}
              onPointerEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(i)}
            >
              {bucket.pages !== 0 && (
                <span
                  className={bucket.pages < 0 ? 'col-bar negative' : 'col-bar'}
                  style={{
                    bottom: fromBottom(Math.min(0, bucket.pages)),
                    height: `${(Math.abs(bucket.pages) / span) * 100}%`,
                  }}
                />
              )}
            </button>
          ))}
        </div>
        {current && (
          <div className={`tip ${tipSide}`} style={{ left: `${center}%` }} aria-hidden="true">
            <strong>{formatValue(current.pages)}</strong>
            <span>{current.label}</span>
          </div>
        )}
      </div>
      <div className="xaxis" aria-hidden="true">
        {buckets.map((bucket) => (
          <span key={bucket.start.getTime()}>{bucket.tick}</span>
        ))}
      </div>
    </div>
  )
}
