// CONNECT-DISPUTES-REFUNDS (vendor audit item 3; FO-7c, R1.57; AG-6-1 rule 7, AG-6-23, AG-16-16; P-567 (3)): a chargeback
// or a failed card refund never leaves an invoice reading as paid.
//   * The hook (card/account.ts) hands each dispute event (charge.dispute.created / .updated / .closed) and each refund
//     event (refund.updated, refund.failed) here inside its own transaction, after the signature and with the event's
//     receipt stored once (webhook_receipt): the same event again changes nothing.
//   * The dispute or the refund is read again from the rail on the account the event came from (never the event's body),
//     so events in any order converge on what the processor says now.
//   * A dispute names a card payment of this firm (its payment intent): its state (OPEN, WON, LOST, from Stripe's status)
//     is written as a new money_card_dispute step only when it differs from the newest one, with one audit line. OPEN:
//     the invoice reads "Disputed" and the amount is outstanding again; LOST: the reversal is recorded (the amount stays
//     outstanding); WON: "Paid" again. Opened and lost tell each Owner (one home item, AG-16-16).
//   * A refund that failed (refund.failed, or a refund read as failed or canceled) and is one of this firm's card refunds
//     (money_refund, route CARD, its stripe_refund_id) gets one money_refund_failure row: the refund no longer counts, so
//     its amount is owed back to the client again (paid over on the invoice), one audit line, and each Owner told.
//   * Anything that is not ours (no payment or refund of this firm names it, another currency) is ignored with a reason
//     on the receipt, never a 500 the processor retries for days.
// Readings: chargebacks and failed refunds in the books: Unconfirmed: no accountant.
import type { MoneyCardDisputeState, Prisma } from "@prisma/client";
import type { AuditPort } from "../../../../ports/audit.ts";
import { NOTIFICATION_KIND, type NotificationKind, type NotificationPort } from "../../../../ports/notifications.ts";
import { firmScope } from "../../platform/firm-scope.ts";
import { logPort } from "../../platform/observability/log.ts";
import { MONEY } from "../invoices/drafts.ts";
import { CARD_ACTOR } from "../invoices/money.ts";
import type { CardPayments } from "./payments.ts";
import { DISPUTE_EVENT_TYPES, REFUND_EVENT_TYPES, RailAccountGone, RailNotOurs, type CardRail, type RailDispute, type RailEvent, type RailRefund } from "./rail.ts";

type Tx = Prisma.TransactionClient;
/** `payments` (break M1): a dispute can reach us before the payment's own event; the disputed intent succeeded, so it is
 *  recorded first through the payment recorder, then the dispute applies to it. */
export type CardDisputePorts = { rail: CardRail; audit: AuditPort<Tx>; notifications?: NotificationPort<Tx> | null; payments?: Pick<CardPayments, "paid"> | null };

/** Stripe's dispute status (Disputes.d.ts Dispute.Status, stripe 23.1.0) to our state. Closed in the firm's favour
 *  (won; warning_closed: an inquiry closed with no chargeback; prevented) gives the money back; lost is the reversal; every
 *  other status (needs_response, under_review, warning_*, appeal_*, and any word Stripe adds later) is open: never paid. */
export function disputeState(status: string): MoneyCardDisputeState {
  if (status === "won" || status === "warning_closed" || status === "prevented") return "WON";
  if (status === "lost") return "LOST";
  return "OPEN";
}
/** Stripe's refund statuses that mean the money did not reach the client (Refunds.d.ts Refund.status). */
const REFUND_FAILED = new Set(["failed", "canceled"]);
const codeOf = (c: string | null | undefined) => (c && /^[a-z0-9_]{1,60}$/.test(c) ? c : "unknown");
const WORDS: Record<MoneyCardDisputeState, string> = { OPEN: "disputed by the card holder's bank: the amount is outstanding again until the dispute closes", LOST: "lost to the card holder's bank: the money was taken back (reversal recorded) and the amount is outstanding", WON: "closed in the firm's favour: the payment counts again" };
const ACTION: Record<MoneyCardDisputeState, string> = { OPEN: "payment.card_disputed", LOST: "payment.card_dispute_lost", WON: "payment.card_dispute_won" };

export class CardDisputes {
  constructor(private readonly p: CardDisputePorts) {}

  /** Whether the hook hands this event here. */
  static handles(type: string): boolean { return DISPUTE_EVENT_TYPES.has(type) || REFUND_EVENT_TYPES.has(type); }

  /** One verified dispute or refund event of `firmId`'s connected account, in the hook's transaction. Answers the receipt's outcome. */
  async onEvent(tx: Tx, firmId: string, ev: RailEvent & { account: string }, after: (() => Promise<void>)[] = []): Promise<string> {
    const row = await tx.moneyPaymentAccount.findFirst({ where: firmScope(firmId, { stripeAccountId: ev.account }), select: { id: true } });
    if (!row) return "not this firm's account now: ignored";
    return DISPUTE_EVENT_TYPES.has(ev.type) ? this.dispute(tx, firmId, ev, after) : this.refund(tx, firmId, ev);
  }

