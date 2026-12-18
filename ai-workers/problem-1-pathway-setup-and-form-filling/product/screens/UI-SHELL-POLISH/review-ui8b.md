# Review: UI-8b, the dialog pattern on four right panels (fresh reviewer, round 1)

Commit 86a262c9bf4f5926af835c0186671b80b023c891 against origin/main 62d5e9288f. Concept §11.1 "Dialog pattern", gap G21, BIC-13 (errors on the field and in the summary in the same words).
Run on an isolated copy at :4461 (`rev_ui8b`, PLATFORM_IDENTITY=local, AI_LIVE=off). `check_ui8b_panels_browser.ts` passed **67/67**. My own walk is in `journey-test-reviewer-2026-12-18-ui8b.md`. Journey score: **7/10**.

**2 Important, 1 Nit, 1 Pre-existing**

**Verdict: Ship after fixes**

## Findings
1. **Important: the summary has three identical "This is required." links (BIC-13, WCAG 2.4.4). Bug class: summary lines do not name their field.** `web/src/modules/platform/saas/address-panel.tsx:44`
   * Each summary line is the server's bare word for its field (`x.field(k) ?? LABEL[k]`).
   * Walk J3: Street number, Street name and City blank, postal code "12345". The summary reads "This is required." three times, then "This is not in the expected format.", and none of the lines says which field it is about.
   * On main this line was "Check these: Street number, Street name, City." The PR drops the field names.
   * BIC-13 says "no 'invalid' or 'required' alone". Three links with the same text and different targets also fail link purpose.
   * Fix: give each field its own words, used both on the field and in the summary, as Add a lead's `SAID` map does ("Enter the street number.", "Enter a postal code like A1A 1A1."). Add a Q5 case to `check_ui8b_panels_browser.ts` with two blank fields that asserts no two summary lines are the same.
