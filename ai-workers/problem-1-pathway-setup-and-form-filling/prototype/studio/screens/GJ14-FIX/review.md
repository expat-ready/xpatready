# GJ14-FIX review: round 1 (reviewer, 14 Dec 2026)

Branch `claude/runtime-gj14-fix`, head `502acdd27db17b14ad05aace4be635c31495c1bb`; diff `origin/main...HEAD` (11 files). Reviewer did not build it.
Rules: root `REVIEW.md` (severity, rounds), `screen-review` and `journey-test` skills. Row: QA-1210 (Critical, status expiry refused
every app-recorded decision with 409 DECISION_SUPERSEDED) and QA-1211 (Major, no screen to add a status expiry).
Risky PR (REVIEW.md §5)? No: no migration, no permission or CI change; one additive contract field (`MilestoneView.decisionId`).

**Summary: 0 Important, 1 Nit, 0 Pre-existing.** Verdict: Ship (Approve). QA-1210 is fixed at the **root cause** (the comparison now runs
in the database at full precision, not on a millisecond `Date` read back); QA-1211 is fixed by a real screen act, not scaffolding (P-33).

## Checks run (isolated copy `rv_gj14` on :4478, PLATFORM_IDENTITY=local, AI_LIVE=off, fresh start before each)
| Check | Result |
|---|---|
| `tests/check_gj14fix_status_expiry_browser.ts 4478 xr_studio_rv_gj14` | 20/20, run twice (two fresh copies), exit 0 |
| `tests/qa/check_qa_gj14_renewal_screens.ts 4478 xr_studio_rv_gj14` | 26/26; k2 API line 201 on a decision stamped `…24.310851` (µs) |
| `tests/check_sa1b_keydates.ts` (scratch db) | 30/30, both new K5 lines pass (sub-ms approval = latest; correction 333 µs later still supersedes) |
| `tests/check_csdl3_milestones.ts` (neighbour, step view) | 43/43 |
| eslint on the 4 changed source files | clean (the 2 retired `react-hooks/immutability` suppressions hold) |
| Own keyboard walk at 1024 px, and 512 px viewport (1024 at 200 % zoom) | see Journeys |
26 vs 27 lines (PR body note): accepted. The k2 "cause" line only runs after a 409, which no longer comes; 26/26 is the no-truncation result.

## Code (step 5)
* **SQL in `api/src/features/case-status-expiry.ts:58-61`.** Correct. `filing_id is not distinct from` matches Prisma's old `filingId: null`
  (IS NULL) semantics for a decision with no filing; `kind = 'DECISION'` as before; `x.firm_id = d.firm_id` adds a firm wall the old count
  lacked (stricter, harmless). Tie-break `x.id > d.id` compares `uuid` to `uuid` (column is `@db.Uuid`), the same order Prisma's
  `id: { gt }` produced, and the same order the decision panel uses to pick `latest` (`api/src/case-close.ts:104`, `orderBy recordedAt desc, id desc`,
  done in SQL, so µs-exact): the API and the screen agree on which decision is the latest. Runs on `tx`, inside `this.ms.run`'s transaction,
  so the connection's `app.firm_id`/role (RLS, `api/src/platform/firm-scope.ts:603`) applies; `d` was already found with `firmId: c.firmId`.
  Parameter is bound (`${d.id}::uuid`), no injection. Mutation: with the old Prisma count, `d.recordedAt` (…`.123`) < row (…`.123456`), so the
  new K5 pass line fails; the test proves the rule.
* **Offers in `web/src/runtime/milestones.tsx:121-124` vs the API's rules.** Matches or is stricter: latest decision per filing (same order as
  above) and outcome APPROVED (DECISION_SUPERSEDED / DECISION_REFUSED never offered); no open expiry on any decision of the filing
  (`[latest, ...earlier]` = the API's `ofFiling`); case open and the edit key (`mayEdit`); only active filings (the API allows inactive
  ones too; the screen is the narrower door, fine). The API keeps every rule; refusals still render if the screen is stale.
