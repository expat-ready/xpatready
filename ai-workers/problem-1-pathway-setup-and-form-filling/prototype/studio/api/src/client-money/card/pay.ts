// FO-7c part 2a (R1.57; brief design/briefs/FO-7c.md part 2, as shaped in product/screens/FO-7c/shape-r1.57.md and
// approved by Lead 4 on #3633; AG-6-14 rules 2-3, 10; AG-6-49 rule 1(a)-(b); AG-16-17; P-567 (3)): the no-login pay link.
//   * makeLink (staff, `agent/payment:online`): an issued invoice of the caller's C5 scope with something still due, never
//     a draft, a credited, written-off or refunded one; a trust request is not an invoice (its id is the one 404). The
//     token is firm-first (`<firm id hex>.<43 base64url>`, the signing door's shape), so the public door reads the firm
//     from it and runs as that firm under PF-12's walls with no bypass and no new lookup; only its SHA-256 is stored, in
//     FO-7ts's `pay_link_token_hash`. A new link replaces the old one (the old one stops working). One audit line.
//   * read (GET /api/public/pay/:token): creates nothing (link previews and scanners fetch it). The invoice summary and the
//     full amount due; the card is offered only while the firm's account is ACTIVE with charges enabled and the firm is
//     not locked; otherwise the operating details block, or the firm's contact line when the block is empty (AG-6-49).
//   * session (POST …/session): a hosted payment on the firm's own account (a direct charge) for exactly the amount due,
//     in the invoice's currency, with `firm_id` and `invoice_id` metadata and an idempotency key from the invoice, the
//     amount due and the count of payments so far (the same session while nothing changed). Money never falls back to
//     another account (AG-16-17): no card account, no card.
//   * An unknown, malformed, replaced or settled link is the one not-found (LINK_NOT_WORKING), so a link tells a guesser nothing.
// A deposit invoice (FO-7w1's `deposit`: it bills a retainer's "On signing" row, AG-6-61) takes no pay link, as a trust
// request takes none: card money goes only into operating (P-567 (3)). PF-27's firmAllows is not on main: `payAllowed` stands in for it (Lead 4 on #3633, (1)).
// Legal reading of card-into-operating: Unconfirmed: no counsel.
import { createHash, randomBytes } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import type { AuditPort } from "../../../../ports/audit.ts";
import type { ClockPort } from "../../../../ports/clock.ts";
import type { InvoiceView } from "../../../../ports/client-money.ts";
import { staffActor } from "../../../../ports/staff.ts";
import { firmScope, withFirm } from "../../platform/firm-scope.ts";
import { problem, type StaffContext } from "../../platform/identity/keys.ts";
import { logPort } from "../../platform/observability/log.ts";
import { MONEY, UUID, notFound } from "../invoices/drafts.ts";
import { dayOf, invoiceFacts } from "../invoices/facts.ts";
import { invoiceInScope, type ScopeOf } from "../reads/visibility.ts";
import { RailAccountGone, RailRefused, type CardRail } from "./rail.ts";

type Tx = Prisma.TransactionClient;
export const PAY_TOKEN = /^([0-9a-f]{8})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{12})\.[A-Za-z0-9_-]{43}$/;
export const PAY_PATH = "/money/pay";   // the client's page (FO-7s2 part 2); Sample path until that part confirms it
export const LINK_NOT_WORKING = "This payment link does not work. It may have been replaced by a newer one, or the invoice is already settled. Please contact the firm that sent it.";
/** PF-27's neutral refusal (SA-2-35): it never says why. */
export const NOT_AVAILABLE = "Online payment is not available for this firm right now. Nothing was charged.";
export const CARD_DOWN = "Online payment is temporarily unavailable.";
/** A hosted page lives 31 to 41 minutes (Sample): it expires at the end of the next 10-minute slot plus 30 minutes. */
const SLOT_MS = 10 * 60_000, MIN_LIFE_MS = 31 * 60_000;   // break n3: a minute above Stripe's least, for latency and clock skew
const sha = (t: string) => createHash("sha256").update(t, "utf8").digest("hex");
const notWork = (): never => problem(404, "Not found", LINK_NOT_WORKING, { code: "LINK_NOT_WORKING" });
const refuse = (code: string, detail: string): never => problem(409, "Not possible now", detail, { code });

