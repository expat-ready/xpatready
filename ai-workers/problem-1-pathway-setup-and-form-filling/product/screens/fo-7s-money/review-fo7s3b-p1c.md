# Review round 1: FO-7s3b part 1c, "Refund to client…" on a client's Money page (R1.58, trust money in the ledger and To move)

Reviewer: Opus 5.5. I did not build this screen. 3 Dec 2026. Head `45be997a1953502446906944cf7b005ae027eeb0`. **Scope:** part 1c's own diff only (`git diff origin/claude/laughing-fermat-hydim0 HEAD`): `refund-to-client.tsx` (new), the mount in `party.tsx`, `MODULE.rows/FO-7s3b-1c.md`, `check_fo7s3c_refund_browser.ts`. The qa record files in that diff come from merges of main and are not this PR's. **Risky PR:** it moves money, so REVIEW.md §5 (LR-133) applies. Concept: `concept-trust.md` (e) and the Actions line (AG-6-23 trust refund, AG-6-60 r1-r4, P-603 two ways out of trust).

**Summary: 1 Important, 3 Nit, 1 Pre-existing.** **Verdict: Ship after fixes (Changes).**

**Journey score (reviewer role, the one score for this check): 8.5 / 10, no 0, pass.** It is in `journey-test-reviewer-fo7s3b-p1c-2026-12-03.md`; error recovery and accessibility are ½ because of I1.

## What I ran (isolated copy `rv7s3c` on :4766, `AI_LIVE=off PLATFORM_IDENTITY=local`, never :4400)
* `check_fo7s3c_refund_browser.ts 4766 xr_studio_rv7s3c`: **31/31, exit 0, in four separate runs** (four fresh copies). No flaky lines.
* A scratch Playwright probe (in my scratchpad, not committed). It recorded the request bodies, sent set 500 and 403 answers through `page.route`, set trust to No, and did a keyboard-only refund at 1024 px, plus 200 % zoom of 1024 and 1440. Results are under each finding and in the journey report `journey-test-reviewer-fo7s3b-p1c-2026-12-03.md`.

## What held (checked in code, the suite and the probe)
* **What is sent** (`:72-74`): the client (`personId` or `companyId`); `caseId` only for a case; the typed fields, trimmed; `payee {name, reason}` only for "Someone else"; and each answer given. The probe recorded three POSTs: plain; then `duplicateOf`; then `duplicateOf` plus `unclearedAcknowledged`. The server's two questions in a row (same reference, then the uncleared cheque) both get asked, the panel keeps both answers, and the refund is written once (`2 3000`).
* **Each server refusal:**
  * DUPLICATE_REFERENCE and UNCLEARED become a question with focus on it (R5, R6, probe C).
  * NOT_AVAILABLE gives the server's words, and its limit applies only to that place (R4, R12).
  * A 422 marks the fields (`:88`).
  * A 403 or 404 gives "Not refunded" with the server's words (probe B: "You do not have permission to record refunds (agent/refund:create).").
  * A 500 or no answer gives "No answer yet … could not confirm", never "not refunded" (R9, probe B).
* **Place and limit after the breaker's fixes:**
  * M1: a place the person chose stays chosen when someone else empties it. It shows "no longer holds money" and "up to CAD 0.00" (R11).
  * m1: the server's limit is kept by place key (R12).
  * Changing any field drops the answers already given (R6, and the mutation line).
* **"Someone else":** needs a name and a reason, and the client's own name is refused in any letter case or spacing (R7, R13).
* **Permission gate:** `party.tsx:132` checks the `agent/refund:create` key from `/platform/me`, and the server answers 403 to anyone without it (R1).
* **Trust answered No with money held:** the money page shows Send statement…, Move to a case and Refund to client…, and the deposit buttons are gone, as concept (e) says. The refund is recorded (probe D).
* **Accessibility:**
  * every field has a `Field` label, and "Refund to" is a fieldset with a legend;
  * focus goes inside the panel when it opens, onto a question when one is asked, and onto the problem box after a refusal;
  * "Change the refund" puts focus back in the amount box, and Escape returns focus to the button;
  * axe-core finds 0 serious issues;
  * no sideways scroll at 375, 1024 and 1440 px, or at 200 % zoom of 1024 and 1440.
