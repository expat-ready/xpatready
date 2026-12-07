<!-- The draft PR's title and body for branch claude/friendly-wozniak-dtnni6 (L-60, R1.60), kept here because GitHub GraphQL is refused from cloud sessions (403): the PR opener bot opens it from this file. -->

Title: screens: R1.60 L-60 — the Owner sets up the firm's payment settings (route and Getting paid screen)

**What and why.** Backlog item L-60, from Lead 47 via Founder desk 3. On 7 Dec a person tried it and R1.60 (a deposit request prepared when a retainer is signed) failed. Nothing in the app created a firm's `money_payment_settings` row. There was only an update in `client-money/trust/service.ts:116`. So a new firm could never answer the trust question (`PUT …/trust/answer` refused it with `PAYMENTS_NOT_SET_UP`) and could never connect card payments. The Lead moved R1.60 back to Partial (P-488). This PR adds the missing create route and the screen that calls it.

**What changes**
* API, new `api/src/client-money/settings/` and `features/client-money-settings.ts`:
  * `POST /api/front-office/money/payment-settings` with the body `{ "setUp": true }` creates the firm's payment settings with the schema's defaults: trust Unanswered, CAD, due in 14 days, not registered for tax, payments to Operating.
    * Only the firm's Owner can call it (403 `OWNER_ONLY`), the same rule as the trust answer (AG-6-59 r8).
    * It asks for step-up, as connecting card payments does: a sign-in in the last 5 minutes, else 401 `STEP_UP_REQUIRED`.
    * The firm comes from the session only. A body naming a firm or any other field is refused (400/422).
    * An empty or missing body (`{}`, `{ "setUp": false }`, none) is refused (422) and writes nothing. This is PF-28's rule, "an empty body may pass only when it changes nothing" (see CI fix below).
    * Calling it again with `{ "setUp": true }` is safe: `insert … on conflict do nothing`. A repeat or two calls at once change nothing, never reset a saved value and write no second audit line.
    * The first call writes one audit line, `payment_settings.created`.
    * It answers `{ saved, created, savedAt }`.
  * `GET` on the same path tells any staff member whether the settings are saved, `{ saved, savedAt }`, and nothing else.
