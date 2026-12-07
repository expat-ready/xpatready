# Hand-over: claude/admiring-gates-cmlewl (PF-8cs, R1.1 (b): the deploy smoke test's signed-in step) — expat-ready/xpatready#5330

6 Dec 12:2x IST, the runtime lane (cloud), for Lead 37 and whoever takes over.

* State: the code is done and unchanged since 30cebc1072 (round 3 Approve). Lead 36 posted `Reviewer: Approve 375ae40d6f…` on 375ae40d6f. Since then this branch holds records only (this file). No conflict with main, so main is not merged in (P-270).
* Why #5330 is still a draft: `prototype/studio/tools/deploy-smoke.sh` is a Lead-read path (`product/tools/lead-read-paths.txt`), so the ready-opener also wants `Lead read the diff: <head>` as a comment of its own on the exact head. That line has never been posted. The lane cannot post it: it is the Lead's own statement, and the lane's PR comment asking for it was refused by the session's permission check ("[Undermining Oversight]").
* Next step (the Lead, one step): read the diff `origin/main...<head>`, then post on #5330 `Reviewer: Approve <head>` (the code is unchanged since the approved 30cebc1072, so it is records-only since then, as Lead 36 ruled) and `Lead read the diff: <head>`, each a comment of its own. The ready-opener then marks the PR ready, and the full suites, deploy-synth, Claude Code Review and Claude Approvals run. No `.github/workflows` change and no migration, so the founder's merge is not needed.
* Checks at 375ae40d6f, re-run 6 Dec 12:0x IST:
  * `tests/check_pf8cs_smoke_signin.ts`: 26/26, twice.
  * `deploy/cdk` `npm test`: 236/236.
  * `run-suites.sh --changed origin/main...HEAD --modules --retry`: exit 1. Everything chosen passed except two suites that failed twice, neither from this change: `check_launch_options` (S4 names `tests/qa/qa_r118_part2_walk.ts`, a file on main) and `check_pf4_identity` (it calls `/opt/homebrew/opt/postgresql@18/bin/psql`, a path that exists only on the Mac).
  * On the PR: guard, pr-rules, lint, CodeQL and noted are green; Copilot posted no findings.
* After merge (the founder): redeploy `xr-deploy-access`, create `xr/staging/SMOKE_STAFF_TOTP` (RUNBOOK-deploy.md §2), then one deploy run. That proves the row's last line against https://app.staging.lab.expatready.com.
* Open questions (PR body): one secret holding email, password and authenticator key (recommend yes); an S8 exception for the hand-made secret; later, make AccessDenied a FAIL once the grant is live.

**6 Dec 13:2x IST update (Lead 38, QA-887):**
* origin/main (ad77fe8202, carrying #5389 QA-887) was merged in once, as c733aaa2c6. The merge was clean, touched none of PF-8cs's files and needed no conflict resolution.
* At c733aaa2c6: the script test 26/26, `deploy/cdk` synth 0 and `npm test` 236/236.
* A merge-only, diff-only re-review approved c733aaa2c6. Its line is staged in `.pr-comments.md` as Comment 2.
* The next step is unchanged: the Lead posts `Reviewer: Approve <head>` and `Lead read the diff: <head>` on the current head of #5330, each as a comment of its own. Every commit after c733aaa2c6 is records only.
