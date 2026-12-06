# Brief: /next screens FO-12s-f2 — Message many tells the person when the list changed since the preview (R1.36 clause 2, screen half)

/next screens FO-12s-f2
Item: R1.36
Model: Opus 5.5, effort: medium (P-930)
Status: ready once the Lead approves `concept.md` after `challenge.md` (P-223 (4)) and adds the row; it starts only after FO-12s-f1 (runtime, the server half) has merged. Until then no app code.

## What
Build BR-3..BR-6 of `screens/R1.36-c2-preview-people/concept.md` (as amended by its challenge and the Lead's response): the list-changed line after 409 PREVIEW_AGAIN with unchanged words, focus to Preview; the "joined / left" line, "New" tag and "Left the list" group (only if the founder says yes to Q2); the new promise line in place of "The list is read again when you press Send…"; the "already started, nothing was sent twice" notice on the results page for a `repeated: true` answer. No server change here (FO-12s-f1 owns BR-1, BR-2, BR-7).

## Touch list
* `prototype/studio/web/src/modules/front-office/automation/message-many-dialog.tsx`
* `prototype/studio/web/src/modules/front-office/automation/message-many-results-page.tsx`
* `prototype/studio/web/src/modules/front-office/automation/contract.ts` (`Sent` gains `repeated`)
* `prototype/studio/tests/check_fo12s_automation_browser.ts` (new lines)
* `prototype/studio/tests/journeys/j_36.ts` (C2's new lines)
* `prototype/studio/web/src/MODULE.rows/FO-12s-f2.md` (row items, P-712)
Nothing else; another open PR on these files → ask the Lead for the baton.

## Done when (each with its test; stop after 3 tries on any one step and ask the tech lead)
* `tests/check_fo12s_automation_browser.ts` passes a pass and a fail line for each of BR-3..BR-6 and BR-7's "Close and check lists the send", keyboard only, axe-core at 375/1024/1440 on the board's states B-D; exit 0 twice on fresh isolated copies.
* `tests/journeys/j_36.ts` C2 passes with its new lines (a lead joins after the preview → Send refused in the list-changed words; preview again; Send → only the consented got it); exit 0 twice on fresh isolated copies.
* qa's `tests/qa/probe_r1_36_preview_people.ts` (from #5420) passes on the branch.
* `run-suites.sh --changed origin/main..HEAD` exit 0; `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` not above base; reviewer and breaker (screens, sends messages) approve the exact head.
Stop after 3 tries on the same test, then "Question for the tech lead" with the failing line.

Duplicate check: fresh fetch, origin/main b8eb29a4120bc0b51158e4cbf965be10000cc3ac read at 06 Dec 21:56 IST; searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-12s, FO-12s-f1, J-36: none holds the screen half), the 26 open PRs by title and by files (`automation/`, `bulk/`, `going-cold`, `j_36`, `sales/leads-page`): only #5420 (qa records and `tests/qa/`, no app file), main's `front-office/automation/` (the "read again" line still there), `qa/BUGS.md` on main (QA-895 only in #5420); none.

## Do it yourself
git (branch from origin/main, push after every step), `product/tools/gh.sh` for the GitHub API (draft PR, comments), Playwright for the walks, the screen-build skill, the screen-reviewer and screen-breaker agents. Live AI off, US$0. Never label, mark ready or merge; a refused step is quoted, never worked around.
