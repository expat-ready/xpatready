# AS-2cs challenge (independent challenger, 5 Dec; P-223 (4), skill screen-concept §B)

Read: concept.md, task-spec AS-2cs (and AS-2c's row), `api/.../assessment/share.ts`, `routes.ts` (REVIEW body), `erase/eraser.ts`
l.114-117, `case-documents.ts` l.742-744, `web/.../assessment/assessment-panel.tsx`, `web/src/lib/api.ts`, FO-15s challenge, EXPERIENCE BIC-11/13/18/20.

## Verdict
**Build after these changes.** The dialog follows the row and the merged route; "Send by email" is rightly left undrawn until
PF-19s. One privacy hole in the new routes and five gaps (audit, staleness, how the PDF reaches the browser) must be settled first.

## Objections
**Blocker**
* **B1 The three new routes are scoped only by key.** The concept gives `:view`/`:share` but not who the person is. `GET shares/:sid/file`
  read by firm + `sid` alone would open another person's copy under any `personId` the reader can see (same firm), and a lead the
  reader may not see (FO-15b's leads' visibility) would leak through `GET shares` and the preview. Fix: all three go through
  `Assessments.person` (firm, merge chain, leads' visibility) and read the share joined to a run of that chain; else the one 404.
  Tests (pass/fail): firm B's `sid` → 404; person X's `sid` under person Y's path → 404; a lead hidden from the reader → 404 on all three.

**Major**
* **M1 The preview is an unaudited export (AG-3-38, AG-3-41).** "Open the preview in a new tab" hands any `:share` holder the exact
  client copy with no audit line, so a copy can leave the firm without the audited share. Fix: the preview PDF carries a band on each
  page "Preview: not a client copy" (the rest identical), or the route writes `assessment.previewed` (ids only); state which.
* **M2 The previewed copy can differ from the stored one.** Another consultant overrides or reviews between preview and Share; the
  stored copy then shows an outcome the consultant never saw ("sees exactly what the client will read" fails). Fix: the preview answer
  carries a basis header (newest override id, newest review id); before POST the dialog re-reads history and, if the basis moved,
  reloads the preview with "This assessment changed since the preview. Check the new copy." A test with an override mid-dialog.
* **M3 The PDF cannot reach the frame or the new tab as drawn.** The app authenticates with a header (`x-actor`, `lib/api.ts` l.40), so
  an `iframe src`, an `<a target=_blank>` and the documents list's **Open** reach the API without it and are refused; and a
  `sandbox` CSP (as `case-documents.ts`) stops Chrome's PDF viewer. Fix: fetch the bytes, show them from an object URL (revoked on
  close) in the frame and the new tab; no `sandbox` on a PDF answer (keep `default-src 'none'`, nosniff, no-store).
* **M4 Word and small screens have no preview state.** `withPdf` stores Word when no PDF comes back, and mobile browsers do not draw a
  PDF in a frame. Fix: a Word answer or width < 768 px shows no frame, only "Open the preview" (Word: "Download the Word preview");
  the documents list says PDF or Word per row (already drawn). BR-S5 at 375 px checks this state.
* **M5 Requirement fit: AG-3-38 bars a prospect, the route allows one.** "The indicative result SHALL NOT be shown to a lead or
  prospect"; AS-2c reads AG02-D9(3) as "after Engage is allowed". The concept repeats it as settled. Fix: a founder question (AGENTS
  rule 2); the screen keeps `can_share` from the server so the answer changes the server only. Do not build a prospect-only path.
* **M6 Outside the Touch list.** The row touches only `web/.../share/` and the browser test; the concept adds three API routes (and
  the documents list) inside ~350 lines. Fix: the tech lead records the addition before the build, or splits `AS-2cs-api` (routes +
  `tests/check_as2cs_routes.ts`) ahead of the screen. The Done-when's "on the fake" is read as the real routes (as FO-15s m1).

**Minor**
* m1 Mark reviewed inside the dialog drops the note AG-3-34 names (reviewer + timestamp + note; REVIEW takes `note`): add the optional
  note field there; after success move focus to the new "Reviewed by …" line and announce it (live region).
* m2 Double click: Share and Mark reviewed are busy and disabled from the first click until the answer (the route is not idempotent:
  two copies, two audit lines). A test: two quick clicks → one share row.
* m3 A lost prospect gets ENGAGE_FIRST, but the line "Engage the lead to share an assessment" is wrong for it; `GET shares` returns a
  reason (`lead` | `lost`), the second reading "This prospect is lost: no client copy can be made."
* m4 Erased: say what the documents list does with copies of an erased run (the eraser keeps them, l.114-117): list them, labelled
  "Assessment erased; this copy is kept until copies can be cleared", or hide Open; one sentence, one test. An erased run: no button (drawn).
* m5 The neutral-lead bullet cites BR-S5 for "a reader without the key sees neither"; that is BR-S4.
* m6 Preview loading: a skeleton with `aria-busy` (BIC-18), not an empty frame; error "The preview could not be made. Try again."
  with the server's words; a refusal (409) replaces the preview, not a toast.
* m7 Setting off, not reviewed: offer Mark reviewed to a `:review` reader there too (secondary), so review stays one click away.
* m8 One primary per panel (BIC-11): Share is the only filled button; Mark reviewed inside the dialog is outline.

## What is sound
The server decides `can_share` and the setting; the screen invents neither. Nothing is sent from the dialog, and the toast says so.
Erased runs and a role without the key get no button and no preview request (BR-S4). Refusals in the server's own words. Focus returns
to the card's button. No new library. "Send by email" not drawn until PF-19s (the row's waits-on).

## Lead response

## Agreement