  private async read<T>(what: string, f: () => Promise<T>): Promise<T | string> {
    try { return await f(); } catch (e) {
      // A removed account cannot be read: the receipt says so and a person checks the firm's own dashboard (as payments.ts).
      if (e instanceof RailAccountGone) return `the account cannot be read: the ${what} was not recorded`;
      if (e instanceof RailNotOurs) return `not ours (${e.message}): ignored`;
      throw e;
    }
  }

  private async dispute(tx: Tx, firmId: string, ev: RailEvent & { account: string }, after: (() => Promise<void>)[]): Promise<string> {
    if (!ev.dispute) return "no dispute named: nothing to record";
    const d = await this.read<RailDispute>("dispute", () => this.p.rail.readDispute(ev.account, ev.dispute!));
    if (typeof d === "string") return d;
    if (d.id !== ev.dispute || !d.intent) return "the rail answered another dispute, or one naming no payment: nothing recorded";
    const f = firmScope(firmId).firmId;
    if (d.amountMinor <= 0) return "a dispute of no amount: nothing to record";   // break nit: never a 0.01 hold
    const find = () => tx.moneyPayment.findFirst({ where: firmScope(firmId, { stripePaymentIntentId: d.intent! }), select: { id: true, invoiceId: true, method: true, receivedInto: true, currency: true, amountMinor: true } });
    let pay = await find(), recorded = "";
    if (!pay && this.p.payments) {
      // Break M1: the dispute came before the payment's own event (or the poll). The intent is read from the rail and, if it
      // succeeded on one of our pay pages for this firm, recorded now by the one recorder, so the dispute is never dropped.
      const intent = await this.read("payment", () => this.p.rail.readPaymentIntent(ev.account, d.intent!));
      if (typeof intent !== "string" && intent.id === d.intent && intent.status === "succeeded") { recorded = `${await this.p.payments.paid(tx, firmId, intent, `dispute event ${ev.id}`, after)}; `; pay = await find(); }
    }
    if (!pay || pay.method !== "CARD" || pay.receivedInto !== "OPERATING" || !pay.invoiceId) return `${recorded}a dispute naming no card payment of this firm: ignored`;
    if (pay.currency !== d.currency) return "a dispute in another currency than its payment: ignored";
    const state = disputeState(d.status), amount = Math.min(Math.max(d.amountMinor, 1), pay.amountMinor);
    // Review round 2 (R2-I1): FO-7lk's lock order, as a refund, a payment by hand or from trust takes it (the party's trust
    // lock, then the invoice row), before the dispute's state is read: a refund at the same moment waits for this step, or
    // this step for the refund, so the refund's "what is left" always counts the dispute.
    const [lk] = await tx.$queryRaw<{ party: string | null; currency: string }[]>`select coalesce(person_id, company_id)::text as party, currency::text as currency from money_invoice where firm_id = ${f}::uuid and id = ${pay.invoiceId}::uuid`;
    if (lk?.party) await tx.$executeRaw`select money_trust_lock(${f}::uuid, ${lk.party}::uuid, ${lk.currency}::"MoneyCurrency")`;
    await tx.$queryRaw`select 1 from money_invoice where firm_id = ${f}::uuid and id = ${pay.invoiceId}::uuid for update`;
    const last = await tx.moneyCardDispute.findFirst({ where: firmScope(firmId, { stripeDisputeId: d.id }), orderBy: { seq: "desc" }, select: { state: true, amountMinor: true } });
    if (last && last.state === state && last.amountMinor === amount) return `dispute ${state.toLowerCase()}: no change`;
    if (!last && state === "WON") {
      // Closed in the firm's favour before we ever saw it open: nothing was held back, so nothing changes; written down once
      // (review N1: a later event about the same won dispute writes nothing more).
      if (await tx.auditEvent.findFirst({ where: firmScope(firmId, { action: "payment.card_dispute_won", detail: { path: ["disputeId"], equals: d.id } }), select: { id: true } })) return "dispute won (never seen open): already written down";
      await this.line(tx, firmId, "payment.card_dispute_won", pay.invoiceId, `A card payment of ${pay.currency} ${MONEY(amount)} was disputed and the dispute closed in the firm's favour; the payment counts as before.`, { disputeId: d.id, paymentId: pay.id, eventId: ev.id, status: d.status, amountMinor: amount }, null, "WON");
      return "dispute won (never seen open): no change";
    }
    await tx.moneyCardDispute.create({ data: { firmId: f, paymentId: pay.id, stripeDisputeId: d.id, state, amountMinor: amount, currency: pay.currency, eventId: ev.id } });
    const inv = await tx.moneyInvoice.findFirst({ where: firmScope(firmId, { id: pay.invoiceId }), select: { number: true } });
    // Break M5: credit kept from this payment is no longer backed while the bank holds it. Nothing a person chose is undone
    // here (the credit may be spent already); the line says what to do, and the database's kept-credit rule names it too.
    const [k] = state === "WON" ? [{ n: "0" }] : await tx.$queryRaw<{ n: string }[]>`select coalesce(sum(e.amount_minor + coalesce((select sum(r.amount_minor) from money_credit_entry r where r.firm_id = e.firm_id and r.reverses_entry_id = e.id), 0)), 0)::text as n
      from money_credit_entry e where e.firm_id = ${firmScope(firmId).firmId}::uuid and e.kind = 'KEPT' and e.payment_id = ${pay.id}::uuid`;
    const kept = Number(k.n), keptWords = kept > 0 ? ` ${pay.currency} ${MONEY(kept)} kept as credit from this payment is no longer backed: reverse the kept credit.` : "";
    await this.line(tx, firmId, ACTION[state], pay.invoiceId, `A card payment of ${pay.currency} ${MONEY(amount)} on ${inv?.number ?? "an invoice"} was ${WORDS[state]}.${keptWords}`,
      { disputeId: d.id, paymentId: pay.id, eventId: ev.id, status: d.status, amountMinor: amount, currency: pay.currency, keptCreditMinor: kept }, last?.state ?? null, state);
    if (state !== "WON") await this.tellOwners(tx, firmId, NOTIFICATION_KIND.CARD_PAYMENT_DISPUTED);
    return `${recorded}dispute ${last ? `${last.state} → ` : ""}${state} (${pay.currency} ${MONEY(amount)})`;
  }

