Title: pipeline: ENFORCE-FINISH-FIRST 1/5 — wip-cap: a failing check on the newest product PRs beyond 8 (P-1093, P-1090)

## What and why
Founder P-1093 ("Yes, finish-first", 18 Dec): at most **8 open product PRs**; reviews, qa and main-red fixes stay outside the cap. P-1090: enforce it with a tool, not text. This PR makes Mergify hold any product PR over the cap.

* `product/tools/wip-cap.py`: counts the open, non-draft product PRs **by their changed files** (Lead 15's read: the product queue's own pattern, character for character, minus `product/qa/` and `prototype/studio/tests/`; a title takes nothing out). Outside the cap: pipeline, records, qa and test-only PRs, a PR labelled `urgent` (the P-214 route; the urgent queue does not read wip-cap), dependabot; base main, this repository, not a merge-queue batch. Slots (8, finish-list PRs count inside them): a head that already passed keeps its slot (so a queued PR is never dequeued), then PRs labelled `finish-list`, then the oldest; **the rest fail** with the count, the finish-list count, the cap and the fix. Every other open, non-draft PR to main from this repository gets `success` "outside the WIP cap (<reason>)", so no PR waits for a check it never gets (review round 1, I1). A PR's files that cannot be read → nothing posted, exit 1.
* `.github/workflows/wip-cap-trigger.yml` (no permissions, the PR's copy) → `.github/workflows/wip-cap.yml` (workflow_run, main's copy; token `checks: write, pull-requests: read`; sparse checkout of main's script only; schedule every 15 min as backstop). Posts one check run `wip-cap` per product PR head. No `pull_request_target` (reviewer-gate.yml's header), no concurrency group (nothing cancelled).
* `.mergify.yml`: `check-success = wip-cap` in the `product` and `product-alone` queue conditions (`urgent`, verdicts, pipeline, records untouched: outside the cap).
* `ci.yml`: the self-test joins the tools' list. `check-queue-rules.py`: 8 new cases.

## Plan
One small PR per item (brief ENFORCE-FINISH-FIRST): 1 wip-cap (this), 2 finish-list label, 3 build-lane start cap, 4 two Enforcer checks, 5 main ruleset proposal file.

## Done when, with evidence
Run in this lane's copy (cloud), branch from origin/main `627327e553`:
* `python3 -I product/tools/wip-cap.py --self-test` → **exit 0**, 18 PASS / 0 FAIL: 9 product PRs → the newest (#109) fails; 8 → all pass; finish-list newest passes and the newest other fails; 10 all on the finish list → #509, #510 fail and the summary says finish-list PRs count; 8 heads already passing keep their slots and a new finish-list PR waits; earlier failures hold no slot; app code titled `pipeline:`/`tooling:`/lab/LR-/P-214/Revert/`qa:`/`records:`/`ship-security:`/`cleanup:` is counted; records, pipeline, tools, qa, test-only, urgent and dependabot PRs pass outside; one app file among records counts; unread files count; drafts, batches, forks, other bases get no check; WIP_CAP; the failure text; `PRODUCT` equals the product queue's pattern in `.mergify.yml`.
* Mutations (each → the self-test fails, exit 1): a title exemption put back (Lead's Major) → 1 FAIL; finish-list PRs outside the cap → FAIL + crash; no kept slots → 1 FAIL; qa/tests counted → 1 FAIL; unread files exempt → 1 FAIL.
* `post` against a local stand-in GitHub API (11 open PRs; #105's app file on its second files page; #109 titled `pipeline:` with app code; #110's head already passed; #108's old pass was "outside (urgent)"; #120 records only) → **exit 0**: #110 keeps its slot, #105 counted, #108 and #109 fail, #120 passes outside, `wip-cap: 11 checked PRs, 10 product, 2 over the cap, 0 post failures`.
* `bash product/tools/check-mergify-scopes.sh` → **exit 0** (queue rules 196 passed, 0 failed; new: app code titled `ship-security:` with wip-cap success → product). Mutation: the same cases on main's `.mergify.yml` → 4 FAIL (app code, migration and R1 proof with wip-cap red still queued).
* `bash product/tools/check-write-token.sh` → exit 0 (44 passed); `check-workflow-security.sh` → exit 0 (24 passed); `actionlint` on both files → exit 0; `ci-and-lists.mjs` → exit 0.
* After the merge (founder's): the first schedule run posts `wip-cap` on every open product PR (the Lead reads the run's log lines `#<n> success|failure`).

Mutation: see above (finish-list branch removed; main's .mergify.yml).
Duplicate check: searched BACKLOG*.md, open PRs (cannot list: gh token invalid in this container), main's tools (lab-cap.py `wip` is a report line only since 16 Dec, no refusal; start-cap-guard.py is the per-turn start cap); none.
Docs read: none (no new library API; docs.github.com is not reachable from this container). The check-runs calls (GET ?check_name&filter=latest, PATCH, POST) are the ones reviewer-gate.py already makes; `check-success =` is the existing Mergify condition form.
Explainer: a ninth product PR that is approved and green waits in no queue until an older product PR merges or the Lead puts it on the finish list.

## Review
* Lead 15 read of `cb707a3f` (changes asked): Major (exemption by title) fixed: counted by files; minor (a) fixed: finish-list PRs count inside 8; minor (b) fixed in the tool: a head that passed keeps its slot, so the queue condition never dequeues it (moving wip-cap out of `queue_conditions` has no Mergify equivalent of an entry-only rule; a slot is freed by a new push, a close or the merge).
* Round 1 (`eb1fbd3`): Changes. I1 (a PR excluded by title got no check and waited forever) fixed in this push; N1 (two overlapping runs) fixed: `concurrency: wip-cap`, cancel-in-progress false; N2 (silent cut at 1,000 PRs) fixed: fails closed. Reviewer's question: reopening an old PR takes a slot ahead of newer ones, so a newer queued PR can flip to failure and leave the queue: accepted and documented here (oldest first is the finish-first order).

## Risk
* Medium: a PR with no `wip-cap` check yet (right after the merge) waits up to 15 min for the schedule. One files call per open non-draft PR per run (a few dozen calls, well inside GITHUB_TOKEN's limit). A head that keeps its slot means the count can briefly sit above 8 after a race with finish-list.yml's post (#7691; Lead 15's concurrency note there is a follow-up row); it settles as PRs merge.
* P-717 (b) says a new blocking check starts report-only for 24 h / 10 runs before joining queue_conditions. The brief (P-1093/P-1090) asks for the queue condition now. **Question for the tech lead:** merge as is (my recommendation: the founder decided the cap today and the check is a plain count), or ask me to split the two `.mergify.yml` lines into a follow-up after 24 h of runs.
* Pipeline files: the founder's merge (Claude Approvals holds them).
* Every PR event now also starts the 1-minute no-op `wip-cap-trigger` run (one Linux job each, under the 180-job cap).

On the demo: nothing (pipeline only). Cost: US$0. Context share: small.

## Questions
See Risk (P-717 (b) report-only period).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpd4akZsXngvicGkLY
