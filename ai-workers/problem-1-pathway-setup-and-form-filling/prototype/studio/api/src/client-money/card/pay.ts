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
// CP1-PORTAL-PAY (R1.62; CP-1-60, MS-D6(3), MS-D22(1), AG10-D4): the portal's door into the same pay page.
//   * clientDue: the signed-in client's invoices that take a pay link now (notPayable), billed to the client's own person
//     on one of the cases the portal names (its own, open, portal on), with the amount due; nothing written.
//   * clientLink: a fresh token for one of those invoices, its SHA-256 stored in `portal_pay_token_hash` (never the token),
//     one audit line as the client (`person:<id>`). The emailed link's `pay_link_token_hash` is never read or written here,
//     so the emailed link keeps working; a new portal issue replaces only the portal's own earlier token. Anything else
//     (another client's or firm's invoice, paid, credited, written off, a draft, a deposit, a trust request, a firm that
//     takes no payment) is the portal's one 404. No staff key is asked; staff `makeLink` is unchanged.
//   * The public door (read, session) opens an invoice by either hash: the same page, amount and currency.
//   * Break M1 on #7188: two live links on one invoice. Each new hosted page expires every other page of the invoice, and
//     the processor answers a repeated idempotency key with its first page, so `session` keeps which link made the newest
//     page (`pay_page_link_hash`) and a count of switches (`pay_page_turn`, in the key when above 0): a switch of link takes
//     a new key and a live page; a repeat on the same link answers the same page. An invoice paid by one link only keeps
//     turn 0, its key as before.
//   * Staff makeLink ends the portal's link too (break m1): a staff link replaces every earlier link; the client can open
//     a fresh one from the portal, which never ends the emailed one.
import { createHash, randomBytes } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import type { AuditPort } from "../../../../ports/audit.ts";
import type { ClockPort } from "../../../../ports/clock.ts";
import type { InvoiceView } from "../../../../ports/client-money.ts";
import { staffActor } from "../../../../ports/staff.ts";
import { firmScope, notInFirm, withFirm } from "../../platform/firm-scope.ts";
import { problem, type StaffContext } from "../../platform/identity/keys.ts";
import { logPort } from "../../platform/observability/log.ts";
import { localDate, readFirmCalendar } from "../../platform/calendar/working-days.ts";
import { MONEY, UUID, notFound } from "../invoices/drafts.ts";
import { firmDay, invoiceFacts } from "../invoices/facts.ts";
import { invoiceInScope, type ScopeOf } from "../reads/visibility.ts";
import { lastCardFailure } from "./failures.ts";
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
  // CONNECT-DISPUTES-REFUNDS: while the card holder's bank disputes a payment, a second card payment would charge twice.
  if (v.statusWord === "Disputed") return { code: "DISPUTED", detail: `${v.number} has a card payment disputed by the card holder's bank: it takes no new card payment until the dispute closes. Nothing was changed.` };
  if (v.deposit) return { code: "DEPOSIT", detail: `${v.number} is a deposit ("On signing"): a card payment goes into the firm's operating account, so a deposit takes no pay link. Nothing was changed.` };
  if (v.dueMinor <= 0) return { code: "NOTHING_DUE", detail: `Nothing is left to pay on ${v.number}. Nothing was changed.` };
  return null;
}

