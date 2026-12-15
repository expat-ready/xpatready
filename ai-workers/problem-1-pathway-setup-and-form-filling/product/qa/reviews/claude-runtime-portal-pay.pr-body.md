Title: migration: runtime: CP1-PORTAL-PAY (R1.62, R1.57) — a signed-in client's payment to-do opens the same no-login pay page; the emailed link keeps working

Migration: three nullable columns on `money_invoice` (client money's own table: `portal_pay_token_hash`, `pay_page_link_hash`, `pay_page_turn`), two checks, one partial unique index; additive (`20261215100000_client-money__cp1_portal_pay`, with `rollback.sql`). The Lead reads it (P-601), and reads the diff before the label (money). Shared contract changed (additive): `contracts/portal-todos.ts` (a "payment" kind, status "To pay", door "pay", amount and currency). In flight beside it: #6838's migration on `fo_signer` (P-228: two additive migrations on different tables).

**What and why.** GJ10's pay door (R1.62 client portal, R1.57 card payment; CP-1-60, CP-1-20, MS-D6(3), MS-D22(1), AG10-D4; CP1-PORTAL-TODO door 3; Lead 18 on #6716). A client could pay only from the emailed link: `CardPay.makeLink` needs a staff scope and `agent/payment:online`, and it replaces the one stored hash, so a second issue would kill the emailed link.

**Plan.**
1. Client money, through its public interface (`api/src/client-money/card/pay.ts`):
   * `CardPay.clientDue(firmId, personId, caseIds)`: the client's invoices that take a pay link now (`notPayable`: issued, not a deposit, not credited, written off or refunded, something due), billed to the client's own person on the named cases, with the amount due; writes nothing.
   * `CardPay.clientLink(firmId, personId, caseId, invoiceId, actor)`: under the invoice's row lock, a fresh firm-first token; only its SHA-256 is stored, in the new `money_invoice.portal_pay_token_hash` (a new portal issue replaces only the portal's own earlier one); one audit line `invoice.portal_pay_link_made` as the client (`person:<id>`). `pay_link_token_hash` (the emailed link) is never read or written there. Anything else is the one 404.
   * The public door (`read`, `session`) opens an invoice by either hash: the same pay page, amount and currency.
   * Two live links on one invoice (break M1, review I1): each card page expires every other page of the invoice and the processor answers a repeated key with its first page, so `session` stores which link made the newest page (`pay_page_link_hash`) and a count of switches (`pay_page_turn`, in the key when above 0). A switch of link takes a new key and a live page; a repeat on the same link answers the same page. An invoice paid through one link keeps turn 0 and its key as before.
   * Staff `makeLink` now ends the portal's link too (break m1): a new staff link replaces every earlier link; the client opens a fresh one from the portal, which never ends the emailed one.
   * The person export drops the new hash as it drops the emailed one (`person-export.ts`); the firm export drops it by its name (a `token` column).
