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