type Firm = { name: string; phone: string | null; email: string };
export type PayAnswer = {
  firm: { name: string };
  invoice: { number: string; currency: "CAD" | "USD"; dueDate: string | null; statusWord: string; lines: { description: string; amountMinor: number; taxMinor: number }[]; totalMinor: number; paidMinor: number; dueMinor: number };
  card: { offered: boolean };
  /** FO-7c part 2b: the processor's words for the last declined card on this invoice since its last payment (absent: none). */
  declined?: string;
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
      const f = await invoiceFacts(tx, firmId, id, await firmDay(tx, firmId, this.p.clock.now()));   // Lead 7 (review I1): the firm's day, as the staff view
      if (!f) return notFound("invoice");
      const why = notPayable(f.view); if (why) refuse(why.code, why.detail);
      const links = await tx.moneyInvoice.findFirst({ where: firmScope(firmId, { id }), select: { payLinkTokenHash: true, portalPayTokenHash: true } });   // review R2-4: one read
      const had = links?.payLinkTokenHash ?? null, portal = links?.portalPayTokenHash ?? null;
      await tx.moneyInvoice.updateMany({ where: firmScope(firmId, { id }), data: { payLinkTokenHash: sha(token), portalPayTokenHash: null } });   // break m1 (#7188): every earlier link ends
      await this.p.audit.record(tx, { firmId, actor: staffActor(ctx), action: "invoice.pay_link_made", entity: "money_invoice", entityKey: id,
        summary: `Pay link made for ${f.view.number}: ${f.view.currency} ${MONEY(f.view.dueMinor)} due${had ? "; the earlier link stops working" : ""}${portal ? "; the client portal's link stops working" : ""}.`,
        detail: { invoiceId: id, number: f.view.number, dueMinor: f.view.dueMinor, replaced: had !== null, ...(portal ? { portalLinkEnded: true } : {}) }, before: { payLink: had ? "set" : "none", ...(portal ? { portalPayLink: "set" } : {}) }, after: { payLink: "set", ...(portal ? { portalPayLink: "none" } : {}) } });
      return f.view;
    }, { timeout: 30_000 });
    return { invoiceId: id, number: v.number, currency: v.currency, amountDueMinor: v.dueMinor, url: `${this.p.appUrl}${PAY_PATH}/${token}` };
  }

  /** CP1-PORTAL-PAY: the client's invoices that take a pay link now, on `caseIds` (the portal's own, open, portal-on
   *  cases), billed to the client's own person: each with its case and amount due, oldest issued first. Writes nothing. */
  async clientDue(firmId: string, personId: string, caseIds: readonly string[]): Promise<ClientDue[]> {
    if (!caseIds.length || !UUID.test(personId)) return [];
    return withFirm(firmId, async () => {
      if (!(await payAllowed(this.db, firmId))) return [];
      const tx = this.db as unknown as Tx, today = await firmDay(tx, firmId, this.p.clock.now());
      const rows = await this.db.moneyInvoice.findMany({ where: firmScope(firmId, { personId, caseId: { in: [...caseIds] }, issuedAt: { not: null }, deposit: false }), orderBy: [{ issuedAt: "asc" }, { id: "asc" }], select: { id: true, caseId: true } });
      const out: ClientDue[] = [];
      for (const r of rows) {
        const f = await invoiceFacts(tx, firmId, r.id, today);
        if (f && !notPayable(f.view)) out.push({ invoiceId: r.id, caseId: r.caseId!, number: f.view.number ?? "", currency: f.view.currency, amountDueMinor: f.view.dueMinor, dueDate: f.view.dueDate });
      }
      return out;
    });
  }

  /** CP1-PORTAL-PAY: the portal's pay link for one invoice `clientDue` lists for this client on `caseId` (else the portal's
   *  one 404), under the invoice's row lock: a fresh token, only its hash stored beside the emailed link's, one audit line
   *  as the client. `actor` is the client's audit word (`person:<id>`). */
  async clientLink(firmId: string, personId: string, caseId: string, invoiceId: string, actor: string): Promise<{ invoiceId: string; number: string; currency: "CAD" | "USD"; amountDueMinor: number; url: string; path: string }> {
    const gone = (): never => notInFirm("invoice");
    if (!UUID.test(invoiceId) || !UUID.test(caseId) || !UUID.test(personId)) return gone();
    const id = invoiceId.toLowerCase(), firm = firmScope(firmId).firmId, token = `${firm.replace(/-/g, "")}.${randomBytes(32).toString("base64url")}`;
    const v = await withFirm(firm, () => this.db.$transaction(async (tx) => {
      await tx.$queryRaw`select 1 from money_invoice where firm_id = ${firm}::uuid and id = ${id}::uuid for update`;
      const row = await tx.moneyInvoice.findFirst({ where: firmScope(firm, { id, personId, caseId: caseId.toLowerCase(), issuedAt: { not: null }, deposit: false }), select: { portalPayTokenHash: true } });
      if (!row || !(await payAllowed(tx, firm))) return gone();
      const f = await invoiceFacts(tx, firm, id, await firmDay(tx, firm, this.p.clock.now()));
      if (!f || notPayable(f.view)) return gone();
      await tx.moneyInvoice.updateMany({ where: firmScope(firm, { id }), data: { portalPayTokenHash: sha(token) } });
      const had = row.portalPayTokenHash !== null;
      await this.p.audit.record(tx, { firmId: firm, actor, action: "invoice.portal_pay_link_made", entity: "money_invoice", entityKey: id,
        summary: `Pay link opened from the client portal for ${f.view.number}: ${f.view.currency} ${MONEY(f.view.dueMinor)} due; the emailed link keeps working${had ? "; the portal's earlier link stops working" : ""}.`,
        detail: { invoiceId: id, number: f.view.number, dueMinor: f.view.dueMinor, from: "client-portal", replaced: had }, before: { portalPayLink: had ? "set" : "none" }, after: { portalPayLink: "set" } });
      return f.view;
    }, { timeout: 30_000 }));
    const path = `${PAY_PATH}/${token}`;
    return { invoiceId: id, number: v.number ?? "", currency: v.currency, amountDueMinor: v.dueMinor, url: `${this.p.appUrl}${path}`, path };
  }

  /** The link's invoice, as its firm (else the one 404). */
  private open<T>(token: unknown, fn: (tx: PrismaClient, firmId: string, view: InvoiceView, firm: Firm) => Promise<T>): Promise<T> {
    const m = typeof token === "string" ? PAY_TOKEN.exec(token) : null;
    if (!m) return notWork();
    const firmId = m.slice(1, 6).join("-");
    return withFirm(firmId, async () => {
      const h = sha(token as string);   // CP1-PORTAL-PAY: the emailed link's hash or the portal's own, the same page
      const inv = await this.db.moneyInvoice.findFirst({ where: { firmId, OR: [{ payLinkTokenHash: h }, { portalPayTokenHash: h }] }, select: { id: true } });
      if (!inv) return notWork();
      const f = await invoiceFacts(this.db as unknown as Tx, firmId, inv.id, await firmDay(this.db as unknown as Tx, firmId, this.p.clock.now()));   // Lead 7 (review I1): the firm's day, as the staff view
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
      const failed = await lastCardFailure(db, firmId, v.id, v.dueMinor);
      return { ...this.answer(v, firm, account !== null, account ? null : await this.offline(db, firmId, v, firm)), ...(failed ? { declined: failed.words } : {}) };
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
          const f = await invoiceFacts(tx, firmId, first.id, await firmDay(tx, firmId, this.p.clock.now()));   // Lead 7 (review I1): the firm's day, as the staff view
          const page = await tx.moneyInvoice.findFirst({ where: firmScope(firmId, { id: first.id }), select: { payPageLinkHash: true, payPageTurn: true } });
          return { f, payments: await tx.moneyPayment.count({ where: firmScope(firmId, { invoiceId: first.id }) }), page };
        }, { isolationLevel: "RepeatableRead" });
        if (!snap.f || notPayable(snap.f.view)) return notWork();
        const v = snap.f.view, back = `${this.p.appUrl}${PAY_PATH}/${token as string}`, slot = Math.floor(this.p.clock.now().getTime() / SLOT_MS) * SLOT_MS;
        const ask = { account, amountMinor: v.dueMinor, currency: v.currency, description: `Invoice ${v.number}`,
          metadata: { firm_id: firmId, invoice_id: v.id }, successUrl: `${back}/done`, cancelUrl: back, expiresAtSec: Math.floor((slot + SLOT_MS + MIN_LIFE_MS) / 1000) };
        // Break M1 (#7188): a switch of link (another live link made the newest page) takes the next turn, so a new key.
        const mine = sha(token as string), was = snap.page?.payPageTurn ?? 0, by = snap.page?.payPageLinkHash ?? null;
        const turn = by === null || by === mine ? was : was + 1, keyed = turn > 0 ? { ...ask, turn } : ask;
        let s: { id: string; url: string };
        try { s = await this.p.rail.createHostedPayment({ ...ask, idempotencyKey: `fo7c-pay-${v.id}-${snap.payments}-${sha(JSON.stringify(keyed)).slice(0, 40)}` }); } catch (e) {
          if (!(e instanceof RailRefused || e instanceof RailAccountGone)) throw e;   // refused, Stripe down, or the account no longer ours
          logPort.warn("card_pay_refused_by_rail", { invoiceId: v.id, kind: e instanceof RailAccountGone ? "account gone" : e.kind });
          return offline(v);
        }
        if (by !== mine || turn !== was || snap.page?.payPageTurn == null) {   // only on a change: a repeat writes nothing
          const n = await db.moneyInvoice.updateMany({ where: firmScope(firmId, { id: v.id, payPageTurn: snap.page?.payPageTurn ?? null }), data: { payPageLinkHash: mine, payPageTurn: turn } });
          // Review R2-3: another process moved the turn between the read and this write (oneAtATime is per process): said, not
          // hidden; that process's page is the newest, and the next click on either link reads its turn.
          if (n.count !== 1) logPort.warn("card_pay_page_turn_lost", { invoiceId: v.id, turn });
        }
        try { await this.p.rail.expireOtherHostedPayments(account, v.id, s.id); } catch (e) {
          logPort.warn("card_pay_expire_failed", { invoiceId: v.id, kind: e instanceof RailRefused ? e.kind : e instanceof Error ? e.constructor.name : "unknown" });   // the old page lapses by its own expiry
        }
        return { url: s.url };
      });
    });
  }

  /** FO-6j (R1.61): what a signed signing link offers, read as `firmId` (the caller runs as that firm). Writes nothing
   *  (bindSigned and signedLink bind). The invoice bound to this link (`signing_signer_id`, written once by bindSigned on
   *  the link's first TO_PAY answer, QA-816, or by signedLink) is the link's: USED once it takes no more payment (paid,
   *  credited, written off), REPLACED when staff made a newer pay link for it after the binding (never rebound: #4556
   *  break M2; a staff link that was there before the binding is kept and is not "newer": #4662 break M1), else TO_PAY.
   *  Unbound: the person's oldest issued invoice that takes a pay link (notPayable: never a draft, a deposit, a settled
   *  one or one with nothing due) and that no live link holds (break m1); one held by a link whose request ended (updated,
   *  withdrawn, declined, expired: `freeOf`, the door's answer) is free again (#4662 review I1). A firm that takes no
   *  payment (PF-27's stand-in) is offered nothing (break m4). The card's state comes with it, and the firm's offline
   *  details when it is not offered (AG-6-49; break m5). */
  async signedStep(firmId: string, personId: string, signerId: string, payToken: string, freeOf?: FreeOf): Promise<SignedStep | null> {
    const today = await this.firmToday(firmId), tx = this.db as unknown as Tx;
    const bound = await this.db.moneyInvoice.findFirst({ where: firmScope(firmId, { signingSignerId: signerId }), select: { id: true, payLinkTokenHash: true } });
    let v: InvoiceView | null = null, from: string | null = null;
    if (bound) {
      const f = await invoiceFacts(tx, firmId, bound.id, today);
      if (!f || notPayable(f.view)) return { state: "USED" };
      if (bound.payLinkTokenHash !== sha(payToken) && !(await this.keptAtBind(tx, firmId, bound.id))) return { state: "REPLACED" };
      v = f.view;
    }
    const bind = !v;
    if (!(await payAllowed(this.db, firmId))) return null;
    if (!v) ({ view: v, from } = await this.firstPayable(tx, firmId, personId, signerId, today, freeOf));
    // Break m9: another click may have bound this link's invoice between the two reads: read the binding once more.
    if (!v && !bound && (await this.db.moneyInvoice.findFirst({ where: firmScope(firmId, { signingSignerId: signerId }), select: { id: true } }))) return this.signedStep(firmId, personId, signerId, payToken, freeOf);
    if (!v) return null;
    const account = await this.cardAccount(this.db, firmId);
    return { state: "TO_PAY", invoiceId: v.id, bound: !bind, from, ...this.due(v), card: { offered: account !== null }, offline: account ? null : await this.offline(this.db, firmId, v, await this.firmOf(firmId)) };
  }

  /** QA-816 (R1.61; Lead 18 on #4616, 07:06Z, 2 Dec): the link is bound to its invoice on its FIRST TO_PAY answer, not on
   *  the first card Pay, so "it works once" holds with the card or without it: an invoice paid by hand (the offline words)
   *  leaves the link USED, never moved on to the client's next invoice. The door calls this only when it is about to answer
   *  TO_PAY (signed, not ended, not expired), with the number it is about to show. It binds that invoice once
   *  (`signing_signer_id`, only where unbound or held by an ended link; one audit line) and answers the step again. A pay
   *  link staff made before is kept working (#4662 break M1: a read never ends a link staff sent); otherwise the link's own
   *  pay token is stored, as signedLink does. Never throws: a race or a refusal (another link took it, it changed, the
   *  firm stopped taking payment) binds nothing and reads the step again (at most one more try); any other failure is
   *  logged and answers the unbound step, so the page still loads (#4662 review N3). */
  async bindSigned(firmId: string, personId: string, signerId: string, payToken: string, actor: string, shown: string, freeOf?: FreeOf, tries = 2): Promise<SignedStep | null> {
    if (!PAY_TOKEN.test(payToken) || !payToken.startsWith(`${firmId.replace(/-/g, "")}.`)) throw new Error("FO-6j: the pay token is not this firm's");
    const step = await this.signedStep(firmId, personId, signerId, payToken, freeOf);
    if (!step || step.state !== "TO_PAY" || step.bound || step.number !== shown || tries <= 0) return step;
    try { await this.bindOnce(firmId, signerId, payToken, actor, step.invoiceId, await this.firmToday(firmId), "answer", step.from); } catch (e) {
      const status = (e as { getStatus?: () => number })?.getStatus?.();
      if (status !== 409 && !/P2002|unique constraint|money_invoice_signing_signer_id/i.test(String((e as Error)?.message ?? e))) {
        logPort.warn("signing_link_bind_failed", { invoiceId: step.invoiceId, kind: e instanceof Error ? e.constructor.name : "unknown" });
        return step;
      }
    }
    const again = await this.signedStep(firmId, personId, signerId, payToken, freeOf);
    return again?.state === "TO_PAY" && !again.bound ? this.bindSigned(firmId, personId, signerId, payToken, actor, again.number, freeOf, tries - 1) : again;
  }

  /** FO-6j: FO-7c part 2a's pay link for the invoice `signedStep` offers, with the signing link's own pay token. The
   *  invoice is bound already by the link's first TO_PAY answer (QA-816), else bound here once. A staff pay link kept at
   *  that binding stops working now, at the client's own card Pay (one audit line: "the earlier link stops working"). The
   *  same token every time, so a second click writes nothing. Refused in words (409): used, replaced, nothing to pay, the
   *  card not offered (with the offline details; the Pay itself writes nothing: break m5), a firm that takes no payment,
   *  and an invoice that changed under the click (CHANGED: open the link again; break m2). */
  async signedLink(firmId: string, personId: string, signerId: string, payToken: string, actor: string, shown: string, freeOf?: FreeOf): Promise<{ url: string; payDoor: string; number: string; amountDueMinor: number; currency: "CAD" | "USD" }> {
    if (!PAY_TOKEN.test(payToken) || !payToken.startsWith(`${firmId.replace(/-/g, "")}.`)) throw new Error("FO-6j: the pay token is not this firm's");
    const today = await this.firmToday(firmId);
    if (!(await payAllowed(this.db, firmId))) refuse("NOT_AVAILABLE", NOT_AVAILABLE);
    const step = await this.signedStep(firmId, personId, signerId, payToken, freeOf);
    if (!step) refuse("NOTHING_TO_PAY", "There is nothing to pay on this link.");
    if (step!.state === "USED") refuse("LINK_USED", SIGNED_LINK_USED);
    if (step!.state === "REPLACED") refuse("LINK_REPLACED", SIGNED_LINK_REPLACED);
    const offer = step as Extract<SignedStep, { state: "TO_PAY" }>;
    if (offer.number !== shown) refuse("CHANGED", "This invoice changed at the same time. Open the link again.");   // break M4: never bind or pay an invoice the client was not shown
    if (!offer.card.offered) problem(409, "Not possible now", offer.offline?.message ?? CARD_DOWN, { code: "CARD_NOT_OFFERED", offline: offer.offline });
    const v = await this.bindOnce(firmId, signerId, payToken, actor, offer.invoiceId, today, "pay", offer.from);
    return { url: `${this.p.appUrl}${PAY_PATH}/${payToken}`, payDoor: `/api/public/pay/${payToken}`, number: v.number ?? "", amountDueMinor: v.dueMinor, currency: v.currency };
  }

  /** FO-6j: bind `invoiceId` to this signing link once, under the invoice's row lock: `signing_signer_id` where it is null
   *  or still `from` (a link whose request ended, #4662 review I1), one audit line. "answer" (the first TO_PAY answer) keeps
   *  a pay link staff made (#4662 break M1: `invoice.signing_link_bound`) and otherwise stores the link's own pay token;
   *  "pay" (the client's card Pay) stores the link's own pay token, ending a kept staff link (`invoice.pay_link_made`).
   *  Bound to this link already with its own token: nothing written. Refused in words (409): another live link holds it
   *  or it changed (CHANGED), staff replaced its pay link after the binding (LINK_REPLACED), the firm takes no payment. */
  private bindOnce(firmId: string, signerId: string, payToken: string, actor: string, invoiceId: string, today: string, mode: "answer" | "pay", from: string | null): Promise<InvoiceView> {
    const hash = sha(payToken), changed = (): never => refuse("CHANGED", "This invoice changed at the same time. Open the link again.");
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`select 1 from money_invoice where firm_id = ${firmId}::uuid and id = ${invoiceId}::uuid for update`;
      const row = await tx.moneyInvoice.findFirst({ where: firmScope(firmId, { id: invoiceId }), select: { payLinkTokenHash: true, signingSignerId: true } });
      const ours = row?.signingSignerId === signerId;
      if (!row || (!ours && row.signingSignerId !== null && row.signingSignerId !== from)) return changed();
      const kept = row.payLinkTokenHash !== null && row.payLinkTokenHash !== hash && (ours ? await this.keptAtBind(tx, firmId, invoiceId) : await this.staffLink(tx, firmId, invoiceId, actor));
      if (ours && row.payLinkTokenHash !== hash && !kept) refuse("LINK_REPLACED", SIGNED_LINK_REPLACED);
      if (!(await payAllowed(tx, firmId))) refuse("NOT_AVAILABLE", NOT_AVAILABLE);
      const f = await invoiceFacts(tx, firmId, invoiceId, today);   // again under the row lock: a payment may have landed
      if (!f || notPayable(f.view)) return changed();
      if (ours && (row.payLinkTokenHash === hash || mode === "answer")) return f.view;   // bound already (another click or read): nothing to write
      const keep = mode === "answer" && kept, had = row.payLinkTokenHash;
      const n = await tx.moneyInvoice.updateMany({ where: firmScope(firmId, { id: invoiceId, signingSignerId: ours ? signerId : row.signingSignerId }), data: keep ? { signingSignerId: signerId } : { payLinkTokenHash: hash, signingSignerId: signerId } });
      if (n.count !== 1) return changed();
      const taken = !ours && row.signingSignerId !== null ? "; taken from a signing link whose request ended" : "";
      if (keep) await this.p.audit.record(tx, { firmId, actor, action: "invoice.signing_link_bound", entity: "money_invoice", entityKey: f.view.id,
        summary: `${f.view.number} bound to the client's signed signing link: ${f.view.currency} ${MONEY(f.view.dueMinor)} due; the firm's pay link for it keeps working${taken}.`,
        detail: { invoiceId: f.view.id, number: f.view.number, dueMinor: f.view.dueMinor, keptPayLink: true, from: "signing-link", taken: taken !== "" }, before: { signingLink: taken ? "ended link" : "none", payLink: "set" }, after: { signingLink: "bound", payLink: "set" } });
      else await this.p.audit.record(tx, { firmId, actor, action: "invoice.pay_link_made", entity: "money_invoice", entityKey: f.view.id,
        summary: `Pay link made for ${f.view.number} from the client's signed signing link: ${f.view.currency} ${MONEY(f.view.dueMinor)} due${had ? "; the earlier link stops working" : ""}${taken}.`,
        detail: { invoiceId: f.view.id, number: f.view.number, dueMinor: f.view.dueMinor, replaced: had !== null, from: "signing-link", taken: taken !== "" }, before: { payLink: had ? "set" : "none" }, after: { payLink: "set" } });
      return f.view;
    }, { timeout: 30_000 }).catch((e) => {
      // Two clicks at once that picked two invoices: the one-invoice-per-link index answers; the loser is asked to reopen.
      if (/P2002|unique constraint|money_invoice_signing_signer_id/i.test(String((e as Error)?.message ?? e))) return changed();
      throw e;
    });
  }

  /** The invoice's last pay-link line: who made the pay link it holds now (no column; read as account.ts reads its own
   *  audit line). A binding that kept a staff link wrote `invoice.signing_link_bound`; any pay link made since is newer. */
  private lastLinkLine(db: Tx, firmId: string, invoiceId: string) {
    return db.auditEvent.findFirst({ where: firmScope(firmId, { entity: "money_invoice", entityKey: invoiceId, action: { in: ["invoice.pay_link_made", "invoice.signing_link_bound"] } }), orderBy: [{ at: "desc" }, { id: "desc" }], select: { action: true, actor: true } });
  }
  /** The bound invoice's pay link is a staff link kept at the binding (not one made since). */
  private async keptAtBind(db: Tx, firmId: string, invoiceId: string) { return (await this.lastLinkLine(db, firmId, invoiceId))?.action === "invoice.signing_link_bound"; }
  /** The unbound invoice's stored pay link is one staff sent (or kept), not an ended signing link's own. */
  private async staffLink(db: Tx, firmId: string, invoiceId: string, door: string) {
    const l = await this.lastLinkLine(db, firmId, invoiceId);
    return !(l?.action === "invoice.pay_link_made" && l.actor === door);
  }

  /** LR-138: the firm's day, from the clock port in the firm's zone (its calendar, as deadlineDay reads it). */
  private async firmToday(firmId: string): Promise<string> { return localDate((await readFirmCalendar(this.db, firmId)).zone, this.p.clock.now()); }
  private due(v: InvoiceView) { return { number: v.number ?? "", currency: v.currency, amountDueMinor: v.dueMinor, amountDue: MONEY(v.dueMinor) }; }
  private async firmOf(firmId: string): Promise<Firm> {
    const row = await this.db.platformFirm.findFirst({ where: { id: firmId }, select: { operatingName: true, businessAddress: true, billingEmail: true, contactEmail: true } });
    const a = row?.businessAddress as { phone?: unknown } | null, phone = typeof a?.phone === "string" && a.phone.trim() ? a.phone.trim() : null;
    return { name: row?.operatingName ?? "your firm", phone, email: row?.billingEmail ?? row?.contactEmail ?? "" };
  }
  /** The person's oldest issued invoice that takes a pay link now and no live signing link holds (one held by a link
   *  whose request ended is free: `freeOf`, #4662 review I1), else null, with the ended link that holds it. Break n1: the
   *  open ones are found in SQL first (nothing due and deposits never read), then checked one by one. */
  private async firstPayable(tx: Tx, firmId: string, personId: string, signerId: string, today: string, freeOf?: FreeOf): Promise<{ view: InvoiceView | null; from: string | null }> {
    const rows = await tx.moneyInvoice.findMany({ where: firmScope(firmId, { personId, issuedAt: { not: null }, deposit: false, OR: [{ signingSignerId: null }, { signingSignerId: { not: signerId } }] }), orderBy: [{ issuedAt: "asc" }, { id: "asc" }], select: { id: true, signingSignerId: true } });
    const held = [...new Set(rows.map((r) => r.signingSignerId).filter((x): x is string => x !== null))];
    const free = new Set(held.length && freeOf ? await freeOf(firmId, held) : []);
    for (const r of rows) {
      if (r.signingSignerId !== null && !free.has(r.signingSignerId)) continue;
      const f = await invoiceFacts(tx, firmId, r.id, today); if (f && !notPayable(f.view)) return { view: f.view, from: r.signingSignerId };
    }
    return { view: null, from: null };
  }
}

