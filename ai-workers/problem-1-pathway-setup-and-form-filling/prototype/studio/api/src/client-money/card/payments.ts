// FO-7c part 2b, part 1 (R1.57, R1.61; row FO-7c2b; shape screens/FO-7c/shape-r1.57.md row 2, Q2 and Q3, Lead 4 on #3633;
// AG-6-14, AG-6-16, AG-6-17, AG-16-17; P-567 (3), P-829): a card payment recorded from the processor's word, never from
// the client's return to the site.
//   * The hook (card/account.ts) hands each payment event here inside its own transaction, after the signature and with
//     the event's receipt stored once. The intent is read again from the rail on the account the event came from (the
//     event's body is never trusted for an amount), and its `firm_id` metadata must be the account's own firm, else
//     nothing is paid (DW4).
//   * Succeeded: one payment through FO-7b's recorder (`InvoiceMoney.recordCard`: CARD, OPERATING only, a receipt,
//     `payment.succeeded` once; the intent's id is the key, so a retried event, a second event of the same intent and the
//     poll make one payment). The receipt's email goes after the commit.
//   * Declined: one audit line `payment.card_failed` on the invoice with the processor's words and its decline code and one
//     `payment.failed` event (shape Q3: no migration); nothing else changes. Never card data: the words are Stripe's
//     message for the client (no number or expiry), and any long run of digits in them is cut out anyway.
//   * What cannot be booked (another firm's invoice, a draft, a deposit, another currency) is one audit line
//     `payment.card_not_recorded` for a person to refund; the event is still handled once.
// Legal reading of card money into operating: Unconfirmed: no counsel.
import type { Prisma, PrismaClient } from "@prisma/client";
import type { AuditPort } from "../../../../ports/audit.ts";
import { MONEY_EVENT, PaymentFailedPayload } from "../../../../ports/client-money.ts";
import { firmScope } from "../../platform/firm-scope.ts";
import { logClientAct, type ClientAct } from "../../front-office/activity/client-acts.ts";
import { logPort } from "../../platform/observability/log.ts";
import { MONEY, UUID } from "../invoices/drafts.ts";
import { DECLINED } from "./failures.ts";
import { CARD_ACTOR, NO_SUCH_INVOICE, type InvoiceMoney, type NotRecordedCode } from "../invoices/money.ts";
import { RailAccountGone, RailNotOurs, type CardRail, type RailEvent, type RailIntent } from "./rail.ts";

type Tx = Prisma.TransactionClient;
/** clientActs (CP1-ACTIVITY): the database a confirmed payment's client act is written with, after the commit; none, none written. */
export type CardPaymentPorts = { rail: CardRail; audit: AuditPort<Tx>; money: Pick<InvoiceMoney, "recordCard" | "sendCardReceipt">; clientActs?: PrismaClient };

/** The processor's words as shown: one line, at most 200 characters, no run of 8 or more digits (never a card number) and
 *  no month/year (never an expiry). */
export function declineWords(message: string): string {
  // Break round 1 (m1): full-width digits folded (NFKC), invisible and direction-changing characters dropped, spaces
  // collapsed first; then any run of 8+ digits with any separators between them, and any month/year, is cut.
  // eslint-disable-next-line no-control-regex -- control characters are what this strips
  const one = String(message).normalize("NFKC").replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ").replace(/[\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, "").replace(/\s+/g, " ")
    // Round 2 (n3): a digit of any script, then 7 more with up to 3 non-letter, non-digit characters between each.
    .replace(/\p{Nd}(?:[^\p{L}\p{Nd}]{0,3}\p{Nd}){7,}/gu, "[number removed]").replace(/\b\d{1,2}\s*[/-]\s*\d{2,4}\b/g, "[date removed]").trim();
  return [...(one || DECLINED)].slice(0, 200).join("");
}
/** An intent our pay page made: its `firm_id` and `invoice_id` are both uuids (card/pay.ts sets both); the poll asks the
 *  same. A uuid naming another firm is still ours to write down (DW4); a sale of the firm's own tools is not (round 2 n1,
 *  nit 1), nor one carrying a firm id but no invoice id (Copilot on #4722). */
const fromOurPage = (i: RailIntent) => UUID.test(String(i.metadata.firm_id ?? "")) && UUID.test(String(i.metadata.invoice_id ?? ""));
const codeOf = (c: string | null) => (c && /^[a-z0-9_]{1,60}$/.test(c) ? c : null);

export class CardPayments {
  constructor(private readonly p: CardPaymentPorts) {}

  /** One verified payment event of `firmId`'s connected account, in the hook's transaction. Answers the receipt's outcome. */
  async onEvent(tx: Tx, firmId: string, ev: RailEvent & { account: string }, after: (() => Promise<void>)[]): Promise<string> {
    const row = await tx.moneyPaymentAccount.findFirst({ where: firmScope(firmId, { stripeAccountId: ev.account }), select: { id: true } });
    if (!row) return "not this firm's account now: ignored";
    const intentId = ev.intent;
    if (!intentId) return "no payment intent named: nothing to record";
    let intent: RailIntent;
    try { intent = await this.p.rail.readPaymentIntent(ev.account, intentId); } catch (e) {
      if (e instanceof RailAccountGone) return this.unread(tx, firmId, ev, intentId);   // break round 1 (m3): written down for a person
      if (e instanceof RailNotOurs) return `not ours (${e.message}): ignored`;   // review round 1 I2: never a 500 the processor retries for days
      throw e;
    }
    if (intent.id !== intentId) return "the rail answered another intent: nothing recorded";
    if (intent.status === "succeeded") return this.paid(tx, firmId, intent, `event ${ev.id}`, after);
    if (ev.type === "payment_intent.payment_failed" && intent.failure) return this.declined(tx, firmId, intent, ev.id);
    return `intent ${intent.status.slice(0, 40)}: nothing to record`;
  }

  /** A succeeded intent of `firmId`'s account (the hook's or the poll's), recorded once. */
  async paid(tx: Tx, firmId: string, intent: RailIntent, from: string, after: (() => Promise<void>)[]): Promise<string> {
    if (intent.status !== "succeeded") return "not succeeded: nothing recorded";
    // Review round 1 (I1): the firm's own sales on its own account (full dashboard) name neither: not ours, nothing written.
    if (!fromOurPage(intent)) return "not one of our pay pages: ignored";
    const named = String(intent.metadata.firm_id ?? "").toLowerCase();
    if (named !== firmScope(firmId).firmId) return this.notRecorded(tx, firmId, intent, null, "the payment names another firm (or none); nothing was paid", "other_firm");   // DW4
    const invoiceId = String(intent.metadata.invoice_id ?? "");
    const r = await this.p.money.recordCard(tx, firmId, invoiceId, { intentId: intent.id, amountMinor: intent.amountMinor, currency: intent.currency });
    // The invoice is named on the line only when it is this firm's (never another firm's id on this firm's trail).
    if ("notRecorded" in r) return this.notRecorded(tx, firmId, intent, r.notRecorded !== NO_SUCH_INVOICE && UUID.test(invoiceId) ? invoiceId.toLowerCase() : null, r.notRecorded, r.code);
    if (r.replayed) return "already recorded: no second payment";
    after.push(async () => { await this.p.money.sendCardReceipt(firmId, r.paymentId); });
    // CP1-ACTIVITY: the client's confirmed card payment leaves one PAID act after the commit (fire-and-forget); an invoice
    // to a company, or a person with no client record, gets the history line only. A replayed or refused one returned above.
    const db = this.p.clientActs;
    if (db) {
      const inv = await tx.moneyInvoice.findFirst({ where: firmScope(firmId, { id: invoiceId.toLowerCase() }), select: { personId: true, caseId: true } });
      if (inv?.personId) {
        const act: ClientAct = { firmId, personId: inv.personId, kind: "PAID", caseId: inv.caseId ?? null, source: "pay-link", sourceRef: r.paymentId, actor: `person:${inv.personId}` };
        after.push(async () => { logClientAct(db, act); });
      }
    }
    return `recorded ${intent.currency} ${MONEY(intent.amountMinor)} from ${from}${r.extraMinor ? ` (${MONEY(r.extraMinor)} extra)` : ""}`;
  }