* Idempotency key per opening (`useMemo`), double-click tested to one step. 422 words routed to the date field only for the three
  expiry codes (`EXPIRY_DATE`, only `case-status-expiry.ts` emits them, so the Record dialog is unaffected). Lost sign-in keeps the draft
  for the new dialog as for the others. No per-row requests: `useCaseDecisions` shares the panel's query key.

## Findings
1. **Nit (stale read after a refusal)** `web/src/runtime/milestones.tsx:210`: on a 409 the section refreshes steps, marks and `runtime`, but
   not `["pf","case-decisions",caseId]` (that is invalidated only on success, line 207). After a 409 DECISION_SUPERSEDED (another user corrected
   the decision meanwhile) the offer keeps pointing at the superseded decision, and the decision panel shows the old outcome, until the next
   refetch (window focus). The words already tell the user what happened, so it is safe to leave. Fix: invalidate the decisions key in the
   409 branch too.

## Journeys (journey-test, reviewer role; the one score for this check)
J1 main (case officer/Owner): approved filing › Government steps › "Add status expiry…" › date + reference › one step, four reminders, offer gone,
focus to the section heading. J2 error: no date; date before today (DATE_PAST words at the field). J3 race: expiry recorded meanwhile → 409
words "Nothing was changed", still one step. J4 recovery: cancel the step → offer back; double click → one step. J5 keyboard only at 1024:
Tab reaches the button (69 tabs on a long case page), Enter opens the dialog with focus in the date, Esc with nothing typed closes and
returns focus to the button, Enter submits; dialog then gone, offer gone. J6 1024 px at 200 % (512 px viewport): no sideways scroll on page or
dialog, submit reachable. J7 wrong role / closed case: offers hidden by `mayEdit`; the API refuses (K6/K7 in the keydates check).
Data underneath: one open `status_expiry` row tied to the decision, due on the typed date; audit line (qa k3 data).
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, browser e3 + qa k3 |
| Next step obvious | 1 | offer row says what to type and why, on the decided filing |
| Plain words | 1 | every refusal code has words; no codes shown |
| Feedback and state | 1 | toast with date and reminders; offer disappears; Check-the-date notice |
| Correct data | 1 | one row, due date as typed, decision id, audit (k3 data) |
| Error recovery | 1 | J2-J4; Nit 1 is a stale offer only, words still right |
| Accessibility and sizes | 1 | axe clean (dialog, page); keyboard J5; 400/1024/1440 and 200 % no sideways scroll |
| Speed | ½ | no wait over 1 s seen; LCP/CLS not measured under JOURNEY_STRICT=1 by me |
| Visual quality | 1 | team look, secondary button, one primary per dialog (screenshots in reviewer scratchpad) |
| Trust and sources | 1 | "the app never works one out" (P-170), Sample marked on reminders |
**Journey score 9.5/10: pass.**

## BIC scorecard (EXPERIENCE.md §6; only checks this act touches)
BIC-04 Met (missing date refused in words, nothing written) · BIC-11 Met (one primary per dialog; offers are secondary) · BIC-13 Met (at the
field; form-level refusal in a danger notice with focus) · BIC-14 Met (button aria-label names person and date, visible label contained, 2.5.3) ·
BIC-18 Met (offer only when there is something to do) · BIC-19 Met (1024 screenshot) · BIC-20 Met (J5, J6). The rest N/A (intake, documents, filing).
D1-D20: not re-scored for a fix row; D17/D20 simulated only (no intended user walked it).

## Could not check
A real screen reader; LCP/CLS under JOURNEY_STRICT=1; an intended user's unaided walk (founder's).

Verdict: Approve 502acdd27db17b14ad05aace4be635c31495c1bb

