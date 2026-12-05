# PF-117 part 1: review of the migration re-stamp (diff only, one round)

Reviewer: a fresh Claude reviewer (did not build this). Head reviewed: `1f66ee789c772e366cb68580dc5829073e56086a`.
Diff since the fresh reviewer's Approve at `1f62de7b9b`: `451cbda1c3` (records), `60a0567671` (merge of origin/main), `1f66ee789c` (re-stamp).
Scope: diff only (P-277, P-293, the round-2 diff-only rule); nothing outside it is raised.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

## Checks

1. **The re-stamp commit (`git show -M HEAD`):** 6 files, 6 lines in, 6 lines out. `migration.sql` is renamed with
   similarity 100% (body byte-for-byte unchanged). `rollback.sql` changes only the folder name in its `psql` comment line and
   in its `_prisma_migrations` delete. The other four edits are the name only: the PR body's `migration:` line,
   `MODULE.rows/PF-117.md`, the header comment in `prisma/schema/platform-staff-invites.prisma`, and `NEW` in
   `tests/check_pf117_invites.ts:22`. `git grep 20261204123000` hits only `screens/PF-117/review-r2.md:53` and
   `review-r3.md:6`, which are earlier review records and should stay as written. Nothing was missed.
2. **The merge `60a0567671`:** `git show --cc` shows no combined diff, so there were no hand edits or conflict fixes. The files
   the branch changes (merge-base..`451cbda1c3`) are the same set that `b325bc9a2b..60a0567671` shows, and each of them
   is identical between `451cbda1c3` and the merge. So main did not touch any branch file, and the merge brought in main's
   changes only. Records commit `451cbda1c3` adds only `review-fresh.md` and 6 lines to the PR comments record.
3. **Migration slots:** `python3 -I …/tools/migration-slots.py check origin/main..HEAD` gives `PASS  migration slots: 1 new
   migration(s) against main's newest 20261204190000 (20261205022300_shared__pf117_staff_invites)`. I ran it against
   origin/main as fetched now (`5a8e2fd526`), which has moved past `b325bc9a2b`. It still passes, and main has no
   migration after 20261205022300.

## Re-run of check_pf117_invites (does not count against the PR)

My re-run got 3 passed, 6 failed (`POST /api/system/staff` gives 500, and every later step fails after it). The cause is
outside this PR. The worktrees `/home/user/wt-pf118` and `/home/user/wt-pf119` share this checkout's `studio/node_modules`
through a symlink. The generated Prisma client there (`node_modules/.prisma/client/schema.prisma`) was regenerated at
02:29:36 UTC, five minutes after HEAD (02:24), from another branch's schema. It has no `PlatSystemStaffInvite`,
`PlatSystemStaffCredential` or `PlatSystemStaffCountry` (0 hits). This branch's `prisma/schema/platform-staff-invites.prisma`
has all three. I was told not to run `prisma generate`, so I did not.

The only change to the test in this diff is the `NEW` constant, and it names the folder that exists. The builder's run
after the merge (38/0) stands. Note for the tech lead: lanes that share `node_modules` overwrite each other's generated
client. Any lane's DB-backed check can fail falsely until it regenerates for its own branch. This is an environment
problem, not a finding on this PR.

## Journey score

None for this round. This diff is a migration rename and has no screen or journey change. The fresh reviewer's
journey score at `1f62de7b9b` still applies.

**Verdict: Approve**

Reviewer: Approve 1f66ee789c772e366cb68580dc5829073e56086a
