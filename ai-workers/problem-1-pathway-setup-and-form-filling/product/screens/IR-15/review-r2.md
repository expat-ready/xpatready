# IR-15 review, round 2 (diff only): commit 222d0405e834fbe47dea832920fa5ad00c565032

**0 Important, 1 Nit, 0 Pre-existing**

* **What this is:** row IR-15 (second track, screens lane), "the app's own confirm dialog in place of the browser's confirms", PR #5775, branch `claude/stoic-ritchie-pk3fcv`.
* **How it was reviewed (P-277, round 2 is diff only):** I read only `git diff 8283799ca2..222d0405e8` (8 files, 5 commits: a13f33c034, 4bf4d305c6, 4f28c5935a, 23340fab7c, 222d0405e8). Nothing outside that diff is raised.
* **Runs:** an isolated copy `rev_ir15` on :4783 (`AI_LIVE=off`, `PLATFORM_IDENTITY=local`; live AI off, US$0), never :4400, stopped afterwards (database and files removed).
  * `tests/check_ir15_confirm_dialog_browser.ts`: **15/15, exit 0**.
  * `tests/check_pf5s2_billing_browser.ts` (the reverted billing check, run because the revert puts a synchronous `window.confirm` back under the changed `Panel`): **55/55, exit 0**. Both R2-m2 steps (No keeps, Yes closes) pass.
* **Journey score:** unchanged from round 1, 9.5 / 10 (`screens/IR-15/journey-test-reviewer-2026-12-07.md`). The diff changes no screen the journey walked.

**Verdict:** **Approve.** No open Important finding.

## Round-1 findings
* **I1 (touch-list breach, billing and Stripe files): fixed (root cause).**
  * `web/src/modules/platform/saas/address-panel.tsx` and `tests/check_pf5s2_billing_browser.ts` are back to main byte for byte: `git diff $(git merge-base origin/main HEAD) HEAD` on both is empty.
  * They are listed under "Skipped, for a follow-up" in the PR body (`qa/reviews/claude-stoic-ritchie-pk3fcv.pr-body.md:29`), in `SKIPPED` (`tests/check_ir15_confirm_dialog_browser.ts:56`) and in the card fragment (`web/src/components/MODULE.rows/IR-15.md:1`).
  * The reverted panel still works under the new `Panel` (`askedClose` takes a plain `true`/`false`): pf5s2 55/55 above.
  * The round-1 question on the client-money panels is answered by the tech lead (Lead 53 on #5775, PR body `:56-57`): keep them, one test per panel.
* **I2 (stray scratch file): fixed.** `tests/.tmp-ir15/walk.mts` is deleted (4bf4d305c6); the folder no longer exists at this head.
* **I3 (claim not proven): fixed.** "Done when" (PR body `:38-42`) now records the step list, 15/15, and three `Mutation:` lines (LR-138, the mutation-line rule): the `<ConfirmHost />` mount, `asking()`, and `onCloseAutoFocus`. "Checks" (`:46-51`) records graph, count-any, the suites by usage line and the journeys.
* **N1 (no mutation for `asking()`): answered.** PR body `:41`: `if (asking()) return;` removed -> the IR-15 check fails, 14/15, exit 1 ("Escape on the question is no (5 of 5)"). This matches the builder's run quoted in the brief. I did not re-run the mutation.

## The tech lead's ask on #5775 (one test per client-money panel; confirm goes ahead, cancel changes nothing)
* **M, Record payment** (already in round 1): Close asks, Keep editing keeps the amount, Discard records nothing.
* **C, Use a credit note** (`tests/check_ir15_confirm_dialog_browser.ts:173-183`):
  * Escape with 10.00 typed asks "Discard this credit note?".
  * Keep editing keeps the panel and the amount; `money_credit_note` count for the invoice stays 0.
  * Discard closes the panel; still 0 credit notes; the browser's confirm never called.
* **D, Record trust deposit** (`:185-196`):
  * The footer's Close with 25.00 and a run-unique reference asks "Discard this deposit?".
  * Keep editing keeps the amount; no TRUST payment with that reference.
  * Discard closes the panel; still none; no browser confirm.
* Each panel has a "cancel changes nothing" step (panel, value and database count) and a "confirm goes ahead" step (panel closes, nothing written). This answers the ask.
* **The three client-money source files change only the `window.confirm` swap.** They do not change in this round's diff. Against main, each has one import plus the confirm call:
  * `credit-note-panel.tsx`: `!dirty || window.confirm(...)` -> `sureOr(!dirty, ...)`.
  * `record-payment.tsx` and `record-deposit.tsx`: the same swap in `mayClose`, the footer Close through `onceSure`. The "may already be recorded" question is split into message and detail with "Close anyway" / "Stay".
  * `!busy &&` and every money path (send, keys, acks) are untouched.

## Findings
**N1 · Nit · bug class: test leaves shared state changed.** `tests/check_ir15_confirm_dialog_browser.ts:66` sets the Sample firm's `trust_answer = 'YES'` and `trust_details` with `session_replication_role = replica`, and never puts them back.
* `check_fo7s3a_p3` saves the old values (`:60`) and restores them (`:304`).
* On an isolated copy this does no harm. On a shared screens database it would leave the trust answer as Yes for later checks.
* Fix: save the four columns before line 66 and restore them in the `finally`, as p3 does. A follow-up is fine; it does not block.

## Could not check
* The three mutations; I took the builder's recorded results.
* The tech lead's comment itself (#5775, issuecomment-7482729146); I relied on the PR body's quote.
* The other suites the PR body lists, beyond IR-15 and pf5s2.

Reviewer: Approve 222d0405e834fbe47dea832920fa5ad00c565032