2. `api/src/portal-todos.ts`: a "To pay" to-do per such invoice on each own, open, portal-on case (`door: "pay"`, amount due, the invoice's due date), and `POST /api/portal/todos/:id/pay` → the pay page's path. Another client's or firm's, paid, cancelled, portal-off or malformed → the portal's one 404. No staff key; staff `makeLink` unchanged.
3. Portal Home (`web/src/modules/portal/home-page.tsx`, knock-on, see Questions): a payment to-do shows its amount due and a "Pay Invoice INV-…" button that asks for the path and opens the pay page. The pay page itself (`pay-page.tsx`, CP1-MONEY-DOOR's) is not touched.

**Status.** Steps 1-3 built and tested (below). Round 1 (`2ef1d0c343`): reviewer Changes (4 Important), breaker 1 Major + 5 Minor; all answered below in the round-2 head. Round 2 (`9532ea14f8`): reviewer Block (1 Important left, R2-1, as REVIEW.md §6 names an Important open after round 2), breaker no Blocker or Major (3 Minor); all answered below in the round-3 head. The Lead allowed round 3, diff only (comment 7722061768). Round 3 (`9532ea14f8..4f57018660`): **Approve 4f570186601e5108985205a21f66f9cfe58e1556**, R2-1..R2-4 fixed, no new finding (notes: `qa/reviews/claude-runtime-portal-pay.review-r3.md`, `.journey-r3.md`). Pre-label pack on a fresh copy of that head, started and stopped in one command: `check_cp1_portal_pay` 25/25 twice, `check_cp1_portal_pay_browser` 14/14. The Lead reads the diff before the label (money, migration).

**Gates fix (round 4, diff only).** After the Lead's read on `24216598`, `gates` and `fast` (G12) went red: the route sweep does not read `@PortalClient` and named `POST /api/portal/todos/:id/pay` as an unguarded write. The tech lead agreed one ALLOW line in `tools/safety/route-sweep.ts`, worded like the CP1-PORTAL-Q lines (comment 7722822085, 09:25 IST). That line is the only change; no app, test or migration change. `route-sweep.ts --self-test` passes, the sweep passes on this head (646 writes, 41 on the reviewed list) and on a test merge with main (647 writes, 41 on the list), and the own-migration guard passes on the test merge.
Round 4 (`24216598..e1dbe538`, diff only): **Approve e1dbe53801ea1c8e0692d9ea830b96313c7a131b**, no finding (notes: `qa/reviews/claude-runtime-portal-pay.review-r4.md`).

## Round 1 answers
* Review I1 = break M1 (an expired card page with two live links): fixed in `session()` (`pay_page_link_hash`, `pay_page_turn`); fail test `PAY Y6` (email, portal, email, portal: each a live page; a repeat the same page) failed on 2ef1d0c (pages 404 ×4) and passes now.
* Review I2 (the person wall unproven): `PAY Y1`/`Y4` now bill another person and a company on Client A's own case: no to-do, the door 404.
* Review I3 (44 px) and I4 (focus): Pay is `max-sm:h-11`; busy uses `aria-busy`/`aria-disabled` (never `disabled`), no aria-label over the words, a failure's message takes focus; `PAYB B1b` checks both.
* Review N5 = break m4: a 404 says "may be paid already" and refetches the to-dos; anything else says check your connection and try again (`PAYB B1b`).
* Break m1: staff `makeLink` ends the portal's link too (`PAY Y3`). A portal link that outlives a suspended account or a switched-off portal is AG10-D4 ("every no-login link keeps working when the portal is Suspended or Revoked"): kept.
* Break m2: the portal Pay door is limited (Sample 10 a minute per account and to-do, then 429, nothing written; `PAY Y7`).
* Break m3 = I4, m5 = I3: fixed. Review N6 (one read per invoice): kept (Sample sizes; noted).

## Round 2 answers
* Review R2-1 (Important) = break R2-m1: a Pay that answers 404 (paid since Home loaded) was told inside the row, which the refetch removed, so focus fell to the page. Now the To do section itself says "Invoice INV-… can't be paid here now: it may be paid already", with focus on it (`HomePage`'s `onGone`); fail test `PAYB B5` pays a second invoice for real after Home loads, then presses Pay: the row goes, the message stays, focus on it. B1b now fakes only 500 and 429.
* Review R2-2 = break R2-m2: a 429 says "Too many tries just now. Wait a minute and try again." (`PAYB B1b`).
* Review R2-3 = break R2-m3 (two API processes): the turn write's count is checked; a lost write is logged (`card_pay_page_turn_lost`), and the next click on either link reads the turn. One process today (`oneAtATime`): for the Lead's register, `oneAtATime` and the Pay limit are per process, a row before the API runs as several.
* Review R2-4: `makeLink` reads both link hashes in one read.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md, the 68 open PRs (GitHub API, 15 Dec: #6838 is CP1-PORTAL-SIGN on signing files, #7146 the switch UI; neither names a pay door) and main's code (`portal_pay`, `clientLink`, `door: "pay"`); found CP1-MONEY-DOOR (the row's own split: it owns the pay page and the trust request's email), none else.

Docs read: none (no new library API: NestJS `@Post`/`@HttpCode`/`@Optional`, Prisma `findMany`/`updateMany`/`$transaction` and React `useState` as already used in these modules).

Done when (the row): `tests/check_cp1_portal_pay.ts`, each with a pass and a fail: a Sample client's payment to-do opens the pay page for that invoice, amount and currency as the email's (pass); another client's or another firm's invoice, a paid or cancelled invoice, a trust request out of the client's scope, and a portal-off case → the one 404 (fail); after the portal issue the emailed link still opens the same invoice; the portal issue writes one audit line and stores no raw token; no staff key is needed and staff `makeLink` still needs `agent/payment:online`; `tests/check_fo7*` pay checks pass unchanged; breaker run (money, permissions). The check passes twice.

Stop after 3 tries on any one step.

## Questions (answered by the tech lead, Lead 3: comments 7720997979, 07:53 IST, and 7722061768, 08:55 IST)
Answers: (1) agreed, no guessed case: the to-do stays keyed on `case_id`; (2) agreed, only invoices billed to the signed-in client's own person, until the founder says otherwise; (3) agreed, `web/src/modules/portal/home-page.tsx` stays in this PR's scope. The migration is read as additive (08:55 IST); round 3 allowed, diff only.

## Follow-ups (rows the tech lead adds to BACKLOG in the next records PR)
* Client money sets a case on a draft invoice (FO-7b), so payment to-dos appear on real invoices (Question 1).
* A shared lock and limit (in the database or a shared store) for `oneAtATime` and the portal Pay limit, before the API runs as several instances (review R2-3, break R2-m3).

The questions as first asked:
1. **Invoices carry no case today.** No route sets `money_invoice.case_id` (`client-money/invoices/drafts.ts:91` creates every draft without one), so on a real copy no payment to-do appears until an invoice carries its case. The check gives its Sample invoices a case by SQL on the draft. Recommendation: a follow-up row for client money to take a case on a draft (FO-7b), rather than guessing a case for a case-less invoice here.
2. **Whose invoices.** Only invoices billed to the signed-in client's own person count (not a company's, nor a family member's on the same case). Recommendation: keep that until the founder says otherwise.
3. **Home touched.** The row names api files only, but Home's reader (`door: z.literal("questions")`) would refuse a "pay" door, so Home needs the button. Recommendation: keep it here (small, no new screen); screens can restyle later.

## Checks and results
* `tests/check_cp1_portal_pay.ts` on a fresh isolated copy of the round-2 tree (`zsh studio/tools/isolated.sh runtime_pay3 4437 start --ttl 120 AI_LIVE=off PLATFORM_IDENTITY=local`): **25/25, twice** on the round-2 tree and again on the round-3 tree (fresh copy `runtime_pay4` :4438; exit 0 each). Round 1 used 3 tries on the first version (test setup only, never the code).
* `tests/check_cp1_portal_pay_browser.ts` at 1440 px (and 375 px) on the same copy: **14/14** on the round-3 tree (Home's to-do with "Amount due CAD 1,385.00", Pay → `/money/pay/<token>` with the same number and amount as the emailed link, the emailed link still opens it, paid → gone; axe WCAG 2.2 AA: none).
* Unchanged checks, each exit 0, 0 failed, re-run on the round-2 tree: `check_fo7c_pay_link` 52, `check_fo6j_sign_then_pay` 58, `check_fo7c_card_payments` 57, `check_fo7c2b_fake_pay_page` 25 (standalone); `check_cp1_portal_todo` 20/20, `check_cp1_portal_todo_browser` 14/14 (fresh copy :4437), `check_cp1_portal_q` 39/39 (round 1 copy); `check_cp1_portal_switch` 34, `check_pf11_firm_export` 82, `check_pf26_person_export` 64, `check_pf26_services_money_export` 19, `check_fo7a_money_schema` 122, `check_pf12_walls` 111.
* `run-suites.sh --changed` selects every suite (a migration is shared): run instead the suites of the touched files, above; the PR's GitHub check runs the rest.
* `product/tools/check-migration-additive.sh`: 59 passed, 0 failed. `graph.mjs --check`: exit 0. `count-any.mjs`: 413, the base's 413. `npm run typecheck`: no new type errors (15 known, 0 new).
* `module-cards.py pr`: row files `client-money/MODULE.rows/CP1-PORTAL-PAY.md`, `MODULE.cases.rows/CP1-PORTAL-PAY.md`. Pre-existing: `MODULE.cases.md` is 41 lines on main (over 40), not touched here.

**On the demo:** (after merge) a client whose case has the portal on and an issued invoice on that case sees "Invoice INV-…, To pay, Amount due CAD …" under "To do" on `/portal/sample-firm`; "Pay Invoice INV-…" opens the same pay page as the emailed link.

Cost: US$0 (no model call, no vendor call; the fake card rail).
