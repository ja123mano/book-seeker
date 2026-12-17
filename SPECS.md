# Book Seeker: specs

This file is the single record of what the app contains and what we want it to contain. Update it in the same change that adds, changes or drops a feature.

- Live app: https://ja123mano.github.io/book-seeker/
- Last updated: 2026-12-17

## How to use this file

- Every feature has an ID (`F-001`, `F-002`, …). IDs are never reused.
- Every feature has one status:

  | Status | Meaning |
  | --- | --- |
  | Shipped | In the live app. |
  | In progress | Being built. |
  | Planned | Wanted, not started. |
  | Paused | Wanted, but on hold. The spec says what it waits for. |
  | Dropped | Decided against. Kept here so the decision is not repeated. |

- A new request gets the next free ID, goes under "Planned", and gets a line in the [change log](#change-log).
- When a feature ships, move it to "Shipped", set its status, and add a change log line.
- Questions that must be answered before a feature can be built go under that feature as "Open questions". Remove each one when it is answered and write the answer into the spec.

## Product summary

Book Seeker tracks the books a person reads and how many pages of each they have read. It replaces a spreadsheet ("Libros leídos") used for the same purpose.

- **Platform:** an installable web app (PWA) for phones. Native Android and iOS apps are a later goal, only if the PWA works well. The code is kept wrappable by Capacitor for that.
- **Data:** stored on the device only. There is no account, no server and no sync.
- **Language:** English and Spanish (F-012).
- **Version:** v0.4.0 is live. See F-016 for the version scheme.
- **Stack:** React, Vite, TypeScript, `vite-plugin-pwa`. Hosted on GitHub Pages; every push to `main` deploys.

## Shipped

### F-001 Book list
Status: Shipped

- Each book shows its title, author, a progress bar, the percentage read and the pages left.
- A book whose pages read equal its total pages is marked "Terminado".
- The header shows the number of books, the number finished and the total pages read.

### F-002 Progress update
Status: Shipped

- On each book card: type the current page, or tap `+1`, `+10` or `+25`.
- Pages read cannot go below 0 or above the book's total pages.

### F-003 Add and edit books
Status: Shipped

- A form with title (required), author, total pages (required) and pages read.
- The same form edits an existing book.

### F-004 Trash and restore
Status: Shipped

- Deleting a book moves it to the trash ("Papelera") without a confirmation prompt.
- From the trash a book can be restored or erased for good. Erasing one book and emptying the trash both ask first.
- Books stay in the trash until it is emptied.

### F-005 Excel import
Status: Shipped

- Reads the first sheet of an `.xlsx` file. `.xls` and `.csv` are not supported.
- Columns are found by header name in Spanish or English (title, author, total pages, pages read). With no header row, columns A to D are assumed in that order.
- A row with the same title and author as a stored book updates that book and takes it out of the trash. Any other row becomes a new book. Import never removes books.
- The app shows how many books are new and how many will be updated, and asks before applying.

### F-006 Installable, offline
Status: Shipped

- Installs to the phone's home screen and works without a connection.
- After a release, an open app reloads itself once the new version is installed (since v0.2.1). Before that, the old version stayed on screen until the next visit.
- Follows the phone's light or dark setting.

### F-007 Side panel menu
Status: Shipped in v0.2.0

A hamburger button opens a side panel. The panel lists these sections, each specified below: Profile (F-008), Metrics (F-009), Settings (F-012 to F-014), Help (F-015) and About (F-016).

"Importar Excel" (F-005) and "Papelera" (F-004) move from the header into this panel. Trash, Settings, Help and About each open as a full screen with a back button.

Profile and Metrics are the first two entries of the panel (since v0.3.0).

### F-010 Reading log
Status: Shipped in v0.2.0. Needed by F-009; not in the original request.

The app stores only each book's current page, not when pages were read. Charts of pages per day need a dated record of every progress update.

- Every change to a book's pages read is logged with its date and the number of pages added or removed.
- A day's total is the sum of that day's changes. Pages removed on a day subtract from that day.
- Pages count on the day they are entered in the app, whatever day they were actually read. This includes pages that arrive through Excel import and the pages read typed in when a book is added.
- Pages already stored when this ships have no log entries, so each book's pages are placed on the date the book was last updated.
- A book's log entries stay when the book is moved to the trash or erased, so past days' totals do not change.

### F-012 Language setting
Status: Shipped in v0.2.0

- The user picks the interface language in Settings.
- Languages: English and Spanish.
- The default is the phone's language. A phone set to any other language gets English.

### F-013 Theme setting
Status: Shipped in v0.2.0

- The user picks the theme in Settings.
- Themes: Light, Dark, Orange, Blue and Green. More themes will be decided later.
- Light and Dark keep the original look. Orange, Blue and Green are light themes with a tinted palette; their colors are a first pass.
- The default is "Automatic": Light or Dark, matching the phone's setting. The user can go back to it after picking a theme.

### F-014 Font size setting
Status: Shipped in v0.2.0

- The user picks the text size in Settings, in fixed steps.
- Three steps: small, medium and large. Medium is the default.

### F-015 Help
Status: Shipped in v0.2.0

- An FAQ page.
- Its first entry is "How to use the app": a short tutorial.

### F-016 About
Status: Shipped in v0.2.0

- App version, shown as for example `v0.1.0`.
- Feedback and support links are paused; see F-020.

Version scheme: semantic versioning, `vMAJOR.MINOR.PATCH`.
- A release that adds features raises the middle number: `v0.1.0`, `v0.2.0`, `v0.3.0`, …
- A release that only fixes bugs raises the last number: `v0.1.1`.
- `v1.0.0` is released only when the owner says so.
- The version lives in `package.json`; the About page reads it from there. The first release, before versions were shown, counts as `v0.1.0`.

### F-008 Profile
Status: Shipped in v0.3.0

- User name or nickname.
- Favorite book genres, at most 3, picked from the fixed list below.
- Favorite book authors, at most 5, typed freely.
- The email field is paused; see F-019.
- Every edit is saved at once; there is no save button. The profile is stored on the device.
- The name is shown in the side panel, under the app name.

Genre list (24). It collects the genres that popular-genre guides name most often; it can grow.

| Fiction | Nonfiction |
| --- | --- |
| Romance | Biography and memoir |
| Mystery | Self-help |
| Thriller and suspense | History |
| Fantasy | True crime |
| Science fiction | Science |
| Historical fiction | Religion and spirituality |
| Horror | Business |
| Literary fiction | Health and wellness |
| Young adult | Travel |
| Graphic novels and comics | Philosophy |
| Adventure | |
| Classics | |
| Poetry | |
| Children's | |

Genre names are translated with the rest of the interface (F-012).

### F-009 Metrics
Status: Shipped in v0.3.0

- Total books read. Only finished books count: pages read equal total pages.
- Total pages read.
- A chart of pages read, built from the reading log (F-010), with a period picker:

  | Period | Shows | One bar per |
  | --- | --- | --- |
  | Day | Today | Hour |
  | Week | The last 7 days | Day |
  | Month | The last 30 days | Day |
  | Year | The last 12 months | Month |
  | Max | From the first log entry to now | Month, or year once the log spans 24 months |

- The chart shows the period's total above it. Hovering, focusing or tapping a bar shows its value. A "view as table" option lists the same numbers.
- A day or month where more pages were removed than added shows a gray bar below zero.
- The two totals count the books in the list, not the trash. The chart counts every log entry, including those of books since erased, so the two can differ.

### F-017 Book covers from Google Books
Status: Shipped in v0.4.0

- The user searches the Google Books API to find a book, so their books are easy to recognize.
- When adding a book, picking a search result fills in the title, author, page count and cover. The user can still edit every field.
- A cover can also be attached to a book that is already stored.
- The chosen cover is shown on the book's card.
- The chosen cover is saved on the device, so it shows offline. Searching needs a connection.

How it works:
- The book form has a "Search Google Books" button. It searches with the form's title and author fields and lists up to 8 results.
- A stored book keeps its own title, author and page count when a result is picked, because its edition may differ; only the cover is taken.
- A result with no page count leaves the total pages empty for the user to fill in.
- The form shows the chosen cover with a "remove cover" option.
- Only the cover's web address is stored on the book. The image itself is kept by the app's offline cache, up to 300 covers. Google's images cannot be read by scripts, so they cannot be stored with the book data.
- A cover that was never loaded while online does not show offline; the card then shows no cover.
- For a native app (Capacitor), the offline cover cache needs to be checked again: it depends on the service worker.

API key:
- Requests carry a Google Books API key. The owner has created one.
- The key is read at build time from the environment variable `VITE_GOOGLE_BOOKS_API_KEY`. Locally it lives in `.env.local`, which git ignores. For deploys it is a GitHub Actions secret of the same name.
- The key is never committed. It is still visible in the deployed app's code, as in any web app, so it must stay restricted to this site's address and to the Books API.

## Planned

Nothing is planned right now. New requests go here.

## Paused

### F-019 Email notifications
Status: Paused. A future feature, with no start date.

- The profile (F-008) gets an email field.
- The user receives emails with app updates, news and encouragement to read more.

Sending email needs a server or an email service, and the user's consent to be contacted. The app has neither a server nor accounts today.

### F-020 Feedback and support
Status: Paused until the other planned features are built.

- A feedback link in About (F-016).
- A support link ("buy me a coffee") in About.

Open questions:
- Where does feedback go: an email address, GitHub issues, or a form?
- What is the support link (the Buy Me a Coffee page URL)?

## Dropped

### F-011 Reading time
Status: Dropped on 2026-12-17

"Total time spent reading" in Metrics (F-009). Dropped because the app has no accurate way to measure reading time.

### F-018 Google Sheets sync
Status: Dropped on 2026-12-11

Two-way sync between the app and the "Libros leídos" Google Sheet through an Apps Script endpoint. It was built but never shipped. Dropped in favor of data stored on the phone, with the trash (F-004) and Excel import (F-005) covering the same needs.

## Known gaps

These are limits of the shipped app that no planned feature covers yet.

- There is no export or backup. Clearing the browser's site data, or losing the phone, loses all books.
- A new install starts with one sample book, the owner's ("Personas Desconocidas"). It should be removed before other people use the app.

## Change log

Newest first.

| Date | Change |
| --- | --- |
| 2026-12-17 | Released v0.4.0: F-017 (Google Books search and covers). |
| 2026-12-17 | Released v0.3.1: fixes the book card's progress bar, which v0.3.0 shrank to 24px wide (F-001). |
| 2026-12-17 | Released v0.3.0: F-008 (profile) and F-009 (metrics). |
| 2026-12-17 | Released v0.2.1: the app reloads itself when a new version is installed (F-006). Fixes the old version showing after a release, which hid the new side panel button. |
| 2026-12-17 | Released v0.2.0: F-007 (side panel), F-010 (reading log), F-012 (language), F-013 (theme), F-014 (font size), F-015 (help) and F-016 (about). |
| 2026-12-17 | Confirmed the assumptions for F-010, F-013 and F-014 and wrote them in as decisions. Logged the sample-book gap. |
| 2026-12-17 | Confirmed semantic versioning (F-016). Decided to use a Google Books API key, kept out of the repo (F-017). |
| 2026-12-17 | Answered more open questions. Import and trash move into the side panel (F-007). Fixed genre list, authors typed (F-008). Books read counts finished books (F-009). Reading log records dated additions and removals (F-010). Default language from the phone (F-012). Five themes (F-013). Font size in steps (F-014). FAQ starts with a tutorial (F-015). Version scheme set, current app is v0.1 (F-016). Covers saved for offline use (F-017). |
| 2026-12-17 | Answered open questions. Dropped F-011 (reading time). Paused email as F-019 and feedback/support as F-020. Set languages to English and Spanish (F-012). Google Books search fills title, author, page count and cover (F-017). |
| 2026-12-17 | Created this file. Logged F-007 to F-017 as planned, from the feature list of the same date. F-010 and F-011 were added because F-009 depends on them. |
| 2026-12-11 | Shipped F-004 (trash) and F-005 (Excel import). Dropped F-018 (Google Sheets sync). |
| 2026-12-11 | Shipped the first version: F-001, F-002, F-003 and F-006. |
