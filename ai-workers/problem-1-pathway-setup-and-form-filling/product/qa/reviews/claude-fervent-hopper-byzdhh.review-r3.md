# Review round 3 (diff-only): PR #6891 CP1-ACTIVITY (runtime lane), branch claude/fervent-hopper-byzdhh

Reviewed head: `9813143390df91ea31c839fbeff23cd0cf16da4f`. Scope: only what changed since `5a2b9c81a4` (which the tech lead read in full, after the reviewer's Approve on `f1d520eb`). This counts as a round because it is a push after Approve (P-293), and it is read as diff only (REVIEW.md, P-277).

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

## 1. f328fbf7e5: merge of origin/main (parents 5a2b9c81a4, 54f6776515)

- I ran `git show --remerge-diff f328fbf7e5`. The only conflict was in the import block of `prototype/studio/api/src/platform/client-identity/routes.ts:7-10`. The resolution keeps both sides: this PR's `Db`, `logClientAct` and `clientActorWord` imports and main's `EmployerRoster` import, on one merged `./keys.ts` line. Nothing else in the file changed. All four imports are used: `Db` at :19, `logClientAct` and `clientActorWord` at :39, `EmployerRoster` at :47.
- I checked that the merge brings in only main's changes. `git diff <merge-base> 5a2b9c81a4` (the PR before the merge) and `git diff 54f6776515 f328fbf7e5` (the PR after the merge) cover the same 20 files with +752/-37. Their content is the same apart from routes.ts hunk offsets and the import context lines that come from main's `EmployerRoster` import. The merge adds no other change.

## 2. 9813143390: migration re-dated 20261213170000 → 20261214190000

- `migration.sql` is a pure rename. The blob is `fb02137f1f…` at both `5a2b9c81a4` (old folder) and `9813143390` (new folder).
- `rollback.sql:1` (header) and `rollback.sql:29` (the `_prisma_migrations` DELETE) both name `20261214190000_front-office-activity__cp1_activity_view_document`. Nothing else changed (similarity 93%, 2 lines).
- `git grep 20261213170000` at `9813143390` finds nothing.
- Order: this stamp is now the newest folder on the branch, after main's newest `20261214094800_platform-client-identity__cp93_seat_files` (which is also still newest on the local origin/main). It also comes after the in-flight 20261214101500, 20261214170000 and 20261214180000, as the tech lead asked in comment 7709967602.
- The PR body (`product/qa/reviews/claude-fervent-hopper-byzdhh.pr-body.md:3`) gives the new stamp correctly. It says the stamp was re-dated on the tech lead's answer and lists main's newest stamp and the stamps in flight. The old "written after #6780" baton sentence is gone, which is right because #6780 has merged.

## Not repeated (the builder ran these on 98131433)
typecheck.mjs PASS, graph.mjs --check exit 0, count-any ratchet exit 0, pr-migration-stamp.sh PASS. Journey test: not run, because the diff changes no behaviour (a merge resolution and a folder rename). The journey score from the earlier round still stands.

**Verdict: Approve.** No open Important. This is a risky PR (schema/migration, LR-133): it has no unresolved Important.
