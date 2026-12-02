# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: the whole product as it stands today. Read it first.
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, holding its `intent.md` (what the change is for) and `plan.md` (how it gets built).
  Read only the current branch's folder; the others are past changes, already folded into `docs/spec.md`.
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards, for any code you write
- `docs/BRAND.md`: the look, for UI work
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work.
When a change is done, update `docs/spec.md` so it describes the product with the change in it.
At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md` to improve the harness.

## Testing

- `npm test` runs every suite: the frontend unit tests (Vitest), the backend unit tests (pytest) and the end-to-end tests (Playwright in Chrome).
- It runs all three even when one fails, prints a pass or fail summary per suite, and exits non-zero if any test failed.
- Run `npm test` before calling any piece of work done, and fix every failure until it passes.
- The suites can also be run one at a time with `npm run test:front`, `npm run test:back` and `npm run test:e2e`.
- The unit test suites fail if coverage drops below 80%.
- An end-to-end test acts and reads only when a person could: after animations finish, listeners are ready and requests are done.
  Wait for those states, never a fixed time.
- Before calling a new or changed end-to-end test done, run it with `--repeat-each=20` while every CPU core is busy, and fix any failure.

## Checks

- `npm run check` runs every quality gate: Prettier, ESLint, tsc, ruff format, ruff check, ty, gitleaks and `npm test`.
- It runs them all even when one fails, prints a pass or fail summary per check, and exits non-zero if any failed.
- Run `npm run check` before calling any piece of work done, and fix every failure until it passes.
- Fix what a check finds instead of silencing it: no disable comments and no weakened rules without asking first.
- `npm run check:quick` runs the same checks without the end-to-end tests, for fast feedback while working.
- `npm run format` fixes the formatting with Prettier and ruff format.
- gitleaks is not an npm package; install it with `brew install gitleaks` or from its GitHub releases.

## Hooks

- `lefthook.yml` holds a pre-commit hook, installed by `npm install`: it formats the staged files, then runs ESLint, ruff check, tsc, ty and gitleaks on what is staged, without the tests.
- `.claude/settings.json` runs `npm run check:quick` when Claude Code finishes a turn and sends any failure back to fix; it blocks the stop once, then lets it through.
- It also blocks any edit to `.env`, by file tools or by shell commands that write to it. Ask the user to change `.env` instead.
- `.github/workflows/ci.yml` runs on every push to any branch: gitleaks across the whole git history first, then `npm run check` with the runner's Google Chrome, and it uploads the Playwright report when the run fails.
