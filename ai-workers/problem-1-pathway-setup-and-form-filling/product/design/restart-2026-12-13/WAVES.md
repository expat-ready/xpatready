# Restart wave list, new account, 13 Dec 2026 (Lead 1, written 08:58 IST)

Source: RESUME-ON-NEW-ACCOUNT.md §6 (rows restart yes / if red), the switch audit's B1 and B2 rows, and Lead 18's answers (desk28-handover.md "Lead 18 answers", notes folder local_63f4977a). Read on origin/main b2c9f95f97.
**No wave starts before the desk says "canary pushed".** Waves of 4 (AS-8, AS-9): qa first, then the rows nearest Works; same title and branch per row where one existed; get_usage after each wave, stop a wave that costs more than 4% of the weekly plan. Every brief: Opus 5.5, effort medium (P-788); `target: "cloud"`; started in a founder-typed turn (Lead or desk).

| Wave | # | Session title | Target | Branch / PR | Brief | Waits on |
|---|---|---|---|---|---|---|
| 1 | 1 | qa after-merge 12 Dec 21:08 | /qa after-merge (continue) | claude/qa-after-merge-20261212-2108 / https://github.com/expat-ready/xpatready/pull/6699 | briefs/W1-1.md | canary |
| 1 | 2 | evidence NIGHTLY-RED-1211 | /next evidence NIGHTLY-RED-1211 | new: claude/evidence-nightly-red-1211 | briefs/W1-2.md | canary |
| 1 | 3 | runtime QA1085-J20-RACE | /next runtime QA1085-J20-RACE | new: claude/runtime-qa1085-j20-race | briefs/W1-3.md | canary |
| 1 | 4 | runtime AG1-LEAVER | /next runtime AG1-LEAVER | new: claude/runtime-ag1-leaver | briefs/W1-4.md | canary |
| 2 | 1 | records CP1-PORTAL-TODO | /next runtime CP1-PORTAL-TODO | claude/runtime-cp1-portal-todo / https://github.com/expat-ready/xpatready/pull/6716 | briefs/W2-1.md | wave 1 started, usage read |
| 2 | 2 | runtime FORMS-LAUNCH-RACE | /next runtime FORMS-LAUNCH-RACE | claude/runtime-launch-race / https://github.com/expat-ready/xpatready/pull/6695 | briefs/W2-2.md | wave 1 |
| 2 | 3 | runtime R1.1 DD-3 production image | /next runtime DD-3 | claude/runtime-prodimage / https://github.com/expat-ready/xpatready/pull/6527 | briefs/W2-3.md | wave 1 |
| 2 | 4 | runtime staging walls (SEC-1 + demo firm) | /next runtime STAGING-WALLS | claude/runtime-csw4-walls (read first) | briefs/W2-4.md | #6642 merged |
| 3 | 1 | evidence k6 load test + SEC-3 | /qa capability SEC-3 re-run, poll PR #6529 | claude/dreamy-thompson-x5vo9f / https://github.com/expat-ready/xpatready/pull/6529 | briefs/W3-1.md | #6677 merged (founder) |

## No lane needed: Lead 1's own steps
* https://github.com/expat-ready/xpatready/pull/6661 (AG18-CASE, draft): migration read (P-823, P-911), then post the staged `Reviewer: Approve 1bf51c8d…` line from qa/reviews/claude-runtime-ag18-case.pr-comments.md; Ready = desk click (user-authored draft, P-752); label.
* https://github.com/expat-ready/xpatready/pull/6665 (CS-98r-2, draft): read migration 20261212170000_forms__cs98r2_online_account (ADD CONSTRAINT CHECK), check 3abb001c79..head is records only, the two body wording fixes, post `Reviewer: Approve <head>`; Ready = desk click; label.
* https://github.com/expat-ready/xpatready/pull/6683 (PL-22-K4, draft): Lead 18's answer: Lead 1 reads #6683 and posts the staged lines (Approve 1e1e573e3e; check the later commit is records only). Two Nits become a follow-up row. Ready = desk click.
* https://github.com/expat-ready/xpatready/pull/6632 (QA1076-DOOR): fresh Approve at 2bd6d99d03 posted; `fast` red only from the night-list brief time (#6722, merged). Needs a CI re-run, then Lead read and queue.
* https://github.com/expat-ready/xpatready/pull/6642 (STAGING-DEMO-FIRM): same red, same re-run; then Lead read and queue; then desk runs staging-wall-user (Works 110).
* https://github.com/expat-ready/xpatready/pull/6660 (PL-22-K5): green, dequeued twice by the same red; requeue.
* https://github.com/expat-ready/xpatready/pull/6578 (npm group): ci/types/pr-suites red ("parts: set-up failure"); re-run, then read the types failure if it stays red.
* Re-runs (13 Dec 09:05 IST): the founder said "Yes, re-run them"; Desk 29 re-ran all 8 runs in the browser (attempt 2). #6578 failed on `types`: Lead 1 reads it if it stays red.

## Not restarted (from §6)
#6564 (waits on #6678, then re-run `fast`); #6678, #6671, #6677, #6690, #6691, #6693, #6527's deploy.yml: founder merges (FOUNDER-MERGES.md); #6721, #6591, #6368: qa records, Ready + records queue; #6398: after merge, PR 2 waits on the P-877 decision row; #6640: #6678's draft twin, push nothing; older drafts #5568, #5635, #5681, #5685, #5694, #6103, #6117, #6328: Lead 1 reads each today and closes or restarts it (day list).

## Started
Wave 1, 09:06 IST 13 Dec, by Lead 1 in claude.ai (xpatready, Cloud, Opus 5.5 Medium read on the page), after Desk 29's "canary pushed"; weekly meter 3% after the wave (baseline 2% at 08:56):
* W1-1 "QA after-merge pass": session_0193mKotujFzpTVkTAwX363R
* W1-2 "Evidence NIGHTLY-RED-1211": session_0193mKouJTEyy7aAKt51SSdH
* W1-3 "Runtime QA1085-J20-RACE": session_0193mKov3aZDpoAwgdZkGhME
* W1-4 "Runtime AG1-LEAVER": session_0193mKowry9CjcpD4jQrfwzg
Wave 2 not before 09:25 IST (start gate: 4 per 15 min, 12 in the first 2 h) and after this wave's usage reads under +4%.
Wave 2, 09:10 IST, on the founder's decision (09:1x IST via Desk 29: "you can start everything together"), Opus 5.5 Medium on the page; weekly meter 3% after it:
* W2-1 "records CP1-PORTAL-TODO": session_0193mKoxNW9hRuNga3bxdAnF
* W2-2 "runtime FORMS-LAUNCH-RACE": session_0193mKot8Z9ayjjYRhezuxAM
* W2-3 "runtime R1.1 DD-3": session_0193mKovbYvbpRrGYRpxhM1i
Held on a merge: W2-4 (#6642), W3-1 (#6677). Next: the desk's coverage check's "no lane" rows, then BACKLOG Next and the focus list, up to 15.
