# Plan: building the Accountable MVP

This plan turns `docs/intent.md` and `docs/spec.md` into an order of work.
The spec is the source of truth for behaviour and look; this plan says what gets built, in what order, what could go wrong and how each part is proved.
Mockup B (`docs/mockups/b-command-*`) is the visual reference for every screen.

## 1. Files that change

Everything is new except `docs/STATUS.md`, which is updated at the end of each phase.
`README.md`, `docs/intent.md`, `docs/spec.md`, `docs/BRAND.md` and `docs/TECH_STACK.md` don't change.

### Repo root

| File | What it holds |
|------|---------------|
| `package.json` | npm workspace with `frontend/`, and the scripts `dev`, `test` (with `test:front`, `test:back`, `test:e2e`) and `seed` |
| `package-lock.json` | Locked npm dependencies |
| `pyproject.toml`, `uv.lock` | The backend's Python 3.12 project and locked dependencies (FastAPI, Uvicorn, SQLAlchemy, Alembic, Pydantic, pytest, httpx) |
| `.gitignore` | `node_modules/`, `backend/data/`, `.venv/`, Playwright reports and test results |
| `scripts/dev.mjs` | Starts the backend and the frontend together, prints the address to open, and stops both on Ctrl+C, the same on Mac, Linux and Windows |
| `playwright.config.ts` | Chrome (`channel: 'chrome'`), the `e2e/` folder, and the global setup that starts a test copy of the app |

### Backend (`backend/`)

| File | What it holds |
|------|---------------|
| `backend/app/__init__.py` | Package marker |
| `backend/app/config.py` | The database path, from `ACCOUNTABLE_DB` or `backend/data/accountable.db` by default |
| `backend/app/db.py` | The engine, with foreign keys on and WAL mode on every connection |
| `backend/app/tables.py` | The four SQLAlchemy Core tables, their checks and indexes, exactly as in the spec's data model |
| `backend/app/schemas.py` | Pydantic models for every request and response |
| `backend/app/rules.py` | `today()`, the usual probabilities, `is_late`, `apply_stage_change` (the one function used by `PATCH` and `move`), position between two cards and column renumbering |
| `backend/app/listing.py` | The shared search, sort and paging for the three lists |
| `backend/app/routers/organizations.py` | List, create, read, update, delete, delete-impact, timeline |
| `backend/app/routers/contacts.py` | The same, plus the status filter and its counts, and logging an activity |
| `backend/app/routers/deals.py` | The same, plus logging an activity and `POST /deals/{id}/move` |
| `backend/app/routers/activities.py` | Edit, mark done or not done, delete |
| `backend/app/routers/pipeline.py` | `GET /pipeline` |
| `backend/app/routers/dashboard.py` | `GET /dashboard`, every figure computed in SQL |
| `backend/app/routers/lookups.py` | Short searchable name lists for the pickers |
| `backend/app/main.py` | The FastAPI app: brings the database up to date on start, seeds it if new, mounts the routers under `/api` |
| `backend/app/seed.py` | The sample data, with dates relative to today and a fixed random seed; run as a command, it asks for `yes` unless given `--yes` |
| `backend/alembic.ini`, `backend/alembic/env.py`, `backend/alembic/versions/0001_initial.py` | Migrations, starting with one that creates the four tables |
| `backend/tests/...` | The pytest files listed under Proof |

### Frontend (`frontend/`)

