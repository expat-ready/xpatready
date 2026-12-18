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

## 6. The forecast with tonight's lanes (20:37 IST) and the Sat 20:00 cut (P-1119)

Two runs of `tools/forecast.py` on facts read at 20:27 IST. **As the tool stands** (F-20261218T1457Z): Film 1 P50 Sun 20 Dec 07:37, P90 Sun 20 Dec 18:11; Release 1 P50 Tue 22 Dec 23:37, P90 Wed 23 Dec 14:09. **Adjusted** (F-20261218T1506Z, `night/forecast-adjust-2026-12-18.py.txt`; not written to `state/forecast.json`):

| | P50 | P90 |
|---|---|---|
| Film 1 rows done | Sat 19 Dec 15:23 IST | Sat 19 Dec 19:21 IST |
| Release 1 rows done | Sun 20 Dec 21:53 IST | Mon 21 Dec 05:44 IST |
| Film 1 at Sat 08:00: pull requests merged | 24 of 31 | 22 of 31 |
| Film 1 at Sat 08:00: bug retests done | 21 of 54 | not computed |

**What the adjustment changes, and why:** two retest lanes (the tool's file says one); 16 bugs already retested tonight or today are not retested twice (#7784, #7791, #7756); READINESS-STATE and ELIG-OFF-CASE counted; UI-3b and UI-8b counted as building; the real order of the shell parts; #7747 and #7546 left out of Film 1; no lane that has not started begins before Sat 09:00.

**What it does not know:** red checks, conflicts, a batch that fails, an idle lane, the founder's look and the filming itself. Nothing merged from 19:58 to 20:37, so treat the dates as the good case until the first batches land. P90 for "merged by 08:00" is per pull request, not all 22 together.

**What limits Film 1:** the retests (13.5 h on two lanes) and the bug clusters that have no lane yet: C, I (two parts), K, L, AD2, AM. Leaving shell parts out does not move the date: without any shell part the P50 is the same, Sat 15:23. The cut protects the film from an unfinished screen, not from the clock.

### Shell parts against the cut
| Part | Merge P50 | Merge P90 | Expected |
|---|---|---|---|
| UI-4a #7730 | Fri 21:23 | Fri 21:43 | makes it |
| UI-8 #7679 | Fri 22:22 | Fri 23:12 | makes it |
| UI-1b #7785 | Fri 23:32 | Sat 01:27 | makes it |
| UI-10 #7779 | Sat 00:17 | Sat 02:15 | makes it |
| UI-5 #7793 | Sat 00:47 | Sat 03:08 | makes it |
| UI-7 #7764 | Sat 01:25 | Sat 03:22 | makes it |
| UI-8b | Sat 01:36 | Sat 03:39 | makes it |
| UI-A2 #7763 | Sat 01:16 | Sat 03:41 | makes it |
| UI-2 #7677 | Fri 23:59 | Sat 05:34 | makes it |
| UI-3b | Sat 01:38 | Sat 07:31 | makes it |
| UI-9 #7732 | Sat 02:01 | Sat 07:39 | **at risk** in the Lead's judgement: in conflict with main, its lane is on the previous account, and a load-time budget is unproven |
| UI-4b #7786 | Sat 03:22 | Sat 11:15 | makes it |
| UI-3a #7789 | Sat 06:45 | Sat 16:24 | **at risk**: last in the chain, 3.6 h of margin |

The tool expects none to miss. If any does, the Lead expects UI-3a first, then UI-9.

### No half-changed screen on film
* Safe to leave out alone (the old state is whole): UI-3a (the menu entries stay where they are), UI-9 (the case page keeps its one long page), UI-4b, UI-10, UI-7, UI-A2, UI-1b.
* **Pairs.** UI-3b with UI-2: without it Leads, Prospects and Bookings keep the old frame beside the new one. UI-8b with UI-8: without it the other panels look different from Open a case. UI-5 with the new look: without it Home and Leads look older than the pages beside them.
* If half of a pair misses: at Sat 18:00 the Lead tells the desk, with one recommendation: keep the film off the old half where the script allows it, else revert the first half. Nothing merges to a filmed screen after Sat 20:00 except a fix for a Blocker or Major.
* Right after Sat 20:00: night row 9 (the investor-eyes sweep) walks every filmed screen at 1440 and 390 px and names any mixed look.
