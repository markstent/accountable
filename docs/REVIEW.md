# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.

- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.

- **Matches `docs/spec.md` and the change's `plan.md`:** the change does what those documents say, with nothing missing and nothing extra. The plan is in `docs/changes/<branch name>/plan.md`.
  Where the plan disagrees with the spec, including its Decisions, the spec wins: flag the code that followed the plan, and the plan.

- **Standards:** the change follows the coding standards in `docs/STANDARDS.md`.

- **Described by the spec:** flag any code that `docs/spec.md` doesn't describe, so the spec stays a full picture of the product.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in `AGENTS.md`.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.