| File | What it holds |
|------|---------------|
| `frontend/package.json` | React, Vite, TypeScript, React Router, TanStack Query and Table, Recharts, dnd-kit, Radix UI, Sonner, lucide-react, date-fns, Tailwind CSS, Fontsource, Vitest |
| `frontend/vite.config.ts` | React and Tailwind plugins, and the `/api` proxy to the backend port taken from `ACCOUNTABLE_API_PORT` (8000 by default) |
| `frontend/tsconfig.json`, `frontend/index.html` | TypeScript settings and the page shell |
| `frontend/src/main.tsx`, `frontend/src/App.tsx` | Fonts, providers (Query, toasts) and the eight routes |
| `frontend/src/styles/tokens.css` | The brand tokens from the spec's color table, the stage colors, type sizes, radius, shadow and focus ring |
| `frontend/src/lib/api.ts` | `fetch` wrapper that turns `{"detail": ...}` into errors |
| `frontend/src/lib/queries.ts` | TanStack Query hooks for every API call, and which queries each save refreshes |
| `frontend/src/lib/format.ts` | Money ("$48,500", "$48.5k"), dates ("27 Nov 2026", "Today", "Tomorrow"), counts ("1-50 of 1,240") |
| `frontend/src/lib/stages.ts` | Stage names, order, usual probabilities and colors |
| `frontend/src/lib/validation.ts` | Field checks for the three forms and the activity form |
| `frontend/src/lib/board.ts` | The board's move: new order, new stage, new probability and new totals, used for the instant update |
| `frontend/src/components/TopBar.tsx` | The Midnight top bar, with icons below 900 pixels and a menu button below 600 |
| `frontend/src/components/PageHeader.tsx` | Page title, main action and the page `<title>` |
| `frontend/src/components/DataTable.tsx` | TanStack Table with search box, sortable headings, paging, row actions, empty states and hidden columns on narrow screens, all kept in the address |
| `frontend/src/components/RecordDialog.tsx`, `OrganizationForm.tsx`, `ContactForm.tsx`, `DealForm.tsx` | The add and edit dialogs |
| `frontend/src/components/Picker.tsx`, `MoneyInput.tsx` | Searchable organization and contact pickers, and the "$ ... USD" input |
| `frontend/src/components/ConfirmDelete.tsx` | The delete dialog, worded from delete-impact |
| `frontend/src/components/Timeline.tsx`, `LogActivityForm.tsx` | Timeline grouped by day with "Show more", and the log form |
| `frontend/src/components/StagePill.tsx`, `LateLabel.tsx`, `EmptyState.tsx` | Small shared parts |
| `frontend/src/pages/Dashboard.tsx` and `frontend/src/dashboard/*.tsx` | Figure tiles with trend lines, revenue line chart, won and lost bar chart, stepped funnel, follow-ups with Undo, recent activity |
| `frontend/src/pages/Organizations.tsx`, `Contacts.tsx`, `Deals.tsx` | The three tables |
| `frontend/src/pages/OrganizationPage.tsx`, `ContactPage.tsx`, `DealPage.tsx` | The three record pages |
| `frontend/src/pages/Pipeline.tsx` and `frontend/src/pipeline/Board.tsx`, `Column.tsx`, `Card.tsx` | The board: a long column draws 200 cards at a time, more as the page scrolls down and fewer again when it scrolls back up, and skips painting off-screen cards past about 100 |
| `frontend/src/**/*.test.ts(x)` | The Vitest files listed under Proof |

### End to end (`e2e/`)

| File | What it holds |
|------|---------------|
| `e2e/support/app.ts` | Starts and stops one copy of the app (backend and frontend) on given ports with a given database file, so a test can restart it |
| `e2e/support/global-setup.ts` | Seeds a test database and starts the shared test copy |
| `e2e/support/fixtures.ts` | A `page` fixture that fails the test on any console error or failed request |
| `e2e/*.spec.ts` | The Playwright files listed under Proof |

## 2. Order of work

Each phase ends with `npm test` passing, `docs/STATUS.md` updated, and a commit point.
Each phase lists what done looks like: what someone can see and do in the app, or the API, once the phase is finished.
A phase is done only when every one of those is true and has been checked by hand, not only by the tests.
Nothing in a later phase starts until the earlier phase's proof passes.

### Phase 1: skeleton

- Root `package.json` with the workspace, `pyproject.toml` and `uv.lock`, the Vite app and the FastAPI app.
- `npm run dev` starts both and prints the address; `/api/health` answers.
- Brand tokens, bundled fonts, the top bar and the eight routes as empty pages with the right `<title>`.
- `npm test` runs one Vitest test, one pytest test and one Playwright test, against a test database.
- Proof: the smoke tests below pass, and the empty shell matches the mockup's top bar at 1440, 1024 and 390 pixels.
- Done looks like:
  - Running `npm run dev` on a fresh clone prints `http://localhost:5173`, and opening it shows the Midnight top bar with the Accountable mark and the five sections.
  - Clicking each section changes the address and the browser tab title ("Deals - Accountable"), and each page shows its title on the `--bg` background with nothing else yet.
  - Narrowing the window turns the labels into icons below 900 pixels and into a menu button below 600, with no sideways scroll.
  - `http://localhost:8000/api/health` returns `{"status": "ok"}`.
  - `npm test` prints three passing suites (Vitest, pytest, Playwright) and exits with code 0.
  - Pulling the network cable changes nothing: the fonts still load.

