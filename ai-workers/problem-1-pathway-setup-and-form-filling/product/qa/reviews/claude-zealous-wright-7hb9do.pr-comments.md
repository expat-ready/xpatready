Comments to post on PF-11 part 2b's draft PR, in order, once the qa PR opener opens it (body: claude-zealous-wright-7hb9do.pr-body.md). Gate lines (Reviewer: …) are the Lead's to post (lane-rest-guard.py refuses them from a lane).

1. Reviewer: Changes b53ec6cf9005a90c8ad75dd078824258b10a8b0f
   (round 1: reviewer 1 Important, 1 Nit, 1 Pre-existing; breaker 1 Blocker (the same finding as the Important), 3 Minor. Important 1 / B1 fixed in 141f18ff with the test red first through gatedFiles; breaker m1 fixed in 9b45833e; m2 fixed in dbe51aa0 with the test red first; m3 and the Pre-existing are questions 1 and 3.)

2. Reviewer: Approve dbe51aa0afdb1e197398043426ea7294a61559ec
   (round 2: reviewer Approve, 0 Important, 3 Nit; breaker round 2: no Blocker or Major, 2 Minor (n1, n2), listed in the body. Commits after dbe51aa0 add only records: the PR body, the review and break reports, and this file.)

3. Checks (5 Dec, this lane): `check_pf11_firm_export` passed on two fresh isolated copies (`isolated.sh runtime_pf11b1 4471` and `runtime_pf11b2 4472`, each started and stopped in one command), 81/81 twice at b53ec6c, then again on two fresh isolated copies (`runtime_pf11b3 4473`, `runtime_pf11b4 4474`) at dbe51aa0's code: 82/82 twice, exit 0. The mutation lines in the body were each run. `tsc` exit 0, `graph.mjs --check` exit 0, `count-any` 413 = base. `run-suites.sh --changed` selected the whole set (a shared file, `platform/firm-export/service.ts`), so the lane ran its own file's suites and the PR's GitHub check runs the rest (/next §4). The whole-set local run, started at b53ec6c (before round 1's fixes), ended exit 0, with every suite passing and check_screen01_api quarantined (P-205); dbe51aa0's later changes were covered by check_pf11_firm_export only.

4. Follow-ups for the Lead (not blocking): one small platform row for the firm export: a file-store refusal handled per file like a missing file (question 1, breaker n1); the README words capped by length (reviewer Nit 2, breaker n2); the per-file sha256 checked against the bytes (question 2); streaming or counting before the size cap (question 3, breaker m3).
