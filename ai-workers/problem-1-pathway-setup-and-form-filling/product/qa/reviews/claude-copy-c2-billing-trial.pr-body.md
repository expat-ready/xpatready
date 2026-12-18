Title: screens: UI-SHELL-POLISH copy batch C-2 — billing and trial messages, words only (Plan and billing, two billing refusals)

**What and why.**
Copy batch C-2 of `product/screens/UI-SHELL-POLISH/copy-audit.md` §5 (concept #7537, addenda #7559): the words on Plan and billing and in two billing refusals, made plain, true and with a next step. **Words only: no amount, no price, no status, no code path changed.** Billing is a money path, so this asks for the Lead's read (see Questions).

Rows built, each as the audit's "New" column says:
* 41 page lead line: "Your firm's plan, payment card and invoices. Prices are in Canadian dollars, plus tax."
* 44 plan read failure: "Plan not loaded" / "We could not load your plan. Reload the page in a minute."
* 45 invoices read failure: "Invoices not loaded" / "We could not load your invoices. Reload the page in a minute."
* 47 screen-reader text of View: "…invoice N" (no "(stand-in)").
* 48 "Edit" → "Edit address"; 49 "Edit" → "Edit tax numbers".
* 50 "Stripe didn't answer" → "Card details may be out of date" / "We could not reach our payment provider. Reload the page in a few minutes."
* 51 plan change failure: "We could not change your plan. Nothing was changed. Try again in a few minutes."
* 54 "(the CRA's format)" → "(Canada Revenue Agency format)". **Row 55 not built** (tech lead on this PR, AGENTS rule 4): the QST hint keeps "(Sample format)", since no official source for the QST number format is cited; recording mode already hides Sample words (P-1047). A test line now guards the label.
* 56 "The address was not saved. Try again in a minute."; 57 "Check these: Street name, City." (also the identical line in the tax numbers form, `tax-numbers-section.tsx:43`, so the two forms on one page say the same; the only change beyond the rows' own lines).
* 58 "Your tax numbers were not saved. Try again in a minute."
* 59 "Seats not limited" → "Unlimited seats"; 60 "Not worked out yet" → "Not calculated yet".
* 81 `account.ts`: "This firm has no subscription." → "We could not find your firm's plan. Ask us through Help (the ? at the top of the page)."
* 83 `plan-booking.ts`: "No live subscription" / "…no live subscription, so its plan cannot change." → "No active plan" / "Your firm has no active plan to change. Ask us through Help." (both places it is thrown: the transaction's empty answer and the database refusal mapped at line 192; the code `NO_LIVE_SUBSCRIPTION` and the match on the database's own error text are unchanged).

**Plan.**
Not in this PR, and why:
* **Rows 77, 78, 79: already done on main.** "Sign in again to finish starting it" is no longer in `account.ts` or `plan-change/service.ts`: BILLING-NO-CUSTOMER replaced it with the true words ("Card payments are not set up for this firm yet…", "Plan changes are not set up for this firm yet…"). `grep -rn "Sign in again to finish starting" api/src web/src` returns 0 on main and here.
* **Rows 42 and 43 (the "Manage plan and billing" button and the "Undo the cancel in Manage plan and billing" line): held back.** Row 43's exact words are asserted in `tests/check_pf16_plan_change_browser.ts:336`, and that file is changed by open PR #7610 (PRICING-APPLY), so I leave it alone. Row 42 cannot go without row 43: the page would then tell the Owner to use a button that no longer exists. The same button name is also in `api/src/platform/billing/plan-change/service.ts:70` and the cancellation email (`api/src/platform/billing/emails/words.ts:62`, not a C-2 file), so 42 and 43 should ship together after #7610 merges.
* **Row 53 ("our billing provider is not connected"): held back** for the same reason: `check_pf16_plan_change_browser.ts:163` asserts the exact sentence, and #7610 changes that file. Its server twin `api/src/features/platform-billing-rules.ts:17` stays unchanged with it, so the page and the API keep saying the same thing.
* Open PRs checked against every file this batch names (REST list of all 43 open PRs and their files, 17 Dec): **none touches** `web/src/modules/platform/saas/*`, `billing/account.ts`, `plan-change/service.ts`, `entitlements/plan-booking.ts` or `features/platform-billing-rules.ts`. #7572 (`workspace.tsx`, `frame.tsx`) and #7604 (sign-in, `frame.tsx`, `workspace.tsx`, `home/*`) touch no C-2 file. The PRICING-APPLY lane (#7610) touches `firms/signup.ts`, `signup/pricing-*` and the billing tests `check_pf16_plan_change_browser.ts`, `check_pf16_stripe_setup.ts`, `check_pf5_signup_billing.ts`, `check_pf15_limits.ts`, `j_89.ts`; #7552 touches `film_billing_walk.ts`. None of those is edited here.

**The audit's "Done when" grep, narrowed to on-screen text** (tech lead on this PR, answer 4): it counts only words people see: JSX text, `problem()` titles and details, Notice titles, and email bodies. Code comments, test names and records (`MODULE.rows/*.md`) are left out. Run as `grep -rn --include=*.ts --include=*.tsx "Sign in again to finish starting\|Manage plan and billing\|Sample format\|applicable taxes" api/src web/src`, dropping `.test.`, `MODULE` files and comment lines. On this head it lists 9 hits, each accounted for:
* **The follow-up after #7610** (rows 42, 43 and 53, tech lead's answer 2): `billing-page.tsx:158` (the button, row 42), `plan-change-contract.ts:81` (row 43), `plan-change/service.ts:70` (the API's CANCEL_PENDING words), `billing/emails/words.ts:62` (the cancellation email's "choose Manage plan and billing"). All four become "Manage billing" (tech lead's answer 3). `plan-change/service.ts:127` (the change-plan preview's "Prices are shown before applicable taxes.", no audit row) is proposed for the same follow-up, as "plus tax" like row 41.
* **Kept by AGENTS rule 4:** `billing-contract.ts:138` (qstHint) and `billing/tax-numbers.ts:27` (the API's QST words): "(Sample format)" stays until Revenu Québec's format is cited.
* **The PRICING-APPLY lane's file:** `firms/signup.ts:56` (the public price list's "+ applicable taxes"; #7610 changes that file).
* **Not on a firm's screen:** `billing/stripe-setup.ts:65`, the operator check of Stripe's tax setting (it quotes Stripe's own term).
"Sign in again to finish starting": 0 hits (rows 77–79, already done on main).

**Checks and results** (each command and its exit code):
* New pure suite `tests/check_copy_c2_billing_words.ts` (contract values called; the row 81 refusal thrown by the real `BillingAccount` over a stand-in database with no plan; the JSX and transaction strings read from their source lines): `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_copy_c2_billing_words.ts` → **18/18 passed, exit 0** on this head. **On main's code** (main's copies of the 7 source files checked out, same test): **2/18 passed, exit 1**; the 2 that pass on both are control lines: "an invoice with its tax still shows the amount" (row 60 changed no logic) and "the QST hint keeps (Sample format)" (row 55 kept, AGENTS rule 4).
* Updated to the row 41 words: `tests/journeys/j_21.ts` W1 (now asserts "Prices are in Canadian dollars, plus tax." and no "applicable taxes") and `tests/check_ir2a_sample_ribbon_browser.ts` (the billing line's "plus tax."). Both fail on main (main's page says "plus applicable taxes") and should pass on this head; **not run here**: they need the PostgreSQL 18 database on 54329, zsh and a web build (an isolated copy), which this cloud lane does not have; CI's `pr-suites` runs them (changed files). Never :4400.
* **CI at c959d70 (red, read from the job logs) and the fix:**
  * `pr-suites` parts 17 and 13: `check_ir2a_sample_ribbon_browser.ts` and `check_ir2b_realistic_names_browser.ts` both "failed twice" at `setup, screen 3 Plan and billing: the page loaded`. Their screen list waits for the page by `ready: /applicable taxes/`, the old row 41 words, so the wait timed out. **Mine:** I searched for the old words as assertions, not as wait markers. Both now wait for `/plus tax\./`.
  * `walk j_21`: W1's two lines passed with the new words; the walk then crashed at `j_21.ts:84`, `locator.click: Timeout 30000ms exceeded … waiting for locator('[data-stripe='card']')`. **Not from C-2** (no C-2 change touches the card button or its condition): BILLING-NO-CUSTOMER (on main since 17 Dec, after j_21's last change on 13 Dec) hides Add a card and says "Card payments are not set up for this firm yet." where the copy's fake BillingPort serves a firm with no billing customer, which is what a fresh sign-up firm on a local copy is. The walk ran here only because this PR edits `j_21.ts`, so main's runs never showed it. **Covered:** W2 and W5 now branch on what the page says. With card payments off, W2 checks there is no Stripe button and the page says so, then opens the address with Add address; W5 checks the same truth instead of the portal button. With card payments on, both run as before. The rest of W2-W4 (address checks, the stand-in invoice and its tax, 401) is unchanged.
  * None of the three re-run here (no zsh, no PostgreSQL 18); the next CI run on this head is their proof. eslint on the three files: exit 0.
* `eslint` on the 10 changed files: exit 0.
* `module-cards.py pr` (BASE=origin/main): the `Card unchanged:` line passes; its one FAIL is `api/src/MODULE.cases.md: 41 lines, over 40`, a card this PR does not touch, at 41 lines on main too.
* `npm run typecheck`: exit 1 only for modules missing outside the studio in this lane's install (`ajv`, `@anthropic-ai/sdk` under `../p2` and `../contracts`); no error in a changed file.
* Tests that name the other old words: `tests/check_pf5s2_billing_browser.ts` also did (found by the fresh reviewer, round 1; my first search typed `Stripe didn.t answer` as a literal string, so it missed): line 101 now expects the row 50 title "Card details may be out of date" and line 180 the row 57 words "Check these: Postal code.". Both fail on main and should pass on this head; not run here (same reason as above). A literal re-search of `tests/` for every other old string finds no other suite (the "Could not load your …" hits are other screens' words).

**Before and after:** words only; nothing moves. Before/after per row is the audit's table, §3c and §3f.

**On the demo:** Plan and billing: the lead line, the address and tax numbers buttons ("Edit address", "Edit tax numbers"), and a failed save's message.

**Cost:** US$0; live AI off; no model call.

**Risk:** low. Strings only; no amount, price, tax figure, status or condition changed. A suite that matched an old string exactly would fail: four do (`j_21.ts`, `check_ir2a_sample_ribbon_browser.ts`, `check_ir2b_realistic_names_browser.ts`, `check_pf5s2_billing_browser.ts`), and all four are updated. `j_21.ts` also gains a branch for a page with card payments off (BILLING-NO-CUSTOMER on main); its card-on path is unchanged.

**How to revert:** revert this PR.

**Explainer**
What changed: the words on the Plan and billing page and in two billing refusals (no plan found; no active plan to change).
Why: the copy audit found them technical ("CRA", "stand-in"), vague ("Something went wrong") or without a next step.
What could break: nothing that charges or counts money; only what a person reads. Amounts, taxes, statuses and codes are untouched.

**Questions** (each with your recommendation): none open. The tech lead answered all four on this PR (20:29 IST, 17 Dec): the words-only read is done on 319a9b1; rows 42, 43 and 53 go in one follow-up after #7610; the button is "Manage billing"; the grep is narrowed to on-screen text (above). Also asked and done: "(Sample format)" put back on the QST hint.

**Done when:** the 18 lines of `check_copy_c2_billing_words.ts` pass on this head and 16 fail on main (2 are controls); `check_ir2a_sample_ribbon_browser.ts`, `check_ir2b_realistic_names_browser.ts` and `check_pf5s2_billing_browser.ts` pass in `pr-suites` and `walk j_21` is green; the narrowed grep lists only the 9 hits accounted for above.

Card unchanged: words only; no entry point, table, rule or route changed in either module (the new suite is a copy check, named in this body).

Mutation: none: no rule changed; every change is a string a person reads (the new suite fails on main's strings, 16 of 18 lines).

Duplicate check: searched open PRs (all 43, with their files, 17 Dec), `main`'s code for each old and new string, BACKLOG for "C-2" and copy batches; none (no other copy batch has an open PR; #7534 adds a copy lint tool but edits no billing file).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsKmrqr2MKLj6GWaHU
