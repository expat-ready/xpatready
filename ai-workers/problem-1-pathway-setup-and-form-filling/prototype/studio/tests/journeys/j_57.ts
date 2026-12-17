// J-57 (map row 57, R1.57: card payment of invoiced fees into the firm's operating account): the join-and-walk for the
// capability, shaped in product/screens/FO-7c/shape-r1.57.md (Lead 4 approved it on #3633): over FO-7c part 1 (#2938, the
// payment account), part 2a (the pay link and the client's pay door), part 2b (paid by Stripe's event, a declined card
// with its reason, the poll), FO-7s2 parts 1-2 (the Card payments settings, the client's pay page, Copy pay link) and part
// 5 (this walk on Stripe's test mode). Written first, before those parts merge (P-606): each step whose part is missing
// fails, and its label names the part.
// Done when (CAPABILITIES R1.57): "A client pays by card through the firm's own account in test mode; the money is booked
// to operating, never trust (P-567); a failed card leaves the invoice unpaid with the reason".
//   W1 (the payment account): the account's status is read from Stripe by the Owner's check on return from onboarding
//       (FO-7c part 5; seeded PENDING, never Active) and the Owner's Getting paid › Card payments says clients can pay by
//       card; the same state again changes nothing; a non-Owner is refused (403); another firm's Owner reaches only their own.
//   W2 (the pay link): an issued invoice gives a no-login link for its full amount due; a trust request gives none.
//   W3 (the client opens it): no sign-in; the firm, the invoice number, the amount due and one "Pay … by card" button.
//   W4 (the card pays): Stripe's hosted page, in test mode, on the firm's own account; test card 4242 4242 4242 4242.
//   W5 (booked to operating): once Stripe's event (or the poll) lands, the invoice is Paid; one payment, method CARD,
//       received into OPERATING; no trust entry; one receipt.
//   W6 (a failed card): test card 4000 0000 0000 0002 is declined; the invoice stays unpaid and shows the reason: the
//       door's `declined`, one `payment.card_failed` on the invoice, and the pay page's [data-pay-declined] (FO-7s2 part 2).
//   W7 (account down): a firm with no connected account shows its offline details or contact line, no card button.
//   W8 (walls): another firm's staff get 404 on the pay link; an unknown or settled link is the one not-found.
//   W9 (by screens, to R1.58's first step): Money › Payments (FO-7s3a part 1) lists the card payment; its "Received
//       into" column shows only when the trust answer is Yes (concept-payments.md), so operating is proven in W5's data.
// Stripe test mode only (a live key is refused outside production, settings.ts). Without a test key and the firm's test
// connected account (J57_STRIPE_ACCOUNT, onboarded once in the sandbox by the Lead, P-824), the copy runs on the fake
// rail: W1, W3's card, W4-W6 then fail, labelled "part missing: test-mode proof (part 5)". Sample data only, US$0, no
// model call, no live mail. Card-into-operating reading: Unconfirmed: no counsel. Run from prototype/ (HEADED=1 shows it):
//   zsh studio/tools/isolated.sh j57 4457 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j57 4457 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_57.ts j57 4457
// R1.57-j57b, the optional fake-rail mode (J57_RAIL=fake, ignored when J57_STRIPE_ACCOUNT is set): on a local copy with no
// Stripe key, the server binds FO-7c2b part 2's fake rail and its own stand-in hosted page ("Pay (test card)", "Decline
// (test card)"). The walk seeds firm A's account PENDING, and the Owner's check (FO-7c part 5) reads it ACTIVE from the fake
// rail (it reads any account as charges enabled), then walks W3-W6 and W9 on that page; only what proves Stripe itself
// stays failing on part 5: W1's account read from Stripe, and W4's test mode.
//   ... && J57_RAIL=fake tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_57.ts j57 4457
import "reflect-metadata";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import Stripe from "stripe";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { moneyVisible } from "../lib/money-visible.ts";
import { client, recorder } from "../runtime/api.ts";
import { PAYMENT_EVENT_TYPES } from "../../api/src/client-money/card/rail.ts";
import { CONFIRMED_WORDS, returnPageWords } from "./pay-return.ts";
import { StripeRelay } from "./stripe-relay.ts";