/** One click at a time per invoice in this process (no lock or connection held across Stripe); at most 3 waiting. */
const queues = new Map<string, { tail: Promise<unknown>; waiting: number }>();
export async function oneAtATime<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const q = queues.get(key) ?? { tail: Promise.resolve(), waiting: 0 };
  if (q.waiting >= 3) problem(429, "Too many tries", "Too many payment pages asked for at once. Wait a moment and try again.", { code: "TOO_MANY_REQUESTS" });
  q.waiting++; queues.set(key, q);
  const run = q.tail.then(fn, fn);
  q.tail = run.catch(() => undefined);
  try { return await run; } finally { if (--q.waiting === 0 && queues.get(key) === q) queues.delete(key); }
}

export type PayPorts = { rail: CardRail; audit: AuditPort<Tx>; clock: ClockPort; appUrl: string; scopeOf: ScopeOf; notReady?: string | null };

/** PF-27 stands in here until `firmAllows(firmId, 'PAY')` is on main. Fail closed (P-607; Lead 3 on #3633, break round 8 M1):
 *  only an ACTIVE or TRIAL firm takes payment; SECURITY_LOCK and PAYMENT_HOLD (PF-27 DW7, SA-2-35), DELETED, ABANDONED,
 *  PROVISIONING and any new status take none (nobody at a closed firm can sign in to see or refund the money). */
export async function payAllowed(db: Tx | PrismaClient, firmId: string): Promise<boolean> {
  const f = await db.platformFirm.findFirst({ where: { id: firmId }, select: { status: true } });
  return !!f && (f.status === "ACTIVE" || f.status === "TRIAL");
}

/** Why an invoice takes no pay link now (null: it does). Full amount only (AG-6-14 rule 2): something must be due. */
export function notPayable(v: InvoiceView): { code: string; detail: string } | null {
  if (v.status !== "ISSUED") return { code: "DRAFT", detail: "Issue the invoice first: a draft has no pay link. Nothing was changed." };
  if (v.statusWord === "Credited" || v.statusWord === "Written off" || v.statusWord === "Refunded") return { code: "SETTLED", detail: `${v.number} is ${v.statusWord.toLowerCase()}: it takes no payment. Nothing was changed.` };
  if (v.deposit) return { code: "DEPOSIT", detail: `${v.number} is a deposit ("On signing"): a card payment goes into the firm's operating account, so a deposit takes no pay link. Nothing was changed.` };
  if (v.dueMinor <= 0) return { code: "NOTHING_DUE", detail: `Nothing is left to pay on ${v.number}. Nothing was changed.` };
  return null;
}

type Firm = { name: string; phone: string | null; email: string };
export type PayAnswer = {
  firm: { name: string };
  invoice: { number: string; currency: "CAD" | "USD"; dueDate: string | null; statusWord: string; lines: { description: string; amountMinor: number; taxMinor: number }[]; totalMinor: number; paidMinor: number; dueMinor: number };
  card: { offered: boolean };
  /** When the card is not offered: the firm's offline details (AG-6-49 r1(a)), else its contact line (r1(b)). */
  offline: { message: string; details: string | null; contact: string | null; reference: string } | null;
};

export class CardPay {
  private saidNotReady = false;
  constructor(private readonly db: PrismaClient, private readonly p: PayPorts) {}

