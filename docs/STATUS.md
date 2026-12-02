# Status

The MVP (Phases 1 to 8), the virtualised pipeline and dark mode are built, and every review finding up to 2026-12-02 is dealt with.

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
- 2026-11-30: Reviewed the build against `docs/REVIEW.md`, `docs/spec.md` and `docs/plan.md` (bugs, security and spec passes; style skipped).
  Security: nothing found.
  Issues found, to be fixed:
  1. Important: Phase 8 is not done. `backend/tests/test_perf.py`, `e2e/perf.spec.ts` and `e2e/responsive.spec.ts` are missing, so the speed target and the 360 to 2560 pixel layouts are unproved, and the line at the top of this file still says only Phases 1 to 5 are built.
  2. Important: a probability set by hand is overwritten when it equals the deal's old probability (Proposal at 50%, pick Negotiation, type 50, it saves as 75%), because `apply_stage_change` compares with the current value instead of checking whether the save sets one.
  3. Moving a deal into Won or Lost keeps a close date edited in the same save instead of setting today, so its revenue can land in a future month.
  4. "View all in Deals" on the Won and Lost columns opens every deal, because the Deals table has no stage filter.
  5. A deal created directly as Lost counts at no funnel stage, not even New.
  6. The contact status counts ignore the `organization_id` filter.
  7. Nit: on Contacts, a status filter with no matches shows the "no contacts yet" empty state instead of the "no results" one.
  8. Nit: the build output `frontend/tsconfig.tsbuildinfo` is committed and not ignored.
- 2026-11-30: Fixed every review finding above.
  1. Phase 8 proof added: `backend/tests/bigdata.py` builds 5,000 records of each kind, `backend/tests/test_perf.py` times 113 API requests (each under 0.5 s, slowest about 80 ms for the pipeline), `e2e/perf.spec.ts` times every screen, search and sort in Chrome (each under 1 s, slowest the pipeline at about 0.4 to 0.6 s), and `e2e/responsive.spec.ts` checks every route at 360, 390, 768, 1024, 1440 and 2560 pixels.
     The perf test found the pipeline took 3.4 s to open with 5,000 deals, because dnd-kit's cost grows with the square of the cards drawn; `Board.tsx` now draws a long column 200 cards at a time, adding more as the page scrolls near the end, and a held card always stays drawn.
  2. A probability sent in the same save as a stage change is always kept, even when it equals the old one.
  3. Entering Won or Lost always sets the close date to today.
  4. `GET /api/deals` takes `stage`, the Deals table has a stage filter kept in the address, and "View all in Deals" on Won and Lost opens that stage's deals.
  5. A Lost deal with no stage history counts at New in the funnel.
  6. The contact status counts respect `organization_id`.
  7. An empty result with a filter on shows the "no match" state with a Clear filters button, on Contacts and Deals.
  8. `*.tsbuildinfo` is ignored and `frontend/tsconfig.tsbuildinfo` is no longer tracked.
  Also from the screenshot check against mockup B: the won and lost chart now labels months "Dec Jan ..." at desktop widths, as the mockup does, and only drops to one letter below 320 pixels of chart width.
  `npm test` passed three times in a row (Vitest 54, pytest 272, Playwright 79).
- 2026-11-30: Second review of the fix-up against `docs/REVIEW.md` (bugs, security and spec passes; style skipped).
  Security: nothing found.
  Issues found, to be fixed:
  1. Important: the pipeline's 200-card window is defeated whenever any column is short, because `Board.tsx` grows the window while any column's end is near the screen, and a short or empty column's end always is; the board then draws every card and the 3.4 s load returns.
     `e2e/perf.spec.ts` misses it because `bigdata.py` spreads deals evenly over the six stages.
  2. Phase 8 proof gap: nothing measures that dragging on a long column stays smooth, and no test drops a card past the first 200 drawn.
  3. Spec drift: the Deals stage filter and the "no match" state with Clear filters are not in `docs/spec.md`.
  4. Entering Won or Lost always sets today's close date, so the edit form can't record a deal won on an earlier day in one save.
     Decided: a close date changed in the same save is kept when it is today or earlier; otherwise today.
  5. Nit: `e2e/responsive.spec.ts` asks for `?docsize=1`, which isn't a parameter; it meant `page_size=1`.
  6. Nit: `test_slowest_report` in `backend/tests/test_perf.py` relies on running after the timed tests.
  7. Nit: a keyboard drag can't reach cards past the drawn window.
