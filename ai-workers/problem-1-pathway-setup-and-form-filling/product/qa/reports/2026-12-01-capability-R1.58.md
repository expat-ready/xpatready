# qa capability R1.58 — 1 Dec 2026

Trust or operating on every payment; per-client ledger; "to move" list. Cloud qa lane (Opus 5.5 medium), for Lead 16. Main **b470b7d37** (contains 854fe38c7, the commit named in the start message). One isolated copy (`qa58`, :4471, `AI_LIVE=off`, started and stopped in the same command); the shared demo was not touched. US$0, no model call.

## Verdict
**Partial, parts missing: FO-7s3b after part 1a and FO-7m. No verdict (P-606); not Works.**
* FO-7s3b after part 1a: Pay from trust on an issued invoice, refund from trust, the To move list and "I moved these" on screen.
* FO-7m: the monthly trust check (MVP-CHECKLIST row 58 names it).

Underneath, all four rules hold. By screens, a person can now **put money into trust** but cannot **take it out** or **move it**.

## Runs (all on b470b7d37, the same copy; logs in `2026-12-01-capability-R1.58/`)
| Run | Result |
|---|---|
| `tests/journeys/j_58.ts`, 1st | 24 PASS, 0 FAIL |
| `tests/journeys/j_58.ts`, 2nd (flakiness) | 24 PASS, 0 FAIL |
| `check_fo7s3a_p2_trust_browser.ts` (trust question, Received into, Download receipt) | 34/34 |
| `check_fo7s3a_p3_trust_requests_browser.ts` (New trust request, Record trust deposit, Cancel) | 33/33 |
| `check_fo7s3b_ledger_browser.ts` (Money › Trust in red, a client's ledger) | 26/26 |

**Recorded walk on GitHub (P-700): not run by this lane.** Dispatching `walks.yml` through the API was refused by this session's permission layer. I ask on the records PR for `/run walks j_58` (or the Lead's dispatch); the run link goes in the row when it lands. The last recorded j_58 walk on main is walks 46405291822 (24/24, 30 Nov, 7d129dff).

## Clause by clause (qa/clauses.tsv)
| # | Clause | Underneath (API, database) | On screen | Mark |
|---|---|---|---|---|
| 1 | Every payment is trust or operating (the database refuses neither) | W1: TRUST deposit and OPERATING cheque kept; the database refuses neither/other | **New:** Received into: Trust on Record payment, and Record trust deposit giving a TRUST receipt (34/34, 33/33) | confirmed |
| 2 | Never below zero through a payment out, a transfer or a move (fail case) | W2-W4: Pay from trust 1,000.01 of 1,000.00, refund +0.01, move to case +0.01, move batch 300.01 of 300.00: all refused, nothing written; the database refuses each written straight | Move to a case only; **no Pay from trust, no refund from trust** on screen | confirmed (underneath) |
| 3 | A hand-recorded reversal is always accepted, may go below zero, red on the shortfall list | W5: reversal to −200.00 accepted; `money_trust_shortfall` and GET trust/shortfall name it | Money › Trust shows −200.00 in red | confirmed |
| 4 | Earned trust money is on "to move" until moved | W4: 300.00 on `money_to_move`, GET /trust/to-move lists it, "I moved these" batch clears it, the trust balance does not change | **No To move page** (routes.tsx; no web call to `trust/to-move`) | not |

## Gate A by screens
The walk now passes **W1** by screens (new since 30 Nov: FO-7s3a parts 2-3) and **stops at W2**: no screen reaches `POST /trust/applications`, `POST /trust/refunds` or `/trust/to-move` (no file under `web/src` calls them). Money › Trust's own line says "Money leaves trust only by Pay from trust on an issued invoice or a refund to the client", and neither action exists on screen yet. That is correct as a rule but promises an action a person cannot find. I log no row while FO-7s3b is still unbuilt; it is part of that part's Done when.

## Against requirements and decisions
The Works wording (P-634, P-653 (2), P-694 ruling) is what was tested. No conflict found. Legal readings: Unconfirmed: no counsel.

## Bugs
None new. Open QA rows on R1.58: none.

## What I could not test
* The recorded GitHub walk (above).
* Headed walk: none. This is a cloud container with no display; the screen steps ran headless through the builders' browser checks and j_58 W5.
* Coverage (c8) and the full suite rerun: not run for one row at medium effort; CI on main is the record (P-85).
* 400/1024 px replays of the new screens beyond what the FO-7s3a checks cover (1440 and 390 px, axe 0 serious, keyboard).

## Questions for the Lead
1. Please dispatch the recorded walk `j_58` on main (or allow this lane's `/run walks j_58` comment) so the row carries a run link. Is the local 24/24 twice acceptable for a Partial in the meantime?
2. j_58's labels still say "part missing: FO-7t part 3" on W4 (merged) and "parts missing: FO-7s3b" on W5 (passes). Should the next j_58 change relabel them, and add W2/W4 screen steps that FAIL today, so the walk shows the gap?

## Suggestions
* Add j_58 screen steps for Pay from trust and To move that fail today (*Needed for the proof*, *Capability*): gate A by screens would then fail visibly on main instead of passing through the API.
