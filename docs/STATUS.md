# Status

Phases 1 to 5 are built; the other phases in `docs/plan.md` are not started.

## Done

- 2026-11-27: Refined `docs/intent.md` through an interview.
  Added the delete rule (linked records are kept and unlinked), optional links, timelines on organizations and on a deal's main contact, the default stage probabilities, the close date on Won or Lost, the dashboard's time windows, the target user, and a performance target of about 5,000 records of each kind.
- 2026-11-27: Wrote `docs/spec.md` with the MVP's requirements and design (data model, rules, screens, look, API, performance and testing), following the brand skill (`docs/BRAND.md`).
  Nine concerns are listed at the top for the user to answer.
- 2026-11-27: The user agreed all nine concerns in `docs/spec.md`, so they're now recorded as decisions.
- 2026-11-27: Made three mockups of the dashboard and pipeline in `docs/mockups/`, each as two HTML pages with a Playwright screenshot beside it: `a-calm` (airy and quiet), `b-command` (dense, dark sidebar) and `c-bold` (large hero figure, tapered funnel).
  Waiting for the user to choose one and record the choice in `docs/spec.md`.
- 2026-11-27: The user chose mockup B (`b-command`), with a top bar in place of the sidebar, full-width content and a responsive layout.
  Reworked the B mockups to match, with screenshots at 1440, 1024 and 390 pixels wide, and checked them from 360 to 2560 pixels with no sideways page scrolling.
  Recorded the choice in `docs/spec.md` ("Chosen look" and "Layout"), and in `docs/intent.md` dropped "a layout for phones" from what is not in the MVP.
- 2026-11-27: Wrote `docs/plan.md` from the intent and spec, in four sections: the files that change, the order of work in eight phases (each a commit point), risks, and proof (the pytest, Vitest and Playwright tests, mapped to the success criteria).
  No code written yet.
- 2026-11-27: Added "Done looks like" to every phase in `docs/plan.md`: what someone can see and do in the app or the API once that phase is finished.
- 2026-11-27: Built Phase 1 (skeleton): root `package.json` workspace, `pyproject.toml` and `uv.lock`, the FastAPI app with `/api/health`, the Vite app with brand tokens, bundled fonts, the responsive top bar and the eight routes as empty pages with the right `<title>`, and `npm run dev`.
  `npm test` runs one Vitest test, one pytest test and the Playwright smoke tests against a temporary database.
- 2026-11-27: Built Phase 2 (data, rules and sample data): the four tables, the first Alembic migration, and a database layer with foreign keys, WAL and a busy timeout.
  Added `rules.py` (late deals, usual probabilities, the stage change function, card positions and renumbering) and `seed.py` with the spec's sample data, all dated from today, and the `yes` prompt.
  The backend migrates a new database and seeds it once on start, and `npm run seed` resets it.
  New pytest files cover migrations, rules and the seed.
- 2026-11-27: Built Phase 3 (the API): routers for organizations, contacts, deals, activities, pipeline, dashboard and lookups under `/api`, with one shared list helper (search, sort with empty values last, paging).
  Deal edits and card moves share one stage-rules function, and the dashboard figures and funnel are computed in SQL.
  New pytest files cover each endpoint group, including 60 drops in the same gap and the dashboard funnel from known histories.
  The sample data now gives Northwind Logistics 3 deals, so searching "north" in Deals finds them and deleting it names 4 contacts and 3 deals.
- 2026-11-27: Built Phase 4 (frontend foundations): `api.ts` (typed API and `ApiError`), `queries.ts` (one hook per endpoint, every save refreshes the active queries), `format.ts`, `stages.ts` and `validation.ts`.
  Added `DataTable` (search, sort and page kept in the address), `RecordDialog`, `MoneyInput`, `Picker`, the Organization, Contact and Deal forms, `ConfirmDelete`, `StagePill`, `LateLabel`, `EmptyState` and brand-styled toasts, with shared styles in `styles/components.css`.
  New Vitest files cover formatting, stages, validation and the delete wording.
  A temporary page at `/check` was used to check the parts against the real API in Chrome, then removed.
  Editing a field now clears its error, without moving focus.
- 2026-11-27: `npm test` now runs `scripts/test.mjs`, which runs the Vitest, pytest and Playwright suites one after another, even when one fails, prints a pass or fail line per suite, and exits non-zero if any failed.
  Checked with a deliberately failing Vitest test (exit 1, the other suites still ran), and documented under "Testing" in `AGENTS.md`.
- 2026-11-27: Swapped the backend test dependency `httpx` for `httpx2`, as Starlette asks, so pytest runs with no warnings (153 passed).
- 2026-11-27: Built Phase 5 (tables and record pages): the Organizations, Contacts (with the status filter and counts) and Deals tables with add, edit and delete, and the three record pages with their linked lists, Add buttons and timelines.
  Added `Timeline` (grouped by day, "Show more", follow-ups with Done, edit and delete) and `LogActivityForm`, plus `StatusPill`, `Segmented`, `Facts`, `LinkedPanel`, `DealRow`, `RecordLink` and `RecordPage`.
  The contacts and deals lists in the API now take an optional `organization_id` filter, and deals also take `contact_id`, so a record page can list its linked records (pytest covers both).
  New Playwright files cover organizations, contacts, deals, the timeline, persistence across a restart and the seed reset, the last two on their own app copies (the preview server now starts with `--bypass-lock` so a copy can run beside the shared one).
  Record pages are titled with the record's name, so the smoke test reads the name from the API.
