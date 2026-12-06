# qa capability R1.22 · R1.105 — 5 Dec 2026 (round 1 of the PF-11 watch)

**Run.** Mode `capability`, started by the desk for Lead 32 (6 Dec IST). Cloud qa, Opus 5.5 medium. Live AI off, fake rail, US$0. Main tested: **5b02ea8fa**. Isolated copies only (qa122 :4475, qa122b :4476), each started and stopped in one command, `PLATFORM_IDENTITY=local`. Never :4400. Done when narrowed by **P-916** for R1.22 (applied in `qa/CAPABILITIES.md` this round).

## Verdict
| Row | Verdict | Why |
|---|---|---|
| R1.22 | **Not built → Partial; parts missing PF-11 part 2b (#5220's branch, not merged), PF-11x (case side, added 6 Dec), PF-11s (#5221), PF-5s-p3 (QA-886's banner, added 6 Dec).** No verdict (P-606) | The hold, the cancel and the API download are on main. Clause 2 is confirmed. 1 of 4 clauses (25%). |
| R1.105 | **Partial (unchanged).** Parts missing: PF-11s, PF-11 part 2b, PF-11c part 2, AUD-2c, and QA-801's deleter callers. No verdict | j_105 19/22 twice, the same three FAIL as on 3 Dec. No regression. 1 of 3 clauses. |

## R1.22 against the P-916 narrowing: what is left
| # | Clause (narrowed) | Status | What is left |
|---|---|---|---|
| 1 | A failed test payment puts the firm on read-only hold with a banner | not | Underneath it works: past_due → Overdue (the firm stays Active); paused/unpaid → PAYMENT_HOLD; every non-billing route returns 402 in words. **No on-hold banner off Plan and billing (QA-886, Major, screens).** Home on hold shows only "Could not load what needs you." `unpaid → hold` is mapped (webhook.ts:40) but has no named test (only `paused` has one). |
| 2 | cancel keeps use to the period end ("then closes" → R1.22-later) | **confirmed** | — An Active firm set to cancel shows "Cancels on 25 Dec 2026", stays Active, and gets one line and one email per cancel. Undo and re-cancel are handled. |
| 3 | the Owner of a firm on hold or cancelling downloads its full data | not | **PF-11 part 2b** (client money's sections; today only the platform and front office sections are in the zip) and **PF-11s** (Settings → Export and the hold page's Download your data; today nothing on screen offers it). The API works on hold: 201 → READY → zip. |
| 4 | every change audited | not | The hold, cancel and export lines are written (check_pf5 "each change has its audit line", R1.91-3 lines, platform.firm_export.ready). This clause is scored once 1 and 3 are, because the screen download's history is part of it. |

## Evidence (`2026-12-05-qaR122/`)
| What | Result |
|---|---|
| j_105 | **19/22 twice** (`j105_run{1,2}.txt`). FAIL: W2 (QA-801), W4 screen (PF-11s), W5 close (AUD-2c, PF-11c part 2). W4 API: 201, READY, a zip. |
| check_pf11_firm_export | 71/71 |
| check_pf5_signup_billing | 107/107 twice |
| check_pf5_exit_clock | 34/34 twice |
| check_pf16_billing_emails | 42/42 twice |
| check_pf16_billing_rules | 58/58 twice |
| check_pf5s2_billing_browser | 55/55 twice |
| check_pf16_banner_browser | 29/29 twice (the trial banner; on hold it answers show:false, as designed) |
| **tests/qa/check_r122_hold_banner.ts (new)** | 1/2 twice: FAIL on /home (no hold words), PASS on /tasks (only through its error box). Screenshots `hold-home.png`, `hold-tasks.png` (local, gitignored). |

**A setup fault, not an app fault.** The first j_105 run gave W4 FAILED (`no model FoAssessmentShare`). `lane.sh bind` had left the copy on an old qa branch mid-merge, so the Prisma client was stale. After resetting to main, regenerating the client and rebuilding web: READY. No bug row.

## Bugs: 1 new · 0 Blocker · 0 Critical · 1 Major · 0 Minor
* **QA-886** Gap · Major · R1.22 clause 1: no on-hold banner off Plan and billing (screens; PF-5s challenge put the app-wide banner in part 3).

## Not tested
No headed walk or shared demo (cloud). No c8, graph or full suites (capability mode). No GitHub walks run (a cloud lane asks the Lead). R1.22 clause 1's real "failed test payment" through Stripe test mode (no key, US$0); scored on the fake's events.

## Re-walk plan (after each PF-11 merge)
* After **PF-11 part 2b** merges: j_105 W4 API plus a zip read for `client-money/*.csv` → clause 3's data half.
* After **PF-11s** merges: j_105 W4 screen, and the PF-11s walk (Owner requests → Queued → Ready → download → history Downloaded; Admin sees no button) → clause 3 and clause 4.
* After the QA-886 fix: `check_r122_hold_banner` → clause 1.

## Questions for the tech lead
1. P-916 moves "closed at 90 days" to R1.22-later for **R1.22**. R1.105 clause 3 says the same ("closed at 90 days"). Does R1.105 follow P-916 (so W5's close moves to R1.22-later), or does it keep the close in Release 1?
2. ~~Where QA-886's banner goes~~: answered by the Lead's BACKLOG row PF-5s-p3 (6 Dec). QA-886 was QA-877 until the 6 Dec merge (main's QA-877 is R1.118's).

## Suggestions
* Name a test for `unpaid → PAYMENT_HOLD` in check_pf5_signup_billing (only `paused` is tested). *Needed for the proof* · *Capability*.
* A held firm's Home should say why its panels are empty. QA-886's banner covers this. *Needed for the proof* · *Capability*.

## Update at the merge with main (6 Dec, for Lead 37)
main 4799daa8f: no PF-11 part has merged (#5221 open; part 2b not merged), so no re-walk. New BACKLOG rows: **PF-11x** (the case side of the download) is a further part missing for clause 3; **PF-5s-p3** builds QA-886's banner. Verdict unchanged: Partial, 1 of 4 clauses.
