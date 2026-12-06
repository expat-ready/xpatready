# Review r4: PR #4960 (PF-116 staff auto-logout, part 1), diff-only re-review of merge 8dc2596

Scope (REVIEW.md §6, P-916): only what merge 8dc25969930480dcc35d232a07e970756af27578 adds beyond a clean merge of
origin/main (a37b8cfbf2) into cb42c5c. Last approved head was 9df5c805fa; cb42c5c (#4933's approved head) is owed no
review (the Lead's call). Nothing outside this diff is raised.

**0 Important, 1 Nit, 0 Pre-existing**

## What was checked

1. **Pure merge apart from the named files.** `git merge-tree --write-tree 8dc2596^1 8dc2596^2` gives tree 9e7fbda7
   with one conflict (frame.tsx). `git diff -M 9e7fbda7 8dc2596` touches exactly five paths: frame.tsx (conflict
   markers removed), the migration folder rename (migration.sql R100, rollback.sql R082), `tests/check_pf116_staff_timeout.ts`
   and `api/src/platform/MODULE.rows/PF-116.md`. Every other file in 8dc2596 equals the automatic merge.
2. **frame.tsx conflict** (`web/src/modules/platform/frame.tsx:24,128-129`).
   * Against main (`git diff 8dc2596^2 8dc2596`): only this branch's two lines come in, the `PlatformBanner` import
     (PF-114 part 2) and `<><PlatformBanner /><TrialBanner me={who} /></>`. Main's side is otherwise intact.
   * Against the branch (`git diff 8dc2596^1 8dc2596`): only main's changes come in, BK-384's Work/Demo menu in
     `AccountMenu` and the removal of the `intro` prop and `{intro}` after `<Place>`. Nothing of this branch is lost.
   * No caller passes `intro`: `git grep 'intro='` on web/src is empty at 8dc2596 and at main.
3. **Migration re-stamp** 20261205090000 → 20261205140000_shared__pf116_staff_session.
   * migration.sql: rename at 100% similarity, body unchanged.
   * rollback.sql: only the two name strings changed (usage comment and the `_prisma_migrations` DELETE).
   * `tests/check_pf116_staff_timeout.ts:20` `NEW` updated; the test checks "own stamp, after every one before it"
     and replays later migrations (`:260-280`), so a later migration on main does not turn it red.
   * `MODULE.rows/PF-116.md:1` updated.
   * `python3 -I product/tools/migration-slots.py check origin/main..HEAD`: `PASS migration slots: 1 new migration(s)
     against main's newest 20261205130010 (20261205140000_shared__pf116_staff_session)`; it is the last folder.
   * `git grep 20261205090000` at 8dc2596: no code, schema, test or module-card hit. The only hits are review and PR
     records (`qa/reviews/claude-runtime-pf116-timeout.pr-comments.md:33,49`, `screens/PF-116/review-part1.md:106,125,150`),
     which describe earlier rounds and rightly keep their facts (P-188), and the PR body draft (Nit 1).

## Findings

**Nit 1.** `product/qa/reviews/claude-runtime-pf116-timeout.pr-body.md:13`: bug class stale record. The "Done" line still
names migration `20261205090000_shared__pf116_staff_session`, which the re-stamp in this merge replaced. Fix: change it
to `20261205140000_shared__pf116_staff_session` there and in the PR description on GitHub, when next touched. Symptom
only; no code effect.

## Verdict

No open Important. The conflict resolution keeps both sides, the re-stamp is complete and passes the slot check, and the
rest of the merge is byte-identical to the automatic merge.

Reviewer: Approve 8dc25969930480dcc35d232a07e970756af27578
