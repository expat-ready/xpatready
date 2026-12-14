// J-91 (map row 91, R1.91: plans, change, cancel, invoices, card update, yearly plans, billing emails) on Stripe test
// mode. Part 1 of R1.91 (shape product/screens/R1.91/shape.md §2; set-up script and relay on main, #4658): this file
// proves the walk job's wiring end to end, on an isolated copy of the running app (its own database and port, never
// :4400), against Stripe's test mode. Part 4 adds the Owner's journey by screens (sign-up → card → change plan → yearly →
// cancel → invoices, each email) and carries `Completes: R1.91`.
// Where the key is (founder 4 Dec, no secret in a workflow a PR controls, write-token.py W6): only walks-stripe.yml, on
// main (a merge, or a dispatch on main), in the GitHub environment stripe-test (deployment branches: main only), sets
// J91_KEYED=1 and the key. Anywhere else (walks.yml on a PR or a merge, a lane) W11 (the fail line, no Stripe call) runs
// and W1–W10, W12 and W13 are HELD by name (W10's and W13's rules alone are checked on recorded shapes); the exit is W11's and
// those rules'.
//   W1 (the key): a Stripe test-mode secret key is given (PLATFORM_STRIPE_TEST_SECRET_KEY of environment stripe-test,
//       sk_test_ only, never printed). None, or not a test key: FAIL in words, nothing called, exit 1.
//   W2 (the copy is set up for Stripe): an unsigned body → 400 "Not signed" (not 503 "Billing is not set up here"); a probe
//       event signed with this run's webhook secret → 200 received, which only Stripe's own adapter gives (the local fake,
//       used when the key did not reach the copy, refuses it): PLATFORM_STRIPE_SECRET_KEY and the per-run
//       PLATFORM_STRIPE_WEBHOOK_SECRET both reached it.
//   W3 (the set-up script, PF-16): stripe-setup.ts on the copy's database exits 0; each active plan with a Sample price
//       gets Stripe price ids in platform_plan, each read back from Stripe with the plan table's amount, CAD and period;
//       a second run makes nothing.
//   W4 (the relay): a test customer and a trialing subscription on a price W3 wrote (no card, US$0); the relay delivers
//       Stripe's own customer.subscription.created event, signed with the copy's per-run secret; the copy stores it once
//       (webhook_receipt) and handles it ("no firm matched": the customer is no firm's yet, part 4 makes the firm's own).
//   W5 (the route's guards on a real event): the same event again → stored once ("duplicate"); a wrong signature → 400.
// Part 4 (R1.91-4, P-916; planned in a cloud lane with no key, built on a Mac lane with the test key, Lead 36):
//   W6 (the firm's own subscription): a firm signed up by the public door (its Stripe customer, metadata firm_id, made by
//       the sign-up itself) gets a trialing subscription on its plan's W3 price, made through the API (not Checkout's
//       hosted page); the relay delivers customer.subscription.created and webhook.ts links it to the firm
//       (stripe_subscription_id set, status TRIAL). US$0, no card.
//   W7 (plan change, by screens at 1440 px): the Owner signs in, opens Plan and billing › Change plan, picks another plan;
//       What happens shows US$0 due now before Confirm; the trial switch applies at once; Stripe read back on the new price.
//   W8 (yearly): the same panel, Monthly → Yearly; US$0 due now; Stripe read back on the yearly price.
//   W9 (each email once): one platform.billing.email_sent line per change line; W7's line is still sent once after
//       W8's change ran the send again.
//   W10 (the portal): with the business address saved, "Manage plan and billing" → POST billing/portal → the tab lands
//       on a billing.stripe.com session page (/p/session, or under it) and on no other outside host; nothing clicked
//       inside it. The rule is portalLanding below; its pass and fail cases also run with no key (R1.91-5).
//   W11 (fail line): the sample firm's Case Officer: POST billing/portal → 403, and Plan and billing shows no portal
//       button (the Owner's page showed one in W10).
//   W12 (cancel, R1.91-4): in W10's portal session the Owner cancels (Stripe's own controls, found by their words); Stripe
//       reads back cancel at the period's end, still trialing; the relay delivers customer.subscription.updated; one
//       platform.subscription.cancel_set line and one billing email for it, sent by the 5-minute sweep (still one after 10 s
//       more of relayed updates); Plan and billing says
//       "Cancels on <the trial's end>". With W7–W9 this is the Owner's journey that carries `Completes: R1.91`.
// STRIPE-TEST-CLOCK (Lead 8, 14 Dec 2026; the founder's ask of 07:2x IST): the customer emails cannot be switched on in a
// sandbox (greyed out, live mode only: STRIPE-EMAILS-RETRIES), so this step proves Smart Retries and the dunning states on
// a Stripe test clock; the emails stay on the launch checklist (stripe-setup.ts LAUNCH_LINES).
//   W13 (the test clock): a second firm by the sign-up door (its Stripe customer, metadata firm_id, made by the sign-up);
//       a test clock attached to that customer (TestClockCreateParams.customer: "Existing customer this test clock will be
//       attached to"); the test card that attaches and then fails every charge (4000000000000341, Stripe's test
//       PaymentMethod pm_card_chargeCustomerFail) as its default; a 10-day trial on a W3 monthly price. The clock is advanced: day 4 (invoice.upcoming, the 7-day renewal event the desk read),
//       day 8 (customer.subscription.trial_will_end, 3 days before the trial ends), day 10 + 2 h (the first invoice,
//       attempted an hour after it is made: invoice.payment_failed attempt 1; Stripe past_due, ours OVERDUE, the firm
//       Active), then day 17, 24 + 2 h and 26 + 2 h (Smart Retries' attempts within 2 weeks: attempt_count rising on
//       the same invoice; each attempt stamped with the clock time it was first seen at, an upper bound), then, with no
//       retry left (the invoice's next_payment_attempt null), Stripe's status and ours by webhook.ts's map. Six advances,
//       each awaited up to 2 minutes; W13 runs after W12 (so it never delays R1.91's own steps) with one 15-minute limit. Every event is relayed to
//       the copy's webhook and its receipt read back (stored once, handled, a firm matched); each event id is printed as an
//       EVIDENCE line. The rule is dunningProblems below; its pass and fail cases also run with no key.
//       Not driven (package docs, stripe@23.1.0 Events.d.ts): customer.source.expiring "only works with legacy integrations
//       using Card or Source objects. If you use the PaymentMethod API, this event won't occur."; stripe@23.1.0 has no
//       payment_method.card_automatically_updated, and payment_method.automatically_updated "Occurs whenever a payment
//       method's details are automatically updated by the network" (no clock drives it). The expiring-card email, like the
//       other four, is proven only in live mode: the LAUNCH check.
// Fails on the fake (P-606): with no key the walk stops at W1; the receipt is looked up by the event id Stripe gave.
// The sign-up in W6 also opens a no-card trial Checkout Session (signup.ts startTrial) that nobody completes: US$0, and
// Stripe expires it by itself after 24 hours; the walk leaves it (review round 1, Nit 3).
// Clean-up, once, at the end or on SIGTERM/SIGINT (then a non-zero exit): the subscription cancelled and the customer
// deleted in the test account; the relay stopped. A hard kill (SIGKILL) can still leave one test-mode customer (US$0).
// Sample data only; US$0 (Stripe test mode charges nothing), no model call, no live mail. The key is never printed.
// Run from prototype/ with a test key in the environment (walks-stripe.yml sets these three):
//   export J91_KEYED=1 PLATFORM_STRIPE_SECRET_KEY=sk_test_… PLATFORM_STRIPE_WEBHOOK_SECRET=whsec_$(openssl rand -hex 24)
//   zsh studio/tools/isolated.sh j91 4691 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j91 4691 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_91.ts j91 4691
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type Locator, type Page } from "playwright";
import Stripe from "stripe";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { client, recorder } from "../runtime/api.ts";
import { keyProblem, lookupKey } from "../../api/src/platform/billing/stripe-setup.ts";
import { StripeRelay } from "./stripe-relay.ts";

