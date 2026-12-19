# INVOICE-BUILDER review: round 1, fresh reviewer, head 7ee662e6ef8fa5a3754c2d9ebed2ede373af55c4

PR #7886, row R1.56 (client invoices) / FO-7s1 part 2, QA-1549. Concept: `screens/fo-7s-money/concept-invoices.md` (b) steps 1-3; brief `night/briefs/2026-12-19-20.md`.
Risky PR (money): each Important must be fixed, or resolved with a one-line reason, before Approve (REVIEW.md §5).

**2 Important, 3 Nit, 3 Pre-existing**

**Verdict: Ship after fixes (Changes).** The builder works. On the isolated copy :4771 I made a typed draft and a retainer draft, added lines, issued, paid and saw Paid, all by clicks. The server makes every figure, the key gating matches the server, and a double click makes one draft. Two things need fixing first: the deposit row's words, and a tax test that proves nothing.

## Evidence
* Row check `check_invoice_builder_browser.ts 4771 xr_studio_invbuild`: 19/19 twice (once with JOURNEY_STRICT=1). One run of three stopped at B5: it waited 60 s for the retainer page (`check:185`), most likely the route's cold first load. Flaky once; not counted as a finding.
* My own walk (scratch Playwright with my own fixtures; database read after each step):
  * Keyboard only: Enter on New invoice puts focus in the search box, Tab moves to a match, Enter picks it.
  * A dirty panel closed with Escape asks "Discard this new invoice?".
  * An unsigned retainer opened by URL gets the server's 409 in its words. A second draft from the same retainer gets "Nothing to bill…".
  * A retainer with a deposit row, a row with no amount and a fee row copies only the fee row.
  * With tax registration on: a taxable Fee of 2 × 100.00 has tax 26.00 (13 %); an unticked Fee has 0; a Government fee has 0 and no control. Subtotal 1,810.00, tax 52.00, total 1,862.00, the same figures as the database.
  * Bad quantity and bad amount show words at each field, with focus on the first one.
  * Non-English description saved exactly.
  * axe: 0 serious on the panel and the draft once settled (one contrast hit while the button was still animating; it is gone 2 s later).
  * No sideways scroll at 390, 1024 and 1024 at 200 % (512 CSS px).
