Title: runtime: SE-1 (R1.80) — every Sample document the golden copy shows has visible content: its kind's title, Sample fields and a diagonal SAMPLE watermark

**What and why.** Founder A629 ("impressing … an actual product in production"; `design/sample-estate-2026-12.md` §3). Today `specimen()` writes a valid PDF with one blank page, its words only in a PDF comment, so a received document on the golden copy previews as white. Now each specimen's page shows a title naming the document kind, Sample fields laid out like the real document, and a large light-grey diagonal watermark "SAMPLE — NOT A REAL DOCUMENT".

**Plan (built).**
1. `api/src/finished-story.ts`, `specimen()` only (plus its two types in `StorySample`): keeps its hand-built PDF (CS-D1t: it still opens at the upload doors; the words stay in the comment too) and gains a page content stream in PDF's standard Helvetica and Helvetica-Bold (WinAnsiEncoding, nothing embedded): **no new library, no STANDARDS §1 gate**. The kind is found from the words the story already passes (`<words>: <person>`, `<documents.words>: <line>, <person>`, `<words>: <form>`), so no call site changes. `specimen()` is exported for the check.
2. `samples/finished-story.json` gains `specimens`: the watermark, a notice line, and one entry per kind IMM 5484 names for this program (edition 12-2013, quoted in the design page §3): passport information page, bank statement (proof of financial support), purpose-of-travel letter, marriage certificate (stays Requested on the family case), the IRCC Transaction Approved page (the fee receipt); an employment letter only as a labelled Sample stand-in; signed form scan; any other line a generic Sample page titled with the line's name. **Not** IELTS results or a police certificate (not on IMM 5484). No face photo, no MRZ, no 9-digit number, no real bank, employer, registrar or authority. Name fields carry only `{name}` (the story's IR-2b names), never the word Sample.
3. New `tests/check_se1_specimens.ts`; new module row page `api/src/MODULE.demo.rows/SE-1.md` (P-712). Migration: no.

**Done when** (the row): `tests/check_se1_specimens.ts`, each with a pass and a fail: after `tools/demo-golden.sh` on a fresh isolated copy, every received file of the family case, read through the case API (`GET /runtime/documents/:id/file` as the case officer) and its text extracted with `pdfjs-dist@6.5.438`, has the watermark words and its kind's title on page 1 (pass); a file with no page text → named FAIL (SE1-6, SE1-27); no person-name field matches a residue pattern (SE1-8, SE1-9, SE1-26; twin SE1-10); no file holds a 9-digit passport-like number (SE1-4, SE1-25; twin SE1-11); each file still passes the case upload door's PDF check (SE1-5; twin SE1-12 a damaged PDF refused); `tests/check_ir2d_finished_documents.ts` and `tests/check_pl2_golden.ts` pass unchanged. The one exception named in the check: QA-1080's proof-of-funds statement keeps its fixed bytes (its committed saved AI read is keyed on them), and it already shows its own synthetic words as page text (SE1-23).

Mutation: `specimen()` back to the blank page (IR-2d's bytes, rebuilt inside the check) → its page text is empty and the title and watermark lines fail (SE1-6).

Stop after 3 tries on the same test, then "Question for the tech lead".

Explainer: a received Sample document now looks like the document it stands for, stamped SAMPLE across the page, instead of a white page.

Size: S (0.5 lane-day).

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md, the open PRs (GitHub API, 15 Dec: 65 listed; only #7245 and #7018 touch a finished-story file, `web/src/components/demo-finished-story.tsx`, not this row's files) and main's code (`specimen(`, `content stream`, `watermark`); none (IR-2d made the files blank-but-valid, CS-D1t the door check, QA1080-GUARDRAIL-SEED names SE-1 as "the page content only").

Baton: `api/src/finished-story.ts` and `tests/check_pl2_golden.ts`: QA1081-FAMILY-READY (#6765) is merged; no open PR touches either file.

Docs read: pdfjs-dist@6.5.438 getDocument, getPage, getTextContent, PDFDocumentLoadingTask.destroy (the package's own types, `node_modules/pdfjs-dist/types/src/display/api.d.ts`, the pinned version); PDF content streams and the standard 14 fonts from ISO 32000-1 as already used by `acceptance/lib/fixtures.ts` textPdf (no library).

## Checks and results
* `tests/check_se1_specimens.ts` part 1 (no server): 42 passed, 0 failed.
* Baseline on origin/main 77d358ae2, fresh isolated copy `rt_se1` :4481: `tools/demo-golden.sh` PASS (exit 0).
* `tests/check_se1_specimens.ts 4481` (part 1 and part 2) on the fresh isolated copy `rt_se1` running this branch: **80 passed, 0 failed, exit 0**: `tools/demo-golden.sh` PASS inside it (SE1-20); 12 received files of the family case read through `GET /runtime/documents/:id/file` as the case officer: 11 specimens (passport pages, Transaction Approved pages, bank statements for 4 people) each with the watermark and its kind's title on page 1, a name field holding the person and no 9-digit number; the twelfth is QA-1080's fixed statement, with its own synthetic words (SE1-23); none blank (SE1-27).
* Unchanged, on the same copy (restarted with `PLATFORM_IDENTITY=local`): `tests/check_pl2_golden.ts 4481 xr_studio_rt_se1` **41 passed, 0 failed, exit 0**; `tests/check_ir2d_finished_documents.ts 4481` **10 passed, 0 failed, exit 0**; `tests/check_ir2d_receipt_refusal.ts` 3/3 (no server).
* Walk at 1440 px (Playwright, case officer `user-O`): family case › Documents › Preview on `passport-page-sample.pdf`, `transaction-approved-sample.pdf` and `proof-of-financial-support-sample.pdf`: each preview `ready`, the page shows the title, the Sample field rows and the diagonal watermark; no page error. Screenshots stay on the lane's copy (git-ignored).
* `npm run typecheck`: no new type errors (15 known, 0 new). `eslint` on the touched files: clean. `graph.mjs --check`: exit 0. `count-any.mjs`: 413, the base's 413. `module-cards.py pr` (BASE origin/main): exit 0.
* `run-suites.sh --changed` selects every suite (`samples/` is shared): the suites of the touched files are run instead, above; the PR's GitHub check runs the rest.
* The family case's checklist holds passport, fee receipt, proof of financial support and the marriage certificate (left Requested): the purpose-of-travel and employment-letter kinds are ready for SE-3's cases and are proven in part 1 only.

**On the demo:** (after merge) Demo › Load the finished story, open the family case `SAMPLE-VV-FAMILY-1` › Documents, open any received file: the page shows e.g. "Passport: information page" with Sample fields and the diagonal SAMPLE watermark.

Cost: US$0 (no model call).

## Questions
1. **Founder's Question 1 (which form).** The row waits on it; the run brief named the row ready. This PR keeps IMM 5257 (the design page's recommendation) and adds no form or requirement. Recommendation: the tech lead records it as taken with the recommendation, or says to hold the label.
