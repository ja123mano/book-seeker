import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n'
import type { CalendarDay } from '../stats'

/**
 * The year as a grid of days: one column per week, darker squares for days
 * with more pages. It is wider than a phone, so it scrolls sideways and opens
 * at the newest week. Tapping, hovering or focusing a day shows its date and
 * pages in the line below. The caller renders the table view beside it.
 */
export function YearCalendar({
  weeks,
  ariaLabel,
  formatValue,
}: {
  weeks: (CalendarDay | null)[][]
  ariaLabel: string
  /** Pages with their unit. */
  formatValue: (pages: number) => string
}) {
  const { t, lang } = useI18n()
  const [active, setActive] = useState<CalendarDay | null>(null)
  const scroller = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [])

  const month = new Intl.DateTimeFormat(lang, { month: 'short' })
  const full = new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  const describe = (day: CalendarDay) => `${full.format(day.date)}: ${formatValue(day.pages)}`

  return (
    <div className="calendar" role="group" aria-label={ariaLabel}>
      <div className="calendar-scroll" ref={scroller} onPointerLeave={() => setActive(null)}>
        <div className="calendar-grid">
          {weeks.map((week, i) => {
            // A week is labeled when a month starts in it.
            const first = week.find((day) => day?.date.getDate() === 1)
            return (
              <div key={i} className="calendar-week">
                <span className="calendar-month" aria-hidden="true">
                  {first ? month.format(first.date) : ''}
                </span>
                {week.map((day, weekday) =>
                  day ? (
                    <button
                      key={weekday}
                      type="button"
                      // Out of the tab order: 370 stops would bury the rest of
                      // the page. The table view gives the same numbers.
                      tabIndex={-1}
                      className={`calendar-day level-${day.level}${day === active ? ' active' : ''}`}
                      aria-label={describe(day)}
                      onPointerEnter={() => setActive(day)}
                      onFocus={() => setActive(day)}
                      onClick={() => setActive(day)}
                    />
                  ) : (
                    <span key={weekday} className="calendar-day future" />
                  ),
                )}
              </div>
            )
          })}
        </div>
      </div>
      <p className="calendar-status" role="status">
        {active ? describe(active) : t.calendarHint}
      </p>
      <p className="calendar-legend" aria-hidden="true">
        {t.calendarLess}
        {[0, 1, 2, 3, 4].map((level) => (
          <span key={level} className={`calendar-day level-${level}`} />
        ))}
        {t.calendarMore}
      </p>
    </div>
  )
}
