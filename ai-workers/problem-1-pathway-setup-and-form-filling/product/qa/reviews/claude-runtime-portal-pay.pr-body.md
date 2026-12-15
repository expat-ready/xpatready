Title: migration: runtime: CP1-PORTAL-PAY (R1.62, R1.57) — a signed-in client's payment to-do opens the same no-login pay page; the emailed link keeps working

Migration: one nullable column on `money_invoice` (client money's own table), one check, one partial unique index; additive (`20261215100000_client-money__cp1_portal_pay`, with `rollback.sql`). The Lead reads it (P-601), and reads the diff before the label (money). Shared contract changed (additive): `contracts/portal-todos.ts` (a "payment" kind, status "To pay", door "pay", amount and currency). In flight beside it: #6838's migration on `fo_signer` (P-228: two additive migrations on different tables).

**What and why.** GJ10's pay door (R1.62 client portal, R1.57 card payment; CP-1-60, CP-1-20, MS-D6(3), MS-D22(1), AG10-D4; CP1-PORTAL-TODO door 3; Lead 18 on #6716). A client could pay only from the emailed link: `CardPay.makeLink` needs a staff scope and `agent/payment:online`, and it replaces the one stored hash, so a second issue would kill the emailed link.

**Plan.**
1. Client money, through its public interface (`api/src/client-money/card/pay.ts`):
   * `CardPay.clientDue(firmId, personId, caseIds)`: the client's invoices that take a pay link now (`notPayable`: issued, not a deposit, not credited, written off or refunded, something due), billed to the client's own person on the named cases, with the amount due; writes nothing.
   * `CardPay.clientLink(firmId, personId, caseId, invoiceId, actor)`: under the invoice's row lock, a fresh firm-first token; only its SHA-256 is stored, in the new `money_invoice.portal_pay_token_hash` (a new portal issue replaces only the portal's own earlier one); one audit line `invoice.portal_pay_link_made` as the client (`person:<id>`). `pay_link_token_hash` (the emailed link) is never read or written there. Anything else is the one 404.
   * The public door (`read`, `session`) opens an invoice by either hash: the same pay page, amount and currency.
   * The person export drops the new hash as it drops the emailed one (`person-export.ts`); the firm export drops it by its name (a `token` column).
2. `api/src/portal-todos.ts`: a "To pay" to-do per such invoice on each own, open, portal-on case (`door: "pay"`, amount due, the invoice's due date), and `POST /api/portal/todos/:id/pay` → the pay page's path. Another client's or firm's, paid, cancelled, portal-off or malformed → the portal's one 404. No staff key; staff `makeLink` unchanged.
3. Portal Home (`web/src/modules/portal/home-page.tsx`, knock-on, see Questions): a payment to-do shows its amount due and a "Pay Invoice INV-…" button that asks for the path and opens the pay page. The pay page itself (`pay-page.tsx`, CP1-MONEY-DOOR's) is not touched.

**Status.** Steps 1-3 built; `npm run typecheck` no new errors. Check `tests/check_cp1_portal_pay.ts`: being written.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md, the 68 open PRs (GitHub API, 15 Dec: #6838 is CP1-PORTAL-SIGN on signing files, #7146 the switch UI; neither names a pay door) and main's code (`portal_pay`, `clientLink`, `door: "pay"`); found CP1-MONEY-DOOR (the row's own split: it owns the pay page and the trust request's email), none else.

Docs read: none (no new library API: NestJS `@Post`/`@HttpCode`/`@Optional`, Prisma `findMany`/`updateMany`/`$transaction` and React `useState` as already used in these modules).

Done when (the row): `tests/check_cp1_portal_pay.ts`, each with a pass and a fail: a Sample client's payment to-do opens the pay page for that invoice, amount and currency as the email's (pass); another client's or another firm's invoice, a paid or cancelled invoice, a trust request out of the client's scope, and a portal-off case → the one 404 (fail); after the portal issue the emailed link still opens the same invoice; the portal issue writes one audit line and stores no raw token; no staff key is needed and staff `makeLink` still needs `agent/payment:online`; `tests/check_fo7*` pay checks pass unchanged; breaker run (money, permissions). The check passes twice.

Stop after 3 tries on any one step.

## Questions
1. **Invoices carry no case today.** No route sets `money_invoice.case_id` (`client-money/invoices/drafts.ts:91` creates every draft without one), so on a real copy no payment to-do appears until an invoice carries its case. The check gives its Sample invoices a case by SQL on the draft. Recommendation: a follow-up row for client money to take a case on a draft (FO-7b), rather than guessing a case for a case-less invoice here.
2. **Whose invoices.** Only invoices billed to the signed-in client's own person count (not a company's, nor a family member's on the same case). Recommendation: keep that until the founder says otherwise.
3. **Home touched.** The row names api files only, but Home's reader (`door: z.literal("questions")`) would refuse a "pay" door, so Home needs the button. Recommendation: keep it here (small, no new screen); screens can restyle later.

## Checks and results
(to come)

**On the demo:** (after merge) a client whose case has the portal on and an issued invoice on that case sees "Invoice INV-…, To pay, Amount due CAD …" under "To do" on `/portal/sample-firm`; "Pay Invoice INV-…" opens the same pay page as the emailed link.

Cost: US$0 (no model call, no vendor call; the fake card rail).
