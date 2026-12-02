# Plan: a virtualised pipeline board

Read `intent.md` first.
The behaviour the user sees doesn't change; only how many cards are drawn does.

## Design

Each column becomes a window-scrolled virtual list, built with `@tanstack/react-virtual` (`useWindowVirtualizer`), a popular, well-supported library, as `docs/TECH_STACK.md` asks.
The page keeps scrolling as one, with the six columns side by side, exactly as now.

### Column (`frontend/src/pipeline/Column.tsx`)

- The column always gets its full list of deals, in board order, and draws only the virtualizer's items.
- Virtualizer options:
  - `count`: the number of deals; `getItemKey`: the deal id, so measured heights follow a card when it moves.
  - `estimateSize`: 120, the height of a one-line card with its padding; `gap`: 7, the gap between cards today.
  - `overscan`: 6 cards above and below the screen.
  - `scrollMargin`: the distance from the top of the document to the top of the column's card list.
    Columns have headers of different heights, so each column measures its own: in a layout effect, `list.getBoundingClientRect().top + window.scrollY`, stored only when it changes by more than half a pixel, and measured again on window resize.
  - `rangeExtractor`: the default range, plus the index of each pinned card (below), sorted and without duplicates.
- Pinned cards stay drawn wherever they are:
  - the held card, passed in by the board as `held` (a deal id or null);
  - the card that has keyboard focus, which the column tracks itself with focus and blur events on its list (cleared when focus leaves the list).
- Drawing: the `.cards` element stays the droppable (`useDroppable({ id: column.stage })`) and keeps its classes (`empty`, `over`).
  When it has cards it is `position: relative` with `height` set to the virtualizer's total size.
  Each drawn card sits in a wrapper `div` with `position: absolute`, `left: 7px`, `right: 7px`, `top` set to the item's start minus `scrollMargin`, `data-index` set, `ref={virtualizer.measureElement}`, keyed by deal id.
  Use `top`, not `transform`, on the wrapper: the card itself uses `transform` for dnd-kit's sorting animation.
- `SortableContext` keeps every deal id of the column as its items, so indexes stay the board's indexes.
  dnd-kit's sortable strategy already handles items that aren't mounted (it keeps rects at their real index).
- Remove: the sentinel and its `IntersectionObserver`, the scroll listener that let go of cards, the props `more`, `step`, `onNearEnd` and `onFarBelow`, `LAZY_ABOVE` and the `lazy` class, and the `ponytail:` comment, which this change resolves.

### Board (`frontend/src/pipeline/Board.tsx`)

- Remove `WINDOW`, the `limits` and `reach` state, the slicing in `shown`, and the `more`, `onNearEnd` and `onFarBelow` props.
  Each column gets its full deals, from the drag layout while a card is held, and `held={activeId}`.
- Keep the column-first `collisionDetection` that is already in the working tree: it checks the six columns, then only the cards of the column under the pointer.
- Keep `MeasuringStrategy.Always`, but change its comment: cards are now drawn and measured as the page scrolls, so their positions move while dragging.
- The refocus after a drop stays as it is: the dropped card is where the pointer or keyboard left it, so it is on screen and drawn.

### Card (`frontend/src/pipeline/Card.tsx`)

Keep the working-tree change: `CardView` is memoised and the style object is memoised, so cards that don't move skip rendering their link.

### Styles (`frontend/src/styles/components.css`)

- `.cards` with cards: no flex layout or gap any more (the virtualizer places the cards), `position: relative`, the side padding moves to the wrappers' `left` and `right`.
- `.cards.empty` stays exactly as it looks now.
- Remove `.more` and `.cards.lazy .card`.
- Check by eye at 1440 and 390 pixels wide that the board looks exactly as before: card widths, gaps, the column's bottom padding, the drop highlight on `.cards.over`, the empty column.

### Dependency

`npm i -w frontend @tanstack/react-virtual@3.14.31`.

## Tests

Every test that relied on all of a column's cards being in the page changes to what is true now; no test gets weaker about order, landing place, focus or speed.

### Unit (Vitest)

- `Board.test.tsx`: replace "draws a long column in windows of 200 cards" with a test that a column of 500 deals draws far fewer cards than that (more than 0, at most 40) and still shows 500 in its count.
  `layOutBoard` finds a card's row from its wrapper's `data-index`, not from its position among its siblings.
- `Column.test.tsx`: remove the sentinel and "scrolled far past" tests.
  Add tests that the held card stays drawn when it is far outside the drawn range, and that a focused card stays drawn when the range moves away from it, if jsdom allows moving the range (for example by stubbing `window.scrollY` and firing `scroll`); if it doesn't, say so and rely on the end-to-end test for focus.
- Coverage stays at or above 80%.

### End to end (Playwright)

Add a helper to `e2e/` for finding a card that isn't drawn yet: scroll the page down step by step until a card with that name is drawn, then scroll it to the middle of the screen.

`e2e/perf.spec.ts`:
- "a long pipeline column draws at most 200 cards but counts them all" becomes "a long pipeline column draws only the cards near the screen but counts them all": at most 40 cards drawn in New at the top, and still at most 40 after scrolling to the bottom of the page.
- "a long column lets go of the cards it drew once the page scrolls back up" becomes a test that the number of drawn cards stays at most 40 at several depths, and that the cards drawn are the ones at that depth (the first drawn card is not the column's first card once scrolled down).
- "scrolling back up keeps a focused card drawn and focused": focus a card drawn deep in the column, scroll to the top, and it is still drawn and focused.
- "stays smooth and can drop past the first 200 cards": find card 300 with the helper instead of waiting for 300 cards to be drawn; the timed part and the landing check stay the same.
- "a keyboard drag can move a card past the first 200": find card 195 with the helper; the rest stays the same.
- The 1-second limit and the retries stay as they are.

`e2e/pipeline.spec.ts`:
- Where a test compares a column's drawn cards with the API's full list, compare instead that the drawn cards are an unbroken run of the API's list, in the same order (a helper: find the first drawn card in the API list and check the slice of the same length).
- "dropping into the middle of 120 cards": the column no longer draws all 121 cards, so check that the order shown just before letting go is the order around the mover in the API after the drop, and drop the `lazy` class check.
- "a card dropped in its own column stays where it was dropped": dropping "at the bottom" must aim at the column's real last card, found with the helper, not the last drawn card.

Remove `e2e/zz-profile.spec.ts`, a temporary profiling file, only when told to; don't edit it.

## Proof

- `npm run check` passes.
- The long-column drag takes less than half its current time on a Mac (it took about 500 ms), measured by the perf test's "Slowest" output.
- CI passes on GitHub.
