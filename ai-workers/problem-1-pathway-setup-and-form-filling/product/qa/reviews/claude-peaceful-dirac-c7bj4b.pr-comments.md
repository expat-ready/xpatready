# PR comments for the FO-15s PR (branch claude/peaceful-dirac-c7bj4b), staged by the screens lane: the desk or the Lead posts these

Comment 1 (the review line; REVIEW.md §6: after round 2's Block, a fresh reviewer with no earlier round read the whole head):

Fresh reviewer: Approve cea7705854b5ac2c933ce2a14d8b0b5f25de9f5d

(0 Important, 2 Nit, 0 new Pre-existing; `product/screens/FO-15s/review-fresh.md`. The head after it adds only records:
`git diff cea7705854..HEAD --stat` shows only `product/qa/reviews/claude-peaceful-dirac-c7bj4b.pr-body.md`, this file and
`product/screens/FO-15s/review-fresh.md`. The ready opener needs an Approve on the exact head, so the line to post names the
PR's head once the poster has checked that diff: `Reviewer: Approve <PR head>`, per P-318 (1)'s records-only rule as the
Lead reads it.)

Comment 1b (after the CI fix; Lead 32 posted `Reviewer: Approve f17faf2b1a…` before the full check failed two sweeps with a
code cause; the fix f0a076cdf0 was reviewed on its diff from f17faf2b1a):

Reviewer: Approve f0a076cdf05337aedda8e398ad345ef601191956

(0 Important, 1 Nit (fixed in the records commit after it: a process note in the concept's copy), 0 Pre-existing;
`product/screens/FO-15s/review-r3.md`. The reviewer ran b148 13/13, bk2 16/16, eslint, tsc, and the browser check 56/56 on
its own isolated copy. Commits after f0a076cdf0 are records only (PR body, concept copy, review-r3.md, this file), plus one comment line: the browser check's usage line in run-suites' form (`tsx studio/tests/…`, no `--tsconfig`; CI parts (8) refused the first form; run-suites --only then 56/56); the line
to post names the PR head once the poster has checked `git diff f0a076cdf0..HEAD --stat`.)

Comment 2 (checks on cea7705854): check_fo15s_assessment_browser 56/56 twice on fresh isolated copies; 11 related suites exit 0
on 89970405a0 (the API files unchanged since but `badgesOf`, covered by the check's 21,000-run case); typecheck no new errors;
eslint clean; graph exit 0; any 413 = base; j_107 23/23; j_106 4/10 unchanged (waits on AS-1c, AS-1s, CS-106c).

Comment 3 (Questions for the tech lead): the five in the PR body's "Questions".

Comment 4 (6 Dec, Lead 37's pr-suites ask): pr-suites on b631c448ca was red only on check_qa860_find_slash_tabs T4 (QA-876).
It failed on both tries, so it is a fault and not a retry-only flake. Its fix #5301 merged to main at 02:53 UTC, after the re-run's
merge ref was built. The new head adds records only (this note, `claude-peaceful-dirac-c7bj4b.handover.md`), so no code is to
re-review. Line to post once its pr-suites is green, after `git diff b631c448ca..HEAD --stat` shows only these two files:
`Reviewer: Approve <PR head>`.
