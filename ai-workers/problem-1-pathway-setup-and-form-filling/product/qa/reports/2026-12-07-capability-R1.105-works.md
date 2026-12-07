# qa capability R1.105 (works) — 7 Dec 2026: after #5609 (PF-11c part 2)

**Run.** Lead 49 (through Founder desk 3) parked R1.105 until #5609 merged and j_105 was green on main. #5609 merged at 17:41 IST as **5c16542363**. Main's head at this round: **fb6e4d0186**. Cloud qa, Opus 5.5 medium. Live AI off, US$0. No workflow dispatched by this lane.

**Done when** (the A601 text, unchanged): each record kind has a keep period; deleting inside it refused; a leaving firm is read-only, exported, never deleted early. The close at 90 days is R1.22-later (P-916, A601).

## Verdict
**R1.105 Partial → Works.** All 3 clauses are confirmed, on GitHub's runners on main and on fresh isolated copies here.

**P-339:**
* walks run [47817495824](https://github.com/expat-ready/xpatready/actions/runs/47817495824) on main 5c16542363 (#5609's merge), job `walk j_105`: **22 PASS, 0 FAIL, 1 HELD** (read from the job log).
* Earlier, item-proof [47771399208](https://github.com/expat-ready/xpatready/actions/runs/47771399208) on 6cc691a427 (#5578's merge): `prove (R1.105)` success.
* Item-proof on #5609's merge (47817495870) skipped `prove`: #5609's body has no `Completes:` line. The walks run is the proof.

## Clauses
| # | Clause | Status | On main (GitHub walk 47817495824) |
|---|---|---|---|
| 1 | Each record kind has a keep period | confirmed | W1: every class has years and a source; the College's rule is cited, "Unconfirmed: no counsel"; 401 with no session; 4 years with no reason is refused on its field; Case Officer 403; the Owner saves 8 years, with one audit line. |
| 2 | deleting inside it refused | confirmed | W2: an activity-log line cannot be deleted by the app's database role. PF-21d's erasure (approve, then the daily job on day 7) keeps the person's activity-log lines by their 7-year floor; the request ends HELD and the lines stay. |
| 3 | a leaving firm is read-only, exported, never deleted early | confirmed | W3: Plan and billing says "kept until 5 Feb 2027"; a write and a Leads read each get 402 in words. W4: 201 → READY → a 45,990-byte zip, and the download is offered on screen. W5: day 30 keeps every row; past day 90 the firm is still PAYMENT_HOLD with its rows. W6: 400, 1024 and 1440 px, no sideways scroll, axe clean. |

## Evidence (`2026-12-07-capability-R1.105-works-run/`)
| What | Result |
|---|---|
| GitHub walks 47817495824 on 5c16542363, j_105 | 22/22, 1 HELD |
| `walk.mjs j_105` here on fb6e4d0186, walk 1 | 22/22, 1 HELD (`j105_walk1.txt`) |
| `walk.mjs j_105` here on fb6e4d0186, walk 2 | 22/22, 1 HELD (`j105_walk2.txt`) |
| `clauses.py check` | 0 problems |

## What #5609 changes for this row
* #5609 builds the purge (PF-11c part 2) and touches no journey.
* j_105's W5 close stays HELD under A601: the close is R1.22-later for R1.105.
* One W5 label is now out of date: "past day 90 the firm is still not deleted while its close is not built". The purge is built now. A copy has no archive bucket (CLOSURE_ARCHIVE unset, AUD-2c), so the close still cannot run there and the step's check still holds. The label is fixed when the close is walked (R1.22-later).

## Bugs: 0 new

## Not tested
No shared demo. The close itself (R1.22-later). The erasure job's 07:40 Toronto schedule.

## Questions for the tech lead
1. The close is now built (#5609). Should j_105 walk it (archive first, then purge) as part of R1.22-later's row? Recommendation: in that row's journey, not R1.105's.
