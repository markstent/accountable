# Intent: a pipeline board that stays fast at any length

## Problem

CI on `main` fails on "dragging on a long column stays smooth and can drop past the first 200 cards" in `e2e/perf.spec.ts`.
Moving a card over a long board takes about 500 ms on a fast Mac and 1,150 to 1,300 ms on GitHub's runner, against a limit of 1 second.

The cause is the number of cards drawn.
Each column draws its cards 200 at a time as the page scrolls down, and keeps every card above the screen drawn.
Scrolled 300 cards down a board of 5,000 deals, 2,351 cards are drawn.
On every pointer move during a drag, dnd-kit re-renders every drawn card and re-measures every one of them as a drop target, so the cost of a drag grows with the number of cards drawn, not with what is on screen.

## What changes

Each column draws only the cards on or near the screen, with the space of the others kept, so the page scrolls as if every card were there.
The number of cards drawn no longer grows with how far down the page the user has scrolled.

## What stays the same

Everything the user sees and does:
- every card is reachable by scrolling, and a column's count and totals count every deal;
- dragging by mouse and by keyboard, the gap that opens where the card will land, and the card landing exactly there;
- the held card stays drawn wherever it is, the focused card stays drawn and focused, and focus returns to a card after it is dropped;
- the look of the board at every width.

## Done when

- The long-column drag in `e2e/perf.spec.ts` passes on GitHub's runner with room to spare, and takes well under half its current time on a Mac.
- `npm run check` passes locally and CI passes on GitHub.
- `docs/spec.md` describes the new drawing rule in place of "200 at a time".