* Money rules:
  * The page adds up no figure (only `money()` of server values).
  * One currency per invoice (the panel's currency, or CAD from a retainer; the server refuses a line in another currency).
  * A government fee is never taxed (no control, and no rate sent: `contract.ts` lineBody).
  * A double click makes one draft (a ref guard plus the busy button). The server has no key for this: P3.
  * A prospect is never billed (FO-7q's won-party search).
  * Key gating: New invoice and Make an invoice need `agent/invoice:create`. Add a line needs `allowedActions` EDIT, which is computed the same way as the server's 403 (`reads/actions.ts:28`).

## Deviation and questions
* **Start from retainer starts on the retainer page:** accepted for R1. `PartyHit` has no retainer and no read goes from a client to their retainers, so building it in the panel would mean inventing a server field. The retainer page already holds the id. **Q1:** recommend a later row for a read from a client to their signed retainers. Not a blocker.
* **Q2, the deposit row:** inventing ids would be wrong. The panel's words are still wrong, though (Important 1). Once those are fixed, the concept's rule holds for R1 without the ids: a deposit row is never a card-payable line. A firm with trust off types it as a line. Picking the deposit row needs ids in the retainer read: a front-office row for the Lead.
* **Left out, named for the Lead (P-582):** The concept's "unsigned retainer is a warning: Invoice anyway?" (AG-6-42) is refused by the server (`drafts.ts:296`, 409 RETAINER_NOT_SIGNED), so the screen cannot offer it. This is a concept-versus-server gap for the Lead. Also left out: the builder's live summary and Save/Delete draft, because the brief's right panel plus the draft page replaces `/money/invoices/new`.

## Findings
**Important 1: deposit row words do not follow concept (b) step 2.** Bug class: concept mismatch, dead-end instruction.
* Where: `web/src/modules/client-money/invoices/new-invoice.tsx:76`.
* What: one sentence, "A deposit ("On signing"): not added here. Request it as a deposit instead.", shown whatever the trust state, with no link.
* Concept, trust on: "This row is a deposit: request it from trust instead" with a link to New trust request.
* Concept, trust off: billed after the work like any row, with no deposit-request instruction. A firm with trust off has nowhere to "request it as a deposit".
* Fix (screen only): read the trust state that `trust/question` and `state.ts` already use. Trust on: the concept's words plus a link to the client's Money page, where New trust request lives. Trust off: "Not copied here: add it as a typed line when it is due". Then assert both wordings in the check.

**Important 2: the Taxable switch and "the server's tax" are not proven.** Bug class: test proves nothing.
* Where: `tests/check_invoice_builder_browser.ts:54` sets up a firm that is not registered for tax, so every rate is 0.
* B4 pass (`:147`) and B4 fail (`:157`, "tax unchanged after the gov line") pass with every tax at 0. They would still pass if Taxable were inverted, or if a government fee sent the default rate.
* The PR body's claim "on sends no rate…; off sends 0" has no test behind it. On a money PR that is Important. The code is right: I checked it by hand above.
* Fix: in setup, set `tax_number` and `tax_registered = true` (and restore them). Assert that a ticked Fee has tax > 0 at the default rate, an unticked Fee has 0, a Government fee has 0, and the `[data-totals]` figures equal the read's subtotal, tax and total.

**Nit 1:** `new-invoice.tsx:71` says "its fee rows become the first lines". Rows with no amount, rows already billed and the deposit are not copied. Say "the fee rows with an amount become the first lines". Bug class: misleading words.

**Nit 2:** `new-invoice.tsx:70-71`. On an unsigned retainer opened by URL, the notice says "can't start from it", yet the checkbox reads "Start from the signed retainer", it stays ticked, and Start draft stays enabled, which leads to a 409. Untick it and disable it while the retainer is unsigned. Bug class: contradictory state.

**Nit 3:** `new-invoice.tsx:100`. After a client is picked, the search box unmounts and focus falls to the dialog container. Move focus to "Change" or Currency (WCAG 2.4.3, focus order). Bug class: focus lost on unmount.

**Pre-existing 1:** `detail.tsx:78`. A draft shows "Balance due: CAD 0.00" next to Total CAD 1,862.00 (the server's `dueMinor` is 0 before issue). This confuses people now that drafts are made on screen. A later row: hide it or word it on a draft.

**Pre-existing 2:** `trust/state.ts:11`. `GET …/trust/shortfall` answers 404 on every Money page while trust is unanswered, giving console errors on each load.

**Pre-existing 3:** `api/src/client-money/invoices/drafts.ts:89`. A typed draft has no idempotency key, so two tabs or a network retry make two drafts. Only the page guards against a double click.

## D1-D20 (1-5)
| D | Score | Evidence |
|---|---|---|
| D1 Requirement fit | 4 | Brief steps 1-5 built. Deposit words are wrong (Important 1). |
| D2 Data integrity | 4 | One draft per double click. A retainer row is billed once. P3 is the server's. |
| D3 Reuse | 5 | Reuses the party search, `centsOf`, Panel and Field. |
| D4 Rule integrity | 4 | Server rules surface in their own words. Unsigned-retainer state contradicts itself (Nit 2). |
| D5 Stability and recovery | 4 | Refusals refresh the draft. One flaky cold load. |
| D6 Freshness | N/A | No content to keep fresh. |
| D7 AI trust | N/A | No AI. |
| D8 Orientation | 5 | Money › Invoices breadcrumb; the panel title names its task. |
| D9 Flow | 4 | List, panel, draft, issue, pay. The deposit instruction leads nowhere. |
| D10 Language | 3 | Mostly plain. Important 1, Nit 1. |
| D11 Feedback and state | 5 | Toasts, busy states, field errors, "Searching…". |
| D12 Visual quality | 5 | Team tokens; screenshots at 1440 and 390. |
| D13 Accessibility and responsive | 4 | axe 0 serious; widths 390 to 1440 at 200 %; Nit 3. |
| D14 Team look | 5 | Shared components only. |
| D15 Speed | 4 | Fast warm; one 60 s cold load. |
| D16 Testability | 3 | Important 2. |
| D17 First-use intuitiveness | simulated only | Not walked by an intended user. |
| D18 Provenance | 5 | "Worked out when the line is saved"; Sample labels. |
| D19 Capability closure | 5 | Ends at Paid, by clicks. |
| D20 Pain solved | simulated only | Not walked by an intended user. |

## BIC (EXPERIENCE §6; money screen, so case-only checks are N/A)
BIC-01 to 03: N/A. BIC-04 Met: field errors, and 0 allowed as an amount. BIC-05 to 10: N/A. BIC-11 Met: one primary in the panel (Start draft); Add line is secondary next to Issue invoice…. BIC-12: N/A (issue dialog unchanged). BIC-13 Met: errors at the field and the API's words in a Notice. BIC-14 Partly: the Taxable hint is inline, but the deposit hint is wrong (Important 1). BIC-15 to 17: N/A. BIC-18 Met: Searching…, No client matches, Reading the retainer…. BIC-19 Met at 1440 and 1024 (screenshots `draft-1024.png`, `panel-1024.png`). BIC-20 Partly: keyboard complete, but Nit 3.

## Could not check
* A real screen reader.
* An intended user's own walk (D17, D20).
* The Stripe live rail: the fake rail only, as briefed.
* `graph.mjs` ran but GRAPH.md names none of the new files, so there is no graph reading for this screen.
* The fails-on-main claim: I did not repeat it.

Journey test: `journey-test-reviewer-2026-12-19.md`, **8/10**, pass.

Reviewer: Changes 7ee662e6ef8fa5a3754c2d9ebed2ede373af55c4