  private async refund(tx: Tx, firmId: string, ev: RailEvent & { account: string }): Promise<string> {
    if (!ev.refund) return "no refund named: nothing to record";
    const r = await this.read<RailRefund>("refund", () => this.p.rail.readRefund(ev.account, ev.refund!));
    if (typeof r === "string") return r;
    if (r.id !== ev.refund) return "the rail answered another refund: nothing recorded";
    if (!REFUND_FAILED.has(r.status)) return `refund ${r.status.slice(0, 40)}: nothing to record`;
    const ours = await tx.moneyRefund.findFirst({ where: firmScope(firmId, { stripeRefundId: r.id, route: "CARD" as const }), select: { id: true, amountMinor: true, currency: true, paymentId: true, payment: { select: { invoiceId: true } }, failure: { select: { id: true } } } });
    if (!ours) { logPort.info("card_refund_failed_unmatched", { firmId, eventId: ev.id }); return "a failed refund naming no card refund of this firm: ignored"; }
    if (ours.failure) return "refund failed: already recorded";
    const reason = codeOf(r.failureReason ?? (r.status === "canceled" ? "canceled" : null));
    await tx.moneyRefundFailure.create({ data: { firmId: firmScope(firmId).firmId, refundId: ours.id, reason, eventId: ev.id } });
    const inv = ours.payment.invoiceId;
    await this.p.audit.record(tx, { firmId, actor: CARD_ACTOR, action: "payment.card_refund_failed", entity: "money_refund", entityKey: ours.id,
      summary: `A card refund of ${ours.currency} ${MONEY(ours.amountMinor)} did not reach the client (${reason}): it no longer counts as refunded, and the amount is owed back to the client again. Refund it another way.`,
      detail: { refundId: ours.id, paymentId: ours.paymentId, invoiceId: inv, eventId: ev.id, stripeRefundId: r.id, reason, amountMinor: ours.amountMinor, currency: ours.currency },
      before: { refunded: true }, after: { refunded: false, reason } });
    await this.tellOwners(tx, firmId, NOTIFICATION_KIND.CARD_REFUND_FAILED);
    return `refund failed (${reason}): ${ours.currency} ${MONEY(ours.amountMinor)} owed back to the client again`;
  }

  /** One audit line on the invoice (check_case_feed reads each AuditPort write's entity as a literal). */
  private async line(tx: Tx, firmId: string, action: string, invoiceId: string, summary: string, detail: Record<string, unknown>, before: MoneyCardDisputeState | null, after: MoneyCardDisputeState) {
    await this.p.audit.record(tx, { firmId, actor: CARD_ACTOR, action, entity: "money_invoice", entityKey: invoiceId, summary, detail: { ...detail, invoiceId }, before: before ? { dispute: before } : null, after: { dispute: after } });
  }

  /** AG-16-16: each active Owner gets one home item (a repeat marks it unread again, never a second one). */
  private async tellOwners(tx: Tx, firmId: string, kind: NotificationKind) {
    if (!this.p.notifications) return;
    const owners = await tx.platformStaff.findMany({ where: firmScope(firmId, { status: "ACTIVE" as const, grants: { some: { firmId, role: "OWNER" as const, endedAt: null } } }), select: { id: true }, orderBy: { id: "asc" } });
    for (const o of owners) await this.p.notifications.notify(tx, { staffId: o.id }, kind, { kind: "firm", id: firmScope(firmId).firmId });
  }
}
