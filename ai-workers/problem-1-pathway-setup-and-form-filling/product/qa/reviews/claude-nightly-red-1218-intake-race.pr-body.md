Title: runtime: NIGHTLY-RED-1218 (intake) — an upload is stored whole before the form reader opens it (check_screen01_api source-trust race)

Fixes red 4 of 7 in nightly run https://github.com/expat-ready/xpatready/actions/runs/50185395768 (main 284bf414e, suites (7), job 154768753105). US$0, live AI off. Touches `api/src/intake.ts` (one line), new `api/src/intake-store.ts`, new `tests/check_intake_store_whole.ts`, a module-card fragment. No schema, contract or web change.

## Explainer
What failed: `check_screen01_api.ts` (C2.2 source trust; on the QUARANTINE list since 2 Nov, but the nightly runs quarantined suites) had 2 FAIL:
* "source-trust race: repeated unapproved edition uploads remain held once (database guard)": the four answers were `"Held for a person: we could not read the…"` and three `"Already waiting for a person: We could n…"`.
* "source-trust fail: the database refuses a second held record for one checksum": this one only follows from the first (it copies the held row with that edition; there was none).

Root cause (product, a real race): every upload of one file is stored at one path (`var/demo/intake/<checksum>-<name>`) with `writeFileSync`, which empties the file and then writes it. The form reader (`tools/read_form_identity.py`) runs as its own process. When two uploads of one file arrive together, the second can empty the file just as the first upload's reader opens it. That reader then says "not a PDF" (or `EmptyFileError`), the upload is held as "we could not read the form code and edition", with no edition, and every later upload answers "Already waiting" on that wrong record. So the held record has no edition label, and the check's count of held rows with `IMM 1295 (02-2027)` is 0.
Evidence: the three later answers quote the first record's reason ("We could n…"), which only the unreadable-file branch writes; the file itself is readable (the same suite passes alone, 135/135). Isolated proof: the real reader run 40 times on one path rewritten every 3 ms gave 4 of 40 partial reads (twice) with `writeFileSync`, 0 of 40 with write-then-rename.
Which merge made it red: none. The race is in `intake.ts` since the intake was built; it is the one this suite was quarantined for on 2 Nov ("a new unapproved form uploaded five times", run-suites.sh lines 84-89: "find whether the race is in the product … or in the check"). It is in the product.

The fix: `storeWhole(path, bytes)` writes to a file of this request's own (`<path>.<uuid>.part`) and renames it onto the path. A rename replaces the path in one step, so a reader opens either the earlier whole file or this whole file (same checksum, same bytes). A failed write removes its `.part` file.
What could break: nothing visible. The stored path and its bytes are the same as before.

Not in this PR: taking `check_screen01_api.ts` off the QUARANTINE list. That list is in `run-suites.sh` (a pipeline file the founder merges) and needs 5 green runs in a row; I suggest it as a follow-up for the tech lead.

## Plan
1. Duplicate check. 2. Prove the mechanism in isolation. 3. `storeWhole` in `intake-store.ts`, used by `intake.ts`. 4. A forcing check with a pass case and the old store as an INFO fail case. 5. Mutation. 6. The failing suite twice. 7. Review.

## Done when; stop after 3 tries
`check_screen01_api.ts` and `check_intake_store_whole.ts` pass twice in a row (`run-suites.sh --only`), and the mutation turns the new check red. After 3 failed tries: stop and post "Question for the tech lead".

## Checks and results
* `run-suites.sh --only "check_intake_store_whole.ts check_screen01_api.ts"`, run 1: **check_intake_store_whole 2/2, check_screen01_api 135/135, exit 0**. The INFO line (the old store): 8 of 40 reads partial.
* Run 2: **2/2 and 135/135, exit 0**. INFO: 1 of 40 partial (`EmptyFileError`).
* The fail case is an INFO line, not a pass condition, because it is timing-bound. The pass case is strict: 0 of 40 partial reads.
* `graph.mjs --check`: **exit 0**.

Mutation: storeWhole made a plain writeFileSync(path) → check_intake_store_whole FAILs its pass case (1 passed, 1 failed, exit 1; 3 of 40 reads partial); restored: 2/2, exit 0
Duplicate check: searched BACKLOG.md, history/BACKLOG-done-*.md, open PRs, main's code, qa/BUGS.md and run-suites.sh's QUARANTINE notes; found only the 2 Nov quarantine note for check_screen01_api (no fix row open); none
Docs read: Node.js 24 fs.renameSync (replaces an existing file at the new path in one step on POSIX; https://nodejs.org/docs/latest-v24.x/api/fs.html#fsrenamesyncoldpath-newpath and rename(2))
Card: MODULE.ai-runs.rows/NIGHTLY-RED-1218.md adds the new test (no frozen line touched)

On the demo: nothing visible changes on :4400.
Cost: US$0.

## Review
Not yet.

## Questions
None.

## Hand-over
Hand-over: fix and checks done on this branch; next step is the review, then the label.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrAy1LJseuJRq7cYHW
