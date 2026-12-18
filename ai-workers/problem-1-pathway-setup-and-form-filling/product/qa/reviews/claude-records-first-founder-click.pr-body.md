Title: pipeline: RECORDS-FIRST + FOUNDER-CLICK — records and pipeline PRs get priority high; founder-merge PRs are labelled and listed once green 10 min (P-1117)

## What and why
Founder P-1117 (typed to Desk 6, 18 Dec 16:3x IST, "do whatever you recommend"; brief PIPE-FINISH-FIRST-3 PR 3, Lead 19). Records PRs take a median **149 min** from open to merged: the last 10 merged were 53, 68, 89, 106, 139, 158, 251, 272, 285, 340 min (#7664, #7694, #7684, #7683, #7705, #7719, #7637, #7648, #7686, #7613; median 148.5). The queue `records` is listed last and shares the 2 parallel check places with product batches; only `urgent` had priority high.

* `.mergify.yml` `priority_rules` (docs.mergify.com/merge-queue/priority, as this file's existing urgent rule reads it: "puts it ahead of the others in whatever queue it joins, never by stopping a running batch"):
  * `records-first`: every file a record (the queue `records`' own `-files ~=` pattern, records-only.sh's definition) → **high**. Undo: delete the rule.
  * `pipeline-first`: every file a pipeline path or a record, at least one not a record (the queue `pipeline`'s own two patterns) → **high**. Undo: delete the rule.
  * Both `allow_checks_interruption: false`: a running product batch finishes first, so a product batch waits at most one records or pipeline run (~10 min).
* `.mergify.yml` `queue_rules` order (review round 1, I1): **`pipeline` and `records` move before `product`** (order now urgent, verdicts, pipeline, records, product, product-alone; was …, product, product-alone, pipeline, records, P-861). I could not confirm from Mergify's docs that `priority_rules` rank PRs **across** queues (this file's own urgent comment says "ahead of the others in whatever queue it joins"); if they rank only within a queue, the two rules above change nothing, because every records PR is in `records`. Listing the queues earlier works under either reading. Routing is unchanged: pipeline's and records' file conditions and product's never both hold (product needs a file outside the pipeline and records paths), and all 201 routing cases pass unchanged. Undo: move the two queues back after product-alone.
* `.mergify.yml` `pull_request_rules` → `founder-click` (label `toggle`): a PR to main where Claude Approvals **fails** (it blocks every gate path: the founder merges those) or a file is a gate path (`.github/`, `.githooks/`, `.mergify.yml`, `AGENTS.md`, `CLAUDE.md`, `REVIEW.md`, any `.claude/`, so the label is there before Claude Approvals reports) gets the label; it goes when neither holds. A label only: no queue reads it, no merge or queue action (conformance-check.py's rule). Undo: delete `pull_request_rules`.
* `product/tools/founder-click-list.py`: lists open, non-draft `founder-click` PRs whose `ci`, `pr-rules`, `pr-suites` (and `gates` when it ran) are all green for **10 min or more** ("green since" = the latest completion; Claude Approvals left out, it fails on purpose there). Read-only. Undo: delete the file and its lines below.
* **Desk/Enforcer line** (`.claude/skills/enforcer/enforcer.sh`): those lines go first on C19's founder-pending list, which is in every Enforcer report and every `DESK:` line, so the desk pages the founder. Not a new check: A529 caps the Enforcer at 21 and it has 21. Unreadable → the list says so. Undo: delete the three lines after `c19 …` and the SKILL.md table words.
* `product/screens/B119/check-queue-rules.py`: the priority rules must be urgent, records-first, pipeline-first, each high with no interruption; 9 priority cases (records, qa records, pipeline tool, workflow → high; product, product with a record, product titled `records:`, test file → medium; urgent product → high); records-first must be the queue `records`' own pattern; `pull_request_rules` must be founder-click's toggle alone, with 7 cases; 5 new mutations. `ci.yml`: founder-click-list.py's self-test joins the tools' list.

## Done when, with evidence
Run in this cloud lane's copy, branch from origin/main `f850a0fe`:
* `python3 product/screens/B119/check-queue-rules.py` → **exit 0, 201 passed / 0 failed** (the expected order is now urgent, verdicts, pipeline, records, product, product-alone; every routing case unchanged) (via `check-mergify-scopes.sh`: 350 checks PASS). The 5 new mutations are caught (records-first counting a product file, pipeline-first losing a clause, records-first interrupting, founder-click also queueing, founder-click missing `.github/`).
* `python3 -I product/tools/founder-click-list.py --self-test` → **exit 0, 9 PASS** (round 1: the line puts the ask before a 40-character title and stays within the DESK line's 110 characters): green since the latest of ci, pr-rules and pr-suites; Claude Approvals' failure ignored; red ci, running ci, missing pr-suites, failed gates → not green; skipped gates → green; a re-run counts its newest run; listed only when labelled, not a draft, green 10+ min (exactly 10 included); the line's words.
* `founder-click-list.py list` against GitHub now → exit 0, no line (the label does not exist yet).
* `enforcer.sh --self-test` → exit 0 (as on main); `check-docs.sh` → docs OK.
* **The label on this PR itself:** Mergify reads `pull_request_rules` from main, so I add `founder-click` to this PR by hand now (it touches `.mergify.yml`); after the merge Mergify sets it on every such PR.
* **Measured after the merge (pending, P-1117's test):** the first 3 records PRs opened after this merges, open → merged ≤ 45 min each, and no product batch waiting more than one records run (~10 min). Command (the desk or the Lead runs it and adds the numbers here):
  `gh api "repos/expat-ready/xpatready/pulls?state=closed&per_page=50&sort=updated&direction=desc" --jq '.[]|select(.merged_at!=null and (.title|test("^records:")))|"\(.number) \(.created_at) \(.merged_at)"'`
  and Mergify's queue page for product batches' wait. If a records PR takes over 45 min, the cause goes here (most likely: no free check place while 2 product batches run, since no interruption).

Mutation: see above.
Duplicate check: searched BACKLOG*.md and open PRs (REST list) for records priority / founder-click; the existing `founder-click-guard.sh` is a different thing (a Stop-hook guard against asking the founder to click); none.
Docs read: docs.mergify.com is not reachable from this container (DNS refused) and Mergify's docs repository could not be attached; the `priority_rules` form copies this file's own `urgent` rule (Lead 7, 13 Dec, which cites docs.mergify.com/merge-queue/priority), and the `label` action's `toggle` is from memory of Mergify's docs: **unconfirmed, please check on the Mergify config summary check of this PR** (it validates the file).
Explainer: notes and pipeline fixes now go ahead of product code in the merge line instead of last, without stopping anything already being tested; and a PR only the founder can merge is marked, and shows up on the founder's list as soon as its checks have been green for 10 minutes.

## Risk
* High priority for records and pipeline PRs means product batches can wait behind a records or pipeline run (~10 min) more often; with max_parallel_checks 2 and no interruption, never more than one such run per place.
* With pipeline and records listed before product, a waiting product batch is checked after any waiting records or pipeline batch, whichever reading of Mergify holds; never interrupted. Records batches run up to 6 PRs, so one records run serves many.
* `founder-click` toggles (review nit 4): on a guard-script-only PR, every push re-runs Claude Approvals, so the label comes off while it is pending and back on when it fails; each toggle starts a no-op wip-cap-trigger run, and the PR is off the list for that window. Harmless.
* A Claude Approvals failure for another reason (an outage) also sets `founder-click`; the list then pages the founder for a PR that is not theirs. Rare; the toggle removes it when the check passes.
* Pipeline files: the founder's merge.

On the demo: nothing. Cost: US$0. Context share: small.

## Review
* Round 1 (`39561315`, fresh Opus reviewer, REVIEW.md): **Changes**. Sound: the regexes are the queues' own, nothing new can queue or merge, founder-click matches approvals.yml (Claude Approvals concludes `failure`, app `claude`, on #7698 and #7690), greenness logic, enforcer quoting, the cases really evaluate. I1 (priority across queues unproven, the core claim): answered by moving pipeline and records before product (works under either reading). Nit 2 (a doubled "unreadable" and a missing tool skipped silently): fixed. Nit 3 (the DESK line cut the ask): fixed, ask first, title 40 chars. Nit 4 (label toggles while Claude Approvals runs): written under Risk.

## Questions
* **Question for the tech lead:** brief order is one at a time; #7754 (P-1115) waits on your round-3 line, #7752 (P-1116) is approved. This one stays a draft until you say otherwise.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJs5SegePn4TwtH29yR
