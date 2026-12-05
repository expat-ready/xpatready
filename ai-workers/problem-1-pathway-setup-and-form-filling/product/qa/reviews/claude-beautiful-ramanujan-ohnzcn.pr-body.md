Title: FO-7m: the monthly trust check (R1.58, AG-6-74)

Migration: one new table, `money_monthly_check`, in its own area file `prisma/schema/client-money-checks.prisma` (P-600), folder `20261205060800_shared__fo7m_monthly_check` (named `shared` until `.mergify.yml` gives the new file a slot). Add-only; rollback note in the migration's header.

## What and why
R1.58 (trust) needs **FO-7m, the monthly trust check (AG-6-74)**: the whole row, as Lead 14's brief asks (steps (1)-(5)).
(1) Per currency, a person types the bank's trust balance and the statement date.
(2) At that date we show the case and pre-case trust balances, the money waiting to move (trust → operating added, operating → trust subtracted), the fees not yet covered (0 in R1: no card into trust, P-567 (3)) and the money in transit (typed, normally 0).
(3) Expected = balances + waiting − fees − in transit. Difference = typed − expected.
(4) A non-zero difference needs a note. Nothing is ever blocked (AG-6 Rule 7).
(5) The history is readable and exported as CSV, with who saved each check.
Key `agent/payment:record`. Every save is audited (`money_monthly_check.saved`). Decisions: P-600, P-603, P-900.

"At that date" follows Lead 61's ruling 7: an entry counts when it was created before the end of the statement date in the firm's zone. A move counts by its batch's transfer date, and an undo the same way. The statement date must have ended in the firm's zone. The screen's latest date is the day before the firm's today, which the server gives (LR-138; Lead 15, round 3).

## Plan
1. Schema and migration:
   * the table, insert-only (update, delete and truncate are refused), behind PF-12's wall;
   * `money_monthly_parts(firm, currency, date, as_of)` is the one reading of the parts at a date, used by the save trigger and by the read;
   * the trigger replaces any computed part the caller sends and refuses a difference with no note.