### Phase 2: data, rules and sample data

- `tables.py`, the first migration, `db.py` with foreign keys and WAL.
- `rules.py`: late deals, usual probabilities, stage changes, close date on Won and Lost, positions and renumbering.
- `seed.py` with the spec's sample data, relative dates, stage history for every deal that has moved, and the `yes` prompt.
- The backend migrates and seeds a new database on start; `npm run seed` resets it.
- Proof: the rules, migration and seed tests.
- Done looks like:
  - Starting the backend with no database creates `backend/data/accountable.db` and fills it with about 25 organizations, 80 contacts, 60 deals and 250 activities.
  - Starting it again leaves the data as it was, with nothing seeded twice.
  - `npm run seed` asks for `yes`; typing anything else stops with the data untouched, and typing `yes` brings back the sample data.
  - The sample data has every contact status and every deal stage, won and lost deals in each of the past 12 months, a few late deals, and follow-ups both overdue and due this week, all dated from today.
  - No screen shows data yet; that comes in Phase 5.

### Phase 3: the API

- The three lists with search, sort, paging and the contact status filter.
- Create, read, update, delete and delete-impact for each kind.
- Activities: log, edit, mark done, delete, and the timelines (deal, contact through its deals, organization through its contacts and deals).
- `GET /pipeline`, `POST /deals/{id}/move`, `GET /dashboard`, the lookups.
- Proof: the API tests, all against a fresh database per test.
- Done looks like:
  - Every endpoint in the spec's API table answers from FastAPI's own page at `http://localhost:8000/docs`, with the sample data.
  - `GET /api/deals?q=north&sort=value&dir=desc` returns the matching deals, largest first, with `items` and `total`.
  - `POST /api/deals/{id}/move` to Won returns the deal at Won with 100% and today's close date, and the deal's timeline gains "Moved from Negotiation to Won".
  - Deleting an organization returns 204, and its contacts and deals are still listed with no organization.
  - `GET /api/dashboard` returns every figure, both chart series of 12 months, the funnel, the follow-ups and the latest 10 activities in one response.
  - A bad request, such as a deal with no name, returns 422 with `{"detail": ...}`.

### Phase 4: frontend foundations

- `api.ts`, `queries.ts`, `format.ts`, `stages.ts`, `validation.ts`.
- `DataTable`, `RecordDialog` and the three forms, `Picker`, `MoneyInput`, `ConfirmDelete`, toasts.
- Proof: the formatting, stage and validation unit tests.
- Done looks like:
  - A temporary check page, removed at the end of the phase, shows a sample table with search, sorting and paging, an add dialog with both pickers and the money input, a delete dialog and a toast, all styled as in mockup B.
  - An empty name blocks saving and shows the error under the field.
  - Every part works with the keyboard alone, with the Cerulean focus ring visible.
  - The Vitest suite passes, and no screen is wired to real records yet.

### Phase 5: tables and record pages

- Organizations, Contacts (with the status filter) and Deals (with the stage filter) tables, with add, edit and delete; filters live in the address, and a search or filter with no match shows a "no match" state with a button that clears them.
- The three record pages with their linked lists and Add buttons.
- `Timeline` and `LogActivityForm` on contacts and deals, with edit, delete and done.
- Proof: the table, record page, timeline and persistence end-to-end tests.
- Done looks like:
  - Organizations, Contacts and Deals each show the sample data, 50 rows to a page with "1-50 of ...", and searching "north" narrows the list as you type.
  - Clicking a heading sorts it with an arrow, and refreshing or pressing Back keeps the search, sort and page.
  - Adding a deal with only a name works, shows "Deal saved" and the new row; editing and deleting work from each row.
  - Deleting Northwind Logistics says "Its 4 contacts and 3 deals will stay, with no organization" (or whatever its real counts are), and afterwards they're still listed.
  - The status filter shows All, Lead, Qualified and Customer with counts, the stage filter shows All and each stage, and late deals show their close date in Raspberry with "Late".
  - Opening a contact shows its organization, its deals and its timeline; logging a call with a follow-up date puts it at the top of the timeline, and the same call shows on the organization's page.
  - Every change is still there after a refresh, and after stopping and restarting `npm run dev`.