const [NAME, PORT] = [process.argv[2] ?? "j57", Number(process.argv[3] ?? 4457)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
const SHOTS = join(import.meta.dirname, "..", "..", "..", "..", "product", "screens", "J-57", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const ACCOUNT = process.env.J57_STRIPE_ACCOUNT ?? "";   // the firm's test connected account (acct_…), when the walk runs on Stripe's test mode
const LIVE = /^acct_[A-Za-z0-9]{1,64}$/.test(ACCOUNT);
const FAKE = !LIVE && process.env.J57_RAIL === "fake";   // R1.57-j57b: the copy's own fake rail (FO-7c2b part 2), local only
/** Only Stripe can prove these (its account read, its hosted page in test mode): failing on any other rail. */
const T5 = LIVE ? "" : ` (part missing: test-mode proof, part 5: no test connected account on this copy${FAKE ? "; the fake rail stands in for the rest" : ""})`;
/** A step any card rail can prove: Stripe's test mode, or the fake rail when asked for (J57_RAIL=fake). */
const TRAIL = LIVE || FAKE ? "" : T5;
/** Review I1 (j57b): main's words, written here because this branch's base predates them (merge main only on conflict,
 *  P-270): card/failures.ts DECLINED (the app's fallback when the processor gives none) and card/rail.ts FAKE_DECLINE. */
const DECLINED = "The card was declined.", FAKE_DECLINE = { message: "Your card was declined." } as const;
/** Review N2 (j57b): a step that passes on the fake rail's account says so in fake mode (ACTIVE by its read since FO-7c part 5). */
const STAND = FAKE ? " (account ACTIVE by the fake rail's read, FO-7c part 5)" : "";
const RAIL = FAKE ? "the copy's fake hosted page (FO-7c2b part 2, fake rail)" : "Stripe's hosted page (test mode, the firm's own account)";
/** Review M4 (#3692): each step names the parts it needs, whatever the copy (P-606). */
const PART = { p2a: "FO-7c part 2a (#3633)", p2b: "FO-7c part 2b", s1: "FO-7s2 part 1", s2: "FO-7s2 part 2", p5: "part 5 (test-mode proof)", s3a: "FO-7s3a part 1 (Money › Payments)" };
const needsAll = (...k: (keyof typeof PART)[]) => ` (needs ${k.map((x) => PART[x]).join(", ")})`;
const needs = (...k: (keyof typeof PART)[]) => needsAll(...k.filter((x) => !(FAKE && x === "p5")));   // a step any rail proves: the fake rail needs no part 5
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other journeys
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body: b };
};
const cad = (m: number) => `${Math.trunc(m / 100).toLocaleString("en-CA")}.${String(m % 100).padStart(2, "0")}`;
/** QA-885 (Lead 42's trace reading on #5483, Lead 43's ruling): Checkout renders Email and the card fields inside
 *  iframe[name^="__privateStripeFrame"] frames, not the top-level DOM. One field = the top level first, then each Stripe
 *  frame in turn (frameLocator), matched by Stripe's autocomplete hint, its label or its placeholder; polled until
 *  visible. Returns null on time-out so the caller decides whether the field was required. */
const STRIPE_FRAME = 'iframe[name^="__privateStripeFrame"]';
type StripeField = { css: string; label?: RegExp; placeholder?: RegExp; role?: Parameters<Page["getByRole"]>[0] };
type Root = Page | ReturnType<Page["frameLocator"]>;
/** The first VISIBLE match of make(root), on the page or in any Stripe frame (review I1: a hidden copy never hides the
 *  visible one), polled until timeout; null when none. */