2. API: `GET …/money/monthly-check/parts`, `POST …/money/monthly-check`, `GET …/history` (paged, plus the firm's `today`), `GET …/history.csv`.
3. Screen: Money → Monthly check (concept `screens/fo-7s-money/concept-trust.md` (h)). One tab per currency; In transit sits under "Advanced".
4. Tests: `tests/check_fo7m_monthly_check.ts` (API and database) and `tests/check_fo7m_monthly_check_browser.ts` (screen), plus mutation, breaker and reviewer.

## Checks and results
Each command, with its exit code:
* `npx tsx --tsconfig api/tsconfig.json tests/check_fo7m_monthly_check.ts`: 35/35, exit 0 (head 0cb83db).
* `npx tsx tests/check_fo7m_monthly_check_browser.ts 4473 xr_studio_fo7m3` on a fresh isolated copy (local sign-in, live AI off): 16/16, exit 0 (head 0cb83db).
* Neighbour suites (round 2 head): `check_fo7a_money_schema` 122/0, `check_pf12_walls` 110/0, `check_prisma_schema` 8/0, `check_fo7mv` 45/0, `check_fo7v_reversals` 28/0, `check_fo7t_to_move` 49/0, `check_pf1_module_routes` 28/28. All exit 0.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = 413. Migration slots: PASS. Additive check: PASS.
* Web: `tsc --noEmit` and `eslint` on the module, both clean at 0cb83db.
* Not run: the API `tsc --noEmit` at 0cb83db ran out of memory in this container. The suites run the API code through tsx.
* Walk at 1440 px, as a person: Money → Monthly check → 30 Nov → type 169.50 → difference 0.00 → Save → the check is in Saved checks; then a CAD 20 difference with a note.

Mutation (each change made by hand, the suite run, then the change undone):
* note rule off: caught (DW2);
* cut at the start of the day: caught (DW3);
* currency ignored: caught (DW5);
* insert-only off: caught (DW6);
* moves counted by recorded time: caught (DW3);
* O2T sign flipped: caught (DW4);
* WRONG_ACCOUNT date cut dropped: caught (DW4);
* the note field kept open after a refusal (round 3): caught (B7, both checks failed before the fix);
* the browser's today instead of the firm's (round 3): caught (B8 fails; the API round 3 case failed before the fix).
* Equivalent mutant: dropping the credit note's own created_at cut changes nothing, because the two items it adds cancel out. The round 2 reviewer confirmed this against the SQL.

## Review rounds
* Round 1 at 771c648: Changes.
  * Reviewer: I1 amounts too large gave a 500; I2 two To move sources untested; I3 no browser test; I4 no "who saved".
  * Breaker: M1 overflow gave a 500; M2 a silent refusal when the figures changed while the form was open.
  * All fixed in dfc39c6b3 and b06da4340, each with a failing test first.
* Round 2 at b06da43: reviewer Approve (journey score 9/10); breaker Approve, nothing Major, 7 Minor.
* Round 3 at 0cb83db (allowed by Lead 15, diff-only): the two fixes the Lead asked for.
  1. The firm's today comes from the server, not the browser (LR-138).
  2. No note is asked or stored when the difference is zero after a correction (break m-a).
  * Reviewer Approve at 0cb83db (diff-only): 0 Important, 2 Nit (the note error kept after a refusal can show early; the firm's today is read once per page load). Both left as follow-ups.
* Left as follow-ups, written in the reports: m-b (the TOO_LARGE wording), m-c (hyphen against minus), m-d (two date styles in the history; the saved day is the browser's), m-e ("Saved by" hidden below 1024 px), m-f (the name is read live), m-g (arrow keys drop a typed figure), round 2 Nits N2 and N3, round 3 Nits 1 and 2, the zone tests not undoing their setting when they fail partway, m4's other parts, m6 (history shows the first 50), m9 and m10.

Records: `screens/FO-7m/review-1.md`, `break-report-1.md`, `review-2.md`, `break-report-2.md`, `review-3.md`, `journey-test-reviewer-FO-7m-2026-12-04.md`.

## Before and after
Before: Money has no monthly check. After: Money → Monthly check (trust firms only; the page says only "not available" while trust does not show).

## On the demo
The new menu item Money → Monthly check, for a firm with trust. No other screen changes.

## Cost
US$0. Live AI off, no model call, no priced button.

## Risk
Medium: money and a migration (add-only, a new table and new functions; no existing table or function changed). Breaker passes done.

## How to revert
Revert this PR, and drop the table and the `money_monthly_*` functions as the migration header says.

## Answers from the tech lead (Lead 15)
1. Money column types: no change now. The clear "too large" refusal is right for Release 1 (follow-up row).
2. The CSV in FO-7r's period export: not in this PR (follow-up).
3. 1,126 lines (code, over 800): accepted, no split.
4. Currency tabs: keep CAD and USD for now (follow-up).
5. The screen's "today" from the firm's zone: fixed in round 3 (0cb83db).

No item completed yet: R1.58's other parts are still open, so this PR has no completes line, no `qa/built` file and no capability line.

Done when: `tests/check_fo7m_monthly_check.ts` passes, with a pass and a fail for each line:
* AG-6-74's worked figures (169.50 + 0 − 5.22 − 0 = 164.28) save with difference 0;
* a CAD 20 difference without a note asks for a note;
* a check for an earlier date uses the balances at that date;
* two currencies give two checks;
* a saved check refuses update and delete;
* firm A never reads firm B's checks.

Then: a breaker report with nothing Major; Opus Approve on the head; the label applied. Stop after 3 tries on any step.

Duplicate check: searched `BACKLOG*.md` (FO-7m is the only row; FO-7mv was renamed from it), `history/BACKLOG-done-*.md`, open PRs ("monthly", "reconcil", "FO-7m": none), `main` 0d7984712's code (`monthly`/`reconcil` in api/src and prisma/schema: none in money) and `qa/BUGS.md`; none.

Docs read: none (no new library API; Prisma `$queryRaw`/`Prisma.sql`, Nest `@Query`/`@Res` and Playwright `timezoneId` as already used in this app).

Card unchanged: `api/src/client-money/MODULE.md`. The row's items are in `MODULE.rows/FO-7m.md` (P-712).

Context share: about 70% of this session.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrRrTPgteEBQFkJVgB

Batch failures covered: merge-queue batch #5035, run https://github.com/expat-ready/xpatready/actions/runs/47464236135 (shard (1), job 145498162744): check_fo7s5_statements_browser.ts "FO-7s5 K: Escape closes the panel and focus returns to \"Send statement…\"". Root cause: Radix FocusScope 1.1.12 returns focus in a setTimeout after the panel unmounts, and the check read document.activeElement the moment the panel detached. Fix: the check waits (5 s) for focus to land on the opener, as check_aud4s_activity_log_browser.ts does.
