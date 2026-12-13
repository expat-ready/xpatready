# CP1-PORTAL-TODO (R1.62, client portal to-dos): review, round 2 (diff only)

Reviewer context: the same fresh reviewer as round 1, not the builder. Round 2 is diff only (P-277, P-293). I read only `git diff c706e10f4eee9ecdcfe26f0065accce55ee85fc6..89012473e2c8be293d2a0669a919d208114ff085`: two commits, 8 files, +235/-16. The code part is 5 files, +34/-16. Copies :4434 (xr_studio_cp1td) and :4435 (xr_studio_cp1tdb), never :4400. US$0, live AI off.

**0 Important, 1 Nit, 0 Pre-existing.** No open Important. The risky-PR rule (REVIEW.md §5, LR-133) still does not apply: no schema, money, permission, CI or sign-in change.

## Suites I reran at 8901247
* `npx tsx tests/check_cp1_portal_todo.ts 4434 xr_studio_cp1td`: **20/20**. In T4b the withdraw call answers 200 with status CLOSED. The closed case's to-do id is then 404, and the list has none of its to-dos.
* `npx tsx tests/check_cp1_portal_todo_browser.ts 4435 xr_studio_cp1tdb`: **14/14**, with no page error.

## Round 1 findings, checked against the diff
* **I1, closed cases untested (test gap): fixed, root cause.**
  * Added at `tests/check_cp1_portal_todo.ts:97-103`. The test turns the second case's portal back on, shows its to-do is listed again, and then withdraws the case through `POST /runtime/cases/:id/withdraw`.
  * After that, its to-dos are gone from the list and `GET /portal/todos/:id` answers 404, with the portal switch still on.
  * This covers the `!k.open` branch of `ofCase` (`api/src/portal-todos.ts:51`) on its own, separate from the switch.
* **N1 and break F3, link names drop the person (accessible name): fixed.**
  * `web/src/modules/portal/home-page.tsx:69` builds the label "Open <title>, <person>", and leaves out the comma when there is no person. Line 147 passes `t.person`.
* **N2, a second read per case (performance): fixed.**
  * `list` (`api/src/portal-todos.ts:32-35`) now uses the rows from `ClientIdentity.cases`, which are already the client's own cases in this firm. It reads each row's switch once with `portalOn(this.db, c.firmId, k.caseId)`.
  * I checked that this matches the old `ClientIdentity.case` path (`platform/client-identity/service.ts:146-151`): the same `view(row)` and the same `portalOn` call with the same db handle and firm. Nothing is lost.
  * `one` (`portal-todos.ts:44`) still goes through `this.id.case(c, caseId)`. That call lowercases the id and turns another client's case into the one 404, so the ownership wall stays where it was.
  * `ofCase` now takes a case that is already known to be the client's own. Both callers pass such a case.
* **N3, the fold (layout): fixed.**
  * `TODO_FOLD = 5` at `home-page.tsx:160`, and the link is `inline-flex items-center self-start` (line 148), so the 44 px tap area hugs the text.
  * The browser test now counts the to-dos before and after clicking the fold, and expects 5 before (`check_cp1_portal_todo_browser.ts:64-72`).
  * W3 opens the fold when the child's row is hidden (line 89).

## Breaker findings in the diff
* **F1, a long unbroken case title scrolls sideways (layout): fixed** with `[overflow-wrap:anywhere]` on the meta line (`home-page.tsx:149`). The case number keeps `whitespace-nowrap`, which is fine because it is short. See Nit 1.
* **F7, case numbers compared as text (sort order): fixed, root cause.**
  * `contracts/portal-todos.ts:19` now uses `localeCompare(..., "en", { numeric: true })`.
  * The pure test at `check_cp1_portal_todo.ts:29` covers "C-2026-99999" before "C-2026-100000". The P1 case "C-1"/"C-2" still passes.
  * If two numbers compare equal, for example "C-01" and "C-1", the order falls back to the case list's own order. That is deterministic.

## Is leaving F2, F4, F5 and F6 acceptable?
Yes, all four, provided the PR states each one as the builder plans to:
* **F2, slow with 42 cases (performance): acceptable.**
  * The remaining cost is `peopleLines` and `forReader`, which run for each case. That is CP1-STILLNEEDED's read and not this row's code, and N2 has removed this row's own extra read.
  * A client has 1-3 cases in practice. Reading one to-do by id takes 199 ms.
  * It belongs as a follow-up on CP1-STILLNEEDED's read if a firm with many cases per client ever shows up.
* **F4, a private adult's count is dropped (scope): acceptable.**
  * A private adult answers on their own family link (round 1 scope check, `engine/runtime/privacy.ts:30`), so their items are not the client's to-dos.
  * The case page still shows the count. Showing it on Home would be new scope.
* **F5, the fold resets on Back (state): acceptable.** It is a Nit-level comfort issue. The soonest 5 are always shown, and one click restores the rest. Nothing is lost or wrong.
* **F6, an upper-case item part answers 404 (input): acceptable.** The ids come from the API, which always writes them in lower case. A hand-edited id gets the one 404 and nothing leaks. Upper-case case parts are already lowercased by `id.case`.

## Nit
1. **Nit, `tests/check_cp1_portal_todo_browser.ts:75-80` (test gap, symptom fix for F1):** the no-sideways-scroll check at 375 px runs only on the Sample titles. No test uses a long unbroken case title, so F1 could come back unnoticed. Fix: give one Sample case a 60-character title with no spaces before the 375 px check. This is optional and does not block.

## Journey score
This round does not re-score the journey (diff only). Round 1's score stands: **8.5/10, pass** (`screens/CP1-PORTAL-TODO/journey-test-reviewer-2026-12-13.md`). The fixes improve the screen-reader name (N1) and how much of Home the list takes up (N3), and they lower none of the criteria.

**Verdict: Approve.** No open Important. Nit 1 is optional. The PR body should state F2, F4, F5 and F6 as left, with the reasons above.

Reviewer: Approve 89012473e2c8be293d2a0669a919d208114ff085