- 2026-11-30: Fixed every finding of the second review above.
  1. The pipeline draws each column's cards in steps of 200 per column: a 1 pixel marker under a column that still has cards to draw asks for 200 more when it comes within 1500 pixels of the screen, so short columns no longer draw the long ones in full.
  2. `bigdata.py` now spreads deals unevenly (about 3,000 in New, few in Won and Lost); `e2e/perf.spec.ts` checks New draws at most 200 cards on load, and drags a card by mouse and by keyboard past the first 200 cards of New.
     The keyboard can reach cards past the window because the board keeps two cards drawn beyond the one it is over.
     A held card entering a column of 300 or more drawn cards now takes about 0.6 s (was 0.75 to 1.0 s), after memoising `Card`; most of what is left is dnd-kit re-rendering about 1,400 sortable cards, and a lower window or a virtualiser is the next lever if it feels slow.
  3. `docs/spec.md` now has the Deals stage filter, the "no match" state with its clear button, filters in the address, and the 200-card window.
  4. Entering Won or Lost keeps a close date changed in the same save when it is today or earlier; otherwise the close date becomes today (`docs/spec.md` updated).
  5. `responsive.spec.ts` asks for `page_size=1`.
  6. `test_perf.py` prints the slowest requests when its database fixture closes, not from a test that relied on running last.
  7. Covered by 1 and 2.
  Also fixed three flaky end-to-end tests: two keyboard drag tests sent an arrow key before dnd-kit had started listening (new `e2e/support/keyboard.ts` waits for it), and `persistence.spec.ts` left a page while a request was still loading.
  `npm test` passed (Vitest 54, pytest 273, Playwright 83).
- 2026-11-30: Third review of the uncommitted Phase 8 work against `docs/REVIEW.md` (bugs, security and spec passes; style skipped).
  `npm test` passed (Vitest, pytest and Playwright 83).
  Security: nothing found.
  Issues found, to be fixed:
  1. Suspected, not yet reproduced: while a card is held over a long column's container instead of a card, `Board.tsx` puts it at the end of the column, so "a held card always stays drawn" draws every card mid-drag, and a drop there lands at the bottom, where the spec says the top.
  2. Spec drift: `docs/plan.md` still says lazy drawing past about 100 cards and that entering Won or Lost always sets today's close date, and doesn't mention the Deals stage filter or the "no match" state with Clear filters.
  3. Phase 8 is not finished: the hands-on walk-through in Chrome (success criterion 9) is still to do.
  4. Nit: the perf tests compare wall-clock times with tight limits (0.5 s per API request, 1 s per browser step; the long-column drag took 744 ms), so they can flake on a slower or busy machine.
  5. Nit: `npm test` builds the 5,000-record database twice, once for pytest and once for the end-to-end perf tests.
  6. Nit: the board never shrinks a column's drawn cards back, so after scrolling a column to its end every later drag pays for every card in it.
  7. Withdrawn: the review said the second review's nits 6 and 7 weren't logged, but they are; it had read a cut-off diff.
  8. Nit: the `bigdata.py` docstring says `python -m tests.bigdata`, but `test_perf.py` imports it as a top-level `bigdata` module.
  The walk-through in Chrome for finding 3 (5,000-record copy not used; the sample data on a separate copy, at 1440, 1024 and 390 pixels) found, beyond the agreed top bar:
  9. The organization page wraps a website mid-word ("bluebirdhealthnetwork.co / m") although there is room.
  10. After a keyboard drag, focus falls to the page instead of staying on the moved card.
  11. Follow-up dates on the dashboard show the year ("17 Nov 2026") where mockup B shows the weekday ("Mon 23 Nov"), which at 390 pixels cuts the titles short.
  12. At 390 pixels the revenue chart labels months with single letters where mockup B shows "Dec Jan Feb ...".
  13. The follow-ups panel cuts its last visible row in half.
  14. The won and lost panel leaves a large empty band under its chart at 1440 pixels.
  15. At 390 pixels the Deals stage filter wraps raggedly onto two rows.
  16. At 390 pixels the pipeline runs to the screen edge instead of stopping at the page gutter.
  17. The organization page's contact list doesn't line up its job titles.
  18. Sample data: some won and lost deals have a close date that differs from the day their timeline says they were closed.
  19. In the activity form, "When" is in the sans font and "Follow-up date" in mono.
  20. A search or filter with no match says "No results" twice: in the empty state and in the table footer.
  21. The delete dialog's Delete button works before it has said what the delete affects.
  Also found while fixing finding 1: `e2e/pipeline.spec.ts` drag tests flake on a busy machine (9 of 40 runs failed with every core loaded), because the helper lifted a card while the previous drop was still animating and let go before the gap had been painted.
