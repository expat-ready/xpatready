# PR #5102 (AS-2c) — comment lines for the Lead to post (P-911: a lane posts no gate line)

* Round 1 (after the reviewer's verdict on 169ec64e8d): `Reviewer: Changes 169ec64e8d482000c6087a8395d65742c694268d`
* Round 2 (the reviewer read only the diff since 169ec64e8d; screens/AS-2c/review-r2.md): `Reviewer: Approve f9fe4d356edeb9454d1705a570cd2bd47aa8c9b5`
  Commits after f9fe4d356e are records only (this file, the round-2 review files, the PR body): no code, test or migration change (`git diff --stat f9fe4d356e HEAD` lists only product/ files).
  Round 2's two Nits are left open by the two-round limit (P-916), as follow-ups for AS-2cs or a minor PR: (1) `share.ts` prints a needed answer's words when they equal an undotted key (fix: `x.words === x.ref`); (2) a decomposed accent prints "?" (fix: `normalize("NFC")` in `literal` and `asPrinted`).
  Still waiting: #4932 (FO-15b) to merge; then `git merge origin/main` (a pure merge) and `migration-slots.py check`. The lane does not ready, label or merge (the brief).