const NAME = process.argv[2] ?? "j91", PORT = Number(process.argv[3] ?? 4691), DBNAME = `xr_studio_${NAME}`, BASE = `http://127.0.0.1:${PORT}`;
const STUDIO = join(import.meta.dirname, "..", "..");
const { ok, summary } = recorder();
const { sql } = client(PORT, DBNAME);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const run = `j91-${Date.now().toString(36)}`;

const SHOTS = join(STUDIO, "..", "..", "product", "screens", "J-91", "screenshots");
const shot = (p: Page, name: string) => { mkdirSync(SHOTS, { recursive: true }); return p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true }); };
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other journeys
const j = async (method: string, path: string, body?: unknown, token?: string): Promise<{ status: number; body: any }> => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b };
};
const one = (q: string) => sql(q).split("\n")[0].trim();
const ctxOf = (b: Browser) => b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
/** Signs in by screens (the local sign-in card, PLATFORM_IDENTITY=local) and opens Plan and billing. */
const billingAs = async (p: Page, firmKey: string, email: string) => {
  await p.goto(`${BASE}/account`);
  await p.getByLabel("Firm key").fill(firmKey); await p.getByLabel("Work email").fill(email); await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.locator("[data-account], [data-terms-page]").first().waitFor({ timeout: 20_000 });
  // Settled before any count (review round 1, Nits 1 and 2): the summary (a person who may pay) or the no-view notice.
  await p.goto(`${BASE}/settings/billing`); await p.locator("[data-billing-summary], [data-billing-no-view]").first().waitFor({ timeout: 30_000 });
};
/** W10's rule (R1.91-5; run 47614267808 on main: the tab settled on billing.stripe.com/p/session, with no segment after
 *  it, and the old /^\/p\/session\// refused it): the business address saved, one portal button, the tab on exactly
 *  billing.stripe.com at /p/session or under it, and every outside host the tab passed through exactly billing.stripe.com
 *  (any other host fails, a Stripe look-alike or another Stripe host included). */
const PORTAL_HOST = "billing.stripe.com";
function portalLanding(v: { address: number; ownerButtons: number; host: string; path: string; away: string[] }): boolean {
  return v.address === 200 && v.ownerButtons === 1 && v.host === PORTAL_HOST && /^\/p\/session(\/|$)/.test(v.path) && v.away.every((h) => h === PORTAL_HOST);
}
/** W10's rule on recorded landings, no Stripe call: the landing main saw passes; each other host, path or count fails. */
function portalRuleCases() {
  const seen = { address: 200, ownerButtons: 1, host: "billing.stripe.com", path: "/p/session", away: ["billing.stripe.com"] };   // run 47614267808
  const passes = [seen, { ...seen, path: "/p/session/test_YWNjdF8x" }, { ...seen, away: [] }];
  const fails = [{ ...seen, away: ["billing.stripe.com", "checkout.stripe.com"] }, { ...seen, away: ["evil.example"] }, { ...seen, away: ["billing.stripe.com.evil.example"] },
    { ...seen, host: "checkout.stripe.com" }, { ...seen, path: "/p/login" }, { ...seen, path: "/p/sessions" }, { ...seen, ownerButtons: 0 }, { ...seen, address: 400 }];
  const wrong = [...passes.filter((c) => !portalLanding(c)).map((c) => ({ shouldPass: c })), ...fails.filter((c) => portalLanding(c)).map((c) => ({ shouldFail: c }))];
  ok(`R1.91 W10 rule (no Stripe call): the landing main saw (billing.stripe.com/p/session) and ${passes.length - 1} like it pass; ${fails.length} others (another outside host, another Stripe host, another path, no button, no address) fail`, wrong.length === 0, wrong);
}
/** W13's rule (STRIPE-TEST-CLOCK): what one test-clock run recorded, and why it is not the dunning journey (empty: it is).
 *  Each event: stored once by Stripe's id, handled, and matched to the firm (outcome "<type>: …", never "no firm matched").
 *  The failed payments: the first attempt and at least one Smart Retry, all on one invoice, attempt_count 1, 2, … rising,
 *  within 2 weeks of the first (the sandbox's setting, read 14 Dec 2026: up to 8 times within 2 weeks). After the first:
 *  Stripe past_due, ours OVERDUE, the firm still ACTIVE. After the last retry: one of Stripe's end states, and ours as
 *  webhook.ts maps it (TC_OURS: the contract's map, written out here as the expected value). */
