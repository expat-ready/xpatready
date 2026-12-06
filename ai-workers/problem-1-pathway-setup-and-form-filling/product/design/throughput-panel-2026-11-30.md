# Throughput panel: can Release 1 reach 82 Works by 3 Dec 08:00 IST? (30 Nov 2026, ~09:00 IST)

Founder ask A496 (typed ~08:5x IST 30 Nov to Lead 2): "is it a technical problem, a resource problem ... there must be some solution ... I wanted to complete everything by the third of December ... set up your team relevant expert who can solve this." Three read-only expert agents (Opus 5.5) reviewed the repository and GitHub independently: flow and constraints, CI/review/merge pipeline, agent orchestration and qa. Lead 2 combined them. Evidence files: `history/lab-2026-12-06/factory-explainer-2026-11-30-findings.md`, `design/plan-15-works-24h-2026-11-30.md`, `design/lane-plan-48h-2026-11-30.md`.

## Answer
**A process problem, not technical and not resources.** All three experts agree.
* The machine is fast: label to merge about 0.6 h, CI about 2 min, batches 1.4% red; about 41 product merges a day on 20-26 Nov (flow), 54 on 25-26 Nov (pipeline).
* A product PR was open a median 15.3 h, and **about 80% of that was idle**: 272 of 338 PR-hours were gaps over 2 h with no push and no human comment (pipeline, last 15 merged product PRs). The reviewer answers in 0.3 h; the *last* Approve lands at 13.9 h, after a median 4 rounds.
* The idle time is waiting on one person at a time: "Question for the tech lead", "Lead allows round N", Lead diff reads, "/run full" by hand, missing BACKLOG rows, concept approvals, qa walks started by hand, and lanes that end at their label and do not wake on messages. 12 to 15 Lead hand-overs in about 42 h made it worse (flow, orchestration).
* The lab sped up a step that was not the bottleneck (CI and queue) and added re-work to parked PRs: the LR-138 Mutation line leaves pr-rules red on 5-7 drafts, 6 are over the round limit, 10 have conflicts (flow, pipeline).
* The only clock is the Lead's 30-minute check on the Mac, which cannot start sessions, wake idle lanes or start walks (orchestration).

## Verdict on 82 by 3 Dec 08:00
| Source | Without changes | With all changes |
|---|---|---|
| Lane plan (two reviews) | 75 | 76-77 (levers a-c) |
| Flow expert | 76-77 | 82 at about 35-40%, only if every change runs today, including the founder's outside unblocks; 10-15% without them |
| Pipeline expert | 75-77 | 78-80; 82 also needs the outside decisions to land first time |
| Orchestration expert | 75 | 80-82 at about 20-25%, only if the changes are live by 1 Dec 08:00 and the outside decisions are made today |

**Combined: promise 79-80 by 3 Dec 08:00; 82 is the stretch, reachable only if all changes below land today; the honest date for 82 is 4 Dec.**

## The changes, ranked (none lowers a bar)
1. **Lead batch in the next 2 hours (flow a, +2):** answer every open round and question line (#3675, #3633, #3860, #3861, #3647), write the BACKLOG rows for R1.116, R1.113, R1.114, approve the FO-6cs concept. Gates unchanged.
2. **Proof starts from the merge, not a person (orchestration 3, +1-2):** add `/run walks j_n` to comment-run.yml; run walks.yml on push to main when `tests/journeys` changes; qa starts from the merge event.
3. **Fix-forward instead of label churn (pipeline 2 and 3, +1-2):** a diff-only Approve of a CI fix or a clean main merge keeps the round and the label; pr-suites and the full run become Mergify queue conditions (and the full run starts by itself on Approve) instead of label-guard removing the label.
4. **Lanes keep moving without a driver (orchestration 1, 2, 4; pipeline 1, +1-2):** wake the lane and reviewer on every push and bot comment; a lane that labels takes its next row in the same session (one PR per row stays); a cloud routine every 30 min starts a new session on any lane PR with no push in 90 min and re-runs failed parts. It keeps working through Lead hand-overs.
5. **Run the parts of a row side by side, journeys written ahead (flow b and c, +2-3):** FO-6cs and FO-5sd together, FO-6j against FO-6cs's agreed contract, R1.116 started now; 2 more qa lanes write j_79, j_87, j_61 W6-W8 before the builds land. Database changes still merge one at a time.
6. **30 minutes of the founder on outside unblocks (flow e, +2):** Stripe test keys into the Mac environment (R1.57), the e-signature vendor sandbox and the P-561 hold (R1.54 is at 19/21), the AWS domain. These are the best use of his attention.
7. **Limit work in progress (flow d):** drafts outside the plan stay frozen; review effort only on plan rows. Already in the lane plan.
8. **pr-rules in the lane before pushing; fix LR-138 once across the 5 red drafts (pipeline 4, unblocks 5 PRs).**
9. **Lead read and Code Review in parallel with round 1 on money, schema, permission PRs (pipeline 5).**

## Conflict to settle
Changes 2, 3, 4 and 8 are pipeline work. P-870 allows one lab lane at a time, and its queue is G-9 then G-10. These changes are the constraint (Theory of Constraints: elevate it first), so they need either a second lab lane for 24 h or to go ahead of G-9 and G-10. That is the founder's call.
