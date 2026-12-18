Title: pipeline: ENFORCE-FINISH-FIRST 2/5 — the label finish-list follows product/finish-list.txt; Mergify puts it ahead (P-1093, P-1090)

## What and why
Founder P-1093 ("Yes, finish-first"): 4 streams finish before anything new starts. P-1090: by tool, not text. This PR gives the Lead one record, `product/finish-list.txt`, and makes GitHub and Mergify follow it.

* `product/finish-list.txt` (new record, empty until the Lead lists entries): one PR number (`7012`, `#7012`) or row id (`GJ7`, `PL-11b`, `R1.52`) per line, in finish order; ` #` after the entry starts a comment; any other text after an entry (`#7012 Film 1`) is refused by `check`, never dropped.
* `product/tools/finish-list.py`: `plan` / `apply` / `check`. An open PR named by number, or whose title names a listed row id as a whole word (GJ7 never GJ70, GJ7-2 or PL-GJ7; R1.5 never R1.52; any case), gets the label `finish-list`; every other open PR loses it.
* `.github/workflows/finish-list.yml` (main's copy only: push to main on the file or script, `workflow_run` of `wip-cap-trigger` for a newly opened PR, schedule every 30 min, by hand). Token `pull-requests: write, issues: write, checks: write` (issues: write as the repository's other labellers, so the first add also creates the label). A label set with GITHUB_TOKEN starts no other workflow, so the job then runs main's `wip-cap.py post` itself (skipped with a notice until item 1 is on main).
* `.mergify.yml` `priority_rules`: `finish-list` (label) at **2500**: above the default medium (2000), below `urgent` (high, 3000) so a main-red fix still goes first; `allow_checks_interruption: false`. The label orders only; it routes nowhere and skips no check.
* `ci.yml`: the self-test, and `finish-list.py check` on the record (a records PR with a bad line fails ci). `check-queue-rules.py`: the expected priority rules, 3 route cases, 3 mutations.

Independent of item 1 (`claude/runtime-wip-cap`): either merges first; wip-cap.py already lets `finish-list` PRs through the cap first.

## Done when, with evidence
Run in this lane's cloud copy, branch from origin/main `627327e553`:
* `python3 -I product/tools/finish-list.py --self-test` → **exit 0**, 9 PASS / 0 FAIL: parse (numbers, `#n`, row ids, comments, blanks); a bad line named; `#7012 note` and `#7012<tab>note` refused, never dropped; **the label follows the file** (listed numbers and row titles gain it, GJ70/R1.52 do not); an unlisted labelled PR loses it; no change when already right; empty file removes all; closed PRs untouched. Mutation: removal branch disabled → 2 FAIL.
* `apply` end to end against a local stand-in GitHub API, now inside the self-test (so ci runs it): list `GJ7`, `3`; PRs #1 "GJ7 fix", #2 labelled off-list, #3 → exit 0: POST label on #1 and #3, DELETE on #2.
* `finish-list.py check` → exit 0 on the new file; exit 1 naming "line 2: 'bad line!'" on a bad file.
* `bash product/tools/check-mergify-scopes.sh` → **exit 0** (queue rules 193 passed, 0 failed; caught: finish-list outranks urgent, interrupts, missing). Mutation: the cases on main's `.mergify.yml` → FAIL "priority_rules are not urgent's (high) then finish-list's (2500)".
* `check-write-token.sh` exit 0 (44 passed), `check-workflow-security.sh` exit 0, `actionlint` exit 0, `ci-and-lists.mjs` exit 0, `check-docs.sh` exit 0.

Mutation: see above.
Duplicate check: searched BACKLOG*.md, open PRs (gh), main's tools and `.mergify.yml` (only `urgent` has a priority rule; `focus-list.md` gates starts, not queue order); none.
Docs read: none (no new library API; docs.github.com is not reachable from this container). Labels use the Issues labels endpoints (POST/DELETE `issues/{n}/labels`); `priority: 2500` is Mergify's numeric priority form beside the named ones the file already explains (high 3000, medium 2000).
Explainer: the Lead types a PR number or row id into finish-list.txt; within minutes those PRs carry `finish-list`, are merged ahead of others in their queue, and pass the 8-PR cap first.

## Review
* Lead 15 read of `a54fc6bb` (not blocking): (1) concurrency: fixed, `concurrency: group: wip-cap` (cancel-in-progress false), shared with wip-cap.yml, so the two wip-cap posts never race. (2) #7690 and #7691 share hunks in ci.yml, .mergify.yml and check-queue-rules.py: the second to merge gets main merged in on conflict (P-270).
* Round 1 (`2c0c093`): Changes. I1 (`#7012 note` silently dropped as a comment) fixed: refused by `check`, self-test cases added. Nits: `GJ7-2`/`PL-GJ7` no longer match; `issues: write` added; `plan` without `--prs` prints usage (exit 2). Question: the stand-in API test is now in the self-test (ci).

## Risk
* Low. A title that names a listed row by accident gets priority (order only, every check still applies).
* Pipeline files: the founder's merge.

On the demo: nothing. Cost: US$0. Context share: small.

## Questions
* Question for the tech lead: seed the file with the four streams' first entries (GJ7 first, PL-11b, SEC-3, SEC-5, Film 1 rows) in your next records PR; I left it empty rather than guess row ids.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpd4akZsXngvicGkLY
