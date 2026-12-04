Changed shared contract: none (`contracts/` untouched; `api/src/studio.ts` untouched). No migration.

## What and why
R1.64 (Upload that resumes after a dropped connection), CS-D1 part 3, the last part, per qa's R1.64 verdict on main (`qa/CAPABILITIES.md` row R1.64: "parts missing: CS-D1 part 3 (checklist and link-page doors on `resumable-upload.ts`, DW9 re-upload ask)"). Under QA-803 every door counts; parts 1 (#4741) and 2 (#4484) are merged.

* **Checklist line (staff, door STAFF):** `web/src/runtime/checklist.tsx` uploads through `web/src/lib/resumable-upload.ts` with the line in the tus metadata (`lineId`, `version`, `member`), so a dropped connection pauses ("Upload paused: reconnecting") and resumes ("Resumed, N%") from the server's offset. The rail takes the firm staff sign-in, so with none the sign-in shows on the line (as the Other documents block does). A refusal is the server's own words on the line.
* **Link page (the person's own link, door CLIENT_LINK):** a new "Your documents" section on `/link` lists the person's own checklist lines (new `GET /api/link/documents`, `CaseChecklists.forLink`: own lines only, 403 in words before the person has read who sees their answers) and uploads each through `/api/link/files/uploads`. Phone first; buttons 44 px high.
* **Scan words (AG-9-55):** the checklist read now carries each rail file's scan state; staff see "Checking for viruses…" or "Removed — infected file" beside the file; the client reads "Uploaded ✓", or "Removed: this file could not be kept. Please upload it again."
* **DW9, the re-upload ask (AG-9-21, AG-9-55):** both case doors get PF-F3's `onQuarantined` (`api/src/documents/reupload-ask.ts`): in the scan job's transaction, the document row is kept and its line keeps its state; the person the document is for is emailed once through MessagePort (TRANSACTIONAL, no Cc; idempotency key = the file id, so a repeated event sends nothing). The email names the document type in words, never the file name or the signature.

## Plan
1. API: scan words in `CaseChecklists.stored`; `forLink` and `typeName`; `LinkDocumentsController`; `onQuarantined` on both doors. (done)
2. Web: checklist line and link page on the rail. (done)
3. Tests: `tests/check_csd1_part3.ts`; j_64 W7, W8 by screens. (done)
4. Review round 1 (Changes on c2e607632: I-1, I-2) fixed in 9e3624a7f and 00a0ebdd1; round 2 running on 00a0ebdd1.

## Checks (fresh isolated copies, live AI off, US$0)
* `tests/journeys/j_64.ts`: 25/25 on 00a0ebdd1 (W7 checklist line at 1440 px and W8 link page on a Pixel 7, each cut offline mid-file, resumed, Received; W7 also checks focus moves into the line's sign-in).
* `tests/check_csd1_part3.ts`: 19/19 on 9e3624a7f (L1-L2, SW1, DW9 pass and fail, AA1-AA6).
* Suites of the touched files, on 4e5f3f160: check_csd1_doors 36/36, check_csd1u_staff_door 30/30, check_c64_storage_api 48/48, check_forms_c26_checklist 58/58, check_c65_documents_api 74/74, check_c615_document_sets 34/34, check_pff3_quarantine_notice 23/23, check_csd1_files_port 24/24 (exit 0 each).
* `node product/tools/typecheck.mjs`: no new type errors (api 15 known, web 0). `graph.mjs --check` exit 0. `count-any.mjs`: 413 = base.

## Done when
* `tests/journeys/j_64.ts` passes on GitHub (item-proof at the merge) with W7 (the officer's checklist-line upload by screens, offline mid-file, resumed, line Received) and W8 (the partner's upload on the link page by screens on a Pixel 7, offline mid-file, resumed, line Received).
* A test per door: W7 (STAFF with a line), W8 (CLIENT_LINK); `tests/check_csd1_part3.ts` DW9, L1-L2, SW1 and AA1-AA7 exit 0.
* Stop after 3 tries on any step, said on this PR.

Mutation: in `api/src/documents/reupload-ask.ts`, `links.find((l) => l.acceptedAt) ?? links[0]` changed to `links[0]` → `check_csd1_part3.ts` AA3 fails (15/16); restored.

Completes: R1.64

## Not done here (Question for the tech lead below)
* The brief's "the two multipart routes then answer 410 and are removed" is not in this PR: no screen calls the checklist route now, but the case-documents route and many suites and loaders still post multipart (check_c64_storage_api, check_c65_*, check_forms_c26_checklist, the demo loaders). Removing them is its own PR.

## Questions
* Question for the tech lead: the multipart routes' removal as a follow-up row (CS-D1 part 4)? Recommended: yes, one PR that moves the suites to the rail helpers first.
* Question for the tech lead: a principal has no email address in the case's records, so DW9 emails only a person with a link; staff read "Removed — infected file" on the line and ask. Recommended: accept for Release 1; the client portal's address (later) joins the same function.

Duplicate check: searched BACKLOG*.md and the done rows, open PRs (none for CS-D1 part 3, 3 Dec 20:0x IST, checked again at branch time: no open PR touching checklist.tsx, link-page.tsx or resumable-upload), `main`'s code (`resumable-upload` imported only by other-documents.tsx; no `onQuarantined` on a case door) and `qa/BUGS.md`; none.

Docs read: none (no new library API: `resumable-upload.ts` is our own; tus-js-client is not called directly).

On the demo: /cases/<a case> › Documents › a line's ⋯ › Upload a file… (sign in as staff when asked); /link (a partner's link from the demo inbox) › Your documents › Upload a file….

Cost: US$0 (live AI off, P-175). Context share: not measured.

Cards: frozen lines untouched; this row's items in `api/src/MODULE.cases.rows/CS-D1-3.md` and `web/src/runtime/MODULE.rows/CS-D1-3.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpo2NGzaG9LQEWvHEB

Hand-over: CS-D1 part 3 fixed for the merge queue's C6.4 red (gate-b.mjs passes a pack's start settings; C6.4-screen signs the officer in; check-gate-b 236/236, gate B on the checkpoint C6.4-screen 17/17 and C6.4 30/30; diff review Approve 35cae1916c1142b1bbc6615b4c25f5d3140572b5, 0 Important, 1 Nit: key denylist, not allowlist; this commit adds only this line), Claude Approvals blocks on rule 4 (gate-b.mjs is person-merged); next step: the tech lead picks A (founder merges #4841 by hand after a Reviewer: Approve line on the head below and green ci and pr-suites) or B (split gate-b.mjs into its own founder-merged PR first), head 35cae1916c1142b1bbc6615b4c25f5d3140572b5
