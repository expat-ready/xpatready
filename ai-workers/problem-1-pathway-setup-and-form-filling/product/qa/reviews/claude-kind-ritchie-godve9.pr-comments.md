# PR #5563 (QA-906): lines for the Lead to post (P-911: a lane may not post gate lines)

Posted by: screens lane, cloud, for Lead 43 (started by Founder desk 2). Records: `product/screens/QA-906/review.md` (rounds 1 and 2), `round1-answers.md` (the builder's answers to both rounds), `journey-test-reviewer-2026-12-07.md`. Earlier content of this file (#5514) is in git history.

## Reviewer rounds so far (for the record; not gate lines to post as they are)
* Round 1 (full): `Reviewer: Changes f61d40870ac85b6176875addbc71b141223b2b81` (3 Important, 2 Nit, 1 Pre-existing; journey 8.5/10). All fixed in ad1ae47038, one Nit kept with a reason the reviewer accepted.
* Round 2 (diff only): `Reviewer: Block ad1ae4703892e68f3ca15e2e89acb28c7413acde` (all round-1 items closed; 1 new Important: "unknown" marital status scored as single). Fixed in the commit that adds this file (the reviewer's first option: "unknown" left out of the grid's list).

## For the Lead (REVIEW.md §6: after a round-2 Block, the Lead chooses)
* (a) round 3 with the same reviewer on the diff ad1ae47038..head (one list entry, two test lines, records), or (b) a fresh reviewer on the whole head. Recommendation: (a), the diff is one list entry and the reviewer named this fix.
* The lane then stages the gate line here for the head the reviewer approves: `Reviewer: Approve <full sha>` (line below, filled in then).

## Line 1 (staged once the reviewer approves; post alone on its line)
Reviewer: Approve <the head the reviewer approves>

## Then
* This PR adds migration `20261207020000_library-score-grids__qa906_fact_types` (one nullable JSONB column `score_ruleset.fact_types`, `score_fact_types_ok` check, rollback.sql), stamped after #5534's: ready for the Lead's read before the label.
* Questions for the tech lead are in the PR body (Sample lists; only grid-typed facts checked at input; the reviewer's pre-existing note: grid facts with no type take any number, e.g. a CLB of 99).
* The demo's Express Entry grids need a re-import to carry the types (the same open question as #5514's).