* **P-603:** no third way out (R10). **Copy** matches concept (e), including "Refunding to someone other than the payer", "Never Card" and "Unconfirmed: no counsel".

## Findings
**I1. Important: a refusal on the panel leaves focus on "Refund from trust", so the person is not taken to what to fix (BIC-13, BIC-20; bug class: focus not managed).**
* **Where:** `refund-to-client.tsx:68`. When the panel's own check fails, it sets the errors and returns, and focus stays on the footer button.
* **Probe A:** after an empty submit, `document.activeElement` is `BUTTON[data-refund-save]`, with 4 `role=alert` lines announced at once.
* **At 200 % zoom of 1024 px:** with "Someone else" chosen, the "Paid to" and "Why someone else" errors are below the visible part of the panel. A press on the fixed footer button then seems to do nothing. The same happens for an amount over the limit, or a date in the future, while the person is lower in the form.
* **The other panels in this module do this right** (house pattern):
  * `pay-from-trust.tsx:60-61`, the twin, focuses the amount box;
  * `requests/new-request.tsx:31` and `requests/record-deposit.tsx:30` focus the first `[aria-invalid="true"]` field.
* **Fix:** after `setErrors(next)`, focus the first invalid field in the next frame: `requestAnimationFrame(() => document.querySelector<HTMLElement>(`#${id} [aria-invalid="true"]`)?.focus())`. Do the same for a 422 that marks a field.
* **Fail test to add first:** in R3, after `save(pb)` on the empty panel, wait up to 2 s for `document.activeElement` to match `[data-refund-amount]`. In R7, with only the payee left out, expect `[data-refund-payee-name]`. Both lines are red on this head.
* **Mutation line:** "the focus call removed → R3 red".

**N1. Nit: focus falls to `<body>` after a refund of everything held (bug class: focus not managed).**
* **What happens:** the refund empties the place, then the page reloads its figures, so `party.tsx:132` unmounts "Refund to client…" and its button. `returnFocus` (`refund-to-client.tsx:101`) then points at nothing. Probe D: `activeElement` is `BODY`.
* **Why only a Nit:** the toast is `aria-live="polite"`, so the outcome is still announced.
* **Fix:** return focus to the currency's ledger heading when the opener is gone.

