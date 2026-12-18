Title: pipeline: ENFORCE-FINISH-FIRST 1/5 — wip-cap: a failing check on the newest product PRs beyond 8 (P-1093, P-1090)

## What and why
Founder P-1093 ("Yes, finish-first", 18 Dec): at most **8 open product PRs**; reviews, qa and main-red fixes stay outside the cap. P-1090: enforce it with a tool, not text. This PR makes Mergify hold any product PR over the cap.

* `product/tools/wip-cap.py`: counts the open, non-draft product PRs (title rules: not `qa:`, `records:`, a lab/pipeline/tooling title as in lab-cap.py, or a P-214/Revert main-red fix; base main, this repository, not a merge-queue batch or dependabot). PRs labelled `finish-list` pass and take slots first; the others take the rest oldest first; **the newest beyond 8 fail** with the count, the cap and the fix. At or under 8 everyone passes. Every other open, non-draft PR to main from this repository (qa, records, pipeline, lab, main-red, dependabot) gets `success` "outside the WIP cap (<reason>)": Mergify routes by files and this by title, so no PR can wait forever for a check it never gets (review round 1, I1).
* `.github/workflows/wip-cap-trigger.yml` (no permissions, the PR's copy) → `.github/workflows/wip-cap.yml` (workflow_run, main's copy; token `checks: write, pull-requests: read`; sparse checkout of main's script only; schedule every 15 min as backstop). Posts one check run `wip-cap` per product PR head. No `pull_request_target` (reviewer-gate.yml's header), no concurrency group (nothing cancelled).
* `.mergify.yml`: `check-success = wip-cap` in the `product` and `product-alone` queue conditions (`urgent`, verdicts, pipeline, records untouched: outside the cap).
* `ci.yml`: the self-test joins the tools' list. `check-queue-rules.py`: 8 new cases.

## Plan
One small PR per item (brief ENFORCE-FINISH-FIRST): 1 wip-cap (this), 2 finish-list label, 3 build-lane start cap, 4 two Enforcer checks, 5 main ruleset proposal file.

## Done when, with evidence
Run in this lane's copy (cloud), branch from origin/main `627327e553`:
* `python3 -I product/tools/wip-cap.py --self-test` → **exit 0**, 11 PASS / 0 FAIL: 9 product PRs → the newest (#109) fails, the 8 older pass; 8 → all pass; finish-list newest passes and the newest other fails; 11 with 2 finish-list → #107-#109 fail; qa/records/pipeline/lab/P-214/Revert/dependabot not counted and given success; over the cap a `ship-security:`/`cleanup:` PR still passes; drafts, batches, forks and other bases get no check; WIP_CAP override; the failure text.
* Mutation: the self-test with the finish-list branch removed → 2 FAIL (exit 1); with the "outside the cap" success removed → FAIL and exit 1.
* `post` against a local fake GitHub API (9 open product PRs, one head already carrying a stale wip-cap run) → **exit 0**: 8 POST, 1 PATCH (updated in place, never a second run), #9 failure, `wip-cap: 9 checked PRs, 9 product, 1 over the cap, 0 post failures`.
* `bash product/tools/check-mergify-scopes.sh` → **exit 0** (queue rules 196 passed, 0 failed; new: app code titled `ship-security:` with wip-cap success → product). Mutation: the same cases on main's `.mergify.yml` → 4 FAIL (app code, migration and R1 proof with wip-cap red still queued).
* `bash product/tools/check-write-token.sh` → exit 0 (44 passed); `check-workflow-security.sh` → exit 0 (24 passed); `actionlint` on both files → exit 0; `ci-and-lists.mjs` → exit 0.
* After the merge (founder's): the first schedule run posts `wip-cap` on every open product PR (the Lead reads the run's log lines `#<n> success|failure`).

Mutation: see above (finish-list branch removed; main's .mergify.yml).
Duplicate check: searched BACKLOG*.md, open PRs (cannot list: gh token invalid in this container), main's tools (lab-cap.py `wip` is a report line only since 16 Dec, no refusal; start-cap-guard.py is the per-turn start cap); none.
Docs read: none (no new library API; docs.github.com is not reachable from this container). The check-runs calls (GET ?check_name&filter=latest, PATCH, POST) are the ones reviewer-gate.py already makes; `check-success =` is the existing Mergify condition form.
Explainer: a ninth product PR that is approved and green waits in no queue until an older product PR merges or the Lead puts it on the finish list.

## Review
* Round 1 (`eb1fbd3`): Changes. I1 (a PR excluded by title got no check and waited forever) fixed in this push; N1 (two overlapping runs) fixed: `concurrency: wip-cap`, cancel-in-progress false; N2 (silent cut at 1,000 PRs) fixed: fails closed. Reviewer's question: reopening an old PR takes a slot ahead of newer ones, so a newer queued PR can flip to failure and leave the queue: accepted and documented here (oldest first is the finish-first order).

## Risk
* Medium: a PR with no `wip-cap` check yet (right after the merge) waits up to 15 min for the schedule. A wrong title class (a product PR titled `pipeline:`) escapes the cap: the file-based class would need the files API per PR; noted for the Lead.
* P-717 (b) says a new blocking check starts report-only for 24 h / 10 runs before joining queue_conditions. The brief (P-1093/P-1090) asks for the queue condition now. **Question for the tech lead:** merge as is (my recommendation: the founder decided the cap today and the check is a plain count), or ask me to split the two `.mergify.yml` lines into a follow-up after 24 h of runs.
* Pipeline files: the founder's merge (Claude Approvals holds them).
* Every PR event now also starts the 1-minute no-op `wip-cap-trigger` run (one Linux job each, under the 180-job cap).

On the demo: nothing (pipeline only). Cost: US$0. Context share: small.

## Questions
See Risk (P-717 (b) report-only period).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpd4akZsXngvicGkLY
