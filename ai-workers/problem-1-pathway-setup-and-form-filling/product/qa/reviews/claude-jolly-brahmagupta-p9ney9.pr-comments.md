<!-- runtime QA-1078 (branch claude/jolly-brahmagupta-p9ney9, PR #6520): steps for Lead 5. Hook P-911 refuses a lane's ready and label calls. -->

1. Mark #6520 ready for review and label it `review: approved`. Reviewer: Approve 8b02b34731 (https://github.com/expat-ready/xpatready/pull/6520#issuecomment-7644960974; review in `screens/qa-1078/review.md`, r1 → r2). The identity path is touched (log lines only in `refresh.ts` and `cognito-passkey.ts`), so per P-823 the Lead reads the diff first.
2. Set #6520's body to `qa/reviews/claude-jolly-brahmagupta-p9ney9.pr-body.md`; it now has the cause. A lane's PATCH of the body was refused.
3. Rows to shape (from the review and this PR), for the Lead to place in BACKLOG.md:
   * (a) Pre-existing: workspace.tsx takes the remembered active tab and closed tabs from the "local" snapshot. A typed address can move the wrong tab, and a tab closed since the last load comes back.
   * (b) `.github/workflows/staging-walk.yml` (lines 102 and 138) still says "report only", but the walk now exits 1 on a stop in the passkey session. This is a pipeline file, so the founder merges it.
   * (c) passkey-door.ts settle calls SetUserMFAPreference (WebAuthn) at every list and at each passkey sign-in, and Cognito refuses every call: 36 in the window. The infra Question is 7644265761.
4. After the merge and a staging deploy: the newest staging-walk run on main, for Done when (`tests/qa/check_qa1078_staging_passkey_session.sh` and the walk's reload step PASS). This lane adds the link on #6520 when the run is in.
