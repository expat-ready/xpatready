# expat-ready/xpatready#6286, CS-98r (R1.98): steps for the Lead

* Fresh reviewer round 2 approved fc431499792afa939abe781dd60624c0de00eef8 (0 Important); the round-2 section is in the PR comment of 10 Dec 04:27 UTC. Earlier rounds: Reviewer: Changes a475cf09d5 (round 1), Reviewer: Changes 7c9432a1e8 (round 2), Fresh reviewer: Changes d4f7ab43bb.
* `reviewer-gate.py --pr 6286`: OK on the comment path at fc431499. This commit adds only this file and the .approve file, naming its parent (P-964 staged path).
* Please: mark #6286 ready for review (opened with the user's token, so the ready opener only warns: "the desk marks it Ready"), and add the label `review: approved` if it is still used. The lane cannot: both calls were refused by Rule P-911 ("is not one of the two allowed paths").
* Row test at the head: 75 passed, 0 failed. Questions for the tech lead are in the PR body.

## After the gates fix (10 Dec)
* `gates` (eslint) and `types` failed on 69c8721a1 because of this PR's test block; fixed in 73f85e893 (typed, no `any`; CI's `typecheck.mjs` PASS here; eslint exit 0; row test 75 passed, 0 failed).
* A new fresh reviewer (whole head, REVIEW.md §6) approved 73f85e893740b33840835d18d9f1bdce522c207d: 0 Important, 1 Nit (a hand-written `Cite` type; kept, follow-up if wanted). It checked the re-typing line by line and caught all 24 wrong files.
* Gate line for the Lead to post if wanted: `Reviewer: Approve 73f85e893740b33840835d18d9f1bdce522c207d` (staged in the .approve file of this commit, which adds only review files).

## After the main merge (Lead 96's ask, 10 Dec)
* 0f42f22b9e merges origin/main (R1.5 clauses fix 401e9ec009); no conflict; the PR's own files unchanged since 73f85e893. `clauses.py check`: 0 problems; row test 75 passed, 0 failed.
* Fresh reviewer round 2 (diff only 73f85e8937..0f42f22b9e): Approve 0f42f22b9e54380f02f9f42847f72525c2cabddf, 0 Important, 0 Nit. Staged in the .approve file of the next commit (review files only).
