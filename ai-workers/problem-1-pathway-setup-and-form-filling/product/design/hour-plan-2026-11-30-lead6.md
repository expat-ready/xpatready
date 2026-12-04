# Hour plan to Release 1 Works 78, Lead 6, 30 Nov 17:24 IST

Measured 30 Nov 17:18 IST from qa/CAPABILITIES.md on origin/main: **Works 68, Partial 15, Not built 27 (110)**. Target (P-874): 78 by 1 Dec 20:00 IST. Gap: 10 in 26.5 h.
How a row becomes Works: its last part merges → a journey walk on main is green → qa's verdict PR merges. Measured today: a merge takes a median of 28 min from approval; a walk on main about 30 min; a qa verdict PR about 60-90 min (open, check, records queue).

## Order (finish before start, closest first; P-871)
| # | Row | What is left | Owner | Merge ETA | Works ETA (IST) | Confidence |
|---|---|---|---|---|---|---|
| 1 | R1.55 Withdraw, re-issue, decline | qa verdict PR (j_55 green, run 46405291822) | qa after-merge lane | — | 30 Nov 19:00 | high |
| 2 | R1.58 Trust or operating ledger | qa verdict PR (j_58 green, same run) | qa after-merge lane | — | 30 Nov 19:00 | high |
| 3 | R1.35 Contacts import | #4370 (PF-10b part 2) queued → walk j_35 → verdict | PF-10b lane, qa | 30 Nov 18:30 | 30 Nov 21:00 | medium |
| 4 | R1.79 Firm dashboards and reports | #3864 queued → walk j_79 → verdict (if #3864 is the last part) | R1.79 lane, qa | 30 Nov 19:00 | 30 Nov 22:00 | medium |
| 5 | R1.61 Sign and pay by link | #3633 (money) full run → queue → walk j_61 → verdict | R1.61 lane, qa | 30 Nov 21:00 | 1 Dec 09:00 | medium |
| 6 | R1.111 Client statement and exports | #4403 labelled, `completes-ready` red: fix, queue, walk, verdict | FO-7s5 lane, qa | 1 Dec 10:00 | 1 Dec 13:00 | low-medium |
| 7 | R1.87 Our access to a firm's data | #3675 AUD-3b part 1 (unlabelled) → merge → probe 13/13 → verdict | AUD-3b lane, qa | 1 Dec 11:00 | 1 Dec 14:00 | low-medium |
| 8 | R1.75 Tasks | #4421 queued (part 2a), part 2b after it, then journeys | R1.75 lane | 1 Dec 12:00 (2b) | 1 Dec 17:00 | low |
| 9 | R1.60 Deposit invoice | #3681 (part a1), then a2 and two screen parts (A518) | R1.60 lane | 1 Dec 15:00 | after 1 Dec 20:00 | low |
| 10 | R1.95 Custom fields | #3860 (part 2), #3861 after it | R1.95 lane | 1 Dec 14:00 | 1 Dec 19:00 | low |
| 11 | R1.45 Templates | j_45 green since 26 Nov: qa says why still Partial; a verdict may be all that's left | qa | — | 1 Dec 12:00 | unknown |
Not reachable by 1 Dec 20:00 (outside dependencies or parts with no PR): R1.1, R1.15 (AWS), R1.5 (AWS real pool), R1.3, R1.54, R1.76, R1.98, R1.105, R1.106, and the other Not built rows.

## Forecast
High: 70 by 30 Nov 19:00. Expected: 74-75 by 1 Dec 20:00 (rows 1-7 with their confidence). 78 needs rows 1-10 all landing: **not likely; 3-4 short.** Earliest realistic 78: 2 Dec midday, if rows 8-10 land.

## Hour checkpoints (each Lead check compares, and says "slipped" with the row and the new ETA)
| IST | Works must be | Rows |
|---|---|---|
| 30 Nov 19:00 | 70 | 1, 2 |
| 30 Nov 22:00 | 72 | 3, 4 |
| 1 Dec 09:00 | 73 | 5 |
| 1 Dec 14:00 | 75 | 6, 7 |
| 1 Dec 20:00 | 76-78 | 8, 10, 11 |

## What moves the forecast up
1. The five held enforcement PRs (#4381 #4399 #4397 #4383 #4394): #4383 walks journeys on main by itself after each merge, which removes the walk step from every row above.
2. Lanes doing their own GitHub steps (settings #4439 after the founder's tighter command).
3. qa capacity aimed only at rows 1-11, in this order (P-880).

## Update 17:38 IST (Lead 6)
* R1.35 (#4370) and R1.79 (#3864) merged about 17:1x; walks on main green (run 46412091491 j_35; run 46411730058 j_79). Only the qa verdicts are left. Asked of the qa after-merge lane. ETA Works 30 Nov 20:00.
* **R1.55 slipped:** qa says j_55 W1/W4 used the API, not screens. #4441 (j_55 drives the panels) must merge, then j_55 walks on main. New ETA 30 Nov 22:00.
* **R1.58 slipped out of the window:** qa lists parts missing (FO-7s3a after part 1, FO-7s3b after part 1a, FO-7m). Not by 1 Dec 20:00.
* Checkpoint 19:00 becomes **70 by 20:00** (R1.35, R1.79). Forecast unchanged at 74-75 by 1 Dec 20:00 (R1.58 out, R1.35 and R1.79 in early).

## Update 19:43 IST (Lead 6)
* Merged: #4403 (R1.111 part; j_111 is still to be written by qa), #4374 (R1.45 FO-5p, j_45 green on main, run 46435037024) and #4375 (R1.76 note box, j_76 running).
* #4441 will now carry R1.79, R1.35 (A521), R1.45 and R1.76 under one Reviewer line, which only the founder can post.
* **Checkpoint 70 by 20:00 slipped:** no founder line on #4441 yet. New ETA: about 60-90 min after the founder posts it (queue plus records). If posted by 20:30, Works reaches 72 (R1.79, R1.35, R1.45, R1.76 counted as 4 only if j_76 passes) around 22:00.
