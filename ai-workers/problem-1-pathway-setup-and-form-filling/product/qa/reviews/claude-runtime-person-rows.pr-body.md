runtime: IR-5 — People and filings: each person's own status and number; the lifecycle note once

**IR-5 (Lead 44 via the founder desk; investor-ready audit 2026-12-07 §5 fix 5, draft PR #5503; second track), runtime lane.** No migration, no shared contract changed. Live AI off, US$0.

## Explainer
What changed: on a case page, People and filings showed the same sentence on every person's row once any application was recorded: "Recorded as submitted to IRCC on <date> (<the principal's number>) … (not built here)", even on a person whose own filing was Not started. Now each row's Status shows that person's own filing: its status pill and, only if that filing is recorded, "To IRCC on <date> · <its own number>". The note that nothing on the table changes once a submission is recorded is said once, above the table, and "(not built here)" is gone (from the screen and from the server's matching refusal sentence).
Why: IR-5 (audit fix 5, also QA-430 and part of QA-435): the repeated principal's number on a not-started person reads as wrong data on the demo video.
What could break: (1) a test reading the old per-row note: none found (searched tests/, acceptance/, web/ for data-recorded-note, "not built here)", "Taking back a submitted"); C6.13's acceptance and engine checks match "case's lifecycle", which stays. (2) The row menu is still hidden on every row while anything is recorded (BR-7, unchanged); the API still refuses with 409.

## What and why
* `web/src/runtime/filing-changes.tsx`: `filingStatusOf(f)` gives a filing's status label (Submitted when it has a record) and its own record line; `FilingStatus` shows it in the Status cell (`data-person-status`, `data-filing-record`). The per-row `recordedWords` in the actions cell is removed; one `data-recorded-note` paragraph sits under the header when any filing is recorded.
* `engine/runtime/filing-changes.ts`: BR-7's refusal sentence drops "(not built here)"; nothing else.
* `tests/check_ir5_person_rows_browser.cjs` (new): a Visitor visa case, the principal (45) and an adult child (19) each with their own application; the principal's filing gets a filing_record row by SQL (recording through Prepare needs every form ready, which this screen does not read); the case page at 1440 px is read like a person.
* `web/src/runtime/MODULE.rows/IR-5.md`: the new test on the card.

## Plan
1. Duplicate check. 2. Per-row status and record; note once. 3. Browser check, pass and fail. 4. Mutation. 5. Opus reviewer on the exact head.

## Done when; stop after 3 tries on any step
* **IR-5 pass:** the submitted principal's row reads "Submitted" and "To IRCC on 2026-12-06 · V300000501" — check "IR-5 pass: the principal's row reads their own status and number" in `tests/check_ir5_person_rows_browser.cjs`.
* **IR-5 fail:** the not-started child's row reads "Not started" with no date and no number — check "IR-5 fail: the not-started child's row reads Not started…"; the note is once ("IR-5 pass: the lifecycle note is said once…"), no "not built here" and the principal's number once ("IR-5 fail: the screen never says…"), no row menu (BR-7 kept).

Mutation: filingStatusOf's record line removed (`record: false && …`) -> check_ir5_person_rows_browser.cjs "IR-5 pass: the principal's row reads their own status and number" and "IR-5 fail: the screen never says \"not built here\", and the principal's number shows once" fail (6/8, exit 1)

## Checks and results (on a05a5f845)
* `tests/check_ir5_person_rows_browser.cjs` on a fresh isolated copy (runtime_ir5, :4471, web rebuilt by isolated.sh from this tree): 7/7, exit 0 (8/8 on the reviewer's fresh copy, which adds the setup line). Mutation on its own copy (runtime_ir5m, :4472): 6/8, exit 1.
* Nearest suites: `tests/check_c613_filing_changes_browser.cjs` 13/13, exit 0 (same copy); `tests/runtime/check_filing_changes.ts` 26/26, exit 0. eslint on the three files: exit 0; tsc: no error in the changed files.
* `run-suites.sh --changed origin/main..HEAD` selects many suites (the web runtime folder is shared); per `/next` §4 only the touched and nearest suites were run here; pr-suites runs the rest.
* `node product/tools/graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 at base 413.
* `module-cards.py pr`: FAIL "api/src/MODULE.cases.md: 41 lines, over 40" — pre-existing on main (43d0f6b02, FO-8-f2), not touched here; no workflow runs it now.
* Walk at 1440 px: the case page › People and filings with one recorded and one not-started application (screenshot on the lane's copy, git-ignored).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("People and filings", "person rows", recordedWords), the open PRs (pages 1-2) and branches (IR-5, QA-430, person-row), main's code and qa/BUGS.md; found QA-430 (open bug, the same wrong number, no work in flight) and QA-435 (part: "not built here"): this PR fixes QA-430 and that part of QA-435. Row IR-5 is not in main's BACKLOG.md yet (`task-spec.py IR-5`: no row); built from the Lead's brief.
Docs read: none (no new library API)
Card unchanged: the engine's card; one refusal sentence lost "(not built here)", no rule changed. The web runtime card gets MODULE.rows/IR-5.md.
Reviewer: Approve 05f672d719ab5f731fddc94163dc1b4b512c40c3
(round 1, the Opus reviewer: 0 Important, 2 Nits answered in the comments file with no code change, 2 Pre-existing; its own runs: check_ir5 8/8 on a fresh copy (with the setup line), C6.13 browser 13/13, engine 26/26; axe 0 at 400/1024/1440 px; journey score 8/10. Every commit after 05f672d71 is records only. The Lead checks and posts this line, P-911. No breaker: no new screen, no permission change.)

On the demo: open a case whose submission is recorded (Demo › Load the finished story), scroll to People and filings: each person's Status shows their own filing; the note is once above the table.
Cost: US$0.

## Questions (also as 'Question for the tech lead' PR comments)
1. **Add buttons while recorded (seen on the walk):** "Add spouse or partner" and "Add child" stay offered on a recorded case; the server refuses (C8.2-9). Not in this row. Recommendation: fold into QA-433's row (offered-then-refused buttons).
2. **The row:** IR-5 is not in main's BACKLOG.md yet; please add it in a records PR, and mark QA-430 fixed at merge.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoupT2pHRTYKyzjr6QS
