# Factory review, 30 Nov 2026 (founder ask A491): findings for the records

Visual page: `design/factory-explainer-2026-11-30.html`. Facts were read at 07:57 IST from the repository (branch lead/2026-11-30) and the GitHub API. Window: the last 48 h, unless a line names another sample.

1. **Verdict.** The machine works, but product is not flowing through it. Release 1 is at 67 of 110 capabilities Works in `qa/CAPABILITIES.md`, unchanged since the 27 Nov factory page.
2. **Merges.** 201 in 48 h (75 in the last 24 h), about 4 an hour. By kind: lab, pipeline or tooling 122; records 75; product 2 (#3829, #3831). Two more PRs had product titles but were lab rows (#4054, #3972), and #4350 is lab too. Product was paused by P-864.
3. **Queue health is good.** Of 138 merge-queue batch ci runs, 2 were red (1.4%): runs 46218429484 and 46179245646. Batch time median 7.3 min, slowest tenth 33 min, worst 37 min.
4. **PR checks are fast.** ci median 1.9 min. 24 of 594 PR ci runs were red (4%) and 53 were cancelled.
5. **Label to merge** (36 PRs, from their label events). Records median 4 min (8 PRs). Pipeline median 41 min, worst 186 min (23 PRs). Product median 37 min (5 PRs). label-guard took the label off 30 times across the 36 PRs, so re-review is the norm.
6. **Work in progress.** 65 open PRs: 40 drafts, 0 labelled, median age 4.6 days, 57 older than 48 h. Of these, 22 are product PRs (21 drafts), median age 4.9 days. The E6 cap (12 lane PRs) and the waves.py caps exist, but drafts escape them.
7. **Alarm fatigue.** pipeline-heartbeat was red on all 190 runs that finished in the 48 h (10 more were cancelled), and nobody acted. Either fix what it flags or retire it.
8. **Nightly lateness.** The nightly cron is set for 20:23 UTC (01:53 IST). The scheduled runs were created at 06:55 IST on 29 Nov and 07:32 IST on 30 Nov, 5 to 6 h late (run 46338366188). Separately, 5 runs (ci, pr-suites, pr-rules, module-cards, red-on-old) have been queued since 29 Nov 08:53 IST.
9. **Which workflows fail most.** Sample: 1,000 runs, 30 Nov 01:28 to 07:53 IST. pr-rules 8 failures, pipeline-heartbeat 8, review-rounds 5, ci 3, guards 3, pr-suites 2. Everything else was green.
10. **Where things run.** 33 of the 35 workflows run on GitHub's Linux machines. On the Mac runners: demo-update (xr-mac-light) and queue-gate (xr-mac, set by the GATE_RUNNER variable). Mergify runs 4 queues: batches of 2, pipeline 4, up to 12 batch runs at once, a red batch split twice. The Mac also holds the Lead and its standbys, the :4400 demo and 18 hook scripts (in .claude/settings.json). Claude cloud sessions hold builders, qa and lab lanes. The Claude GitHub app runs Approvals in observe mode, Code Review by hand (11 runs) and Steward on Manual (never acted).
11. **AWS: not yet.** The account exists and deploy-synth builds the setup as code in CI. No workflow deploys to AWS, and the staging auto-deploy (LR-100, PF-8c) is not built.
12. **The 27 Nov model, step by step.** Working: shape, build, review, auto-label, batch merge, demo update, records fast route. Changed: qa proof (item-proof and walks run on merge; the qa session is still started by hand) and Code Review (manual, none on the last 10 PRs). Not built: approval instead of the label (draft #3851), Steward repairs, a qa task on every merge (LR-101 built, not proven), trimming the rules.
13. **Rules.** 158 in total: 9 enforced by machine, 36 partly, 16 by a script run by hand, 97 written only (61%). Lab register: 114 of 150 rows Built, 57 Proven by machine (`tools/lab-progress.py`).
14. **Biggest bottleneck: starting and finishing product work, not CI.** Evidence: 2 product merges in 48 h, Works flat, 21 aging product drafts, and lanes start only when the Lead starts them in claude.ai. By Little's Law, 22 open product PRs at about 1 product merge a day is about 22 days of waiting.
15. **Scheduling frameworks.**
    * Theory of Constraints: partly. product-brake acts as a rope, but no drum paces new starts. Change: pace product starts to qa's Works per day.
    * Kanban WIP limits and Little's Law: partly. Caps exist, but drafts are not counted. Change: count drafts in the cap, sized to about 2 days of qa throughput.
    * Critical path: partly. Rows carry "waits on" and "touches", but nothing computes the path (stacked #3829 took 72 h). Change: build the dependency graph from BACKLOG and start the longest chain first.
    * Merge-queue batching and bisection: yes (Mergify). Change: none now.
    * Stop starting, start finishing: written (P-231, P-870), not enforced. Change: no new lane while a product PR older than 48 h is unfinished.
16. **Not verified here.** The approve-to-merge numbers use the time of the last label as a stand-in for the approval. The Code Review figures come from the Lead's Claude Ship read, not from the API. The heartbeat's failure reason is in the job summary, which was not read.