- 2026-12-01: Worked through every finding of the third review above.
  1. Not a bug: reproduced in Chrome with a 260-card column, holding a card over the column's header, top edge and padding always lands it over a card (`closestCorners` never picks the column), at the top, with 200 cards drawn.
     The fallback for a card held over a column itself now puts it at the top instead of the end, matching the spec, in case it is ever reached (today only an empty column, where top and end are the same).
  2. `docs/plan.md` now matches the spec: the 200-card window, the close date kept when set to today or earlier in the same save, the Deals stage filter, the "no match" state, status counts that respect the organization filter, and a deal created as Lost counting at New.
  3. The walk-through in Chrome is done, on a separate copy with the sample data at 1440, 1024 and 390 pixels: every section and action works with no console errors or warnings; its findings are 9 to 21 above.
  4. `test_perf.py` takes the best of up to three tries per request, and `e2e/perf.spec.ts` retries up to twice, so a one-off spike on a busy machine can't fail them, while a real slowdown fails every try.
  5. Left as is: building the 5,000-record database takes 0.4 s, so building it twice costs under a second of a two-minute run, less than a shared cache would cost to keep.
  6. A long column lets go of cards again: when a whole window of 200 drawn cards is more than 3,000 pixels below the screen, scrolling draws only what is within 1,500 pixels (in steps of 200, never during a drag); `e2e/perf.spec.ts` scrolls New out to 600 cards and back, and fails without this.
  8. The `bigdata.py` docstring and `e2e/perf.spec.ts` both run it as `python tests/bigdata.py <db>`.
  9. Website and email facts size to their text, so they wrap only when the row is narrower than the address.
  10. After a drop, by keyboard or mouse, focus goes to the moved card in its new place.
  11. Left as is: `docs/spec.md` asks for follow-up dates as "27 Nov 2026" (or "Today" and "Tomorrow"), not the mockup's weekday form.
  12. The revenue chart keeps three-letter months down to 290 pixels of chart width; the won and lost chart switches to letters below 320, as in mockup B at 390.
  13. The follow-ups list shows exactly seven whole rows before it scrolls.
  14. Partly fixed by 13: the band under the won and lost chart is now set by the ten rows of recent activity, which the spec asks for, so it stays somewhat taller than in mockup B.
  15. Below 600 pixels the status and stage filters are one row that scrolls sideways, instead of wrapping onto a ragged second row.
  16. Not reproduced: the pipeline already stops at the page gutter at 390; `e2e/pipeline.spec.ts` now checks it.
  17. Linked contact and deal lists on record pages line their columns up.
  18. The seed's won and lost deals enter Won or Lost on their close date; `test_seed.py` checks it, and fails on the old seed.
  19. "When" in the activity form uses the same mono font as the other date fields.
  20. An empty or no-match table hides its footer, so "No results" isn't said twice.
  21. The delete dialog's Delete button waits until it knows what the delete affects; if that check fails, it explains that and lets the delete go ahead.
  Drag test flakiness: `drag` in `e2e/pipeline.spec.ts` now waits, as a person would, for the last drop to finish animating, for the card to lift and for the gap to be painted before letting go; a drop aimed at the middle of a card checks the card lands where the gap showed, and the "into a column" target is near the column's top.
  With every CPU core busy, 9 of 40 drag runs failed before and 0 of 60 failed after, apart from one browser that took over 30 s to start.
  `npm test` passed three times in a row with no retries (Vitest 58, pytest 275, Playwright 87).
- 2026-12-01: Fourth review of the uncommitted MVP work against `e35f13a` (there is no `main` branch), using `docs/REVIEW.md`.
  No Important findings; security, spec and plan passes clean.
  1. Seeded on the 1st of a month, a won or lost deal closes today and its stage change is timestamped later today, so timelines can show an activity that hasn't happened yet.
  2. Scrolling a long pipeline column back up lets go of cards even when one of them has keyboard focus, so focus falls back to the page.
  3. Nit: after a drop, focus waits for the moved card to be drawn, and could wait indefinitely if it were dropped past the drawn cards, then grab focus later.
  4. Nit: a long column only lets go of cards on page scroll, not if it ever scrolls in a box of its own.
  5. Nit: the comment on `useMonthTick` explains 290 but not 320, and its arithmetic used the wrong axis width.