- 2026-11-27: Review fixes after Phase 5.
  Fixed a backend bug where a save could be read back as "not found" by the very next request: the transaction committed only after the response was sent (FastAPI's default dependency scope). Every route now commits first (`Depends(get_conn, scope="function")`), reproduced at 1 in 300 against a real server and 0 in 900 after, and `test_commit_before_response.py` guards it.
  Tables on narrow screens: the Edit and Delete buttons no longer cover the last column, only the name wraps, Deals hides Organization below 640 pixels and Contacts hides Email below 1024, and a hidden label no longer makes the page scroll sideways.
  `npm test` passed three times in a row (Vitest 36, pytest 156, Playwright 48).
- 2026-11-27: Compared the running app with mockup B in Chrome (Playwright screenshots and computed styles at 1440, 1024 and 390 pixels).
  The top bar already matched exactly.
  Fixed the differences found: the page used Tailwind's 1.5 line height instead of the mockup's normal one (the greeting was 30 pixels tall instead of 26), and the dashboard and pipeline headers lacked the "Add deal" button (new `AddDealButton`).
  Loading rows in tables now have the same height as loaded rows, so the table no longer jumps.
  The dashboard's figures and charts and the pipeline board are not built yet (Phases 6 and 7), so those parts of the mockup are still to come.
- 2026-11-28: Built Phase 6 (pipeline): the six-column board with the open totals above it, per-column totals and share bars, cards that link to the deal, and the "+" on each column.
  Dragging (dnd-kit, mouse and keyboard with Space) updates the board at once through `board.ts` and saves in the background, and a failed save puts the card back with a toast.
  Columns past 100 cards draw lazily with `content-visibility` while every card stays in the page.
  New Vitest file `board.test.ts` and Playwright file `pipeline.spec.ts` (including a 120 card column on its own app copy) cover it, and the board was compared with mockup B at 1440, 1024 and 390 pixels.
  Review: holding a card over another column now opens a gap where it will land (Escape puts it back, totals change only on drop), and the 120-card test checks that the card lands exactly where the gap was shown, reading the on-screen order.
  `npm test` passed three times in a row (Vitest 45, pytest 156, Playwright 59).
- 2026-11-30: Built Phase 7 (dashboard): four figure tiles with sparklines, the revenue area chart beside the stepped funnel, the won and lost bar chart, follow-ups with a fading tick and Undo toast, and recent activity, in `pages/Dashboard.tsx` and `frontend/src/dashboard/`.
  Empty databases show an empty-state message in every panel instead of a chart.
  The API now sends `expected_added_cents` per month for the Expected revenue trend line, `recentWhen` in `format.ts` writes the recent activity times, and `Timeline` exports its icons and text helper for reuse.
  New tests: `dashboard.spec.ts` (figures against the API and the Deals list, a deal moved to Won on the board, follow-ups, tick and Undo, chart tooltips, the 1440 layout, and an empty database on its own app copy), Vitest cases for `recentWhen` and the sparkline, and pytest assertions for the new month figure.
  Review against mockup B at 1440, 1024 and 390 pixels: chart axes now step in round amounts ($50k, or 2 deals) with room above the tallest point, the follow-ups list scrolls inside its panel after about ten rows, the won and lost chart fills its row, and narrow charts label months with one letter as the mockup does.
  `npm test` passed (Vitest 52, pytest 156, Playwright 66), and `dashboard.spec.ts` passed three runs in a row on its own.
- 2026-11-30: Checked that `npm test` runs every suite and fails if any test fails: a temporary failing pytest test made it exit 1 with the other suites still run, and the summary showed the failure.
  That run also caught a rare failure in the dashboard's tick-and-Undo test: the test only clicked Undo after waiting for the list to refresh, so on a busy machine the 5-second toast could expire first.
  The test now rests the pointer on the toast as soon as it appears (which pauses its timer, as for a person), and passed 10 runs in a row, then `npm test` passed (Vitest 52, pytest 156, Playwright 66).
- 2026-11-30: Compared the running app with mockup B (dashboard and pipeline at 1440, 1024 and 390 pixels) using Playwright screenshots side by side: no sideways scroll and no console errors on any of them.
  Fixed two differences on the dashboard: the won and lost chart had stretched to the height of the follow-ups list beside it, making the bars far taller than the mockup's (an earlier review change, now undone), and the charts kept a fixed height on phones where the mockup's shrink with the screen.
  Both charts now keep the mockup's shape as the window narrows (at most 270 and 230 pixels tall).
  Left as is: the board shows every card in a column where the mockup shortens to "+5 more deals", because the spec has every card on the board (drawn lazily past 100); and differences that come from the data (today's figures, 12 overdue follow-ups as the sample data ages).
  `npm test` passed (Vitest 52, pytest 156, Playwright 66).