## Round 2 (reviewer, 14 Dec 2026): diff only, `502acdd..833fdcb6d7c3560929b94ae5a45a77388667c553` (REVIEW.md §6)
**Summary: 0 Important, 1 Nit, 0 Pre-existing.** Diff: `web/src/runtime/milestones.tsx` (+9/-4), browser check (+22, e4). Not risky (§5).
* **Round 1 Nit 1 = breaker Major 1 (stale offer after a 409): fixed, root cause.** `milestones.tsx:205` adds `["pf","case-decisions",caseId]`
  to `refresh`, run after a success and, awaited, after every 409 (`:211`) before the words take focus; the prefix matches the query key
  `[…, caseId, token]` (`case-decision.tsx:54`), so the offers (`:121-124`) and the decision panel re-read together. Record and Cancel share
  `refresh`: one more read on their 409s, harmless. e4 adds a later REFUSED decision while the dialog is open → 409 in words, 0 steps, and
  after Back the offer is gone with no reload. Without the change nothing re-reads decisions after a 409 (`["runtime"]` does not match
  `["pf",…]`; no focus event headless), so the line would fail as the breaker's log did. Reasoned, not mutation-run (no product edits).
* **Breaker minor 2 (picker limits): fixed.** `:306` min = later of today and the decision date, max = today + 10 years, the API's own string
  rule (`case-status-expiry.ts:68`). Form is `noValidate`: hints only; the API judges in the firm's zone (comment `:303-304`). e4 checks it.

Checks, copy `rv2_gj14` :4480 (local sign-in, AI off, fresh start each; stopped after): browser check 23/23 twice · qa check 26/26 (k2 API 201)
· eslint clean. The demo PostgreSQL on 54329 was down at start; started with `start.sh`'s own `pg_ctl` line.

### Findings (round 2)
1. **Nit (date arithmetic edge)** `web/src/runtime/milestones.tsx:306`: on 29 February `highest` is `2038-02-29`, not a real date, so the
   browser drops `max` that day (the API still refuses later dates in words; nothing written). Fix: use 02-28 when today is 02-29, or leave it.

Journey score (reviewer role): **9.5/10, pass**, unchanged (Speed ½: LCP/CLS not measured). BIC-18 Met after a refusal too. Could not check: as round 1.

Verdict: Approve 833fdcb6d7c3560929b94ae5a45a77388667c553

## Round 2, on head ff00f14cdd (reviewer, 14 Dec 2026; diff only `502acdd..ff00f14cddcbbfcd6275fb1424ff37206d408a28`)
A separate pass on the head named in the request. The round-2 section above (on 833fdcb6d7, committed in 16ea5cde2e while this pass ran)
covers the same code: `833fdcb6d7..ff00f14cdd` changes only the PR body (records), so its findings stand and are not repeated (REVIEW.md §4).
**Summary: 0 Important, 0 Nit, 0 Pre-existing** (new in this pass). Round 2 Nit 1 (29 February `max`) stays open, safe to leave. Not risky (§5).
* Round 1 Nit 1 / breaker M1: fixed at the root cause, as round 2 above says. Also checked: the open dialog is mounted from `act`
  (`milestones.tsx:158`), not from the offers list, so after the refresh drops the offer the dialog stays with its refusal words.
* Breaker m2: fixed, as above; `min` also covers BEFORE_DECISION (`case-status-expiry.ts:70`).
* PR body (`product/qa/reviews/claude-runtime-gj14-fix.pr-body.md`): Done-when counts (23/23, 26/26, 30/30), the second mutation and the
  review lines match the runs below; "Reviewer round 2: (pending)" is for the builder to fill.

Checks, copy `rv3_gj14` :4481 (PLATFORM_IDENTITY=local, AI_LIVE=off, fresh start before each, stopped after): browser check
23/23 exit 0, twice (e4 min/max `["2026-12-14","2036-12-14"]`) · qa check 26/26 exit 0 · `check_csdl3_milestones_browser.ts`
(Record and Cancel share the changed `useSend`) 22/22 · eslint on the two changed source files clean.

Journey score (reviewer role): **9.5/10, pass**, unchanged (Error recovery 1 now proved by e4; Speed ½: LCP/CLS not measured under
JOURNEY_STRICT=1). Could not check: a real screen reader; an intended user's walk (D17/D20, founder's).

Verdict: Approve ff00f14cddcbbfcd6275fb1424ff37206d408a28
