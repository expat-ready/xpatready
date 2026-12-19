Title: runtime: CS-98d part 1 (R1.98) — submit an LMIA file, record its decision (positions approved ≤ requested), lapse positions on close

Shared contract changed: `api/src/case-close.ts` gains `caseCloseHooks` (additive; see "Deviation").

**What and why.** Item R1.98, row CS-98d, PR 1 of 2 (brief `night/briefs/2026-12-19-2.md`, Lead 21, 19 Dec; decision P-1121: built now, held out of the merge queue until Sun 20 Dec 20:00 IST). CS-98e and CS-98s2 wait on this row. API only, no screen, no migration, no `web/` file.

**As built.**
- **Submit** `POST /api/runtime/cases/:id/corporate/submission` (key `agent/case:submit`), AG-17-36: submitted on (not after the firm's day), application number, portal and our reference (optional), the submitted documents (case documents of the file's people). An LMIA file has no filing until now, so Submit writes the case side's own records: one filing on the principal, a one-filing group and its `filing_record`, in one transaction. The step becomes Submitted. The audit line holds no application number.
  - **Sign-off (AG-17-35, AG17-D46):** submitting without sign-off asks one confirmation (409 `SIGN_OFF_MISSING` with the question; `confirmWithoutSignOff: true` goes ahead), never a CRITICAL. The sign-off record is CS-98s3b's (`corp_sign_off`, not on main), so `signOffOf` reads none yet and every Submit asks.
- **Decision** `POST …/corporate/decision` (key `agent/case:record-decision`), AG-17-39, BR-9, AG-17-85: a `case_decision` row (kind DECISION) on the file's filing, insert-only, idempotent by key.
  - Approved: `positionsApproved` never more than requested (422 `MORE_THAN_REQUESTED`); when fewer, staff list exactly the positions marked Not approved (422 `CHOOSE_NOT_APPROVED`; never picked for them). Approved positions become `APPROVED`, or `WORKER_ASSIGNED` when a worker was named before filing (AG-17 §6.B); Not approved lose their worker. `corp_job.positions_approved` is written.
  - Refused: every Requested position becomes `NOT_APPROVED`, workers unlinked; no positions may be named.
  - Before submission 409 `NOT_SUBMITTED`; a date after the firm's day 422; a second decision 409 `ALREADY_DECIDED`. Two decisions at the same moment: one wins, the other is refused in plain words.
  - The file stays open: a decision is not a close (AG-17 §6.A).
- **Read** `GET …/corporate/decision` (`agent/case:show`): submission, decision, positions and what the file allows now.
- **Withdraw and close** stay the case's own routes (`case-close.ts`, CS-C1a), which write `case.closed` once with reason `WITHDRAWAL` or `DECISION`. Inside their transaction the corporate hook lapses open positions (AG-17-86, AG-17-85): Requested → Not approved (worker unlinked), Approved or Worker assigned → Lapsed; positions linked to a worker's case keep their state (Question 2). The step becomes Closed.
- The firm comes from the session; another firm's file is 404; a file the viewer may not see is 404.

**Deviation from the brief's touch list (never silent).** `api/src/case-close.ts` gains a small registry, `caseCloseHooks` (`onClose`, `ownDecision`), filled by the corporate module at import. Without it, the case's own withdraw and close could not lapse positions in their transaction, and its general decision route would record a decision on an LMIA file without marking positions. With it, that route refuses an LMIA file (409 `USE_LMIA_DECISION`) and the case page's Decision panel offers none (`can.decide` empty). The alternative was a second copy of withdraw and close in `decision.ts`. The reviewer accepted the deviation.

**Checks and results** (this cloud copy, 19 Dec):
- `tsx studio/tests/check_cs98d_lmia_decision.ts 4431 xr_studio_rt_cs98d`: exit 0, 40/40.
- `run-suites.sh --changed` chose every suite (651), because `case-close.ts` is read by the shell's Decision panel. As the skill says, I ran the touched files' suites with `run-suites.sh --only` (18 suites): exit 0 after the census fix. All PASS: `check_cs98d_lmia_decision` 41/41, `check_cs98b_lmia_setup` 49/49, `check_cs98c_recruitment` 55/55, `check_cs98c_reminders` 19/19, `check_csc1_close` 55/0, `check_csc1_count`, `check_csc1s_view`, `check_ag17_offer_generate`, `check_csd6_reads_keep`, `check_csdl1_deadlines`, `check_csdl3_milestones`, `check_csk1_client`, `check_csv1_inputs`, `check_fo2b_corporate`, `check_pf15c_case_limits`, `check_qa621_persona_door_production`, `check_features_registry`. `check_csw3_firm_scope` first failed its census (a new case-side file not listed); `case-delivery/corporate/decision` is now PROVEN (87 files, 73 PROVEN), with its census pair in this PR's check (firm B gets 404 on Submit, the decision and the read): 166/166.
- `npm run typecheck`: no new type errors (15 known). `graph.mjs --check` exit 0. `count-any`: 413, as at the base. eslint 0 on the touched files.

