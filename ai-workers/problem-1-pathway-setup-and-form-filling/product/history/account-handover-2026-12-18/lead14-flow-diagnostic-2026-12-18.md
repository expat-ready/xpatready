# Speed and focus: diagnostic by proven methods (Lead 14, 18 Dec 07:3x IST; v2)

Founder asks A6, A7 and A19 (via Desks 5 and 6). Numbers come from Desk 6's measured evidence (`desk6-diagnostic-evidence-2026-12-18.md`, this folder; GitHub API 11-17 Dec). They replace my 06:5x first pass, which used a smaller sample. Estimates are marked est.

## Recommendation first (founder decides; one yes)
**Yes to finish-first, with a hard limit on work in progress, enforced by tools:**
- at most **4 streams** at once;
- at most **5 build lanes**;
- at most **8 open product PRs**;
- PRs on the finish list go first in the queue;
- hand merges only for pipeline files.

Time: no loss, because it slows new starts, not finishing. Cost: none. Quality: unchanged or better.

The 4 streams for this week (P-1087, P-1088):
1. **Film 1 path and golden journeys 15/15**: GJ7 via https://github.com/expat-ready/xpatready/pull/7659; the Film 1 Majors via #7627 and #7630 (now queued); the staging demo.
2. **Sign-in basics**: show password, sign-up email, forgot password, social sign-in.
3. **UI shell polish**: UI-1a is queued, then UI-SHELL-B and C.
4. **Bugs in batches**: the A16 exception, if he says yes.

Everything else waits:
- pipeline/tooling (6 PRs, his merges);
- security infra (#6527, #6677, #7039, #7057);
- billing #7610;
- dependencies.

**The nightly red is the one standing exception:** fixes to main always go first (P-214).

## The answers
1. **Should we finish 3-4 buckets at a time? Yes.** On 18 Dec, 11 streams had open work at once, and only 6 of them had a lane working. 10 PRs were over 3 days old, none in a working lane. Spread this thin, every stream waits.
2. **Did yesterday's one-day fast lane (P-1071) gain speed? No.**
   - The evening of 17 Dec merged 17 product PRs, against an average of 13.8 for that window in the 6 days before. That difference is within normal spread (30-46 a day).
   - The median lead time stayed the same: 6.0 h, against 5.9 h.
   - It opened into a queue outage: batches were red from 15:32 to 17:49, a test time bomb.
   - Two of its three routes needed his hand merge, and each hand merge resets running batches (P-1011).
   - Lesson: an exception that adds work in front of the slowest stage does not raise output.
3. **Where the time goes** (product PRs, 11-17 Dec, n = 267):

| Stage | Median | p85 |
|---|---|---|
| Draft → Ready (build + review + Lead read) | 1.5 h | 8.0 h |
| Ready → enters queue | 1.0 h | 4.7 h |
| **In the merge queue → merged** | **2.2 h** | **8.0 h** |
| Reviewer Approve → merged | 5.1 h | 14.9 h |

## By method
| Method | What the numbers say | What we change |
|---|---|---|
| **Theory of Constraints** (find the one constraint, exploit it, subordinate the rest) | The constraint is **the merge queue**. 33-41% of batches don't merge (17 Dec: 36 of 87). 28% of product PRs are thrown out at least once, and those take 12.1 h against 4.6 h. Batches hold only 1.1-1.4 PRs, although the queue settings allow 4. #7373 (2 checks at once) shows no gain yet: 34% not merged, 57 min per batch. | Exploit: only green, reviewed, small PRs enter. Fix flaky tests and time bombs first (the nightly red). No hand merges on product code (each one resets batches). Subordinate: lanes start only when the queue can absorb their work. |
| **Flow / Little's Law** (WIP = throughput × lead time) | Throughput 38.1/day × lead time 0.5 day predicts 19 open PRs. On average 32.7 were open. **About 40% of open work was not flowing**: drafts, stale PRs, 24 closed unmerged. Peak 68 open PRs on 14 Dec; that day's lead time was 14 h. | A WIP cap of 8 open product PRs and 5 build lanes. Close or park stale PRs weekly. |
| **DORA** (elite bands) | Deployment frequency 38 a day (elite). Lead time median 6.2 h, p85 19.5 h (elite: under a day). Change failure, by proxy: 28% dequeued; 4 red-main events in a week. Time to restore: 2 h 17 min in the one measured case. | Track change failure as "batches not merged %", with a target under 15%. Record when each red-main event starts, so restore time can be measured. |
| **Small batches** (Lean, Reinertsen) | Big PRs stall (#7613: 2,656 lines). Bulk bug groups I, J and K took 12-23 h; I is still open after 24 h. | Bug batches of at most 15 items per area, each under the 800-line wall, with a qa retest within 2 h (A16). |

## A19: each rule enforced by a tool, not text
Pipeline and settings changes stay the founder's merge (the Claude Approvals hold).

| Rule | Tool that enforces it | How |
|---|---|---|
| **WIP: ≤8 open product PRs** | GitHub Actions workflow `wip-cap` + Mergify queue condition | On every PR open, ready or close, the workflow counts open product PRs. Over 8, it puts a failing check `wip-cap` on the newest non-finish-list PR. Mergify's `queue_conditions` requires `check-success=wip-cap`, so that PR waits. |
| **WIP: ≤5 build lanes** | the desk's start script + the `lane-preflight` hook (already guards Mac starts) | Extend it to cloud starts. The script counts building lanes in `sessions-live.json` and refuses a sixth build start. A fix to main is exempt by a `P-214` tag in the brief. |
| **Finish-first order** | Mergify `priority_rules` + a `finish-list` label | Finish-list PRs get high priority in the product queue. Labels come from one list file, `product/finish-list.txt`, applied by a workflow, so nobody tags by hand. |
| **No product hand merges** | GitHub ruleset on main: require the merge queue's check; bypass only for the pipeline queue | This stops the batch resets (P-1011). His pipeline merges stay as today. |
| **Briefs ready ahead (≥10 at each hand-over and at 09:00 and 21:00 IST)** | Enforcer check (scheduled task, PASS/FAIL) + the Lead's stop hook | It counts ready briefs in the notes folder. Under 10 is red. The Lead's session cannot stop at a hand-over while it is red. |
| **Bug-batch retest within 2 h** | GitHub Actions on merge of a PR labelled `bug-batch` + an Enforcer check | The merge writes a due-time line to a qa retest list. The Enforcer turns red at 2 h without a qa retest record naming that PR. |
| **Flaky tests out of the queue** | the quarantine table (`known-failures.tsv`, already enforced with fix-by dates) + the nightly | A part that fails twice with no code change is quarantined, with a fix row and a date; the nightly keeps running it. |

Build order, if he says yes: (1) `wip-cap` workflow + queue condition; (2) `finish-list` priority; (3) the cloud start cap; (4) the two Enforcer checks; (5) the ruleset. Est.: one pipeline lane, about half a day; each item is a separate PR for his merge.

## Not measured
- A true change-failure rate (bugs are not traced to a merge).
- Restore time for 3 of the 4 red-main events.
- Why each batch failed (test, split or reset).
- qa retest waits.
- Founder-click waits.