  /** POST /api/front-office/money/invoices/:id/pay-link. */
  async makeLink(ctx: StaffContext, invoiceId: string) {
    const id = UUID.test(invoiceId) ? invoiceId.toLowerCase() : notFound("invoice"), firmId = firmScope(ctx.firmId).firmId;
    const scope = await this.p.scopeOf(ctx);   // read before the transaction, as InvoiceMoney (a write never holds two connections)
    const token = `${firmId.replace(/-/g, "")}.${randomBytes(32).toString("base64url")}`;
    const v = await this.db.$transaction(async (tx) => {
      await invoiceInScope(tx, firmId, id, scope);   // C5 first: out of scope, another firm's or a trust request's id is the one 404
      await tx.$queryRaw`select 1 from money_invoice where firm_id = ${firmId}::uuid and id = ${id}::uuid for update`;
      if (!(await payAllowed(tx, firmId))) refuse("NOT_AVAILABLE", NOT_AVAILABLE);
      const f = await invoiceFacts(tx, firmId, id, dayOf(this.p.clock.now()));   // utc-day: the status word only, as every client-money invoice read (facts.ts dayOf; zone not read yet), so the door matches the staff view
      if (!f) return notFound("invoice");
      const why = notPayable(f.view); if (why) refuse(why.code, why.detail);
      const had = (await tx.moneyInvoice.findFirst({ where: firmScope(firmId, { id }), select: { payLinkTokenHash: true } }))?.payLinkTokenHash ?? null;
      await tx.moneyInvoice.updateMany({ where: firmScope(firmId, { id }), data: { payLinkTokenHash: sha(token) } });
      await this.p.audit.record(tx, { firmId, actor: staffActor(ctx), action: "invoice.pay_link_made", entity: "money_invoice", entityKey: id,
        summary: `Pay link made for ${f.view.number}: ${f.view.currency} ${MONEY(f.view.dueMinor)} due${had ? "; the earlier link stops working" : ""}.`,
        detail: { invoiceId: id, number: f.view.number, dueMinor: f.view.dueMinor, replaced: had !== null }, before: { payLink: had ? "set" : "none" }, after: { payLink: "set" } });
      return f.view;
    }, { timeout: 30_000 });
    return { invoiceId: id, number: v.number, currency: v.currency, amountDueMinor: v.dueMinor, url: `${this.p.appUrl}${PAY_PATH}/${token}` };
  }

  /** The link's invoice, as its firm (else the one 404). */
  private open<T>(token: unknown, fn: (tx: PrismaClient, firmId: string, view: InvoiceView, firm: Firm) => Promise<T>): Promise<T> {
    const m = typeof token === "string" ? PAY_TOKEN.exec(token) : null;
    if (!m) return notWork();
    const firmId = m.slice(1, 6).join("-");
    return withFirm(firmId, async () => {
      const inv = await this.db.moneyInvoice.findFirst({ where: { firmId, payLinkTokenHash: sha(token as string) }, select: { id: true } });
      if (!inv) return notWork();
      const f = await invoiceFacts(this.db as unknown as Tx, firmId, inv.id, dayOf(this.p.clock.now()));   // utc-day: the status word only, as every client-money invoice read (facts.ts dayOf; zone not read yet), so the door matches the staff view
      if (!f || notPayable(f.view)) return notWork();   // paid in full, credited, written off: the link stops working
      const row = await this.db.platformFirm.findFirst({ where: { id: firmId }, select: { operatingName: true, businessAddress: true, billingEmail: true, contactEmail: true } });
      const a = row?.businessAddress as { phone?: unknown } | null, phone = typeof a?.phone === "string" && a.phone.trim() ? a.phone.trim() : null;
      return fn(this.db, firmId, f.view, { name: row?.operatingName ?? "your firm", phone, email: row?.billingEmail ?? row?.contactEmail ?? "" });
    });
  }