async function inStripe(p: Page, make: (r: Root) => ReturnType<Page["locator"]>, timeout: number, visibleOnly = true) {
  for (const until = Date.now() + timeout; ;) {
    const roots: Root[] = [p];
    const frames = await p.locator(STRIPE_FRAME).count();
    for (let i = 0; i < frames; i++) roots.push(p.frameLocator(STRIPE_FRAME).nth(i));
    for (const r of roots) { const l = (visibleOnly ? make(r).filter({ visible: true }) : make(r)).first(); if (await l.count().catch(() => 0)) return l; }
    if (Date.now() > until) return null;
    await p.waitForTimeout(500);
  }
}
const stripeField = (p: Page, f: StripeField, timeout: number, visibleOnly = true) => inStripe(p, (r) => {
  let l = r.locator(f.css);
  if (f.label) l = l.or(r.getByLabel(f.label));
  if (f.placeholder) l = l.or(r.getByPlaceholder(f.placeholder));
  if (f.role) l = l.or(r.getByRole(f.role, { name: f.label }));
  return l;
}, timeout, visibleOnly);
const need = async (p: Page, what: string, f: StripeField, timeout = 30_000) => {
  const l = await stripeField(p, f, timeout);
  if (!l) throw new Error(`QA-885: Stripe Checkout's ${what} field was not found on the page or in any ${STRIPE_FRAME} within ${timeout / 1000} s`);
  return l;
};
const STRIPE = {
  email: { css: 'input[autocomplete="email"], input[type="email"], #email', label: /^email$/i, placeholder: /you@example\.com|email/i },
  number: { css: 'input[autocomplete="cc-number"], input[name="number"], input[name="cardnumber"], #cardNumber', label: /^card number$/i, placeholder: /1234 1234|card number/i },
  expiry: { css: 'input[autocomplete="cc-exp"], input[name="expiry"], input[name="exp-date"], #cardExpiry', label: /expir/i, placeholder: /MM \/ YY/i },
  cvc: { css: 'input[autocomplete="cc-csc"], input[name="cvc"], #cardCvc', label: /security code|cvc/i, placeholder: /^cvc$|security code/i },
  name: { css: 'input[autocomplete="cc-name"], #billingName', label: /name on card|cardholder name/i },
  country: { css: 'select[autocomplete="country"], select[name="country"], #billingCountry', label: /^country/i },
  postal: { css: 'input[autocomplete="postal-code"], input[name="postalCode"], #billingPostalCode', label: /zip|postal/i, placeholder: /zip|postal/i },
  link: { css: '#payment-linkOptInInput, [id$="linkOptInInput"], [data-testid="payment-linkOptInInput"]', label: /save my information/i, role: "checkbox" },
} satisfies Record<string, StripeField>;
/** Stripe's hosted page (test mode): CAD, the email, the card, expiry, CVC, name and address; Link's save unticked; then Pay. */
async function payOnStripe(p: Page, card: string) {
  await p.waitForURL(/checkout\.stripe\.com/, { timeout: 30_000 });
  // The card fields are the wait the walk relies on (they fail loudly, naming the field); the rest are probes.
  await need(p, "card number", STRIPE.number, 45_000);
  // Always pay in CAD (Lead 43's trace reading of run 47694796606 on #5483): adaptive pricing preselects USD and shows
  // "$913.12" (no "US$"), and the app books the PaymentIntent's own amount and currency (card/stripe-rail.ts intentOf), so
  // a USD card is neither booked (W5) nor written as card_failed (W6, card/payments.ts declined()). CAD is #currency-cad,
  // a visually hidden radio (name=currency value=cad) in the elements-inner-currency-selector frame: looked for without
  // the visible-only filter, checked with force (or by its label), and proven checked; else W4 stops naming the cause.
  // With no currency choice on the page at all, Checkout charges the session's own currency (CAD): said in the log.
  const cad = await inStripe(p, (r) => r.locator('#currency-cad, input[name="currency"][value="cad" i]'), 5_000, false);
  if (!cad) console.log("NOTE  QA-885: no currency choice on Checkout (no #currency-cad); the session's own currency, CAD, applies");
  else {
    if (!(await cad.isChecked().catch(() => false))) {
      await cad.setChecked(true, { force: true }).catch(() => undefined);
      if (!(await cad.isChecked().catch(() => false))) await (await inStripe(p, (r) => r.locator('label[for="currency-cad"]'), 1_000, false))?.click({ force: true }).catch(() => undefined);
    }
    let selected = await cad.isChecked().catch(() => false);
    for (let i = 0; !selected && i < 10; i++) { await p.waitForTimeout(300); selected = await cad.isChecked().catch(() => false); }
    if (!selected) throw new Error("QA-885: Checkout offers a currency choice and #currency-cad could not be checked; a USD payment would not be booked on the CAD invoice");
    console.log("NOTE  QA-885: the walk chose CAD (#currency-cad checked)");
  }
  const email = await stripeField(p, STRIPE.email, 3_000);   // shown only when Checkout asks for it
  if (email && (await email.isEditable().catch(() => false))) await email.fill(`j57.${run}@example.org`);
  // The card number again, after the currency choice (the card frame may re-render when the amount changes).
  await (await need(p, "card number", STRIPE.number)).fill(card);
  await (await need(p, "expiry (MM / YY)", STRIPE.expiry)).fill("12 / 34");
  await (await need(p, "security code", STRIPE.cvc)).fill("123");
  const name = await stripeField(p, STRIPE.name, 3_000); if (name) await name.fill("Client Sample");
  // Country then ZIP/postal: Canada with a Canadian postal code; if the country cannot be set, a code its field takes.
  const country = await stripeField(p, STRIPE.country, 2_000);
  const inCanada = country ? await country.selectOption("CA").then(() => true, () => false) : false;
  const postal = await stripeField(p, STRIPE.postal, 3_000);
  if (postal) {   // review N2: with the country unknown, the code the field's own words ask for (Postal code or ZIP)
    const words = inCanada ? "" : `${await postal.getAttribute("placeholder").catch(() => "")} ${await postal.getAttribute("aria-label").catch(() => "")} ${await postal.evaluate((e) => (e as HTMLInputElement).labels?.[0]?.textContent ?? "").catch(() => "")}`;
    await postal.fill(inCanada || /postal/i.test(words) ? "M5X 1A9" : "10001");
  }
  // Link's "Save my information for faster checkout" comes ticked and then asks for a mobile number: untick it (review I3:
  // found on the page or in any frame, by its id, label or role; said in the log when missing or still ticked).
  // Review round 2 N1: a styled checkbox draws over a native input Playwright counts as hidden; so this one is not filtered
  // to visible (the force click and the label click below are for exactly that input).
  const link = await stripeField(p, STRIPE.link, 3_000, false);
  if (!link) console.log("NOTE  QA-885: Link opt-in not found (nothing to untick)");
  else if (await link.isChecked().catch(() => false)) {
    await link.setChecked(false, { force: true }).catch(() => undefined);
    if (await link.isChecked().catch(() => false)) await (await inStripe(p, (r) => r.getByText(/save my information/i), 1_000))?.click().catch(() => undefined);
    const still = await link.isChecked().catch(() => false);
    console.log(`NOTE  QA-885: Link's save-my-information was ticked; now ${still ? "STILL TICKED: Pay may ask for a mobile number" : "unticked"}`);
  }
  // Pay sits inside the card-fields frame now (Lead 43's trace: elements-inner-habanero, BUTTON type=submit
  // data-testid="payment-form-submit-button"; the top page counts 0): found like the fields, on the page or in a frame.
  const pay = await inStripe(p, (r) => r.locator('[data-testid="payment-form-submit-button"], [data-testid="hosted-payment-submit-button"]'), 10_000);
  if (!pay) throw new Error(`QA-885: Stripe Checkout's Pay button was not found on the page or in any ${STRIPE_FRAME} within 10 s`);
  await pay.click();
}
/** FO-7c2b part 2's stand-in for the processor's page (fake rail, local only): same origin, then one of its two buttons. */
async function payOnFake(p: Page, button: "Pay (test card)" | "Decline (test card)") {
  await p.waitForURL((u) => u.origin === BASE && u.pathname.startsWith("/api/public/fake-rail/pay/"), { timeout: 30_000 });
  await p.getByRole("button", { name: button }).click();
}

/** Lead 33 (6 Dec): which sandbox the key belongs to: Stripe's own account for the key (GET /v1/account; its id, acct_…,
 *  is not a secret), printed beside the connected account so a "cannot be read" says at once whether they differ. The key
 *  itself is never printed. Keyed runs only (walks-stripe.yml's j_57 job). */
