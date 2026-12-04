Title: runtime: R1.66 — PF-F3 part 6: a file's scan state in words, staff and client, GET /api/platform/files/state

No shared contract changed. No migration.

## What and why
R1.66 (a file is not served until its scan is clean), BACKLOG PF-F3 item (6) (map row 66; AG-9-55): "`GET /api/platform/files/state?key=` gives the state words: staff see 'Checking for viruses…', the client sees 'Uploaded ✓'".

## Plan (as built)
* `FileStates.of(firmId, key, audience)` (`api/src/platform/files/scan/state.ts`): reads the firm's own `plat_file` by its FilesPort key, as that firm (`withFirm`, PF-12's wall, and the firm id in the query); the query through PF-28's input rule (`StateQuery`, a strict object: an unknown or repeated parameter and a malformed or missing key → 422 with `fields`, Lead 18 on #4952); no such file in this firm (another firm's key, a file the platform wrote with no upload record) → 404 "No such file.", the same answer either way. Answers `{ key, state, words }` only: never the signature name, size or hash.
* Words (`files/scan/words.ts`, `STATE_WORDS`, `stateFor`), from AG-9-55: staff "Checking for viruses…" (SCANNING and SCAN_PENDING: "if the scanner is unavailable, files stay in Checking…"), "Clean" (the file-state name in AG-09's file-states list, AG07-D1), "Removed — infected file"; the client "Uploaded ✓" at once (state `UPLOADED`), and for a quarantined file "This file could not be accepted" (the row's batch 5 words for the uploader; state `NOT_ACCEPTED`). The client is never told of checking, removal or a signature.
* `GET /api/platform/files/state?key=` (`files/scan/state-routes.ts`): `@PermissionKeys("agent/document:show")` (review I1: as every other staff route that reads a document's details; Billing / Finance is refused 403), the firm from the session, staff words. Registered in `features/platform-files.ts`.
* The client's route belongs to its door's module (the CLIENT_LINK route in `features/case-document-door.ts`, CS-D1's lane): it calls `FileStates.of(…, "client")`. Not added here (that file is the case side's); see question 1.
* `tests/check_pff2_uploads.ts`: its setup line counted the feature's controllers as exactly one; it now checks the rail's controller is there and the count is two.

## Done when (each a pass and a fail test, `tests/check_pff3_state.ts`)
* ST1 staff see "Checking for viruses…" while SCANNING and SCAN_PENDING, "Clean" once clean, "Removed — infected file" when quarantined; a waiting file is never worded clean or ready.
* ST2 the state words differ for staff and client in every state: the client "Uploaded ✓" (UPLOADED) or "This file could not be accepted" (NOT_ACCEPTED), never checking or removal words.
* ST3 firm B asking firm A's state gives 404, the same answer as a key no file has; each firm reads its own (200); the service asked as firm B for A's key refuses 404.
* ST4 a key with no upload record is 404; a malformed key (`..`, upper case, none, empty) is 422 naming `key` (PF-28); no session is 401.
* ST7 the query is parsed strictly (PF-28): an unknown parameter (`?firmId=`) or a repeated or object key is 422 naming it and answers nothing about the file; the service gives a caller the same rule (4 lines fail on c30e769e1, checked).
* ST5 the answer is the key, the state and the words only: no signature name, size or hash.
* ST6 behind `agent/document:show`: a Billing / Finance-only staff member is refused 403 and told nothing; a Case Officer reads it (fails on 6c590999d, checked).
Stop rule: stop after 3 tries on any one failing check, then a "Question for the tech lead".

## Checks and results
* `check_pff3_state.ts` 21/21 at 6d3712011 (exit 0).
* `check_pf28_inputs.ts` 51/51 on an isolated copy of the branch (`isolated.sh runtime_pf28 4487 start PLATFORM_IDENTITY=local`, started and stopped in one command): 243 inputs under the PF/FO doors, 0 reach no zod parse, allow-list 0.
* The touched files' suites, all exit 0: check_pff3_scan 51/51, check_pff3_gate 57/57, check_pff3_quarantine_notice 23/23, check_pff2_uploads 52/52 (after its count line), check_pff1b_bind 33/33, check_pf1_module_routes 28/28 (re-run after the guard change, with check_pf21w_routes, check_aud3_access, check_pf4b_session_reads, check_pff2_uploads), check_pf21w_routes 83/83, check_fo3sr_routes 29/29, check_pf4b_session_reads 55/55, check_pf12b_doors 33/33, check_aud3_access 67/67.
* Mutation: answering staff words to every audience fails 3 of 15 (ST2); the round-1 `@AnyStaff` route fails ST6. Dropping the firm id from the query alone keeps 15/15: PF-12's wall still refuses (the two layers, each enough alone).
* `typecheck.mjs` (12 GB heap, as CI): no new type errors (15 known), exit 0. `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0. `count-any.mjs`: 413 = base.
* `module-cards.py tree`: the new row file `MODULE.rows/PF-F3f.md` resolves; the one FAIL (`MODULE.rows/PF-121.md`) is on the base too.
* `run-suites.sh --changed` selects 392 suites (`words.ts` is reachable from the web shell through `/runtime/items/:id/signed-scan`), so per `/next` §4 the touched files' suites ran here; the PR's GitHub check runs the rest.

Docs read: none (no new library API)
Duplicate check: read origin/main 8bfbfcf94; no `files/state` route and no "Uploaded ✓" or "Checking for viruses" words on main's api; PF-F3 parts 1, 2a, 3, 4 merged, part 5 is its own branch (claude/runtime-pff3-scanner-down, no shared file); no open PR on PF-F3 part 6.
Card unchanged: the module's items for this part are in its row file `api/src/platform/MODULE.rows/PF-F3f.md` (P-712).

On the demo: signed in as staff, `GET /api/platform/files/state?key=<a file's key>` answers the words; no screen reads it yet (the case side's checklist line will).
Cost: US$0 (no live AI, no paid service, no AWS call).

