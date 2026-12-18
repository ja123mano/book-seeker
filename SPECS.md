# Book Seeker: specs

This file is the single record of what the app contains and what we want it to contain. Update it in the same change that adds, changes or drops a feature.

- Live app: https://ja123mano.github.io/book-seeker/
- Last updated: 2026-12-18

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
- An idea that is not wanted yet has no ID and is kept in [IDEAS.md](IDEAS.md). It moves here, with the next free ID, when it is wanted.
- Questions that must be answered before a feature can be built go under that feature as "Open questions". Remove each one when it is answered and write the answer into the spec.

## Product summary

Book Seeker tracks the books a person reads and how many pages of each they have read. It replaces a spreadsheet ("Libros leídos") used for the same purpose.

- **Platform:** an installable web app (PWA) for phones. Native Android and iOS apps are a later goal, only if the PWA works well. The code is kept wrappable by Capacitor for that.
- **Data:** stored on the device only. There is no account, no server and no sync.
- **Language:** English and Spanish (F-012).
- **Version:** v0.4.0 is live. v0.5.0 (F-021 to F-025) and v0.6.0 (F-026 to F-030) are built on `develop` and not released. See F-016 for the version scheme.
- **Stack:** React, Vite, TypeScript, `vite-plugin-pwa`. Hosted on GitHub Pages; every push to `main` runs the tests (F-023) and then deploys.
- **Branches:** work is committed and pushed to `develop`. `main` only changes when `develop` is merged into it, and that merge is the release.

## Shipped

### F-001 Book list
Status: Shipped

- Each book shows its title, author, a progress bar, the percentage read and the pages left.
- From v0.5.0: the percentage is written as the app's language writes it (63.77% in English, 63,77 % in Spanish).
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
- From v0.5.0: leaving the form with unsaved changes asks first. This covers Cancel, a tap outside the form, the Escape key and the back button (F-024). Saving never asks.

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

From v0.6.0 a bottom navigation bar and a menu page replace the panel; see F-030.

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
- From v0.6.0: a streak, a year calendar, a comparison with the previous period, pages per book and books finished over time (F-026), breakdowns by genre (F-028) and goal progress (F-029).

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

### F-021 Export and backup
Status: In progress. Built on `develop` for v0.5.0, not released yet.

The app has no way to get data out. Clearing the browser's site data, or losing the phone, loses everything.

Backup:
- The user saves a backup file from the side panel. It is one JSON file holding the books (including the trash), the reading log, the profile and the settings.
- The user restores from a backup file. The app shows what the file contains and asks before applying it.
- Restoring replaces the data on the device with the file's data.
- Covers come back with the books: a book stores its cover's web address, and the image loads again when online.

Excel export:
- The user exports the book list as an `.xlsx` file from the side panel.
- The file has the columns the import (F-005) reads: title, author, total pages and pages read. Exporting and importing the same file changes nothing.
- It holds the books in the list only. The trash, the reading log, the profile and the settings are in the backup file, not here.

How it works:
- The side panel has three new items: "Export Excel", "Save backup" and "Restore backup".
- Both files are saved as browser downloads, named `book-seeker-YYYY-MM-DD.xlsx` and `book-seeker-backup-YYYY-MM-DD.json`.
- The Excel file's header row is in the app's language. The import reads both languages.
- Before restoring, the app shows the backup's date, its number of books, how many are in the trash and its number of reading log entries, and asks to continue.
- A file that is not a Book Seeker backup is refused and nothing changes. Inside a backup, entries that are not valid books or log entries are left out, and a cover address is kept only if it starts with `https://`.
- The backup file carries a layout number (`format: 1`), so later versions of the app can still read old backups.
- Limit: two books in the list with the same title and author are one book to the import (F-005), so importing an export of such a list merges them. A backup has no such limit.
- Not tested yet: saving the files from the app installed on a phone. The tests cover a desktop browser set to a phone-sized screen.

### F-022 Remove the sample book
Status: In progress. Built on `develop` for v0.5.0, not released yet.

A new install starts with one sample book, the owner's "Personas Desconocidas". It must go before other people use the app.

- A new install starts with an empty list and the "no books yet" message.
- No existing device loses a book. The sample is only stored once the list is first changed, so a device still showing the unsaved sample has it saved as a normal book when this ships.

