// FO-7s2 part 2 (R1.57, R1.56 W9; concept screens/fo-7s-money/concept-pay-page.md; AG-6-14 r2-3, AG-6-17, AG-6-49 r1;
// P-567 (3)): the client's pay page, Stripe's return page and "Copy pay link", walked in a browser on an isolated copy (its own
// database and port, never :4400) against FO-7c part 2a's real routes. Each line a pass and a fail:
//   P1 (staff link) the Owner opens an issued invoice, "Copy pay link" makes the link for the full amount due and says an
//       earlier link stops working; a person without agent/payment:online sees no button (and the API answers 403);
//   P2 (account down, real) the account not ACTIVE: "Online payment is temporarily unavailable", the firm's operating details
//       and the invoice number as the payment message, and no card button or card field; with no details, the contact line;
//   P3 (card offered) one "Pay CAD … by card" button, no amount field, no trust word; the click goes to Stripe's page only
//       (another site is not followed); the account going down between read and click shows the offline details;
//   P4 (return page) in the tab that went to the hosted page, "/done" says "Payment received — your receipt is on its way" and "being confirmed", the invoice still
//       open (the redirect pays nothing, AG-6-17), and no pay button;
//   P5 (one invoice, one link) an unknown, replaced or settled link is the one not-found page; the page shows only its own
//       invoice, never another invoice of the same client;
//   P6 (card pays, booked to operating; P-916) the firm's account ACTIVE: the client pays on the copy's own stand-in for
//       Stripe's hosted page (FO-7c2b part 2's fake rail, which sends the signed event Stripe would): the return page says
//       "being confirmed", then one CARD payment of the full amount is received into OPERATING, no trust entry, the invoice
//       Paid and the link closed;
//   P7 (failed card) "Decline (test card)": back on the pay page with the reason and "Nothing was charged", the invoice
//       unpaid (no payment, the full amount still due) and the staff invoice shows the reason;
//   P8 (never trust, P-567 (3)) a deposit invoice offers no Copy pay link (and the API refuses one); a trust request has no
//       pay link (the one 404, nothing stored) and its id opens no card form;
//   K  375 px first (no sideways scroll), 1440 px, keyboard to the button, axe-core 0 serious, no-referrer.
// P3's refusals (another site, the account going down between read and click) are stubbed in the browser (page.route);
// P6 and P7 run on the real routes and the fake rail (no network, no key; Stripe's test mode itself is j_57's part 5). Sample firm only; US$0, no Stripe
// call, live AI off. Screenshots (deviceScaleFactor 1) in product/screens/fo-7s-money/build/. Run from prototype/:
//   zsh studio/tools/isolated.sh fo7s2p 4764 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_fo7s2_pay_browser.ts 4764 xr_studio_fo7s2p
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Browser, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { declinedWords, money, NOT_VALID, payWords, RECEIVED, safeCheckoutUrl } from "../web/src/modules/client-money/pay/contract.ts";
import { moneyVisible } from "./lib/money-visible.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { repoPath } from "../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4764), process.argv[3] ?? "xr_studio_fo7s2p"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = repoPath("product", "screens", "fo-7s-money", "build"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const signIn = async (actorId: string) => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId, secondStep: true });
  if (r.body?.token) return r.body.token as string;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2);
};
const M = "/front-office/money";

// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "GET", "/platform/me");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirmsFrontOffice(db); await db.$disconnect();
const A = sql(`select id from platform_firm where key = 'sample-firm'`), run = Date.now().toString(36).slice(-5);
if (sql(`select count(*) from money_payment_settings where firm_id = '${A}'`) === "0") sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${A}', 'seed:FO-7s2', now())`);
sql(`update money_payment_settings set operating_details = 'Interac e-Transfer to billing@sample-firm.example (Sample)' where firm_id = '${A}'`);
const TOWNER = await signIn("user-R"), TOFF = await signIn("user-O");
// a client the staff can see (C5: a won prospect with the client as subject, the firm's "everyone sees all"), as j_57 seeds it
const PB = moneyVisible(rawSql, A, "person", sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Client B', 'Sample', 'fo7s2p.${run}@example.org', 'seed:FO-7s2', now()) returning id`));
const invoice = async (unit: number, deposit = false) => {
  // a deposit ("On signing", FO-7w1) is fixed when the draft is made (money_invoice_source_fixed): that draft is written by SQL
  const d = deposit ? { body: { id: sql(`insert into money_invoice (firm_id, person_id, currency, deposit, created_by, updated_at) values ('${A}', '${PB}', 'CAD', true, 'seed:FO-7s2', now()) returning id`) } }
    : await api(TOWNER, "POST", `${M}/invoices`, { personId: PB, currency: "CAD" });
  await api(TOWNER, "POST", `${M}/invoices/${d.body?.id}/lines`, { kind: "FEE", description: `Work permit application ${run}`, unitMinor: unit });
  await api(TOWNER, "POST", `${M}/invoices/${d.body?.id}/issue`);
  const v = (await api(TOWNER, "GET", `${M}/invoices/${d.body?.id}/detail`)).body?.invoice;
  return { id: d.body?.id as string, number: v?.number as string, due: v?.dueMinor as number };
};
const I1 = await invoice(100000), I2 = await invoice(50000), I3 = await invoice(20000);
const tokenOf = (a: Ans) => String(a.body?.url ?? "").split("/money/pay/")[1] ?? "";
ok("FO-7s2 P setup: three issued invoices for Client B (CAD 1,000.00, 500.00, 200.00; the firm adds no tax); operating details set; the account not connected",
  I1.due === 100000 && I2.due === 50000 && I3.due === 20000 && sql(`select count(*) from money_payment_account where firm_id = '${A}' and status = 'ACTIVE'`) === "0", [I1, I2, I3]);

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));   // LR-183: the shared launch rule
const errs: string[] = [];
const tab = async (token: string | null, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce", permissions: ["clipboard-read", "clipboard-write"] });
  if (token) await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  return p;
};
const pay = async (p: Page, token: string, done = false) => { await p.goto(`${BASE}/money/pay/${token}${done ? "/done" : ""}`); await p.locator("[data-pay-state]:not([data-pay-state=loading])").first().waitFor({ timeout: 60_000 }); };
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `fo7s2p-${name}.png`), fullPage: true });
const serious = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
  .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const TRUST = /\btrust\b|\bdeposit\b/i, amountField = async (p: Page) => (await p.getByRole("spinbutton").count()) + (await p.locator("input[name*=amount i], [data-pay-amount]").count());
const axeAll: string[] = [];

