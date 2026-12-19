# Retail golden journeys still to prove: the order (Lead 21, 19 Dec 2026, 07:17 IST)

Rule: P-1100, every step through the screens. Source: `qa/reports/2026-12-19-qa-gj-rescore-a-1219.md` (PR https://github.com/expat-ready/xpatready/pull/7864). Sizes are the Lead's estimates in lane-days.

| Order | Journey | What is missing | Size | Where |
|---|---|---|---|---|
| 0, today | Strict check of GJ5, GJ12, then GJ9, GJ11 | reading and runs only; the open re-score lane does it, no new lane | 1 | cloud copies |
| 1, Sun night | **GJ3 part A: the support visit screen (PF-6sb)** | no screen exists; permissions code, so a breaker and the Lead's full read | 2 | app code |
| 1, Sun night | **GJ13** staff off-boarding | the check's set-up only: invite through Team, add the tasks and the lead by screens | 0.5 | test; then one real refused sign-in on staging |
| 1, Sun night | **GJ1** launch Canada | submit, tick, approve and release by clicks; publisher invited by screens; the sign-up refusal | 1 | tests |
| 1, Sun night | **GJ10** client portal | email, invite, activation, agreement and card set-up by screens | 1.5 | test; then real mail, signature and test card on staging (needs SE-5b's program) |
| 2, Mon | **GJ2** sell and bill | checkout, tax invoice and seat limit (the Maple walk may prove these); failed payment, hold and recovery with a throwaway firm and Stripe's test clock | 1.5 | keyed walk or staging |
| 2, after part A | **GJ3 part B** | Connect card payments by screen; the support visit walked read-only | 1 | keyed walk, staging |

Total about 8.5 lane-days; the longest chain is GJ3, 3 days plus review and qa. NO-TRIGGER-OFF-SQL and HUMAN-ONBOARDING-JOURNEY are the rows these belong to; no new rows are needed except PF-6sb's start.

**Date:** all five of part 1 failed the strict check, so the four still to be checked will probably need work too. Plan **Tue 29 Dec**, commit **Thu 31 Dec** for all 14. Sat 26 Dec holds only if the strict check of GJ5, 9, 11 and 12 finds nothing large; known tonight.

## Update 07:56 IST, after the strict check of GJ5, 9, 11 and 12 (https://github.com/expat-ready/xpatready/pull/7870)
None of the four is proven. Each is test work, with no missing screen. Rulings: GJ5 claims recording a milestone, not the staff "Tell the client" update; GJ9 may keep one labelled attacker helper; GJ12 needs one small app row (the demo clock reaches the chase job).

| Journey | Size (lane-days, Lead's estimate) |
|---|---|
| GJ5 | 1.5 |
| GJ9 | 1.5 |
| GJ11 | 1.5 |
| GJ12, with the clock row | 1.5 |

* Left in all: about 13.5 lane-days (7.5 from the table at the top, 6 here). The longest chain is still GJ3: 3 days, plus review and the final check.
* **Started today:** GJ13, then GJ1, in the open journey lane (briefs 5 and 6). GJ10 waits for the founder's start (brief 7).
* **Dates hold: plan Tue 29 Dec, commit Thu 31 Dec**, if three lanes work on journeys from Monday. With two lanes it is about Sun 3 Jan.
* Layout risk: GJ13 low to medium (the case's Team panel, Leads), GJ1 low (our console and the configurator), GJ10 medium (the client page). So every PR opens only after tonight's 20:00 cut and is re-run on the new layout.

## Update 08:21 IST: three more lanes, and one release order
GJ13, GJ1 and GJ10 run since about 08:16 IST. Briefs for GJ12 (without the chase), GJ11 and GJ9: `night/briefs/2026-12-19-9.md`, `-10.md`, `-11.md`. GJ5 follows GJ12 and GJ11, because it uses their steps.

**No journey PR opens by the clock.** Lead 21 releases each lane by message, two at a time, because a merged test file redeploys staging and the queue tests two batches at a time:
1. Today to 20:00: the layout PRs (UI-3b, UI-4b, UI-10, UI-3a, UI-9) and the two nightly fixes.
2. Then SE-5b (the Visitor visa program) and the corporate switch (merged by Sun 12:00, or after Monday's film take).
3. Then GJ13 with GJ1; GJ10 with GJ12; GJ11 with GJ9.
4. Nothing merges that redeploys staging from Sun 14:00 to 22:00 IST, except a fix for the showcase.

## Added 09:14 IST, 19 Dec: one step before each release
A PR whose only new file is a check under `studio/tests/` can merge with no suite run (`change-kind.sh` calls it "records"; GJ12 and GJ13 are such PRs today). Until that is fixed (`night/briefs/2026-12-19-15.md`), each journey lane, after merging main and before its Approve, runs its own check twice and `check_launch_options.ts` once on that head, and pastes the result lines in the PR body. The Lead releases no journey PR without them.
