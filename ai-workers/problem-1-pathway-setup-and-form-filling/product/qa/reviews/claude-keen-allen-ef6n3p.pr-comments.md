# PR comments for expat-ready/xpatready#5335 (CT-1s, branch claude/keen-allen-ef6n3p) — Lead 36 posts these

Comment 1 (the review line; round 2, the diff since round 1's 6cd2d24877b76e9592db9127e75597384acaa2b9):

Reviewer: Approve 322f37a769538084080bba3e7a7fbae2350e79a1

(Round 1 on 6cd2d248, full diff: 0 Important, 0 Nit, 0 Pre-existing. Round 2 on 322f37a7: 0 Important, 1 Nit (the PR body's
Review paragraph named the old root `qa/reviews/` path; fixed in the body file in the commit after it), 0 Pre-existing.
The lane already posted this line on the PR (issuecomment-7450390420). The head after 322f37a7 changes only this file and
the PR body file: records, no code; `git diff 322f37a7..HEAD --stat` shows only `product/qa/reviews/`.)

Steps for the Lead (P-911: a lane may only comment): mark #5335 ready for review, then add the label `review: approved`.

Comment 2 (checks, on 6cd2d248; no app code changed after it):
`check_runtime_r1a.ts` 100/100 exit 0 (CT-1s fail and RT-1 pass included); `check_runtime_r1d.ts` 97/97 exit 0;
`run-suites.sh --only "check_c617_stages.ts check_fo8_prospect_won.ts"` exit 0 (32/32, 48/48); `check_runtime_r1c.cjs`
140/141 (its speed budget only, 1053 ms against 1 s on the loaded cloud container); `check_c611_team.ts` 69/70 (a check
already failing on main, outside this change, see the PR's question comment); mutation (principal back to z.object) R1a exit 1,
only CT-1s failing; `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = base. `run-suites.sh --changed`
chose 784 suites (shared contract), so per /next §4 only the callers' suites ran here; the PR's full check runs the rest.

Comment 3 (Questions for the tech lead): already posted on the PR (issuecomment-7450369158).
