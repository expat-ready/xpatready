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
* 54 "(the CRA's format)" → "(Canada Revenue Agency format)"; 55 "(Sample format)" dropped from the QST hint.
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

**The audit's "Done when" is not fully met, on purpose.** `grep -rn "Sign in again to finish starting\|Manage plan and billing\|Sample format\|applicable taxes" api/src web/src` on this head still lists:
* "Manage plan and billing": `billing-page.tsx:4` (comment) and `:158` (row 42), `plan-change-contract.ts:81` (row 43), `plan-change/service.ts:70`, `billing/emails/words.ts:62`: held back with rows 42/43, above.
* "applicable taxes": `firms/signup.ts:2, :56` (the public price list's "+ applicable taxes"; #7610 changes that file), `plan-change/service.ts:127` (the change-plan preview's "Prices are shown before applicable taxes."; no audit row), `stripe-setup.ts:5, :53, :65` (comments and an operator check of Stripe's tax setting).
* "Sample format": `billing/tax-numbers.ts:24, :27` (the API's own QST refusal words; not a C-2 file) and `MODULE.rows/SA4-TAXNUM.md` (a record).

**Checks and results** (each command and its exit code):
* New pure suite `tests/check_copy_c2_billing_words.ts` (contract values called; the row 81 refusal thrown by the real `BillingAccount` over a stand-in database with no plan; the JSX and transaction strings read from their source lines): `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_copy_c2_billing_words.ts` → **18/18 passed, exit 0** on this head. **On main's code** (`git stash -- api web`, same test): **17 of 18 fail, exit 1**; the one that passes on both is the control line "an invoice with its tax still shows the amount" (row 60 changed no logic).
* Updated to the row 41 words: `tests/journeys/j_21.ts` W1 (now asserts "Prices are in Canadian dollars, plus tax." and no "applicable taxes") and `tests/check_ir2a_sample_ribbon_browser.ts` (the billing line's "plus tax."). Both fail on main (main's page says "plus applicable taxes") and should pass on this head; **not run here**: they need the PostgreSQL 18 database on 54329, zsh and a web build (an isolated copy), which this cloud lane does not have; CI's `pr-suites` runs them (changed files). Never :4400.
* `eslint` on the 10 changed files: exit 0.
* `module-cards.py pr` (BASE=origin/main): the `Card unchanged:` line passes; its one FAIL is `api/src/MODULE.cases.md: 41 lines, over 40`, a card this PR does not touch, at 41 lines on main too.
* `npm run typecheck`: exit 1 only for modules missing outside the studio in this lane's install (`ajv`, `@anthropic-ai/sdk` under `../p2` and `../contracts`); no error in a changed file.
* Tests that name the other old words: none besides the two above (searched `tests/` for every old string; the "(stand-in)" hits are test labels of other suites, not the billing screen-reader text).

**Before and after:** words only; nothing moves. Before/after per row is the audit's table, §3c and §3f.

**On the demo:** Plan and billing: the lead line, the address and tax numbers buttons ("Edit address", "Edit tax numbers"), the QST hint, and a failed save's message.

**Cost:** US$0; live AI off; no model call.

**Risk:** low. Strings only; no amount, price, tax figure, status or condition changed. A test elsewhere that matched an old string exactly would fail; every old string was searched in `tests/` and the two that matched are updated.

**How to revert:** revert this PR.

**Explainer**
What changed: the words on the Plan and billing page and in two billing refusals (no plan found; no active plan to change).
Why: the copy audit found them technical ("CRA", "stand-in", "Sample format"), vague ("Something went wrong") or without a next step.
What could break: nothing that charges or counts money; only what a person reads. Amounts, taxes, statuses and codes are untouched.

**Questions** (each with your recommendation):
* **Question for the tech lead (money path):** this touches billing files, so it waits for your "Lead read the diff: <head>". Recommendation: read it as words only; every changed line is a string literal (plus one comment).
* **Question for the tech lead:** rows 42, 43 and 53 are held back because `check_pf16_plan_change_browser.ts` is in #7610. Recommendation: after #7610 merges, one small follow-up PR does 42 + 43 + 53 together with `plan-change/service.ts:70` and the cancellation email's "choose Manage plan and billing", so the button, the page line, the API refusal and the email all say "Open billing portal".
* **Question for the tech lead:** the concept (§3, Plan and billing) names the primary button "Manage billing", while copy-audit row 42 says "Open billing portal". Which one should the follow-up use? Recommendation: the concept's "Manage billing" (the founder's look-OK runs on the concept's mockups), with the audit row corrected to match.
* **Question for the tech lead:** "Done when" lists hits outside C-2's files (`firms/signup.ts` "+ applicable taxes", `tax-numbers.ts` "(Sample format)", `plan-change/service.ts:127` "before applicable taxes", Stripe set-up comments). Recommendation: give `tax-numbers.ts:27` and `service.ts:127` to the follow-up above (same words as rows 55 and 41), leave `signup.ts` to PRICING-APPLY, and narrow the grep to on-screen strings (comments and the operator check of Stripe's tax setting excluded).

**Done when:** the 18 lines of `check_copy_c2_billing_words.ts` pass on this head and 17 fail on main; `j_21.ts` and `check_ir2a_sample_ribbon_browser.ts` pass in `pr-suites`; the audit grep returns only the held-back and out-of-file hits listed above.

Card unchanged: words only; no entry point, table, rule or route changed in either module (the new suite is a copy check, named in this body).

Mutation: none: no rule changed; every change is a string a person reads (the new suite fails on main's strings, 17 of 18 lines).

Duplicate check: searched open PRs (all 43, with their files, 17 Dec), `main`'s code for each old and new string, BACKLOG for "C-2" and copy batches; none (no other copy batch has an open PR; #7534 adds a copy lint tool but edits no billing file).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsKmrqr2MKLj6GWaHU
