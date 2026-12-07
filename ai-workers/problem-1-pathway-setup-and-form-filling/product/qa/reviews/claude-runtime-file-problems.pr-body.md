Title: runtime: R1.66 FILE-PROBLEMS — the S3 link's 409/410 carry the scan gate's problem types; the preview says "Checked: clean" for a scanned file

**runtime: R1.66 FILE-PROBLEMS (virus scan; follow-up to QA-893, #5540).** Asked by Lead 43 under the founder's full-power order of 7 Dec and typed in by Founder desk 2. Opus 5.5 medium (P-930). This cloud copy was the screens lane's; it was rebound to runtime for this row on the Lead's order, because #5540 had merged and nothing else was in flight here.

## Explainer
What changed: (1) when the S3 download link refuses a file that is still being checked (409) or held as unsafe (410), its answer now carries the same problem type as the scan gate's own refusal. The preview (#5540) recognises a refusal by that type, so both paths now read the same. (2) The case document preview's header said "Not scanned yet" for every file, even one the virus scan had passed. It now says "Checked: clean" when the scan gate has a clean scan for the file, and "Not scanned yet" only for a file the scan never saw (one stored by the multipart route).
Why: the QA-893 review on #5540 found both (Pre-existing 3 and 4). Lead 43 accepted the row on 7 Dec.
What could break: the two word objects in `scan/words.ts` now carry a `type` key. Only `gate.ts` and `s3-files.ts` read them, and both now say the type through them. `S3FileLinks.open` is not bound to any route yet (PF-F1b), so no web reader changes. The preview link does one extra indexed read (`plat_file` by firm and key, inside the firm's wall) per link.

## What and why
Only the row's files: `api/src/platform/files/scan/words.ts`, `scan/gate.ts`, `files/s3-files.ts`, `api/src/case-documents-preview.ts` and its feature file (now listing `caseFilesProvider`, the same shared object `case-documents.ts` lists), the new `tests/check_file_problems.ts`, and the expectations in `tests/check_csd5_preview_browser.ts` (BR-1 now expects "Checked: clean" for its scanned file) and `tests/check_csd5_preview.ts` (comment only). Module card row: `api/src/platform/MODULE.rows/FILE-PROBLEMS.md`.
Deviation (said, not silent): the brief names the held type `file-removed-infected`. The gate has answered `…/problems/file-removed-unsafe` since PF-F3 part 2a, so I kept that type rather than invent a second one: same meaning, already on main, already read by its suites. Renaming it is one line in `words.ts` if the tech lead wants it.

## Plan
1. `words.ts`: each refusal holds its problem type beside its title and detail. `gate.ts` spreads the object, so the type is no longer written out twice. `S3FileLinks.open` already spread the object, so it gains the type with no extra code; `OpenedLink` gains a `type` field.
2. `case-documents-preview.ts`: after the read has passed the gate, `scanOf()` asks the gate (`CaseFiles`, a `ScanGatedFiles`) for the state of the document's stored key: `CLEAN` → "CLEAN", anything else (no row) → "NOT_SCANNED". A file the gate holds never gets this far, because its read was already refused with 409 or 410.
3. A new API check (FP1-FP4) that fails on main; the CS-D5 checks updated.

## Done when; stop after 3 tries on any failing step
Done when: `check_csd5_preview_browser` and a new API check pass on the branch, and the API check fails on main.
* **New API check `tests/check_file_problems.ts`:** 18/18 (exit 0) on a fresh isolated copy of the branch (fileprob :4471).
* **Fail test:** the same check with main's five API files (words.ts, gate.ts, s3-files.ts, case-documents-preview.ts and its feature), on a fresh copy (fpmain :4472): 12/18 (exit 1). Failing: FP1 ×3 (the S3 link's 409/410 carry no type), FP2 ×2 (the gate and the S3 link disagree) and FP3's CLEAN step ("NOT_SCANNED" after a clean scan).
* **`check_csd5_preview_browser.ts`:** 54/54 (exit 0) on a fresh copy of the branch (csd5_browser :4493).

Mutation: s3-files.ts OpenedLink built without the words' type (main's words.ts) -> FP1 and FP2 fail (exit 1)
Mutation: case-documents-preview.ts scan back to the constant "NOT_SCANNED" (main's file) -> FP3 "once CLEAN, scan CLEAN" fails (exit 1)
Mutation: scanOf() answering "CLEAN" for every file -> FP4 fail "a file the scan never saw answers NOT_SCANNED" fails (reasoned from the assertion, not run)

## Checks
* `check_file_problems.ts` 18/18 on the branch, 12/18 on main's API files (above).
* `check_csd5_preview_browser.ts` 54/54, `check_csd5_preview.ts` 23/23 (DW1 still NOT_SCANNED for the multipart route's files), each on a fresh isolated copy.
* `check_pff3_gate.ts` 57/57, `check_pff1_s3_files.ts` 74/74, `check_pff1b_bind.ts` 33/33 (scratch databases), and `j_66` 16/16 on a fresh copy (j66 :4436).
* `api` `tsc --noEmit`: no error in the changed files. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* `module-cards.py pr`: the row's fragment is added. Two failures are already on main: `MODULE.cases.md` is 41 lines, over 40, and the `tree` check reports `web/src/components/MODULE.rows/PF-113.md` naming a missing file. This PR changes neither card.
* Walk: no new screen. The visible change ("Checked: clean") is walked by check_csd5_preview_browser BR-1 at 1440 px.

## Review findings, each answered once
* Round 1 (screen-reviewer, Opus, fresh context) on 8416227631c4cffe104657865ceb5576d5854adf: **Approve**, 0 Important, 2 Nit, 0 Pre-existing; the reviewer re-ran check_file_problems 18/18, check_csd5_preview 23/23 and check_csd5_preview_browser 54/54 on its own copies. `product/screens/R1.66/review-FILE-PROBLEMS.md`.
  * Nit 1 (the gate was injected as `FilesPort` and cast, so a wiring change would quietly fall back to "Not scanned yet"): fixed in 8a867797b (typed `FilesPort & ScanGate`, no cast).
  * Nit 2 (the browser check's comment said FP4 covers the "Not scanned yet" badge; FP4 checks only the API value): fixed in 8a867797b.
* Round 2 (the same reviewer, diff since 8416227) on 8a867797b721d741f9a33df20455a4afd0886146: **Approve**, nothing new.
* On 8a867797b: check_file_problems 18/18 and check_csd5_preview_browser 54/54 again, each on a fresh isolated copy.
* Commits after 8a867797b change only records (the review file and the PR body and comments files), no code.

## Questions
Question for the tech lead (from the review): files stored by the multipart route (`/runtime/cases/:id/documents`) are never scanned, and the panel calls them "Not scanned yet", which suggests a scan is coming. Is there a row that moves those files onto the scanned upload rail (CS-D1 part 3), or changes that wording? If not, I recommend a small runtime row for it.
Follow-ups: none from this PR otherwise. Card unchanged: `api/src/features/MODULE.md` and `api/src/MODULE.cases.md`. The feature file only lists one more shared provider, and `case-documents-preview.ts`'s entry point and tables are unchanged; the row's items are in `api/src/platform/MODULE.rows/FILE-PROBLEMS.md`.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("FILE-PROBLEMS": none), qa/BUGS.md (QA-893, closed by #5540; no row for these two), main's code at 1c84dd007 (one S3 link answer, s3-files.ts:262-263; one NOT_SCANNED constant), and open PRs (searches "s3-files", "NOT_SCANNED", "file-still-checking", "FILE-PROBLEMS" and "case-documents-preview" give #5176, #3421, #5566, #5530, #5479, #5432, #4693, #5565, #5038 and #5518; none of them changes s3-files.ts, scan/, case-documents-preview.ts or the CS-D5 checks); none.
Docs read: none (no new library API: NestJS `HttpException.getResponse()` and `@Inject` as across `api/src`).
Cost: US$0 (no model call; live AI off). Context share: about 35% of this session.
On the demo: at :4400, as the case officer, upload a PDF on a checklist line, wait about a minute for the scan, then click its name: the preview's header reads "Checked: clean". A file staff stored by the old multipart route still reads "Not scanned yet".

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowqqvq7BdvhDmFGUnm
