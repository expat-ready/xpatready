# qa capability R1.105 — 7 Dec 2026 IST (re-walk after the keep-period records and PF-11s)

**Run.** Mode `capability R1.105`, asked by Lead 43, started by Founder desk 2. Cloud qa, Opus 5.5 medium (P-930). Live AI off, fake rail, US$0. Main tested: **bf5a63b105** (origin/main's head at start). Two fresh isolated copies, each started and stopped in one command (qa105_1 :4475, qa105_2 :4476, `PLATFORM_IDENTITY=local`). Never :4400.

**Why now.** The desk named #5275 as "keep periods". #5275 is the previous qa records PR (R1.22 · R1.105, 5 Dec), not an app change. The app parts that merged after the last score (5b02ea8fa) and touch this row are **PF-11s** (#5221: Security & your data › Export and the hold page's Download your data), **PF-11 part 2b** (#5220: client money's sections in the export), **AUD-2s** (staging's audit archive, 1-day keep-until cap) and the PF-11x records. PF-11x's exporter, PF-11c part 2, AUD-2c and QA-801's deleter callers are not on main.

## Verdict
**Partial (unchanged). Parts missing: PF-11c part 2 (the purge), AUD-2c (the Object Lock bucket, an outside unblock), PF-11x (the case side's export sections), and AUD-5's deleter callers (QA-801). No verdict (P-606).** 1 of 3 clauses (33%), unchanged.

j_105 **20/22 twice** (was 19/22 on 5 Dec). The W4 screen step now passes: Plan and billing on hold offers the firm's data download (`downloadOffered: 1`). No regression.

## Clauses
| # | Clause | Status | Evidence / what is left |
|---|---|---|---|
| 1 | Each record kind has a keep period | confirmed (30 Nov, still holds) | W1 passes twice: every keep class has years and a source; the College's rule has page, quote, date and "Unconfirmed: no counsel"; Owner saves, Case Officer 403, no session 401, one audit line. |
| 2 | deleting inside it refused | not | W2 FAIL twice: `{"delete":404,"erasure":404}`. The database floor holds (an activity-log line cannot be deleted even by the app role), but no app deleter asks AUD-5's check. QA-801 (the probe calls routes that do not exist) stays open. |
| 3 | a leaving firm is read-only, exported, closed at 90 days, never deleted early | not | Read-only (W3, 402 in words on writes and on non-billing reads; Plan and billing 200 with "kept until 4 Feb 2027") passes. **Exported now passes on screen and API** (W4: 201 → READY → 32,179-byte zip; download offered on the hold page). Never-early passes (day 30 keeps every row). **Closed at 90 days fails**: the closing job leaves the firm PAYMENT_HOLD and raises firm_closure_blocked (no archive bucket; case side missing; no purge). |

## Evidence (`2026-12-07-capability-R1.105-run/`)
| What | Result |
|---|---|
| j_105 run 1 (qa105_1 :4475) | 20/22 · FAIL W2, W5 close (`j105_run1.txt`) |
| j_105 run 2 (qa105_2 :4476) | 20/22 · the same two FAIL (`j105_run2.txt`) |
| W6 Plan and billing on hold at 400, 1024, 1440 px | PASS both runs: no sideways scroll, axe clean, no page error |

**P-339.** No walks run of j_105 on main's head on GitHub's runners: the walks runs on main (47685977174 on bf5a63b105 and the ones after it) ran only j_91. The lane's dispatch (`walks.yml`, journeys `j_105`, ref main) was refused by this session's permissions, so it is asked of the Lead below. That does not change the verdict: the row cannot be Works while W2 and W5 fail.

## Bugs: 0 new · 0 Blocker · 0 Critical · 0 Major · 0 Minor
Open and unchanged: QA-801 (Minor, scaffolding: W2's probe). 

**A stale label, no row.** j_105's W4 screen step still reads "(missing: PF-11s …)" though it passes now. The label is test text; it gets fixed with QA-801's probe change.

## Not tested
No headed walk and no shared-demo walk (cloud lane, no display). No c8, graph or full suites (capability mode). No GitHub walks run (dispatch refused here). AUD-2s's staging archive (staging only, not on an isolated copy).

## Questions for the tech lead
1. **(Still open from 5 Dec.)** P-916 moves "closed at 90 days" to R1.22-later for R1.22. Does R1.105 clause 3 follow P-916 (W5's close moves to R1.22-later and clause 3 could be confirmed once read-only, exported and never-early hold), or does the close stay in Release 1 for R1.105?
2. Please dispatch `walks.yml` with journeys `j_105` on main (P-339); this lane's dispatch was refused. Expected today: 20/22, the same W2 and W5 FAIL.

## Suggestions
* Relabel j_105 W4's screen step (PF-11s has merged) and fix W2's probe in the same change (QA-801). *Needed for the proof* · *Scaffolding*.
* Add PF-11x to MVP-CHECKLIST row 105's parts: W5's close waits on the case side's export. *Needed for the proof* · *Capability*.

## Re-walk plan
After PF-11x, PF-11c part 2, AUD-2c (or the Lead's answer to question 1), or QA-801's callers merge: j_105 twice, then the walks run on main.
