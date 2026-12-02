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
