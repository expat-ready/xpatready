# SIGNIN-LANDING (R1.80): fresh screen review, round 1

PR #7604, branch `claude/signin-landing`, head `fe1ebfbd28a965750ca4cf8faaab65102dbab130`, whole head `git diff origin/main...HEAD`.
This is a risky PR (REVIEW.md §5, sign-in). The reviewer did not build it. Judged against the tech lead's brief (Lead 9), not the builder's notes.

**1 Important, 2 Nit, 0 Pre-existing**

## What ran (isolated copies :4471-:4473, PLATFORM_IDENTITY=local, AI_LIVE=off, US$0, each stopped after)
* `tests/check_signin_landing_browser.ts rva 4471`: **21/21, exit 0**.
* `tests/check_stray_signin_gate_browser.ts rvc 4473`: **99/99, exit 0**. The deep-link in-place card (G1-G5) is unchanged. G6 now expects `/` after Sign out, which brief item 1 asks for.
* Own walk on :4472 (`demo-golden.sh` PASS), in three roles:
  * a case officer deep link to Leads opens Leads (the role holds the lead keys);
  * Owner from `/` → front door Sign in → `/home`, "Your firm at a glance" 4 / 1 / 0, matching Cases and Leads "All open";
  * a case officer deep link to `/platform/team` → `/home` with the note;
  * Sales deep link to Team (Admin) stays;
  * Back after Sign out from a fresh tab reaches only `about:blank`;
  * at 1024 px and 200 % zoom there is no horizontal scroll, and the figures can be reached and opened by keyboard (Tab, Enter → `/cases`).
* The diffs to the 13 amended suites read only as "Sign out → `/`, then sign-in → `/home`". None is weakened beyond that.
* `graph.mjs` ran (G3 500, G6 30, the same buckets as before: nothing for this screen).

## Brief, item by item
1. **Sign out → `/`, no page kept**: met. Covered by `workspace.tsx:275` and `:298-302`, `session.ts:130,243`, and test A and D.
2. **Sign-in → `/home`; deep link only if the role may open it; goal dropped at sign-out, never from another tab**: met.
   * `arrival` lives in page memory only (`session.ts:48-55`), and an explicit Sign out clears it (`drop(null)` and `signOutStaff`).
   * `mayOpen` covers menu pages and case or client records (`frame.tsx:86-93`).
   * Tests B, C, E and F cover it. F needs a stripped key on its own copy, which the builder notes as Question 1; that is reasonable.
3. **Home's first section fits the role**: Owner and Sales met. **Case officer not met: see I1.**
* STRAY-SIGNIN-GATE in-place card: still there (99/99).

## Findings

**I1 (Important; bug class: wrong data scope / test proves nothing).** "My cases" lists the firm's cases, not the officer's.
* Where: `web/src/modules/platform/home/role-section.tsx:28-29` and `:90-110`.
* Cause:
  * `MyCases` reads `GET /runtime/cases?take=6`.
  * For a holder of `agent/case:view.all` (every seeded role, `prisma/migrations/20261114015002_pf3_platform_tables/migration.sql:602-607`), that returns every case of the firm, of any status (`api/src/runtime.ts:1217-1231`, `caseScopeWhere` all → `{ firmId }`).
* Proof:
  * On :4472 I removed the case officer from C-2026-00004's team (its open team is now only user-T).
  * The officer's Home "My cases" still listed C-2026-00004 first.
  * Closed cases are listed too, yet the empty text says "You have no open cases".
* Why the test passes anyway: in the Sample story the case officer is on all four cases, so step J sees only the heading.
* Fix:
  * Scope the list to the person's own cases: the client's file owner, or an open team row naming their staff or actor id. This is `caseScopeWhere`'s `own` branch.
  * Filter to open cases. One way is a `mine=1` filter on the list that uses that branch even for view.all holders. Another is reusing an existing own-cases read.
  * Add a J check that a case the officer is not on is absent.

