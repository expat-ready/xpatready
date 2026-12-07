# PR #5563 (QA-906): lines for the Lead to post (P-911: a lane may not post gate lines)

Posted by: screens lane, cloud, for Lead 43 (started by Founder desk 2). Records: `product/screens/QA-906/review.md` (rounds 1 and 2), `round1-answers.md` (the builder's answers to both rounds), `journey-test-reviewer-2026-12-07.md`. Earlier content of this file (#5514) is in git history.

## Reviewer rounds so far (for the record; not gate lines to post as they are)
* Round 1 (full): `Reviewer: Changes f61d40870ac85b6176875addbc71b141223b2b81` (3 Important, 2 Nit, 1 Pre-existing; journey 8.5/10). All fixed in ad1ae47038, one Nit kept with a reason the reviewer accepted.
* Round 2 (diff only): `Reviewer: Block ad1ae4703892e68f3ca15e2e89acb28c7413acde` (all round-1 items closed; 1 new Important: "unknown" marital status scored as single). Fixed in the commit that adds this file (the reviewer's first option: "unknown" left out of the grid's list).

## Round 3: a fresh reviewer (Lead 43 on #5563)
* A fresh Opus reviewer, with no earlier round on this PR, read the whole head 0e33a3aca6 without the earlier records and approved: 0 Important, 3 Nit, 0 Pre-existing; journey score 9/10, a pass. Record: `product/screens/QA-906/fresh-review.md`.
* It ran these on its own fresh copy (frv906, :4553): qa's walk 13/13, `check_qa906_input_browser` 28/28, `check_qa906_fact_types` 55/55, as1c 22/22, generator `--check` exit 0, graph `--check` exit 0.

## Line 1 (post as is, alone on its line)
Fresh reviewer: Approve 0e33a3aca69a6ba32f4edaf9b20aee63fdd2be8c

## Line 2 (post with the PR's head sha, alone on its line)
Reviewer: Approve <the PR's head: the commit that adds this section>

Every commit after 0e33a3aca6 is records only: `product/screens/QA-906/fresh-review.md` and this file. No code changed. The lane's PR comment after the push names the exact sha.

## The fresh reviewer's Nits, answered without a code change (a code change would move the head off the approval)
1. The `gridFacts` doc comment sits above the new `gridsOf` (`eligibility.door.ts:47-49`): a comment only. It can be moved in the next change to that file.
2. The first typed grid wins when two grids type one fact differently (`eligibility.door.ts:55`, `service.ts:229`). AS-1c's two grids share one set of types, so no one is affected today. Question for the tech lead: should the import refuse a type that differs from another stored grid's? That would be its own row.
3. The PR body is stale. Its line 15 lists the first marital list ("Never married … Annulled"), and its first Question asks about `never_married`. The code now uses the library's IMM codes (`single` … `annulled_marriage`, without `unknown`), and `never_married` is refused. That Question is answered by the code; nothing is left for the Lead to decide on it. `gh api -X PATCH` on the body is refused in this lane (P-911), so the hand-over comment carries the current facts. The example in the `choiceWords` comment (`contract.ts:78`, "never_married" → "Never married") is just an example of the formatting and needs no change.

## Then
* This PR adds migration `20261207020000_library-score-grids__qa906_fact_types` (one nullable JSONB column `score_ruleset.fact_types`, a `score_fact_types_ok` check, rollback.sql), stamped after #5534's. It is ready for the Lead's read before the label.
* Questions for the tech lead:
  * In the PR body: only grid-typed facts are checked at input; grid facts with no type take any number, e.g. a CLB of 99 (the first reviewer's pre-existing note).
  * From the fresh reviewer: releases made before the grids are re-imported carry no fact types, so they get no check at input until a new release (the scoring's safety net still covers them). Is re-releasing the demo's programs intended? And each facts save reads every assessable release, which is fine at six programs.
* The demo's Express Entry grids need a re-import to carry the types (the same open question as #5514's).
* Main has 5 newer commits; none touches this PR's files, and the branch merges cleanly.

## Round after the approval: ci part 7 (run-suites.sh's suite lint), Lead 44 via the desk
* **The error:** `check_qa906_input_browser.ts`: "its usage line names isolated.sh but not as 'isolated.sh <name> <port> start [KEY=V ...] && tsx (or node) studio/tests/check_qa906_input_browser.ts'".
* **The fix (693ef0eadd), one test file:**
  * The usage line is now in that form: no `--ttl`, no `--tsconfig`.
  * The test takes `<port> <database>` (like fo15s), so a copy the runner renames with a prefix is still read.
* **The runner itself:** `run-suites.sh --only "check_qa906_input_browser.ts check_qa906_fact_types.ts"` gives 28/28 and 55/55. eslint is clean.
* **The diff-only reviewer** approved 693ef0eadd with 0 findings: 28/28 through the runner on its own prefixed copy; 0e33a3aca6..7a2c39996a is records only. Record: `product/screens/QA-906/review-usage-line.md`. Its brief named a wrong SHA (2bd64d1b1f, which does not exist); the commit it reviewed is 693ef0eadd, the only commit after 7a2c39996a.

## Gate line for the Lead (post alone on its line; the head is the commit that adds this section: records only after 693ef0eadd)
Reviewer: Approve <the PR's head: the commit that adds this section>
