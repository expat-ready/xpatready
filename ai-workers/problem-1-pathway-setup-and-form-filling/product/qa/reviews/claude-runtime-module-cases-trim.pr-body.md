Title: runtime: MODULE-CASES-TRIM — the cases module card back to 40 lines (every PR's module-cards check fails it on main)

Row: MODULE-CASES-TRIM (Lead 7, while #6805 waits on https://github.com/expat-ready/xpatready/pull/6918).

## Explainer
What changed: `api/src/MODULE.cases.md` has been 41 lines on main since QA1076-DOOR, and the limit is 40 (`module-cards.py`, `MAX_LINES = 40`). Every PR's module-cards check reads every card, so it fails on that one line, whatever the PR changes. Two invariant lines are now joined into one, so the card is 40 lines.
Before: "- A never-waivable line cannot be marked Not applicable (P-172); a line of an ended stage is history (P-444)." and "- A case reads only its current stage's pins and rows (B139)."
After: "- A never-waivable line cannot be marked Not applicable (P-172); a line of an ended stage is history (P-444); a case reads only its current stage's pins and rows (B139)."
Why: Lead 7 asked for it. No fact is dropped (P-188): the joined line keeps both statements and their references, word for word.
What could break: nothing. It is one card's prose; the frozen `Tests.`, `Tables.` and `Entry points.` lines are untouched. No app code, no test changed. US$0.

## Done when; stop after 3 tries
`module-cards.py` fails on main for this card and passes on this branch. Tries used: 1.

## Checks and results
* `python3 product/tools/module-cards.py pr` (changed: `README.md`, body "Body.", `BASE=origin/main`):
  * on main: `FAIL  …/MODULE.cases.md: 41 lines, over 40`, exit 1
  * on this branch: `PASS  module cards: 0 module(s) touched, 15 cards`, exit 0
* The same check with this PR's own change (the card itself): PASS, exit 0. Its frozen lines gain nothing.
* `module-cards.py tree`: the card no longer appears. The tree still fails on main and here for other cards' row fragments and three unclaimed files (`person-link.bypass.ts`, `portal-todos.ts`, `still-needed.ts`, `team-handover.ts`); none of that is this row's.
* `bash product/tools/check-module-cards.sh`: on main 16 fixtures fail; on this branch 4. The 4 also fail on main: 3 are `tree` fixtures that read the whole tree (above), and 1 is "module-cards.yml: no BASE: HEAD^1 for the pr step" (the workflow file is not in `.github/workflows/`). Not this row's.

Duplicate check: searched open PRs and `BACKLOG*.md` for "MODULE.cases" and "MODULE-CASES-TRIM"; none.
Docs read: none (no new library API).
Mutation: not applicable (no code); the failing case is main itself, shown above.
Card changed: `api/src/MODULE.cases.md` (this PR is the card).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouzTHwmTjoUiCTAQD5
