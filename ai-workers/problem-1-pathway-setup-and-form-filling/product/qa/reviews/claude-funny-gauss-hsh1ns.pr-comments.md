# PR #5102 (AS-2c) — comment lines for the Lead to post (P-911: a lane posts no gate line)

* Round 1 (after the reviewer's verdict on 169ec64e8d): `Reviewer: Changes 169ec64e8d482000c6087a8395d65742c694268d`
* Round 2 (the reviewer read only the diff since 169ec64e8d; screens/AS-2c/review-r2.md): `Reviewer: Approve f9fe4d356edeb9454d1705a570cd2bd47aa8c9b5`
  Commits after f9fe4d356e are records only (this file, the round-2 review files, the PR body): no code, test or migration change (`git diff --stat f9fe4d356e HEAD` lists only product/ files).
  Round 2's two Nits are left open by the two-round limit (P-916), as follow-ups for AS-2cs or a minor PR: (1) `share.ts` prints a needed answer's words when they equal an undotted key (fix: `x.words === x.ref`); (2) a decomposed accent prints "?" (fix: `normalize("NFC")` in `literal` and `asPrinted`).
  Still waiting: #4932 (FO-15b) to merge; then `git merge origin/main` (a pure merge) and `migration-slots.py check`. The lane does not ready, label or merge (the brief).

## After #4932 merged (Lead 30, 5 Dec; runtime lane)
origin/main merged at afedda4271 (clean); migration re-stamped 20261205070000 → 20261205143000 at 61b5e087c8 (migration-slots PASS). Diff-only re-review of the merge (Opus, screens/AS-2c/review-r3-merge.md): 0 Important, 1 Nit (PR body's stale "Stacked on #4932" paragraph, fixed in the records commit). j_107 23/23 on a fresh isolated copy; the PR's own and related suites exit 0 on 61b5e087c8 (PR body, last section). Commits after 61b5e087c8 are records only (this file, the review file, the PR body): `git diff --stat 61b5e087c8 HEAD` lists only product/ files.

### Gate line (post as is)
Reviewer: Approve 61b5e087c821435ce944fc27034de793ebc898a1

Lead: mark ready (then the label; the lane does not ready, label or merge, P-911). The PR body on GitHub still has the old "Stacked on #4932" paragraph: replace it from screens/AS-2c/pr-body.md.
