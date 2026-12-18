Title: records: ENFORCE-FINISH-FIRST 5/5 — proposal: main merges product PRs only through the merge queue (ruleset + Mergify protection; founder's click)

## What and why
P-1090 (rules by tool) and P-1093 (finish-first): items 1-2 put the WIP cap and the finish list in Mergify's queues; a hand merge of a product PR would skip both. This PR adds **only a proposal file** (`product/design/main-ruleset-merge-queue-proposal-2026-12-18.md`): the exact ruleset JSON, the `.mergify.yml` merge protection that scopes it to product paths, and the founder's click steps. Rulesets are repository settings: nothing was applied by the lane.

Read before writing (18 Dec, `gh api .../rulesets`): ruleset 27251848 requires `pull_request` + `ci` with no bypass; Mergify (app 10562) already posts `Mergify Merge Protections` on every PR head. Proposal: a Mergify `merge_protections` rule "files in product paths → in the queue", and `Mergify Merge Protections` added as a required check. No bypass actor: a ruleset cannot scope a bypass to one queue, so the path scope (pipeline and records PRs match no protection) gives "bypass only for the pipeline queue" without one.

## Done when, with evidence
* The proposal file exists with the exact ruleset JSON (a PUT body for ruleset 27251848, derived from the live one: only the second required check is new), the Mergify snippet, the founder's steps in order, the undo, and the emergency route.
* `python3 -c 'import json,re; t=open(F).read(); json.loads(re.search(r"```json\n(.*?)```", t, re.S).group(1))'` → exit 0 (the JSON parses); `yaml.safe_load` of the YAML block → exit 0.

Mutation: none (a records file; no code).
Duplicate check: searched `product/design/` (a9-gate-actionlint.md covers actionlint, LR-057's runner settings), open PRs (gh), `.mergify.yml` (no merge_protections rule); none.
Docs read: none reachable (docs.mergify.com and docs.github.com are not on this container's network); the proposal marks the open question (does a merge protection with `queue-position >= 0` block queue entry under `auto_merge_conditions: true`?) and lands part 1 first as a `ruleset-trial`-label trial so a wrong answer holds one PR, not all.
Explainer: once applied, a product PR can merge into main only from Mergify's queue, so the 8-PR cap and the finish-list order cannot be skipped by a hand merge.

## Risk
None from this PR (a records file). The proposal's own risks are listed in it.

On the demo: nothing. Cost: US$0.

## Questions
* Question for the tech lead: yes to the proposal → I open part 1 (`.mergify.yml` merge protection, founder's merge), then the founder clicks part 2.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpd4akZsXngvicGkLY
