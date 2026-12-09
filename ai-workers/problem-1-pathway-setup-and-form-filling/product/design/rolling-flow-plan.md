# Rolling flow plan (A613): one living page, rewritten at each Lead hand-over

Founder, 9 Dec ~21:5x IST (A613): "think from 2 days ahead … 1 hour, 4 hour, 8 hour, 12 hour, 16, 24". Owner: the current Lead.
**Version 2: Lead 91, 10 Dec 04:3x IST (A614: "reset the goal and where to focus today").** Measured with `flow-constraint.py` (04:35 IST), the GitHub API and `qa/CAPABILITIES.md` on main ed2432eb02. Estimates are marked "est.". Version 1 (Lead 89, 23:4x IST 9 Dec) is in git history.

## Today's goal (10 Dec)
**Release 1 Works 110/110 by 14:00 IST** (est.; Lead 92, 10 Dec 05:0x IST, after P-988). R1.1 is proven on **staging** (P-988, founder "Staging now"): the founder redeploys `xr-deploy-access` (SmokeStaffRead) and creates the `xr/staging/SMOKE_STAFF_TOTP` secret, a staging deploy shows the signed-in smoke step PASS, and qa re-walks R1.1 on staging. PF-PRD1 and the production deploy wait for the founder's monthly cost decision; they are not needed for 110. R1.5 is about 13:30: QA-1060 is built, merged and re-walked, and the founder's device step QA-1059 is done. If the founder's secret steps slip past today, the goal is 109 (R1.5).
Then P-968 lifts. 4 cloud builders run on the shaped rows by 12:30 IST, and the Lead keeps 2 rows ready per area ahead of them (P-800). The cut list draft stays due Fri 11 Dec 20:00 IST.
Why 14:00 and not 12:00: R1.5 still needs one code fix (QA-1060). Its lane can only start at the founder's 08:00 typed turn. Build, review and queue take about 3-4 h est. (approved → merged median is now 21 min, n=17), and the qa walk takes about 1 h more.

## Where we stand (measured, 04:35 IST 10 Dec)
* **Release 1 Works 108/110** (+2 since 23:4x 9 Dec: R1.52 via #6181, R1.3 via #6192). Partial: **R1.1** (founder steps: merge PF-PRD1, `SMOKE_STAFF_TOTP` secret + `SmokeStaffRead` deploy, P-938 deploy order) and **R1.5** (QA-1060 fix + passkey device step QA-1059).
* Merge: 15 batches in 6 h, 3 failed (#5845, #5864, #6041; 20%, bar 10%). Approved → merged median **21 min** (n=17; was 241 min at v1). Labelled → batch: product-alone 13 min, records 6 min. 1.3 merges an hour over the last 3 h (night, 0 builders).
* **Constraint now: failed batches.** #5864 (C8.3-10 and C9.5, from the new seed names) and #6041 (C3.16-5, the client-words label) each broke a protected regression pack that the PR's own checks don't run. Both lanes have pushed fixes (02673ac53b, d5f70765a8) that pass locally; CI is running.
* Build: **0 building lanes since ~23:2x** (Enforcer C16 red). New sessions start only on a founder-typed turn.
* Ready rows shaped (BACKLOG "Ready rows, shaped"): **6**. 4 are cloud: B174 forms, QA-1060 runtime (R1.5), R1.52-F3b runtime, PL-16b screens (after #6041). 2 are Mac evidence: N-LIFT, ADOBE-2a. Desk's count of 8 is 2 more than the table holds; the Lead shapes 2 more by 10:00.
* Stuck checks with known causes: C13 (the after-read matcher ignores author reads, so it needs the founder's tool merge), #6184 (brief-tool ids, founder's label).

## Horizons
| From 04:3x IST 10 Dec | Shape | Build | Merge | Prove | Works (est.) | Bottleneck forecast | Pre-empting action (owner) |
|---|---|---|---|---|---|---|---|
| **+1 h** (05:3x) | 2 more rows (a screens row and a forms row) | lanes fix #6041 and #5864 | #6041, #5864 rejoin the queue on green | none waiting | 108 | failed batches | Lead: read each new batch red at once; send the failed pack to its lane (P-731) |
| **+4 h** (08:3x) | stock 8 rows | **founder's 08:00 turn**: start lanes (QA-1060 first), two standby Leads, /qa after-merge #5845 | #6041, #5864 merged; #6184 (founder) | R1.1 qa re-walk once the founder's steps are done | 108 | founder steps | Desk at 08:00: one message with every founder step, in order |
| **+8 h** (12:3x) | 2 rows per area ahead | QA-1060 in review; 3 more builders on B174, R1.52-F3b, PL-16b | QA-1060 queued | R1.1 Works (~10:00) | **109** | review + queue for QA-1060 | Lead: diff-only re-review; label on the exact head's Approve |
| **+12 h** (16:3x) | cut list rows (R1-RESORT) | 4 builders | first post-P-968 PRs | R1.5 re-walk (~13:30) | **110** (~14:00) | shaping | Lead: shape the next 8 before the first 8 are taken |
| **+16 h** (20:3x) | next 8 rows | 4-5 builders | est. 4-6 product merges | after-merge qa per merge | 110 | review time | Lead: 5th lane only if failed batches < 10% |
| **+24 h** (04:3x 11 Dec) | new-scope rows (P-967/P-969) | night: standby lanes on shaped rows | records + product | qa per new Partial (P-880) | 110 + new | founder-typed starts at night | Lead: start enough lanes at the founder's evening turn to run the night |
| **+48 h** (04:3x 12 Dec) | 2-day stock (P-800); cut list draft done Fri 20:00 | steady | steady | steady | — | proving new rows | Lead: one qa lane per new Partial |

## Beyond the 110: production look and the enlarged scope
* #5907 triage: 1,106 of 1,668 Musts have no row. Re-forecast and cut list due **Mon 14 Dec 11:00 IST**; draft by **Fri 11 Dec 20:00 IST** (R1-RESORT, P-967, P-969). Shape the top rows of what stays at 8 a day from Sat 12 Dec.
* Production look: PL-16 (#6041) closes the client-words step; PL-16b (`options[0]` suites) and PL-16c (Preview's `sets.sqr.fromDocuments` line, `check_c41_questionnaire_roles.ts:39-41`) follow; PL-3b (#6103).

## How this page stays true
Each Lead hand-over rewrites the "Where we stand" numbers from `flow-constraint.py` and moves the horizons forward. A horizon that turns out wrong gets one line under it saying why.