**N1 (Nit; stale note).** `home-page.tsx:121-127`: the "not one of your role's pages" note lives in history state, so it shows again after a reload of `/home` and after Back to it. I saw it on :4472. Fix: clear the state after the first show (`navigate(".", { replace: true, state: null })`).

**N2 (Nit; boundary).** `role-section.tsx:32`: the Owner's Cases figure reads `take=100`, so exactly 100 cases shows "100+". Fix: read `CAP + 1` rows.

## D1-D20 (one line each; D17 and D20 simulated only)
* D1 job fit: 8/10. Landing rules right; the case officer's section has the wrong data (I1).
* D2 concept and brief fit: partly, I1.
* D3 words: plain, and they match the menu labels.
* D4 states: loading, error, hold and empty are all present; the empty text is wrong for closed cases (I1).
* D5 keyboard: figures and links can be reached and opened by keyboard.
* D6 1024 px / 200 %: no overflow.
* D7 390 px: builder screenshots `head-j-*-390`, which look right.
* D8 server authorisation: unchanged; no new API.
* D9 no per-row requests: met (one list read per figure).
* D10 concurrency and tabs: second tab (D) and another tab's session: met.
* D11-D16: no schema, migration, contract or AI change: N/A.
* D17: simulated only.
* D18 tests fail without the change: 12/21 fail on main per the PR, and I agree from the diff.
* D19 records: findings list and built note are present.
* D20: simulated only.

BIC-01 to BIC-20 (EXPERIENCE.md §6): N/A. This is a staff Home and sign-in flow, not a case-side screen.

## Journey score (journey-test, reviewer role): 7/10
The landing journeys (A-F) all hold, and so does the gate. The case officer's first view of "My cases" can show someone else's cases, which breaks the role's own journey.

## Questions (left-out work, P-582)
* The builder's Q1 (Sales → a case is refused only on a stripped copy until #7540) is fine as evidence now; the follow-up row is the tech lead's call.
* Note: running `check_signin_landing_browser.ts` rewrites the committed `head-*.png` screenshots in the working tree. I restored them.

To fix: I1, then a round-2 diff-only review. The REVIEW.md §4 line would be `Reviewer: Changes fe1ebfbd28a965750ca4cf8faaab65102dbab130`.

**Verdict: Block**

## Round 2 (diff only: `fe1ebfbd..629dbf141cb24d603d3f52ed70f14b9aa187f83b`)
**0 Important, 0 Nit, 0 Pre-existing.** This round checked only the diff above.

I1 is fixed, at the root cause:
* `api/src/case-access.ts:84-89`, new `staffOwnCaseWhere`:
  * It calls `caseScope` with the keys `[CASE_VIEW_OWN]` only, so view.all cannot widen it.
  * The scope is the client's file owner, or an open team row by staff or actor id.
  * It adds `status: "OPEN"`. Case status is a string, default `OPEN` (`prisma/schema/cases.prisma:20`).
* `api/src/runtime.ts:1231`: the filter is ANDed with the existing `scoped`, so it can only narrow the list, never widen it.
* `contracts/runtime.ts:772-775`: `mine` accepts only the literal `"1"`, and it is added to `onlyFilters`.
* `role-section.tsx:28-29,91`: `MyCases` asks for `mine=1`, and its query key includes `mine`. The Owner's figure is unchanged.

The new test, step G, fails without the fix:
* It ends the officer's team rows on one case.
* It checks that this case is not the officer's file-owner case.
* It then compares the shown list exactly with a SQL query of the officer's own open cases.

I re-ran `check_signin_landing_browser.ts rvd 4474`: **22/22, exit 0**, with G passing. The copy was stopped afterwards. The committed screenshots the run rewrote were restored.
* N1 and N2 are answered in the PR body; both are Nits and do not block.

Reviewer: Approve 629dbf141cb24d603d3f52ed70f14b9aa187f83b

**Verdict: Approve**
