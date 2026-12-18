# Brief PIPE-FINISH-FIRST-3: three pipeline fixes the founder chose (Lead 19, 18 Dec 16:4x IST)

Founder decision, typed to Desk 6 at 16:3x IST: "do whatever you recommend". It says YES to all three: P-1115, P-1116 and P-1117 (DECISIONS). Background: P-1112, P-1113, and https://github.com/expat-ready/xpatready/pull/7690 / https://github.com/expat-ready/xpatready/pull/7698 (merged 18 Dec).
One cloud lane, **three PRs in this order, one at a time** (different files; each PR needs the founder's merge click because it changes pipeline files). Title prefix `pipeline:`. Opus 5.5 medium (P-788). Opus review (P-303), diff-only re-review. Label after Approve (P-277). Merge main only on a conflict (P-270). Live AI off. Ask questions as "Question for the tech lead" PR comments. Stop after 3 tries on any red you cannot explain, and write it in the PR.

## PR 1: WIP-CAP-APPROVED (P-1115; do this first: it is blocking approved PRs right now)
Today `product/tools/wip-cap.py` (from #7690) counts every OPEN product PR, with a cap of 8. At 16:1x IST 8 slots were held by open PRs, two of them unapproved and with no push for 3-4 days (https://github.com/expat-ready/xpatready/pull/6527, https://github.com/expat-ready/xpatready/pull/7039). Meanwhile approved PRs failed wip-cap: https://github.com/expat-ready/xpatready/pull/7700, /7678, /7703, /7682, /7715.
Change: count only product PRs that are **approved and unmerged**: label `review: approved`, or a "Reviewer: Approve <full head sha>" comment on the current head. Cap 8 (WIP_CAP still overrides).
Exempt, never counted and always passing:
- qa PRs (title `qa:`, or only qa/ or tests files, as today)
- review-only PRs
- a "fix-own-red" PR: an approved PR whose new head came from its own lane fixing its own red check. It keeps its slot (rule 1, kept).
- urgent and dependabot PRs, as today.
An unapproved PR always passes wip-cap; it cannot queue anyway without an Approve. The finish-list label keeps its place in the slot order.
Done when:
- `wip-cap.py --self-test` covers: 9 approved → the 9th fails; 20 open with 3 approved → all pass; a fix-own-red push keeps its slot; qa, urgent and dependabot exempt.
- The PR body lists, from live data at its head, which open PRs pass and fail.
- check-main-green.sh / pr-rules stay green.

## PR 2: MAIN-REVERT-AUTO (P-1116)
Today the `main-revert` workflow (#7698) opens a revert PR labelled urgent AT ONCE when a pr-suites push run on main is red. That PR still needs a reviewer Approve, and nothing merges it by itself.
Change:
1. **30-min grace.** When main goes red, wait 30 min. Then check again: if a newer pr-suites push run on main is green, or a fix PR merged, do nothing (write why in the run summary). If main is still red on the same suite, open the revert PR as today.
2. **No reviewer for an exact inverse.** A PR on `claude/main-green-revert-<12 hex>` whose diff pr-rules proves to be exactly the inverse of one merge (PIPE-CLEAN-REVERT) passes Claude Approvals without a reviewer line.
   - Load the claude-approvals skill BEFORE touching `.claude/approvals.yml` or classifiers. Only this branch pattern AND the proven inverse may skip the reviewer; a revert PR edited by hand must not.
   - Mergify then merges it by itself through the urgent queue, with the other checks unchanged (ci, pr-rules, pr-suites, gates).
3. The reverted PR's lane gets a comment on its PR: the red suite, the run id, and "re-open with the fix".
Done when:
- check-main-green.sh covers: red then green within 30 min → no PR; red for 30+ min → PR; an edited revert → reviewer still required.
- The PR body names every setting changed (branch ruleset, approvals policy, .mergify.yml) and the undo for each.
- A dry run on a planted red commit in a scratch branch shows the timeline.
Breaker: yes. The bypass touches who may merge without review.

## PR 3: RECORDS-FIRST + FOUNDER-CLICK (P-1117)
Today records PRs take a median 149 min from open to merged (n=10, 18 Dec). The records queue is listed last and shares the 2 parallel check places with product batches. Only `urgent` has high priority.
Change, in `.mergify.yml` priority_rules (docs.mergify.com/merge-queue/priority):
- records-only PRs (every file a record, by records-only.sh's definition) and pipeline PRs get priority high, beside urgent.
- Pipeline PRs (those the founder merges) get the label `founder-click`, set by a Mergify label action or a small workflow, so the desk can page the founder the moment the checks are green.
- Add an Enforcer line or a desk check: a `founder-click` PR green for 10+ min goes on the founder's list.
Done when:
- The PR body shows a records PR opened after this merges landing in ≤ 45 min (measure the first 3), with no product batch waiting more than one records run (~10 min).
- The founder-click label appears on this PR itself.
- The undo is written next to each new rule.
