# PR comments for expat-ready/xpatready#5092 (QA-J1, branch claude/determined-cerf-wcuc1u) — Lead 26 posts these

Comment 1 (the review line; round 3 asked for by Lead 26 for the "no journey yet" ruling):

Lead allows round 3: Lead 26, 5 Dec, for the ruling on the 14 Works rows with no journey (walk-plan.mjs and the test only).

Reviewer: Approve 448cd940d4dc2448ea2bdfd6de55ef20573b984a

(Rounds: 1 Changes ea731b37d (2 Important: uploads not overwriting on a re-run; "previous night" counted any run and fell
back across gaps), both fixed in 8013f6ba7; 2 Approve 8013f6ba7ea20c12a343424840269f0deb4ccf31; 3 Approve 448cd940d, diff
since 8013f6ba7 only, 0 Important. The head after 448cd940d adds only this file: records, no code.)

Comment 2 (checks on 448cd940d): `node studio/tools/walk-plan.mjs selftest` PASS T1-T26 (exit 0);
`tsx studio/tests/check_walk_plan.ts` 18 passed, 0 failed (exit 0; W15 nightly pass case, W16 workflow shape, W17 a FAIL
step fails the verdict, W18 Lead 26's ruling); `check_pf8r_nightly_job.ts` 6/6; `test-spd-2.sh` 103/103. On main: 81 Works
rows -> 66 journeys walked in 4 batches (20, 20, 20, 6) + 14 "no journey yet". nightly.yml unchanged since 8013f6ba7
(Lead 26: it stands). check-gate-b.mjs: 3 failures in records-PR re-check cases; gate-b is untouched here, not verified on main.

Comment 3 (open Nits, for a follow-up row; none blocks):
1. nightly.yml walks-report headline "P PASS, F FAIL of N Works rows" no longer adds up (the 14 "no journey yet" are in the
   table only): add `, ${r.no_journey_yet.length} no journey yet` (a .github edit: the Lead's).
2. NO_JOURNEY_YET is frozen at run time only: pin its 14 rows in check_walk_plan.ts so adding a row needs a visible test edit.
3. previous-night's 12-36 h age is measured at report time: a schedule ~20 h late shows "red 2 nights" a night late (never lost).
4. `${{ matrix.b.batch }}` goes into run: directly (a number walk-plan writes); env would be tidier (.github: the Lead's).
5. Pre-existing: nightly's `cache: npm` (CodeQL cache poisoning class, #2133), a row for nightly as a whole.

Hand-over (QA-J1, runtime lane, 5 Dec): PR body for the current head posted as a comment (lanes may not edit the body,
P-911): https://github.com/expat-ready/xpatready/pull/5092#issuecomment-7432055810. Not done by this lane (Lead 26: no
ready, label or merge): the review lines above, `review: approved`, the founder's merge, one nightly dispatch after it.
Copilot's findings: none read yet (to answer on the PR when they arrive).
