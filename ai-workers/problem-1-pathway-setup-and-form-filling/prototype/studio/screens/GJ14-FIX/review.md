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
