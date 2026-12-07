Title: pipeline: second-track pr-suites parts capped at 3; records queue checks_timeout 60 min (P-936)

**Pipeline lane, from Lead 47's brief via Founder desk 3, 7 Dec 12:2x IST; reports to Lead 48.** P-214: this merges ahead of the queue. It touches `.github/` and `.mergify.yml`, so **the founder merges it. Live by 14:00 IST.** After the merge, the Lead lifts the manual P-936 hold on second-track pushes for good. No app code, no migration, US$0.

**Why.** The enterprise Linux job cap was full (180/180; desk 3 read it at 12:08 IST). First-track merge-queue batches waited for machines: the oldest run had waited 48 min at 12:16 IST. About 60 of the running jobs were second-track pr-suites parts; IR-8, #5631, alone ran 24. Only 2 merges landed from 11:00 to 12:21 IST (#5653, #5506).

## Part 1: `.github/workflows/pr-suites.yml`, job `parts`

`strategy.max-parallel` is 3 for a second-track PR and 30 for everything else. 30 is effectively unlimited: `pr-suites-plan.sh` makes at most 24 parts. A run started by hand (`workflow_dispatch`) has no PR, so it gets 30.

**The exact rule.** A PR is second track when any of these holds:
* its labels include `track: second`;
* its title contains `IR-`;
* its title contains `Track C` (the brief said "starts with"; the real titles carry it mid-title or at the end: #5681 "docs: Track C2 — …", #5683 "… (Track C3)", so `startsWith` would miss them);
* its title contains `Track D6` (added for the D6 lane, whose branch I did not find);
* its head branch starts with `claude/clever-cannon-39bvg5` (C2, which also covers `-rules`) or `claude/nice-archimedes-fnd6pg` (C3).

GitHub's `contains` ignores case, so `IR-` also matches words like "dir-" or "pair-". The reviewer checked the last 400 PRs and found no false positive. If one happens, a first-track PR runs 3 parts at a time: slower, but still correct. A label is read from the push's event, so a `track: second` label added later counts from the next push.

**Proof.** actionlint passes. Its first run caught a YAML break, the `: ` inside `'track: second'`, now fixed by quoting the value. `check-mergify-scopes.sh` passes (339 + 107 checks). **Not done: the dry run on a throwaway "IR-test" PR.** A lane may open only a draft, a draft runs no pr-suites parts (job `plan` skips drafts), and a lane cannot close a PR. **Question for the Lead:** watch the first second-track PR after the merge. Its run should show at most 3 parts in progress at once.

**Undo:** delete the `max-parallel` line and its comment.

## Part 2: `.mergify.yml`, queue `records`

**Evidence.** Mergify's dequeue comments on #5663 show `CHECKS_TIMEOUT` three times (left the queue at 06:03, 06:11 and 06:38 UTC; batches #5666, #5669, #5679). Mergify's text: "the checks did not pass within the automatic checks timeout of 3 minutes 17 seconds, derived from this queue's recent CI runtime", and "These checks never reported on this pull request: `ci`". Its advice: "This timeout was not configured: set `checks_timeout` on the queue to use your own value, or `null` to disable it." So when `checks_timeout` is not set, Mergify uses a timeout learned from recent records batches, which run for about 3 min. A batch whose `ci` job is still waiting for a machine runs past that and is dequeued. The Mergify docs site (docs.mergify.com) is blocked from this container, so the evidence is Mergify's own comment. The duration format is the one this file already uses (`batch_max_wait_time: 2 min`).

**Change:** `checks_timeout: 60 min` on `records` only. No other queue and no other line changed.

**Undo:** remove the `checks_timeout` line and its comment.

## Review

Fresh reviewer, a context that did not write the change, round 1: Approve 322067f95e, no Important findings. Nit 1 (the comment said "twice" where #5663 shows three dequeues) is fixed in e126563. Nits 2-4 are recorded above: the `contains` title rule, the extra "Track D6" match, and case-insensitive matching.

Round 2 (nit 1 fix, head e12656372bc291c34cf7ac56875d58ee008b0b23): the same reviewer is checking it; the verdict line for that head is staged in `product/qa/reviews/claude-eager-bardeen-qnmpso.pr-comments.md`.

Done when: ci, pr-rules and pr-suites are green; the reviewer's Approve names the code head; the founder merges; the Lead lifts the P-936 hold.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoxEkpv67w3dHMZyaDE
