# Rolling flow plan (A613): one living page, rewritten at each Lead hand-over

Founder, 9 Dec ~21:5x IST (A613): "think from 2 days ahead … 1 hour, 4 hour, 8 hour, 12 hour, 16, 24". Owner: the current Lead.
**Version 1: Lead 89, 9 Dec 23:4x IST.** Measured from today's pipeline (`flow-constraint.py` 23:28 IST, the GitHub API, `qa/CAPABILITIES.md`); estimates are marked "est.".

## Where we stand (measured, 23:28 IST)
* **Release 1 Works 106/110.** Partial: R1.1, R1.3, R1.5, R1.52. **P-968 holds every new product row until those four are Works.**
* Merge: 21 batches in 6 h, median batch 15 min, 2 failed (#5852, #6062, both since merged). 5.3 merges an hour (last 3 h). Labelled → batch: product 11 min, records 6 min. **Approved → merged median 241 min** (n=14): the slow step is before the label (reviews, CI on the PR, drafts waiting for a Ready click).
* Build: 1 building lane (Enforcer C16 red: under 5). Tonight's builder runs: forms (US$1.45) and evidence (US$0.84) built nothing, because **no shaped ready row** was in their area; screens resumed #6103.
* Open PRs: 22. In the queue: #5845, #6158, #6181. Checks running: #6041, #5864. Drafts idle over 9 h: #6011, #6112, #6141, #6103 and six from 7 Dec.

## Today's bottleneck: SHAPING (and four founder steps)
Merging is not the problem (15-min batches). Proving is not either (qa lanes run each Partial item, P-880). The pipe runs dry because:
1. P-968 lets nothing new start until the four Partials are Works, and two of them wait on the founder.
2. When P-968 lifts, there is no stock of ready rows (Done when + test + stop rule + dup check) for the four builder areas.

## Horizons
| From 23:4x IST 9 Dec | Shape | Build | Merge | Prove | Works (est.) | Bottleneck forecast | Pre-empting action (owner) |
|---|---|---|---|---|---|---|---|
| **+1 h** (00:4x) | Lead shapes forms rows B166, B174, B185, B188 (Done when, test, stop after 3) | #6103 PL-3b waits for its review (#6171 now on main) | #6181 R1.52, #5845 CS-98a, #6158 party wall | R1.3 lane starts its re-walk when #6158 merges | **107** (R1.52) | the queue (3 PRs, 15 min each) | Lead: watch #6158's CI; a red part is re-run alone (P-371) |
| **+4 h** (03:4x) | 2 rows a builder area ready (8 rows), as data: Owners, then Next | screens: #6103's reviewer and breaker (foreground) | #6041 PL-16; #5864 IR-2b if green | R1.3 re-walk done | **108** (R1.3) | shaping | Lead: shape; Desk: wake idle lanes (#6011, #6141 qa rounds) |
| **+8 h** (07:4x) | PL-16b (five suites, `options[0]`) shaped | builders idle by P-968 (nothing new) | records only | none waiting | 108 | **founder steps** | Desk at 08:00 IST: the founder's 4 steps, one message (R1.1: merge PF-PRD1, SMOKE_STAFF_TOTP secret, P-938 deploy order; R1.5: passkey device step QA-1059) |
| **+12 h** (11:4x) | cut list start (#5907) | **P-968 lifts** if both are Works → 4 builders start from the 8 shaped rows | first new rows' PRs | R1.1, R1.5 qa re-walks | **110** | shaping (8 rows last ~1 day) | Lead: shape the next 8 before the first 8 are taken |
| **+16 h** (15:4x) | next 8 rows (2nd day's stock, P-800) | 4 builders | first new PRs, est. 4 h approved → merged | after-merge qa | 110 | review time (241 min median) | Lead: diff-only re-review (P-277); label on Approve at once |
| **+24 h** (23:4x 10 Dec) | new-scope rows from the cut list (R1-RESORT, P-967/P-969) | 4-5 builders | est. 6-8 product merges a day | qa on each Works item | 110 + new rows | build throughput (1 row a lane) | Lead: add a 5th lane if batch failures < 10% and approved → merged < 1 h |
| **+48 h** (23:4x 11 Dec) | 2-day stock held (P-800) | steady | steady | steady | — | proving (new rows need qa walks) | Lead: one qa lane per new Partial (P-880) |

## Beyond the 110: production look and the enlarged scope
* #5907 triage: 1,106 of 1,668 Musts have no row. Re-forecast and cut list due **Mon 14 Dec 11:00 IST**. Plan: R1-RESORT (P-967, P-969) re-sorts the 8 Dec triage with Kind and AI-overlap columns. Draft cut list by **Fri 11 Dec 20:00 IST**; shape the top rows of what stays at 8 a day from Sat 12 Dec.
* Production look: PL-1 … PL-19 track (P-944). Open: PL-3b (#6103), PL-16 (#6041), then PL-16b.

## How this page stays true
Each Lead hand-over rewrites the "Where we stand" numbers from `flow-constraint.py` and moves the horizons forward. A horizon that turns out wrong gets one line under it saying why.
