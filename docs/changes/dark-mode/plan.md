# Plan: dark mode

Read `intent.md` first, then the Look section of `docs/spec.md`, which already describes the finished product.
The work moves every color into tokens without changing a pixel, then makes the three contrast fixes, then adds the dark values and the toggle.
No new dependency is needed.

## Files that change

### Tokens and styles

- `frontend/src/styles/tokens.css`
  - `:root` keeps the light values and gains `color-scheme: light`.
  - A new `:root[data-theme='dark']` block holds the dark value of every token and `color-scheme: dark`.
  - New tokens: `--top`, `--well`, `--alert-fill`, `--overlay`, a head ink per stage (`--s-new-ink` and so on), and named tokens for each Midnight-alpha use that is now a literal (hover, pressed, separators, scrollbars, chart cursor and grid, the dropdown's shadow).
  - Each new token is also mapped in `@theme inline`, like the existing ones.
  - The top bar uses `--top` instead of `--ink`, and `body`, `.btn.sec` and `.brand` stop naming `#fff`.
- `frontend/src/styles/components.css`: its 33 color literals become tokens.
  Where a literal is Midnight at some alpha and means "a faint ink wash", the token is defined as `color-mix(in srgb, var(--ink) N%, transparent)`, so it turns into a Sea Mist wash in dark mode by itself and renders exactly as the old `rgba()` in light mode.
  Where it means something else (white text on a fill, a shadow, the dialog overlay), it gets a named token with its own dark value.

### Components that name colors today

- `frontend/src/pipeline/Column.tsx`: `HEAD_INK` and the `#E5ECEE` in the header tint become tokens (`--s-*-ink`, `--well`).
- `frontend/src/lib/stages.ts`: `WHITE` becomes a token (`--on-fill`, white in both modes), and the stage `ink` values stay token references.
- `frontend/src/components/StatusPill.tsx`: the three `rgba()` fills become tokens.
- `frontend/src/dashboard/ChartTip.tsx`: the axis fill and `GRID` become `var(--muted)` and `var(--tint)`-based tokens.
- `frontend/src/dashboard/RevenueChart.tsx`: line, gradient stops, dots and cursor use tokens; the dot's white fill becomes `var(--panel)`.
- `frontend/src/dashboard/WonLostChart.tsx`: bars, legend swatches and cursor use tokens.

### The toggle and the saved choice

- `frontend/index.html`: a short inline script in `<head>` that reads `accountable-theme` from local storage inside `try`, and sets `data-theme="dark"` on `<html>` when it says `dark`.
  It runs before the stylesheet and the app, so there is no flash of light.
- `frontend/src/lib/theme.ts` (new): `getTheme()`, `setTheme(theme)` (sets the attribute, writes local storage inside `try`, ignores a storage failure) and a `useTheme()` hook that returns the current theme and a toggle.
  The key `accountable-theme` and the values `light` and `dark` live here; the inline script repeats the key with a comment pointing here.
- `frontend/src/components/ThemeToggle.tsx` (new): an icon button with lucide `Moon` in light mode and `Sun` in dark mode, `aria-label` and `title` "Switch to dark mode" or "Switch to light mode".
- `frontend/src/components/TopBar.tsx`: the toggle at the right end of the bar, after the nav and the phone menu, at every width.
- `frontend/src/styles/components.css`: styles for the toggle, matching the menu button (40 pixels, Sea Mist icon, the same hover and Sea Green focus ring); the nav or menu gets `margin-left: auto` so the toggle sits at the right end.
- `frontend/src/main.tsx`: the Toaster's style already uses `--panel` and `--ink`; set its `theme` from `useTheme()` if Sonner's own defaults (icons, close button) show light colors in dark mode.

### Tests

- New: `frontend/src/lib/theme.test.ts`, `frontend/src/components/ThemeToggle.test.tsx`, `frontend/src/styles/tokens.test.ts`, `frontend/src/styles/no-color-literals.test.ts`, `e2e/theme.spec.ts`.
- Changed: `frontend/src/lib/stages.test.ts` (inks are tokens, and the new stage fills), `frontend/src/components/TopBar.test.tsx` (the toggle is there), `e2e/responsive.spec.ts` (the top bar still fits at 360 pixels with the toggle, in both modes).

### Docs and screenshots

- `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png`.
- `docs/STATUS.md`.
- `docs/spec.md` already describes the finished product; it changes only if building shows a value has to move, and then the intent's contrast numbers move with it.

## Order of work

### Phase 1: every color becomes a token, with no visible change

1. Before touching anything, capture baseline screenshots of light mode on the current branch: every route, a record page of each kind, an open dialog, the delete confirmation, a toast, the phone menu, and the dashboard tooltips, at 1440 and 390 pixels wide, with the seeded data and a frozen date.
   Use a throwaway Playwright script in the scratchpad, not a committed test.
2. Add the new tokens to `tokens.css` with today's exact light values.
3. Replace every literal in `components.css` and the six components with tokens.
4. Add `no-color-literals.test.ts`, which fails on any hex, `rgb()` or `rgba()` color in `frontend/src` outside `tokens.css` and test files.
5. Capture the same screenshots again and compare them pixel for pixel with the baseline.
   They must be identical; any difference is a mapping mistake to fix before moving on.

### Phase 2: the three contrast fixes

1. `--muted` becomes Midnight at 72%.
2. The Delete button and any other Raspberry fill with white text use `--alert-fill` (`#C8244D`).
3. `--s-prop` becomes `#147CA0` and `--s-neg` becomes `#0A6280`.
   Recompute the column header tint for those two stages and check their head inks still reach 4.5:1 on it; darken them if not, and record the values in the spec.
4. Add `tokens.test.ts` (see Proof) for light mode.
5. Compare the screenshots with the Phase 1 set: the only differences should be muted text, the Delete button, and the Proposal and Negotiation colors.

### Phase 3: dark values and the toggle

1. Add the `:root[data-theme='dark']` block with every dark value from the spec.
2. Add `theme.ts`, the inline script in `index.html`, `ThemeToggle` and its place in `TopBar`.
3. Extend `tokens.test.ts` to dark mode.
4. Walk every screen in dark mode in Chrome, at 1440 and 390 pixels: every section, each record page, the add and edit dialogs, pickers, the delete confirmation, a toast, the phone menu, a drag on the board, the chart tooltips, the funnel, the empty states, focus rings and the scrollbars.
   Fix anything that still looks like light mode, or that has a shadow, outline or contrast problem, through tokens only.
5. Check light mode again against the Phase 2 screenshots, now with the toggle in the top bar.

### Phase 4: tests, screenshots and docs

1. Write `theme.test.ts`, `ThemeToggle.test.tsx` and `e2e/theme.spec.ts`, and update `stages.test.ts`, `TopBar.test.tsx` and `responsive.spec.ts`.
2. Save the four screenshots to `docs/changes/dark-mode/` at 1440 by 900 pixels, with the seeded data.
3. Run `npm run check` until it passes.
4. Update `docs/STATUS.md`, and `docs/spec.md` if any value moved.

## Risks

- **Light mode drifting.**
  About 60 literals move into tokens, and a wrong mapping changes light mode quietly.
  The Phase 1 pixel comparison catches this before any intended change lands.
- **`var()` in SVG attributes.**
  Recharts passes colors as SVG presentation attributes (`stroke`, `fill`, `stopColor`).
  Chrome resolves `var()` there, but if any of them doesn't, set the color through `style` or a class instead.
  Don't read tokens with `getComputedStyle` in JavaScript, as charts would then need re-rendering on every switch.
- **Sea Mist washes from `color-mix`.**
  An ink-based wash that looks right on white may be too strong or too faint on black.
  Where one needs a different strength in dark mode, give it its own dark value rather than a one-off override.
- **Black panels on a dark page (1.29:1) with no shadow.**
  The intent chose this, but dialogs and dropdowns over a black panel could lose their edge.
  The dialog overlay (`--overlay`) carries that separation; check it in Phase 3 and raise it with the user if a surface can't be told apart.
- **The top bar at 360 pixels.**
  The mark, the name, the menu button and the toggle must fit with no sideways scroll; the responsive test checks it.
- **Sonner, Radix and native controls.**
  Toasts, dropdowns and the date input draw some of their own colors.
  `color-scheme` covers native controls; the Toaster's `theme` prop covers Sonner; Radix parts are already styled with tokens.
- **Local storage unavailable.**
  Both the inline script and `setTheme` catch the error, so the app shows light mode and the toggle still works for that visit.
- **A flash of light on load.**
  Only the inline script prevents it; applying the theme from React would come too late.
  The end-to-end test proves it (see Proof).
- **Existing tests read colors.**
  `stages.test.ts` checks `#fff` inks, and any test that compares a computed color has to follow the new values.

## Proof

### Unit tests (Vitest)

- `lib/theme.test.ts`
  - With nothing stored, the theme is light and `<html>` has no `data-theme`.
  - `setTheme('dark')` sets `data-theme="dark"` and stores `dark`; `setTheme('light')` removes the attribute and stores `light`.
  - A stored value other than `light` or `dark` is treated as light.
  - When local storage throws on read or write, the theme falls back to light and switching still changes the attribute.
- `components/ThemeToggle.test.tsx`
  - In light mode it shows the moon and is labelled "Switch to dark mode"; clicking it switches to dark, shows the sun and is labelled "Switch to light mode".
  - It works from the keyboard with Enter and Space.
- `components/TopBar.test.tsx`: the toggle is in the top bar, after the nav and the menu button.
- `styles/tokens.test.ts`: reads `tokens.css`, resolves each token in both modes (including alpha and `color-mix` over the surface they sit on), and checks every text pairing from the spec reaches 4.5:1, and every large figure, icon and focus-ring pairing 3:1.
  The pairings include ink and muted on page, panel and well; each `-ink` on page, panel and well; white on `--alert-fill`, `--info-ink`, Proposal and Negotiation; Midnight on Sea Green, New, Qualified, Won and Lost; and each stage head ink on its header tint.
- `styles/no-color-literals.test.ts`: no hex, `rgb()` or `rgba()` color in `frontend/src` outside `tokens.css` and test files.
- `lib/stages.test.ts`: every stage's fill and ink are token references, and Proposal and Negotiation use the on-fill ink.

### End-to-end tests (Playwright, Chrome)

- `e2e/theme.spec.ts`
  - A fresh browser opens in light mode: `<html>` has no `data-theme` and the page background is `#F0F4F5`.
  - Clicking the toggle switches to dark at once: `data-theme="dark"`, the page background is `#04232E`, panels are black, and the top bar is black.
  - After a reload the page is still dark, and after switching back and reloading it is light again.
  - No flash: with the app's script blocked, a stored dark choice still gives `<html>` `data-theme="dark"` and a dark page background, which proves the inline script applies it before the app runs.
  - In dark mode every section and a record page of each kind load dark, and an open dialog, the delete confirmation, a toast and the phone menu all use the dark panel color.
  - The dashboard's chart grid, axes and tooltip use the dark tokens.
  - The toggle works by keyboard, and focus stays on it after switching.
  - With local storage blocked, the app opens in light mode and the toggle still switches it.
  - No console errors in either mode (the shared fixture already fails on them).
- `e2e/responsive.spec.ts`: every route at 360 to 2560 pixels has no sideways scroll in dark mode too, and the toggle stays visible at every width.
- All existing end-to-end tests still pass in light mode, which is still the default.

### By eye and on record

- The Phase 1 pixel comparison shows light mode unchanged, and the Phase 2 comparison shows only the three intended contrast changes.
- The four screenshots in `docs/changes/dark-mode/`.
- `npm run check` passes.