  /** Whether the card is offered now, and the account to charge: ACTIVE with charges on, the firm not locked, and a rail. */
  private async cardAccount(db: PrismaClient, firmId: string): Promise<string | null> {
    if (this.p.notReady || !(await payAllowed(db, firmId))) return null;
    const a = await db.moneyPaymentAccount.findFirst({ where: firmScope(firmId), select: { status: true, chargesEnabled: true, stripeAccountId: true } });
    return a && a.status === "ACTIVE" && a.chargesEnabled && a.stripeAccountId ? a.stripeAccountId : null;
  }

  private async offline(db: PrismaClient, firmId: string, v: InvoiceView, firm: Firm): Promise<NonNullable<PayAnswer["offline"]>> {
    // Break round 8 M2 (#3633): a firm that takes no payment (SA-2-35) shows no transfer details either, only the neutral words
    // and its contact line: a lock answers a suspected takeover, and changed payout details are the usual takeover move.
    const allowed = await payAllowed(db, firmId);
    const s = allowed ? await db.moneyPaymentSettings.findFirst({ where: firmScope(firmId), select: { operatingDetails: true } }) : null, details = s?.operatingDetails?.trim() || null;
    const message = allowed ? CARD_DOWN : NOT_AVAILABLE.replace(" Nothing was charged.", "");
    const reach = [firm.phone, firm.email].filter(Boolean).join(", ");
    return { message, details, contact: details ? null : `Please contact ${firm.name}${reach ? `, ${reach}` : ""} to arrange payment.`, reference: v.number ?? "" };
  }

  private answer(v: InvoiceView, firm: Firm, offered: boolean, offline: PayAnswer["offline"]): PayAnswer {
    return { firm: { name: firm.name }, card: { offered }, offline,
      invoice: { number: v.number ?? "", currency: v.currency, dueDate: v.dueDate, statusWord: v.statusWord, lines: v.lines.map((l) => ({ description: l.description, amountMinor: l.amountMinor, taxMinor: l.taxMinor })), totalMinor: v.totalMinor, paidMinor: v.paidMinor, dueMinor: v.dueMinor } };
  }

  /** GET /api/public/pay/:token: creates nothing. */
  read(token: unknown): Promise<PayAnswer> {
    return this.open(token, async (db, firmId, v, firm) => {
      const account = await this.cardAccount(db, firmId);
      return this.answer(v, firm, account !== null, account ? null : await this.offline(db, firmId, v, firm));
    });
  }

