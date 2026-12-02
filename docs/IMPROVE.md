# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught.
   They are in this branch's entries in `docs/STATUS.md` and in `git diff main...HEAD`; search the earlier entries to see whether a mistake has happened before.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead.
   When a check let a mistake through, widen that check so it catches the whole kind of mistake, not just the one instance.
3. Remove anything out of date, in `AGENTS.md`, `docs/REVIEW.md`, this file and the top of `docs/STATUS.md`.
4. Log what this round changed in `docs/STATUS.md`.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
