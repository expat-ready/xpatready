Title: tooling: merge queue control plan — urgent queue and priority, qa PRs to verdicts (.mergify.yml)

**Founder said yes** (via Founder desk 5, about 18:0x IST on 13 Dec) to the pipeline control plan. Lead 7 asked for this PR. It changes `.mergify.yml`, plus the queue-routing test that runs on every PR (`product/screens/B119/check-queue-rules.py`; without that update, CI fails on the new queue). The founder merges it through the queue.

## What changes, with Mergify's docs for each key

1. **`priority_rules`**: one rule, `label = urgent`, priority `high`, `allow_checks_interruption: false`.
   - [Using Priorities](https://docs.mergify.com/merge-queue/priority): `high` is 3000; a PR that matches no rule gets `medium` (2000).
   - With `allow_checks_interruption` false, "a pull request with higher priority will be inserted just after the pull requests that have checks running". A running batch is never restarted.
2. **A new queue `urgent`**, listed first: `batch_size: 1`, with product's checks and product's `merge_conditions`.
   - Checks: Claude Approvals, ci, pr-rules, pr-suites, gates, and xfa-engine for engine changes. Merge conditions: ci, and skeleton when its paths are touched.
   - It takes PRs labelled `urgent` that carry app code (product's own product-file pattern). An urgent pipeline or records PR keeps its own queue, ahead of the others there by priority.
   - [Using Queue Rules](https://docs.mergify.com/merge-queue/rules): "A pull request goes to the first queue rule whose `queue_conditions` it matches, in the order the rules are written". The same page covers `batch_size`, `batch_max_wait_time` and `batch_max_failure_resolution_attempts`.
3. **qa PRs go to `verdicts`, not product.** What marks a qa PR today is its `qa:` title.
   - No label or branch marks them. Their branches are `claude/<random>`, and the last 11 merged qa PRs had no common label.
   - New condition: `title ~= ^qa:`, and every file is a record or sits under `product/qa/` or the studio's `tests/`. A PR with a file that is not a record also needs `gates` green, as product does.
   - The old condition was "every file a record and `qa/CAPABILITIES.md` changed" (P-664). Of the last 11 merged `qa:` PRs, only 2 met it (https://github.com/expat-ready/xpatready/pull/6774, https://github.com/expat-ready/xpatready/pull/6699). The other 9 went to records, or to product when they carried test code (https://github.com/expat-ready/xpatready/pull/6815, https://github.com/expat-ready/xpatready/pull/6817, https://github.com/expat-ready/xpatready/pull/6818 and others).
4. **Product batch size stays 2.** Nothing else in the file changes.

## The urgent condition: what can tell the Lead from a lane

**Nothing can. This PR claims no such protection.** I checked the four candidates:

| Candidate | Why it can't separate them |
|---|---|
| Who opened the PR, who reviewed it, who commented (`author`, `approved-reviews-by`) | Of the last 100 PRs, 25 were opened by the shared user login (the founder and every agent session post as it), 27 by the qa-pr-opener App and 48 by Mergify. Labels are added by that same login (for example "review: approved" on https://github.com/expat-ready/xpatready/pull/6852). |
| The qa-pr-opener App (`author`) | It opens a PR for any session that pushes a `…pr-body.md` file, Lead or lane. |
| The Claude Approvals check (`check-success = @<app>/Claude Approvals`, [qualified check names](https://docs.mergify.com/configuration/conditions)) | It can't be forged, but it passes on any routine change, whoever pushed it. It says nothing about who asked for urgency. |
| A label workflow behind a protected environment (a required reviewer) | The reviewer would be the same shared login, and every agent holds its token, so a lane could approve its own deployment through the API. |

**What this PR does instead:**
- `label = urgent` decides only the order. Every gate still applies, and an urgent PR is checked alone. Misuse can jump the queue, but it can't merge anything that fails a check.
- **Backstop, not in this PR:** the Enforcer's C09 should list every merge that carried the `urgent` label, so each use is seen within 15 minutes. That is a change to `.claude/skills/enforcer/enforcer.sh`, a separate pipeline PR.
- Real separation needs a second GitHub identity that agents don't hold, such as a founder-only account or a GitHub App the agents can't use. That's for the founder to decide.

## Proof (run in a scratch copy of main c3c39012cd)

- Mergify's JSON schema (https://docs.mergify.com/mergify-configuration-schema.json): the new `.mergify.yml` validates, with queues `urgent, verdicts, product, product-alone, pipeline, records`.
- `check-queue-rules.py`: **187 passed, 0 failed**.
  - New cases: 11 urgent cases (app code, migration, R1 proof, no gates, Claude Approvals red, draft, engine change without xfa-engine, pipeline, records, qa verdict, fork) and 6 qa cases (test code with gates, without gates, records only, a helper outside `tests/`, a tool, the same notes without a `qa:` title).
  - New deliberate breaks, each caught: 11. They include urgent without its label, a batch of 2, no gates, no product-file pattern, a different merge condition, an interrupting priority rule, product taking the label, urgent listed after product, and verdicts without gates.
- `check-mergify-scopes.sh`: PASS, 347 checks.
- `check-full-suites-when.sh`: 24 passed.
- `check-pr-migration-stamp.sh`: 11 passed.
- `check-ready-opener.sh`: 113/3, the same 3 failures as on main.
- `check-select-suites.sh` could not run here (the sandbox refused `mktemp`). CI runs it.

**Known gap, not changed here:** `conformance-check.py` is a report that the Lead's watch reads, not a CI check. It compares main with `design/engineering-approved-setup.json`, whose `queue_order` already fails on main (it predates product-alone). With this PR its `mergify.queue.verdicts` item fails too. Updating that file belongs in a records/design PR.

**Undo:** delete `priority_rules` and the queue `urgent`, and restore verdicts' two old lines (each comment says so).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