How it works:
- A device with no stored book list but with a stored reading log has opened an earlier version, so it was showing the unsaved sample: the sample is stored as a normal book. Every version since v0.2.0 stores the log on first open.
- A device with neither is a new install: it starts empty, and the empty list is stored at once.

### F-023 Automated tests
Status: In progress. Built on `develop` for v0.5.0, not released yet.

Nothing checks the existing screens when new ones are added. In v0.3.0 a new style shrank the book card's progress bar and the mistake reached the live app.

- Logic tests: the reading log, the chart periods and axis, the Excel import and merge, and the Google Books result mapping.
- Browser tests of the main flows, in a real browser so layout is checked too: the book list and its progress bar, adding a book, updating progress, trash and restore, settings, the metrics chart.
- The tests run on every push. A failing test stops the deploy, so a broken build cannot go live.
- Tools: Vitest for the logic tests and Playwright for the browser tests, both as development-only dependencies.

How it works:
- `npm test` runs the logic tests (`src/*.test.ts`). They also cover the stored-data migrations, book completion, the backup file, and an Excel export read back by the import.
- `npm run test:e2e` runs the browser tests (`e2e/`). They build the app and drive the production build in Chromium at a phone's screen size, each test with empty storage. They also cover book completion, the back button, a backup saved and restored, an Excel file exported and imported, a Google Books search, and sideways overflow at 320px.
- The browser tests never call Google Books: the test answers in its place, so no API key is needed.
- The progress bar test measures the bar against its card. With the v0.3.0 mistake put back on purpose, it fails.
- `.github/workflows/test.yml` runs lint, the logic tests and the browser tests on every push to a branch other than `main`. `deploy.yml` runs the same workflow first on a push to `main`, and builds only if it passes.
- After the interface audit, they also cover the form's unsaved-changes question, the percentage format in both languages, the scroll lock behind open sheets, and long unbroken words at 320px.
- A dummy data set (`e2e/fixtures/dummyData.ts`) holds seven books of every kind (in progress with a cover, finished, at the last page and not confirmed, not started, two in the trash), 17 reading sessions over 14 months, a profile and settings. Its dates are counted back from the moment it is built, so the charts always have data. `e2e/dummy-data.spec.ts` runs each v0.5.0 feature against it.
- `npm run dummy-data` writes the same data to `dummy-data/dummy-backup.json` and a sample sheet to `dummy-data/dummy-books.xlsx`, to load by hand with "Restore backup" and "Import Excel". The folder is not committed.
- `npm run dev:dummy` starts the development server at http://localhost:5180/ and puts the dummy data in a browser that has no books stored for that address. It has its own port, so it leaves the data of the usual development address (port 5173) alone. To start again from the dummy data, clear the site data for that address.
- For v0.6.0 the tests grew to 196 logic tests and 121 browser tests. The new ones cover the statistics behind Metrics (streaks, year calendar, comparison, pages per book and per genre, books finished), the reading day, the completion date, genres through the form, Excel, backup and Google Books, the goals, and the bottom navigation bar and menu page. The browser tests that depend on the date run with the browser's clock fixed, so they pass on any day. Most of them were written by two helper agents from the written rules, without seeing the expected results; several rules were then broken on purpose to confirm that the tests fail.
- Not covered: Safari and Firefox, a physical phone, the service worker (offline use, update reload, the cover cache), and the Spanish texts beyond a language switch.

### F-024 Phone back button
Status: In progress. Built on `develop` for v0.5.0, not released yet.

On Android, the back button or gesture leaves the app from any screen.

- From Profile, Metrics, Trash, Settings, Help or About, back returns to the book list.
- With the side panel or the book form open, back closes it.
- On the book list with nothing open, back leaves the app, as now.

How it works:
- The completion banner (F-025) closes with back too.
- Each open screen, panel or form has one browser history entry. Back removes the entry and closes it. Closing it on screen removes the entry as well, so entries never pile up.
- The page address does not change.
- The same applies to a browser's back button and to the iPhone's swipe-back gesture. Not tested on a physical phone.

### F-025 Book completion celebration
Status: In progress. Built on `develop` for v0.5.0, not released yet.

Finishing a book should feel rewarding. Today the only sign is the word "Terminado" and a green bar.