2. **Important: on the invite duplicate row, the summary and the field say different things (BIC-13; the PR's own claim). Bug class: words from two sources.** `web/src/modules/platform/staff/invite-panel.tsx:83-84` against `:89`
   * The field shows `dup ? "This email is already on another row." : r.error`. The summary uses `r.error` only.
   * Walk J4: row 1 is already on the staff and row 2 has the same email. The summary says "Person 2: This email is also on an earlier row of this form, which counts for this person, so this row was not sent." The field says "This email is already on another row."
   * The test (Q5) covers only one flagged row, so it does not catch this.
   * Fix: build the summary line from the same expression the field uses (one helper for both), and add the two-same-email case to Q5.
3. **Nit: a wait now proves the summary, not the field. Bug class: test proves less.** `tests/journeys/j_27.ts:103`
   * `.first()` now matches the summary's line, which comes first in the page, so W3 "says 'Pick a source.' at the field" is no longer checked at the field.
   * Fix: wait on `#add-lead-source-note`, or use `.last()`. FO-4al AL2 still proves the field through `aria-invalid`, so this is the only weakened check.
4. **Pre-existing: Business address asks with the browser's own confirm.** `address-panel.tsx:52` uses `window.confirm`, not the app's own confirm dialog (IR-15). The PR names this as left out. Log it for a later row.

## What held (checked, no finding)
* **Add a lead**
  * The 409 "may already be on file" box still replaces the form, with no summary, and focus lands on the box (J2).
  * The 404 path ("can no longer be opened", break F3) now goes to the summary.
  * Server field refusals reach the summary through `fieldWords`, in the panel's words.
  * Typing in a field removes that field's line. A second refusal moves focus again (J1).
* **Invite**
  * The flagged-row mapping (`form[f.row-1]`) is unchanged.
  * Name flags link to `invite-name-n`; other flags link to `invite-email-n`.
  * Row numbers in the summary match the legends after sent rows are removed.
* **Address 422**: the summary lists refused fields in form order, and each link focuses its field. `idOf` is correct for every key in `ORDER`. A non-field refusal shows as plain text.
* **Change plan**: the stale-preview path is unchanged (no summary, the preview is fetched again). A declined card shows the summary with "Update card or pay". The summary unmounts on the next confirm and remounts with focus.
* **`ErrorSummary`**
  * It has role=alert, is named by its h3, and has `tabIndex=-1`.
  * Focus moves to it once per refusal (`shown` changes).
  * Its links use `preventDefault`, then focus and scroll the field.
  * This matches the UI-8 reference in `runtime/cases.tsx:343-380`.
* **Fieldsets**: groups nested inside a fieldset with no legend (`disabled` lock), and RolePicker's "Roles" fieldset inside "Person N", are valid. axe found no serious or critical issue at 1440 or 390 px.
* **Test edits**: FO-4al AL2, PF-5s2 DW3 and DW5, C-2 rows 56 and 57, and J-20 W1 keep their intent. DW3 now also proves the summary line equals the field's note.
* **Copy (AGENTS rule 4)**: the purpose lines and the "Kept on the lead as its first note." hint describe behaviour that exists ("Current" mark, the note field). No immigration value or rule is invented.
* **Scope**: `frame.tsx`, `runtime/cases.tsx` and `App.tsx` are untouched. `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0.

## Dimensions (short; the case-side BIC scorecard is N/A for these settings and sales panels except BIC-13)
D1 concept fit: Partly (the 2 BIC-13 gaps). D2 standards: Met except BIC-13. D3 words: Partly (finding 1). D4 accessibility: Met except link purpose (finding 1). D5 code: sound, one source of words missing (finding 2). D17 and D20: simulated only.
| BIC | Result | Evidence |
|---|---|---|
| BIC-13 | Partly | Add a lead and Change plan are met. Address fails (finding 1), Invite fails (finding 2). |

## Could not check
* A real screen reader: the role=alert summary and the field's role=alert note are both announced. That is the same as the UI-8 reference.
* A real Stripe decline: it was stubbed in the check.
* The rest of the browser suites the PR lists: I relied on the PR's own runs.
* D17 and D20: these stay with the founder.

## Questions (left-out work, P-582)
* The PR leaves out Upload template, PANEL-CANCEL-DIRTY (Cancel after typing does not ask), the address `window.confirm`, and moving Open a case onto `form-panel.tsx`. Each needs its X-row.

Reviewer: Changes 86a262c9bf4f5926af835c0186671b80b023c891

## Round 2 (diff only, P-277)

Commit 6627a28c111e6be7e391d17628f29ddfeed8ac20; I read only `git diff 86a262c9bf..6627a28c11`.
Run on an isolated copy at :4462 (`rev2_ui8b`, PLATFORM_IDENTITY=local, AI_LIVE=off). `check_ui8b_panels_browser.ts` passed **73/73, exit 0**. Journey score: **9.5/10** (round 2 section of `journey-test-reviewer-2026-12-18-ui8b.md`).

**0 Important, 1 Nit, 0 Pre-existing**

### Round 1 findings
* **Finding 1 (Important, address summary did not name its fields): fixed.** `address-panel.tsx:15-16` adds `ENTER` and `named()`. `named()` is used both for the summary line (`:49`) and for the field (`:57`), so the words come from one source. On the copy, with street number and city blank and postal code "12345", the summary reads "Enter the street number." / "Enter the city." / "Postal code is not in the expected format.", and each line matches its field's note. Q5 now asserts that every line equals its field's note and that no two lines are the same, at both widths. The builder's run against round-1 code went red (69/73), so the test catches the bug. C-2 row 57 follows the new code shape.
* **Finding 2 (Important, invite duplicate row used two sources of words): fixed.** `invite-panel.tsx:52` `emailError(r)` is now used by both the summary line (`:85`) and the field (`:94`). On the copy, row 2's summary line is "Person 2: This email is also on an earlier row of this form, …" and its field note says the same. Q5 now sends two rows with the same email.
  * The diff also changes which words win: the server's flag now comes before the form's own "already on another row". I checked this against `j_20.ts:189,203` and `check_pf6_staff_browser.ts:185,191`. Before Send, a duplicate has no server flag, so the form's words still show. After Send, the server's words show, which is what those tests expect. The builder reports both passing (j_20 66 passed, pf6 93/93). This is not a regression.
* **Finding 3 (Nit, the j_27 wait checked the summary instead of the field): fixed.** `j_27.ts:103` and `check_fo4al_add_lead_browser.ts:193` now wait on `#add-lead-source-note`. That id is the field's own note, and Q5 depends on the same `${id}-note` id.

### New in this diff
5. **Nit: the postal code line says the value is wrong but not what is expected. Bug class: unclear words.** `address-panel.tsx:16` turns the server's words into "Postal code is not in the expected format.", and the error replaces the field's hint "Like A1A 1A1", so the expected format is shown nowhere. The field is named, so BIC-13 (the same words on the field and in the summary) is met; this only sharpens the wording. Fix: add `postal_code` to the words map for this case, e.g. "Enter a postal code like A1A 1A1." Optional.

Nothing else in the diff breaks anything. `named()` only rewrites a leading "This", so server words that do not start with "This" pass through unchanged. `unit` cannot be blank-required, so its `ENTER` entry is unused but harmless.

Fresh-reviewer note: finding 4 (Pre-existing, `window.confirm`) and the left-out rows from round 1 are unchanged and are not reopened here.

Reviewer: Approve 6627a28c111e6be7e391d17628f29ddfeed8ac20