Done when: every acceptance line of the row has a pass and a fail in `tests/check_cs98d_lmia_decision.ts`, split between the two PRs (this PR: 3 of 4 approved, 5 of 4 refused, Withdraw after a decision refused, 403 without `agent/case:record-decision`, `case.closed` once with reason DECISION or WITHDRAWAL; plus Submit with sign-off and the lapse on close); the CS-98b, CS-98c and case close suites still pass; the breaker has no open Must (permissions); a fresh reviewer's Approve is on the full head; CI green after the hold; the Lead reads the diff. Stop after 3 tries on any step.

Mutation: in `decision.ts`, replacing the more-than-requested test (`if (n > requested || n > f.job.positionsRequested)`) with `if (false)` turns `check_cs98d_lmia_decision.ts` red: 39 passed, 2 failed, including "CS-98d fail (approving 5 of 4 → refused): 422 MORE_THAN_REQUESTED …", which then answered CHOOSE_NOT_APPROVED "Choose the -1 positions". The race tests were red at a072cfc1, as the breaker reproduced (12 of 12 runs).

Explainer: an LMIA file can now be submitted and decided. Submit records the date and application number, and asks once if nobody signed off. The decision says how many positions were approved, never more than requested, and staff pick which ones were not. Withdrawing or closing the file marks the positions still open as Not approved or Lapsed.

**On the demo:** API only; no screen until CS-98s2. At :4400 nothing new shows.

**Cost:** US$0. No model call. Live AI off.

**Round 1** (reviewer Changes at a072cfc1: 2 Important, 2 Nit; breaker 1 Must): I1 / M1 (a withdraw at the same moment as a decision or Submit: both succeeded) → fixed in f7885bd (lock before the read; fail tests hold the withdraw 1.5 s and the decision or Submit gets 409 `CASE_CLOSED`); I2 (the general panel offered a decision its route refuses) → fixed (`ownDecision`, tests pass and fail); N1, N2 → fixed; S4 (a future decision date), C1 (upper-case ids), C3 (outcome by name) → fixed with tests; S1, S2, S3, Q1–Q3 → Questions below.

**Round 2** (reviewer Approve at f7885bd6: 1 Nit; breaker: M1 closed, no Must or Should, 3 Coulds): N3 (a check label) → fixed in 646d1aa8; R2-C1 and R2-C2 (ids in another letter case: documents stored as sent, idempotency fingerprint) → fixed (ids lower-cased and de-duplicated as read); R2-C3 (an unsubmitted LMIA file on the general route says "no filing" before USE_LMIA_DECISION; nothing written either way) → left as is.

**Fresh reviewer** (REVIEW.md §6, whole head): Approve at 02814a5a (0 Important, 3 Nit, 1 Pre-existing; journey score 9.4 of 10, API walk). Nits listed, not changed, so the approved code stays as reviewed: N1 the module row calls the hook `beforeDecide` (it is `ownDecision`); N2 "1 positions approved" wording; N3 two refusals proved only by hand (a decision dated before the submission, a document of another file). Pre-existing P1 = Question 4. Commits after 02814a5a are records only (the review files and this body).

**Questions for the tech lead** (each with my recommendation):
0. The hold (P-1121): the body file is pushed after Sun 20 Dec 20:00 IST, so the head moves after the reviewer's Approve by records-only commits. Recommendation: a reviewer line on the final head, reading only the records diff since 02814a5a.
1. Reopening a withdrawn or closed LMIA file leaves its positions Not approved or Lapsed (review Q1, break S2, S3). Recommendation: refuse reopen on an LMIA file whose positions were lapsed, or restore them from the audit line, in a follow-up row; not here.
2. Should a close also end positions linked to a worker's case (CASE_LINKED, WORKING)? Recommendation: leave them to CS-98e, which owns that link (their dated reminders keep working after closing, AG17-D63).
3. Correcting a recorded decision (AG-17-88, AG-7-58) is refused on both routes now. Which row builds it? Recommendation: a small row after CS-98s2.
4. Pre-existing (break S1): the case's own withdraw and close check the firm, not CS-K3 visibility. No seeded role can see it today. Recommendation: a fix row on `case-close.ts`.
5. A refused file never closes by itself yet (AG17-D63; the fresh reviewer's Q4). Recommendation: the after-decision closing, with PR 2's validity clock.
6. Pre-existing: `api/src/MODULE.cases.md` is 41 lines on main, over module-cards' 40 (`module-cards.py tree` fails on main).

Duplicate check: searched branches and open PRs ("CS-98d", "lmia-decision", "corporate-decision", "corporate/decision", "lmia_decision": none; #7832 changes `recruitment.ts` and `check_cs98c_recruitment.ts`, both untouched here), `BACKLOG*.md` (CS-98d only), `main`'s code (no corporate submit or decision; `case_decision` exists and is reused) and `qa/BUGS.md` (QA-474 notes the decision is not built); none.

Docs read: none (no new library API)

Card changed: `api/src/MODULE.cases.rows/CS-98d.md` (api-cases).

Size: about 650 changed lines across 8 files, most of them the check.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPRA46NGj6JVoBYetM
