// FO-7s3a part 2 (R1.58 j_58 W0-W1 by screens; concept screens/fo-7s-money/concept-trust.md (f), concept-payments.md (c);
// AG-6-59 r2, r5, r8; AG-6-69; AG-6-63; P-567 (3)): the Owner's trust question and "Received into" on Record payment, walked in a
// browser on an isolated copy (its own database and port, never :4400), against FO-7t's and FO-7b's real routes, with the
// database read underneath. Each line a pass and a fail:
//   Q1 (only the Owner) with trust Unanswered a Billing person sees no question and no trust word on Invoices, Payments or the
//      Record payment panel (no "Received into"); fail: the scan catches a planted one;
//   Q2 (W0 by screens) the Owner sees AG-6-59 r2's words inline on Money → Invoices, answers Yes by keyboard; the database
//      keeps YES with who and when; Trust appears in the Money menu; fail: the question is never asked again;
//   R1 (W1 by screens, Received into) once Yes the panel asks "Received into" with no default; Record without a pick is refused
//      on the field and writes nothing; Trust account records the payment into TRUST with its DEPOSIT entry, applied to the
//      invoice in the same step; Operating account records into OPERATING with no trust entry;
//   R2 (card terminal, P-567 (3)) a card terminal payment cannot be picked into trust;
//   R3 (cheque into trust) the API's "not cleared" question is shown in its words, and records on Record anyway;
//   R5 (review I1) the firm at Yes but the answer read failing: Record is off and nothing is written; Try again brings the pick;
//   R4 (extra into trust) money over the balance into trust stays in the client's trust balance: no Keep as credit;
//   D1 (payment detail) the trust payment's page says Received into Trust account; Download receipt saves its PDF; fail: a
//      payment out of view has no page and no download;
//   K  keyboard, axe-core 0 serious (WCAG 2.2 A/AA) on the question, the panel and the detail, 1440 and 390 px no sideways scroll.
// Sample firm and Sample figures only; re-runnable (each run makes its own invoices; the firm's trust answer is set Unanswered
// for the run and put back at the end). US$0, no model call; live AI off. Legal readings Unconfirmed: no counsel.
// Screenshots (deviceScaleFactor 1) in product/screens/fo-7s-money/build/. Run from prototype/:
//   zsh studio/tools/isolated.sh fo7s3a2 4753 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_fo7s3a_p2_trust_browser.ts 4753 xr_studio_fo7s3a2
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Browser, type Locator, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { autoConfirm } from "./lib/confirm-dialog.ts";   // IR-15: the app's own confirm dialog
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4753), process.argv[3] ?? "xr_studio_fo7s3a2"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "fo-7s-money", "build"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const signIn = async (firmKey: string, actorId: string): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true });
  if (r.body?.token) return r.body.token as string;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2);
};
const M = "/front-office/money";
const QUESTION = ["Do you hold client money in a trust account?", "Yes lets you take deposits before the work. No means you bill after the work."];

// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "GET", "/platform/me");   // the app seeds the Sample firms at start; this only waits for it
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirmsFrontOffice(db); await db.$disconnect();
const A = sql(`select id from platform_firm where key = 'sample-firm'`), run = Date.now().toString(36).slice(-5);
if (sql(`select count(*) from money_payment_settings where firm_id = '${A}'`) === "0") sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${A}', 'seed:FO-7s3a2', now())`);
sql(`update money_payment_settings set tax_registered = true, tax_number = coalesce(tax_number, '123456789RT0001 (Sample)') where firm_id = '${A}'`);
// Q1-Q2 need trust Unanswered; a copy another check answered is set back for the run and its answer put back at the end.
const answerBefore = sql(`select trust_answer from money_payment_settings where firm_id = '${A}'`);
const byBefore = sql(`select coalesce(trust_answered_by, '') from money_payment_settings where firm_id = '${A}'`), atBefore = sql(`select coalesce(trust_answered_at::text, '') from money_payment_settings where firm_id = '${A}'`);
sql(`set session_replication_role = replica; update money_payment_settings set trust_answer = 'UNANSWERED', trust_answered_by = null, trust_answered_at = null where firm_id = '${A}'`);
const TOWNER = await signIn("sample-firm", "user-R"), TOFF = await signIn("sample-firm", "user-O");
const staffOf = (actor: string) => sql(`select id from platform_staff where actor_id = '${actor}' and firm_id = '${A}'`);
const BIL = staffOf("user-T"), OWNER = staffOf("user-R");
const role = await api(TOWNER, "PATCH", `/platform/staff/${BIL}/roles`, { roles: ["BILLING_FINANCE"], reason: "FO-7s3a part 2 check: a Billing person" });
const TBILL = await signIn("sample-firm", "user-T");
const person = (n: string) => sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Client ${n}', 'Sample', 'fo7s3a2.${run}.${n.toLowerCase()}@example.org', 'seed:FO-7s3a2', now()) returning id`);
// C5 (CS-MV1): Client B is the subject of prospects owned by the Billing person and the Owner, not the Case Officer.
const PB = person("B");
let pn = 0;
const prospect = (who: string, owner: string) => sql(`set session_replication_role = replica; insert into fo_prospect (id, firm_id, number, lead_id, type, stage_id, subject_person_id, subject_company_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
    values (gen_random_uuid(), '${A}', 'P-${String(10000 + ((Date.now() + 7919 * ++pn) % 89999))}', gen_random_uuid(), 'INDIVIDUAL', gen_random_uuid(), '${who}', null, '${who}', '${staffOf(owner)}', 'seed:FO-7s3a2', now())`);
prospect(PB, "user-T"); prospect(PB, "user-R");
// INV-… of CAD 2,655.50 (AG-6-19's test figure, Sample): a Fee of 2,350.00 at 13 % HST.
const invoice = async (who: string) => {
  const d = await api(TOWNER, "POST", `${M}/invoices`, { personId: who, currency: "CAD" });
  await api(TOWNER, "POST", `${M}/invoices/${d.body?.id}/lines`, { kind: "FEE", description: `Work permit ${run}`, unitMinor: 235000, ratePpm: 130000 });
  await api(TOWNER, "POST", `${M}/invoices/${d.body?.id}/issue`);
  return d.body?.id as string;
};
const INV = await invoice(PB), INV2 = await invoice(PB);
const no = (id: string) => sql(`select number from money_invoice where id = '${id}'`);
ok("FO-7s3a p2 setup: two invoices of CAD 2,655.50 issued for Client B; user-T is a Billing person; trust Unanswered for the run",
  /^INV-/.test(no(INV)) && /^INV-/.test(no(INV2)) && role.status === 200 && sql(`select trust_answer from money_payment_settings where firm_id = '${A}'`) === "UNANSWERED", { role: role.status, answerBefore });
const pays = (id: string) => sql(`select count(*) from money_payment where invoice_id = '${id}'`);

// ------------------------------------------------------------------------------------------------ the browser
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce", acceptDownloads: true });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => void d.accept().catch(() => undefined));
  await autoConfirm(p, true);   // IR-15: "Discard …?" in the app's own dialog: yes
  return p;
};
const invoices = async (p: Page) => { await p.goto(`${BASE}/money/invoices`); await p.locator("[data-invoice-row], [data-empty], [data-invoices-refused]").first().waitFor({ timeout: 60_000 }); };
const payments = async (p: Page) => { await p.goto(`${BASE}/money/payments`); await p.locator("[data-payment-row], [data-empty], [data-payments-refused]").first().waitFor({ timeout: 60_000 }); };
const detail = async (p: Page, id: string) => { await p.goto(`${BASE}/money/invoices/${id}`); await p.locator("[data-invoice-number], [data-invoice-missing]").first().waitFor({ timeout: 60_000 }); };
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `fo7s3a2-${name}.png`), fullPage: true });
const serious = async (p: Page, scope = "main") => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).include(scope).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
  .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const reach = async (p: Page, target: Locator, max = 80) => {
  for (let i = 0; i < max; i++) { if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return; await p.keyboard.press("Tab"); }
  throw new Error("not reached by Tab");
};
const open = async (p: Page) => { await p.getByRole("button", { name: "Record payment…" }).click(); await p.locator("[data-pay-method]").waitFor(); };
const fill = async (p: Page, method: string, amount: string, reference = "") => {
  await p.locator("[data-pay-method]").selectOption(method); await p.locator("[data-pay-amount]").fill(amount); await p.locator("[data-pay-reference]").fill(reference);
};
const TRUST = /\btrust\b|\bdeposit\b|to move|received into/i;
const axeAll: string[] = [];
const intoOf = (inv: string) => sql(`select coalesce(string_agg(received_into::text, ',' order by received_at, id), '') from money_payment where invoice_id = '${inv}'`);