type TcEvent = { id: string; type: string; stored: number; handled: boolean; outcome: string };
type TcFailed = TcEvent & { invoice: string; attempt: number; at: number };
type TcRecord = { upcoming: TcEvent | null; trialWillEnd: TcEvent | null; failed: TcFailed[]; afterFirst: { stripe: string; ours: string; firm: string }; final: { stripe: string; ours: string; nextAttempt: number | null; invoiceStatus: string } };
const TC_OURS: Record<string, string> = { past_due: "OVERDUE", unpaid: "PAYMENT_HOLD", paused: "PAYMENT_HOLD", canceled: "ENDED" };
const TC_RETRY_WINDOW_S = 14 * 86_400 + 3_600;
function tcEventProblems(e: TcEvent | null, type: string): string[] {
  if (!e) return [`no ${type} delivered`];
  const out: string[] = [];
  if (e.type !== type) out.push(`${e.id} is ${e.type}, not ${type}`);
  if (e.stored !== 1) out.push(`${type} ${e.id} stored ${e.stored} times, not once`);
  if (!e.handled) out.push(`${type} ${e.id} not handled`);
  if (!e.outcome.startsWith(`${type}: `) || /no firm matched|ignored/.test(e.outcome)) out.push(`${type} ${e.id} outcome "${e.outcome}" (no firm matched or ignored)`);
  return out;
}
function dunningProblems(r: TcRecord): string[] {
  const out = [...tcEventProblems(r.upcoming, "invoice.upcoming"), ...tcEventProblems(r.trialWillEnd, "customer.subscription.trial_will_end")];
  const f = r.failed;
  if (f.length < 2) out.push(`${f.length} failed payment attempt(s): the first and at least one Smart Retry are needed`);
  for (const e of f) out.push(...tcEventProblems(e, "invoice.payment_failed"));
  if (new Set(f.map((e) => e.invoice)).size > 1) out.push(`the attempts are on ${new Set(f.map((e) => e.invoice)).size} invoices, not one`);
  if (f.some((e, i) => e.attempt !== i + 1)) out.push(`attempt_count ${f.map((e) => e.attempt).join(", ")}, not 1, 2, … in order`);
  if (f.length && f[f.length - 1].at - f[0].at > TC_RETRY_WINDOW_S) out.push("a retry more than 2 weeks after the first attempt");
  if (r.afterFirst.stripe !== "past_due" || r.afterFirst.ours !== "OVERDUE" || r.afterFirst.firm !== "ACTIVE") out.push(`after the first failure: Stripe ${r.afterFirst.stripe}, ours ${r.afterFirst.ours}, firm ${r.afterFirst.firm} (past_due, OVERDUE, ACTIVE expected)`);
  if (r.final.nextAttempt !== null) out.push("a retry is still scheduled (next_payment_attempt set): not after the last retry");
  // fresh review Nit 1: with "mark the invoice uncollectible" as the end setting, Stripe sets the subscription back to
  // active (webhook.ts's header): a valid end state when the last invoice is uncollectible and ours is ACTIVE.
  if (r.final.stripe === "active" && r.final.invoiceStatus === "uncollectible") { if (r.final.ours !== "ACTIVE") out.push(`after the last retry: Stripe active with the invoice uncollectible, ours ${r.final.ours} (ACTIVE expected)`); }
  else if (!(r.final.stripe in TC_OURS)) out.push(`after the last retry Stripe says ${r.final.stripe}, not an end state (${Object.keys(TC_OURS).join(", ")})`);
  else if (r.final.ours !== TC_OURS[r.final.stripe]) out.push(`after the last retry: Stripe ${r.final.stripe}, ours ${r.final.ours} (${TC_OURS[r.final.stripe]} expected)`);
  return out;
}
/** W13's rule on recorded shapes, no Stripe call: a good run passes; each broken one fails. */
function dunningRuleCases() {
  const ev = (type: string, id: string): TcEvent => ({ id, type, stored: 1, handled: true, outcome: `${type}: stripe trialing` });
  const fl = (n: number, at: number): TcFailed => ({ ...ev("invoice.payment_failed", `evt_f${n}`), invoice: "in_1", attempt: n, at });
  const good: TcRecord = { upcoming: ev("invoice.upcoming", "evt_u"), trialWillEnd: ev("customer.subscription.trial_will_end", "evt_t"), failed: [fl(1, 0), fl(2, 3 * 86_400), fl(3, 7 * 86_400)], afterFirst: { stripe: "past_due", ours: "OVERDUE", firm: "ACTIVE" }, final: { stripe: "canceled", ours: "ENDED", nextAttempt: null, invoiceStatus: "open" } };
  const passes: TcRecord[] = [good, { ...good, final: { stripe: "unpaid", ours: "PAYMENT_HOLD", nextAttempt: null, invoiceStatus: "open" } }, { ...good, failed: good.failed.slice(0, 2) }, { ...good, final: { stripe: "active", ours: "ACTIVE", nextAttempt: null, invoiceStatus: "uncollectible" } }];
  // review r1 Nit 3: each broken run must raise the problem it is about (its pattern), not just any problem
  const fails: Array<[string, TcRecord, RegExp]> = [
    ["no upcoming event", { ...good, upcoming: null }, /no invoice\.upcoming delivered/],
    ["trial_will_end matched no firm", { ...good, trialWillEnd: { ...good.trialWillEnd!, outcome: "customer.subscription.trial_will_end: no firm matched" } }, /trial_will_end evt_t outcome/],
    ["only the first attempt (no Smart Retry)", { ...good, failed: good.failed.slice(0, 1) }, /1 failed payment attempt/],
    ["a failed payment stored twice", { ...good, failed: [good.failed[0], { ...good.failed[1], stored: 2 }] }, /stored 2 times/],
    ["attempts on two invoices", { ...good, failed: [good.failed[0], { ...good.failed[1], invoice: "in_2" }] }, /on 2 invoices/],
    ["attempts out of order", { ...good, failed: [good.failed[1], good.failed[0]] }, /not 1, 2, … in order/],
    ["a retry after 2 weeks", { ...good, failed: [good.failed[0], { ...good.failed[1], at: 15 * 86_400 }] }, /more than 2 weeks/],
    ["ours still TRIAL after the first failure", { ...good, afterFirst: { ...good.afterFirst, ours: "TRIAL" } }, /after the first failure/],
    ["ours OVERDUE when Stripe canceled", { ...good, final: { stripe: "canceled", ours: "OVERDUE", nextAttempt: null, invoiceStatus: "open" } }, /ENDED expected/],
    ["Stripe still active after the retries", { ...good, final: { stripe: "active", ours: "ACTIVE", nextAttempt: null, invoiceStatus: "open" } }, /not an end state/],
    ["active with the invoice uncollectible but ours OVERDUE", { ...good, final: { stripe: "active", ours: "OVERDUE", nextAttempt: null, invoiceStatus: "uncollectible" } }, /ACTIVE expected/],
    ["past_due with a retry still scheduled (review r1 I2)", { ...good, final: { stripe: "past_due", ours: "OVERDUE", nextAttempt: 30 * 86_400, invoiceStatus: "open" } }, /still scheduled/],
  ];
  const wrong = [...passes.filter((r) => dunningProblems(r).length).map((r) => ({ shouldPass: dunningProblems(r) })), ...fails.filter(([, r, why]) => !dunningProblems(r).some((p) => why.test(p))).map(([n, r]) => ({ shouldFail: n, got: dunningProblems(r) }))];
  ok(`STRIPE-TEST-CLOCK W13 rule (no Stripe call): a recorded dunning run and ${passes.length - 1} like it pass; ${fails.length} broken ones (a missing or unmatched event, no Smart Retry, a duplicate, two invoices, out of order, past 2 weeks, a wrong state, a retry still scheduled, active with an uncollectible invoice but ours not ACTIVE) each fail for its own reason`, wrong.length === 0, wrong);
}
/** QA-1066: the subscription's entry on the portal's first page (Stripe's redesigned portal), a link or button whose
 *  name holds the subscription's Stripe product name (the plan's name, stripe-setup.ts); never matches an empty name. */
function portalEntry(p: Page, productName: string): Locator {
  const name = new RegExp(productName ? productName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : "(?!)", "i");
  return p.getByRole("link", { name }).or(p.getByRole("button", { name })).first();
}
/** QA-1066: one 45 s wait on Stripe's page; when it times out, the error names what the page offered (its links and
 *  buttons, and the start of its text), so a red run says why in its log (a cloud copy cannot open the artifact). */
async function waitNamed(p: Page, l: Locator, what: string): Promise<void> {
  try { await l.waitFor({ timeout: 45_000 }); } catch (e) {
    const controls = await p.locator("a, button, [role=link], [role=button]").evaluateAll((els) => els.map((el) => (el.getAttribute("aria-label") || (el as HTMLElement).innerText || "").trim().replace(/\s+/g, " ")).filter(Boolean).slice(0, 40)).catch(() => [] as string[]);
    const text = (await p.locator("body").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 600);
    throw new Error(`${what} not shown in 45 s on ${new URL(p.url()).host}${new URL(p.url()).pathname.slice(0, 12)}; its controls: ${JSON.stringify(controls)}; its text: ${text} (${(e as Error).message.split("\n")[0]})`, { cause: e });
  }
}
/** W11 (the fail line; needs no Stripe key, so it runs keyed or not): on the sample firm (seeded here), the Owner's Plan
 *  and billing offers "Manage plan and billing" (the pass, P-606), and the Case Officer (no agent/subscription:cancel)
 *  gets 403 from POST billing/portal and sees no portal button. */
async function roleLine(b: Browser, snap: (p: Page, name: string) => Promise<unknown>) {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
  await seedSampleFirms(db); await db.$disconnect();
  const owner = one(`select email from platform_staff where actor_id = 'user-R'`), officer = one(`select email from platform_staff where actor_id = 'user-O'`);
  const po = await (await ctxOf(b)).newPage(); await billingAs(po, "sample-firm", owner);
  await po.locator("[data-stripe='portal']").waitFor({ timeout: 20_000 });
  const ownerButtons = await po.locator("[data-stripe='portal']").count();
  await snap(po, "w11-billing-owner-1440");
  ok("R1.91 W11 pass (P-606): the sample firm's Owner sees 'Manage plan and billing' on Plan and billing", ownerButtons === 1, { ownerButtons });
  const tOfficer = (await j("POST", "/api/platform/session/local", { firmKey: "sample-firm", email: officer, secondStep: true })).body?.token as string | undefined;
  const refused = await j("POST", "/api/platform/billing/portal", {}, tOfficer);
  const pc = await (await ctxOf(b)).newPage(); await billingAs(pc, "sample-firm", officer);
  const officerPage = (await pc.locator("[data-billing-no-view]").count()) ? "no-view" : "summary";
  const officerButtons = await pc.locator("[data-stripe='portal']").count();
  await snap(pc, "w11-billing-case-officer-1440");
  ok("R1.91 W11 fail: a Case Officer: POST billing/portal → 403, and Plan and billing shows no portal button", !!tOfficer && refused.status === 403 && officerButtons === 0, { signedIn: !!tOfficer, status: refused.status, code: refused.body?.code, officerButtons, officerPage });
}