/** CP1-PORTAL-PAY: one invoice a signed-in client can pay now, on one of their cases. */
export type ClientDue = { invoiceId: string; caseId: string; number: string; currency: "CAD" | "USD"; amountDueMinor: number; dueDate: string | null };
/** #4662 review I1: of these signers (holding an invoice), the ones whose link has ended (the door's answer: the request
 *  updated, withdrawn, declined or past its expiry). Client money never reads front office's tables. */
export type FreeOf = (firmId: string, signerIds: string[]) => Promise<string[]>;
/** FO-6j: what a signed signing link offers next: an invoice to pay (its number, amount due, whether the card is offered
 *  and, when not, the firm's offline details), USED once its invoice takes no more payment, REPLACED when staff made a newer
 *  pay link for it. */
export type SignedStep =
  | { state: "TO_PAY"; invoiceId: string; bound: boolean; from: string | null; number: string; currency: "CAD" | "USD"; amountDueMinor: number; amountDue: string; card: { offered: boolean }; offline: PayAnswer["offline"] }
  | { state: "USED" } | { state: "REPLACED" };
/** Neutral: the invoice may have been paid, credited or written off (break m3). */
export const SIGNED_LINK_USED = "This link has been used: the agreement is signed and nothing is left to pay on its invoice.";
export const SIGNED_LINK_REPLACED = "This payment link was replaced by a newer one. Please use the latest email from the firm.";