  /** POST /api/public/pay/:token/session: the hosted payment for the full amount due, on the firm's own account.
   *  Review and break rounds 1-3 (#3633): the amount due and the payment count are read in one short repeatable-read
   *  snapshot, and no Stripe call runs while a database lock or connection is held (round 3 M1: a staff payment never
   *  waits on Stripe). Clicks on one invoice go one at a time in this process (`oneAtATime`, at most 3 waiting, else 429).
   *  The idempotency key hashes every parameter sent (the same click in the same 10-minute slot is the same page; a new
   *  link, amount or slot a new one, never Stripe's "key reused"); each page expires 31 to 41 minutes on (Sample); and
   *  every other open page of the invoice is expired once the new one exists, so one page at most takes a card (a failed
   *  expire is logged and the old page lapses by itself). The description names the invoice only (the firm's name is on
   *  Stripe's page already, from its own account), so a renamed firm cannot replay an expired page (round 3 m2). A page
   *  paid in the moments before an offline payment lands is money past what is due: FO-7b's "extra" (part 2b). */
  session(token: unknown): Promise<{ url: string }> {
    return this.open(token, async (db, firmId, first, firm) => {
      if (this.p.notReady && !this.saidNotReady) { this.saidNotReady = true; logPort.warn("card_pay_not_set_up", { why: this.p.notReady }); }
      if (!(await payAllowed(db, firmId))) refuse("NOT_AVAILABLE", NOT_AVAILABLE);
      const account = await this.cardAccount(db, firmId);
      const offline = async (v: InvoiceView) => problem(409, "Not possible now", CARD_DOWN, { code: "CARD_NOT_OFFERED", offline: await this.offline(db, firmId, v, firm) });
      if (!account) return offline(first);
      return oneAtATime(first.id, async () => {
        const snap = await db.$transaction(async (tx) => {
          const f = await invoiceFacts(tx, firmId, first.id, dayOf(this.p.clock.now()));   // utc-day: the status word only, as every client-money invoice read (facts.ts dayOf; zone not read yet), so the door matches the staff view
          return { f, payments: await tx.moneyPayment.count({ where: firmScope(firmId, { invoiceId: first.id }) }) };
        }, { isolationLevel: "RepeatableRead" });
        if (!snap.f || notPayable(snap.f.view)) return notWork();
        const v = snap.f.view, back = `${this.p.appUrl}${PAY_PATH}/${token as string}`, slot = Math.floor(this.p.clock.now().getTime() / SLOT_MS) * SLOT_MS;
        const ask = { account, amountMinor: v.dueMinor, currency: v.currency, description: `Invoice ${v.number}`,
          metadata: { firm_id: firmId, invoice_id: v.id }, successUrl: `${back}/done`, cancelUrl: back, expiresAtSec: Math.floor((slot + SLOT_MS + MIN_LIFE_MS) / 1000) };
        let s: { id: string; url: string };
        try { s = await this.p.rail.createHostedPayment({ ...ask, idempotencyKey: `fo7c-pay-${v.id}-${snap.payments}-${sha(JSON.stringify(ask)).slice(0, 40)}` }); } catch (e) {
          if (!(e instanceof RailRefused || e instanceof RailAccountGone)) throw e;   // refused, Stripe down, or the account no longer ours
          logPort.warn("card_pay_refused_by_rail", { invoiceId: v.id, kind: e instanceof RailAccountGone ? "account gone" : e.kind });
          return offline(v);
        }
        try { await this.p.rail.expireOtherHostedPayments(account, v.id, s.id); } catch (e) {
          logPort.warn("card_pay_expire_failed", { invoiceId: v.id, kind: e instanceof RailRefused ? e.kind : e instanceof Error ? e.constructor.name : "unknown" });   // the old page lapses by its own expiry
        }
        return { url: s.url };
      });
    });
  }

  /** FO-6j (R1.61): the invoice a signed signing link offers, read as `firmId` (the caller runs as that firm). The link's
   *  own pay token (`payToken`, derived by the signing door from its token) binds it: the invoice whose pay link is that
   *  token is this link's, and once it takes no payment the link is USED. Unbound: the person's oldest issued invoice that
   *  still takes a pay link (notPayable: never a draft, a deposit, a settled one or one with nothing due), else null.
   *  Writes nothing (the door's GET). */
  async signedStep(firmId: string, personId: string, payToken: string): Promise<SignedStep | null> {
    const today = dayOf(this.p.clock.now());
    const bound = await this.db.moneyInvoice.findFirst({ where: firmScope(firmId, { payLinkTokenHash: sha(payToken) }), select: { id: true } });
    if (bound) {
      const f = await invoiceFacts(this.db as unknown as Tx, firmId, bound.id, today);
      if (!f) return null;
      return notPayable(f.view) ? { state: "USED" } : { state: "TO_PAY", invoiceId: f.view.id, ...this.due(f.view) };
    }
    const v = await this.firstPayable(this.db as unknown as Tx, firmId, personId, today);
    return v ? { state: "TO_PAY", invoiceId: v.id, ...this.due(v) } : null;
  }