/** A firm of our own by the public sign-up door (R1.90 walks its screens); the sign-up makes its Stripe customer. */
async function signUpFirm(tag: string, needs: string) {
  const email = `owner.j91.${tag}@example.com`;
  const pub = await j("GET", "/api/public/plans");
  await wait(3300);   // the sign-up form's stamp (a form sent too fast is refused, as a bot's)
  const up = await j("POST", "/api/public/signup", { email, password: `Sample-${tag}-Horse-91!`, firmName: `Sample Billing Firm ${tag}`, countryCode: "CA", planCode: "team", acceptedTerms: (pub.body.terms ?? []).map((t: { id: string }) => t.id), formStamp: pub.body.formStamp });
  let mail: { subject: string; body: string } | undefined;
  for (let i = 0; i < 75 && !mail; i++) { await wait(200); mail = ((await j("GET", `/api/demo/platform-inbox?address=${encodeURIComponent(email)}`)).body.messages ?? []).find((m: { subject: string }) => m.subject === "Your ExpatReady verification code"); }
  const m = mail?.body.match(/sign-up\/verify#token=([A-Za-z0-9_-]{43})&code=(\d{6})/);
  const made = m ? await j("POST", "/api/public/signup/verify", { token: m[1], code: m[2] }) : { status: 0, body: {} };
  const firmKey: string = made.body.firmKey ?? "";
  if (!firmKey) throw new Error(`no firm from the sign-up door (signup ${up.status}, verify ${made.status}): ${needs} need it`);
  return { email, firmKey, F: `(select id from platform_firm where key = '${firmKey}')`, firmId: one(`select id from platform_firm where key = '${firmKey}'`) };
}

// Keyed only in walks-stripe.yml (J91_KEYED=1, on main, environment stripe-test; founder 4 Dec, no secret in a workflow a
// PR controls). Anywhere else (walks.yml on a PR or a merge, a lane): W11 runs (no Stripe call); W1–W10 and W12 are HELD by name.
if (process.env.J91_KEYED !== "1") {
  const b = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED, slowMo: process.env.HEADED ? 150 : 0 }));
  portalRuleCases(); dunningRuleCases();
  try { await roleLine(b, shot); } catch (e) { ok("R1.91 W11: the fail line ran to its end", false, { error: (e as Error).message }); } finally { await b.close(); }
  console.log("HELD  STRIPE-TEST-CLOCK W13: the test-clock dunning drive calls Stripe test mode only in walks-stripe.yml on main; not keyed here, nothing called");
  console.log("HELD  R1.91 W1–W10, W12: j_91 calls Stripe test mode only in walks-stripe.yml on main (environment stripe-test); not keyed here (J91_KEYED unset), nothing called");
  process.exit(summary() ? 1 : 0);
}
// W1: the key, before anything else; never printed.
const key = process.env.PLATFORM_STRIPE_SECRET_KEY, hookSecret = process.env.PLATFORM_STRIPE_WEBHOOK_SECRET ?? "";
const bad = keyProblem(key) ?? (key && !key.startsWith("sk_test_") ? "not a Stripe test-mode secret key (sk_test_…)" : null);
if (!ok("R1.91 W1: a Stripe test-mode secret key is given (PLATFORM_STRIPE_SECRET_KEY; walks.yml gives the repository secret PLATFORM_STRIPE_TEST_SECRET_KEY to j_91 only)", !bad, bad ?? undefined)) {
  console.log("j_91 walks only against Stripe test mode: stopped at W1, nothing called.");
  process.exit(summary() ? 1 : 0);
}
const stripe = new Stripe(key!, { maxNetworkRetries: 2, timeout: 20_000 });
let customer: Stripe.Customer | null = null, sub: Stripe.Subscription | null = null, relay: StripeRelay | null = null;
/** W6–W11: the signed-up firm's customer and subscription (cleaned up too), its relay and the browser. */
let firmCustomer: string | null = null, firmSub: Stripe.Subscription | null = null, firmRelay: StripeRelay | null = null, browser: Browser | null = null;
/** W13: the test clock (deleting it deletes its customer and subscription) and its relay. */
let clockId: string | null = null, tcRelay: StripeRelay | null = null, tcCustomer: string | null = null, tcPrice: string | undefined;
/** review r2 Nit 1: set when W13's 15-minute limit fires; the abandoned drive stops at its next advance or wait. */
let tcStop = false;
/** The clean-up, once (the end, or a signal): relay stopped, subscription cancelled, customer deleted; at most 60 s. */
let cleaning: Promise<void> | null = null, setupChild: ReturnType<typeof spawn> | null = null;
const cleanUp = () => cleaning ??= Promise.race([(async () => {
  setupChild?.kill("SIGTERM");   // a set-up run still going is stopped (it is idempotent: the next run finds what it made)
  await relay?.stop(5_000).catch(() => undefined);
  await firmRelay?.stop(5_000).catch(() => undefined);
  await tcRelay?.stop(5_000).catch(() => undefined);
  if (clockId) await stripe.testHelpers.testClocks.del(clockId).catch((e: Error) => console.log(`  clean-up: test clock not deleted: ${e.message}`));
  if (tcCustomer) await stripe.customers.del(tcCustomer).catch(() => undefined);   // review r1 I1: never left behind (usually gone with its clock)
  await browser?.close().catch(() => undefined);
  if (firmSub) await stripe.subscriptions.cancel(firmSub.id).catch((e: Error) => console.log(`  clean-up: the firm's subscription not cancelled: ${e.message}`));
  if (firmCustomer) await stripe.customers.del(firmCustomer).catch((e: Error) => console.log(`  clean-up: the firm's customer not deleted: ${e.message}`));
  if (sub) await stripe.subscriptions.cancel(sub.id).catch((e: Error) => console.log(`  clean-up: subscription not cancelled: ${e.message}`));
  if (customer) await stripe.customers.del(customer.id).catch((e: Error) => console.log(`  clean-up: customer not deleted: ${e.message}`));
})(), new Promise<void>((r) => setTimeout(() => { console.log("  clean-up: not finished within 60 s"); r(); }, 60_000).unref())]);
// SIGTERM (walk.mjs's 40-minute limit, a cancelled run) or SIGINT: j_91 answers first, so the clean-up runs before
// record.ts saves the recording (its own handler is replaced; process.exit below is record.ts's, which saves it), then a
// non-zero exit. A hard kill (SIGKILL) still skips it and can leave one test-mode customer with a trial that ends by
// itself with no card (US$0).
// Only the listeners process.listeners() shows go (record.ts's): tsx's own relay handler is hidden from it and stays, so
// tsx's parent hears the signal was taken and waits for this process instead of killing it.
for (const sig of ["SIGTERM", "SIGINT"] as const) {
  for (const l of process.listeners(sig)) process.off(sig, l as (...a: unknown[]) => void);
  process.once(sig, () => { console.log(`FAIL  R1.91: stopped by ${sig}; cleaning up the test-mode objects first`); void cleanUp().then(() => process.exit(sig === "SIGTERM" ? 143 : 130)); });
}
/** W13 (STRIPE-TEST-CLOCK): the dunning journey on a test clock; see the header. Records what it saw and judges it with
 *  dunningProblems. Every event id is printed as an EVIDENCE line (the record the PR and the launch check cite). */