### Phase 6: pipeline

- The board, columns, cards, totals above the board and in each column.
- Drag with dnd-kit between and within columns, keyboard dragging, instant update through `board.ts`, roll back and toast on failure.
- "+" on each column, Won and Lost limited to the last 90 days with a link to that stage in Deals, and long columns drawn 200 cards at a time.
- Proof: the board unit tests and the pipeline end-to-end tests.
- Done looks like:
  - The Pipeline page shows six columns in stage order, each with its stage color, count, total value and expected revenue, and the open totals above the board, all matching mockup B.
  - Dragging a Proposal card to Negotiation moves it at once, every total changes at once, and the deal's page shows 75% and "Moved from Proposal to Negotiation".
  - Dropping a card between two others in its own column keeps it there after a refresh.
  - Dragging to Won sets today's close date, and the Deals table shows the new stage and 100%.
  - "View all in Deals" on the Won column opens Deals filtered to Won.
  - With the backend stopped, a drag springs back and a toast says the move wasn't saved.
  - The "+" on the Qualified column opens Add deal with Qualified already set, and the new card appears at the top of that column.
  - Late cards show a Raspberry "Late" label, and a card can be moved with the keyboard alone.

### Phase 7: dashboard

- Figure tiles with trend lines, the revenue line chart, the won and lost bar chart, the stepped funnel beside the revenue chart, follow-ups with mark done and Undo, recent activity.
- Tooltips, short money on axes, empty states, the Instrument Serif greeting.
- Proof: the dashboard end-to-end tests, with figures checked against the API and the database.
- Done looks like:
  - The dashboard opens with the date greeting, four figure tiles with trend lines, the revenue line chart beside the stepped funnel, the won and lost bar chart, follow-ups and recent activity, laid out as in mockup B.
  - Hovering any point or bar shows the exact figure, and axes read "$120k".
  - Every figure matches what the Deals table and the API say.
  - Marking a deal won on the board raises this month's revenue won and the win rate, and adds the stage change to recent activity, without a manual refresh.
  - Logging a follow-up for tomorrow adds it to the upcoming list as "Tomorrow"; overdue ones come first with a Raspberry "Overdue" label.
  - Ticking one done fades it out, and Undo in the toast brings it back within 5 seconds.
  - An empty database shows empty states, not broken charts.

### Phase 8: performance, responsive and finish

- Fill a database with 5,000 of each record and time every screen; fix whatever is over a second.
- Check every screen at 360, 390, 768, 1024, 1440 and 2560 pixels, with no sideways page scroll.
- Compare every screen with mockup B in Playwright screenshots and fix what looks off.
- Write in `docs/STATUS.md` how to run the app, test it and reset the data.
- Use the app end to end in Chrome as a salesperson would (success criterion 9), every section and action, with no console errors.
- Proof: the performance and responsive tests, the full `npm test`, and the hands-on walk-through.
- Done looks like:
  - With 5,000 records of each kind, every screen opens, searches and sorts in under a second, measured in the browser, and dragging on a long column stays smooth.
  - Every screen at 360, 390, 768, 1024, 1440 and 2560 pixels fits with no sideways page scroll, and side-by-side screenshots with mockup B show no visible differences beyond the agreed top bar.
  - `npm test` passes on a clean checkout with nothing else running, and passes three times in a row with no flaky test.
  - `docs/STATUS.md` says how to start the app, run the tests and reset the data, in words a non-technical user can follow.
  - Someone has used every section and action in Chrome as a salesperson would, with the console open and empty, and every success criterion in the intent can be ticked.

## 3. Risks