async function keyAccount(): Promise<string> {
  const key = process.env.PLATFORM_STRIPE_SECRET_KEY ?? "";
  if (!/^sk_test_[A-Za-z0-9]{8,255}$/.test(key)) return "no test key in this process";
  try {
    const r = await fetch("https://api.stripe.com/v1/account", { headers: { authorization: `Bearer ${key}` } });
    const id = ((await r.json().catch(() => null)) as { id?: unknown } | null)?.id;
    return typeof id === "string" && /^acct_[A-Za-z0-9]{1,64}$/.test(id) ? id : `not read (HTTP ${r.status})`;
  } catch (e) { return `not read (${(e as Error).name})`; }
}
if (LIVE) console.log(`  the key's own Stripe account (GET /v1/account): ${await keyAccount()}; the firm's connected account (J57_STRIPE_ACCOUNT): ${ACCOUNT}`);

/** QA-885b (Lead 43 on #5483): no endpoint is registered in the test account and the card poll runs hourly, so in keyed
 *  mode Stripe's payment events reach the runner's copy only through the relay, as j_91's do: it lists the connected
 *  account's events (Stripe-Account: J57_STRIPE_ACCOUNT) of the three payment types since W4 and POSTs each, signed with
 *  the run's own Connect webhook secret (PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET, the copy's too), to
 *  /api/hooks/stripe-connect. Only this run's two invoices' events (metadata.invoice_id; the account is shared). Stopped
 *  in the finally at the end. */
let relay: StripeRelay | null = null;
function startRelay(invoiceIds: string[]): StripeRelay | null {
  const key = process.env.PLATFORM_STRIPE_SECRET_KEY ?? "", secret = process.env.PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET ?? "";
  if (!/^sk_test_[A-Za-z0-9]{8,255}$/.test(key)) { console.log("NOTE  QA-885b: relay not started: no Stripe test key in this process"); return null; }
  try {
    const mine = new Set(invoiceIds);
    const r = new StripeRelay({
      stripe: new Stripe(key, { maxNetworkRetries: 2, timeout: 20_000 }), webhookUrl: `${BASE}/api/hooks/stripe-connect`, signingKey: secret,
      sinceSeconds: Math.floor(Date.now() / 1000) - 60, types: [...PAYMENT_EVENT_TYPES], account: ACCOUNT, log: (l) => console.log(`  ${l}`),
      only: (e) => {
        if (!mine.has(String((e.data.object as { metadata?: { invoice_id?: unknown } }).metadata?.invoice_id ?? ""))) return false;
        // Stripe's Connect webhooks carry the connected account in `account` (the copy's route reads it); an event listed
        // with the Stripe-Account header is the same event, so it is set here only if Stripe left it out, and said so.
        if (!e.account) { (e as { account?: string }).account = ACCOUNT; console.log(`NOTE  QA-885b: ${e.type} ${e.id} came without account; the relay sets J57_STRIPE_ACCOUNT, as a Connect delivery would`); }
        return true;
      },
    });
    console.log("  relay: started for the connected account's payment events (checkout.session.completed, payment_intent.succeeded, payment_intent.payment_failed)");
    return r.start();
  } catch (e) { console.log(`NOTE  QA-885b: relay not started: ${(e as Error).message} (PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET)`); return null; }
}