async function testClockDrive(price: string) {
  const DAY = 86_400, tag = `${run}-tc`;
  const { F, firmId } = await signUpFirm(tag, "W13");
  // review r1 I1: the sign-up's own customer (metadata firm_id), attached to the clock; no second customer, no row changed.
  let cid: string | null = null;
  for (let i = 0; i < 40 && !cid; i++) { cid = one(`select coalesce(stripe_customer_id, '') from platform_subscription where firm_id = ${F}`) || null; if (!cid) await wait(500); }
  if (!cid) throw new Error("W13: no Stripe customer from the sign-up");
  tcCustomer = cid;
  const t0 = Math.floor(Date.now() / 1000);
  const clock = await stripe.testHelpers.testClocks.create({ frozen_time: t0, customer: cid, name: `xr ${tag}` });
  clockId = clock.id;
  const c = { id: cid };
  let pm: string | null = null, pmError = "";
  try { pm = (await stripe.paymentMethods.attach("pm_card_chargeCustomerFail", { customer: c.id })).id; } catch (e) { pmError = `${(e as Error).constructor.name} ${String((e as { code?: unknown }).code ?? "")}`.trim(); }
  ok("STRIPE-TEST-CLOCK W13: a test clock attached to the firm's own Stripe customer, and the test card 4000000000000341 (pm_card_chargeCustomerFail: attaches, then every charge fails) attached", !!pm, { pmError });
  if (!pm) return;
  await stripe.customers.update(c.id, { invoice_settings: { default_payment_method: pm } });
  tcRelay = new StripeRelay({ stripe, webhookUrl: `${BASE}/api/hooks/stripe`, signingKey: hookSecret, sinceSeconds: t0 - 5, log: (l) => console.log(`  ${l}`),
    only: (e) => (e.data.object as { customer?: string }).customer === c.id,
    types: ["customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted", "customer.subscription.trial_will_end", "invoice.upcoming", "invoice.created", "invoice.finalized", "invoice.payment_failed", "invoice.marked_uncollectible"] });
  const sub13 = await stripe.subscriptions.create({ customer: c.id, items: [{ price }], trial_period_days: 10, metadata: { firm_id: firmId, xr_walk: run } });
  const linked = await tcRelay.waitFor("customer.subscription.created", () => true, 90_000).catch((e: Error) => e);
  let link = "";
  for (let i = 0; i < 40; i++) { link = one(`select coalesce(stripe_subscription_id, '') || '|' || status from platform_subscription where firm_id = ${F} and status <> 'ENDED'`); if (link.startsWith(sub13.id)) break; await wait(500); }
  ok("STRIPE-TEST-CLOCK W13: the clock's trialing subscription is linked to the firm (stripe_subscription_id set, TRIAL)", !(linked instanceof Error) && link === `${sub13.id}|TRIAL`, { delivered: !(linked instanceof Error), ours: link.replace(/^sub_\w+/, "sub_…") });
  const advance = async (to: number) => {
    if (tcStop) throw new Error("W13 stopped: its 15-minute limit");
    await stripe.testHelpers.testClocks.advance(clock.id, { frozen_time: to });
    for (let i = 0; i < 60; i++) {
      const st = (await stripe.testHelpers.testClocks.retrieve(clock.id)).status;
      if (st === "ready") return;
      if (st === "internal_failure") throw new Error("the test clock reported internal_failure");
      await wait(2_000);
    }
    throw new Error("the test clock was not ready within 120 s");
  };
  const receipt = async (d: { id: string; type: string }): Promise<TcEvent> => {
    const id = d.id.replace(/[^A-Za-z0-9_]/g, "");
    let r = "";
    for (let i = 0; i < 60; i++) { r = sql(`SELECT count(*) || '|' || (count(handled_at) > 0)::int || '|' || coalesce(max(outcome),'') FROM webhook_receipt WHERE service = 'stripe' AND event_id = '${id}'`); if (r.split("|")[1] === "1") break; await wait(500); }
    const [n, handled, ...rest] = r.split("|");
    const e = { id: d.id, type: d.type, stored: Number(n), handled: handled === "1", outcome: rest.join("|") };
    console.log(`EVIDENCE  W13 ${e.type} ${e.id}: stored ${e.stored}, ${e.handled ? "handled" : "not handled"}, "${e.outcome}"`);
    return e;
  };
  const first = async (type: string) => { const d = await tcRelay!.waitFor(type, () => true, 120_000).catch(() => null); return d ? receipt(d) : null; };
  const ours = () => one(`select s.status || '|' || f.status from platform_subscription s join platform_firm f on f.id = s.firm_id where s.firm_id = ${F} and s.stripe_subscription_id = '${sub13.id}'`).split("|");
  const settle = async (want: (o: string[]) => boolean) => { let o = ours(); for (let i = 0; i < 60 && !want(o) && !tcStop; i++) { await tcRelay!.poll().catch(() => 0); await wait(1_000); o = ours(); } return o; };

  await advance(t0 + 4 * DAY + 3_600);
  let upcoming = await first("invoice.upcoming");
  await advance(t0 + 8 * DAY);
  upcoming ??= await first("invoice.upcoming");   // fresh review Nit 2: a renewal-event setting under 7 days fires after day 4
  const trialWillEnd = await first("customer.subscription.trial_will_end");
  await advance(t0 + 10 * DAY + 2 * 3_600);
  await tcRelay.waitFor("invoice.payment_failed", () => true, 120_000).catch(() => null);
  const s1 = await stripe.subscriptions.retrieve(sub13.id);
  const o1 = await settle((o) => o[0] === "OVERDUE");
  const afterFirst = { stripe: s1.status, ours: o1[0] ?? "", firm: o1[1] ?? "" };
  console.log(`EVIDENCE  W13 after the first failed payment: Stripe ${afterFirst.stripe}, ours ${afterFirst.ours}, firm ${afterFirst.firm}`);
  // review r1 Nit 2: each failed attempt is stamped with the clock time it was first seen at (an upper bound on when it
  // ran), not Event.created (whose clock is not documented in the package)
  const seenAt = new Map<string, number>();
  const stamp = async (at: number) => { for (let i = 0; i < 5; i++) { await tcRelay!.poll().catch(() => 0); await wait(1_000); } for (const d of tcRelay!.delivered.values()) if (d.type === "invoice.payment_failed" && !seenAt.has(d.id)) seenAt.set(d.id, at); };
  await stamp(t0 + 10 * DAY + 2 * 3_600);
  for (const to of [t0 + 17 * DAY, t0 + 24 * DAY + 2 * 3_600, t0 + 26 * DAY + 2 * 3_600]) { await advance(to); await stamp(to); }
  const failed: TcFailed[] = [];
  for (const d of [...tcRelay.delivered.values()].filter((x) => x.type === "invoice.payment_failed")) {
    const ev = await stripe.events.retrieve(d.id), inv = ev.data.object as Stripe.Invoice;
    failed.push({ ...(await receipt(d)), invoice: inv.id ?? "", attempt: inv.attempt_count, at: seenAt.get(d.id) ?? t0 + 26 * DAY + 2 * 3_600 });   // review r2 Nit 2: one clock only (seen after the last stamp: the last advance's time)
  }
  failed.sort((a, b) => a.at - b.at || a.attempt - b.attempt);
  const sEnd = await stripe.subscriptions.retrieve(sub13.id);
  const oEnd = await settle((o) => o[0] === (TC_OURS[sEnd.status] ?? "ACTIVE"));
  const lastInvoice = failed.length ? await stripe.invoices.retrieve(failed[failed.length - 1].invoice) : null;
  const final = { stripe: sEnd.status, ours: oEnd[0] ?? "", nextAttempt: lastInvoice ? lastInvoice.next_payment_attempt : null, invoiceStatus: lastInvoice?.status ?? "" };
  console.log(`EVIDENCE  W13 failed attempts on the clock: ${failed.map((f) => `#${f.attempt} ${f.id} (${f.invoice}, seen by day ${((f.at - t0) / DAY).toFixed(1)})`).join("; ") || "none"}`);
  console.log(`EVIDENCE  W13 at day 26: Stripe ${final.stripe}, ours ${final.ours}, the invoice ${final.invoiceStatus}, its next payment attempt ${final.nextAttempt === null ? "none (no retry left)" : `still at ${new Date(final.nextAttempt * 1000).toISOString()}`}`);
  const problems = dunningProblems({ upcoming, trialWillEnd, failed, afterFirst, final });
  ok("STRIPE-TEST-CLOCK W13: on the test clock, invoice.upcoming (day 3) and trial_will_end (day 7) reach our webhook, matched to the firm", !problems.some((p) => /upcoming|trial_will_end/.test(p)), problems);
  ok("STRIPE-TEST-CLOCK W13: the failed payment and Smart Retries: attempt 1 at the trial's end, then at least one retry on the same invoice within 2 weeks, each relayed, stored once and matched", !problems.some((p) => /payment_failed|attempt_count|failed payment attempt|invoices|retry more/.test(p)), problems);   // review r2 Nit 3: not the end state's "still scheduled"
  ok("STRIPE-TEST-CLOCK W13: the dunning states: past_due → ours OVERDUE (firm Active) after the first failure; with no retry left, ours as webhook.ts maps Stripe's end state", !problems.some((p) => /after the|still scheduled|end state/.test(p)), problems);
  console.log("HELD  STRIPE-TEST-CLOCK W13: the expiring-card event is not driven (customer.source.expiring is legacy Card/Source only; payment_method.automatically_updated is network-driven); the five customer emails are live-mode only: the LAUNCH check in stripe-setup.ts");
}

try {
  // W2: the copy has the key and the webhook secret. An unsigned body is refused by any adapter, so the proof is a
  // probe event signed with this run's webhook secret: only Stripe's own adapter (key and secret both on the copy) accepts
  // it; the local fake (no key) refuses it as unsigned (400), a key with no secret shuts the door (503). The probe's
  // type touches no table (webhook.ts handles only customer.subscription.*, invoice.*, checkout.session.*).
  const unsigned = await fetch(`${BASE}/api/hooks/stripe`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  const u = await unsigned.json().catch(() => null) as { code?: string } | null;
  ok("R1.91 W2: an unsigned body → 400 SIGNATURE (not 503 BILLING_NOT_SET_UP)", unsigned.status === 400 && u?.code === "SIGNATURE", { status: unsigned.status, code: u?.code });
  const probe = JSON.stringify({ id: `evt_${run.replace(/-/g, "_")}_probe`, object: "event", type: "xr.walk.probe", created: Math.floor(Date.now() / 1000), data: { object: {} } });
  const signed = await fetch(`${BASE}/api/hooks/stripe`, { method: "POST", headers: { "content-type": "application/json", "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload: probe, secret: hookSecret }) }, body: probe });
  const sb = await signed.json().catch(() => null) as { received?: boolean; code?: string } | null;
  ok("R1.91 W2: the copy runs Stripe's own adapter with this run's webhook secret: a probe event signed with it → 200 received (the fake, with no key, refuses it)", signed.status === 200 && sb?.received === true, { status: signed.status, body: sb });

  // W3: the set-up script on the copy's database, twice.
  // Not spawnSync: a signal must reach the clean-up handler while the script runs (a blocked event loop gets SIGKILLed).
  const setUp = () => new Promise<{ status: number | null; stdout: string; stderr: string }>((done) => {
    const c = setupChild = spawn(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "api", "src", "platform", "billing", "stripe-setup.ts")], {
      cwd: STUDIO, stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, DATABASE_URL: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, STRIPE_TEST_SECRET_KEY: key, PLATFORM_ENVIRONMENT: "local" },
    });
    let stdout = "", stderr = "";
    c.stdout.on("data", (d) => { stdout += d; }); c.stderr.on("data", (d) => { stderr += d; });
    const limit = setTimeout(() => c.kill("SIGTERM"), 180_000);
    c.on("close", (status) => { clearTimeout(limit); setupChild = null; done({ status, stdout, stderr }); });
    c.on("error", (e) => { clearTimeout(limit); done({ status: null, stdout, stderr: `${stderr}${e.message}` }); });
  });
  const first = await setUp(), out1 = `${first.stdout}${first.stderr}`;
  console.log(out1.trim().split("\n").map((l) => `  setup | ${l}`).join("\n"));
  ok("R1.91 W3: the set-up script exits 0 on the copy against Stripe test mode", first.status === 0, { exit: first.status, last: out1.trim().split("\n").slice(-2) });
  const rows = sql(`SELECT code, coalesce(monthly_price_cents,0), coalesce(yearly_price_cents,0), lower(currency), coalesce(stripe_monthly_price_id,''), coalesce(stripe_yearly_price_id,'') FROM platform_plan WHERE active ORDER BY code`)
    .split("\n").filter(Boolean).map((l) => { const [code, m, y, cur, pm, py] = l.split("|"); return { code, m: Number(m), y: Number(y), cur, pm, py }; });
  const priced = rows.filter((r) => r.m > 0 || r.y > 0);
  const wrong: string[] = [];
  for (const r of priced) for (const [interval, cents, id] of [["month", r.m, r.pm], ["year", r.y, r.py]] as const) {
    if (!(cents > 0)) { if (id) wrong.push(`${r.code} ${interval}: a price id for an unpriced period`); continue; }
    if (!/^price_/.test(id)) { wrong.push(`${r.code} ${interval}: no price id`); continue; }
    const p = await stripe.prices.retrieve(id);
    if (p.unit_amount !== cents || p.currency !== r.cur || p.recurring?.interval !== interval || p.lookup_key !== lookupKey(r.code, interval) || !p.active) wrong.push(`${r.code} ${interval}: ${id} is ${p.unit_amount} ${p.currency} every ${p.recurring?.interval} (${p.lookup_key})`);
  }
  ok(`R1.91 W3: ${priced.length} active plan(s) with a Sample price have their Stripe prices in platform_plan, each read back from Stripe with the plan table's amount, currency and period`, priced.length > 0 && wrong.length === 0, { plans: priced.map((r) => r.code), wrong });
  const second = await setUp(), out2 = `${second.stdout}${second.stderr}`;
  ok("R1.91 W3: a second run makes nothing (found again by lookup key)", second.status === 0 && /done, 0 price\(s\) made/.test(out2) && !/\(made\)/.test(out2), { exit: second.status, last: out2.trim().split("\n").slice(-2) });

  // W4: a real event through the relay.
  const plan = priced.find((r) => /^price_/.test(r.pm)) ?? priced.find((r) => /^price_/.test(r.py));
  const price = plan ? (/^price_/.test(plan.pm) ? plan.pm : plan.py) : null;
  if (!price) throw new Error("no price written in W3: W4 cannot run");
  const since = Math.floor(Date.now() / 1000) - 5;
  customer = await stripe.customers.create({ name: `Sample firm ${run}`, metadata: { xr_walk: run } });
  relay = new StripeRelay({ stripe, webhookUrl: `${BASE}/api/hooks/stripe`, signingKey: hookSecret, sinceSeconds: since, log: (l) => console.log(`  ${l}`),
    only: (e) => (e.data.object as { customer?: string }).customer === customer!.id, types: ["customer.subscription.created"] });
  sub = await stripe.subscriptions.create({ customer: customer.id, items: [{ price }], trial_period_days: 7, trial_settings: { end_behavior: { missing_payment_method: "cancel" } }, metadata: { xr_walk: run } });
  ok("R1.91 W4: a trialing test subscription is made on a price the set-up wrote (no card, US$0)", sub.status === "trialing", { status: sub.status });
  const got = await relay.waitFor("customer.subscription.created", () => true, 90_000).catch((e: Error) => e);
  const delivered = !(got instanceof Error);
  ok("R1.91 W4: the relay delivers Stripe's customer.subscription.created to the copy, which accepts it (2xx)", delivered && got.status >= 200 && got.status < 300, delivered ? got : { error: got.message, failures: relay.failures.slice(-3) });
  if (delivered) {
    const id = got.id.replace(/[^A-Za-z0-9_]/g, "");
    let receipt = "";
    for (let i = 0; i < 40; i++) { receipt = sql(`SELECT count(*) || '|' || coalesce(max(outcome),'') || '|' || (count(handled_at) > 0)::int FROM webhook_receipt WHERE service = 'stripe' AND event_id = '${id}'`); if (receipt.endsWith("|1")) break; await wait(500); }
    const [n, outcome, handled] = receipt.split("|");
    ok("R1.91 W4: the copy stored the event once by Stripe's id and handled it (no firm matched: the customer is no firm's yet)", n === "1" && handled === "1" && outcome === "customer.subscription.created: no firm matched", { n, outcome, handled });

    // W5: the same event again, then a wrong signature.
    const ev = await stripe.events.retrieve(got.id), payload = JSON.stringify(ev);
    const again = await fetch(`${BASE}/api/hooks/stripe`, { method: "POST", headers: { "content-type": "application/json", "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload, secret: hookSecret }) }, body: payload });
    const a = await again.json().catch(() => null) as { duplicate?: boolean } | null;
    const count = sql(`SELECT count(*) FROM webhook_receipt WHERE service = 'stripe' AND event_id = '${id}'`);
    ok("R1.91 W5: the same event again → 200, duplicate, still stored once", again.status === 200 && a?.duplicate === true && count === "1", { status: again.status, body: a, count });
    const forged = await fetch(`${BASE}/api/hooks/stripe`, { method: "POST", headers: { "content-type": "application/json", "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload, secret: `whsec_${"0".repeat(48)}` }) }, body: payload });
    ok("R1.91 W5: the event signed with another secret → 400", forged.status === 400, { status: forged.status });
  }

  tcPrice = rows.find((r) => /^price_/.test(r.pm))?.pm;   // W13 runs after W12 (the finally below), on W3's monthly price

  // W6: a firm of our own, signed up by the public door (R1.90 walks its screens), so the sign-up makes its Stripe
  // customer (metadata firm_id) on the copy's real adapter; then its trialing subscription through the API.
  const { email, firmKey, F, firmId } = await signUpFirm(run, "W6–W11");
  for (let i = 0; i < 40 && !firmCustomer; i++) { firmCustomer = one(`select coalesce(stripe_customer_id, '') from platform_subscription where firm_id = ${F}`) || null; if (!firmCustomer) await wait(500); }
  const fc = firmCustomer ? await stripe.customers.retrieve(firmCustomer) : null;
  ok("R1.91 W6: the sign-up made the firm's Stripe test customer (metadata firm_id) and stored it on the firm's subscription, not linked yet",
    !!fc && !fc.deleted && fc.metadata?.firm_id === firmId && one(`select coalesce(stripe_subscription_id, '') from platform_subscription where firm_id = ${F}`) === "", { customer: !!fc, firmIdMatches: !!fc && !fc.deleted && fc.metadata?.firm_id === firmId });
  const team = rows.find((r) => r.code === "team" && /^price_/.test(r.pm));
  if (!firmCustomer || !team) throw new Error(`W6 cannot go on: ${firmCustomer ? "no monthly team price from W3" : "no customer from the sign-up"}`);
  firmRelay = new StripeRelay({ stripe, webhookUrl: `${BASE}/api/hooks/stripe`, signingKey: hookSecret, sinceSeconds: Math.floor(Date.now() / 1000) - 5, log: (l) => console.log(`  ${l}`),
    only: (e) => (e.data.object as { customer?: string }).customer === firmCustomer, types: ["customer.subscription.created", "customer.subscription.updated"] });
  firmSub = await stripe.subscriptions.create({ customer: firmCustomer, items: [{ price: team.pm }], trial_period_days: 14, trial_settings: { end_behavior: { missing_payment_method: "cancel" } }, metadata: { firm_id: firmId, xr_walk: run } });
  const created = await firmRelay.waitFor("customer.subscription.created", () => true, 90_000).catch((e: Error) => e);
  let link = "";
  for (let i = 0; i < 40; i++) { link = one(`select coalesce(stripe_subscription_id, '') || '|' || status from platform_subscription where firm_id = ${F} and status <> 'ENDED'`); if (link.startsWith(firmSub.id)) break; await wait(500); }
  ok("R1.91 W6: the relay delivers the firm's customer.subscription.created and the copy links it to the firm (stripe_subscription_id set, status TRIAL; trialing, no card, US$0)",
    !(created instanceof Error) && firmSub.status === "trialing" && link === `${firmSub.id}|TRIAL`, { delivered: !(created instanceof Error), stripe: firmSub.status, ours: link.replace(/^sub_\w+/, "sub_…") });

  // W7: the Owner changes the plan by screens at 1440 px.
  const target = priced.find((r) => r.code !== "team" && /^price_/.test(r.pm) && /^price_/.test(r.py));
  if (!target) throw new Error("W7 needs a second plan with both prices from W3");
  browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED, slowMo: process.env.HEADED ? 150 : 0 }));
  const ctx = await ctxOf(browser);
  const p = await ctx.newPage(); const errors: string[] = [], away: string[] = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("framenavigated", (fr) => { if (fr === p.mainFrame()) { const h = new URL(fr.url()).hostname; if (h && h !== "localhost" && h !== "127.0.0.1") away.push(h); } });
  await p.goto(`${BASE}/account`);
  await p.getByLabel("Firm key").fill(firmKey); await p.getByLabel("Work email").fill(email); await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.locator("[data-account], [data-terms-page]").first().waitFor({ timeout: 20_000 });
  const tok = await p.evaluate(() => JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}").token as string);
  const change = async (plan: string, period: "month" | "year", label: string) => {
    await p.goto(`${BASE}/settings/billing`); await p.locator("[data-billing-summary]").waitFor({ timeout: 30_000 });
    await p.locator("[data-change-plan]").click();
    const dlg = p.getByRole("dialog");
    await dlg.locator(`[data-period='${period}']`).click();
    await dlg.locator(`[data-plan='${plan}']`).click();
    await dlg.locator("[data-due-now]").waitFor({ timeout: 30_000 });
    const what = (await dlg.locator("[data-what-happens]").innerText()).replace(/\s+/g, " "), due = (await dlg.locator("[data-due-now]").innerText()).trim();
    await shot(p, `${label}-preview-1440`);
    await dlg.locator("[data-change-confirm]").click();
    await p.locator("[data-change-note], [data-change-error]").first().waitFor({ timeout: 45_000 });
    const note = (await p.locator("[data-change-note]").count()) ? (await p.locator("[data-change-note]").innerText()).trim() : `(no note) ${(await p.locator("[data-change-error]").count()) ? await p.locator("[data-change-error]").innerText() : ""}`;
    await shot(p, `${label}-done-1440`);
    const s = await stripe.subscriptions.retrieve(firmSub!.id);
    return { what, due, note, price: s.items.data[0]?.price.id, status: s.status, trialEnd: s.trial_end };
  };
  const trialEnd = firmSub.trial_end;
  const w7 = await change(target.code, "month", "w7-change-plan");
  ok(`R1.91 W7: Change plan (team → ${target.code}, monthly): What happens shows US$0 due now before Confirm; the trial switch applies at once`, /^\$?0[.,]00\b|\$0\.00/.test(w7.due) && /You're on/.test(w7.note), { due: w7.due, note: w7.note, what: w7.what.slice(0, 200) });
  ok("R1.91 W7: Stripe's subscription read back on the new plan's monthly price, still trialing, the trial end unchanged", w7.price === target.pm && w7.status === "trialing" && w7.trialEnd === trialEnd, { price: w7.price === target.pm, status: w7.status, trialEndSame: w7.trialEnd === trialEnd });
  ok("R1.91 W7: our side follows: the firm's subscription is on the new plan", one(`select p.code from platform_subscription s join platform_plan p on p.id = s.plan_id where s.firm_id = ${F} and s.status <> 'ENDED'`) === target.code);

  // W8: monthly → yearly on the same plan.
  const w8 = await change(target.code, "year", "w8-yearly");
  ok(`R1.91 W8: Monthly → Yearly on ${target.code}: US$0 due now in the trial; Stripe read back on the yearly price, still trialing`, /\$0\.00|^0[.,]00/.test(w8.due) && /yearly/.test(w8.note) && w8.price === target.py && w8.status === "trialing", { due: w8.due, note: w8.note, price: w8.price === target.py, status: w8.status });

  // W9: one email_sent line per change line, none twice (W8's change ran the send again over W7's line).
  const SOURCES = "'platform.plan.changed', 'plan.change.applied', 'plan.change.booked', 'platform.plan.period_booked'";
  let sends = "";
  for (let i = 0; i < 30; i++) {
    sends = one(`select coalesce(string_agg((select count(*) from audit_event m where m.firm_id = a.firm_id and m.action = 'platform.billing.email_sent' and m.entity_key = 'billing-email:' || a.id::text)::text, ',' order by a.at), '') from audit_event a where a.firm_id = ${F} and a.action in (${SOURCES}) and (a.action <> 'plan.change.applied' or a.actor like 'staff:%')`);
    if (sends === "1,1") break; await wait(500);
  }
  ok("R1.91 W9: each of the two changes has exactly one platform.billing.email_sent line (W7's still one after W8's send ran again)", sends === "1,1", { perChangeLine: sends });

  // W10: the portal, Owner only, with the business address saved (the page asks for it first otherwise).
  const addr = await j("PUT", "/api/platform/billing/address", { street_number: "100", street_name: "Sample Street", city: "Toronto", province_state: "ON", postal_code: "M5V 2T6" }, tok);
  await p.goto(`${BASE}/settings/billing`); await p.locator("[data-billing-summary]").waitFor({ timeout: 30_000 });
  const ownerButtons = await p.locator("[data-stripe='portal']").count();
  await shot(p, "w10-billing-owner-1440");
  await Promise.all([p.waitForURL(/^https:\/\/billing\.stripe\.com\//, { timeout: 45_000 }), p.locator("[data-stripe='portal']").click()]);
  const landed = new URL(p.url());
  await p.waitForLoadState("domcontentloaded");
  await shot(p, "w10-stripe-portal-1440");
  ok("R1.91 W10: Manage plan and billing → a Stripe customer portal session on billing.stripe.com (test mode); no other outside host on the way; nothing clicked inside",
    portalLanding({ address: addr.status, ownerButtons, host: landed.hostname, path: landed.pathname, away }), { address: addr.status, ownerButtons, host: landed.hostname, path: landed.pathname.slice(0, 12), away: [...new Set(away)] });

  // W12 (R1.91-4, P-916: cancel through Stripe's hosted portal, SA-4-31): in the portal session W10 opened, the Owner
  // cancels (PORTAL_FEATURES: at the period's end, no reason survey); Stripe's customer.subscription.updated comes back by
  // the relay; Stripe reads back cancel_at_period_end, still trialing; our side writes one cancel line and one billing
  // email for it; Plan and billing says "Cancels on <the trial's end>". The portal's own controls are found by their
  // words (Stripe's page, not ours): "Cancel plan", "Cancel subscription" or "Cancel trial", then the same to confirm.
  // QA-1066 (red on main from 8 Dec, run 48663295832): Stripe's redesigned customer portal puts a subscription's cancel
  // on the subscription's details page (docs.stripe.com/customer-management, read 12 Dec: "customers can't cancel, update,
  // or reactivate ... from its details page"), not on the portal's first page, where the walk waited 45 s for it. So the
  // walk takes the portal's first page as Stripe shows it: the cancel control there (the earlier layout), or else the
  // subscription's entry, named by its Stripe product, opened first. A wait that times out names the page's controls.
  const CANCEL = /^\s*Cancel (plan|subscription|trial)\s*$/i;
  const cancelControl = () => p.getByRole("link", { name: CANCEL }).or(p.getByRole("button", { name: CANCEL })).first();
  const product = (await stripe.subscriptions.retrieve(firmSub.id, { expand: ["items.data.price.product"] })).items.data[0]?.price.product as Stripe.Product | undefined;
  const entry = portalEntry(p, product?.name ?? "");
  await waitNamed(p, cancelControl().or(entry).first(), "the portal's first page: a Cancel control or the subscription's entry");
  if (!(await cancelControl().isVisible())) {
    await entry.click();
    await waitNamed(p, cancelControl(), `the subscription's details page (opened from "${product?.name}"): a Cancel control`);
  }
  await firmRelay.poll().catch(() => 0);   // review I2: every update before the cancel (W7's, W8's) is delivered and known first
  const before = new Set(firmRelay.delivered.keys()), portalAt = p.url();
  await cancelControl().click();
  // review Nit 3: the confirm step is its own page in the portal; wait for it, so .last() is never the first control again
  await p.waitForURL((u) => u.toString() !== portalAt, { timeout: 45_000 }).catch(() => undefined);
  const confirm = p.getByRole("button", { name: CANCEL }).last();
  await waitNamed(p, confirm, "the portal's confirm step: a Cancel button");
  await shot(p, "w12-portal-confirm-1440");
  await confirm.click();
  let cancelled = false;
  for (let i = 0; i < 60 && !cancelled; i++) { const s = await stripe.subscriptions.retrieve(firmSub.id); cancelled = s.cancel_at_period_end || !!s.cancel_at; if (!cancelled) await wait(1_000); }
  await shot(p, "w12-portal-cancelled-1440");
  const back = await stripe.subscriptions.retrieve(firmSub.id);
  ok("R1.91 W12: Cancel in Stripe's hosted portal sets the subscription to cancel at the period's end, still trialing (Stripe read back; no refund, nothing charged)",
    cancelled && back.status === "trialing" && back.trial_end === trialEnd, { cancelled, status: back.status, trialEndSame: back.trial_end === trialEnd });
  // review I2: a new update event (not W7's or W8's), delivered after the click and answered 200
  const updated = await firmRelay.waitFor("customer.subscription.updated", (e) => !before.has(e.id) && e.status === 200, 90_000).catch((e: Error) => e);
  const LINES = `select a.id::text from audit_event a where a.firm_id = ${F} and a.action = 'platform.subscription.cancel_set'`;
  let cancelLines: string[] = [], emails = "";
  // review I1: a cancel made in the portal is emailed by the billing-email sweep (PF-14's runner, every 5 minutes;
  // billing-emails.ts), not at once as a plan change is: wait up to 7 minutes (walks-stripe allows 60).
  for (let i = 0; i < 210; i++) {
    cancelLines = sql(LINES).split("\n").map((x) => x.trim()).filter(Boolean);
    emails = cancelLines.map((id) => one(`select count(*) from audit_event where firm_id = ${F} and action = 'platform.billing.email_sent' and entity_key = 'billing-email:' || '${id}'`)).join(",");
    if (cancelLines.length === 1 && emails === "1") break; await wait(2_000);
  }
  ok("R1.91 W12: the relay delivers Stripe's customer.subscription.updated and our side writes one cancel line (platform.subscription.cancel_set)", !(updated instanceof Error) && cancelLines.length === 1, { delivered: !(updated instanceof Error), lines: cancelLines.length });
  // any later delivery of the same change (Stripe may send more than one update) must add nothing: the relay keeps
  // fetching and delivering for 10 s (review I2: it is never started, so it delivers only when polled)
  for (let i = 0; i < 5; i++) { await firmRelay.poll().catch(() => 0); await wait(2_000); }
  const again = sql(LINES).split("\n").map((x) => x.trim()).filter(Boolean);
  const emailsAgain = again.map((id) => one(`select count(*) from audit_event where firm_id = ${F} and action = 'platform.billing.email_sent' and entity_key = 'billing-email:' || '${id}'`)).join(",");
  ok("R1.91 W12: the cancel's billing email is sent once (one platform.billing.email_sent line for the one cancel line, by the sweep; still one after 10 s more of relayed updates)", emails === "1" && again.length === 1 && emailsAgain === "1", { emails, later: { lines: again.length, emails: emailsAgain } });
  await p.goto(`${BASE}/settings/billing`); await p.locator("[data-billing-summary]").waitFor({ timeout: 30_000 });
  const expected = `Cancels on ${await p.evaluate((t) => new Date(t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }), trialEnd ?? 0)}`;
  const dates = (await p.locator("[data-billing-dates]").count()) ? (await p.locator("[data-billing-dates]").innerText()).trim() : "(no dates line)";
  await shot(p, "w12-billing-cancels-on-1440");
  ok("R1.91 W12: Plan and billing says \"Cancels on <the trial's end>\" (by screens, 1440 px)", dates === expected, { dates, expected });

  await roleLine(browser, shot);
  ok("R1.91 W7–W12: no page error in the walk", errors.length === 0, errors.slice(0, 3));
} catch (e) {
  ok("R1.91: the walk ran to its end", false, { error: (e as Error).message });
} finally {
  // W13 (STRIPE-TEST-CLOCK), review r1 I3: after W6–W12 (whatever their verdict), so it never delays R1.91's own steps; one
  // 15-minute limit (walk.mjs stops the walk at 40), then the clean-up deletes the clock whatever W13 was doing.
  if (tcPrice) {
    let limit: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, no) => { limit = setTimeout(() => { tcStop = true; no(new Error("not finished within 15 minutes")); }, 15 * 60_000); });
    try { await Promise.race([testClockDrive(tcPrice), late]); } catch (e) { ok("STRIPE-TEST-CLOCK W13: the test-clock drive ran to its end", false, { error: (e as Error).message }); } finally { clearTimeout(limit); }
  } else ok("STRIPE-TEST-CLOCK W13: the test-clock drive ran (W3 gave no monthly price)", false);
  await cleanUp();
}
process.exit(summary() ? 1 : 0);
