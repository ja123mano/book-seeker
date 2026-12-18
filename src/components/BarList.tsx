export interface BarRow {
  key: string
  label: string
  value: number
  /** The value with its unit, as shown beside the label. */
  text: string
}

/**
 * Horizontal bars, one per row, for comparing a handful of named amounts. The
 * longest bar is the largest value; a value of zero or less has no bar. Every
 * row shows its number as text, so nothing depends on reading a bar's length.
 */
export function BarList({ rows, ariaLabel }: { rows: BarRow[]; ariaLabel: string }) {
  const max = Math.max(0, ...rows.map((row) => row.value))
  return (
    <ul className="bar-list" aria-label={ariaLabel}>
      {rows.map((row) => (
        <li key={row.key}>
          <span className="bar-list-label">{row.label}</span>
          <span className="bar-list-value">{row.text}</span>
          <span className="bar-list-track" aria-hidden="true">
            <span style={{ width: `${max > 0 ? (Math.max(0, row.value) / max) * 100 : 0}%` }} />
          </span>
        </li>
      ))}
    </ul>
  )
}