- 2026-12-01: Worked through every finding of the fourth review above.
  1. On the 1st, the seed's twelve closing months are the whole months before this one, so every stage change stays before today; `test_seed.py` now also seeds on 2026-12-01, which failed before.
  2. A focused card stays drawn when a column lets go of cards; a new test in `e2e/perf.spec.ts` focuses card 351, scrolls to the top, and failed before.
  3. Not reproduced (the keyboard drag past 200 already draws more as it nears the end), but a drop now always draws its column down to the dropped card, and the keyboard test checks focus lands on it.
  4. The scroll listener uses capture, so it hears scrolls from any box on the page.
  5. The comment now gives the real reasons: 290 is where twelve months fit beside the 48px axis, and 320 follows mockup B.
  `npm test` passed three times in a row with no retries or flaky tests (Vitest 58, pytest 281, Playwright 88).
- 2026-12-01: Reorganized the docs for future changes; no code changed.
  `docs/intent.md` and `docs/plan.md` moved to `docs/changes/mvp/`, and each later change gets its own `docs/changes/<branch name>/` with an `intent.md` and a `plan.md`.
  `docs/spec.md` now describes the whole product as built, with the problem statement, users and constraints from the MVP intent, the dashboard's real layout (revenue chart beside the funnel, then won and lost, follow-ups and recent activity), the API's filters, and the review fixes, and it no longer defers to the intent.
  `AGENTS.md` says to read `docs/spec.md` first and only the current branch's change folder, and to update the spec when a change is done.
  `docs/REVIEW.md` has a new pass that flags code `docs/spec.md` doesn't describe, and points the plan check at the change's folder.
- 2026-12-01: `AGENTS.md` now points to `docs/STANDARDS.md` for the coding standards, and `docs/REVIEW.md` has a pass that checks each change against them.
- 2026-12-01: Added `npm run check`, `npm run check:quick` and `npm run format` (branch `harness`).
  `npm run check` runs Prettier, ESLint (typescript-eslint recommended type-checked, React Hooks and jsx-a11y recommended, complexity at most 15), tsc, ruff format, ruff check (C901 at most 15), ty, gitleaks over the files and the git history (the git-ignored `.env` is allowed), and `npm test`.
  `check:quick` skips the end-to-end tests, and `scripts/check.mjs` runs every check even after one fails, then prints a summary.
  The unit suites now fail below 80% coverage; frontend coverage went from 20% to 98% with new behaviour tests built on `frontend/src/test-utils.tsx`, and backend coverage is 98%.
  TypeScript is pinned to 6.0, because typescript-eslint does not support 7 yet.
  Everything the checks found was fixed with no rule turned off and no disable comments: FastAPI dependencies moved to `Annotated`, creates use `RETURNING`, `seed()` was split into small functions (its output is unchanged), three dialogs and the picker were split under the complexity limit, refs are no longer written during render, and the e2e helpers are typed with the frontend's API types.
  The picker now selects an option on mouse down instead of click, so its options have no click handler without a keyboard one; the keyboard still works through the search box.
  `npm run check` passed (Vitest 233, pytest 281, Playwright 88).
- 2026-12-01: Added three hooks (branch `harness`).
  A lefthook pre-commit hook (`lefthook.yml`, installed by the new `prepare` script) formats the staged files with Prettier and ruff format and re-stages them, then runs ESLint, ruff check, tsc, ty and `gitleaks git --pre-commit --staged`; it skips the tests and took about 5 s.
  A Claude Code Stop hook (`scripts/hooks/stop-check.mjs`) runs `npm run check:quick` at the end of each turn and sends the output back on failure; when `stop_hook_active` is set it lets the stop through, so it blocks at most once.
  A Claude Code PreToolUse hook (`scripts/hooks/protect-env.mjs`) blocks Edit, MultiEdit, Write and NotebookEdit on any `.env`, and shell commands that name `.env` and write to something.
  Tested by staging badly formatted TypeScript and Python (fixed and re-staged), then a lint error, a type error, a ruff error and a fake GitHub token, each of which stopped `git commit` at the right job; by feeding the Stop hook both values of `stop_hook_active`; and by trying to write `.env` live, which was blocked.
