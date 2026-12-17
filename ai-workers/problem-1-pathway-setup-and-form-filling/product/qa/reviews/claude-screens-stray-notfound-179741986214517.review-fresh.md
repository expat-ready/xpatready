0 Important, 1 Nit, 0 Pre-existing

# Fresh review: STRAY-CASE-NOTFOUND (R1.80, bug QA-1343), PR 7410 at 99ce1e3fb41090d6ca34a1796287c54c9f455745

This is the fresh reviewer's pass under REVIEW.md §6. Two rounds were already used, so this pass reviews the whole head: `git diff origin/main...HEAD` (merge base 9ffecf842b). I had no earlier round on this PR and did not build it. The earlier reports (`screens/STRAY-CASE-NOTFOUND/review.md`, `break-report.md`, `qa/reviews/…review-r2.md`) were read as context only. No earlier finding is repeated here.

The PR is not risky under §5. There is no money, schema, migration, CI or merge-rule change. The one sign-in-adjacent line, the shape check in `reach()` (`api/src/runtime.ts:196`), runs after `mayReach`, so every 403 still comes before any 404. The test proves this ("a Configuration person is still refused (403)").

## Evidence (my own copy `screens_fresh` on :4446, PLATFORM_IDENTITY=local, AI_LIVE=off, US$0; each run started and stopped in one command)
* `check_stray_case_notfound_browser.ts 4446 xr_studio_screens_fresh`: **97/97 passed, exit 0**.
  * Each of the row's six addresses passes in all three states (signed out, the picker's Case officer, the Owner signed in): `/cases/client`, `/cases/new`, a made-up id, a real id with one letter added, `/cases/%20`, and a 300-letter id.
  * Each shows Page not found with "Back to cases → /cases", and no read of that id goes to the api.
  * Also covered: the six sub-pages, an unknown id of the right shape, the way back, the fail sides (a real case and its eligibility page, the client's own refusal, and a hung guard read after 4 s) and the api lines.
  * This matches the PR body's "97 passed".
* `check_cp1_portal_switch_ui_browser.ts` (U3): **27/27, exit 0**.
* `check_csnt1d_panel_browser.cjs` (DP9, at 1440 and 375 px; started with PLATFORM_SAMPLE_SEED=on, as its header says): **56 passed, 0 failed, exit 0**.
* My own probe, a throw-away script that I deleted afterwards (the worktree is clean), on `/cases/zz-not-real-1/questionnaire` at 400, 1024 and 1440 px:
  * axe-core found 0 WCAG 2.2 A/AA violations on `[data-not-found]`.
  * No sideways scroll.
  * Tab reaches "Back to cases".
  * Page not found shows about 0.5 s after the address is opened. For an unknown id of the right shape (one read, answered 404) it shows in about 0.9 s.
  * The 400 px screenshot shows the heading, the address asked, "It may have moved, or the link may be old." and the button. The line reads "Cases › No such page".

## Scope checks the caller named
* **`web/src/runtime/cases.tsx` keeps to the tech lead's allowance.** The diff is the one import (:57) and the seven `:id…` routes in `CaseRoutes` (:80-86), each wrapped in `KnownCase`. Nothing else in the file changed.
* **The guard cannot hide a real case.** Every Case id is a database UUID (`prisma/schema/cases.prisma:12`, `@default(uuid()) @db.Uuid`), so no stored id fails `CASE_ID`.
  * `case-address.tsx:43` swaps the page only on a wrong shape or a 404. A 200, 401, 403, 409, 5xx or network failure leaves the page as it was.
  * The page's own reads go out at the same time, because the page stays mounted and hidden in one tree (`:46-50`).
  * The 4 s limit is keyed by id and person (`:39-42`), so a hung read cannot hide the page for good. The breaker m1 line in the test proves this.
  * The case's own client gets 200 from `get()` (`reach`, `clientActorId === actor.id`), so the client's page is kept (tested).
* **A malformed id never reaches the database as a query error.** `runtime.ts:196` answers 404 "No such case." before `findFirst`. The test's api lines cover `""`, `/questionnaire?mode=agent` and `/prepare` for all six ids.
* **The PR body's claims checked true.** The 97/97 count; the two test files changed only at U3 and DP9; the merge-tree and suite claims (taken as recorded); the replaced `claude-sleepy-albattani-gx5ok3.pr-body.md`, which was this item's own body from #7405 and was moved in 37c460f943 (a records file).

## The two other-area test edits (U3, DP9): purpose kept, nothing weakened
* **U3** (`check_cp1_portal_switch_ui_browser.ts:124-133`).
  * What changed: before, it waited for "This case could not be opened" and read the server's "No such case.". Now it waits for `[data-not-found]` and checks that "Back to cases" points to `/cases`.
  * What is kept: no switch on the page (`[data-case-portal-switch], [data-portal-switch-control]` count 0); the switch's GET and PUT answer 404; the stored `portalOn` is unchanged. Those are the check's purpose: another firm sees and changes nothing.
  * It still fails if the cross-tenant 404 (QA-896, "another firm's case is not found") regressed. A 200 would draw the case with no `[data-not-found]`, and `api404` would fail too.
  * The other U3 lines (a 404 or 403 on the switch's own read or write) are untouched and pass.
* **DP9** (`check_csnt1d_panel_browser.cjs:244-249`).
  * The old wait was `.catch(() => undefined)`. Its result now feeds the assertion as `notFound`, which is slightly stronger.
  * "No notes panel and no note" is kept, at both widths.

## Findings
1. **Nit** (stale test header): the headers of both edited checks still describe the old screen. `tests/check_cp1_portal_switch_ui_browser.ts:8` says U3's other-firm Owner "sees "This case could not be opened" (the server's 404 words)". `tests/check_csnt1d_panel_browser.cjs:14` says DP9's other firm case shows "the firm words". Fix: say "sees Page not found (QA-896 404, QA-1343)" in both, so that each file's header matches its assertions.

## Questions (not findings)
* The row says "keeps its own refusal". The open point for the tech lead is unchanged: a client at another client's real case, or staff outside their case scope (IJ-1, "staff case scope"), now get Page not found. I found no leak. The api answers both cases 404 with the same words as for a missing case, and the guard shows the same body, so nothing tells a real case apart from a missing one.
* Not proven, and not a finding: `["runtime", …]` reads are not dropped when the staff session changes in place (`modules/platform/session.ts:75` drops only `fo` and `pf`). The guard's cached 404 could therefore show briefly for a new session until its refetch answers. All runtime reads share this pattern already, and the guard follows it.

## Screen-review skill (a routing fix; no concept folder, so the concept is the BACKLOG row plus IR-12 BR-6, "one not-found page for every unknown address")
* D1 (fits the concept) is Met: all six addresses, in three states.
* D5 (correct) is Met: 97/97.
* D9 (errors and recovery) is Met: a way home every time.
* D12 (words) is Met: the product's own not-found body, unchanged.
* D17 and D20 are simulated only.
* The rest are N/A (no new screen or data).
* BIC checks (EXPERIENCE.md §6): "a way back on every dead end" is Met; "no raw errors" is Met (the database's "removed by a reset" is gone); the others are N/A.
* Graph (P-86): `graph.mjs --check` was recorded as exit 0 by the builder and by round 1. I did not re-run it.

## Journey test (reviewer role; the one score for this check)
I walked five journeys on :4446, headless, through the test and my own probe:
* An officer mistypes a case address.
* The Owner follows a stale link.
* A signed-out visitor guesses `/cases/new`.
* The case's own client opens their case.
* Another firm's Owner opens a real case (U3 and DP9).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 97/97 in all three states |
| Next step obvious | 1 | "Back to cases" opens /cases (tested); Tab reaches it |
| Plain words | 1 | "Page not found", the address asked, "It may have moved, or the link may be old." |
| Feedback and state | 1 | A skeleton labelled "Loading the case" while the guard waits; no red flash |
| Correct data | 1 | No read of a malformed id; a real case is still 200; the other firm changes nothing (U3) |
| Error recovery | 1 | 403 and the client's own refusal are kept; the hung read is shown after 4 s; no page errors |
| Accessibility and screen sizes | 1 | axe 0 at 400, 1024 and 1440 px; no sideways scroll; keyboard reaches the way back |
| Speed | ½ | About 0.5 s, or 0.9 s when the id has the right shape; not measured against §9's LCP and CLS with JOURNEY_STRICT |
| Visual quality | 1 | The 400 px screenshot is clean and centred; it uses the existing not-found body |
| Trust and sources | ½ | Sample banner shown; no AI on this path; not walked as a real signed-out production 401 |

**Journey score: 9/10. Pass** (8 or more, and no 0).

Not checked: a real screen reader; a hosted copy where signed out means a 401; an intended user's unaided walk (D17 and D20 stay with the founder).

**Verdict: Approve** (no open Important).

Fresh reviewer: Approve 99ce1e3fb41090d6ca34a1796287c54c9f455745
