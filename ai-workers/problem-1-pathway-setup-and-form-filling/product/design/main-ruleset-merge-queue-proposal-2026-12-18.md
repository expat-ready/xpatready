# Proposal: main accepts a product merge only through the merge queue (ENFORCE-FINISH-FIRST item 5; P-1090, P-1093)

Status: **proposal, not applied.** Rulesets are repository settings: the founder clicks them (or runs the one command
below from his login). The lane changed nothing on GitHub. Pipeline files and this proposal are the founder's merge.

## Why
P-1090: rules enforced by tools, not text. Items 1-2 (wip-cap, finish-list) live in Mergify's queues; a product PR
merged by hand on GitHub skips both. Today that is only detected after the fact (`tools/queue-only-merge.py`, the
Enforcer's C09, "QUEUE-ONLY-MERGE"). This makes it impossible instead: on `main`, a PR with product files merges
only when Mergify's merge protections pass, and the protection for product files is "it is in the merge queue".

## What exists now (read 18 Dec 2026 ~08:0x IST, `gh api repos/expat-ready/xpatready/rulesets`)
* Ruleset 27251848 "main: PR + ci required" (active, `~DEFAULT_BRANCH`): rule `pull_request` (0 approvals, merge/squash/rebase allowed) and rule `required_status_checks`: `ci` (integration 15368, GitHub Actions), not strict. `bypass_actors: []`.
* Ruleset 27251101 "main: no force push or delete (A)": `deletion`, `non_fast_forward`. Unchanged by this proposal.
* Mergify (app id 10562) already posts two check runs on every PR head: **`Mergify Merge Protections`** and `Mergify Merge Queue` (seen on PR 7657's head, both `neutral` after its merge). `.mergify.yml` has `merge_protections_settings: auto_merge_conditions: true` and no `merge_protections` rule.

## The change (two parts, applied together)

### Part 1: `.mergify.yml`, a merge protection for product paths (a pipeline PR, founder's merge)
Product paths are exactly the product queue's own pattern (`queue_rules` product, "at least one file outside the
pipeline and records paths"), so pipeline and records PRs match no protection and pass as today:

```yaml
merge_protections:
  - name: product merges only through the queue (P-1090, P-1093)
    description: A PR with a product file (outside the pipeline and records paths) merges only from Mergify's merge queue, so wip-cap and the finish list cannot be skipped by a hand merge.
    if:
      - base = main
      - files ~= ^(?!(\.github/|\.githooks/|\.mergify\.yml$|\.claude/|AGENTS\.md$|CLAUDE\.md$|ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/|ai-workers/problem-1-pathway-setup-and-form-filling/product/([^/]+/)*[^/]+\.(md|png|jpe?g|gif|webp|svg|txt|html)$))
    success_conditions:
      - queue-position >= 0
```
To verify before merging (the lane could not reach docs.mergify.com from its container): that `queue-position >= 0`
is accepted in `success_conditions` and holds for a PR while Mergify merges it from the queue (Mergify's own
"Configuration" check on that PR validates the syntax; one product PR through the queue proves the rest).
Fallback if it is not: `check-success = Mergify Merge Queue`.

### Part 2: ruleset 27251848, one more required check
`Mergify Merge Protections` (integration 10562) joins `ci`. GitHub counts `success`, `neutral` and `skipped` as
passing, so a PR no protection matches (pipeline, records) is not held; a product PR not in the queue is.

Exact body for `PUT /repos/expat-ready/xpatready/rulesets/27251848` (everything else as it is now):
```json
{
  "name": "main: PR + ci required",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
  "rules": [
    { "type": "pull_request",
      "parameters": { "required_approving_review_count": 0, "dismiss_stale_reviews_on_push": false,
                      "required_reviewers": [], "require_code_owner_review": false,
                      "require_last_push_approval": false, "required_review_thread_resolution": false,
                      "allowed_merge_methods": ["merge", "squash", "rebase"] } },
    { "type": "required_status_checks",
      "parameters": { "strict_required_status_checks_policy": false, "do_not_enforce_on_create": false,
                      "required_status_checks": [
                        { "context": "ci", "integration_id": 15368 },
                        { "context": "Mergify Merge Protections", "integration_id": 10562 } ] } }
  ],
  "bypass_actors": []
}
```

### Bypass: none, on purpose
The brief asks for "bypass only for the pipeline queue's merges". A ruleset cannot tell one Mergify queue from
another: a bypass actor (the Mergify app, or the founder's login that `merged_by` shows on queue merges) bypasses
**every** merge it makes, product included, which would undo the rule. The path scope in part 1 gives the intended
effect without a bypass: the pipeline and records queues' PRs match no protection, so their merges pass.
Emergency route (as now, `.mergify.yml` header: "the founder merging by hand"): for a product PR this now needs the
founder to set the ruleset to "Evaluate" (Settings, Rules, Rulesets, the ruleset, Enforcement status) for the
minute of the merge, then back to "Active". The Enforcer's C09 keeps listing any merge around the queue.

## Founder's steps (in this order)
1. Merge item 1 (wip-cap) and item 2 (finish-list) first, then the PR that adds part 1 to `.mergify.yml` (the lane
   opens it on the tech lead's yes to this proposal). Wait for one product PR to merge through the queue with
   `Mergify Merge Protections` green on its head.
2. GitHub, repository **Settings → Rules → Rulesets → "main: PR + ci required"**.
3. Under **Require status checks to pass**, **Add checks**, type `Mergify Merge Protections`, pick the one from
   **Mergify**. Keep `ci`. Leave "Require branches to be up to date" off (as now).
4. **Bypass list**: leave empty. **Save changes**.
   Same thing from the founder's login, one command: `gh api -X PUT repos/expat-ready/xpatready/rulesets/27251848 --input <the JSON above saved as a file>`.
5. Check: open any product PR that is not queued; its merge box shows "Required: Mergify Merge Protections"; a
   pipeline or records PR shows it passing.
Undo: remove the check from the ruleset (step 3 in reverse); then delete part 1.

## Risks
* A product PR merged while the protection's condition is evaluated wrongly would be held: step 1's proof run
  catches it before the ruleset changes.
* Mergify down → no product merges (as today: the queue does them all).
* Records-only and pipeline-only PRs are unaffected; a mixed PR (pipeline + product files) counts as product, as
  in the queues.
