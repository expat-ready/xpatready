// R1.21 (P-796, founder 22 Nov: "Yes, re-word"): the billing stand-in issues a firm's invoice with its province's sales
// tax, worked out from the firm's saved business address, on a copy with no Stripe key (a local server runs the fake
// BillingPort; runtime-ports.ts hands it over as `standIn`). No Stripe call, US$0 (P-175).
//   * POST /api/platform/billing/stand-in/invoice (the firm's Owner or Admin, `agent/subscription:pay`): the stand-in
//     plays Stripe issuing the period's invoice. 404 on any server that is not the stand-in (a Stripe key, or not local).
//     One invoice per firm (a second call answers the same invoice). The firm's address must be saved first (409).
//   * The invoice lands on the fake under the firm's stand-in customer (`cus_standin<firm id>`), so the invoices read
//     (account.ts) reads it through BillingPort like any provider invoice; nothing is written to the database.
//   * GET /api/demo/billing/invoices/:id?t=<token> (no session, like Stripe's hosted invoice link): the invoice as a
//     page; `&download=1` saves it as a file. The token is random (24 bytes) and only reached from the guarded list.
// The amount before tax is the plan's stored price for the subscription's period (Sample: platform_plan's prices are
// Sample, R1.89). The tax is GST or HST only, from the one cited CRA table (client-money/tax/canada-gst-hst.ts, read
// 22 Nov 2026, each row with its page, quote and date), rounded by the one tax rule (taxForLine, half to even). No
// provincial tax (PST, RST, QST) is computed, as that table holds none (P-701, P-568 (1)). Whether a provincial tax
// applies to a software subscription to a firm: Unconfirmed: no counsel, no accountant. Kept in this process's memory:
// a restart forgets the stand-in's invoices (the list says "No invoices yet." again), never another firm's.
// SA4-TAXNUM (SA-4-61; QA-1068): the invoice carries both parties' details: our legal name and address (Sample until
// set), our GST/HST number (PLATFORM_GST_HST_NUMBER) and QST number (Sample: no setting yet), its number, its date, the
// firm's legal name and address, the firm's GST/HST and QST numbers (or its "not registered"), plan and period, price,
// discount, each tax, total and payment terms (Sample). The firm's details are copied at issue, so a later change applies
// from the next invoice only. Which items an invoice must carry: Unconfirmed: no counsel.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { Body, Controller, Get, HttpCode, HttpException, Inject, Injectable, Param, Post, Query, Req, Res } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import type { Response } from "express";
import { standInCustomer, type FakeBilling, type InvoiceTax } from "../../../../ports/billing.ts";
import { PROVINCE_CODES, PROVINCE_TAX_RATES, type ProvinceCode } from "../../client-money/tax/canada-gst-hst.ts";
import { taxForLine } from "../../client-money/invoices/tax-round.ts";
import { Db, OpenRead } from "../../core.ts";
import { firmScope } from "../firm-scope.ts";
import { parseInput, strict, text } from "../http/input.ts";
import { PermissionKeys, staffOf, type StaffContext } from "../identity/keys.ts";
import { BILLING_PORTS, HoldOpen } from "./routes.ts";
import type { BillingPorts } from "./webhook.ts";

export const STAND_IN_PAGE = "/api/demo/billing/invoices";
export const STAND_IN_WORDS = "Stand-in invoice: issued by our billing stand-in for testing, not by Stripe. Prices are Sample. Tax: GST/HST from the Canada Revenue Agency's rate table; no provincial sales tax is charged. Unconfirmed: no counsel, no accountant.";

/** R1.21 follow-up (Lead 4, 22 Nov): our GST/HST registration number on the invoice, from PLATFORM_GST_HST_NUMBER; unset,
 *  a Sample that cannot be mistaken for a real number. Never guessed (AGENTS rule 4). */
export const SAMPLE_GST_HST_NUMBER = "000000000 RT 0000";
export const gstHstLine = (n: string | null | undefined) => (n ? `ExpatReady's GST/HST registration number: ${n}` : `ExpatReady's GST/HST registration number: ${SAMPLE_GST_HST_NUMBER} (Sample: not our real number)`);   // review m3: ours, not the firm's

/** R1.21 follow-up (review m8): an old, unknown or wrong invoice link opens this page in words (404), never raw JSON. It
 *  is the same for every such link, so it never says whether an invoice exists. */
