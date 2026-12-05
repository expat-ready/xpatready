# PR comments for expat-ready/xpatready#5092 (QA-J1, branch claude/determined-cerf-wcuc1u) — Lead 26 pastes and posts these

State (5 Dec): code head 81e9427224d3eb9fda6e9678c8c8fe7734e916c1; the commit after it adds only records
(this file, claude-determined-cerf-wcuc1u.pr-body.md and claude-determined-cerf-wcuc1u.patch). Per Lead 26: a Copilot
finding needs a nightly.yml edit the hook refuses, so it is staged as the .patch and this lane stops here; the desk
restarts it as a pipeline lane.

Comment 1 (review lines so far; no Approve line on the current code head yet):

Lead allows round 3: Lead 26, 5 Dec, for the ruling on the 14 Works rows with no journey (walk-plan.mjs and the test only).

Reviewer: Approve 448cd940d4dc2448ea2bdfd6de55ef20573b984a

(Rounds: 1 Changes ea731b37d (2 Important: uploads not overwriting on a re-run; "previous night" counted any run and fell
back across gaps), fixed in 8013f6ba7; 2 Approve 8013f6ba7; 3 Approve 448cd940d (Lead 26's ruling, 0 Important).
Round 4 on df9b6fce4 (the `fast` fix): Changes, 1 Important: W18 passed with NO_JOURNEY_YET emptied or unwired.
Fixed in 81e942722: W18a pins Lead 26's 14 rows and fails on both changes (checked by hand: emptied list, default yet=[]).
0d8ae5bf3 (Copilot's two in-lane fixes: walk-plan.d.mts declarations; HELD is FAIL (held)) is between them.
Owed: one review of 448cd940d..81e942722 (and of the .patch once applied), needing the Lead's round-5 line or a fresh
reviewer's whole-head review (REVIEW.md §6).)

Comment 2 (checks on 81e942722): `walk-plan.mjs selftest` PASS T1-T26; `check_walk_plan.ts` 19/0 (18/0 before W18a, also
with the .patch applied); `typecheck.mjs` no new type errors (15 known); `check-queue-rules.py` 107/0; `check-gate-b.mjs` 236/0;
`select-suites.mjs` on a qa/CAPABILITIES.md change: smoke only. Claude Approvals red by its rule 2 (a person merges
nightly.yml): expected, the founder merges.

Comment 3 (answer to Copilot's review 6200585855; lanes cannot reply on review threads, P-911):
1. walk-plan.d.mts missing the nightly exports (types red): real, fixed in 0d8ae5bf3.
2. A HELD step reported as PASS: real (P-405), fixed in 0d8ae5bf3: walkVerdict gives FAIL (held); self-test T23.
3. A 150-min batch can be cut by slow walks (walk.mjs up to 40 min): real; the fix is in nightly.yml, staged as
   product/qa/reviews/claude-determined-cerf-wcuc1u.patch (each walk `timeout 15m`, job limit 330 min; also the batch number
   through env and the walks-report headline counting "no journey yet"). Apply with `git apply <patch>` on the branch (two files: nightly.yml and product/tools/check-select-suites.sh).

Comment 3b (`fast` red on 33fef7535: check-select-suites.sh "nightly.yml: the smoke set and check_pf8r_nightly_job.ts
only" — check_walk_plan.ts now reads nightly.yml (W16), so a nightly.yml change rightly selects it too). This PR's own; the
fix is in product/tools/ (the Lead's), so it is the second file of the .patch: the expectation becomes "the smoke set,
check_pf8r_nightly_job.ts and check_walk_plan.ts". check-select-suites.sh 101/0 with it applied. After `git apply` of the
.patch, `fast` should be green; nothing else in this PR fails it (check-queue-rules 107/0, check-gate-b 236/0).

Comment 4 (open Nits, for a follow-up row): previous-night's age is
measured at report time (a ~20 h late schedule shows red-twice a night late, never lost); pre-existing: nightly's
`cache: npm` (CodeQL cache-poisoning class, #2133).

Hand-over: the final PR body for this head is claude-determined-cerf-wcuc1u.pr-body.md (pr-body-check PASS). Not done by this
lane (Lead 26: no ready, label or merge): applying the .patch (a .github edit), the review lines, the founder's merge, one
nightly dispatch after it.
