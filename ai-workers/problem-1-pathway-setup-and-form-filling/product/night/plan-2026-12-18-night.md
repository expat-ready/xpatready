# Plan for the night, 18 Dec 20:00 to 19 Dec 08:00 IST (Lead 21)

Asked for by Founder desk 7, 20:02 IST. Times are the Lead's targets, not forecasts; the forecast is F-20261218T1302Z (below).

## 1. Start while the founder is awake (nothing can start after he sleeps)
| Order | Row | What | Starts work |
|---|---|---|---|
| with the desk now | 15, 1, 12, 6 | READINESS-STATE, CL-A, QA-SWEEP-FILMRUN, QA-SWEEP-ROLES | at once |
| 1 | 21 | UI-2 (#7677), then UI-3b | at once |
| 2 | 19 | UI-1b, crumbs in the page header | at once |
| 3 | 20 | UI-4b, then UI-3a (header, user menu) | prepares; wires after UI-1b, UI-2 and UI-4a merge |
| 4 | 22 | UI-5, Home and Leads (mostly built) | at once |
| 5 | 18 | second Film 1 retest lane | at once |
| 6 | 23 | UI-8b, the other panels | after #7679 merges |
| 7 | 16 | ELIG-OFF-CASE | after #7679 merges |
| 8 | 5 | CL-AD2, sign-up verify page | at once |
| 9 | 4 | CL-L, case and person names | at once; case header after UI-9 |
| 10 | 14 | PR-TIDY: main into #7756 and #7635 | at once |

Not tonight: 2 (CL-C) and 3 (CL-K) wait behind UI-4b and UI-9; 7, 8, 9, 10, 11 would test screens that change on Saturday (row 9 belongs after the shell); 17 is a standby. If fewer starts are possible, keep the order above.

Rows 21 to 23 were offered to the idle UI-1a, UI-6 and UI-8 lanes; they declined, because their briefs allow only their own branch. Running: UI-10; UI-7 (#7764, then UI-A2 #7763); QA-AFTER-MERGE round 6; UI-9 on the previous account (reached by comments on #7732).

## 2. Merge order
1. #7679 and #7715 (in their batches at 20:04).
2. #7680 and #7682: before the nightly, whose cron is 01:53 IST.
3. #7736, #7741, #7748, #7749, #7751, #7753; #7730 (UI-4a) with them.
4. UI-2 (#7677), UI-7 (#7764), UI-A2 (#7763), UI-1b, then READINESS-STATE, CL-A, UI-10, UI-5 as each is approved.
5. UI-9 (#7732) after #7679; then ELIG-OFF-CASE, then UI-8b.
6. UI-4b after UI-1b, UI-2 and UI-4a. UI-3a and CL-C on Saturday.
The PIPE-BATCH pull request is separate and takes its own queue. Held: #7747 until after the final take. Not merged by night: #7635 (the founder's merge), #7700 (conflict with main), #7667 (no deploy before the Lead reads its whole difference).

## 3. By the hour (targets)
| IST | Expected |
|---|---|
| 20:00 to 22:00 | step 1 merged; step 3 entering as slots free; the lanes in section 1 started; bug count at 21:00 |
| 22:00 to 01:30 | step 2 merged before 01:53; step 3 mostly merged; UI-2 queued by 00:30 |
| 01:30 to 04:00 | UI-5 by 02:00; UI-1b and UI-8b queued by 04:00; UI-9 wired |
| 04:00 to 08:00 | UI-4b building; ELIG-OFF-CASE in review; the retests follow the merges; the nightly's result if GitHub started it |

Capacity: 8 product slots, 2 check places, 5 merges an hour at the recent best (18:00 to 20:00) and about 3 an hour over the last 24 hours. About 14 to 18 pull requests are ready or due, so retests and the serial shell chain limit us more than the queue.

## 4. Film 1 at 08:00 if this holds
* If rows 19 to 22 start tonight, merged: the six finish-list pull requests, #7679, UI-4a, and most of UI-2, UI-7, UI-A2, UI-1b and UI-5. READINESS-STATE in the queue or merged.
* Not merged: UI-4b, UI-3a, UI-3b, probably UI-9, UI-10 and UI-8b; CL-C, CL-K; the case-header part of CL-L; ELIG-OFF-CASE.
* Open Majors: 7 now. QA-1340 and QA-1341 are retest only, QA-1420 and QA-1421 close after #7741 and #7736. QA-1072 and QA-1363 depend on their retests. QA-1059 needs a passkey proof on staging and stays open.
* FILM-1-READY line 6 (a green nightly) is unlikely by 08:00: GitHub started the last six nightlies between 05:11 and 20:29 IST, and all six failed.
* The final take is Mon 21 Dec. The forecast's 90% date for the Film 1 rows is after the cut-off (Sun 20 Dec 14:00), so Film 1 is at risk, and Saturday's UI-4b, UI-3a and UI-9 decide it.

## 5. Figures for the Release 1 tracker (main 05a5c7bc13, 20:01 IST)
| Figure | Value | Source |
|---|---|---|
| Capabilities that Work | 110 of 110 in the register; 109 counted, because R1.98 is reopened | `qa/CAPABILITIES.md`; `STATE.md` (R1.98-REOPEN) |
| Open bugs | 232: 0 Blocker, 0 Critical, 7 Major, 225 Minor | `qa/BUGS.md` |
| Film 1 rows | 33 rows in the plan (17 pull requests, 9 bug clusters, 6 shell parts, 1 retest group), carrying 69 bugs; 67 of those are still open on main (QA-1342 and QA-1343 closed) | `state/plan.json` (18:32 IST) against `qa/BUGS.md` |
| Film 1 date | 50%: Sun 20 Dec 05:02 · 90%: Sun 20 Dec 15:31 | `state/forecast.json`, F-20261218T1302Z |
| Release 1 date | 50%: Tue 22 Dec 22:32 · 90%: Wed 23 Dec 13:07 | the same |
| Largest lever | one more qa retest lane: 16.7 h sooner for Film 1, 49.7 h for Release 1 | `state/forecast.md` |

The forecast is from 18:32 IST and more than two hours old after 20:32: refresh it before quoting a date to the founder. It does not count READINESS-STATE or ELIG-OFF-CASE, and it reads QA-1345 and QA-509 as retest only. OR-Tools is not installed on this Mac, so the Lead could not re-run it.
