// FO-6j (R1.61, j_61 W4-W7; #4556 review I3): the Pay step of the client's signing page (/sign/:token) in a real browser,
// each state a pass and a fail, keyboard only, axe-core (WCAG 2.2 AA) at 375, 1024 and 1440 px, no sideways scroll.
//   P1 a signed link whose firm takes no card here shows the invoice (number, amount due) and Pay; Pay shows the firm's
//      offline words at once, with no call and nothing written (the link's first answer bound its invoice, QA-816), and the
//      page never promises a card (AG-6-49; break m5).
//      The real door: a lane copy has no Stripe key, so FO-7c offers no card there.
//   P2 with the card offered, Pay (by keyboard: Tab, Enter) asks the door for the pay link and goes to the hosted page.
//      The door's three answers are stubbed in the browser (state with card offered, /pay, the pay door's /session),
//      because a lane copy's card rail is never ready; the real /pay and pay door are FO-6j's API suite.
//   P3 a Pay refused because the link meanwhile ended (used) re-reads the link and shows its words with nothing to press.
//   P4 used (its invoice paid) and replaced (staff made a newer pay link): the door's sentence and no button, no card form.
// Stand-ins, said: the signing request and its signers are written by SQL in the door's shape (FO-6's own suites prove
// signing); the invoice is made, issued and paid through FO-7b's staff routes. Sample values; US$0, no model call, no
// vendor or processor call (the browser refuses stripe.com and the fake hosts). Arguments: the copy's port and database:
//   zsh studio/tools/isolated.sh runtime_fo6j_pay 4467 start PLATFORM_IDENTITY=local && tsx studio/tests/check_fo6j_pay_step_browser.ts 4467 xr_studio_runtime_fo6j_pay
import "reflect-metadata";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2]), DBNAME = process.argv[3] ?? "";
if (!PORT || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

// ------------------------------------------------------------------------------------------------ setup (Sample)
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db); const fo = await seedSampleFirmsFrontOffice(db); await db.$disconnect();
const firmA = sql(`select id from platform_firm where key = 'sample-firm'`);
const [ownerId, ownerEmail] = sql(`select id || '|' || email from platform_staff where actor_id = 'user-R'`).split("|");
const session = await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: ownerEmail, secondStep: true }) })).json() as { token?: string };
if (!firmA || !session.token || fo.failed.length) { console.error("STOP  setup: the Sample firms or the local sign-in are missing (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other checks
async function staff(method: string, path: string, body?: unknown): Promise<Ans> {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { authorization: `Bearer ${session.token}`, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* not JSON */ } return { status: r.status, body: b, text };
}
sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${firmA}', 'seed:FO-6j', now()) on conflict (firm_id) do nothing; select 1`);
/** A client on an engaged prospect owned by the Owner (stand-ins by SQL, as j_61), so FO-7b's C5 scope sees them. */
const person = (tag: string) => {
  const pid = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firmA}', 'Payer${tag}${run}', 'Sample', 'fo6j.${tag}.${run}@example.com', 'test', now()) returning id`);
  sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${firmA}', '${pid}', 'MANUAL', 'WEBSITE', '${ownerId}', 'ENGAGED', now(), 'test', 'test', now())`);
  sql(`insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
    select gen_random_uuid(), '${firmA}', l.id, 'INDIVIDUAL', (select id from fo_stage where firm_id = '${firmA}' and pipeline = 'INDIVIDUAL' and key = 'ENGAGED'), '${pid}', '${pid}', '${ownerId}', 'test', now() from fo_lead l where l.person_id = '${pid}' returning id`);
  return pid;
};
/** An issued invoice of one fee line for the person, through FO-7b's staff routes; answers its id and number. */
const invoice = async (pid: string, minor: number) => {
  const d = await staff("POST", "/front-office/money/invoices", { personId: pid, currency: "CAD" });
  await staff("POST", `/front-office/money/invoices/${d.body.id}/lines`, { kind: "FEE", description: `Consultation given (Sample ${run})`, unitMinor: minor });
  const i = await staff("POST", `/front-office/money/invoices/${d.body.id}/issue`, {});
  if (i.status !== 200) console.log(`  note: invoice draft ${d.status} ${d.text.slice(0, 200)} · issue ${i.status} ${i.text.slice(0, 200)}`);
  return { id: d.body.id as string, number: String(i.body?.invoice?.number ?? "") };
};
const payByHand = (id: string, minor: number) => staff("POST", `/front-office/money/invoices/${id}/payments`, { method: "E_TRANSFER", amountMinor: minor, idempotencyKey: `fo6j-browser-${id}` });
/** A request the client signed, in the door's shape (SENT, then the client signer viewed, consented and signed). */
const signedLink = (pid: string) => {
  const token = `${firmA.replace(/-/g, "")}.${randomBytes(32).toString("base64url")}`;
  const rq = sql(`insert into fo_signature_request (id, firm_id, document_kind, document_id, document_version_id, document_version, provider, provider_document_id, sent_by, expires_at, updated_at)
    values (gen_random_uuid(), '${firmA}', 'OTHER', '${randomUUID()}', '${randomUUID()}', 1, 'FAKE', 'fake-fo6j-${randomUUID()}', '${ownerId}', now() + interval '13 days', now()) returning id`);
  sql(`insert into fo_signer (id, firm_id, request_id, role, sign_order, person_id, link_token_sha256) values (gen_random_uuid(), '${firmA}', '${rq}', 'CLIENT', 1, '${pid}', '${sha(token)}')`);
  sql(`insert into fo_signer (id, firm_id, request_id, role, sign_order, staff_id, link_token_sha256) values (gen_random_uuid(), '${firmA}', '${rq}', 'FIRM', 2, '${ownerId}', '${sha(`${token}-firm`)}')`);
  sql(`update fo_signer set viewed_at = now(), consented_at = now(), consent_text_version = 'sign-electronically-v1', signed_at = now() where request_id = '${rq}' and role = 'CLIENT'; update fo_signature_request set status = 'CLIENT_SIGNED' where id = '${rq}'`);
  return token;
};

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
const open = async (token: string, width = 1440, stub?: (p: Page) => Promise<void>) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.route(/stripe\.com|fake-rail\.example|signing\.fake\.invalid/, (r) => r.abort());   // no processor or vendor call, ever
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  if (stub) await stub(p);
  await p.goto(`${BASE}/sign/${token}`); await p.locator("[data-sign-state]").first().waitFor({ timeout: 30_000 });
  return p;
};
const words = async (p: Page) => (await p.locator("body").innerText()).replace(/\s+/g, " ");
const payButton = (p: Page) => p.getByRole("button", { name: /^pay/i });
const controls = (p: Page) => p.locator("main button, main input, main textarea, main iframe").count();
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const atWidths = async (token: string, name: string, stub?: (p: Page) => Promise<void>, prepare?: (p: Page) => Promise<void>) => {
  for (const w of [375, 1024, 1440]) {
    const p = await open(token, w, stub); if (prepare) await prepare(p);
    const r = await new AxeBuilder({ page: p }).withTags(TAGS).analyze(), bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    ok(`R1.61 FO-6j axe-core (WCAG 2.2 AA): no serious or critical finding — ${name} at ${w}`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(" ")).join(", ")}`));
    ok(`R1.61 FO-6j: no sideways scroll — ${name} at ${w}`, !(await sideways(p)));
    await p.context().close();
  }
};

try {
  // ---------------------------------------------------------------------------------------------- P1 the invoice, offline words (real door)
  const P1 = person("a"), I1 = await invoice(P1, 25000), T1 = signedLink(P1);
  ok("FO-6j setup: an issued invoice with an INV- number for the client (FO-7b's staff routes)", /^INV-/.test(I1.number), I1);
  const a = await open(T1), wa = await words(a);
  ok("R1.61 J-61 W4 / FO-6j P1 pass: after signing, the same link's page shows \"2. Pay\", the invoice's number and the amount due (CAD 250.00)",
    (await a.locator("[data-sign-state='to_pay']").count()) === 1 && wa.includes("2. Pay") && (await a.locator("[data-invoice-number]").innerText()) === I1.number && (await a.locator("[data-amount-due]").innerText()) === "CAD 250.00", wa.slice(0, 240));
  ok("R1.61 J-61 W4 / FO-6j P1 pass: the step offers one button \"Pay CAD 250.00\"", (await payButton(a).count()) === 1 && (await payButton(a).innerText()).includes("Pay CAD 250.00"));
  ok("R1.61 FO-6j P1 fail (break m5): with the card not offered the page never says \"You pay by card\"", !wa.includes("You pay by card"), wa.slice(0, 300));
  const asked: string[] = []; a.on("request", (r) => { if (r.url().includes("/pay")) asked.push(r.url()); });
  await payButton(a).click(); await a.locator("[data-pay-offline]").waitFor({ timeout: 10_000 });
  const wa2 = await words(a);
  ok("R1.61 FO-6j P1 pass (AG-6-49): Pay shows the firm's offline words, with the invoice as the reference", wa2.includes(`Reference: ${I1.number}`), wa2.slice(0, 300));
  ok("R1.61 FO-6j P1 fail (break m5): that Pay makes no call and writes nothing (QA-816: the invoice is bound to this link since its first answer, one audit line)", asked.length === 0
    && sql(`select count(*) from money_invoice where id = '${I1.id}' and signing_signer_id = (select id from fo_signer where link_token_sha256 = '${sha(T1)}')`) === "1"
    && sql(`select count(*) from audit_event where action = 'invoice.pay_link_made' and entity_key = '${I1.id}'`) === "1", asked);
  ok("R1.61 FO-6j P1 fail: no personal data and no card form on the Pay step", !wa.includes(`Payera${run}`) && !wa.includes("@example.com") && (await a.locator("input[autocomplete='cc-number']").count()) === 0);
  await a.context().close();
  await atWidths(T1, "pay step, card not offered");
  await atWidths(T1, "pay step, offline words shown", undefined, async (p) => { await payButton(p).click(); await p.locator("[data-pay-offline]").waitFor({ timeout: 10_000 }); });

  // ---------------------------------------------------------------------------------------------- P2 card offered: Pay by keyboard (door stubbed)
  const real = await (await fetch(`${BASE}/api/public/sign/${T1}`)).json() as Record<string, unknown>;
  const PAY_TOKEN = `${firmA.replace(/-/g, "")}.${"p".repeat(43)}`, HOSTED = "https://pay.fake-rail.example/cs_fake_fo6j";
  let paid = false;
  const offered = async (p: Page) => {
    await p.route(`**/api/public/sign/${T1}`, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(paid ? { state: "USED", message: "This link has been used: the agreement is signed and nothing is left to pay on its invoice.", firm: real.firm } : { ...real, card: { offered: true }, offline: null }) }));
    await p.route(`**/api/public/sign/${T1}/pay`, (r) => paid
      ? r.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ code: "LINK_USED", state: "USED", detail: "This link has been used: the agreement is signed and nothing is left to pay on its invoice.", firm: real.firm }) })
      : r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ payLink: `${BASE}/money/pay/${PAY_TOKEN}`, payDoor: `/api/public/pay/${PAY_TOKEN}`, number: I1.number, currency: "CAD", amountDueMinor: 25000 }) }));
    await p.route(`**/api/public/pay/${PAY_TOKEN}/session`, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ url: HOSTED }) }));
  };
  const b = await open(T1, 1440, offered), wb = await words(b);
  ok("R1.61 J-61 W4 / FO-6j P2 pass: with the card offered the step says you pay by card and offers one button \"Pay CAD 250.00\"; no offline words",
    (await payButton(b).count()) === 1 && (await payButton(b).innerText()).includes("Pay CAD 250.00") && wb.includes("You pay by card") && (await b.locator("[data-pay-offline]").count()) === 0, wb.slice(0, 240));
  const went = b.waitForRequest((r) => r.url().startsWith(HOSTED), { timeout: 15_000 });
  let reached = false;
  for (let i = 0; i < 12 && !reached; i++) { await b.keyboard.press("Tab"); reached = await payButton(b).evaluate((el) => el === document.activeElement); }
  await b.keyboard.press("Enter");
  const nav = await went;
  ok("R1.61 FO-6j P2 pass (keyboard): Tab reaches Pay; Enter asks the door for the pay link, then the pay door for its hosted page, and goes there", reached && nav.url() === HOSTED, { reached });
  await b.context().close();
  await atWidths(T1, "pay step, card offered", offered);

  // ---------------------------------------------------------------------------------------------- P3 Pay refused: the link ended meanwhile
  const c = await open(T1, 1440, offered); paid = true;
  await payButton(c).click(); await c.locator("[data-sign-state='used']").waitFor({ timeout: 15_000 });
  ok("R1.61 FO-6j P3 fail: Pay on a link that was used meanwhile shows the door's \"used\" sentence and nothing to press", (await words(c)).includes("has been used") && (await controls(c)) === 0);
  await c.context().close(); paid = false;

  // ---------------------------------------------------------------------------------------------- P4 used and replaced (real door)
  const P4 = person("u"), I4 = await invoice(P4, 18000), T4 = signedLink(P4);
  sql(`update money_invoice set signing_signer_id = (select id from fo_signer where link_token_sha256 = '${sha(T4)}'), pay_link_token_hash = '${sha(`${firmA.replace(/-/g, "")}.${createHash("sha256").update(`fo6j-pay\u0000${T4}`).digest("base64url")}`)}' where id = '${I4.id}'`);   // as the link's Pay binds it
  const before = await open(T4), wBefore = await words(before); await before.context().close();
  ok("R1.61 FO-6j P4 pass: a bound invoice still due shows the Pay step", wBefore.includes(I4.number) && wBefore.includes("2. Pay"), wBefore.slice(0, 200));
  const rec = await payByHand(I4.id, 18000);
  const u = await open(T4), wu = await words(u);
  ok("R1.61 J-61 W6 / FO-6j P4 pass: once its invoice is paid the link's page says it has been used, with nothing to press (no Sign, no Pay, no card form)",
    rec.status < 300 && wu.includes("has been used") && (await controls(u)) === 0 && (await u.locator("input[autocomplete='cc-number']").count()) === 0, { rec: rec.status, page: wu.slice(0, 200) });
  ok("R1.61 FO-6j P4 fail: the used page shows no invoice number and no personal data", !wu.includes(I4.number) && !wu.includes(`Payeru${run}`), wu.slice(0, 200));
  await u.context().close();
  await atWidths(T4, "used");
  const P5 = person("r"), I5 = await invoice(P5, 9000), T5 = signedLink(P5);
  sql(`update money_invoice set signing_signer_id = (select id from fo_signer where link_token_sha256 = '${sha(T5)}'), pay_link_token_hash = '${sha(`staff-${run}`)}' where id = '${I5.id}'`);   // staff made a newer link after the client's Pay
  const r5 = await open(T5), w5 = await words(r5);
  ok("R1.61 FO-6j P4 pass (break M2): a link whose pay link staff replaced says so and points to the firm's latest email", w5.includes("replaced by a newer one"), w5.slice(0, 200));
  ok("R1.61 FO-6j P4 fail (break M2): the replaced page offers nothing to press and no invoice", (await controls(r5)) === 0 && !w5.includes(I5.number));
  await r5.context().close();

  ok("FO-6j: no page error during the walk", errors.length === 0, errors.slice(0, 5));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