| Risk | What we do about it |
|------|---------------------|
| **Dragging with lazy columns.** dnd-kit needs the cards it drops between to exist, and a lazily drawn column only draws the cards on screen. | The move sends the ids of the cards above and below from the data, not the screen. A column draws 200 cards at a time, a held card always stays drawn, and a keyboard drag keeps two cards drawn past the one it is over. Tests drag by mouse and by keyboard past the first 200 cards. |
| **Card order drifting.** Halving positions over and over runs out of precision. | The backend renumbers a column, in order, when the gap gets too small. A test makes 60 drops in the same gap. |
| **Totals on the board and the server disagreeing.** The board updates before the server answers. | `board.ts` uses the same rules as the backend (stage probability, open or closed), and the board refetches after each save. A unit test checks the totals, and an end-to-end test checks them again after a refresh. |
| **What the funnel counts.** "Value that reached each stage" needs a stage history, and a deal can start at a later stage or never move. | A deal counts at every stage up to the furthest open stage it reached, taken from its stage history and its current stage. Won counts at every stage, Lost counts up to the stage it left from, and a deal created as Lost counts at New. The seed writes a believable history for every moved deal. A test builds deals with known histories and checks every bar. |
| **Dates and "today".** Close dates, late deals, overdue follow-ups and revenue by month all depend on the local date. | One `today()` in `rules.py`, which tests replace. Dates are stored as `YYYY-MM-DD` text. Tests cover month ends, the start of the year and a follow-up due today. |
| **Restarting the app in a test.** The intent asks for changes to survive a restart, and a shared test copy can't be stopped mid-run. | `e2e/support/app.ts` starts a separate copy on its own ports and database, so the restart and reset tests can stop and start it. |
| **Tests touching real data.** A test that writes to `backend/data/accountable.db` would wipe the user's work. | Every test sets `ACCOUNTABLE_DB` to its own file, and the test setup refuses to run against the default path. |
| **Commands on Windows.** Shell syntax like `VAR=x cmd` or `&` doesn't work there. | Scripts are Node files or plain `uv run` and `npm` calls, with environment variables set inside the Node scripts. |
| **Speed at 5,000 records.** Searching "anywhere in the text" can't use an index, and sorting by counts (contacts, open deals) needs grouped subqueries. | At 5,000 rows a full scan in SQLite takes a few milliseconds. The performance tests time every list, search and sort, through the API and in the browser, and fail over one second. |
| **Console errors from libraries.** Recharts warns when a chart has no size yet, and React warns about keys and state updates. | The console fixture fails any test with an error, so warnings are fixed as they appear, not at the end. |
| **Small screens.** Charts, the board and tables have to fit from 360 pixels without the page scrolling sideways. | Charts sit in panels that size them; the board and tables scroll inside their own panels. The responsive test checks every route at every width. |
| **Sample data ageing** (Decision 8). After some weeks the dashboard looks stale. | Expected. `npm run seed` brings it back, and `docs/STATUS.md` says so. |

## 4. Proof

`npm test` runs all three suites and fails if any test fails.
Each suite uses its own database, so running tests never changes the user's data.

### Backend unit tests (pytest, `backend/tests/`)

| File | What it proves |
|------|----------------|
| `test_health.py` | The app starts and `/api/health` answers |
| `test_migrations.py` | A new database gets every table, check and index; foreign keys and WAL are on |
| `test_rules.py` | Late deals (open and past close date, never without a date, never Won or Lost); usual probabilities; a stage change sets the new probability, unless the same save sets one by hand; a hand-set probability stays until the stage changes; entering Won or Lost sets the close date to today, unless the same save changes it to today or earlier; leaving Won or Lost keeps the close date and resets the probability; positions halfway between neighbours; renumbering keeps the order |
| `test_organizations.py`, `test_contacts.py`, `test_deals.py` | Create with only a name; names trimmed and required; website and email checked; search ignores case and matches inside the text; every column sorts both ways; paging and totals; the contact status filter and its counts, which respect the organization filter; the deal stage filter; contacts without an organization and deals without an organization or contact |
| `test_delete.py` | Deleting an organization keeps its contacts and deals with no organization; deleting a contact keeps its deals with no main contact and deletes its activities; deleting a deal deletes its activities; delete-impact gives the right counts |
| `test_activities.py` | Exactly one of contact and deal is set; log, edit, mark done and not done, delete; stage changes can't be edited or deleted alone |
| `test_timeline.py` | Newest first; a deal's activities and stage changes; a contact's own plus its deals'; an organization's from its contacts and deals; a deal that changes main contact moves its history; paging with "Show more" |
| `test_pipeline.py` | Every open deal by column in order; Won and Lost from the last 90 days only; column and board totals count every deal; a move between columns writes the stage change, the probability and the close date; a move within a column keeps the stage and writes no stage change; a failed move changes nothing; 60 drops in one gap stay in order |
| `test_dashboard.py` | Revenue won this month and last; open pipeline and expected revenue; win rate over 12 months; revenue and won and lost per month for 12 months including this one, with empty months as zero; the funnel from known histories; overdue and upcoming follow-ups at the 7-day edges, done ones left out; the latest 10 activities |
| `test_seed.py` | The seed gives the spec's counts, every status and stage, won and lost deals in each of the past 12 months, late deals, overdue and upcoming follow-ups; the command stops without `yes` and resets with `--yes` |
| `test_perf.py` | With 5,000 of each record, every list, search, sort, record page, timeline, the board and the dashboard answer in well under a second |

