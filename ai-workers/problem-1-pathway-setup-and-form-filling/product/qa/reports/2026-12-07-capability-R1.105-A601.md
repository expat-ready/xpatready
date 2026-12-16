# qa capability R1.105 — 7 Dec 2026: re-score on A601's narrowed text

**Run.** Asked by Lead 44 after the ruling **A601**: clause 3's 90-day close follows P-916 to R1.22-later. I took the ruling's wording from the Lead's message; A601 is not in `DECISIONS.md` on main. Cloud qa, Opus 5.5 medium. Live AI off, US$0. No workflow dispatched. Main: **bc0cb3d2a** (origin/main's head, #5565's merge). Each walk and suite ran on its own fresh isolated copy. Never :4400.

**Done when, narrowed (applied in `qa/CAPABILITIES.md`).** Each record kind has a keep period; deleting inside it refused; a leaving firm is read-only, exported, never deleted early. The close at 90 days is R1.22-later (P-916, A601).

## Verdict
**Partial (Works held for P-339 only). All 3 clauses are confirmed on screen and underneath** (was 1 of 3).
* No GitHub run has walked the new j_105 on main yet.
* This PR's body (in `qa/pr-body/`) carries `Completes: R1.105`. When it merges, item-proof and walks run j_105 on main on GitHub's runners. qa then reads that result and moves the row to Works.

## Which of the Lead's three still block Works
| Part | Blocks Works? | Why |
|---|---|---|
| **QA-801** (W2's deleter callers) | **No: closed this round** | It was a bug in the journey, not a missing app part. W2 probed two routes nobody built. W2 now drives PF-21d's real erasure (merged): approve, then the daily job on day 7. The person's activity-log lines are **KEPT** by their 7-year floor, the step says so in words ("front-office: KEPT — Kept (kept by a floor): activity log lines (7 years) 1"), the request ends **HELD** (never COMPLETED) and every line stays. |
| **PF-11c part 2** (the purge) | **No** | It is the 90-day close, R1.22-later by A601. j_105 prints W5's close as HELD (not walked, not scored). AUD-2c drops out with it. |
| **PF-11x** (the case side of the export) | **No: on main** | `case-firm-export.ts` and its MODULE row are on main. `check_pf11_firm_export` is 82/82 (71 on 5 Dec). The firm's download on hold still answers 201, READY, a zip (j_105 W4). |

**Only P-339 remains.** That is a GitHub item-proof or walks run of j_105 on main, which this PR's merge starts.

## Clauses
| # | Clause | Status | Evidence |
|---|---|---|---|
| 1 | Each record kind has a keep period | confirmed | W1: every class with years and a source; the College's rule cited with "Unconfirmed: no counsel"; the Owner saves (a reason below 6 years); Case Officer 403, no session 401; one audit line. |
| 2 | deleting inside it refused | confirmed | W2: an activity-log line cannot be deleted even by the app's database role ("audit lines are never changed or deleted"). The app's deleter (PF-21d) keeps the floor records, as in the table above. |
| 3 | a leaving firm is read-only, exported, never deleted early | confirmed | W3: on hold, writes and non-billing reads get 402 in words; Plan and billing says "kept until …". W4: download 201 → READY → zip, offered on screen. W5: day 30 keeps every row; past day 90 the firm is not deleted and its rows are kept. |

**How to read clause 2.** PF-21d anonymises the person (the step's "Cleared: person 1"). That is the erasure the law asks for. What sits inside a keep period (the activity log, money rows) is refused deletion and stays. That is how W2 reads "deleting inside it refused" (SA-11-16 (c), SA-11-28). Unconfirmed: no counsel.

## Journey changes (qa's own, `tests/journeys/j_105.ts`)
* **W2** is rewritten to drive PF-21d, as j_85 W5 does: the daily job's `Erasure.run` is called in-process on day 7 on a fake clock, with the app's own front-office eraser, the real hold adapter and the walled client. Its 07:40 Toronto schedule is not proven here.
* **W5:** the close step is now a HELD line. A new step checks that past day 90 the firm is still not deleted and keeps its rows.
* **W4's label:** "missing: PF-11s" is gone.
* **Copy start line:** `PLATFORM_SYSTEM_IDENTITY=local` is added (our console's session for the erasure request).

## Evidence (`2026-12-07-capability-R1.105-A601-run/`)
| What | Result |
|---|---|
| j_105 before the change (main as it was) | 20/22: W2 (QA-801), W5 close (`j105_before.txt`) |
| `walk.mjs j_105`, walk 1 (headless) | 22/22, 1 HELD (`j105_walk1.txt`) |
| `HEADED=1 xvfb-run walk.mjs j_105`, walk 2 (headed) | 22/22, 1 HELD (`j105_walk2_headed.txt`) |
| check_aud5_keep_periods | 57/57 ×2 |
| check_pf11_firm_export | 82/82 ×2 |
| check_pf21d_fo_eraser | 84/84 ×2 |
| `item-proof.mjs plan R1.105` | journey tests/journeys/j_105.ts, exists |
| `clauses.py check` | 0 problems |

## Bugs: 0 new · QA-801 closed (`history/qa-bugs-closed-2026-12-07-r1105.md`)

## Not tested
No walk on the shared demo. No live Stripe call (the hold is written as Stripe's webhook would). The erasure job's real schedule. The 90-day close itself (R1.22-later).

## Questions for the tech lead
1. A601 is not in `DECISIONS.md` on main. Will it be added as a P- row (the private records hold A-numbers)? The row cites "P-916, A601" meanwhile.
2. W2 reads "deleting inside it refused" as "the floor records are kept and the request ends HELD", while the person's name is cleared. Is that the reading you want? Recommendation: yes; it matches SA-11-16 (c) and SA-11-28.
