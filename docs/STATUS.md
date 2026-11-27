# Status

The project has not started building yet.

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
