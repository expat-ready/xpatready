# A540 — PR #4497 verdict (1 Dec IST)

VERDICT: PENDING 9b81612306 — no independent review yet: from the session that built it, the reviewer agent could not start (PreToolUse:Agent hook, agent-model-guard.sh, exit 127: that session's CLAUDE_PROJECT_DIR points at a folder without the repo). The builder's self-check only, below; a fresh reviewer must replace this line with APPROVE or CHANGES on the head.

Builder's self-check (not a review): scratch copies only (never the main copy):
- check-lead-sync.sh 44/44: the three freezes recover without a person (fetch refused with 196 ahead; settings.json conflict plus identical untracked QA files; waves.md rebuilt on both sides with 196 ahead, by merge, and after a squash-merged records PR, by recut with 6 replayed); a record conflict still refuses; a merged lane is never dropped; one founder PUSH per gate trip, none on a repeated refusal, the gap prompt and "unstick" pass the gate.
- check-lead-gap 23/23, check-app-view 52/52, check-lane-read 11/11, check-lead-cron 12/12, check-waves 40/40.
- check-session-start-size.sh: 1 failure, environment-bound and older than this PR (it expects an unbound copy, but on the Mac lane.sh calls the test copy the Lead's); on origin/main the same test fails 4 of 6, refused by the very fetch freeze this PR removes.

## Fix round 2 (2 Dec IST, founder go 10:5x; on the re-review of 192b20b60e posted 11:2x)
- New Important (per-commit keep at lead-sync.sh:156-161): replaced. Per path, the squash is taken to have the EARLIEST branch state whose change from the branch base is already in main; every commit on that path after it is kept, in order, never one alone, and a kept commit keeps every later dropped commit on each other path it touches (closure). Important 1 is finished the same way (a revert of a squashed commit is kept because its path's earliest in-main state is the commit it undoes).
- Found by the new tests: the binary search for the newest on-main commit assumed one unbroken run, so an add-then-remove pair or a line rewritten twice put C too early (extra replays, or a conflict and fallback to merge). Now the newest 20 are tried newest-down first; the binary search runs only past them.
- check-lead-sync.sh 51/51 (new: RE-REVIEW 1b, add-then-remove squashed then main edits STATE elsewhere: recut, L never back, 1 replayed; 1c, a line rewritten twice squashed then main edits STATE: recut, no merge, B kept). Not covered by a test: the cross-path closure on its own (no small scenario found where it alone changes the outcome).

## Fix round 3 (2 Dec IST; fresh reviewer Changes on a32677ed1f, run in this session)
- Its Important (older than round 2, and still open): comparing against today's main cannot tell "the squash took c1 alone" (Important 1) from "the squash took the c1+c2 pair and main later made c1's change itself" (X1: a removed line resurrected; X2: main's file deleted). Fixed as it suggested: the part the records PR took is read from main. C is the newest branch commit that some main commit S since the branch base took exactly (S touches only paths the branch changed, and merging C into S^ gives S's tree). Only commits after C are replayed. If nothing matches, there is no recut: main is merged in, and the line says so. The per-path keep, the closure and the newest-first scan are gone, which also settles its Minor 2 (over-keeping, empty replays, false "not really on main") and Minor 3 (untested closure).
- check-lead-sync.sh 53/53 (new X1 and X2; R1, 1b and 1c still pass).
- Not covered by a test: the path where nothing matches (a records PR squashed with a hand-resolved conflict), which falls back to merge.

## Fix round 4 (2 Dec IST; fresh reviewer Changes on 5fa440f64d: (a), (b), (c) fixed, a new Important)
- Important: the old `onmain(first)` guard in recut_merged stopped the matching when main removed c1's line after the squash, and the merge then brought the line back. Guard removed: every branch with commits of its own is matched (test X3).
- Minor 2: renames: `--no-renames` on both sides (test X4). Minor 3: cost: main's commits are first kept only when they touch nothing but the branch's paths, and the search stops after RECUT_S (8 s), with no recut and the merge running. Minor 4: records PRs merged by a merge commit are matched (S^ is the first parent; test X5). Minor 5: the "no match" warning only when main has something to bring in. Nit: every parent of a merge is checked, not only ^2.
- Left as is: Minor 6 (300 main commits; past that the merge runs) and Minor 7 (a second PR opened from an un-recut branch and squashed by GitHub against the old base loses a revert; that is GitHub's squash, and the merge ends the same way).
- check-lead-sync.sh 56/56.

## Review of 61d8a7eacb (2 Dec IST, fresh Opus reviewer run in this session): Changes 61d8a7eacb24d580ceef91b3ed999977b790405b
- Confirmed fixed: (a) revert kept, (b) undoing c2 never dropped, (c) X1/X2, (d) X3 guard gone, X4 renames, X5 merge-commit PR; 56/56; an ordinary branch with no merged records still merges as before.
- Important (reproduced): lead-sync.sh:157 ignores `git merge-tree`'s exit status, so a conflicted merge (modify/delete, or a binary file both sides changed) can write a tree equal to S's and count as a match. A Lead deletion of F.md is then dropped silently. Fix the reviewer tested (56/56): `mt=$(g merge-tree --write-tree "$S^" "$c" 2>/dev/null) && [ "$mt" = "$(g rev-parse "$S^{tree}")" ]`, plus a modify/delete test.
- Minor: a newest-C over-reach when main had an identical edit at S^ and later reverted it (rare); the 8 s cut-off binds on branches that have merged main (11.8 s measured on real history, 0.3 s before) and is silent: build the path set from first-parent non-merge commits and say when the cut-off is hit; the "taken by the PR" count is lo.
- Stopped here: 3 fix tries on this step used (brief: stop after 3 and ask). Not applied yet.

## Fix round 5 (2 Dec IST; the Lead allowed it in PR comment 7337135650, scope lead-sync.sh:157 plus the cut-off line)
- lead-sync.sh:157: a match now needs a clean merge-tree (exit 0), as the reviewer tested. Test X6 (modify/delete: main edits F.md, the Lead's c2 deletes it, the PR squashes c1 only): c2 is never dropped, the copy is restored and the merge refuses naming F.md. X6 fails on the old line (57/58) and passes with the fix.
- The 8 s cut-off prints one line when it is hit (test X7, RECUT_S=0).
- check-lead-sync.sh 58/58. The Minors from the 61d8a7eacb review stay as follow-ups.

## Guards red on 5ecf7b7 (run 46826011903, parts 3, 5, 6, 8, 9): fixed in 844e41f8a + 1f93ce123 (2 Dec, 13:25 IST)
- Part 8, abort, and part 9, marker: the E12 mutation rows now point at the moved lines. The abort row has no '|', because rows are split on it.
- Part 5, lift: the test now checks that the sync itself removes the marker, before the gate runs (the gate also lifts a stale marker).
- Part 6, timeout: the no-timeout test now requires a real fetch (no WARN, origin/main at the seed's tip).
- Part 3: guards-map rows for design/waves.md and design/waves.tsv.
- Local runs: all 13 E12 mutations go red, check-lead-sync.sh 58/58, check-guards-d 18/18, check-guards-select 44/44. The guards-map change makes CI run every part.
- In flight at hand-over: a fresh Opus diff-only review of 5ecf7b7742..1f93ce1230, to be committed on review/4497. Next step: if it is Approve and guards are green, the Lead re-reads and keeps the label.