/** SA4-TAXNUM: our own details on the invoice, Sample until our legal entity's are set (never guessed, AGENTS rule 4). */
export const OUR_LEGAL_NAME = "ExpatReady (Sample legal name)";
/** Break N1: one month after 31 Jan is 28 (or 29) Feb, not 3 Mar: the day is clamped to the target month's last day. */
export function periodEnd(from: Date, months: number): Date {
  const y = from.getUTCFullYear(), m = from.getUTCMonth() + months, last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(from.getUTCDate(), last), from.getUTCHours(), from.getUTCMinutes(), from.getUTCSeconds()));
}
export const OUR_ADDRESS = ["Sample address: not our registered office", "Toronto, ON", "Canada"];
export const OUR_QST_LINE = "ExpatReady's QST registration number: 0000000000 TQ 0000 (Sample number: no QST number is set here)";
export const PAYMENT_TERMS = "Payment terms: due on receipt (Sample)";
export const NO_DISCOUNT = "Discount: none";
/** The firm's numbers as the invoice prints them (copied at issue). */
export function firmTaxLines(t: { gstHstNumber: string | null; qstNumber: string | null; notRegistered: boolean }): string[] {
  if (t.notRegistered) return ["The firm has declared it is not registered for GST/HST or QST."];
  return [`The firm's GST/HST number: ${t.gstHstNumber ?? "not given"}`, ...(t.qstNumber ? [`The firm's QST number: ${t.qstNumber}`] : [])];
}

