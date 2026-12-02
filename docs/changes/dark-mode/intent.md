# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle and the contrast fixes below.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions

- Dark surfaces follow `docs/BRAND.md` literally: page background `#04232E`, and panels and cards pure black `#000000`.
  Panels stand out by being darker than the page, not by shadow, and the top bar is black too.
- The toggle is a sun and moon icon button at the right end of the top bar, at every width, outside the phone menu.
- The choice is remembered in the browser (localStorage), with no backend change.
  It is applied before the first paint, so a dark page never flashes light on load.
  Clearing the browser's data sets it back to light.
- Three contrast fixes are part of this change, in both modes, because they fail the 4.5:1 rule today.
  Muted text goes from Midnight at 65% (4.25:1 on white) to 72% (5.2:1).
  White text on Raspberry, such as the Delete button, moves onto darkened Raspberry `#C8244D` (5.5:1 instead of 3.6:1).
  The Proposal and Negotiation stage colors darken, so the white text on their pills and funnel bars passes: Proposal `#3DA0C6` to `#147CA0` (4.8:1 instead of 3.0:1) and Negotiation `#118AB2` to `#0A6280` (6.8:1 instead of 4.0:1).
  The four open stages still darken in order as a deal moves forward.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
