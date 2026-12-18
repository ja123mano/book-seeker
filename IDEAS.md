# Book Seeker: ideas

Ideas that may become specs later. Nothing here is planned, and nothing here has a feature ID.

- When an idea is wanted, write it up in [SPECS.md](SPECS.md) under "Planned" with the next free ID, and remove it from this file.
- When an idea is decided against, remove it here and record it in SPECS.md under "Dropped" only if it was ever a spec.
- Each idea says how exact its numbers would be. The rule for Metrics is to show only what the app can measure.

Last updated: 2026-12-18

## Metrics from data the app already stores

These need no new input from the user. All of them read the reading log (SPECS.md, F-010), where pages count on the day they are entered, so "day" below means the day of logging unless F-027 is built.

| Idea | What it shows | How exact |
| --- | --- | --- |
| Days read | The days with pages logged in the chart's period, for example "18 of 30 days". | Exact. |
| Averages | Pages per day read, and pages per calendar day, for the chart's period. | Exact. |
| Records | The best day, the best week and the best month, with their dates. | Exact. |
| Day of the week | Total pages logged on Mondays, on Tuesdays, and so on. | Exact. |
| Per finished book | Days taken and pages per day for each finished book; the fastest and the slowest. The completion banner (F-025) already counts the days for one book. | Exact for books started and finished in the app. Wrong for books imported from Excel or finished before v0.5.0, which have no true start or finish date. |
| Library status | How many books are finished, in progress and not started; pages left in the books still open. | Exact. |
| By author | Books and pages per author. | Exact, but the author is typed freely, so "J. Katzenbach" and "John Katzenbach" count as two authors. |

## Additions that would give Metrics more data

| Idea | What the user does | What Metrics gains | How exact |
| --- | --- | --- | --- |
| Rating on completion | Gives 1 to 5 stars in the completion banner (F-025); can change it later in the book form. | Average rating, best-rated books. | Exact: it is the user's own answer. |
| Start and finish dates | Edits two dates in the book form. | True dates for books read before the app and for imported books, which fixes "per finished book" above and the limit noted in F-026. | As exact as what the user types. |
| Today strip | Nothing. The main page shows today's pages and the current streak. | Nothing new; it puts two Metrics numbers on the main page. F-029 already adds today's pages there when a daily goal is set. | Exact. |
| Reading timer | Starts and stops a timer for each reading session. | Minutes read, pages per hour. | Exact only when the timer is used for every session. Reading time was dropped once for this reason (SPECS.md, F-011). |

## Considered and left out

These cannot be measured with what the app stores, so they stay out unless that changes.

- **Reading speed** (pages per hour): the app does not know how long a session lasted. The reading timer above is the only way to get it.
- **Time of day**: the app knows when pages were entered, not when they were read.
- **Predicted finish date** for a book: an estimate from past pace, not a measurement.
