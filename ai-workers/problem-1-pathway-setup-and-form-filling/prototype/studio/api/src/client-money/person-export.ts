// PF-26 part 4 (R1.34; AG-2-93 rules 3, 4, 5; SA-11-40; shape product/screens/PF-26/shape.md, part 4, "invoices, payments,
// trust entries of the person only"): client money's sections of one person's export (module `client-money`, one of
// part 2's REQUIRED_MODULES). For the person record and every earlier record merged into it (`s.records`, FO-9b's lineage),
// complete and unmasked (rule 5), every row whose bill-to party is that person:
// * invoices, with their lines, credit notes, write-off and payment plans (instalments);
// * payments on those invoices or on the person's trust requests, with their refunds and receipt;
// * trust requests; trust entries on the person's own ledger; trust entries paid out to the person from another ledger
//   (`payee_person_id`), with the ledger's owner left out (that is another party's ledger: rule 3);
// * credit entries (money held to the person's credit); move lines (operating ↔ trust moves for the person);
// * the person's tax treatment.
// Left out, with why: an invoice's and a trust request's pay-link token hash, an invoice's portal pay-link hash and its card-page link hash and turn (CP1-PORTAL-PAY; plumbing) (credentials, not data about the person); money_to_move and
// money_trust_shortfall (views worked out from the trust entries already here). A company's money is the company's: a
// contact of a company is never its bill-to party here (rule 3: "for a company, each contact is exported through their
// own person record"). Nothing here is soft-deleted (a reversal is its own row), so no item carries `deleted`.
// Read-only; the job's one transaction, in the firm's scope. Legal reading Unconfirmed: no counsel.
import type { Prisma } from "@prisma/client";
import type { ExportItem, ExportSubject, PersonExporter } from "../../../ports/person-export.ts";
import { firmScope } from "../platform/firm-scope.ts";

type Tx = Prisma.TransactionClient;
/** The row without the named columns (a credential, or another party's data: left out on purpose, said in the header). */
const drop = (row: object, ...keys: string[]): Record<string, unknown> => Object.fromEntries(Object.entries(row).filter(([k]) => !keys.includes(k)));

/** A row as plain JSON: times as ISO strings, a counter as text, nested rows the same, every other value as stored. */
const plainRow = (row: Record<string, unknown>): ExportItem =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [k, plainValue(v)])) as ExportItem;
const plainValue = (v: unknown): unknown =>
  v instanceof Date ? v.toISOString() : typeof v === "bigint" ? v.toString() : Array.isArray(v) ? v.map(plainValue)
    : v && typeof v === "object" ? plainRow(v as Record<string, unknown>) : (v ?? null);

const byTime = [{ createdAt: "asc" as const }, { id: "asc" as const }];

export const clientMoneyExporter: PersonExporter<Tx> = {
  module: "client-money",
  declares: ["invoices", "payments", "trust-requests", "trust-entries", "trust-paid-to-person", "credit-entries", "moves", "tax-treatment"],
  async sections(tx: Tx, s: ExportSubject) {
    const mine = { personId: { in: s.records } };
    const invoices = await tx.moneyInvoice.findMany({ where: firmScope(s.firmId, mine), orderBy: byTime,
      include: { lines: { orderBy: { position: "asc" } }, creditNotes: { orderBy: byTime }, writeOff: true, paymentPlans: { orderBy: byTime, include: { instalments: true } } } });
    const requests = await tx.moneyTrustRequest.findMany({ where: firmScope(s.firmId, mine), orderBy: byTime });
    const payments = await tx.moneyPayment.findMany({ where: firmScope(s.firmId, { OR: [{ invoiceId: { in: invoices.map((i) => i.id) } }, { trustRequestId: { in: requests.map((r) => r.id) } }] }),
      orderBy: [{ receivedAt: "asc" }, { id: "asc" }], include: { refunds: { orderBy: byTime }, receipt: true } });
    const entries = await tx.moneyTrustEntry.findMany({ where: firmScope(s.firmId, mine), orderBy: [{ currency: "asc" }, { seq: "asc" }, { id: "asc" }] });
    // Paid to the person out of another ledger: only the payout's own fields. That ledger's owner, running balance, place in
    // it, case and linked rows are the other person's (rule 3; break R1.34 finding 2), so the fields are chosen, not dropped.
    const paidTo = await tx.moneyTrustEntry.findMany({ where: firmScope(s.firmId, { payeePersonId: { in: s.records }, OR: [{ personId: null }, { personId: { notIn: s.records } }] }), orderBy: byTime,
      select: { id: true, kind: true, amountMinor: true, currency: true, payeePersonId: true, payeeName: true, payeeReason: true, refundMethod: true, refundedOn: true, refundReference: true, reason: true, createdAt: true } });
    const credits = await tx.moneyCreditEntry.findMany({ where: firmScope(s.firmId, mine), orderBy: byTime });
    const moves = await tx.moneyMoveLine.findMany({ where: firmScope(s.firmId, mine), orderBy: byTime });
    const tax = await tx.moneyPartyTaxTreatment.findMany({ where: firmScope(s.firmId, mine), orderBy: [{ updatedAt: "asc" }, { id: "asc" }] });
    return [
      { name: "invoices", title: "Invoices", items: invoices.map((i) => plainRow(drop(i, "payLinkTokenHash", "portalPayTokenHash", "payPageLinkHash", "payPageTurn"))) },
      { name: "payments", title: "Payments, refunds and receipts", items: payments.map(plainRow) },
      { name: "trust-requests", title: "Requests for money in trust", items: requests.map((r) => plainRow(drop(r, "payLinkTokenHash"))) },
      { name: "trust-entries", title: "Trust ledger", items: entries.map(plainRow) },
      { name: "trust-paid-to-person", title: "Trust money paid to the person", items: paidTo.map(plainRow) },
      { name: "credit-entries", title: "Credit held for the person", items: credits.map(plainRow) },
      { name: "moves", title: "Moves between trust and operating", items: moves.map(plainRow) },
      { name: "tax-treatment", title: "Tax treatment", items: tax.map(plainRow) },
    ];
  },
};