let failed = 0;
let restoreSeesAll: (() => void) | null = null;   // the firm's setting is put back whatever happens
try {
  // ---------------------------------------------------------------------------------------------- Q1: only the Owner is asked
  const pb = await tab(TBILL);
  await invoices(pb); const bInv = await pb.locator("main").innerText();
  await payments(pb); const bPay = await pb.locator("main").innerText();
  await detail(pb, INV); await open(pb); await pb.waitForTimeout(500);
  const bPanel = await pb.locator('[role="dialog"]').innerText();
  ok("FO-7s3a p2 Q1 pass: trust Unanswered: the Billing person sees no trust question and no trust word on Invoices, Payments or the Record payment panel (no \"Received into\")",
    (await pb.locator("[data-trust-question]").count()) === 0 && (await pb.locator("[data-pay-into-group]").count()) === 0 && ![bInv, bPay, bPanel].some((t) => TRUST.test(t)));
  ok("FO-7s3a p2 Q1 fail: the same scan catches a planted trust word", TRUST.test(`${bPanel} Received into: Trust account`));
  const qAsOther = await api(TBILL, "PUT", `${M}/trust/answer`, { answer: "YES" });
  ok("FO-7s3a p2 Q1 fail: a non-Owner answering through the API is refused (403) and the answer stays Unanswered",
    qAsOther.status === 403 && sql(`select trust_answer from money_payment_settings where firm_id = '${A}'`) === "UNANSWERED", { status: qAsOther.status });
  await pb.keyboard.press("Escape").catch(() => undefined);

  // ---------------------------------------------------------------------------------------------- Q2 (W0 by screens): the Owner's Yes
  const stale = await tab(TOWNER); await invoices(stale); await stale.locator("[data-trust-question]").waitFor({ timeout: 20_000 });   // break M2: a tab left open
  const po = await tab(TOWNER);
  await invoices(po);
  const q = po.locator("[data-trust-question]");
  await q.waitFor({ timeout: 20_000 });
  const qWords = await q.locator("h2, p").allInnerTexts();
  ok("FO-7s3a p2 Q2 pass: the Owner sees the question inline at the top of Money → Invoices, in AG-6-59 r2's words, with Yes and No, no regulator named",
    JSON.stringify(qWords) === JSON.stringify(QUESTION) && (await q.getByRole("button", { name: "Yes", exact: true }).count()) === 1 && (await q.getByRole("button", { name: "No", exact: true }).count()) === 1, qWords);
  ok("FO-7s3a p2 Q2 pass: before Yes the Owner's Money menu has no Trust", (await po.locator('nav[aria-label="Money"] [data-money-menu="Trust"]').count()) === 0);
  axeAll.push(...(await serious(po, "[data-trust-question]")).map((x) => `question-1440: ${x}`)); await shot(po, "question-1440");
  await reach(po, q.locator('[data-trust-answer="YES"]')); await po.keyboard.press("Enter");
  await po.locator('[data-trust-saved="YES"]').waitFor({ timeout: 15_000 });
  const saved = sql(`select trust_answer || ':' || coalesce(trust_answered_by, '') || ':' || (trust_answered_at is not null) from money_payment_settings where firm_id = '${A}'`);
  ok("FO-7s3a p2 Q2 pass (j_58 W0 by screens): Yes by keyboard; the database keeps YES, by the Owner, with when", saved === `YES:staff:${OWNER}:true`, saved);
  await po.locator('nav[aria-label="Money"] [data-money-menu="Trust"]').waitFor({ timeout: 15_000 });
  ok("FO-7s3a p2 Q2 pass: the Trust area appears in the Money menu once Yes", (await po.locator('nav[aria-label="Money"] [data-money-menu="Trust"]').count()) === 1);
  await stale.locator('[data-trust-answer="NO"]').click(); await stale.locator('[data-trust-saved]').waitFor({ timeout: 15_000 });
  ok("FO-7s3a p2 Q2 fail (break M2): a second Owner tab still showing the question, answered No after Yes elsewhere, changes nothing and says it was already answered",
    sql(`select trust_answer from money_payment_settings where firm_id = '${A}'`) === "YES" && (await stale.locator('[data-trust-saved="YES"]').innerText()).includes("answered elsewhere"), await stale.locator("[data-trust-saved]").innerText());
  await invoices(po); await payments(po); await po.waitForTimeout(500);
  ok("FO-7s3a p2 Q2 fail: answered once, the question is not asked again on Invoices or Payments", (await po.locator("[data-trust-question]").count()) === 0);
  const auditN = sql(`select count(*) from audit_event where action = 'trust_money.answered' and entity_key = '${A}'`);
  ok("FO-7s3a p2 Q2 pass: one audit line for the answer", Number(auditN) >= 1, { auditN });

  // ---------------------------------------------------------------------------------------------- R1 (W1 by screens): Received into
  await detail(pb, INV); await open(pb);
  const group = pb.locator("[data-pay-into-group]");
  await group.waitFor({ timeout: 15_000 });
  const legend = await group.locator("legend").innerText(), picks = await group.locator("label").allInnerTexts();
  const checked = await group.locator("input:checked").count();
  ok("FO-7s3a p2 R1 pass: trust Yes: the panel asks \"Received into: where did this money arrive?\" with Operating account and Trust account, neither picked",
    /^Received into: where did this money arrive\?$/.test(legend) && JSON.stringify(picks.map((x) => x.trim())) === JSON.stringify(["Operating account", "Trust account"]) && checked === 0, { legend, picks, checked });
  await fill(pb, "BANK_TRANSFER", "1,000.00", `TR-${run}`);
  await pb.locator("[data-pay-save]").click();
  await pb.locator("[data-pay-into-error]").waitFor({ timeout: 10_000 });
  const focusedInto = await pb.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute("data-pay-into"));
  ok("FO-7s3a p2 R1 fail: Record with no pick says so on the field, focuses it, and writes nothing", /Choose where the money arrived/.test(await pb.locator("[data-pay-into-error]").innerText()) && pays(INV) === "0" && focusedInto === "OPERATING", { focusedInto });
  axeAll.push(...(await serious(pb, '[role="dialog"]')).map((x) => `panel-error: ${x}`));
  // keyboard: arrow from Operating to Trust in the radio group
  await pb.keyboard.press("ArrowDown");
  ok("FO-7s3a p2 K: the pick is made by keyboard (arrow keys in the radio group)", (await pb.locator('[data-pay-into="TRUST"]').isChecked()));
  axeAll.push(...(await serious(pb, '[role="dialog"]')).map((x) => `panel-1440: ${x}`)); await shot(pb, "record-trust-1440");
  await reach(pb, pb.locator("[data-pay-save]")); await pb.keyboard.press("Enter");
  await pb.locator("[data-pay-done]").waitFor({ timeout: 20_000 });
  const tPay = sql(`select id from money_payment where invoice_id = '${INV}' and received_into = 'TRUST'`);
  const ent = sql(`select string_agg(kind::text || ':' || amount_minor, ',' order by seq) from money_trust_entry where payment_id = '${tPay}' or (invoice_id = '${INV}' and kind = 'WITHDRAWAL_TO_INVOICE')`);
  const tDone = { into: await pb.locator("[data-pay-received-into]").innerText(), applied: await pb.locator("[data-pay-trust-applied]").innerText(), bal: await pb.locator("[data-pay-trust-balance]").innerText(), inv: await pb.locator("[data-pay-invoice-status]").innerText() };
  ok("FO-7s3a p2 R1 pass (j_58 W1 by screens): Trust account records CAD 1,000.00 into TRUST with its DEPOSIT entry, paid to the invoice in the same step; the panel says so",
    intoOf(INV) === "TRUST" && ent === "DEPOSIT:100000,WITHDRAWAL_TO_INVOICE:-100000" && tDone.into === "Trust account" && tDone.applied === "CAD 1,000.00" && tDone.bal === "CAD 0.00" && tDone.inv === "Part paid · Balance due CAD 1,655.50", { ent, tDone });
  await shot(pb, "recorded-trust-1440");
  await pb.locator("[data-pay-close]").click(); await pb.locator('[role="dialog"]').waitFor({ state: "detached" });
  // operating, on the second invoice
  await detail(pb, INV2); await open(pb); await fill(pb, "WIRE", "250.00", `OP-${run}`);
  await pb.locator('[data-pay-into="OPERATING"]').check(); await pb.locator("[data-pay-save]").click();
  await pb.locator("[data-pay-done]").waitFor({ timeout: 20_000 });
  const opNoEntry = sql(`select count(*) from money_trust_entry e join money_payment p on p.id = e.payment_id where p.invoice_id = '${INV2}'`);
  ok("FO-7s3a p2 R1 pass (j_58 W1 by screens): Operating account records CAD 250.00 into OPERATING with no trust entry; the panel says Received into: Operating account",
    intoOf(INV2) === "OPERATING" && opNoEntry === "0" && (await pb.locator("[data-pay-received-into]").innerText()) === "Received into: Operating account", { into: intoOf(INV2), opNoEntry });
  await pb.locator("[data-pay-close]").click(); await pb.locator('[role="dialog"]').waitFor({ state: "detached" });

  // ---------------------------------------------------------------------------------------------- R5 (review I1): an unknown answer never records
  // The firm is at Yes, but the panel's read of the answer fails (500): no pick can be shown, so Record must refuse, never
  // send the payment without receivedInto (the API's default is operating).
  await pb.route("**/api/front-office/money/trust/answer", (r) => r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ detail: "Sample outage", code: "INTERNAL" }) }));
  await open(pb); await fill(pb, "BANK_TRANSFER", "100.00", `UK-${run}`);
  await pb.locator("[data-pay-settings-error]").waitFor({ timeout: 15_000 });
  const before5 = pays(INV2);
  await pb.locator("[data-pay-save]").click({ force: true, trial: false }).catch(() => undefined);   // a disabled button: the click may be refused, which is the point
  await pb.waitForTimeout(800);
  const errW = await pb.locator("[data-pay-settings-error]").innerText();
  ok("FO-7s3a p2 R5 fail: the firm at Yes but the answer read failing: Record is off, nothing is written, and the panel says why in words with no trust word",
    (await pb.locator("[data-pay-save]").isDisabled()) && pays(INV2) === before5 && /can't be recorded yet/.test(errW) && !TRUST.test(errW) && (await pb.locator("[data-pay-into-group]").count()) === 0, { errW, before5, now: pays(INV2) });
  await pb.unroute("**/api/front-office/money/trust/answer");
  await pb.locator("[data-pay-settings-retry]").click();
  await pb.locator("[data-pay-into-group]").waitFor({ timeout: 15_000 });
  ok("FO-7s3a p2 R5 pass: Try again reads the answer, the pick appears, and Record is on again", !(await pb.locator("[data-pay-save]").isDisabled()) && (await pb.locator("[data-pay-settings-error]").count()) === 0);
  await pb.locator('[role="dialog"]').getByRole("button", { name: "Close", exact: true }).last().click(); await pb.locator('[role="dialog"]').waitFor({ state: "detached", timeout: 5_000 });

  // ---------------------------------------------------------------------------------------------- R2: card terminal is operating only
  await open(pb); await pb.locator("[data-pay-method]").selectOption("CARD_TERMINAL");
  const trustOff = await pb.locator('[data-pay-into="TRUST"]').isDisabled(), opOn = await pb.locator('[data-pay-into="OPERATING"]').isChecked();
  // break n1: Trust picked, then Card terminal, then back: the Trust pick is not brought back unasked
  await pb.locator("[data-pay-method]").selectOption("WIRE"); await pb.locator('[data-pay-into="TRUST"]').check(); await pb.locator("[data-pay-method]").selectOption("CARD_TERMINAL"); await pb.locator("[data-pay-method]").selectOption("WIRE");
  const backPick = await pb.locator("[data-pay-into-group] input:checked").count();
  ok("FO-7s3a p2 R2 fail (break n1): Trust account, then Card terminal, then Wire again: nothing is picked, the person chooses again", backPick === 0, { backPick });
  await pb.locator("[data-pay-method]").selectOption("CARD_TERMINAL");
  ok("FO-7s3a p2 R2 pass: a card terminal payment shows Operating account picked and Trust account not offered, with the reason in words",
    trustOff && opOn && /card terminal payment goes to the operating account only/.test(await pb.locator("[data-pay-into-group]").innerText()), { trustOff, opOn });
  const cardTrust = await api(TBILL, "POST", `${M}/invoices/${INV2}/payments`, { method: "CARD_TERMINAL", amountMinor: 100, currency: "CAD", receivedInto: "TRUST", idempotencyKey: `fo7s3a2-${run}-card` });
  ok("FO-7s3a p2 R2 fail: the same payment sent into trust through the API is refused in words and nothing is written",
    [400, 422].includes(cardTrust.status) && /operating account only/.test(cardTrust.text) && pays(INV2) === "1", { status: cardTrust.status });

  // ---------------------------------------------------------------------------------------------- R3: a cheque into trust asks first
  await pb.locator("[data-pay-method]").selectOption("CHEQUE"); await pb.locator("[data-pay-amount]").fill("100.00"); await pb.locator('[data-pay-into="TRUST"]').check();
  await pb.locator("[data-pay-save]").click(); await pb.locator("[data-pay-ask]").waitFor({ timeout: 15_000 });
  const askW = await pb.locator("[data-pay-ask]").innerText();
  ok("FO-7s3a p2 R3 fail: a cheque into trust is not recorded at once: the API's question is shown in its words, nothing written yet",
    (await pb.locator("[data-pay-ask]").getAttribute("data-pay-ask")) === "UNCLEARED" && /not cleared/.test(askW) && pays(INV2) === "1", askW);
  await pb.locator("[data-pay-anyway]").click(); await pb.locator("[data-pay-done]").waitFor({ timeout: 20_000 });
  ok("FO-7s3a p2 R3 pass: Record anyway records it once, into TRUST, Not yet cleared", intoOf(INV2) === "OPERATING,TRUST" && (await pb.locator("[data-pay-uncleared]").count()) === 1, intoOf(INV2));
  await pb.locator("[data-pay-close]").click(); await pb.locator('[role="dialog"]').waitFor({ state: "detached" });

  // ---------------------------------------------------------------------------------------------- R4: extra into trust stays in trust
  await detail(pb, INV); await open(pb); await fill(pb, "E_TRANSFER", "1,855.50", `EX-${run}`); await pb.locator('[data-pay-into="TRUST"]').check();
  await pb.locator("[data-pay-save]").click(); await pb.locator("[data-pay-done]").waitFor({ timeout: 20_000 });
  const exW = await pb.locator("[data-pay-extra]").innerText();
  const heldB = sql(`select balance_after_minor from money_trust_entry where firm_id = '${A}' and person_id = '${PB}' and currency = 'CAD' order by seq desc limit 1`);
  ok("FO-7s3a p2 R4 pass: CAD 1,855.50 into trust on CAD 1,655.50 due pays the invoice and the CAD 200.00 extra stays in Client B's trust balance (CAD 200.00 after: each earlier trust payment was paid out to its invoice)",
    /^CAD 200\.00 extra/.test(exW) && /stays in Client B Sample's trust balance/.test(exW) && (await pb.locator("[data-pay-trust-balance]").innerText()) === "CAD 200.00" && heldB === "20000", { exW, heldB });
  ok("FO-7s3a p2 R4 fail: no Keep as credit (or any choice) for money held in trust", (await pb.locator("[data-pay-keep]").count()) === 0);
  await pb.locator("[data-pay-close]").click(); await pb.locator('[role="dialog"]').waitFor({ state: "detached" });

  // ---------------------------------------------------------------------------------------------- D1: payment detail and receipt
  await pb.goto(`${BASE}/money/payments/${tPay}`); await pb.locator("[data-payment-receipt]").waitFor({ timeout: 30_000 });
  const rNo = sql(`select number from money_receipt where payment_id = '${tPay}'`);
  ok("FO-7s3a p2 D1 pass: the trust payment's page says Received into Trust account and its receipt number",
    (await pb.locator('[data-fact="received-into"]').innerText()) === "Trust account" && (await pb.locator('[data-fact="receipt"]').innerText()) === rNo);
  axeAll.push(...(await serious(pb)).map((x) => `detail-1440: ${x}`)); await shot(pb, "payment-trust-1440");
  const dl = pb.waitForEvent("download", { timeout: 20_000 });
  await reach(pb, pb.locator('[data-action="DOWNLOAD_RECEIPT"]')); await pb.keyboard.press("Enter");
  const file = await dl, bytes = readFileSync(await file.path());
  ok("FO-7s3a p2 D1 pass: Download receipt (keyboard) saves the receipt as a PDF named by its number", file.suggestedFilename() === `${rNo}.pdf` && bytes.subarray(0, 5).toString() === "%PDF-", { name: file.suggestedFilename(), head: bytes.subarray(0, 5).toString() });
  // C5 as part 1's DW10: with the firm's "everyone sees all" setting off, the Case Officer owns no prospect of Client B.
  const seesAll = (on: boolean) => sql(`delete from platform_firm_setting where firm_id = '${A}' and key = 'platform.everyone_sees_all'; insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${A}', 'platform.everyone_sees_all', '${on}'::jsonb, 'seed:FO-7s3a2')`);
  const sBefore = sql(`select coalesce((select value::text from platform_firm_setting where firm_id = '${A}' and key = 'platform.everyone_sees_all'), 'none')`);
  restoreSeesAll = () => { if (sBefore === "none") sql(`delete from platform_firm_setting where firm_id = '${A}' and key = 'platform.everyone_sees_all'`); else seesAll(sBefore === "true"); };
  seesAll(false);
  const pc = await tab(TOFF);
  await pc.goto(`${BASE}/money/payments/${tPay}`); await pc.locator("[data-payment-missing], [data-payment-receipt]").first().waitFor({ timeout: 30_000 });
  const offPdf = await api(TOFF, "GET", `${M}/invoices/${INV}/payments/${tPay}/receipt.pdf`);
  ok("FO-7s3a p2 D1 fail: a Case Officer who cannot see Client B gets \"Payment not found\", no Download receipt, and the receipt address answers 404",
    (await pc.locator("[data-payment-missing]").count()) === 1 && (await pc.locator('[data-action="DOWNLOAD_RECEIPT"]').count()) === 0 && offPdf.status === 404, { pdf: offPdf.status });
  restoreSeesAll(); restoreSeesAll = null;
  await payments(pb);
  ok("FO-7s3a p2 D1 pass: Money → Payments now shows a Received into column (trust shows)", /Received into/i.test(await pb.locator("main").innerText()));

  // ---------------------------------------------------------------------------------------------- K: 390 px, axe
  const pw = await tab(TBILL, 390);
  await detail(pw, INV2); await open(pw); await pw.locator("[data-pay-into-group]").waitFor({ timeout: 15_000 });
  const s1 = await sideways(pw); axeAll.push(...(await serious(pw, '[role="dialog"]')).map((x) => `panel-390: ${x}`)); await shot(pw, "record-trust-390");
  await pw.goto(`${BASE}/money/payments/${tPay}`); await pw.locator("[data-payment-receipt]").waitFor();
  const s2 = await sideways(pw); axeAll.push(...(await serious(pw)).map((x) => `detail-390: ${x}`)); await shot(pw, "payment-trust-390");
  // the question at 390, answered No this time: the answer is put back to Unanswered for one look (AG-6-59 r6: No with money
  // held keeps trust screens visible, but no new money is taken into trust, so Record payment no longer asks "Received into")
  sql(`set session_replication_role = replica; update money_payment_settings set trust_answer = 'UNANSWERED', trust_answered_by = null, trust_answered_at = null where firm_id = '${A}'`);
  const pq = await tab(TOWNER, 390); await invoices(pq); await pq.locator("[data-trust-question]").waitFor({ timeout: 20_000 });
  const s3 = await sideways(pq); axeAll.push(...(await serious(pq, "[data-trust-question]")).map((x) => `question-390: ${x}`)); await shot(pq, "question-390");
  await pq.locator('[data-trust-answer="NO"]').click(); await pq.locator('[data-trust-saved="NO"]').waitFor({ timeout: 15_000 });
  const noWords = await pq.locator('[data-trust-saved="NO"]').innerText();
  await detail(pq, INV2); await open(pq); await pq.waitForTimeout(800);
  ok("FO-7s3a p2 Q3 pass: the Owner answers No with money held: saved, the API's words that the money stays (AG-6-59 r6, break M2), and the panel asks no \"Received into\" (the payment goes to operating)",
    sql(`select trust_answer from money_payment_settings where firm_id = '${A}'`) === "NO" && /Your firm bills after the work\./.test(noWords) && /CAD [\d,]+\.\d\d is held for \d+ cases?\..* Trust screens stay visible until it is settled\./.test(noWords)
    && (await pq.locator("[data-pay-into-group]").count()) === 0, noWords);
  ok("FO-7s3a p2 K pass: at 390 px the panel with Received into, the payment's page and the question have no sideways scroll", !s1 && !s2 && !s3, { s1, s2, s3 });
  ok("FO-7s3a p2 K pass: axe-core finds 0 serious or critical (WCAG 2.2 A/AA) on the question, the panel and the payment's page at 1440 and 390 px", axeAll.length === 0, axeAll);
  await pw.evaluate(() => { const i = document.createElement("input"); document.querySelector("main")?.appendChild(i); });
  ok("FO-7s3a p2 K fail: the same axe run finds an unlabelled field we add", (await serious(pw)).some((x) => x.startsWith("label")));
  ok("FO-7s3a p2: no page error in any tab", errs.length === 0, errs);
} catch (e) { failed++; ok(`FO-7s3a p2: the walk stopped: ${(e as Error).message.split("\n")[0]}`, false, process.env.DEBUG ? await Promise.all(browser.contexts().flatMap((c) => c.pages()).map((p, i) => p.screenshot({ path: `${process.env.DEBUG}/fail-${i}.png`, fullPage: true }).then(() => i).catch(() => -1))) : undefined); }
finally {
  restoreSeesAll?.();
  if (answerBefore !== "UNANSWERED") sql(`set session_replication_role = replica; update money_payment_settings set trust_answer = '${answerBefore}', trust_answered_by = ${byBefore ? `'${byBefore.replace(/'/g, "''")}'` : "null"}, trust_answered_at = ${atBefore ? `'${atBefore}'` : "null"} where firm_id = '${A}'`);
  else sql(`set session_replication_role = replica; update money_payment_settings set trust_answer = 'UNANSWERED', trust_answered_by = null, trust_answered_at = null where firm_id = '${A}'`);
  await api(TOWNER, "PATCH", `/platform/staff/${BIL}/roles`, { roles: ["CASE_MANAGER"], reason: "FO-7s3a part 2 check: put user-T back" });
  await browser.close();
}
process.exit(summary() || failed ? 1 : 0);
