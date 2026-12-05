Title: screens: PF-22s part 5 follow-up — the cf request limits on the page, and the fresh review records

## What and why
The follow-up Lead 16 asked for on #4880 (13:2x IST, 4 Dec: "The Nit and the two review records go in a follow-up after the merge, not on this branch"). Two things:
* **Fresh review 2, Nit 1:** the page's custom-field check (`cfProblem`) did not refuse what the list's own request check refuses first (`api/src/platform/custom-fields/filter.ts` `cfText`: a NUL or a lone surrogate, a value over 500 characters, more than 100 values). An address such as `?view=list&cf.notes=a%00b` showed the whole-list error "One field needs a change …" instead of frame L's "This filter could not be used" with Remove it.
* **The review records of #4880** that were kept out of that branch so its approved head stayed the head: the fresh reviewer's round 2 (`review-views-fresh.md`, also posted on #4880 at 04:39 UTC) and the second fresh review of `d395e3dc9` with its journey record (posted on #4880 at 07:2x UTC).

Done when: `tests/check_pf22s_views_browser.ts` passes on a fresh isolated copy, with a line that fails on the old `contract.ts` for the NUL, lone-surrogate, over-500 and over-100 values; Approve on the exact head.
Stop after 3 tries on any step: then a "Question for the tech lead" on this PR and stop.

Duplicate check: searched BACKLOG*.md (PF-22s), open PRs (none on `saved-views/`), main's code (`cfProblem`, `storable`); none.

## Plan
1. Refuse the request check's limits first in `cfProblem`, with `storable` mirrored from studio `ports/custom-fields.ts` (identical expression).
2. One pure line in the browser check, failing first.
3. Commit the three review records.

## What changed
* `web/src/modules/platform/saved-views/contract.ts`: `storable` (same as `ports/custom-fields.ts:37`); `cfProblem` refuses more than 100 values, a value over 500 characters, or one that is not storable, before the field's own rule. The comment no longer says "never 422s".
* `tests/check_pf22s_views_browser.ts`: one pure line (NUL, lone surrogate, 501 characters, 101 values refused; 200 characters and 100 values kept).
* `product/screens/PF-22s/`: `review-views-fresh.md` (round 2 added), `review-views-fresh-2.md`, `journey-test-fresh-reviewer-2-views-2026-12-04.md`.
* No API, schema or contract change.

## Checks and results
* The new line failed on the old `contract.ts` (`[null, …]`: the NUL value was let through) and passes now; the three Copilot lines still pass.
* `tsc -p web` and eslint on the touched files: clean.
* Review round 1 (Changes on 24a537068): Important 1 (the 501-character case was already refused by the field's 200 rule, so the line passed without the 500 limit) fixed: the case is now 501 units that trim to 3, plus a kept 500-unit case; with `v.length > 500` deleted the line fails, with it it passes. Nit (three reasons in one sentence) fixed: one sentence per reason.

Mutation: the new line is the mutation's test: without the limit line in `cfProblem` it fails (shown above).
Explainer: none (no explainer page for the sales screens).
Docs read: none (no new library API).

## Questions for the tech lead
None.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsPjVVhSfxoChrWE6K
