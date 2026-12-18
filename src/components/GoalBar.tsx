/**
 * Progress toward a goal: a line of text and a bar. A goal that is met takes
 * the theme's finished color.
 */
export function GoalBar({ text, done, goal }: { text: string; done: number; goal: number }) {
  const share = Math.min(1, Math.max(0, done / goal))
  return (
    <div className={done >= goal ? 'goal met' : 'goal'}>
      <span>{text}</span>
      <div
        className="bar"
        role="progressbar"
        aria-label={text}
        aria-valuenow={Math.max(0, done)}
        aria-valuemin={0}
        aria-valuemax={goal}
      >
        <div className="bar-fill" style={{ width: `${share * 100}%` }} />
      </div>
    </div>
  )
}