let failed = 0;
try {
  // ---------------------------------------------------------------------------------------------- P1: Copy pay link
  const so = await tab(TOWNER);
  await so.goto(`${BASE}/money/invoices/${I1.id}`); await so.locator("[data-invoice-number]").waitFor({ timeout: 60_000 });
  await so.locator('[data-action="COPY_PAY_LINK"]').click(); await so.locator("[data-pay-link-url]").waitFor({ timeout: 20_000 });
  const url1 = await so.locator("[data-pay-link-url]").inputValue(), T1old = url1.split("/money/pay/")[1] ?? "", said1 = await so.locator("[data-pay-link-said]").innerText();
  ok("FO-7s2 P1 pass: Copy pay link makes the link for the full amount due (CAD 1,000.00) and says any earlier link no longer works",
    /\/money\/pay\/[0-9a-f]{32}\.[A-Za-z0-9_-]{43}$/.test(url1) && said1.includes(money(I1.due, "CAD")) && /earlier link .* no longer works/.test(said1), { url1, said1 });
  await shot(so, "copy-pay-link-1440");
  await so.locator('[data-action="COPY_PAY_LINK"]').click(); await so.waitForFunction((u) => (document.querySelector("[data-pay-link-url]") as HTMLInputElement | null)?.value !== u, url1);
  const T1 = (await so.locator("[data-pay-link-url]").inputValue()).split("/money/pay/")[1] ?? "";
  const sf = await tab(TOFF); await sf.goto(`${BASE}/money/invoices/${I1.id}`); await sf.locator("[data-invoice-number], [data-invoice-missing]").first().waitFor({ timeout: 60_000 });
  const off = await api(TOFF, "POST", `${M}/invoices/${I1.id}/pay-link`);
  ok("FO-7s2 P1 fail: a person without agent/payment:online sees no Copy pay link (the API answers 403 or the one 404)", (await sf.locator('[data-action="COPY_PAY_LINK"]').count()) === 0 && [403, 404].includes(off.status), off.status);

  // ---------------------------------------------------------------------------------------------- P5: the old link, unknown
  const c = await tab(null, 375);
  await pay(c, T1old);
  ok("FO-7s2 P5 pass: the replaced link is the one not-found page in plain words", (await c.locator('[data-pay-state="not-found"]').innerText()) === NOT_VALID);
  await pay(c, `${A.replace(/-/g, "")}.${"x".repeat(43)}`);
  ok("FO-7s2 P5 fail: an unknown link of the same shape is the same page, no invoice shown", (await c.locator('[data-pay-state="not-found"]').count()) === 1 && (await c.locator("[data-pay-number]").count()) === 0);
  await shot(c, "not-found-375");

  // ---------------------------------------------------------------------------------------------- P2: account down (real API)
  await pay(c, T1);
  const page2 = await c.locator("main").innerText();
  ok("FO-7s2 P2 pass: account not connected: \"Online payment is temporarily unavailable\", the operating details and the invoice number as the message",
    (await c.locator("[data-pay-offline-message]").innerText()) === "Online payment is temporarily unavailable." && (await c.locator("[data-pay-details]").innerText()).includes("billing@sample-firm.example") && (await c.locator("[data-pay-reference]").innerText()) === I1.number, page2.slice(0, 300));
  ok("FO-7s2 P2 fail: no card button, no amount field, no trust word", (await c.locator("[data-pay-card]").count()) === 0 && (await c.getByRole("button", { name: /by card/i }).count()) === 0 && (await amountField(c)) === 0 && !TRUST.test(page2));
  ok("FO-7s2 P5 pass: the page shows only its own invoice (one number, never the client's other invoices)", page2.includes(I1.number) && !page2.includes(I2.number) && !page2.includes(I3.number));
  ok("FO-7s2 K pass: at 375 px the pay page has no sideways scroll", !(await sideways(c)));
  axeAll.push(...(await serious(c)).map((x) => `offline-375: ${x}`)); await shot(c, "offline-375");
  sql(`update money_payment_settings set operating_details = null where firm_id = '${A}'`);
  await pay(c, T1);
  ok("FO-7s2 P2 pass: with no details filled, the firm's contact line instead (AG-6-49 r1b)", /^Please contact .+ to arrange payment\.$/.test(await c.locator("[data-pay-contact]").innerText()), await c.locator("[data-pay-contact]").innerText().catch(() => ""));
  sql(`update money_payment_settings set operating_details = 'Interac e-Transfer to billing@sample-firm.example (Sample)' where firm_id = '${A}'`);

  // ---------------------------------------------------------------------------------------------- P3: card offered (stubbed)
  const T2 = tokenOf(await api(TOWNER, "POST", `${M}/invoices/${I2.id}/pay-link`));
  const real = await api(null, "GET", `/public/pay/${T2}`);
  const offered = { ...real.body, card: { offered: true }, offline: null };
  const HOSTED = "https://checkout.stripe.com/c/pay/cs_test_fo7s2p";
  let session: { status: number; body: unknown } = { status: 200, body: { url: HOSTED } }, sessions = 0;
  const cc = await tab(null, 375);
  await cc.route(`**/api/public/pay/${T2}`, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(offered) }));
  await cc.route(`**/api/public/pay/${T2}/session`, (r) => { sessions++; return r.fulfill({ status: session.status, contentType: "application/json", body: JSON.stringify(session.body) }); });
  let referer: string | null | undefined;
  await cc.route("https://checkout.stripe.com/**", (r) => { referer = r.request().headers()["referer"] ?? null; return r.fulfill({ status: 200, contentType: "text/html", body: "<title>Stripe Checkout (fake)</title><h1>Checkout (fake)</h1>" }); });
  await pay(cc, T2);
  const btn = cc.getByRole("button", { name: payWords({ dueMinor: I2.due, currency: "CAD" }) });
  const page3 = await cc.locator("main").innerText();
  ok(`FO-7s2 P3 pass: card offered: one "${payWords({ dueMinor: I2.due, currency: "CAD" })}" button, the invoice number and the amount due`, (await btn.count()) === 1 && page3.includes(I2.number) && (await cc.locator("[data-pay-due]").innerText()) === money(I2.due, "CAD"));
  ok("FO-7s2 P3 fail: no amount field, no offline block, no trust word", (await amountField(cc)) === 0 && (await cc.locator("[data-pay-offline]").count()) === 0 && !TRUST.test(page3));
  axeAll.push(...(await serious(cc)).map((x) => `card-375: ${x}`)); await shot(cc, "card-375");
  ok("FO-7s2 K pass: the page asks the browser for no referrer (the link's token never leaves in a Referer)", (await cc.locator('meta[name="referrer"][content="no-referrer"]').count()) === 1);
  for (let i = 0; i < 30 && !(await btn.evaluate((el) => el === document.activeElement).catch(() => false)); i++) await cc.keyboard.press("Tab");
  ok("FO-7s2 K pass: the keyboard reaches the pay button", await btn.evaluate((el) => el === document.activeElement));
  session = { status: 200, body: { url: "https://evil.example/cs" } };
  await cc.keyboard.press("Enter"); await cc.locator("[data-pay-refused]").waitFor({ timeout: 20_000 });
  ok("FO-7s2 P3 fail: a session answer naming another site is not followed; \"Nothing was charged\"", cc.url().startsWith(BASE) && /Nothing was charged/.test(await cc.locator("[data-pay-refused]").innerText()), cc.url());
  session = { status: 409, body: { status: 409, code: "CARD_NOT_OFFERED", detail: "Online payment is temporarily unavailable.", offline: { message: "Online payment is temporarily unavailable.", details: "Interac e-Transfer to billing@sample-firm.example (Sample)", contact: null, reference: I2.number } } };
  await btn.click(); await cc.locator("[data-pay-offline]").waitFor({ timeout: 20_000 });
  ok("FO-7s2 P3 fail: the account going down between the read and the click shows the offline details and takes the card button away", (await cc.locator("[data-pay-card]").count()) === 0 && (await cc.locator("[data-pay-reference]").innerText()) === I2.number);
  await pay(cc, T2); session = { status: 200, body: { url: HOSTED } }; const before = sessions;
  await cc.getByRole("button", { name: /by card/i }).click(); await cc.waitForURL(/checkout\.stripe\.com/, { timeout: 20_000 });
  ok("FO-7s2 P3 pass: the click asks for one payment page and goes to Stripe's hosted page, with no Referer", sessions === before + 1 && cc.url() === HOSTED && !referer, { sessions: sessions - before, url: cc.url(), referer });
  ok("FO-7s2 P3 (pure) pass: Stripe's https pages and the copy's own fake pay page are followed",
    safeCheckoutUrl("https://checkout.stripe.com/c/pay/cs_test_1", BASE) && safeCheckoutUrl(`${BASE}/api/public/fake-rail/pay/cs_fake_1r${"a".repeat(24)}`, BASE));
  ok("FO-7s2 P7 (pure, break m6): the processor's words get a full stop only when they have none",
    declinedWords("Insufficient funds").includes("Insufficient funds. Nothing was charged") && declinedWords("Your card was declined.").includes("declined. Nothing was charged"));
  ok("FO-7s2 P3 (pure) fail: a look-alike host, plain http, another origin's fake page, or another path of this origin is not followed",
    !safeCheckoutUrl("https://checkout.stripe.com.evil.example/x", BASE) && !safeCheckoutUrl("http://checkout.stripe.com/x", BASE) && !safeCheckoutUrl("https://evil.example/api/public/fake-rail/pay/cs_fake_1", BASE)
    && !safeCheckoutUrl(`${BASE}/api/front-office/money/invoices`, BASE) && !safeCheckoutUrl("javascript:alert(1)", BASE));

  // ---------------------------------------------------------------------------------------------- P4: the return page (real API)
  const before4 = sql(`select count(*) from money_payment where invoice_id = '${I2.id}'`);
  // the tab that went to the hosted page (cc, above) comes back to /done, as the processor sends it after a payment
  const d = cc; await pay(d, T2, true); await d.locator("[data-pay-confirming], [data-pay-confirmed]").first().waitFor({ timeout: 30_000 });
  const page4 = await d.locator("main").innerText();
  ok("FO-7s2 P4 pass: back in the tab that went to the hosted page, the return page says \"Payment received — your receipt is on its way\" and the invoice is being confirmed", (await d.locator('[data-pay-state="done"]').innerText()) === RECEIVED && /being confirmed/.test(page4), page4.slice(0, 200));
  const typed = await tab(null, 375); await pay(typed, T2, true);
  ok("FO-7s2 P4 fail (break M1): the same /done address typed or forwarded into another browser claims no payment: \"No card payment was started…\", no \"Payment received\", and a way to pay",
    (await typed.locator('[data-pay-state="not-started"]').count()) === 1 && !/Payment received|paid by card/i.test(await typed.locator("main").innerText()) && (await typed.getByRole("link", { name: /go to the invoice to pay/i }).count()) === 1);
  await pay(typed, `${A.replace(/-/g, "")}.${"Q".repeat(43)}`, true);
  ok("FO-7s2 P4 fail (break M1): an unknown link's /done says the link shows no invoice, never \"Payment received\"",
    (await typed.locator('[data-pay-state="closed"]').count()) === 1 && !/Payment received/.test(await typed.locator("main").innerText()));
  ok("FO-7s2 P4 fail: the redirect paid nothing (no payment, the invoice still open) and the page offers no pay button",
    sql(`select count(*) from money_payment where invoice_id = '${I2.id}'`) === before4 && (await api(TOWNER, "GET", `${M}/invoices/${I2.id}/detail`)).body?.invoice?.dueMinor === I2.due && (await d.getByRole("button", { name: /by card/i }).count()) === 0);
  axeAll.push(...(await serious(d)).map((x) => `done-375: ${x}`)); await shot(d, "done-375");

  // ---------------------------------------------------------------------------------------------- P5: settled link
  const T3 = tokenOf(await api(TOWNER, "POST", `${M}/invoices/${I3.id}/pay-link`));
  const paid = await api(TOWNER, "POST", `${M}/invoices/${I3.id}/payments`, { method: "CHEQUE", amountMinor: I3.due, receivedOn: new Date().toISOString().slice(0, 10), reference: `fo7s2p-${run}`, idempotencyKey: `fo7s2p-${run}` });
  await pay(c, T3);
  ok("FO-7s2 P5 fail: once paid in full another way the link is the one not-found page", paid.status < 300 && (await c.locator('[data-pay-state="not-found"]').count()) === 1, paid.status);

  // ---------------------------------------------------------------------------------------------- P6, P7: the card, for real
  // FO-7c2b part 2's fake rail (this copy: local, no Stripe key): the account is the firm's, ACTIVE with charges on.
  sql(`insert into money_payment_account (firm_id, stripe_account_id, status, charges_enabled, payouts_enabled, updated_at) values ('${A}', 'acct_1SampleFo7s2p2', 'ACTIVE', true, true, now()) on conflict (firm_id) do update set stripe_account_id = excluded.stripe_account_id, status = 'ACTIVE', charges_enabled = true, payouts_enabled = true`);
  const I4 = await invoice(30000), I5 = await invoice(40000);
  const T4 = tokenOf(await api(TOWNER, "POST", `${M}/invoices/${I4.id}/pay-link`)), T5 = tokenOf(await api(TOWNER, "POST", `${M}/invoices/${I5.id}/pay-link`));
  const trustBefore = sql(`select count(*) from money_trust_entry where firm_id = '${A}'`);
  const card = await tab(null, 375); await pay(card, T4);
  await card.getByRole("button", { name: payWords({ dueMinor: I4.due, currency: "CAD" }) }).click();
  await card.waitForURL(/\/api\/public\/fake-rail\/pay\//, { timeout: 30_000 });
  await card.getByRole("button", { name: "Pay (test card)" }).click();
  await card.waitForURL(/\/money\/pay\/.+\/done$/, { timeout: 30_000 }); await card.locator('[data-pay-state="done"]').waitFor({ timeout: 30_000 });
  const paidRow = () => sql(`select coalesce((select count(*) || ':' || min(method::text) || ':' || min(received_into::text) || ':' || sum(amount_minor) from money_payment where firm_id = '${A}' and invoice_id = '${I4.id}' having count(*) > 0), 'none')`);
  for (let i = 0; paidRow() === "none" && i < 30; i++) await new Promise((r) => setTimeout(r, 500));
  ok("FO-7s2 P6 pass: the client pays on the hosted page and comes back to \"Payment received — your receipt is on its way\" (the event may already have closed the link: then it says the invoice is settled)", (await card.locator('[data-pay-state="done"]').innerText()) === RECEIVED);
  await shot(card, "card-paid-done-375");
  ok(`FO-7s2 P6 pass (P-916): booked by the processor's event: one CARD payment of the full amount (${money(I4.due, "CAD")}) received into OPERATING`, paidRow() === `1:CARD:OPERATING:${I4.due}`, paidRow());
  const d4 = (await api(TOWNER, "GET", `${M}/invoices/${I4.id}/detail`)).body;
  ok("FO-7s2 P6 fail (P-567 (3), never trust): no trust entry was written; the invoice is Paid with nothing due; the link is now the one not-found",
    sql(`select count(*) from money_trust_entry where firm_id = '${A}'`) === trustBefore && d4?.invoice?.statusWord === "Paid" && d4?.invoice?.dueMinor === 0 && (await api(null, "GET", `/public/pay/${T4}`)).status === 404, { trust: [trustBefore], status: d4?.invoice?.statusWord });

  await pay(card, T5);
  await card.getByRole("button", { name: payWords({ dueMinor: I5.due, currency: "CAD" }) }).click();
  await card.waitForURL(/\/api\/public\/fake-rail\/pay\//, { timeout: 30_000 });
  await card.getByRole("button", { name: "Decline (test card)" }).click();
  await card.waitForURL((u) => u.pathname === `/money/pay/${T5}`, { timeout: 30_000 });   // exact path, no regex built from the token (CodeQL) await card.locator("[data-pay-declined]").waitFor({ timeout: 30_000 });
  const why = await card.locator("[data-pay-declined]").innerText(), fakeWords = String((await api(null, "GET", `/public/pay/${T5}`)).body?.declined ?? "");
  ok("FO-7s2 P7 pass: back on the pay page, the client reads that the card was declined, the processor's reason, and that nothing was charged; the card can be tried again",
    fakeWords.length > 0 && why.includes(fakeWords) && /Nothing was charged/.test(why) && (await card.locator("[data-pay-card]").count()) === 1, { why, fakeWords });
  axeAll.push(...(await serious(card)).map((x) => `declined-375: ${x}`)); await shot(card, "card-declined-375");
  await pay(card, T5, true);
  ok("FO-7s2 P7 fail (break M1): after the decline, /done in the same tab says \"Not paid: the card was declined\" with the reason, never \"Payment received\"",
    (await card.locator('[data-pay-state="declined"]').count()) === 1 && (await card.locator("[data-pay-declined]").innerText()).includes(fakeWords) && !/Payment received|paid by card/i.test(await card.locator("main").innerText()));
  // Review I2 (round 2): declined, then Pay again in the same tab; the processor returns to /done before its event lands,
  // so the door still answers the earlier decline. The tab that went to the hosted page trusts the return.
  const retry = await tab(null, 375); await pay(retry, T5);
  await retry.getByRole("button", { name: /by card/i }).click(); await retry.waitForURL(/\/api\/public\/fake-rail\/pay\//, { timeout: 30_000 });
  const stale5 = (await api(null, "GET", `/public/pay/${T5}`)).body;
  await retry.route(`**/api/public/pay/${T5}`, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(stale5) }));
  await pay(retry, T5, true);
  ok("FO-7s2 P7 pass (review I2): after a decline, a second card's return to /done says \"Payment received\" and \"being confirmed\" even while the earlier decline still shows, never \"Not paid\"",
    !!stale5?.declined && (await retry.locator('[data-pay-state="done"]').innerText()) === RECEIVED && (await retry.locator("[data-pay-confirming]").count()) === 1 && !/Not paid|Nothing was charged/.test(await retry.locator("main").innerText()));
  await retry.unroute(`**/api/public/pay/${T5}`); await pay(retry, T5); await pay(retry, T5, true);
  ok("FO-7s2 P7 fail (review I2): back on the pay page the mark is cleared, so /done typed after that says \"Not paid: the card was declined\"", (await retry.locator('[data-pay-state="declined"]').count()) === 1);
  // Break m7 (round 2): Pay, then Back without paying, then /done typed in the same tab claims nothing.
  const I7 = await invoice(15000), T7 = tokenOf(await api(TOWNER, "POST", `${M}/invoices/${I7.id}/pay-link`)), back = await tab(null, 375);
  await pay(back, T7); await back.getByRole("button", { name: /by card/i }).click(); await back.waitForURL(/\/api\/public\/fake-rail\/pay\//, { timeout: 30_000 });
  await back.goBack(); await back.locator("[data-pay-card]").waitFor({ timeout: 30_000 }); await pay(back, T7, true);
  ok("FO-7s2 P7 fail (break m7): Pay, Back without paying, then /done typed in that tab: \"No card payment was started\", never \"Payment received\"",
    (await back.locator('[data-pay-state="not-started"]').count()) === 1 && !/Payment received/.test(await back.locator("main").innerText()));
  const longTab = await tab(null, 375), real5 = (await api(null, "GET", `/public/pay/${T5}`)).body;
  await longTab.route(`**/api/public/pay/${T5}`, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ...real5, declined: "D".repeat(600) }) }));
  await pay(longTab, T5);
  ok("FO-7s2 P7 fail (break m1): a decline reason of 600 characters with no space still wraps: no sideways scroll at 375 px", (await longTab.locator("[data-pay-declined]").count()) === 1 && !(await sideways(longTab)));
  const d5 = (await api(TOWNER, "GET", `${M}/invoices/${I5.id}/detail`)).body;
  ok("FO-7s2 P7 fail: the declined card leaves the invoice unpaid: no payment, the full amount still due, status Open",
    sql(`select count(*) from money_payment where invoice_id = '${I5.id}'`) === "0" && d5?.invoice?.dueMinor === I5.due && d5?.invoice?.statusWord === "Open", d5?.invoice);
  await so.goto(`${BASE}/money/invoices/${I5.id}`); await so.locator("[data-card-failure]").waitFor({ timeout: 30_000 });
  ok("FO-7s2 P7 pass: the staff invoice shows the declined card's reason and that the amount is still due",
    (await so.locator("[data-card-failure]").innerText()).includes(fakeWords) && (await so.locator("[data-card-failure]").innerText()).includes(money(I5.due, "CAD")));
  await so.goto(`${BASE}/money/invoices/${I4.id}`); await so.locator("[data-invoice-number]").waitFor({ timeout: 60_000 });
  ok("FO-7s2 P7 fail: a paid invoice shows no declined-card line and no Copy pay link", (await so.locator("[data-card-failure]").count()) === 0 && (await so.locator('[data-action="COPY_PAY_LINK"]').count()) === 0);

  // ---------------------------------------------------------------------------------------------- P8: never trust (P-567 (3))
  const I6 = await invoice(25000, true);
  await so.goto(`${BASE}/money/invoices/${I6.id}`); await so.locator("[data-invoice-number]").waitFor({ timeout: 60_000 });
  const dep = await api(TOWNER, "POST", `${M}/invoices/${I6.id}/pay-link`);
  ok("FO-7s2 P8 setup: the deposit invoice is issued and owing", !!I6.number && I6.due === 25000, I6);
  ok("FO-7s2 P8 fail: a deposit invoice offers no Copy pay link, and the API refuses one (409 DEPOSIT), nothing stored",
    (await so.locator('[data-action="COPY_PAY_LINK"]').count()) === 0 && dep.status === 409 && dep.body?.code === "DEPOSIT" && sql(`select coalesce(pay_link_token_hash, 'none') from money_invoice where id = '${I6.id}'`) === "none", dep.status);
  await so.goto(`${BASE}/money/invoices/${I5.id}`); await so.locator("[data-invoice-number]").waitFor({ timeout: 60_000 });
  ok("FO-7s2 P8 pass: the same Owner sees Copy pay link on an ordinary owing invoice", (await so.locator('[data-action="COPY_PAY_LINK"]').count()) === 1);
  sql(`update money_payment_settings set trust_answer = 'YES', trust_answered_by = 'seed:FO-7s2', trust_answered_at = now() where firm_id = '${A}'`);
  const TR = sql(`insert into money_trust_request (firm_id, person_id, currency, amount_minor, purpose, created_by, updated_at) values ('${A}', '${PB}', 'CAD', 50000, 'Deposit for the application (Sample)', 'seed:FO-7s2', now()) returning id`);
  const trLink = await api(TOWNER, "POST", `${M}/invoices/${TR}/pay-link`);
  const tr = await tab(null, 375); await tr.goto(`${BASE}/money/pay/${TR}`); await tr.locator("[data-pay-state]").first().waitFor({ timeout: 60_000 });
  ok("FO-7s2 P8 fail (P-567): a trust request gets no pay link (the one 404, nothing stored) and its id opens no card form or card button",
    trLink.status === 404 && sql(`select coalesce(pay_link_token_hash, 'none') from money_trust_request where id = '${TR}'`) === "none"
    && (await tr.locator("[data-pay-card]").count()) === 0 && (await tr.getByRole("button", { name: /by card/i }).count()) === 0 && (await tr.locator('[data-pay-state="not-found"]').count()) === 1, trLink.status);
  sql(`delete from money_payment_account where firm_id = '${A}'`);   // K's 1440 run reads the account-down page again

  // ---------------------------------------------------------------------------------------------- K: 1440, axe
  const w = await tab(null, 1440); await pay(w, T1); axeAll.push(...(await serious(w)).map((x) => `offline-1440: ${x}`)); await shot(w, "offline-1440");
  ok("FO-7s2 K pass: at 1440 px no sideways scroll", !(await sideways(w)));
  ok("FO-7s2 K pass: axe-core finds 0 serious or critical (WCAG 2.2 A/AA) on the card, offline and return pages", axeAll.length === 0, axeAll);
  await w.evaluate(() => { const i = document.createElement("input"); document.querySelector("main")?.appendChild(i); });
  ok("FO-7s2 K fail: the same axe run finds an unlabelled field we add", (await serious(w)).some((x) => x.startsWith("label")));
  ok("FO-7s2: no page error in any tab", errs.length === 0, errs);
} catch (e) { failed++; ok(`FO-7s2 P: the walk stopped: ${(e as Error).message.split("\n")[0]}`, false, process.env.DEBUG ? await Promise.all(browser.contexts().flatMap((x) => x.pages()).map((p, i) => p.screenshot({ path: `${process.env.DEBUG}/fail-${i}.png`, fullPage: true }).then(() => i).catch(() => -1))) : undefined); }
finally { await browser.close(); }
process.exit(summary() || failed ? 1 : 0);
