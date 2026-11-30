# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/BRAND.md`: the look, for UI work
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

- `npm test` runs every suite: the frontend unit tests (Vitest), the backend unit tests (pytest) and the end-to-end tests (Playwright in Chrome).
- It runs all three even when one fails, prints a pass or fail summary per suite, and exits non-zero if any test failed.
- Run `npm test` before calling any piece of work done, and fix every failure until it passes.
- The suites can also be run one at a time with `npm run test:front`, `npm run test:back` and `npm run test:e2e`.
