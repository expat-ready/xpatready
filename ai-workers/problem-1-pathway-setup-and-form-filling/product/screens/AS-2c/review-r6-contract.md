# AS-2c review, push after Approve (DocumentPdfPort contract on docxTextPdf): `git diff a07d13e496 7b333cd462` (PR #5102)

Reviewed: head `7b333cd4624051d94f5c57364c04f56e61bd757d`, **diff only** against `a07d13e496`. `a07d13e496` came after the round-3 Approve of `29aaf189d2` (`review-r5-round3.md`) and added records only. This push answers CI's `fast` failure on `29aaf189d2`: `tools/check-port-contracts.mjs` reported "DocumentPdfPort: real adapter docxTextPdf … runs no contract" (PF-0c: every adapter of a port with a contract runs that contract in a test). The diff touches two files and 25 lines. A push after Approve counts as a round (P-293). This round is past the lead's allowed round 3, so the verdict also goes on a `Fresh reviewer:` line (REVIEW.md §6). Nothing outside the diff is raised.

**Summary: 0 Important, 2 Nit, 0 Pre-existing.**

## What I checked

1. **The race is correct** (`api/src/front-office/assessment/client-copy-template.ts:129-136`).
   * The Promise executor runs straight away, so `timer` is set before `clearTimeout` can run.
   * The `finally` clears the timer on both outcomes.
   * `late` only resolves. `convert` cannot reject: the conversion runs inside `try/catch`, and the `delayMs` sleep is a bare `setTimeout`. So there is no unhandled rejection and no throw path. The port's "never throws" holds.
   * `calls++` sits after `refuseBeforeSending`, the same place as `fakePdf` (`ports/render.ts:117`). The contract's "never sent" cases count correctly.
   * When the timer wins, the slow `convert` keeps going in the background. That only happens with `delayMs`, which is test-only, and its answer is dropped. This is acceptable.
   * I checked this outside the DB suite with a scratch `tsx` script (no server, no DB, no code edit). It installed an `unhandledRejection` hook and none fired. Normal run: PDF in about 1 ms, `calls` 1. `{timeoutMs: 50, delayMs: 300}`: `TIMEOUT` after 50 ms. Corrupt bytes: `FAILED` with "Corrupted zip : can't find end of central directory".
2. **The time limit cannot interrupt the real conversion** (Nit 1 below). `docxParagraphs` and `textPdf` are synchronous (PizZip plus string building). The whole conversion runs inside the async IIFE before `Promise.race` is called, so the timer can never fire first. My scratch run with `timeoutMs: 0` still returned a PDF. In production the limit therefore only bounds the test's `delayMs`.
   * `GotenbergPdf` is different (`api/src/front-office/render/gotenberg.ts:59`). It is network I/O with `AbortSignal.timeout`, so its limit is real.
   * I judge this **acceptable, not a gap that blocks**:
     * the input is always the client copy we render ourselves from our own template, never an upload;
     * it is capped at `PDF_MAX_INPUT_BYTES` before conversion;
     * it converts in about 1 ms;
     * the contract only asks that a converter slower than the limit answers TIMEOUT, and the `delayMs` stand-in shows that, just as `fakePdf`'s harness does (`tests/check_pffp_pdf.ts:65`).
   * Only a worker thread could truly interrupt synchronous CPU work. That would be new scope for a demo/CI text renderer.
3. **Feature wiring is unchanged and still right** (`api/src/features/front-office-assessment-share.ts:17`). `docxTextPdf()` is called with no arguments, so it gets `PDF_TIMEOUT_MS` (30 s) and no delay. The wider return type (`DocumentPdfPort & { calls }`) still satisfies `SHARE_DOCUMENT_PDF`. No other caller exists.
4. **The harness** (`tests/check_as2c_client_copy.ts:127-131`) mirrors the fake's harness:
   * a fresh adapter per case, with `sent` reading the main adapter's `calls`;
   * slow = `{timeoutMs: 50, delayMs: 3000}`, with `slowLimitMs` 50;
   * `docx` is a real render of the default template;
   * `corrupt` uses the same bytes as `check_pffp_pdf.ts:27`.

   The closing `ok` asserts that every case passed and that all cases ran.
   * The `as never` on the render values (line 127) is a test-only cast. Line 124 renders the same template without one, so the cast is probably avoidable. That is not worth a finding.
   * The corrupt choice exercises the PizZip throw path. It hides one case: see Nit 2.
5. **Tools.** `node tools/check-port-contracts.mjs` exits 0 here: 0 problems, DocumentPdfPort ×3. I accept the builder's evidence for the rest:
   * 39/39, with the 5 contract cases;
   * the no-race mutation fails the TIMEOUT case;
   * typecheck, eslint and utc-day.

## Findings

1. **Nit** (bug class: misleading comment / inert guard; symptom). `client-copy-template.ts:120` says the adapter keeps "the port's time limit, as every adapter keeps it". For this adapter the limit can only fire on the test's `delayMs`: the synchronous conversion always wins the race (point 2 above). **Fix:** add one clause to the comment, for example "the conversion is synchronous and in-process, so the limit bounds only an async delay (the contract's slow converter); GotenbergPdf's limit aborts the request." No code change.
2. **Nit** (bug class: contract case covered by a narrow fixture; symptom). A readable zip with no `word/document.xml` gets a blank one-page PDF, not `FAILED`. `docxParagraphs` falls back to `?? ""` (`client-copy-template.ts:57`). I confirmed it with a scratch run: a PizZip zip holding only `hello.txt` gave `failure: null` and a 603-byte PDF. The contract's case reads "a zip the converter cannot read answers FAILED". `fakePdf` treats a zip with no `word/` part as unreadable (`ports/render.ts:111-112`). The harness's corrupt bytes only reach the "not a zip at all" throw. Production input is always our own rendered template, so nothing reaches a user. **Fix:** inside `convert`, answer `{ pdf: null, failure: "FAILED", detail: "no word/document.xml" }` when the part is missing. Optionally add that zip as a second corrupt check.

## Journey

This is a diff-only round on an adapter's time limit. No screen, wording or flow changed. The builder is running j_107 and the suites separately, and I was told not to start servers or run DB suites. So I did not run a new journey test. The journey score in `journey-test-reviewer-2026-12-05-r2.md` still stands for this screen.

Reviewer: Approve 7b333cd4624051d94f5c57364c04f56e61bd757d
Fresh reviewer: Approve 7b333cd4624051d94f5c57364c04f56e61bd757d

Verdict: Approve 7b333cd4624051d94f5c57364c04f56e61bd757d
