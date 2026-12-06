# PR (R1.106 CS-106c, the case's assessment shows its grid scores and the lead's frozen result): comments staged by the lane

Posted by: runtime lane (branch claude/runtime-cs106c), 6 Dec, for Lead 32. Lanes never open a PR: the qa PR opener App opens it with `qa/reviews/claude-runtime-cs106c.pr-body.md` (pr-body-check.py PASS).

Already done by the lane:
* j_106 W5 PASS on two fresh isolated copies (5/10 journeys pass, baseline 4/10).
* `check_cs106c_case_scores.ts` 45/45; every suite the change touches PASS (c69_runs 98, c69_gates 87, c69_page 55, b148 13, as1m 52, as1s 34, as1c 14, fo8 44, csk1 64, csk1s 33, css1 55, csv1 100, sh3 85, prisma_schema 8, qa621 16, pf23m 15); typecheck PASS (no new type errors); four mutations, each caught.
* Migration slot `20261205230000`, after main's newest (`20261205213000`).
* Main merges cleanly (no new migrations on main since).

## Review round lines (post in order)
Reviewer: Changes 4a5747130bea01a3d9dd1d948b89bd87b04860e3
Reviewer: Block 9c04eb8e6523e43357db2adafc7be784ef2f81f2
Fresh reviewer: Approve 984cc4608ca3588ffeacc96d2d832da3c48d597f

## Questions for the tech lead (one PR comment each)
1. Question for the tech lead: the first Done-when line wants a case run on AS-1c's cited Express Entry release equal to AS-1c's worked profile. That release is not on main (AS-1x #4993 open), so the suite proves the same path on its own Sample grid. Recommendation: accept the Sample-grid proof; add one line to AS-1c's suite when AS-1c merges.
2. Question for the tech lead: on main the lead side's door returns no scores (AS-1x adds `withScores`), so "From the lead" shows no points table until then; the suite checks the case shows exactly what the payload carried. Recommendation: nothing here; AS-1x fills it.
3. Question for the tech lead: `case_client` has no row-level security, and now holds a copy of the lead's result from `fo_assessment` (which has RLS). Recommendation: a CS-W follow-up row adding the firm policy to `case_client`.
4. Question for the tech lead: FO-8's `POST /api/runtime/clients/:id/open-case` accepts a `principal` in its body that replaces the offer's; a hand-made staff call could open the offer's case for another person, whose page would show the lead's result. Recommendation: a small FO-8 follow-up dropping `principal` from that body or checking it.
5. Question for the tech lead: `api/src/MODULE.configuration.md` says assessments.ts imports the engine directly "until CS-106c"; this PR keeps the direct import (the case assesses its pinned snapshot; the port takes release ids). Recommendation: drop "until CS-106c" from that card line, or name a row for the move.

## Gate line (post as is)
Reviewer: Approve 984cc4608ca3588ffeacc96d2d832da3c48d597f

That is the last commit with code. Every commit after it adds only records files (`screens/CS-106c/` review files and these two `qa/reviews/` files), so the code is byte-identical to 984cc4608c (`git diff 984cc4608c HEAD -- ai-workers/problem-1-pathway-setup-and-form-filling/prototype` is empty).

## Gate line after the merge of main (Lead 34, 6 Dec 07:2x IST)
`07927e73a1baf9582c7908e9ea2303a0e22d0802` is a pure merge of main (no conflict) that brings in `07c0cd840a`, the fix for pr-suites part 6. None of this PR's own files differ from `6b6ba0485b` or from the approved code head `984cc4608c`. `migration-slots.py check origin/main..HEAD`: PASS.

Reviewer: Approve 07927e73a1baf9582c7908e9ea2303a0e22d0802

The commit after `07927e73a1` adds only this records file. If the label guard needs the exact head, name the PR's head at posting time: its code is the same as `07927e73a1` (`git diff 07927e73a1 HEAD -- ai-workers/problem-1-pathway-setup-and-form-filling/prototype` is empty).