* Screen: Money › Getting paid (`web/src/modules/client-money/settings/`):
  * While the settings are not saved, a new **Set up payments** section shows first (`set-up/section.tsx`).
    * The Owner sees one button. It uses the shared "Confirm it's you" dialog on step-up, the same way Card payments does.
    * Other staff read "Your firm's Owner has not set up payments yet."
  * Once the settings are saved, the **Trust** section (the Owner's trust question, concept-settings "Trust" row) shows on Getting paid.
* The trust question on Invoices and Payments: if a firm without settings answers it, the refusal now carries a link, "Set up payments in Getting paid" (`trust/question.tsx`).
* `tests/journeys/j_60.ts` now starts from firms with **no settings row**. Firm A's Owner sets up payments and answers Yes on Getting paid, by screen. Firm B's Owner sets up on the route and stays Unanswered for W11. Tax and trust details are still written by SQL: they have no write route yet (concept gap G1).

**Plan** (as built): service and route → feature wiring → Getting paid section and trust question link → API check → j_60 from no row → card rows → suites → reviewer and breaker.

**Done when**
* "a fresh firm can turn on trust from the screen": `tests/journeys/j_60.ts` setup step "J-60 setup (screen, L-60)" passes. Getting paid shows Set up payments, then the trust question, then "Saved" with trust YES, on firms that start with 0 settings rows.
* "j_60 runs 23/23 from a firm with no settings row": `tests/journeys/j_60.ts` 23/23 on an isolated copy (:4440, started and stopped in the same command, web built from this branch). Its first step asserts 0 settings rows.
* each rule has a pass and a fail in `tests/check_l60_payment_settings.ts` (14/14 after the CI fix): Owner only, step-up, the firm wall, created once, idempotent, the audit line, the read, and trust turned on after set-up.
* "the reviewer approves": pending (see Reviews).

Stop after 3 tries on the same test, then ask the tech lead.

Mutation: the Owner check removed -> check_l60_payment_settings fails "L-60 Owner fail" and 4 more (7/5, exit 1)
Mutation: the step-up removed -> check_l60_payment_settings fails "L-60 step-up fail" and 2 more (9/3, exit 1)
Mutation: skipDuplicates removed -> check_l60_payment_settings fails "L-60 idempotent pass" and "L-60 idempotent fail" (a repeat call is a 500; 10/2, exit 1)
Mutation: the audit line written on every call -> check_l60_payment_settings fails "L-60 idempotent pass" and 2 more (9/3, exit 1)

**Checks** (exit 0 unless said; `run-suites.sh --changed` chose every suite because of the new feature file, so only the suites of the touched files ran here; the PR's own check runs the rest):
* `run-suites.sh --only`, exit 0: `check_l60_payment_settings.ts` 12/0 (13/0 after round 1's fixes) · `check_fo7s2_card_browser.ts` 53/53 · `check_fo7s3a_p2_trust_browser.ts` 34/34 · `check_fo7s3a_payments_trust_browser.ts` 45/45 · `check_fo7c_card_payments.ts` 57/0 · `check_r160_deposit_prepare.ts` 52/0.
* `j_60.ts` 23/23 on isolated :4440.
* `typecheck.mjs`: no new type errors (api 15 known, web 0).
* `graph.mjs --check` exit 0.
* `count-any.mjs`: 413 = base.
* eslint clean on the changed files.
* `module-cards.py`: `tree` fails only on main's own `MODULE.cases.md` (41 lines on main too).
* **Walk at 1440 px** (P-352), like a person, keyboard first, on isolated :4441 (web built from this branch, started and stopped in the same command; walk script kept in the lane's scratch, git-ignored): 12/12, exit 0.
  * A Case Officer reads "Your firm's Owner has not set up payments yet." and sees no button.
  * Firm B's Owner answers Yes on Invoices before set-up. The answer is refused with "Set up payments first", and the link opens Getting paid.
  * Firm A's Owner tabs to Set up payments and presses Enter. "Saved" takes the focus and the trust question appears.
  * The Owner answers Yes by keyboard and Trust shows in the Money menu.
  * Money › Trust opens: the next capability's first step.
  * Opened again, Getting paid shows neither section.
  * axe: 0 serious or critical in each state. No sideways scroll.
  * Screenshots stay on the lane's copy for the reviewer.

**Reviews**
* Round 1 on 537fa15c7d:
  * **Reviewer: Approve**, 0 Important, 3 Nit, 2 Pre-existing, journey score 9/10 (`product/screens/fo-7s-money/review-l60.md`).
  * **Breaker: Approve**, 0 Blocker or Major, 1 Minor, 4 Nit (`break-report-l60.md`).
* Fixed in the round-1 fix commit:
  * m1: Set up payments is 44 px tall on a phone (`max-sm:h-11`, as the trust question's buttons).
  * Nit 3 / n2: the audit line's `after` is read from the row just written, not copied from the defaults.
  * Nit 2: a true race of three first set-ups on a firm with no row, with a new check line.
  * n3: the check's unused clock override is removed.
  * n1: the body's wording is corrected (above).
* Left as stated, not changed:
  * Nit 1: no committed browser test of "Confirm it's you". The reviewer and the breaker each walked it by hand (Cancel, Escape, leaving the page, sign in again: exactly one POST).
  * n4: the body is checked before the sign-in age, so an old sign-in with a bad body gets 422 before 401. Both refuse and nothing is written.
* Not part of this item:
  * Pre-existing 1 is Question 3.
  * Pre-existing 2: while trust is off, the shortfall read's 404 logs console errors on Money pages (`area.tsx:26`). Question 5.
  * The reviewer's left-out work: Getting paid shows no "Trust: on" or "Last changed … by …" once answered (concept Trust row). Question 6.
* Round 2 (diff only, 537fa15c7d..44317c1a60): **Approve**, 0 Important, 1 Nit (this body's question order, now fixed). The review text is in the PR comment that carries the round-2 Approve line.
* **CI fix after round 2:**
  * Part 5 failed on 44317c1a60 in `check_pf28_inputs.ts` (run 47776100955): "the PF/FO tables' row counts are unchanged after every probe — money_payment_settings 0→1". The complaints DW2 line failed only because of that shared row count.
  * Cause: PF-28's "missing field" probe sends `{}`, and this route took `{}` as the set-up.
  * Fix: the set-up now needs `{ "setUp": true }`. The web sends it, and `{}` or `{ "setUp": false }` is a 422 that writes nothing.
  * New check line "L-60 empty fail".
  * Re-run here: `check_pf28_inputs.ts` 51/51 and `check_l60_payment_settings.ts` 14/14 (`run-suites.sh --only`, exit 0); `j_60.ts` 23/23; walk 12/12; typecheck and lint clean.
* This head needs a fresh whole-head review (REVIEW.md §6).

**On the demo:** after merge, use a firm with no payment settings (the Sample firms have none until someone sets them up). Go to http://localhost:4400/money/settings/getting-paid as the Owner, click **Set up payments**, then answer the trust question **Yes**. Trust shows in the Money menu.

**Cost:** US$0 (no model call, live AI off). **Context share:** this session ~45%.

Duplicate check: searched BACKLOG*.md (no L-60 row, no other row creates `money_payment_settings`), open PRs (titles and the words "payment settings", "getting paid", PAYMENTS_NOT_SET_UP, L-60: none), main's code (`grep` for `moneyPaymentSettings.create|upsert|insert into money_payment_settings` in `api/src`: none; only tests and journeys insert it), qa/BUGS.md (none); none.

Docs read: none (no new library API: Prisma `createMany({ skipDuplicates })`, NestJS controllers, zod and react-query are already used in this code base).

Card: `client-money/MODULE.rows/L-60.md` and `features/MODULE.rows/L-60.md` add the entry points, tables and tests (P-712); no frozen line touched.

Completes: R1.60

**Questions** (for the tech lead; recommendation first):
1. The FO-7s0 concept does not cover a firm with no settings row, so I wrote these words: section "Set up payments"; Owner: "Your firm's payment settings are not saved yet. Set them up first: then you can answer the trust question and connect card payments."; others: "Your firm's Owner has not set up payments yet."; saved: "Payment settings saved. You can now answer the trust question." Recommendation: keep them. They follow the API's own refusal, "Set up payments first". Please confirm or give the words.
2. Step-up on the set-up: the brief says "as the trust set-up already requires", but on main `PUT …/trust/answer` asks for no step-up; only connecting card payments does. I added step-up to the set-up as the brief asked. Recommendation: keep it (Owner-only money settings); whether the trust answer itself should ask for step-up is a separate row.
3. Card payments still offers "Connect with Stripe" before the set-up, and the API refuses it with 409 `PAYMENTS_NOT_SET_UP` (FO-7s2's section, unchanged here; seen on the walk). Recommendation: a small follow-up that hides the button until the settings are saved, reusing `usePaymentSettings`.
4. Should a new firm get its settings row at sign-up instead (the platform's firm creation)? Recommendation: no for now. The Owner's set-up keeps "who set it up" in the audit trail, and it is one button.
5. The shortfall read answers 404 on every Money page while trust is off, which logs console errors that strict journeys (LR-125) flag (reviewer Pre-existing 2). Recommendation: a small row for the read to answer 200 with "trust off".
6. Getting paid's Trust section after the answer ("Trust: on", "Last changed … by …"; concept-settings Trust row) is not built: FO-7t part 1 / FO-7s3a part 2 left it. Recommendation: one screens row.

Unconfirmed: no counsel (holding client money in trust).

**Explainer**
What changed: a firm's Owner can now set up the firm's payment settings with one button on Money › Getting paid, and then answer "Do you hold client money in a trust account?" there.
Why: a new firm had no payment settings and nothing could create them, so the trust question and card payments were refused for every new firm (R1.60 failed the 7 Dec check by a person).
What could break: nothing existing changes. Firms that already have settings see no new section. The trust question's refusal gains a link.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotH678FM6Xfau1bv4R
