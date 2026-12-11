Title: screens: PL-9 part 1 — "?" help on the demo screens and a help centre at /help (CR-353)

No migration. No shared contract changed. One new public route, `/help`, added in `modules/platform/routes.tsx` (PF-1's module seam; App.tsx is untouched).

**PL-9 part 1 (CR-353; research G10; P-944, P-990 D1), screens lane, size M, US$0, live AI off.** Each demo-script screen now has a labelled "?" beside its complex step. The "?" opens a short help panel: 2 to 5 plain sentences and one link. A help centre at `/help` lists every entry. It is built from one typed list in `web/src`, with no markdown package and no tour.

## Explainer
What changed: before, the only help was PF-18s's "?" in the platform frame, which raises a support ticket. Now each step on the demo path has its own "?". It is a ghost icon button named "Help: <step>". It opens the team's right side panel (`Panel`, P-48) with what the step does, one link and "All help topics". Escape, the X or Close shut it, and focus returns to the "?". The help centre at `/help` is public, like Trust and Pricing. It shows every entry with its anchor. `/help#<id>` focuses that entry's heading.
Why: row PL-9. The research (production-look G10) found no contextual help and no help centre on the 10 demo screens.
What could break: (1) Each screen gets one more button beside a heading. The heading now sits in a small flex row. The heading's text, id and level do not change, and the "?" is outside the heading, so the heading's accessible name stays the same. (2) No API, schema or data change. (3) PF-18s's header "?" (raise a ticket) is unchanged.

## What and why
* `web/src/modules/platform/help/help-entries.ts` (new): `HELP`, the one typed list (id, title, where, sentences, link). Also `helpEntry(id)`, which throws on an unknown id, and `IMMIGRATION_VALUE`, the pattern the check uses to keep immigration values out of help text (P-170).
* `help-tip.tsx` (new): `<HelpTip id="…" />`, built only from the team's `Button` and `Panel` (P-994). Its links are react-router `Link`s in the same tab, and they close the panel (P-993 (1)).
* `help-page.tsx` (new): the help centre, in `Frame area="outside"` like the public Trust page.
* One line per screen places its "?" (13 entries across the research's 10 screens, plus trust, release pin and form status, which the row names):
  * Pricing (h1)
  * Sign up (h1)
  * Home › Needs you
  * Pipeline (h1)
  * Prospect › Conflict check
  * Retainer › Check before sending (beside the regulator's Code items)
  * The client's signing page › What you are signing
  * Case › Overview
  * Case › Prepare application (form status)
  * Case › Submission to IRCC
  * Client questionnaire (h1)
  * Combination (release pin, h1)
  * My account › Trust (h1)
* `tests/check_pl9_help.ts` (new). Module card rows: `web/src/MODULE.rows/PL-9.md`, `web/src/runtime/MODULE.rows/PL-9.md`, `web/src/pages/MODULE.rows/PL-9.md`.
* Help text states only what the app does, checked against each screen's code and copy (P-170). It has no program, form code, fee, threshold or number: the check refuses any digit, `$`, IMM, CRS, NOC, TEER, LICO, CLB or LMIA. The retainer's entry says "the regulator's Code list" without its section or item count. Those stay on the screen, which cites them.

## Plan
1. Duplicate check (below). 2. The typed list, the "?" and the help centre (done). 3. One line per demo screen (done). 4. The check, with its mutation (done). 5. Fresh reviewer on the exact head, then the breaker for screens.

## Done when; stop after 3 tries on any one check
`tests/check_pl9_help.ts` exits 0 on an isolated copy (usage line in the file):
* H1: each demo-script screen has an entry and places its "?" in its own file.
* H2: no help text names an immigration value. Each entry has 2 to 5 sentences and one link to an address the app routes.
* H3: at 1440 px, as the person who uses each screen, the browser finds the labelled "?". It opens the help with every sentence and the link. Its links have no `target`. axe (WCAG 2.2 A/AA) is clean on the open panel. Escape closes it and focus returns to the "?".
* H4: `/help` lists every entry in the list's order and is axe clean. Each link answers 200. A panel's "All help topics" opens `/help#<id>` in the same tab with that entry's heading focused.

Mutation: removing the `retainer-check` entry from `HELP` fails H1 ("demo screen "6 Retainer (the Code's items)" has a help entry") and the screen's own `helpEntry` throws. The check also runs the same H1 test on a list with one entry removed and asserts that it fails.

## Checks and results
RESULTS_PLACEHOLDER

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PL-9, HELP-IN-APP, "help centre", HelpTip), the open PRs (help, PL-9, demo-script), main's code (`help-button.tsx` is PF-18s's raise-a-ticket panel, not help content; no `/help` route) and qa/BUGS.md; none.
Docs read: none (no new library API; the team's `Panel`, `Button` and react-router `Link`/`useLocation` as already used, e.g. `modules/platform/settings/help-button.tsx`, `trust/public-trust-page.tsx`)
Waits on: DEMO-SCRIPT is not on main yet, so the screen list is the research's 10 screens plus the row's named steps (the row's own fallback). When DEMO-SCRIPT lands, a screen it adds is one more `DEMO` line in the check and one `<HelpTip />`.

## On the demo
At :4400 after merge, open `/pricing`, `/front-office/pipeline`, any retainer or case. Press the "?" beside the heading, read the help, press Escape, then open "All help topics" to reach `/help`.

Cost: US$0 (no model call, no paid run). Context share: one cloud builder session.

## Questions
* Question for the tech lead: should PF-18s's header "?" (today "Ask for help", which raises a ticket) also offer a "Browse help topics" link to `/help`, as research G10 suggests ("The header '?' opens it")? It is outside this row's touch list, so it is not done here. Recommendation: a one-line follow-up in part 2.