## Review
* Round 1 on 6c590999d8a66e151bc07db36193001edd83cbd1: reviewer **Changes** (I1: `@AnyStaff` let Billing / Finance read a case file's state; nits: an unchecked state cast, ST3 compared only the detail, ST4 had no stored file); breaker **Approve** (29 attempts held: case, encoding, `..`, repeated params, long keys, look-alike letters, timing, revoked and suspended sessions, 300 parallel requests; no 500). Fixed in 3bdb15db1.
* Round 2 on 3bdb15db129b1f98927e8ef3dd0bda6c88155cb8: reviewer **Approve** (0 Important; nit 5, this body still named `@AnyStaff`: fixed here, records only). Journey score 8/10 (round 1). Files: product/screens/PF-F3f/review.md, journey-test-reviewer-2026-12-04.md, break-report.md.
* Round 3 (diff only, after Lead 18's PF-28 comment on #4952) on 6d37120119054fe9c7ea10630df5816d5872408f: reviewer **Approve** (0 Important; nit: `state.ts` wraps the parsed key in `{ data: … }`, cosmetic, left so the approved code stands).
* Noted by the breaker, not this PR's: an upper-case `/API/Platform/...` path with a staff token is refused 403 with link-session words (`core.ts`'s path check is case-sensitive; nothing leaks); no route sends `Cache-Control: no-store`.

## Questions for the tech lead (my recommendation in each)
1. The client's words need a client route: recommend a line on CS-D1's row (its CLIENT_LINK route calls `FileStates.of(…, "client")`, restricted to the link's own uploads) rather than this PR editing the case side's file.
2. "Clean" is the name in AG-09's file-states list (AG07-D1: Checking for viruses, Scan unavailable, Clean, Quarantined, Superseded); AG-9-55 only says "then the file opens". That list also names "Scan unavailable", while AG-9-55 says a file stays in "Checking…" while the scanner is unavailable: I followed AG-9-55 (SCAN_PENDING reads "Checking for viruses…"). Recommend the founder settle which one holds (AGENTS rule 2: a conflict in the requirements goes to the founder); a one-line change either way.
3. The staff word for quarantined is AG-9-55's "Removed — infected file"; the 410 refusal keeps part 2a's "Removed: unsafe file" (the row's words). Recommend one wording; I would use AG-9-55's in both (a one-line change in words.ts, its own row).

4. Should a case-level visibility rule (own cases or all) also limit this route once the case side's line calls it? Recommend yes, on the CS-D1 line of question 1.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRC44hkxfHKcXjZFCW