export const OLD_LINK_WORDS = "This invoice link has expired or is not valid.";
export const OLD_LINK_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Invoice link not valid</title>
<style>body{font-family:system-ui,sans-serif;max-width:40rem;margin:2rem auto;padding:0 1rem;color:#1a1a1a}</style></head>
<body><main data-invoice-link-not-valid><h1>${OLD_LINK_WORDS}</h1>
<p>Open <a href="/settings/billing">Plan and billing</a> to see your invoices. Sign in first if you are asked to.</p>
</main></body></html>`;

const problem = (status: number, code: string, title: string, detail: string) => new HttpException({ type: `https://expatready.local/problems/${code.toLowerCase().replace(/_/g, "-")}`, title, status, detail, code }, status);
const notHere = () => problem(404, "NOT_FOUND", "Not found", "There is no billing stand-in on this server.");

type Kept = { firmId: string; token: string; firmName: string; addressLines: string[]; planName: string; period: "MONTHLY" | "YEARLY"; source: { url: string; quote: string; readOn: string };
  firmTax: { gstHstNumber: string | null; qstNumber: string | null; notRegistered: boolean }; periodFrom: string; periodTo: string };

/** The tax of an amount for a province, from the cited table: one line, GST or HST. */
export function standInTax(subtotalCents: number, province: ProvinceCode): InvoiceTax {
  const r = PROVINCE_TAX_RATES[province];
  return { name: r.taxName, jurisdiction: province, ratePpm: r.ratePpm, amountCents: taxForLine(subtotalCents, r.ratePpm) };
}

export class BillingStandIn {
  private readonly kept = new Map<string, Kept>();
  constructor(protected readonly db: PrismaClient, protected readonly ports: Pick<BillingPorts, "standIn" | "clock" | "appUrl" | "gstHstNumber">) {}
  private fake(): FakeBilling { if (!this.ports.standIn) throw notHere(); return this.ports.standIn; }

  private readonly issuing = new Map<string, Promise<unknown>>();
  /** One issue per firm at a time: a second call made while the first runs gets the same answer (never two invoices). */
  async issue(s: StaffContext) {
    this.fake();
    const running = this.issuing.get(s.firmId);
    if (running) return running;
    const p = this.issueOnce(s).finally(() => this.issuing.delete(s.firmId));
    this.issuing.set(s.firmId, p);
    return p;
  }

  private async issueOnce(s: StaffContext) {
    const fake = this.fake(), customer = standInCustomer(s.firmId);
    const had = (fake.invoiceList.get(customer) ?? [])[0];
    if (had) return { created: false, invoice: had, standIn: STAND_IN_WORDS };
    const firm = await this.db.platformFirm.findUniqueOrThrow({ where: { id: s.firmId }, include: { tax: true } });   // SA4-TAXNUM: the firm's numbers, copied at issue
    const a = (firm.businessAddress ?? {}) as Record<string, unknown>, province = a.province_state;
    if (typeof province !== "string" || !(PROVINCE_CODES as readonly string[]).includes(province)) throw problem(409, "ADDRESS_NEEDED", "Business address needed", "Save your business address first: the tax on your invoice is worked out from it.");
    const sub = await this.db.platformSubscription.findFirst({ where: firmScope(s.firmId, { status: { not: "ENDED" as const } }), orderBy: { createdAt: "desc" }, include: { plan: true } });
    if (!sub) throw problem(404, "NOT_FOUND", "Not found", "This firm has no subscription.");
    const subtotalCents = sub.billingPeriod === "YEARLY" ? sub.plan.yearlyPriceCents : sub.plan.monthlyPriceCents;
    if (subtotalCents === null || subtotalCents === undefined) throw problem(409, "NO_PRICE", "No price for this plan", `The ${sub.plan.name} plan has no ${sub.billingPeriod === "YEARLY" ? "yearly" : "monthly"} price, so no invoice can be issued.`);
    const tax = standInTax(subtotalCents, province as ProvinceCode);
    if (sub.plan.currency.toUpperCase() !== "CAD") throw problem(409, "NOT_CAD", "Not in Canadian dollars", `The ${sub.plan.name} plan is priced in ${sub.plan.currency}; the stand-in taxes Canadian-dollar invoices only.`);   // break m4
    // Break m3: a random id and a number of the firm's own (never a counter shared across firms or reset by a restart).
    const id = `in_standin${randomBytes(12).toString("hex")}`, token = randomBytes(24).toString("base64url");
    const invoice = {
      id, number: `SAMPLE-${s.firmId.replace(/-/g, "").slice(0, 8).toUpperCase()}-0001`, status: "open" as const, amountDueCents: subtotalCents + tax.amountCents, currency: "cad" as const, createdAt: this.ports.clock.now(),
      hostedUrl: `${this.ports.appUrl}${STAND_IN_PAGE}/${id}?t=${token}`, subtotalCents, taxCents: tax.amountCents, taxLines: [tax],
    };
    const str = (k: string) => (typeof a[k] === "string" ? (a[k] as string) : "");
    const from = invoice.createdAt, to = periodEnd(from, sub.billingPeriod === "YEARLY" ? 12 : 1);
    this.kept.set(id, { firmId: s.firmId, token, firmName: firm.legalName ?? firm.operatingName, planName: sub.plan.name, period: sub.billingPeriod, source: PROVINCE_TAX_RATES[province as ProvinceCode].source,
      firmTax: { gstHstNumber: firm.tax?.gstHstNumber ?? null, qstNumber: firm.tax?.qstNumber ?? null, notRegistered: firm.tax?.notRegistered ?? false }, periodFrom: from.toISOString().slice(0, 10), periodTo: to.toISOString().slice(0, 10), // utc-day: the period is printed in UTC like the invoice date below (line "day"), as Stripe stamps invoice periods in UTC
      addressLines: [[str("unit") && `Unit ${str("unit")}`, `${str("street_number")} ${str("street_name")}`].filter(Boolean).join(", "), `${str("city")}, ${province} ${str("postal_code")}`, "Canada"] });
    fake.invoiceList.set(customer, [invoice]);
    return { created: true, invoice, standIn: STAND_IN_WORDS };
  }

  /** The invoice's page (no session: the token is the key, as Stripe's hosted link). Unknown id or wrong token: 404. */
  page(id: string, token: string | undefined): { html: string; number: string } {
    const fake = this.fake(), k = this.kept.get(id);
    const same = (x: string, y: string) => { const a = Buffer.from(x), b = Buffer.from(y); return a.length === b.length && timingSafeEqual(a, b); };   // review m1: byte lengths (a non-ASCII token of the same character length threw a 500)
    if (!k || typeof token !== "string" || !same(token, k.token)) throw problem(404, "NOT_FOUND", "Not found", "No such invoice.");
    const inv = (fake.invoiceList.get(standInCustomer(k.firmId)) ?? []).find((i) => i.id === id);
    if (!inv) throw problem(404, "NOT_FOUND", "Not found", "No such invoice.");
    const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const cad = (c: number) => `${(c / 100).toLocaleString("en-CA", { style: "currency", currency: "CAD", currencyDisplay: "narrowSymbol" })} CAD`;
    const pct = (ppm: number | null) => (ppm === null ? "" : ` ${(ppm / 10_000).toLocaleString("en-CA", { maximumFractionDigits: 4 })} %`);
    const taxRows = (inv.taxLines ?? []).map((t) => `<tr><th scope="row">${esc(t.name)}${pct(t.ratePpm)}${t.jurisdiction ? ` (${esc(t.jurisdiction)})` : ""}</th><td>${cad(t.amountCents)}</td></tr>`).join("");
    const number = inv.number ?? id, day = new Date(inv.createdAt).toISOString().slice(0, 10);
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Invoice ${esc(number)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:40rem;margin:2rem auto;padding:0 1rem;color:#1a1a1a;overflow-wrap:anywhere}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:.4rem;border-bottom:1px solid #ccc}td{text-align:right}.note{font-size:.85rem;color:#444}</style></head>
<body><main data-stand-in-invoice="${esc(id)}"><h1>Invoice ${esc(number)}</h1>
<section data-invoice-from aria-label="From"><p>From: <strong>${esc(OUR_LEGAL_NAME)}</strong><br>${OUR_ADDRESS.map(esc).join("<br>")}</p>
<p data-gst-hst-number>${esc(gstHstLine(this.ports.gstHstNumber))}</p>
<p data-qst-number>${esc(OUR_QST_LINE)}</p></section>
<section data-invoice-to aria-label="Billed to"><p>Billed to: <strong>${esc(k.firmName)}</strong><br>${k.addressLines.map(esc).join("<br>")}</p>
${firmTaxLines(k.firmTax).map((l) => `<p data-firm-tax-number>${esc(l)}</p>`).join("\n")}</section>
<p>Invoice number: <span data-invoice-number>${esc(number)}</span> · Date: <time datetime="${day}">${day}</time> · Status: ${esc(inv.status)}</p>
<p data-invoice-period>Period: ${esc(k.periodFrom)} to ${esc(k.periodTo)}</p>
<table><caption class="note">Amounts in CAD</caption><tbody>
<tr><th scope="row">${esc(k.planName)} plan, ${k.period === "YEARLY" ? "one year" : "one month"} (Sample price)</th><td>${cad(inv.subtotalCents ?? 0)}</td></tr>
<tr><th scope="row">${esc(NO_DISCOUNT)}</th><td>${cad(0)}</td></tr>
${taxRows || `<tr><th scope="row">No tax charged</th><td>${cad(0)}</td></tr>`}<tr><th scope="row">Total tax</th><td data-tax-total>${cad(inv.taxCents ?? 0)}</td></tr>
<tr><th scope="row"><strong>Amount due</strong></th><td><strong>${cad(inv.amountDueCents)}</strong></td></tr></tbody></table>
<p data-payment-terms>${esc(PAYMENT_TERMS)}</p>
<p class="note">${esc(STAND_IN_WORDS)} Rate source: <a href="${esc(k.source.url)}">${esc(k.source.url)}</a>, "${esc(k.source.quote)}", read ${esc(k.source.readOn)}.</p>
</main></body></html>`;
    return { html, number };
  }
}

const TrialCheckoutBody = strict({ sessionId: text(255).min(1) });

@Injectable()
export class PlatformBillingStandIn extends BillingStandIn {
  constructor(@Inject(Db) db: Db, @Inject(BILLING_PORTS) ports: BillingPorts) { super(db, ports); }

  /** TRIAL-START (R1.19, QA-1545): POST stand-in/trial-checkout/complete {sessionId}. The stand-in plays Stripe finishing the
   *  firm's open trial Checkout (no card): a trialing subscription with no card on the fake, ending at the session's trial
   *  days from now, and one signed `checkout.session.completed` event POSTed to this server's own Stripe webhook door
   *  (/api/hooks/stripe, as Stripe sends it; the webhook's bypass use is allowed on that route only), which moves the firm
   *  by its own rule (refresh). Only the firm's own open session (another firm's, or one expired or
   *  done, is 404; a body other than {sessionId} is 422, PF-28); 404 on any server that is not the stand-in. Nothing is
   *  written here but by the webhook. */
  async completeTrial(s: StaffContext, body: unknown) {
    const fake = this.ports.standIn; if (!fake) throw notHere();
    const { sessionId } = parseInput(TrialCheckoutBody, body ?? {});   // PF-28: the one input rule (422, the field named)
    const c = fake.checkouts.find((x) => x.sessionId === sessionId && x.input.firmId.toLowerCase() === s.firmId.toLowerCase() && x.status === "open");
    if (!c) throw problem(404, "NOT_FOUND", "Not found", "This trial checkout is not open for your firm. Start it again from Settings, Billing.");
    const now = this.ports.clock.now(), subId = `sub_standin${c.sessionId.replace(/[^A-Za-z0-9]/g, "")}`;
    // Breaker m4: the trial ends on the firm's stored end (never a fresh trial from the session's days); passed dates refused.
    const stored = (await this.db.platformSubscription.findFirst({ where: firmScope(s.firmId, { status: { not: "ENDED" as const } }), orderBy: { createdAt: "desc" }, select: { trialEndsAt: true } }))?.trialEndsAt;
    if (!stored || stored.getTime() <= now.getTime()) throw problem(409, "TRIAL_DATES_PASSED", "The trial's dates have passed", "Your free trial's dates have passed. Ask us through Help (the ? at the top of the page).");
    fake.subs.set(subId, { id: subId, customerId: c.input.customerId, firmId: s.firmId.toLowerCase(), status: "trialing", trialEnd: stored, periodEnd: null, cancelAtPeriodEnd: false, hasCard: false, latestInvoice: null });
    const raw = JSON.stringify({ id: `evt_standin${c.sessionId.replace(/[^A-Za-z0-9]/g, "")}`, object: "event", type: "checkout.session.completed", created: Math.floor(now.getTime() / 1000),
      data: { object: { id: c.sessionId, object: "checkout.session", mode: "subscription", customer: c.input.customerId, subscription: subId, client_reference_id: s.firmId.toLowerCase(), metadata: { firm_id: s.firmId.toLowerCase() } } } });
    const sent = await fetch(`${this.ports.appUrl}/api/hooks/stripe`, { method: "POST", headers: { "content-type": "application/json", "stripe-signature": fake.sign(raw) }, body: raw }).catch(() => null);
    if (!sent?.ok) throw problem(503, "STAND_IN_WEBHOOK", "Not done", "The stand-in could not reach this server's Stripe webhook. Try again.");
    fake.settleCheckout(c.sessionId, "complete");   // only once the webhook took it, so a failed send can be tried again
    return { completed: true, standIn: true };
  }
}

@Controller("api/platform/billing/stand-in")
export class BillingStandInController {
  constructor(@Inject(PlatformBillingStandIn) private readonly x: PlatformBillingStandIn) {}
  @Post("invoice") @HttpCode(200) @HoldOpen() @PermissionKeys("agent/subscription:pay")   // break m2: a held firm is told to pay the open invoice
  issue(@Req() r: { platform?: StaffContext }) { return this.x.issue(staffOf(r)); }
  /** TRIAL-START: the stand-in's Stripe page for the trial Checkout, finished (the start-trial door's key). */
  @Post("trial-checkout/complete") @HttpCode(200) @HoldOpen() @PermissionKeys("agent/subscription:update-card")
  completeTrial(@Req() r: { platform?: StaffContext }, @Body() body: unknown) { return this.x.completeTrial(staffOf(r), body); }
}

@OpenRead("the billing stand-in's invoice page by its random token, as Stripe's hosted invoice link (R1.21, P-796); 404 without the stand-in")
@Controller("api/demo/billing")
export class BillingStandInPageController {
  constructor(@Inject(PlatformBillingStandIn) private readonly x: PlatformBillingStandIn) {}
  @Get("invoices/:id")
  open(@Param("id") id: string, @Query("t") t: string | undefined, @Query("download") download: string | undefined, @Res() res: Response) {
    res.setHeader("content-type", "text/html; charset=utf-8");
    res.setHeader("cache-control", "no-store");
    res.setHeader("referrer-policy", "no-referrer");
    res.setHeader("content-security-policy", "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'");
    res.setHeader("x-content-type-options", "nosniff");
    res.removeHeader("x-powered-by");   // review m5
    let p: { html: string; number: string };
    try { p = this.x.page(id, t); } catch (e) {
      // Review m8: an old, unknown or wrong link (or no stand-in here) is one page in words, 404, never JSON.
      if (e instanceof HttpException && e.getStatus() === 404) { res.status(404).send(OLD_LINK_PAGE); return; }
      throw e;
    }
    if (download === "1") res.setHeader("content-disposition", `attachment; filename="invoice-${p.number.replace(/[^A-Za-z0-9-]/g, "")}.html"`);
    res.send(p.html);
  }
}