- 2026-12-01: Added CI in `.github/workflows/ci.yml` (branch `harness`), with one job, `check`, on every push to any branch and no secrets.
  It installs gitleaks 8.30.1 from its release, checked against a pinned SHA-256, and scans the whole git history first so a leaked secret fails straight away; then it sets up Node 26 and uv (`astral-sh/setup-uv@v10.4.0`, latest uv), runs `npm ci` and `npm run check` with the runner's Google Chrome.
  On failure it uploads `playwright-report/` and `test-results/`; Playwright now also writes the HTML report when `CI` is set.
  Checked with actionlint, by running the gitleaks install and scan in an Ubuntu container, and by a CI-mode Playwright run that wrote the HTML report; the workflow has not run on GitHub yet.
- 2026-12-01: Fixed a flaky end-to-end test, "a card dropped in its own column stays where it was dropped, after a refresh too", which failed 2 of 30 runs with every CPU core busy.
  It read the order of the cards on screen while they were still sliding into place, so it could see the gap after B when the card was really going before it.
  `drag()` in `e2e/pipeline.spec.ts` now waits for the column's transitions to finish before reading; it then passed 60 of 60 runs under the same load, and `npm run check` passed twice.
- 2026-12-02: Added `docs/IMPROVE.md`, the steps for improving the harness at Deploy, after the review fixes and before the merge, and a line in `AGENTS.md` to follow it then.
- 2026-12-02: The pipeline's columns are virtualised (branch `virtual-board`, `docs/changes/virtual-board/`), which fixes CI on `main`.
  CI failed on the long-column drag in `e2e/perf.spec.ts`: 1,150 to 1,300 ms on GitHub's runner against a 1 s limit, about 550 ms on a Mac.
  Scrolled 300 cards down the 5,000-deal board, the columns had drawn 2,351 cards, and dnd-kit re-rendered every one and re-measured it as a drop target on every pointer move, reading the page's scroll position for each corner of each card.
  Each column is now a window-scrolled `@tanstack/react-virtual` list that draws only the cards near the screen, plus the held card and the focused card; the 200-card windows, the sentinel and letting go of cards are gone.
  Collisions now find the column under the pointer first, then the closest card in it, and cards that don't move skip rendering their link.
  Card heights are measured unrounded, so the board is pixel-identical to before at 390 px and within anti-aliasing at 1440 px.
  The drag now takes about 185 ms on a Mac, and 260 ms with the CPU slowed 3x (1,540 ms before).
  The tests that assumed a column draws every card now check that the drawn cards are an unbroken run of the API's order, and find cards by scrolling to them (`e2e/support/scroll.ts`).