**N2. Nit: the PR body's counts and comments are out of date (bug class: stale record).**
* **The mutation count:** the body says "Each of the eight above … All eight exit 1", but it lists eleven mutation lines. The three added after the break (m2's `same()`, the "no `unclearedAcknowledged`" line, and m1) are backed only by the "20/22 as at bac534a8d" run, or by nothing.
* **I checked the two unbacked lines by reading the test:** each would go red. R13 would fail on the refund count, and R6 would time out waiting for the toast. So these lines are honest, but the record should say which runs back which line.
* **The test header:** `check_fo7s3c_refund_browser.ts:10-11` still says the race is "CAD 1,000.00 from CAD 1,130.00", but the test and the Done-when line use CAD 400.00 from CAD 500.00.

**N3. Nit: two concept rules this screen relies on have no line in the suite (bug class: untested branch).**
* **Trust answered No with money held:** concept (e) says "these three … stay".
* **The two server questions in a row:** the same reference, then the uncleared cheque. The panel says it keeps every answer (`:10-11`).
* Both work: probes D and C above. Add a line for each: an `R14` with the trust answer No (the button is there and the refund is recorded), and the chain in R5, with a cheque deposit.

**P1. Pre-existing: `product/tools/graph.mjs:60` matches only `api(` calls (bug class: tool blind spot).**
* It never sees `staffApi(`, so the graph says G3 "POST /front-office/money/trust/refunds … no page uses it either", even though this panel calls it. The same is true of every `staffApi` caller.
* It is logged for the qa lane, not this PR.

## Questions (left-out work to name, REVIEW.md §1)
* **The server does not compare names.** Breaker m2 (the client's own name entered under "Someone else") is refused on the panel only. `service.ts:333-338` still compares ids, so a direct POST records it as another payee. The PR body leaves it to FO-7t: does the Lead have the row?
* **Parts 1d, 2 and 3 and FO-7m** are named in the PR body as still to do for R1.58.

## D1–D20 (short; D17 and D20 simulated only)
Met: D1 concept fit (every element of (e)), D2 words, D3 states (empty place, question, problem, unsure, success), D5 keyboard, D7 layout (375, 1024, 1440 px and 200 %), D8 data (database read in R2, R4-R8, R11-R13), D9 concurrency (R4, R11), D10 authorisation (R1), D12 visual, D13 trust words, D19 scope (P-26). Partly: D4 errors (I1), D6 accessibility (I1, N1), D11 tests prove claims (N2, N3). N/A: D14-D16 (no AI, files or migration). Not measured: D18 speed (no `JOURNEY_STRICT` run). Simulated only: D17, D20 (the founder's walk).

## BIC scorecard (EXPERIENCE.md §6; case side, money panel)
* **Met:**
  * BIC-01-03, 05: the task, the place, the amount and the next step are clear.
  * BIC-04: the facts line shows what is held.
  * BIC-06-12: n/a or Met; one primary action, Close, no dead end.
  * BIC-14: a hint on Amount and on Reference.
  * BIC-15-19: Met or N/A.
* **Partly:**
  * **BIC-13:** the words are right, but focus is not on the error (I1).
  * **BIC-20:** I1 and N1.
* **Evidence:** suite K; the probe at 512, 720 and 1024 px; the screenshot `zoom-512.png` in my scratchpad.

## Could not check
A real screen reader. A narrow-scope role holding `agent/refund:create` (no Sample role has one). LCP and CLS under `JOURNEY_STRICT=1`.

## Verdict
Fix I1 with a test that fails first (money PR, LR-133). The Nits are optional.

Reviewer: Changes 45be997a1953502446906944cf7b005ae027eeb0

## Round 2 (on 1500057eb…)

Reviewer: Opus 5.5, the same context as round 1. 3 Dec 2026. Head `1500057ebeb6deb2178fa3278013006e40763686`. **Scope (REVIEW.md §6, diff only):** `git diff 45be997a1 1500057eb`. Code changed: `refund-to-client.tsx` (+3 lines, ~1), `check_fo7s3c_refund_browser.ts` (R3 and R7 focus checks, header). Records changed: the PR body, the round-1 review and the journey report. Risky PR (money, LR-133): the one round-1 Important must be fixed before Approve.

**Summary: 0 Important, 0 Nit, 0 Pre-existing (new in this diff).** **Verdict: Approve.**

**Journey score (reviewer role, the one score for this check): 9 / 10, no 0, pass.** Error recovery goes from ½ to 1 (I1 fixed). Accessibility stays at ½ because of N1, which was left as it is. Speed stays at ½ (no `JOURNEY_STRICT` run). The re-score is added to `journey-test-reviewer-fo7s3b-p1c-2026-12-03.md`.

### What I ran (isolated copy `rv7s3c` on :4766, `AI_LIVE=off PLATFORM_IDENTITY=local`, never :4400; built from 1500057eb)
* `check_fo7s3c_refund_browser.ts 4766 xr_studio_rv7s3c`: **31/31, exit 0.** R3 reports `focus3: true` and R7 reports `focus7: true`.
* **A scratch Playwright probe** (`probe-r2.ts`, in my scratchpad, not committed). It ran on the same copy against Client M after the suite, with CAD 200.00 deposited again on the case so that two places were offered. Server answers were set with `page.route`, so no refund was written (the database still holds the suite's one refund for Client M). Results:
  * **"Where" first in error** (two places, none chosen; empty submit): focus is on `SELECT[data-refund-where]`.
  * **A second identical refusal refocuses:** I moved focus to the amount box and submitted the same empty panel again. Focus went back to `SELECT[data-refund-where]`, because the counter changes on every refusal.
  * **Date first in error** (place, amount and method filled; a date after today; no reference or reason): focus is on `INPUT[data-refund-on]`.
  * **No focus stolen while typing:** after that refusal I clicked Reference and typed "RVP-typing" key by key. Focus stayed there and the value is whole. The effect depends only on `[invalid, currency]`, and only a refusal changes `invalid`.
  * **Enter inside a field** submits. The refusal moves focus to the date again.
  * **A server 403** puts focus on the "Not refunded" box, as before.
  * **A server 422** with `fields.reference` puts focus on the "Not refunded" box, as before, and Reference gets `aria-invalid="true"`.
  * **A server 409 DUPLICATE_REFERENCE** puts focus on the question (`data-refund-ask`). "Change the refund" then puts it back in the amount box, as before.
  * **A 500** puts focus on the "No answer yet" box, as before.
  * **Escape** returns focus to "Refund to client…". Reopening clears the errors (`start()`), and the effect does not run again (its inputs are unchanged), so no stale counter moves focus.

### Round-1 findings
* **I1: fixed at its root.**
  * **The change:** `refund-to-client.tsx:71`. Every refusal by the panel's own check calls `setInvalid((n) => n + 1)` alongside `setErrors(next)`.
  * **Every path that reaches this return marks a field:**
    * a bad amount sets `next.amount`;
    * no place chosen sets `next.where`;
    * every other case is a non-null entry of `next`.
  * **So focus always has a target.** `:55` is an effect that runs after the same commit that sets `aria-invalid` (through `Field`, `controls.tsx:60`), so the field is already marked when focus moves. It looks only inside `#refund-<currency>`, so a second currency's panel on the page is never touched.
  * **The ask fields:** when a refusal follows a question, `setAsk(null)` in the same batch enables the fields again before the effect runs.
  * **House pattern:** this is the same as `record-payment.tsx:63` and `record-deposit.tsx:30`.
  * **The server paths are left as they were:**
    * the `problem` and `unsure` effect (`:57`) and the `ask` effect (`:56`) are unchanged;
    * the server branch never calls `setInvalid`, so the two effects never compete for focus.
  * **The 422 part of round 1's suggested fix:** round 1 also asked for the first marked field to be focused after a 422. The builder kept focus on the "Not refunded" box, which says the server's words, and the field stays marked. I accept that: it is the panel's own pattern for every server refusal, and the field is one Tab away. It is not a finding.
  * **Tests:** R3 (`[data-refund-amount]`) and R7 (`[data-refund-payee-name]`) now wait up to 2 s for focus. Without the `setInvalid` call focus stays on the footer button, so both lines go red, as the PR body's mutation line says. The probe above covers the date and "where" cases that the suite does not.
* **N1: left as it is, with a reason** (the toast is announced). That is fine for a Nit; it is still the reason accessibility scores ½.
* **N2: fixed.**
  * **The mutation count:** the PR body now counts twelve mutation lines, including the new focus line, and says which red runs back the three breaker lines and the focus line.
  * **The test header:** `check_fo7s3c_refund_browser.ts:10-11` now says CAD 400.00 from CAD 500.00, matching the test and the Done-when line.
* **N3: left as it is, with a reason** (round 1's probe showed both work). That is fine for a Nit.
* **P1: pre-existing, for the tech lead.** It is unchanged and not this PR's.

### Questions from round 1
Still open for the tech lead, and not blocking: who owns the server-side name check (FO-7t), and parts 1d, 2 and 3 and FO-7m.

### Verdict
The one Important (I1) is fixed, with tests that fail first, and it was checked on my own copy. No new finding in the diff. Approve.

Reviewer: Approve 1500057ebeb6deb2178fa3278013006e40763686