Confirming completion:
- When a book's pages read reach its total, the card shows a "Complete book?" button. Nothing else happens yet, so pages added by mistake can be corrected without a celebration.
- The book becomes finished only when the user taps that button. The app records the completion date: the day the book's last page was logged, which is the day of the tap unless the user confirms later or logged the pages for an earlier day (F-027).
- If the pages read later drop below the total, the book is unfinished again and its completion is removed. Reaching the total again shows the button again.
- Books already at their last page when this ships count as finished, with no button and no celebration.
- Books that arrive at their last page through an import or a restore show the button like any other; they do not celebrate on their own.

The celebration, played when the user confirms:
- A completion banner congratulates the user. It shows the book's title, its page count, how many days the book took (from the reading log) and the new total of books read.
- A short confetti burst plays over the screen.
- The book's progress bar and card change to a "finished" color. Each theme (F-013) has its own finished color, so it matches the theme in use.
- With the phone's "reduce motion" setting on, the banner and the color change still show but the confetti does not play.

Effect on other features:
- "Finished" now means confirmed by the user, not only pages read equal to total pages. The "Terminado" label (F-001), the finished count in the header (F-001) and "books read" in Metrics (F-009) follow this.
- A book at its last page but not yet confirmed does not count toward "books read".

How it works:
- A book at its last page and not yet confirmed shows "All pages read" in place of the pages left, and the "Complete book?" button below it.
- The banner closes with its "Continue" button, a tap outside it, the Escape key or the back button (F-024).
- "Days the book took" counts calendar days from the book's first reading log entry to its completion date, both included. A book started and finished on the same day took 1 day. From v0.6.0 the completion date is the day the last page was logged, not the day of the confirmation, so confirming a book a week late does not add a week.
- Finished colors: green in the Light, Dark and automatic themes; teal in Orange; dark gold in Blue and in Green. Each differs from its theme's progress color. The finished card is tinted with the same color.
- The progress bar now animates when pages change, and the card of a book just confirmed grows briefly. Neither moves with "reduce motion" on.
- The completion date is stored on the book and is part of a backup (F-021). It is not in the Excel file, so a finished book that is erased and then imported from Excel asks to be confirmed again.


### F-026 More metrics
Status: In progress. Built on `develop` for v0.6.0, not released yet.

Five additions to Metrics (F-009). Each one uses only data the app already stores, so none needs new input from the user. Days are the phone's local days.

Reading streak:
- A day counts when its total in the reading log (F-010) is above zero.
- Current streak: the number of days in a row that count, ending today. Before any pages are logged today, the streak ending yesterday is shown, so an unbroken streak does not read as zero in the morning.
- Longest streak, with its first and last day. Of two equally long streaks, the later one is shown.

Year calendar:
- One square per day for about the last 12 months: 53 columns, one per week from Monday to Sunday, ending with the current week.
- A day with no pages is empty. Other days take one of four shades of the theme's chart color, darker with more pages. The shade is the day's rank among the user's own days with pages, in quarters: the top quarter is the darkest. Ranking keeps one huge day, such as an Excel import, from turning every other day pale.
- The calendar is wider than a phone, so it scrolls sideways inside its card and opens at the newest week.
- Tapping, hovering or focusing a square shows its date and pages in a line below. A "view as table" option lists the days whose pages are not zero, newest first.

Comparison with the previous period:
- Under the chart's total, the difference from the period of the same length just before it, in pages and as a percentage.

  | Period | Compared with |
  | --- | --- |
  | Day | Yesterday, the whole day |
  | Week | The 7 days before the last 7 |
  | Month | The 30 days before the last 30 |
  | Year | The 12 months before the last 12 |
  | Max | Nothing |

- No percentage is shown when the previous period has no pages.

Pages per book:
- For the chart's period, a list of the books whose pages were logged in it, with the pages of each, largest first, as horizontal bars.
- The numbers add up to the period's total. A book whose pages in the period add up to zero is left out.
- A book in the trash keeps its title. Log entries of erased books are grouped in one last row, "Erased books".

Books finished over time:
- A chart of books finished: one bar per month for the last 12 months, or one per year for all time, with a picker for the two.
- A book counts on its completion date (F-025). Books in the trash do not count, as in "total books read".

Limits on accuracy:
- Pages count on the day they are entered, not the day they were read (F-010), unless the user picks the reading day (F-027). Pages from the book form and from Excel import always count on the day they are entered.
- A book finished before v0.5.0, or one that arrives finished through Excel import, carries the date it was last updated, not the day it was finished.

