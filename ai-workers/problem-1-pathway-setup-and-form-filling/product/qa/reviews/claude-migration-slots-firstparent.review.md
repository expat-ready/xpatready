# Review: MIGRATION-SLOTS, migration-slots.py check, keep only paths that differ between base and head

Commit 632fd240899377ad014261f446542fc356ec418c, branch claude/migration-slots-firstparent, round 1 (full review of
`git diff origin/main...632fd240`: migration-slots.py +7, test-spd-2.sh +13). This PR is risky under REVIEW.md §5
because the tool gates the merge queue.

**0 Important, 2 Nit, 1 Pre-existing**

## What I ran
* `bash .../product/tools/test-spd-2.sh` at 632fd240 gave **106 passed, 0 failed**. The same test file with main's
  migration-slots.py gave **104 passed, 2 failed**: the two new cases "not read as added" and "... nor as a PR" fail
  with `REFUSED 20261122050000_cases__onmain: already on main and changed here (A migration.sql)`. The third new case
  (the batch also edits that migration and is still refused) passes both before and after, as it should. So the new test
  fails before the change and passes after it, which meets the "Done when" line.
* The real range from run 47705587754, `check --batch b76a174de4397a5a5f74a82f9dda35a583a4d193..6bd6b67f0cfa5153979d969c99637796dcf5f0f2`:
  * old script: `REFUSED 20261206173000_shared__csw2_evidence_firm_id: already on main and changed here (A migration.sql)`, exit 1;
  * new script: `PASS migration slots: 0 new migration(s)`, exit 0.
* Why it happened: `git merge-base --all b76a174 6bd6b67` returns **two** merge bases, 2647957175 (without the
  migration) and be19e2801c (with it). Git warns `multiple merge bases, using 2647957...` and builds the three-dot diff
  from the base that lacks the folder. The commit that added the migration on main (be19e28) **is** in the head's
  history. This is a criss-cross merge, not a copy of the folder made by a different commit.
* Edge cases checked in a throwaway repository with the old and new scripts (both scripts gave the same verdict on every
  case):
  * a PR deleting a main migration is still refused (D migration.sql);
  * a rename of a main migration folder (with `--no-renames`) is still refused (D on the old folder, plus a stamp refusal
    on the new one);
  * a PR adding folder N while main holds N with different content is still refused ("already on main and changed
    here");
  * criss-cross history where the head edits main's migration is still refused (the status letter now shows A instead of
    M; the refusal stands).

## Is the content filter right, and is it enough?
The question the check asks is "what does landing this change do to main's migrations". A path where `base` and `head`
hold the same content cannot be changed by the merge: whatever merge base git uses, ours and theirs agree, so the result
is main's content. Dropping such a path can therefore never let through an addition or edit that would land, and every
refusal the reviewer was asked to probe still fires:
* **Deleting a main migration:** the folder is in base and not in head, so the path differs and stays in the list.
* **New migration also on main under the same name:** with identical content it is dropped, which is correct because
  landing changes nothing. With different content it is kept and refused as an edit.
* **Schema file changed the same way on main:** it leaves `touched`, which only feeds the suggested area in a fix
  message. Landing does not change that file, so dropping it is right.
* **`--no-renames`:** used in both diffs, and `core.quotePath=false` in both, so the path strings match.

The Lead suggested two alternatives:
* A single `git merge-base` cannot fix this, because git already picked one of two merge bases and got the wrong one.
* A first-parent walk depends on the parent order of Mergify's branch.

The content filter needs neither and is the sounder fix for this direction (a false refusal). It fixes the **root
cause** of the false refusal: the three-dot list was being trusted as "what this change does", and that holds only for
a single merge base. It does **not** fix the opposite direction, a false pass that the same merge-base choice can
cause (Pre-existing 3).

## Findings

1. **Nit (wrong cause in comment):** migration-slots.py:34-35 and :224-226, and test-spd-2.sh:206-208, give the cause as
   "a merge commit ... can bring in main's migration by another commit than main's". In the real run the same commit
   (be19e28) is in the head's history, and the cause is criss-cross history: two merge bases, and git picked the one
   without the folder. Fix: say "when head and main have more than one merge base, `<base>...<head>` may start from one
   that lacks main's migration". Optionally add a criss-cross case to test-spd-2.sh (two branches merged into each
   other, as in this review's probe) beside the copy-commit case, which stays valid.
2. **Nit (status letter):** in criss-cross history the refusal text says `(A migration.sql)` for what is in fact an edit
   of main's folder, because the letter comes from the three-dot diff. The refusal itself is correct. Fix (optional):
   take the letter from `git diff --name-status base head` for paths in `edited`.
3. **Pre-existing (missed deletion with two merge bases):** migration-slots.py:223, the three-dot `--name-status`. When
   git picks a merge base without folder M, and the head (whose history holds M) deletes M, the three-dot diff does not
   show M at all. The check then passes a change whose merge would delete main's migration. Reproduced with both old and
   new scripts (`PASS ... exit 0`, case "criss-cross, head deletes main's migration"). This PR's filter only removes
   paths, so it cannot cause this, and it cannot fix it either. Fix for a later row: build the change list from the
   paths that differ between `base` and the test merge (in ci, `HEAD` itself), not from the three-dot diff. For a PR run
   without a merge commit, also check every folder in `mig_dirs(base)` that is missing from `head`.

## Questions (left-out work, P-582)
* Pre-existing 3 needs a backlog row, unless the Lead accepts the risk: a criss-cross deletion of an applied migration
  is rare, but nothing else catches it.
* `clash`/`areas` (queue-gate.sh queue-fresh) take file lists from their caller. I did not check whether that caller
  also uses a three-dot list that criss-cross history can inflate. That is out of this diff.

Verdict: Approve 632fd240899377ad014261f446542fc356ec418c
