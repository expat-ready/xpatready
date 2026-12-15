# MINOR-BATCH-F3: journey test (reviewer role, 13 Dec 2026)

Head: 8f184e641bd338d45556fbbef8c099eaccec3748. Copy: isolated `rvf3` on :4455 (never :4400), stopped after the run.
How it ran: headless Chrome through scripts, not a person's unaided walk. D17 and D20 stay with the founder.

## Journeys
1. **Case officer, IMM 5257 on Paper.**
   * Steps: generate a copy, then "Read back the validated copy" with the copy unchanged.
   * Expected: the refusal is said on the line, it outlasts the toast, and nothing is recorded.
   * Result: held. After 9 s the line reads "Not recorded: This is the copy … unchanged …" and "Read back the validated copy" is still offered (builder's check, re-run on :4455).
2. **Case officer, the same line.**
   * Steps: upload the file as Adobe's Validate leaves it.
   * Expected: the line says "Barcodes 5 of 5 read", and the refusal is gone.
   * Result: held. No sideways scroll at 1440 px, no page error.
3. **Configuration author, Visitor visa.**
   * Steps: Draft questions and documents › Saved, where the library already holds some of the conditions.
   * Expected: those conditions are listed as in force, not proposed, so no Accept answers 409.
   * Result: held, at engine level on the copy's draft snapshot (4 of 4).
4. **Configuration author, Library › Fields › a field marked Household (Start date), at 1024 px.**
   * Expected: Repeats does not say "for each person".
   * Result: held. The choices read "Once per case", "Once for the household (set by Asked about)" and "For each row". No sideways scroll and no page error, but two "once" choices sit side by side (Nit 3 in the review).
5. **Client, a choice list from IMM 5476 (Use of a representative).**
   * Expected: every choice in words.
   * Result: not held, engine level (review I2). The list reads `1`, "update contact information", `3`, "cancel and appoint new", "withdraw role".
6. **Case officer, answer sheet.**
   * Steps: a client's answer the officer checked against a document.
   * Expected: Source says Client.
   * Result: not held, engine level (review I1). It says Document.

## Data underneath
* Journey 1: nothing was recorded (`data-validated='none'`).
* Journey 2: the copy is current.
* Journey 3: the item counts are as before, minus the in-force conditions.
* No audit or role paths changed in this PR.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–4 complete |
| Next step obvious | 1 | The refusal says what to do (press Validate, send the saved file) |
| Plain words | ½ | Mixed digits and lowercase choices (I2); "Not recorded … Nothing was recorded" (Nit 2) |
| Feedback and state | 1 | The refusal stays on the line; barcodes are said in words |
| Correct data | ½ | Source column mislabels answers checked against a document (I1) |
| Error recovery | 1 | The refusal clears on the next upload; a good file is accepted |
| Accessibility and screen sizes | ½ | No sideways scroll at 1024 and 1440; the refusal has `role="status"`; no axe run, no 400 px |
| Speed | ½ | Not measured against the STANDARDS §9 time budgets |
| Visual quality | 1 | Field page at 1024 px is clean |
| Trust and sources | ½ | Same cause as I1: the source shown is not the one that gave the value |

**7.5 / 10, no 0: below the pass line of 8.** Fixes that would raise the score, most valuable first:
1. Fix I1: test the channel `document_read` exactly.
2. Fix I2: words for code-first single-word labels, and one casing.
3. Nit 2.

## Not tested
* A real screen reader and axe.
* Widths of 400 px.
* An intended user's unaided walk.
* Journeys 5 and 6 in a browser: the demo data for IMM 5476 choices and for a checked-against-document answer were not set up on the copy. Both were proven at engine level with the code's own inputs.

## Round 2 re-score (c9811ed, diff only)
Only the rows that I1, I2 and Nit 2 held down are re-scored. Both fixes are proven at engine level by new check lines that fail first (`check_forms_minor_batch_f3.ts`, 19/19). Journeys 5 and 6 are still not walked in a browser, for the same reason as above.
* **Plain words:** ½ → 1. Code-first choices now read in the form's words with one casing, and the refusal is said once.
* **Correct data:** ½ → 1. Only a value read from a document names Document.
* **Trust and sources:** ½ → 1. Same cause as Correct data.

**9 / 10, no 0: passes (8+).** Still open, none of them in this diff: an axe run, 400 px width, and timings against STANDARDS §9.

## Fresh reviewer (§6) on f89f623e4eccbaf03ac2957df6830bb4e9fed598
A new reviewer context, whole head. Copy: isolated `rvf3b` on :4456 (never :4400), started and stopped in one command. Headless Chrome through scripts, not a person's unaided walk; D17 and D20 stay with the founder.

**Journeys**
1. Case officer, IMM 5257 on Paper, unchanged copy sent back: refusal stays on the line after the toast; nothing recorded. **Held** (builder's check, 9/9).
2. Same line, Adobe-validated file: "Barcodes 5 of 5 read", refusal gone. **Held**.
3. Configuration author, Visitor visa › Saved conditions with some already in the library: those listed as in force, the rest proposed. **Held** (engine level, on the copy's draft snapshot).
4. Case officer, after a refusal, clicks "Generate a new copy" (the step across to the next copy). Expected: the new copy's line is clean. **Not held**: the old refusal stays (review F1).
5. Case officer, refusal on the line at 400, 1024 and 1440 px: no sideways scroll; axe WCAG 2.2 A/AA 0 violations. **Held**.
6. Client choices (IMM 5476, residence status): words, not codes, keys unchanged. **Held** at engine level over 16 snapshots.
7. Paper IMM 5257 "Before filing" phone steps on the real inventory: three distinct, true steps. **Held** at engine level.

**Data underneath:** journey 1 `data-validated='none'`; journey 2 copy current; journey 4 the API lists two copies, the new one never uploaded; no stored choice key changed.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–3, 5–7 complete |
| Next step obvious | 1 | The refusal says what to do |
| Plain words | 1 | Choices in the form's words; true phone steps |
| Feedback and state | ½ | Journey 4: a refusal shown for a copy never sent (F1) |
| Correct data | 1 | Keys unchanged; Source column right for read vs checked |
| Error recovery | 1 | Refusal clears on the next upload; a good file is accepted |
| Accessibility and screen sizes | 1 | axe 0 violations; 400/1024/1440 px no sideways scroll; `role="status"` on the refusal |
| Speed | ½ | Not measured against STANDARDS §9 budgets |
| Visual quality | 1 | Refusal wraps cleanly at 400 px (scratchpad screenshot) |
| Trust and sources | ½ | Same cause as F1: the line says something about this copy that did not happen |

**8.5 / 10, no 0: passes the score line, but F1 is an open Important**, so the review verdict is Changes. Fix F1 first (most valuable); then measure timings.
Not tested: a real screen reader; an intended user's unaided walk; keyboard-only walk of the upload (unchanged in this PR apart from the new text spans).