Built on these assumptions, not confirmed yet:
- All five are on the Metrics screen, in this order: streak, chart with its comparison, pages per book, year calendar, books finished. The goals (F-029) come before the streak; the genre breakdowns (F-028) follow pages per book and books finished.
- The streak is not shown on the main page.

### F-027 Date of a progress update
Status: In progress. Built on `develop` for v0.6.0, not released yet.

Pages count on the day they are entered (F-010). Someone who reads at night and logs the next morning gets the pages on the wrong day. This lets the user say which day the pages belong to.

- A book card has a "Reading day" field: "Today", "Yesterday" or "Other date…", which opens a date picker. An update counts for the day picked.
- A future date cannot be picked.
- The reading log entry takes the picked date. The time of day is not known, so the entry is placed at noon.
- A card at its last page has no "Reading day" field: no pages can be added there.
- The log already stores dates, so the backup file (F-021) does not change.

Built on these assumptions, not confirmed yet:
- The picked day applies to one update. After it, the card goes back to "Today".
- A book is finished on the day its last page was logged (F-025). So when the last pages are logged for "Yesterday" and the user confirms "Complete book?", the completion date is yesterday.
- This is on the card only. Pages typed in the book form (F-003) and pages from Excel import (F-005) still count on the day they are entered.
- Changing the date of an update already logged is not included.

### F-028 Genre per book
Status: In progress. Built on `develop` for v0.6.0, not released yet.

The app knows the user's favorite genres (F-008) but not the genre of each book, so Metrics cannot show what kind of books the user reads.

- The book form (F-003) has an optional genre: one, picked from the genre list of F-008.
- Metrics (F-009) has two breakdowns: pages per genre for the chart's period, and books finished per genre. Books without a genre are grouped as "No genre"; pages of erased books as "Erased books". Both come last.
- The genre is part of the backup file (F-021). A backup saved before this feature restores with no genres.

Built on these assumptions, not confirmed yet:
- One genre per book, so that the pages per genre add up to the period's total.
- The genre is not shown on the book card.
- Excel export (F-021) has a "Genre" column, with the genre's name in the interface language. Excel import (F-005) reads that column when it is present and its text matches a genre name in English or Spanish; other text is ignored, and a row without a genre leaves a stored book's genre as it is.
- A book picked from the Google Books search (F-017) gets a suggested genre only when Google's category clearly matches one in the list, and only when no genre is picked yet. Google's categories are often broad ("Fiction"), so many books get no suggestion and the user picks by hand. "Social Science" and "Political Science" suggest nothing: they are not what the "Science" genre means.

### F-029 Reading goal
Status: In progress. Built on `develop` for v0.6.0, not released yet.

- The user can set two goals, each optional: pages per day and books per year. An empty field means no goal.
- The main page shows progress for each goal that is set, under the summary line: today's pages against the daily goal, and the books finished this calendar year against the yearly goal. With no goal set, nothing is added to the main page.
- Metrics (F-009) shows the same progress, and the number of the last 30 days, today included, on which the daily goal was met.
- Today's pages are the day's total in the reading log (F-010). A book counts for the year on its completion date (F-025), with the same limit on old and imported books as F-026.
- The goals are part of the backup file (F-021).

Built on these assumptions, not confirmed yet:
- The goals are set on the Profile screen (F-008).
- A goal that is met shows in the theme's finished color (F-025). There is no banner and no confetti.
- Days are measured against the goal as it is now. Changing the goal changes how past days read.
- There are no reminders. Notifications are paused (F-019).

### F-030 Bottom navigation bar
Status: In progress. Built on `develop` for v0.6.0, not released yet.

The side panel (F-007) is replaced by a bar at the bottom of the screen, within reach of the thumb, and by a menu page.

The bar:
- It is on every screen, fixed at the bottom. It has four buttons, in this order:

  | Button | Icon | Opens |
  | --- | --- | --- |
  | Menu | Burger (three lines) | The menu page, below |
  | Home | House | The book list (F-001) |
  | Profile | Person | Profile (F-008) |
  | Settings | Gear | Settings (F-012 to F-014) |

- The hamburger button in the header and the side panel are removed.

