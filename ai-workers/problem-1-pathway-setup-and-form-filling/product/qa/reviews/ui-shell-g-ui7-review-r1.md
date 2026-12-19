# Review: UI-7 Plan and billing (R1.80 UI-SHELL-POLISH), round 1

Branch `claude/ui-shell-g-ui7-billing`, head 295025468f364ae7b16a9fbb83c021684817efa9. Fresh context, did not write the change.
Read with `git diff origin/main...295025468f` and `git show 295025468f:<path>`; app not run (the brief made that optional), no Stripe, US$0.
I judged the code as it will be once #7631 (UI-1a shell tokens, `PageScaffold` phone layout G1) lands.

**2 Important, 1 Nit, 0 Pre-existing**

## Important

**I-1. Empty white card where the firm is not asked for sales tax numbers.** Bug class: empty container drawn.
`web/src/modules/platform/saas/billing-page.tsx:279` always draws the card wrapper (`CARD`: border, 16/24 px inside, white,
plus a 16/24 px gap in `data-billing-cards`) around `<TaxNumbersSection …/>`. But `tax-numbers-section.tsx:26` returns `null`
when `!t || !t.asked`, and `api/src/platform/billing/tax-numbers.ts:52` sets `asked` only for `countryCode === "CA"`.
So a firm outside Canada, or a read with no `taxNumbers`, gets an empty bordered box (about 34 to 50 px high) between
Business address and Invoices. The old page drew nothing there. No test covers it: `check_ui7_billing_browser.ts` B2
only walks the Sample firm, which is Canadian.
Fix: draw the wrapper only when the section will draw, for example `{b.taxNumbers?.asked ? <div className={CARD …} data-tax-card>…</div> : null}`.
Add one check that rewrites the read to `taxNumbers: { …, asked: false }` and expects `[data-tax-card]` count 0.

**I-2. The PR says the Owner's card button stays wherever something is owed, but no test checks that.** Bug class: claim the tests do not prove.
The new behaviour sits in `billing-page.tsx:221-222` (`nothingOwed`, `ownerCard`). The tests cover two Owner states:
trial with no card (button shown: `check_ui7` second block, `check_pf5s2` DW2) and trial or active with a card (button gone:
`check_ui7` B3 G15, `check_pf5s2` DW1). The PR body's "What could break (1)" also says the button stays "with something owed".
No test checks that for the Owner in OVERDUE, PAYMENT_HOLD (status, or `firmStatus` alone) or ENDED. The only OVERDUE and
HOLD checks in `check_pf5s2_billing_browser.ts:241-252` sign in as the Admin, and the Admin's button never goes through
`nothingOwed`. This is the money path. The Owner's Change plan reason line also points at this button by name
("Pay the open invoice first: Update card or pay.", `plan-change-contract.ts:78`), so a slip in `nothingOwed` (for example
`firmStatus` hold under status ACTIVE) would leave an overdue or held Owner with words that name a button the page no longer has.
Fix: in `check_ui7_billing_browser.ts`, add Owner passes with the read rewritten to `{ status: "OVERDUE", cardOnFile: true }`
and `{ status: "ACTIVE", firmStatus: "PAYMENT_HOLD", cardOnFile: true }`. Each expects `[data-stripe=card]` = "Update card or pay",
outlined, and still one filled button in the header. These fail if `nothingOwed` drops its status or hold term.

## Nit

**N-1. The Owner's hint sends people to Manage plan and billing while an "Add a card" or "Update card or pay" button sits right beside it.** Bug class: conflicting instruction.
`billing-page.tsx:224` picks `HINT.owner` ("To change the card or pay, use Manage plan and billing. …", line 35) whenever
the portal button shows. That includes the states where `ownerCard` is drawn: a trial with no card (the film's state)
and an overdue plan. Fix: use `HINT.owner` only when `ownerCard` is null, and the plain `HINT.admin` sentence otherwise.

## Checked and fine
* **Roles and states.** Owner: the header's one filled button is Manage plan and billing. The card button is outlined in the
  plan card only when owed (`variant` stays outline while `canPortal`). Admin: the card button is the header's filled button,
  plus the admin-only line. Card payments off: both Stripe buttons go, and so do the hint and the `data-card-payments-off`
  line (`check_billing_no_customer` regex updated). ENDED: no Change plan, and the card button stays for the Owner.
  `cardOnFile` null: no Payment card row and no claim.
* **G15 against the concept.** §2.3 says "no separate card link". The PR keeps the link while something is owed and says
  so in its body. It is not a silent deviation.
* **FILM-BILLING-WALK.** `tests/film_billing_walk.ts:81` clicks `[data-stripe=card]`. For a trial firm with no card
  (cardOnFile null or false, so `nothingOwed` is false) the button is there, and `check_ui7` second block checks that.
* **First-invoice date (FILM-1-READY line 22).** `firstInvoice` returns a date only when `cardOnFile === true`, the plan is
  TRIAL or ACTIVE, it is not set to cancel and the date is in the future. `account.ts:109` gives `cardOnFile` from the live
  subscription only, so a firm with no subscription can never get a date. The trial line already makes the same date claim.
* **Invoices read timing.** `Body` starts `useInvoices` (line 296) beside the plan read. `InvoiceList` shares the query key.
  The Billing/Finance no-view path keeps its list.
* **Focus refs.** `errorBox` moved to the top of the page, under the header, and still gets focus on a refusal.
  `offLine` and `noteBox` are still drawn under the same conditions, and the `toResult` effect still finds them.
* **Accessibility.** One h1 (from `PageScaffold`; the page's own h1 was removed), and every state keeps the header.
  Card headings are h2. The status chip has an icon and a word, so status is not shown by colour alone. The seats meter is
  `aria-hidden`, and the seats text with its tooltip stays.
* **The new check fails on main.** On main there is no `[data-page-actions]`, so B1 fails, and "Update card or pay" is
  present, so G15 fails. The planted second filled button proves the B1 judge is not tautological. There are no personal
  names: the Sample firm's role email only.
* **The dependency is stated honestly.** The body says the check is 14/15 on this head alone (G1 at 390) and 15/15 with
  #7631 merged in, and that the shots wait for #7631.

## Questions (left-out work, for the Lead)
* FILM-BILLING-WALK rerun. With G15, a staging firm that already has a card on file and owes nothing has no
  `[data-stripe=card]`. The walk would stop at step 2 ("no way to Stripe"), for example on a rerun after the practice take.
  The walk needs a fresh no-card firm, or a fallback to `[data-stripe=portal]`. It is outside this PR's files; name it as a row.
* Before and after shots are still owed after #7631 (the body says so).

## Not checked
* The app was not run, so there are no live shots, no 200 % zoom and no keyboard walk. The 14/15, 15/15 and 55/55 results
  are the author's numbers.
* Journey test (reviewer role): not run, so there is no score out of 10 for this round. The caller limited this round to the
  code, and a running copy was optional.
* The D1-D20 and BIC scorecard was left out: this is a style-only row, and the review is limited to the code.

Reviewer: Changes 295025468f364ae7b16a9fbb83c021684817efa9
