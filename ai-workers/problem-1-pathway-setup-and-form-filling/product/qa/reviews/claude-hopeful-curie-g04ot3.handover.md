# Hand-over: AS-2cs (Share with client dialog, R1.107), branch claude/hopeful-curie-g04ot3, PR #5282 (draft)

6 Dec, screens lane. State: built, reviewed, approved; waiting on others, nothing left for a lane to build.
* Code approved: round 4 (diff only, allowed by Lead 35) `Reviewer: Approve 884afe34698afbdacd989b11d7ddee03b9d415a0`, staged in
  `claude-hopeful-curie-g04ot3.pr-comments.md` Comment 9; commits after it are records only (this file, the comments file,
  `screens/AS-2cs/review-fresh.md`), so the line to post names the PR's head after `git diff 884afe3469..HEAD --stat`.
* Checks: check_as2cs_share_browser 50/50 (run-suites, fresh copy; the reviewer's copy 50/50 strict); check_fo15s 56/56;
  check_as2c_client_copy 39/39; check_fo15b 40/40; j_107 23/23; typecheck no new errors; pr-body-check PASS. On GitHub (head
  4131d94c64): guard, lint, pr-rules, safety, walk, CodeQL green; ci, pr-suites skipped (draft: the full run starts at ready, P-371;
  lanes never mark ready, P-911). Mergeable, no conflict: main not merged in (P-270).
* Waiting on: (1) #5263 (FO-15s, stacked under this PR, Depends-On) to merge; then merge origin/main only if GitHub shows a
  conflict (P-270), re-run check_as2cs + check_fo15s with run-suites, push; (2) the tech lead or desk: post the Approve line on the
  PR head, mark ready, label (P-911: not the lane's).
* Follow-ups (the Lead's rows, not this PR): AS-2cs-f1 (lost prospect's line), AS-2s-f2 (repeat shares, override race, merged
  records, firm setting in the preview's re-check); open Nits: two notices together (round 2), cross-firm and hidden-lead test steps.
* Local note: after a container restart the local database is down; start it with
  `pg_ctl -D .tools/solution-1-prototype/pg18-data -l .tools/solution-1-prototype/pg18-data/server.log -w start`.
* Update (QA-887, Lead 38): origin/main merged once (83509c996c, clean, P-933); suites 50/56/39/40 green, typecheck PASS after
  `npx prisma generate`; merge-only re-review Approve 83509c996c, staged as Comment 10 (the gate line now). #5263 still open.
* Update (Lead 38, 6 Dec 15:xx IST): #5263 merged; GitHub showed a conflict, so origin/main merged (b65e067b8f, clean locally,
  P-270); suites 50/56/39/40 + j_107 23/23 + typecheck PASS; diff-only reviewer Approve + breaker Approve on b65e067b8f, staged as
  Comment 11 (the gate line now). Left for the tech lead/desk: post the line on the head, mark ready, label (P-911).
* Update (Lead 40, 6 Dec ~22:xx IST, Mac lane on the new account): Lead 40's two red checks on 0c7ac43799 fixed in 9c6d70beba
  (Share `transition-none`: axe caught the grey-to-blue blend) and dc88f9c1dc (the S3 Open check reads the stored PDF as a view or
  a download: CI's Chrome Headless Shell has no PDF viewer). Diff-only reviewer Approve dc88f9c1dc, staged as Comment 12. The suite
  could not run on the Mac (sandbox refuses a browser launch); its proof is CI's pr-suites on the pushed head. Left for the tech
  lead/desk: post the line on the head once pr-suites is green, label (P-911).