The menu page:
- The Menu button opens a full page, not a panel over the book list.
- It lists the options of the side panel that are not on the bar, unchanged in what they do: Metrics (F-009), Import Excel (F-005), Export Excel, Save backup and Restore backup (F-021), Trash with its count (F-004), Help (F-015) and About (F-016).
- Each option has an icon that describes it, next to its text.

Details (confirmed on 2026-12-18):
- The buttons on the bar show an icon only, with no text under it. Each button still has a name for screen readers ("Menu", "Home", "Profile", "Settings"), translated with the interface (F-012); the name is not shown on screen.
- The button of the screen being shown is highlighted. On a screen opened from the menu page (Metrics, Trash, Help, About), the Menu button is the one highlighted.
- The "Add book" button stays on the book list and floats just above the bar.
- The user's name (F-008), now under the app name in the side panel, moves to the top of the menu page.
- Screens keep their back button at the top.
- Phone back button (F-024): the menu page is a screen like the others. Moving from one screen to another through the bar replaces the screen, so back always returns to the book list, and from the book list it leaves the app.
- The book form (F-003) and the completion banner (F-025) cover the bar while they are open.
- The bar leaves room for the iPhone's home indicator, and on a laptop it stays at the bottom, as wide as the page's content.
- The icons are drawn in the app (inline SVG) in one style, so they work offline and follow the theme's colors (F-013).
- "Export Excel" and "Save backup" show their message on the menu page. After an Excel import or a restore, the app shows the book list with the message.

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

None right now. The two earlier gaps are now planned: no export or backup (F-021) and the sample book (F-022).

## Change log

Newest first.

| Date | Change |
| --- | --- |
| 2026-12-18 | Built v0.6.0 on `develop`, not released yet: F-026 (more metrics), F-027 (date of a progress update), F-028 (genre per book), F-029 (reading goal) and F-030 (bottom navigation bar). F-026 to F-029 are built on their written assumptions, which are not confirmed yet. A book's completion date is now the day its last page was logged (F-025). |
| 2026-12-18 | Logged F-030 as planned: a bottom navigation bar (Menu, Home, Profile, Settings) and a menu page with an icon per option, replacing the side panel (F-007). Its details are confirmed; the bar's buttons show icons with no text. |
| 2026-12-18 | Logged four planned features: F-026 (more metrics), F-027 (date of a progress update), F-028 (genre per book) and F-029 (reading goal). Started `IDEAS.md` for ideas that are not specs yet. |
| 2026-12-18 | Added `npm run dev:dummy`: a development server that starts with the dummy data (F-023). |
| 2026-12-18 | Added a dummy data set and 13 browser tests that run each v0.5.0 feature against it (F-023). They found one fault, fixed on `develop`: after restoring a backup saved in another language, the "backup restored" notice appeared in the previous language (F-021). |
| 2026-12-18 | Fixed on `develop`, before release: the metrics chart's axis numbers were broken into one digit per line by the audit's long-word wrapping rule (F-009). The rule now applies only to text the user types. A browser test checks the axis labels. |
| 2026-12-18 | Audited the interface against the Vercel Web Interface Guidelines and fixed, on `develop` for v0.5.0: the book form asks before closing with unsaved changes and is a dialog that closes with Escape (F-003); the percentage follows the language (F-001); buttons no longer zoom the page on quick taps and show a pressed state; the page behind an open form, panel or banner does not scroll; long unbroken words wrap. Not changed, by choice: sentence case stays, and the open screen stays out of the page address (F-024). |
| 2026-12-17 | Built v0.5.0 on `develop`, not released yet: F-021 (export and backup), F-022 (no sample book), F-023 (automated tests), F-024 (back button) and F-025 (completion celebration). |
| 2026-12-17 | Confirmed the last two F-025 assumptions. Work now goes to the `develop` branch; merging it into `main` releases. |
| 2026-12-17 | Detailed F-025: a "Complete book?" button confirms completion before the celebration; confetti; a finished color per theme. |
| 2026-12-17 | Confirmed the assumptions for F-021 and F-023. Added Excel export to F-021. Logged F-025 (book completion celebration) as planned. |
| 2026-12-17 | Logged F-021 (export and backup), F-022 (remove the sample book), F-023 (automated tests) and F-024 (phone back button) as planned. The first two were known gaps. |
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