  /** A declined attempt: one audit line with the processor's words and one `payment.failed`; the invoice is unchanged. */
  private async declined(tx: Tx, firmId: string, intent: RailIntent, eventId: string): Promise<string> {
    const named = String(intent.metadata.firm_id ?? "").toLowerCase(), invoiceId = String(intent.metadata.invoice_id ?? "").toLowerCase();
    if (!fromOurPage(intent) || named !== firmScope(firmId).firmId || !UUID.test(invoiceId)) return "a declined card naming no invoice of this firm: nothing recorded";
    const inv = await tx.moneyInvoice.findFirst({ where: firmScope(firmId, { id: invoiceId }), select: { number: true, currency: true } });
    if (!inv) return "a declined card naming no invoice of this firm: nothing recorded";
    // Copilot on #4722: a decline in another currency than the invoice's is not one of its pay page's attempts. No money
    // was taken, so there is nothing to refund and nothing is written down.
    if (intent.currency !== inv.currency) return "a declined card in another currency than the invoice's: nothing recorded";
    const words = declineWords(intent.failure?.message ?? DECLINED), code = codeOf(intent.failure?.code ?? null);
    await this.p.audit.record(tx, { firmId, actor: CARD_ACTOR, action: "payment.card_failed", entity: "money_invoice", entityKey: invoiceId,
      summary: `A card payment of ${intent.currency} ${MONEY(intent.amountMinor)} on ${inv.number ?? "an invoice"} was declined: ${words}`,
      detail: { invoiceId, intentId: intent.id, eventId, words, code, amountMinor: intent.amountMinor, currency: intent.currency }, before: null, after: null });
    await tx.moduleEvent.create({ data: { firmId: firmScope(firmId).firmId, type: MONEY_EVENT.PAYMENT_FAILED, subjectId: invoiceId,
      payload: PaymentFailedPayload.parse({ invoiceId, externalId: intent.id, amountMinor: intent.amountMinor, currency: intent.currency, code }) } });
    return `declined${code ? ` (${code})` : ""}: invoice unchanged`;
  }

  /** A payment event of an account we can no longer read (the firm removed us): the intent's figures are unknown here, so
   *  a person checks it in the firm's own dashboard. Once per intent. */
  private async unread(tx: Tx, firmId: string, ev: RailEvent & { account: string }, intentId: string): Promise<string> {
    if (ev.type === "payment_intent.payment_failed") return "the account cannot be read: a declined card, nothing recorded";
    // Break round 2 (n2): a payment already booked from this intent is not written down as unrecorded.
    if (await tx.moneyPayment.findFirst({ where: firmScope(firmId, { stripePaymentIntentId: intentId }), select: { id: true } })) return "the account cannot be read: already recorded";
    if (await tx.auditEvent.findFirst({ where: firmScope(firmId, { action: "payment.card_not_recorded", detail: { path: ["intentId"], equals: intentId } }), select: { id: true } })) return "the account cannot be read: already written down";
    await this.p.audit.record(tx, { firmId, actor: CARD_ACTOR, action: "payment.card_not_recorded", entity: "money_payment_account", entityKey: firmScope(firmId).firmId,
      summary: "A card payment event came after the payment account was disconnected, so it could not be read or recorded. Check it in the firm's own payment dashboard and record or refund it.",
      detail: { intentId, eventId: ev.id, why: "the account cannot be read" }, before: null, after: null });
    return "the account cannot be read: written down";
  }

  private async notRecorded(tx: Tx, firmId: string, intent: RailIntent, invoiceId: string | null, why: string, code: NotRecordedCode): Promise<string> {
    // Once per intent: the poll looks at the same intent every hour for three days.
    if (await tx.auditEvent.findFirst({ where: firmScope(firmId, { action: "payment.card_not_recorded", detail: { path: ["intentId"], equals: intent.id } }), select: { id: true } })) return `not recorded (already written down): ${why}`;
    // PF-23m DW1: the log line holds the fixed code, never the reason's words (those go on the audit line only).
    logPort.warn("card_payment_not_recorded", { firmId, intentId: intent.id, code });
    const summary = `A card payment of ${intent.currency} ${MONEY(intent.amountMinor)} was taken on this firm's account but not recorded: ${why}. Refund it from the payment account.`;
    const detail = { intentId: intent.id, why, code, amountMinor: intent.amountMinor, currency: intent.currency };
    // Two literal entities (check_case_feed reads each AuditPort write's entity as a literal).
    if (invoiceId) await this.p.audit.record(tx, { firmId, actor: CARD_ACTOR, action: "payment.card_not_recorded", entity: "money_invoice", entityKey: invoiceId, summary, detail: { ...detail, invoiceId }, before: null, after: null });
    else await this.p.audit.record(tx, { firmId, actor: CARD_ACTOR, action: "payment.card_not_recorded", entity: "money_payment_account", entityKey: firmScope(firmId).firmId, summary, detail, before: null, after: null });
    return `not recorded: ${why}`;
  }
}
