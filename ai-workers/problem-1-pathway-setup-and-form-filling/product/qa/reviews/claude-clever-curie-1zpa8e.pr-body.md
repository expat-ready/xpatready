Title: runtime: C6.4 R1.63 AG9-REJECT — staff accept or reject a client's document with a reason; the client uploads again

**Shared contract changed (additive only):** `contracts/documents.ts` gains `ACCEPT_FROM`, `REJECT_FROM` and the `Reject` body; `contracts/person-link.ts` gains `LinkDocumentLine.ask`. No migration (the states Approved and Rejected were already in the model). Permissions path: two new staff routes behind the existing case reach (the tech lead reads the diff).

Capabilities: C6.4
Fixes: QA-1070

## Explainer
What changed: on a case's Documents panel, a line with a file in review (Received or Being checked) now has **Accept the file** and **Reject the file…** in its ⋯ menu. Reject opens a dialog that needs a reason in words ("Give the reason in words: the client reads it with the request to upload again."). The line becomes Rejected with the reason shown under its state. On the person's own link page the line reads **Still needed** with "The file you sent could not be accepted. Reason: <reason>. Please upload it again.", and it still takes a file. A new upload, from the client or staff, brings the line back to Received (review); the rejected file stays in the line's history. Accept moves Received or Being checked to Approved. An approved file can still be rejected later.
Why: QA-1070 (qa golden journeys, GJ5 "documents rejected and re-uploaded"; ids AG-9-7, AG-9-10). Before this, a line only moved to Requested, Waived or Not applicable (`api/src/case-checklist.ts:337-355` on main ef1a971f46).
What could break: anything reading a line's state. Ready to file already counts only Received, Being checked and Approved as having the document (`api/src/readiness-inputs.ts:18`), so a Rejected line is missing there, which is what we want. An upload already worked from Rejected and Approved (`UPLOAD_FROM`); unchanged.

API: `POST /api/runtime/checklist-lines/:id/accept` `{version?}` and `POST /api/runtime/checklist-lines/:id/reject` `{reason, version?}`, both through `setState` (the version lock and one audit line, "accepted" or "rejected" with the reason). Who may act is checked before the body, as Waive does: another firm's line is 404, a client 403. A line with no current file is refused in words (409 from a state with no file; 422 if a file-holding state somehow has none); a file the virus check removed is never accepted (422).

## Plan
1. API routes and the client's words on `forLink` (done, 73e6f4310e). 2. Menu items and the reason dialog (the Not applicable / Waive dialog, now one dialog with three modes) and the link page's line (done). 3. `tests/check_ag9_reject.ts` (done). 4. j_67 W8 (done, 64a5a3aec5). 5. Module card rows, gate B, touched suites, walk, fresh reviewer.

## Done when; stop after 3 tries, then "Question for the tech lead"
* `tests/check_ag9_reject.ts` exits 0 with a pass and a fail each: "AG9-REJECT RJ1 fail: a reject with no reason, or only spaces, is refused (400)…"; "AG9-REJECT RJ2 fail: another firm's staff member is refused (404, reject and accept) and a client is refused (403)…"; "AG9-REJECT RJ5 pass: a new file through the person's own link brings the line back to Received (review)…"; plus RJ3 (pass, fail), RJ4 (pass, fail), RJ6 (pass, fail).
* Walk `tests/journeys/j_67.ts` exits 0 with the added step "J-67 W8 (AG9-REJECT): the officer rejects the client's file: refused without a reason, then Rejected with it on the line".
* The C6.4 pack through `tools/gate-b.mjs` still exits 0.

Mutation: let the reject take an empty reason (`min(1)` → `min(0)` in `contracts/documents.ts` `Reject`) → `check_ag9_reject.ts` 8/12, exit 1 ("AG9-REJECT RJ1 fail: …" FAIL: a blank reason answers 200). Reverted.