try {
  // ------------------------------------------------------------------------------------------------ setup (Sample)
  await seedSampleFirms(db);
  const fo = await seedSampleFirmsFrontOffice(db);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
  for (const f of [A, B]) sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${f}', 'seed:J-57', now()) on conflict (firm_id) do nothing`);
  sql(`update money_payment_settings set operating_details = 'Interac e-Transfer to billing@sample-firm.example, message: your invoice number (Sample)' where firm_id = '${A}'`);
  // a client the staff can see (C5: a won prospect with the client as subject, the firm's "everyone sees all"), as FO-7b's checks seed it
  const person = (f: string) => moneyVisible(rawSql, f, "person", sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${f}', 'Amara${run}', 'Sample', 'j57.${run}.${f.slice(0, 4)}@example.org', 'seed:J-57', now()) returning id`));
  const PA = person(A), PB = person(B);
  ok("J-57 setup: both Sample firms, firm A's operating details saved, one client in each firm", !!A && !!B && !!PA && !!PB && fo.failed.length === 0, fo.failed);
  const staff = (actor: string, f = A) => sql(`select email from platform_staff where actor_id = '${actor}' and firm_id = '${f}'`);
  const signIn = async (firmKey: string, email: string): Promise<string> => {
    const r = await api(null, "POST", "/platform/session/local", { firmKey, email, secondStep: true });
    if (r.body?.token) return r.body.token as string;
    console.error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${r.body?.detail}`); process.exit(2);
  };
  const emailA = staff("user-R"), TA = await signIn("sample-firm", emailA), TO = await signIn("sample-firm", staff("user-O")), TB = await signIn("sample-solo", staff("user-S", B));
  /** An issued invoice of one fee line (Sample), through FO-7b's routes (R1.56 walks the drafting). */
  const issued = async (t: string, party: string, minor: number, what: string) => {
    const d = await api(t, "POST", "/front-office/money/invoices", { personId: party, currency: "CAD" });
    await api(t, "POST", `/front-office/money/invoices/${d.body?.id}/lines`, { kind: "FEE", description: `${what} (Sample)`, unitMinor: minor });
    const i = await api(t, "POST", `/front-office/money/invoices/${d.body?.id}/issue`);
    return { id: String(d.body?.id ?? ""), number: String(i.body?.invoice?.number ?? ""), dueMinor: Number(i.body?.invoice?.dueMinor ?? 0) };
  };
  // Review M1 (#3692): the account is seeded PENDING (the Owner's hosted sign-up is done once in the sandbox, P-824); its
  // ACTIVE comes from Stripe through part 5's account read, never from this seed.
  // FO-7c part 5: seeded PENDING on both rails; the fake rail (local) reads any account as charges enabled, Stripe reads the real one.
  if (LIVE || FAKE) sql(`insert into money_payment_account (firm_id, stripe_account_id, status, charges_enabled, payouts_enabled, updated_at) values ('${A}', '${LIVE ? ACCOUNT : `acct_1SampleJ57${run}`}', 'PENDING', false, false, now()) on conflict (firm_id) do update set stripe_account_id = excluded.stripe_account_id, status = 'PENDING', charges_enabled = false, payouts_enabled = false`);
  const INV = await issued(TA, PA, 125000, "Professional fee: work permit application"), INV2 = await issued(TA, PA, 30000, "Professional fee: document review");
  ok("J-57 setup: two issued invoices of firm A (1,250.00 and 300.00, Sample)", /^INV-/.test(INV.number) && /^INV-/.test(INV2.number) && INV.dueMinor > 0, [INV, INV2]);

  // ------------------------------------------------------------------------------------------- W1: the payment account
  // FO-7c part 5: the Owner's return from Stripe's hosted onboarding reads the account from the rail (POST …/check), the
  // same rule as an account event; the seed above is PENDING, so ACTIVE can only come from that read.
  const CHECK = "/front-office/money/payment-account/check", ACCT = "/front-office/money/payment-account";
  const checkLines = () => Number(sql(`select count(*) from audit_event where firm_id = '${A}' and action like 'payment_account.%' and detail->>'check' = 'owner'`));
  const seeded = sql(`select coalesce((select status::text from money_payment_account where firm_id = '${A}'), 'none')`);
  const checkO = await api(TO, "POST", CHECK), checkB = await api(TB, "POST", CHECK);
  const afterB = sql(`select coalesce((select status::text from money_payment_account where firm_id = '${A}'), 'none')`);   // fresh review FN1: firm A read after firm B's check
  const check1 = await api(TA, "POST", CHECK), lines1 = checkLines(), check2 = await api(TA, "POST", CHECK);
  const acct = await api(TA, "GET", ACCT), acctO = await api(TO, "GET", ACCT);
  if (check1.body?.code === "PAYMENT_ACCOUNT_NOT_READABLE") console.log("  Question for the tech lead: Stripe answers the account cannot be read with this key: the key and J57_STRIPE_ACCOUNT are from different sandboxes (see the key's own account above)");
  ok(`R1.57 W1: the Owner's check reads the account from Stripe: PENDING (seeded) → ACTIVE with charges on, as Stripe reports it${needsAll("p5")}${T5}`, LIVE && seeded === "PENDING" && check1.status === 200 && check1.body?.status === "ACTIVE" && acct.body?.status === "ACTIVE" && acct.body?.chargesEnabled === true, { seeded, check: check1.body });
  if (FAKE) ok("R1.57 W1 (fake rail, FO-7c part 5): the Owner's check reads the account from the rail: PENDING (seeded) → ACTIVE with charges on, one audit line by the Owner", seeded === "PENDING" && check1.status === 200 && check1.body?.status === "ACTIVE" && check1.body?.chargesEnabled === true && acct.body?.status === "ACTIVE" && lines1 === 1, { seeded, check: check1.body, lines1 });
  if (LIVE || FAKE) ok("R1.57 W1 fail (FO-7c part 5): the rail reports the same state again → the second check changes nothing (no second audit line)", check2.status === 200 && check2.body?.status === "ACTIVE" && checkLines() === lines1 && lines1 === 1, { check2: check2.body, lines1, now: checkLines() });
  ok("R1.57 W1 fail: a person without agent/payment-rail:connect (a case officer) is refused (403), on the status and on the check", acctO.status === 403 && checkO.status === 403, [acctO.status, checkO.status]);
  ok("R1.57 W1 fail (FO-7c part 5): another firm's Owner checks only their own firm (no connected account: NOT_CONNECTED); firm A's account is untouched by it (firm A's row as seeded after firm B's check, and no line of firm A's beyond its own Owner's check)", checkB.status === 200 && checkB.body?.status === "NOT_CONNECTED" && sql(`select count(*) from money_payment_account where firm_id = '${B}'`) === "0" && afterB === seeded && checkLines() === lines1, { checkB: checkB.body, seeded, afterB });   // with no rail account (unkeyed walks.yml) nothing is seeded

  // ---------------------------------------------------------------------------------------------- W2: the pay link
  const link = await api(TA, "POST", `/front-office/money/invoices/${INV.id}/pay-link`), url = String(link.body?.url ?? ""), token = url.split("/money/pay/")[1] ?? "";
  ok("R1.57 W2 (FO-7c part 2a): an issued invoice gives a no-login pay link for its full amount due", link.status === 200 && link.body?.amountDueMinor === INV.dueMinor && /\/money\/pay\/[0-9a-f]{32}\.[A-Za-z0-9_-]{43}$/.test(url), link.body);
  const part = await api(TA, "POST", `/front-office/money/invoices/${INV.id}/pay-link`, { amountMinor: 1000 });
  ok("R1.57 W2 fail (FO-7c part 2a): a part amount is refused (422): the client pays the full amount due", part.status === 422, part.status);
  const link2 = await api(TA, "POST", `/front-office/money/invoices/${INV2.id}/pay-link`), token2 = String(link2.body?.url ?? "").split("/money/pay/")[1] ?? "";
  const pub = await api(null, "GET", `/public/pay/${token}`);
  ok(`R1.57 W3${needs("p2a")}: the client's door, with no sign-in, answers the firm, the invoice number and the amount due, and creates nothing`, pub.status === 200 && pub.body?.invoice?.number === INV.number && pub.body?.invoice?.dueMinor === INV.dueMinor && !!pub.body?.firm?.name, pub.body);
  ok(`R1.57 W3: the card is offered (the firm's account is ACTIVE with charges on)${needs("p2a", "p5")}${TRAIL}${STAND}`, pub.body?.card?.offered === true, pub.body?.card);

  // ------------------------------------------------------------------------------------------------- W8: the walls
  const other = await api(TB, "POST", `/front-office/money/invoices/${INV.id}/pay-link`), unknown = await api(null, "GET", `/public/pay/${A.replace(/-/g, "")}.${"A".repeat(43)}`);
  ok(`R1.57 W8 fail${needs("p2a")}: firm B's Owner gets 404 on firm A's invoice's pay link (the route exists: firm A's own call made one); an unknown link is the one not-found`, link.status === 200 && other.status === 404 && other.body?.code !== undefined && unknown.status === 404 && unknown.body?.code === "LINK_NOT_WORKING", [other.status, unknown.body]);

  // Review M5 (#3692): a trust request gives no pay link (never trust, P-567), and a settled link is the same not-found.
  sql(`update money_payment_settings set trust_answer = 'YES', trust_answered_by = 'seed:J-57' where firm_id = '${A}'`);
  const TR = sql(`insert into money_trust_request (firm_id, person_id, currency, amount_minor, purpose, created_by, updated_at) values ('${A}', '${PA}', 'CAD', 50000, 'Deposit for the application (Sample)', 'seed:J-57', now()) returning id`);
  const trLink = await api(TA, "POST", `/front-office/money/invoices/${TR}/pay-link`);
  ok(`R1.57 W2 fail${needs("p2a")}: a trust request (a deposit, never an invoice) gives no pay link: the one 404, nothing stored`, link.status === 200 && trLink.status === 404 && sql(`select coalesce(pay_link_token_hash, 'none') from money_trust_request where id = '${TR}'`) === "none", trLink.status);
  const INV3 = await issued(TA, PA, 20000, "Professional fee: travel history review"), link3 = await api(TA, "POST", `/front-office/money/invoices/${INV3.id}/pay-link`), token3 = String(link3.body?.url ?? "").split("/money/pay/")[1] ?? "";
  const paidOff = await api(TA, "POST", `/front-office/money/invoices/${INV3.id}/payments`, { method: "E_TRANSFER", amountMinor: INV3.dueMinor, idempotencyKey: `j57-${run}-settle` });
  const settled = await api(null, "GET", `/public/pay/${token3}`);
  ok(`R1.57 W8 fail${needs("p2a")}: once paid in full another way, the link is the same not-found as an unknown one`, link3.status === 200 && paidOff.status < 300 && settled.status === 404 && settled.body?.code === "LINK_NOT_WORKING", { link: link3.status, paid: paidOff.status, settled: settled.status });

  // ------------------------------------------------------------------------------------------------ W7: account down
  const invB = await issued(TB, PB, 50000, "Professional fee: consultation follow-up"), linkB = await api(TB, "POST", `/front-office/money/invoices/${invB.id}/pay-link`);
  const tokenB = String(linkB.body?.url ?? "").split("/money/pay/")[1] ?? "", pubB = await api(null, "GET", `/public/pay/${tokenB}`);
  ok("R1.57 W7 (FO-7c part 2a, AG-6-49): firm B, with no connected account, offers no card: its offline details, or its contact line when none are saved", pubB.status === 200 && pubB.body?.card?.offered === false && (!!pubB.body?.offline?.details || /^Please contact /.test(pubB.body?.offline?.contact ?? "")), pubB.body);

  // ---------------------------------------------------------------------------------------- W3-W6, W9: by screens
  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED, slowMo: process.env.HEADED ? 150 : 0 }));   // LR-183: the one launch rule
  try {
    // The staff side: Getting paid › Card payments (FO-7s2 part 1) and the invoice's Copy pay link (FO-7s2 part 2).
    const staffCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const s = await staffCtx.newPage();
    await s.goto(`${BASE}/account`);
    await s.getByLabel("Firm key").fill("sample-firm"); await s.getByLabel("Work email").fill(emailA); await s.getByRole("button", { name: "Sign in", exact: true }).click();
    await s.locator("[data-account], [data-terms-page]").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
    await s.goto(`${BASE}/money/settings/getting-paid`); await s.waitForLoadState("networkidle").catch(() => undefined);
    await s.screenshot({ path: join(SHOTS, "w1-card-payments-1440.png"), fullPage: true });
    ok(`R1.57 W1: Getting paid › Card payments says, in the concept's words, that clients can pay invoices by card${needs("s1", "p5")}${TRAIL}${STAND}`,
      (await s.getByText("Clients can pay invoices by card. Money goes to your own Stripe account.").count()) >= 1);
    await s.goto(`${BASE}/money/invoices/${INV2.id}`); await s.waitForLoadState("networkidle").catch(() => undefined);
    await s.screenshot({ path: join(SHOTS, "w2-invoice-pay-link-1440.png"), fullPage: true });
    ok(`R1.57 W2${needs("s2")}: the issued invoice offers a pay link by screen`, (await s.getByRole("button", { name: /copy pay link|send pay link/i }).count()) >= 1);
    await staffCtx.close();

    // The client's side: no sign-in, a phone first (375 px) and the desk (1440 px).
    const clientCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    if (FAKE) await clientCtx.route(/stripe\.com|fake-rail\.example/, (r) => r.abort());   // the fake rail: no processor call, ever
    const c = await clientCtx.newPage();
    await c.goto(`${BASE}/money/pay/${token}`); await c.waitForLoadState("networkidle").catch(() => undefined);
    await c.screenshot({ path: join(SHOTS, "w3-pay-page-1440.png"), fullPage: true });
    const payButton = c.getByRole("button", { name: new RegExp(`Pay CAD ${cad(INV.dueMinor).replace(".", "\\.")} by card`) });
    ok(`R1.57 W3${needs("p2a", "s2", "p5")}: the client's pay page shows the invoice number, the amount due and one "Pay … by card" button, no amount field`,
      (await c.getByText(INV.number).count()) >= 1 && (await payButton.count()) === 1 && (await c.getByRole("spinbutton").count()) + (await c.locator("input[name*=amount i]").count()) === 0);
    let paidOnStripe = false;
    if (LIVE) relay = startRelay([INV.id, INV2.id]);   // QA-885b: before W4, so the payment's and the decline's events reach the copy
    if ((LIVE || FAKE) && (await payButton.count()) === 1) {
      await payButton.click();
      try { await (LIVE ? payOnStripe(c, "4242 4242 4242 4242") : payOnFake(c, "Pay (test card)")); await c.waitForURL((u) => u.pathname === `/money/pay/${token}/done`, { timeout: 60_000 }); paidOnStripe = true; } catch (e) { console.log(`  note: ${RAIL}: ${String(e).split("\n")[0]}`); }
      await c.screenshot({ path: join(SHOTS, `w4-${LIVE ? "stripe" : "fake"}-return-1440.png`), fullPage: true });
    }
    ok(`R1.57 W4${needsAll("p2a", "s2", "p5")}: the card pays on Stripe's hosted page (test mode, the firm's own account) and comes back to the return page${T5}`, LIVE && paidOnStripe);
    if (FAKE) ok(`R1.57 W4 (fake rail)${needs("p2a", "s2")}: the card pays on ${RAIL} and comes back to the return page`, paidOnStripe);
    // J57-RED-CAUSE: the return page shows "Checking the invoice…" first; its words are read once it has left that state
    // (pay-return.ts), and a page that never does fails this step with what it showed.
    const returned = paidOnStripe ? await returnPageWords(c).catch((e: Error) => `not read: ${e.message}`) : "";
    ok(`R1.57 W5${needs("s2", "p5")}: the return page says the payment is being confirmed until the processor's event${TRAIL}`, paidOnStripe && !returned.startsWith("not read:") && CONFIRMED_WORDS.test(returned), returned.slice(0, 200));
    // Paid by the event, never by the redirect (AG-6-14 rule 5): wait for the event or the poll (part 2b), at most 90 s.
    const cardPay = () => sql(`select coalesce((select method || ':' || received_into || ':' || amount_minor from money_payment where firm_id = '${A}' and invoice_id = '${INV.id}' and method = 'CARD' limit 1), 'none')`);
    for (let i = 0; paidOnStripe && cardPay() === "none" && i < 45; i++) await new Promise((r) => setTimeout(r, 2000));
    ok(`R1.57 W5${needs("p2b", "p5")}: paid by ${FAKE ? "the fake rail's signed event" : "Stripe's event"}: one card payment for the full amount, received into OPERATING${TRAIL}`, cardPay() === `CARD:OPERATING:${INV.dueMinor}`, cardPay());
    ok(`R1.57 W5${needs("p2b", "p5")}: never trust (P-567): no trust entry for the client, and exactly one card payment and one receipt on the invoice${TRAIL}`,
      sql(`select count(*) from money_trust_entry where firm_id = '${A}'`) === "0" && sql(`select count(*) from money_payment where invoice_id = '${INV.id}' and method = 'CARD'`) === "1"
        && sql(`select count(*) from money_receipt r join money_payment p on p.firm_id = r.firm_id and p.id = r.payment_id where p.invoice_id = '${INV.id}'`) === "1");
    const TA2 = await signIn("sample-firm", emailA);   // the browser's sign-in as the same Owner replaced the API session
    const after = await api(TA2, "GET", `/front-office/money/invoices/${INV.id}/detail`);
    ok(`R1.57 W5${needs("p2b", "p5")}: the invoice is Paid, nothing left due${TRAIL}`, after.body?.invoice?.statusWord === "Paid" && after.body?.invoice?.dueMinor === 0, { status: after.body?.invoice?.statusWord, due: after.body?.invoice?.dueMinor });

    // W6: a declined card (Stripe's test card for a generic decline, or the fake page's "Decline (test card)").
    // R1.57-j57b: the decline is read where FO-7c part 2b and FO-7s2 part 2 (#5084) put it: the door's `declined` (the
    // processor's words), the invoice's trail (audit `payment.card_failed`), and the client's pay page, its `declined`
    // state, [data-pay-declined] saying the reason and "Nothing was charged".
    let declined = false;
    const failedLines = () => Number(sql(`select count(*) from audit_event where action = 'payment.card_failed' and entity_key = '${INV2.id}'`));
    await c.goto(`${BASE}/money/pay/${token2}`); await c.waitForLoadState("networkidle").catch(() => undefined);
    const pay2 = c.getByRole("button", { name: /by card/i });
    if ((LIVE || FAKE) && (await pay2.count()) === 1) {
      await pay2.click();
      try {
        if (LIVE) { await payOnStripe(c, "4000 0000 0000 0002"); if (!(await inStripe(c, (r) => r.getByText(/declined/i), 30_000))) throw new Error("QA-885: no 'declined' on Stripe's page or in its frames within 30 s"); }   // review I2: the decline may show inside the card frame
        else { await payOnFake(c, "Decline (test card)"); await c.waitForURL((u) => u.pathname === `/money/pay/${token2}`, { timeout: 30_000 }); }   // exact path, no regex built from the token
        declined = true;
      } catch (e) { console.log(`  note: ${RAIL}: ${String(e).split("\n")[0]}`); }
      await c.screenshot({ path: join(SHOTS, `w6-${LIVE ? "stripe" : "fake"}-declined-1440.png`), fullPage: true });
    }
    ok(`R1.57 W6${needs("s2", "p5")}: ${FAKE ? `the decline on ${RAIL} sends the client back to the pay page` : "Stripe declines test card 4000 0000 0000 0002 on its page"}${TRAIL}`, declined);
    for (let i = 0; declined && failedLines() === 0 && i < 45; i++) await new Promise((r) => setTimeout(r, 2000));
    const inv2 = await api(TA2, "GET", `/front-office/money/invoices/${INV2.id}/detail`), pub2 = await api(null, "GET", `/public/pay/${token2}`);
    ok(`R1.57 W6 fail${needs("s2", "p5")}: the declined card leaves the invoice unpaid (its amount due unchanged, no card payment)${TRAIL}`, declined && inv2.body?.invoice?.dueMinor === INV2.dueMinor && sql(`select count(*) from money_payment where invoice_id = '${INV2.id}'`) === "0", inv2.body?.invoice?.dueMinor ?? inv2.status);
    const words = typeof pub2.body?.declined === "string" ? pub2.body.declined as string : "";
    // Review I1 (j57b): the processor's own words, never the app's fallback (card/failures.ts DECLINED): the fake page's
    // decline gives FAKE_DECLINE's message; Stripe's names the decline. The trail's words are the door's.
    const trailWords = declined ? sql(`select coalesce((select detail->>'words' from audit_event where action = 'payment.card_failed' and entity_key = '${INV2.id}' order by at desc limit 1), '')`) : "";
    const processorWords = words !== DECLINED && (FAKE ? words === FAKE_DECLINE.message : /declined/i.test(words)) && trailWords === words;
    ok(`R1.57 W6${needs("p2b", "p5")}: the failed card's reason: the client's answer (\`declined\`) and the invoice's trail (one payment.card_failed) carry the processor's words${TRAIL}`,
      declined && processorWords && failedLines() === 1, { declined: pub2.body?.declined ?? null, trailWords, trail: failedLines() });
    if (declined && !c.url().endsWith(`/money/pay/${token2}`)) { await c.goto(`${BASE}/money/pay/${token2}`); }   // Stripe keeps the client on its page
    if (declined) await c.locator("[data-pay-declined]").waitFor({ timeout: 15_000 }).catch(() => undefined);   // review N3: no wait after no decline
    const why = (await c.locator("[data-pay-declined]").allInnerTexts().catch(() => [])).join(" ");
    await c.screenshot({ path: join(SHOTS, "w6-pay-page-declined-1440.png"), fullPage: true });
    ok(`R1.57 W6${needs("s2", "p2b", "p5")}: the client's pay page shows its declined state: the processor's reason and "Nothing was charged", the card still offered${TRAIL}`,
      declined && processorWords && why.includes(words) && /Nothing was charged/.test(why)
        && (await c.getByRole("button", { name: /by card/i }).count()) === 1, why.slice(0, 200));
    await clientCtx.close();

    // W9: by screens to R1.58's first step: Money › Payments shows the card payment as operating.
    const deskCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }), d = await deskCtx.newPage();
    await d.goto(`${BASE}/account`);
    await d.getByLabel("Firm key").fill("sample-firm"); await d.getByLabel("Work email").fill(emailA); await d.getByRole("button", { name: "Sign in", exact: true }).click();
    await d.locator("[data-account], [data-terms-page]").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
    await d.goto(`${BASE}/money/payments`); await d.waitForLoadState("networkidle").catch(() => undefined);
    await d.screenshot({ path: join(SHOTS, "w9-money-payments-1440.png"), fullPage: true });
    const rows = (await d.locator("[data-payment-row]").allInnerTexts().catch(() => [])).join(" | ");
    ok(`R1.57 W9${needs("s3a", "p2b", "p5")}: the walk ends at R1.58's first step: Money › Payments lists the card payment (operating is proven in W5's data)${TRAIL}`, /card/i.test(rows) && rows.includes(cad(INV.dueMinor)), rows.slice(0, 200));
    await deskCtx.close();
  } finally { await browser.close(); }
} finally {
  if (relay) {   // QA-885b: stopped for good (one last pass first, at most 5 s); what it delivered, and any it gave up on, in the log
    await relay.stop(5_000).catch(() => undefined);
    console.log(`  relay: stopped; delivered ${[...relay.delivered.values()].map((d) => `${d.type} → ${d.status}`).join(", ") || "nothing"}${relay.gaveUp.size ? `; gave up on ${[...relay.gaveUp.values()].map((g) => g.type).join(", ")}` : ""}`);
  }
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