- 2026-12-02: Wrote the intent for dark mode (branch `dark-mode`, `docs/changes/dark-mode/intent.md`), with three decisions settled with the user: literal black panels on `#04232E` as `docs/BRAND.md` says, the toggle at the right end of the top bar at every width, and the choice kept in localStorage and applied before first paint.
- 2026-12-02: Updated `docs/spec.md` to describe Accountable with dark mode (branch `dark-mode`): Decisions 10 and 11, the toggle in the top bar, a light and dark value for every color token (with new `--top`, `--well`, `--info-ink`, `--alert-ink` and `--shadow` tokens), contrast in both modes, how the choice is stored and applied before first paint, and the tests; "Following the device's own dark mode setting" replaces "A dark mode" under Not built.
- 2026-12-02: Gave the spec's open dark tokens exact values after checking contrast: `--well` `#18353F` (black cards 1.62:1 against it), `--info-ink` `#4FB3D9` and `--alert-ink` `#F26D8D` (at least 4.5:1 on black, the page and `--well`), and Sea Mist stage names on dark column headers, since the darker stage colors fall to 2.5:1 as text there.
- 2026-12-02: Added two contrast fixes to the dark-mode change, in the intent and the spec, for both modes: muted text at Midnight 72% instead of 65% (5.2:1 on white, was 4.25:1), and a new `--alert-fill` `#C8244D` for Raspberry fills with white text such as the Delete button (5.5:1, was 3.6:1); white text on Cerulean goes on `--info-ink`.
- 2026-12-02: Added a third contrast fix to the dark-mode intent and spec: the Proposal and Negotiation stage colors darken to `#147CA0` and `#0A6280`, so white text on their pills and funnel bars reaches 4.8:1 and 6.8:1 (was 3.0:1 and 4.0:1); the spec now lists every stage fill and its text color.
- 2026-12-02: Wrote `docs/changes/dark-mode/plan.md`: the files that change, four phases (every color into tokens with a pixel-identical light mode, the three contrast fixes, dark values and the toggle, then tests, screenshots and docs), the risks, and the unit and end-to-end tests that prove it.
- 2026-12-02: Built dark mode (branch `dark-mode`, `docs/changes/dark-mode/`), following its plan.
  Every color now lives in `frontend/src/styles/tokens.css`: about 60 literals in `components.css`, the board, the charts and the status pills became tokens, and light mode was pixel-identical to before on 27 screenshots (every route, a record page of each kind, both dialogs, a toast, the phone menu and both chart tooltips, at 1440 and 390 pixels).
  A `:root[data-theme='dark']` block holds the dark values; washes are `color-mix` of `--ink`, so they turn Sea Mist by themselves.
  A moon or sun toggle sits at the right end of the top bar at every width; the choice is kept in local storage under `accountable-theme` and applied by an inline script in `index.html` before first paint.
  The three planned contrast fixes are in: muted text at Midnight 72%, `--alert-fill` `#C8244D` under white text, and Proposal `#147CA0` and Negotiation `#0A6280`.
  Building it found more text below 4.5:1, fixed in both modes and recorded in `docs/spec.md`: all six stage names on the column headers (3.8 to 4.2:1, now darkened to at least 4.6:1), the headers' quieter text and "View all in Deals" link (new `--head-muted` and `--head-link`), and the current section in the top bar (its Sea Green highlight went from 18% to 14%, 4.4 to 4.8:1).
  In dark mode the column headers take a 15% stage tint instead of 28%, and dialogs, picker lists, toasts and a dragged card get a faint Sea Mist edge, since black on black has no shadow to separate them.
  Secondary buttons kept the primary button's Midnight text once it became a fixed token, which hid "Cancel" and "Edit" in dark mode; `.btn.sec` now sets its own ink.
  New tests: `tokens.test.ts` (resolves every token in both modes and checks 125 contrast pairings), `no-color-literals.test.ts`, `theme.test.ts` (including the inline script), `ThemeToggle.test.tsx`, a TopBar test, `e2e/theme.spec.ts`, and `e2e/responsive.spec.ts` now checks every route and width in dark mode too.
  Screenshots of the dashboard and the pipeline in both modes are in `docs/changes/dark-mode/`.
  `npm run check` passed (Vitest 430, pytest 281, Playwright 97).
- 2026-12-02: Fixed the dark-mode review findings (branch `dark-mode`, reviewed against `docs/REVIEW.md`).
  The toggle had moved the light-mode nav from beside the logo to the right end of the top bar, against Decision 11; the toggle now takes the `margin-left: auto` instead, and `e2e/responsive.spec.ts` checks the nav stays within 32 pixels of the brand at every width from 600 up.
  The checked checkbox's Midnight tick, the last color named outside `tokens.css`, is now the `--check` token, and `no-color-literals.test.ts` also catches URL-encoded hex (`%23...`) in data URLs.
  `TOKEN` in `Column.tsx` is now `STAGE_TOKEN`, and `theme.test.ts` no longer mocks a `getItem` that `theme.ts` never calls.
  The four screenshots in `docs/changes/dark-mode/` were retaken with the nav in place.
  `npm run check` passed (Vitest, pytest and Playwright 97).
- 2026-12-02: Improved the harness after the dark-mode change, following `docs/IMPROVE.md`.
  `no-color-literals.test.ts` missed the checkbox's URL-encoded tick until review; it now also catches `hsl()`, `oklch()` and the other color functions, and `white` or `black` as a value or Tailwind class.
  The plan told the build to move the nav, against Decision 11, as the MVP plan had drifted from the spec before; `docs/REVIEW.md` now says the spec wins where the plan disagrees, and to flag both.
  End-to-end tests have flaked five times by acting before the page settled (drag animations, keyboard listeners, a toast timer, a request still loading, card transitions); `AGENTS.md` now says to wait for those states and to run a new or changed test 20 times under load.
  The top of this file now names what is built.
  `docs/IMPROVE.md` now says where to look and to log the round here.