## Checks and results (head 64a5a3aec5, fresh isolated copies, never :4400)
* `check_ag9_reject.ts` 4434: exit 0, 12/12 (first try); 14/14 after round 1.
* `journeys/j_67.ts` 4433: exit 0, 22/22 (W8 included); screenshot `product/screens/J-67/screenshots/W8-file-rejected-1440.png` (git-ignored, on this copy).
* `tools/gate-b.mjs --title "runtime: C6.4 …"` (GATE_B_PORT 4435): exit 0; packs C6.4-screen.test.ts 17/17, C6.4.test.ts 30/30 (fixture only, as on main; its setup `setup_vv_m3.ts` 44/46 is that setup's known gap).
* Touched files' suites: `check_csd1_part3.ts` (the link read) 22/22; `check_m3s4_blocking_api.ts` (waive and Not applicable on the same routes and dialog) 20/20; `check_m3s4_never_waivable.ts` 32/32.
* `run-suites.sh --changed origin/main..HEAD` chose 881 suites (the two contract files are shared), so per `/next` §4 only the touched files' suites ran here; the PR's own check runs the rest.
* `tsc --noEmit -p web`: exit 0. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = 413, no rise. `module-cards.py`: exit 0.
* Walk like a person (a scratch Playwright script on the 4434 copy, not committed): 1440 officer: the menu offers Accept and Reject; Reject with no reason shows the words in the dialog; with one, Rejected with the reason under the state, focus back on the line's ⋯. 375 client link page: "Still needed" with the reason, nothing cut off sideways; upload again → Received, "Uploaded ✓", reason gone. 1024 officer: Received again; Accept → Approved; the panel fits. Audit: one "rejected" line with the reason, one "accepted" line.

Duplicate check: read origin/main ef1a971f46 (05:10 IST) and again 7af19e53f6: no accept or reject route (`grep -n "accept\|reject" api/src/case-checklist.ts`: none), BACKLOG.md (AG9-REJECT row 1931; AG9-REQUEST shaped, same file, after this one), qa/BUGS.md (QA-1070, this row), open PRs touching `case-checklist.ts` (none); none.
Docs read: none (no new library API: zod `string().transform().pipe()` as in the file's own Waive and NotApplicable).
Cards: `api/src/MODULE.cases.rows/AG9-REJECT.md`, `web/src/runtime/MODULE.rows/AG9-REJECT.md`.
No `qa/built/` file: R1.63 is not finished by this row (AG9-REQUEST and AG11-DOCCHASE are still open), so no `Completes:` line.

On the demo: :4400 › a case › Documents: upload a file on a line, ⋯ › Reject the file… (try Save with no reason), then open the person's link (Demo inbox) and see "Still needed" with the reason; upload again; back on the case ⋯ › Accept the file.
Cost: US$0 (live AI off, no model call). Context share: about 55%.

## Deviations, said
* The row names "the client's upload view under `web/src/modules/portal/`". The portal has no documents page yet (`modules/portal/case-page.tsx:5`: "No link to … documents … until those pages exist"). The client uploads on their own link page, `web/src/runtime/link-page.tsx`, so the reason shows there. A portal documents page is its own row.
* The row's touch list does not name the two contract files; the web cannot import the API file, so the state lists and the reason body sit in the runtime-owned `contracts/documents.ts` (additive), and the link line's `ask` in `contracts/person-link.ts`.
* `claude/runtime-ag9-reject` is superseded by this PR's branch (`claude/clever-curie-1zpa8e`). This lane's first push also went there by mistake; it holds one commit, 73e6f4310e, and no PR. Everything in it is in this branch: 73e6f4310e is this branch's first commit, an ancestor of the head (`git merge-base --is-ancestor`). Kept as it is (Lead 98: the lab clean-up sweeps stray branches later).

## Review round 1 (a fresh reviewer and the breaker on 0a7520016a39f748c50896a5a8960ff7d4c24045): Changes, 1 Important (Major), Nits and Minors
* **Important I-1 = break F1 (Major): a file still being checked for viruses could be accepted** (`case-checklist.ts` accept refused only QUARANTINED; the menu offered Accept while the line said "Checking for viruses…"). Fixed: accept answers 409 in words while any current file is SCANNING or SCAN_PENDING; the menu offers Accept only when every current file's check passed. Fail test: "AG9-REJECT RJ6 fail (review I-1): a file still being checked for viruses is not accepted yet (409, in words)…"; RJ6's accept now runs only after the scan is CLEAN.
* Nit n2 = break F4 ("passport?."): fixed; a reason ending in `.`, `?` or `!` keeps its own mark. Test RJW (unit).
* Nit n3 = break F2 ("Uploaded ✓" under the rejection): fixed; the rejected file reads "Not accepted" on the link page (a removed file keeps its own words). RJ4 pass checks it. This answers Question 3 below.
* Break F3 (Minor; reasons only of blank-looking characters such as U+3164, U+2800, U+00AD): fixed; the reason needs a letter or a digit, with the Hangul fillers (which Unicode counts as letters) not counted. RJ1 fail checks it.
* Break F5 (Minor; the dialog's `maxLength` counts UTF-16 units, the server's 500 counts characters, so the dialog stops at 250 emoji): not fixed here; the Not applicable and Waive dialogs share the same field (pre-existing). Recommended: one small row for the three reason fields.
* Pre-existing p4 (the case page's `GET /api/demo/status` 403 logs a console error, `web/src/App.tsx:312`): not this diff; a row for the Lead.
* Reviewer's questions: (a) the team's AG-9-10 also asks the client again automatically by message and in their language: this PR only shows the reason on the link page, in English. Recommended: AG9-REQUEST (its email) or AG11-DOCCHASE carries the message; the Lead confirms which. (b) A rejected file stays current on its line, so another line whose set takes the same type still counts it as received (C6.15 recount). Recommended: leave it until a set line in a real release meets it; a row if qa finds one.
* After the fixes, at the new head's code: `check_ag9_reject.ts` exit 0, 14/14 (isolated copy 4434); `journeys/j_67.ts` exit 0, 22/22 (4433); `tsc -p web` exit 0.
* Reports: `product/screens/AG9-REJECT/review.md`, `journey-test-reviewer-2026-12-11.md` (journey score 9/10, pass), `break-report.md`.

## Review round 2 (only the diff 0a7520016a..bc7742e203): Approve bc7742e20320b3bb9f9d879354bd3f9bff65dd88
* Important 1 fixed at the root (server 409 and the menu; RJ6 would fail without the guard); n3 and break F3 fixed; n2 fixed for "?" and "!" (the rest = breaker R2-1). New Nit 5 = breaker R2-2 (Accept back only after a reload). Reviewer's run: `check_ag9_reject.ts` 14/14; axe clean on the dialog, the panel and the link page; 400 px, 1024 px and 200 % zoom fit. Journey score 9.5/10, pass. Report: `product/screens/AG9-REJECT/review.md`.
* Commits after bc7742e203 are records only (this body, the two reports).

## Breaker round 2 (on bc7742e20320b3bb9f9d879354bd3f9bff65dd88): F1-F3 hold, no Blocker or Major; four Minors, listed for one follow-up row (not fixed here, to keep to two review rounds)
* R2-1: the full stop is still added after other end marks ("…", "。", "؟", ":", a closing bracket or quote): `case-checklist.ts:147`; recommended `/\p{P}$/u`.
* R2-2: after the virus check passes, the staff line keeps "Checking for viruses…" and hides Accept until the page is reloaded (`checklist.tsx:247`); recommended a short refetch while a current file is scanning.
* R2-3: one letter followed by hundreds of combining marks passes the reason rule and draws over the label at 375 px (`contracts/documents.ts:48`); recommended a cap on marks per letter for all three reason fields (with F5).
* R2-4 (read in the code, not reproduced in 12 tries; the screen always sends the version): an accept sent through the API without a version checks the scan on its first read and not again in `setState`; recommended passing the version it read (`b.version ?? row.version`).

## Copilot's review on 03fdcd454e (the breaker's round 2 Minors again; one rated High): all four fixed
* High, accept race (breaker R2-4): an accept sent without a version is now bound to the version its files were checked on (`b.version ?? row.version`), so an upload landing in between is a 409, never an approval. Test RJR (unit, pass and fail).
* Stacked accent marks (R2-3): a reason with 5 or more marks in a row is refused in words. RJ1 fail sends a letter under 40 marks.
* Accept back without a reload (R2-2, review n5): the Documents panel reads again every 5 s while a current file is still being checked, then stops.
* End marks (R2-1): "…", "。", "？", "！", "؟", and a closing bracket or quote after one, get no second full stop. RJW pass.
* After the fixes: `check_ag9_reject.ts` exit 0, 17/17; `journeys/j_67.ts` exit 0, 22/22; `tsc -p web` exit 0. The staged `.approve` (naming c52da08c9e) is removed; a third review round is owed (Lead's line asked for).

## Questions for the tech lead
1. **Wording (Sample):** the client's words "The file you sent could not be accepted. Reason: … Please upload it again." and the pill "Still needed" are ours, not from the team's documents. Recommended: keep until the team's copy for AG-9-10 is read.
2. **Audit wording, pre-existing:** `setState`'s audit line names the person by role key ("for the spouse_or_partner"), as Waive and Not applicable already do. Recommended: a small fix row for words ("the partner").
3. **The rejected file on the link page:** answered in round 1: it now reads "receipt.pdf · Not accepted" until a new upload.
4. **The automatic ask to the client (AG-9-10's message, in their language):** which row carries it, AG9-REQUEST or AG11-DOCCHASE? Recommended: AG9-REQUEST, as it already sends the per-person email.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJo6Cvqfkb6PQqzHYDv