### Frontend unit tests (Vitest, `frontend/src/`)

| File | What it proves |
|------|----------------|
| `lib/format.test.ts` | "$48,500", "$48.5k", "$1.2M", "$0"; "27 Nov 2026", "Today", "Tomorrow"; "1-50 of 1,240" |
| `lib/stages.test.ts` | Stage order, usual probabilities and the color for each stage (Decision 1) |
| `lib/validation.test.ts` | Names required and trimmed; website and email formats; value 0 or more in whole dollars; probability 0 to 100; description required for notes, calls and emails |
| `lib/board.test.ts` | A move within and between columns gives the right order, stage, probability and every total; moving out of Won or Lost |
| `components/TopBar.test.tsx` | The current section is marked, and the menu button lists all five sections |

### End-to-end tests (Playwright with Chrome, `e2e/`)

Every test uses the console fixture, so any console error fails it.

| File | Success criterion | What it proves |
|------|-------------------|----------------|
| `smoke.spec.ts` | 1 | The app opens on the dashboard with sample data, and every route opens directly, survives a refresh and has the right title |
| `organizations.spec.ts` | 2, 3 | Add, search, sort, page, edit and delete an organization; the delete dialog names what stays; its page lists its contacts and deals and adds one with the organization filled in |
| `contacts.spec.ts` | 2, 3 | The same for contacts, at each status; the status filter and counts; a contact saved without an organization |
| `deals.spec.ts` | 2, 3, 4 | The same for deals; the stage filter, kept after a refresh, and "View all in Deals" from Won; a deal saved without an organization or contact; a late deal shows "Late" in the table; changing stage in the form sets the probability, and a hand-set probability is kept |
| `persistence.spec.ts` | 2 | Changes of each kind are still there after a refresh, and after the app is stopped and started again |
| `seed.spec.ts` | 2 | `npm run seed -- --yes` against a separate copy brings back the sample data and removes a change |
| `timeline.spec.ts` | 5 | Log a note, call and email with a follow-up on a contact and a deal; newest first; a deal's activity shows on its main contact's and organization's timelines; a stage change entry appears; edit, delete and mark done |
| `pipeline.spec.ts` | 4 | Drag a card to another column and the stage, probability, every total and the deals list change; drop it higher and lower in its own column and it stays after a refresh; drag with the keyboard; add a deal from a column's "+"; late cards show "Late"; a failed save puts the card back |
| `dashboard.spec.ts` | 5, 6, 8 | Every figure matches the API; marking a deal won adds to this month's revenue won; a new follow-up shows as upcoming, an old one as overdue; marking one done removes it and Undo brings it back; the line chart, bar chart and funnel are drawn with tooltips |
| `responsive.spec.ts` | 8 | Every route at 360, 390, 768, 1024, 1440 and 2560 pixels: no sideways page scroll, the top bar switches to icons and then a menu, the board and tables scroll inside their panels |
| `perf.spec.ts` | 7 | With 5,000 of each record in a separate copy, every screen loads, searches and sorts in under a second in the browser; a long column draws at most 200 cards, lets them go again when the page scrolls back up, and takes a drop past the first 200 by mouse and by keyboard |

### By hand

- Phase 8 ends with a person (or the agent, driving Chrome) using every section and action as a salesperson would, checking each screen by eye against mockup B, with the console open (success criterion 9).
- Passing tests is necessary but not enough to call the MVP done.