  /** FO-6j: FO-7c part 2a's pay link for the invoice `signedStep` offers, with the signing link's own pay token: the same
   *  token every time, so a second click writes nothing and the link stays bound (an earlier link of the invoice, staff's,
   *  stops working, said in the audit line, as makeLink says it). Refused in words: a firm that takes no payment, and a
   *  link whose invoice is paid (USED) or that has none. */
  async signedLink(firmId: string, personId: string, payToken: string, actor: string): Promise<{ url: string; payDoor: string; number: string; amountDueMinor: number; currency: "CAD" | "USD" }> {
    if (!PAY_TOKEN.test(payToken) || !payToken.startsWith(`${firmId.replace(/-/g, "")}.`)) throw new Error("FO-6j: the pay token is not this firm's");
    const today = dayOf(this.p.clock.now()), hash = sha(payToken);
    const v = await this.db.$transaction(async (tx) => {
      const bound = await tx.moneyInvoice.findFirst({ where: firmScope(firmId, { payLinkTokenHash: hash }), select: { id: true } });
      const pick = bound ? (await invoiceFacts(tx, firmId, bound.id, today))?.view ?? null : await this.firstPayable(tx, firmId, personId, today);
      if (!pick || (bound && notPayable(pick))) refuse("LINK_USED", SIGNED_LINK_USED);
      await tx.$queryRaw`select 1 from money_invoice where firm_id = ${firmId}::uuid and id = ${pick!.id}::uuid for update`;
      if (!(await payAllowed(tx, firmId))) refuse("NOT_AVAILABLE", NOT_AVAILABLE);
      const f = await invoiceFacts(tx, firmId, pick!.id, today);   // again under the row lock: a payment may have landed
      if (!f) return notWork();
      if (notPayable(f.view)) refuse("LINK_USED", SIGNED_LINK_USED);
      const had = (await tx.moneyInvoice.findFirst({ where: firmScope(firmId, { id: f.view.id }), select: { payLinkTokenHash: true } }))?.payLinkTokenHash ?? null;
      if (had !== hash) {
        await tx.moneyInvoice.updateMany({ where: firmScope(firmId, { id: f.view.id }), data: { payLinkTokenHash: hash } });
        await this.p.audit.record(tx, { firmId, actor, action: "invoice.pay_link_made", entity: "money_invoice", entityKey: f.view.id,
          summary: `Pay link made for ${f.view.number} from the client's signed signing link: ${f.view.currency} ${MONEY(f.view.dueMinor)} due${had ? "; the earlier link stops working" : ""}.`,
          detail: { invoiceId: f.view.id, number: f.view.number, dueMinor: f.view.dueMinor, replaced: had !== null, from: "signing-link" }, before: { payLink: had ? "set" : "none" }, after: { payLink: "set" } });
      }
      return f.view;
    }, { timeout: 30_000 });
    return { url: `${this.p.appUrl}${PAY_PATH}/${payToken}`, payDoor: `/api/public/pay/${payToken}`, number: v.number ?? "", amountDueMinor: v.dueMinor, currency: v.currency };
  }

  private due(v: InvoiceView) { return { number: v.number ?? "", currency: v.currency, amountDueMinor: v.dueMinor, amountDue: MONEY(v.dueMinor) }; }
  /** The person's oldest issued invoice that takes a pay link now, else null. */
  private async firstPayable(tx: Tx, firmId: string, personId: string, today: string): Promise<InvoiceView | null> {
    const rows = await tx.moneyInvoice.findMany({ where: firmScope(firmId, { personId, issuedAt: { not: null }, deposit: false }), orderBy: [{ issuedAt: "asc" }, { id: "asc" }], select: { id: true }, take: 50 });
    for (const r of rows) { const f = await invoiceFacts(tx, firmId, r.id, today); if (f && !notPayable(f.view)) return f.view; }
    return null;
  }
}

/** FO-6j: what a signed signing link offers next: an invoice to pay (its number and amount due), or USED once paid. */
export type SignedStep = { state: "TO_PAY"; invoiceId: string; number: string; currency: "CAD" | "USD"; amountDueMinor: number; amountDue: string } | { state: "USED" };
export const SIGNED_LINK_USED = "This link has been used: the agreement is signed and its invoice is paid.";
