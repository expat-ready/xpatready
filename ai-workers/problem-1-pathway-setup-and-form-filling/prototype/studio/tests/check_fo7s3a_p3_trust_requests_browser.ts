// FO-7s3a part 3 (R1.58 j_58 W1's trust deposit by screens; concept-trust.md walk steps 3-4, (e) "Actions"; AG-6-62, AG-6-63
// r1, r7, AG-6-71 r4; P-567 (3); BR-5): trust requests and Record trust deposit, plus the round-2 fixes on Record payment,
// walked in a browser on an isolated copy (never :4400) against FO-7t's real routes, with the database read underneath.
// Each line a pass and a fail:
//   D1 (W1 by screens) from a client's Money page, Record trust deposit: offline methods only (no Card, no Card terminal);
//      e-Transfer CAD 1,000.00 is one TRUST payment, its DEPOSIT entry and a TRUST receipt R-…, named on the panel;
//   D2 (one per opening) two fast clicks of Record give one deposit; D3 a duplicate reference asks, Record anyway records;
//   Q1 New trust request: no purpose is refused on the field and writes nothing; CAD 1,130.00 is sent as DR-… with the
//      email words, never a card or pay link; its page says Sent;
//   Q2 Record trust deposit on the request: amount prefilled, currency fixed; the request is then Paid and Cancel is gone;
//   Q3 Cancel needs a reason; then Cancelled, and no Record trust deposit on it; Q4 trust details empty → saved unsent;
//   Q5 answer No with money held: the trust section stays, New trust request and Record trust deposit are gone;
//   Q6 (C5) a Case Officer who cannot see the client gets "Trust request not found";
//   P  Record payment, round 2: m5 (No → Yes while open asks where the money arrived, nothing written), m7 (key already used
//      after no answer: a warning, never "Not recorded"), n2 (the pick stays during a re-read), N3 (no answer and a failed
//      answer read: Record still resends, no "Not ready" notice);
//   K  keyboard, axe-core 0 serious on the page, the dialog, the panel and the request page, 1440 and 390 px no sideways scroll.
// Sample firm and Sample figures only; re-runnable; the firm's trust answer and trust details are set for the run and put
// back. US$0, no model call; live AI off. Legal readings Unconfirmed: no counsel. Run from prototype/:
//   zsh studio/tools/isolated.sh fo7s3a3 4754 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_fo7s3a_p3_trust_requests_browser.ts 4754 xr_studio_fo7s3a3
import { mkdirSync } from "node:fs";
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

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4754), process.argv[3] ?? "xr_studio_fo7s3a3"];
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

// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "GET", "/platform/me");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirmsFrontOffice(db); await db.$disconnect();
const A = sql(`select id from platform_firm where key = 'sample-firm'`), run = Date.now().toString(36).slice(-5);
if (sql(`select count(*) from money_payment_settings where firm_id = '${A}'`) === "0") sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${A}', 'seed:FO-7s3a3', now())`);
sql(`update money_payment_settings set tax_registered = true, tax_number = coalesce(tax_number, '123456789RT0001 (Sample)') where firm_id = '${A}'`);
const before = { answer: sql(`select trust_answer from money_payment_settings where firm_id = '${A}'`), by: sql(`select coalesce(trust_answered_by, '') from money_payment_settings where firm_id = '${A}'`),
  at: sql(`select coalesce(trust_answered_at::text, '') from money_payment_settings where firm_id = '${A}'`), details: sql(`select coalesce(trust_details, '') from money_payment_settings where firm_id = '${A}'`) };
const q = (v: string) => (v ? `'${v.replace(/'/g, "''")}'` : "null");
const setAnswer = (a: "YES" | "NO" | "UNANSWERED") => sql(`set session_replication_role = replica; update money_payment_settings set trust_answer = '${a}', trust_answered_by = ${a === "UNANSWERED" ? "null" : "'seed:FO-7s3a3'"}, trust_answered_at = ${a === "UNANSWERED" ? "null" : "now()"} where firm_id = '${A}'`);
const DETAILS = "Trust account (Sample): transit 00011, institution 001, account 1234567";
const setDetails = (d: string) => sql(`update money_payment_settings set trust_details = ${q(d)} where firm_id = '${A}'`);
setAnswer("YES"); setDetails(DETAILS);
const TOWNER = await signIn("sample-firm", "user-R"), TOFF = await signIn("sample-firm", "user-O");
const staffOf = (actor: string) => sql(`select id from platform_staff where actor_id = '${actor}' and firm_id = '${A}'`);
const BIL = staffOf("user-T");
const role = await api(TOWNER, "PATCH", `/platform/staff/${BIL}/roles`, { roles: ["BILLING_FINANCE"], reason: "FO-7s3a part 3 check: a Billing person" });
const TBILL = await signIn("sample-firm", "user-T");
const person = (n: string) => sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Client ${n}', 'Sample', 'fo7s3a3.${run}.${n.toLowerCase()}@example.org', 'seed:FO-7s3a3', now()) returning id`);
const PB = person("B");
let pn = 0;
const prospect = (who: string, owner: string) => sql(`set session_replication_role = replica; insert into fo_prospect (id, firm_id, number, lead_id, type, stage_id, subject_person_id, subject_company_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
    values (gen_random_uuid(), '${A}', 'P-${String(10000 + ((Date.now() + 7919 * ++pn) % 89999))}', gen_random_uuid(), 'INDIVIDUAL', gen_random_uuid(), '${who}', null, '${who}', '${staffOf(owner)}', 'seed:FO-7s3a3', now())`);
prospect(PB, "user-T"); prospect(PB, "user-R");
const invoice = async (who: string) => {
  const d = await api(TOWNER, "POST", `${M}/invoices`, { personId: who, currency: "CAD" });
  await api(TOWNER, "POST", `${M}/invoices/${d.body?.id}/lines`, { kind: "FEE", description: `Work permit ${run}`, unitMinor: 235000, ratePpm: 130000 });
  await api(TOWNER, "POST", `${M}/invoices/${d.body?.id}/issue`);
  return d.body?.id as string;
};
const INV = await invoice(PB);
ok("FO-7s3a p3 setup: Client B with an issued invoice; user-T is a Billing person; trust Yes with trust details, for the run", role.status === 200 && /^INV-/.test(sql(`select number from money_invoice where id = '${INV}'`)));
const deposits = () => Number(sql(`select count(*) from money_payment p join money_trust_entry e on e.payment_id = p.id where p.firm_id = '${A}' and e.person_id = '${PB}' and p.received_into = 'TRUST' and e.kind = 'DEPOSIT'`));
const pays = (id: string) => sql(`select count(*) from money_payment where invoice_id = '${id}'`);

// ------------------------------------------------------------------------------------------------ the browser
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => void d.accept().catch(() => undefined));
  await autoConfirm(p, true);   // IR-15: "Discard …?" in the app's own dialog: yes
  return p;
};
const partyPage = async (p: Page) => { await p.goto(`${BASE}/money/parties/person/${PB}`); await p.locator("[data-party-money], [data-party-missing]").first().waitFor({ timeout: 60_000 }); };
const detail = async (p: Page, id: string) => { await p.goto(`${BASE}/money/invoices/${id}`); await p.locator("[data-invoice-number], [data-invoice-missing]").first().waitFor({ timeout: 60_000 }); };
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `fo7s3a3-${name}.png`), fullPage: true });
const serious = async (p: Page, scope = "main") => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).include(scope).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
  .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const reach = async (p: Page, target: Locator, max = 80) => {
  for (let i = 0; i < max; i++) { if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return; await p.keyboard.press("Tab"); }
  throw new Error("not reached by Tab");
};
const dialog = (p: Page) => p.locator('[role="dialog"]');
const closeDialog = async (p: Page) => { await dialog(p).getByRole("button", { name: /^(Close|Done)$/ }).last().click(); await dialog(p).waitFor({ state: "detached", timeout: 5_000 }); };
const axeAll: string[] = [];

let failed = 0;
try {
  // ---------------------------------------------------------------------------------------------- D1-D3: Record trust deposit
  const pb = await tab(TBILL);
  await partyPage(pb);
  const recOpen = pb.locator("[data-record-deposit]");
  await recOpen.waitFor({ timeout: 20_000 });
  await reach(pb, recOpen); await pb.keyboard.press("Enter"); await pb.locator("[data-dep-method]").waitFor();
  const methods = (await pb.locator("[data-dep-method] option").allInnerTexts()).slice(1);
  ok("FO-7s3a p3 D1 pass: Record trust deposit lists the offline methods (Bank transfer, Wire, Cheque, Cash, e-Transfer, Other)", JSON.stringify(methods) === JSON.stringify(["Bank transfer", "Wire", "Cheque", "Cash", "e-Transfer", "Other"]), methods);
  ok("FO-7s3a p3 D1 fail: no Card and no Card terminal is offered for trust (P-567 (3))", !methods.some((m) => /card/i.test(m)));
  await reach(pb, pb.locator("[data-dep-method]")); await pb.keyboard.type("e-Transfer");
  await reach(pb, pb.locator("[data-dep-amount]")); await pb.keyboard.type("1,000.00");
  await reach(pb, pb.locator("[data-dep-reference]")); await pb.keyboard.type(`ET-${run}`);
  axeAll.push(...(await serious(pb, '[role="dialog"]')).map((x) => `deposit-panel: ${x}`)); await shot(pb, "deposit-1440");
  const d0 = deposits();
  await pb.locator("[data-dep-save]").dblclick();   // D2: two fast clicks in one opening
  await pb.locator("[data-dep-done]").waitFor({ timeout: 20_000 });
  const rLine = await pb.locator("[data-dep-receipt]").innerText();
  const rec = sql(`select r.number || ' ' || r.kind || ' ' || p.amount_minor || ' ' || p.method from money_receipt r join money_trust_entry e on e.id = r.trust_entry_id join money_payment p on p.id = e.payment_id where p.reference = 'ET-${run}'`).split(" ");
  ok("FO-7s3a p3 D1 pass (j_58 W1 by screens): e-Transfer CAD 1,000.00 is one TRUST payment with its DEPOSIT entry and a TRUST receipt, named on the panel",
    deposits() === d0 + 1 && rec[1] === "TRUST" && rec[2] === "100000" && rec[3] === "E_TRANSFER" && rLine.startsWith(`${rec[0]} (trust receipt) recorded`), { rLine, rec });
  ok("FO-7s3a p3 D2 fail: the two fast clicks wrote one deposit, not two", deposits() === d0 + 1, { before: d0, now: deposits() });
  await closeDialog(pb);
  await recOpen.click(); await pb.locator("[data-dep-method]").selectOption("WIRE"); await pb.locator("[data-dep-amount]").fill("5.00"); await pb.locator("[data-dep-reference]").fill(`ET-${run}`);
  await pb.locator("[data-dep-save]").click(); await pb.locator("[data-dep-ask]").waitFor({ timeout: 15_000 });
  ok("FO-7s3a p3 D3 fail: the same reference again asks in the API's words and writes nothing yet", /already recorded/.test(await pb.locator("[data-dep-ask]").innerText()) && deposits() === d0 + 1);
  await pb.locator("[data-dep-anyway]").click(); await pb.locator("[data-dep-done]").waitFor({ timeout: 15_000 });
  ok("FO-7s3a p3 D3 pass: Record anyway records it once", deposits() === d0 + 2);
  await closeDialog(pb);

  // ---------------------------------------------------------------------------------------------- Q1-Q3: trust requests
  const reqs = () => Number(sql(`select count(*) from money_trust_request where firm_id = '${A}' and person_id = '${PB}'`));
  await pb.locator("[data-new-request]").click(); await pb.locator("[data-request-amount]").waitFor();
  await pb.locator("[data-request-amount]").fill("1,130.00");
  const r0 = reqs();
  await pb.locator("[data-request-send]").click(); await pb.waitForTimeout(500);
  ok("FO-7s3a p3 Q1 fail: no purpose is refused on its field, focused, and nothing is written",
    (await pb.locator("[data-request-purpose]").getAttribute("aria-invalid")) === "true" && reqs() === r0 && (await pb.evaluate(() => document.activeElement?.hasAttribute("data-request-purpose"))) === true);
  await pb.locator("[data-request-purpose]").fill(`Deposit for the work permit application ${run}`);
  const dlgText = await dialog(pb).innerText();
  axeAll.push(...(await serious(pb, '[role="dialog"]')).map((x) => `request-dialog: ${x}`)); await shot(pb, "request-1440");
  await pb.locator("[data-request-send]").click(); await pb.locator("[data-request-done]").waitFor({ timeout: 20_000 });
  const reqRow = sql(`select id || ' ' || coalesce(number, '-') || ' ' || amount_minor || ' ' || (sent_at is not null) from money_trust_request where firm_id = '${A}' and person_id = '${PB}' order by created_at desc limit 1`).split(" ");
  const doneW = await pb.locator("[data-request-done]").innerText();
  ok("FO-7s3a p3 Q1 pass: CAD 1,130.00 is sent as DR-…, with the email words; the dialog offers no card or pay link",
    reqs() === r0 + 1 && /^DR-/.test(reqRow[1]) && reqRow[2] === "113000" && reqRow[3] === "true" && /CAD 1,130\.00 requested · (Emailed to Client B Sample with your trust account's details|No email address on file|The email could not be sent now)/.test(doneW) && !/card|pay link/i.test(dlgText.replace(/there is no card or pay link/i, "")), { doneW, reqRow });
  await pb.locator("[data-request-open]").click(); await pb.locator("[data-request-number]").waitFor({ timeout: 20_000 });
  await pb.locator("[data-request-party]").getByText("Client B Sample", { exact: true }).waitFor({ timeout: 15_000 });   // the client's name is read after the request
  ok("FO-7s3a p3 Q1 pass: the request's page says its number, Sent, CAD 1,130.00 and Client B", (await pb.locator("[data-request-number]").innerText()) === reqRow[1] && (await pb.locator("[data-request-status]").innerText()) === "Sent"
    && (await pb.locator('[data-fact="amount"]').innerText()) === "CAD 1,130.00" && (await pb.locator("[data-request-party]").innerText()) === "Client B Sample",
    { number: await pb.locator("[data-request-number]").innerText(), status: await pb.locator("[data-request-status]").innerText(), party: await pb.locator("[data-request-party]").innerText().catch(() => "") });
  axeAll.push(...(await serious(pb)).map((x) => `request-page: ${x}`)); await shot(pb, "request-page-1440");
  // Q2: a deposit on the request
  await reach(pb, pb.locator('[data-action="RECORD_DEPOSIT"]')); await pb.keyboard.press("Enter"); await pb.locator("[data-dep-method]").waitFor();
  const pre = await pb.locator("[data-dep-amount]").inputValue(), hasCur = await pb.locator("[data-dep-currency]").count();
  ok("FO-7s3a p3 Q2 pass: on the request the amount is prefilled with what is open (1130.00) and the currency is the request's (no choice)", pre === "1130.00" && hasCur === 0, { pre, hasCur });
  await pb.locator("[data-dep-method]").selectOption("BANK_TRANSFER"); await pb.locator("[data-dep-save]").click(); await pb.locator("[data-dep-done]").waitFor({ timeout: 20_000 });
  // the page behind reads the request again (now Paid): the panel keeps its answer, never a blank form to record again
  await pb.locator("[data-request-status]").getByText("Paid", { exact: true }).waitFor({ timeout: 15_000 }); await pb.waitForTimeout(500);
  ok("FO-7s3a p3 Q2 fail: once the request turns Paid behind the panel, the panel still shows its receipt, not a blank form",
    (await pb.locator("[data-dep-done]").count()) === 1 && (await pb.locator("[data-dep-method]").count()) === 0);
  await closeDialog(pb);
  ok("FO-7s3a p3 Q2 pass: the request is Paid, CAD 1,130.00 paid into trust, the deposit names the request", (await pb.locator('[data-fact="paid"]').innerText()) === "CAD 1,130.00"
    && sql(`select count(*) from money_payment where trust_request_id = '${reqRow[0]}' and received_into = 'TRUST'`) === "1");
  ok("FO-7s3a p3 Q2 fail: a paid request offers no Cancel and no second Record trust deposit (break n2)", (await pb.locator('[data-action="CANCEL_REQUEST"]').count()) === 0 && (await pb.locator('[data-action="RECORD_DEPOSIT"]').count()) === 0);
  // Q3: cancel a second request
  const r2 = await api(TBILL, "POST", `${M}/trust/requests`, { personId: PB, amountMinor: 50000, currency: "CAD", purpose: `Second deposit ${run}` });
  await pb.goto(`${BASE}/money/trust/requests/${r2.body?.id}`); await pb.locator("[data-request-number]").waitFor({ timeout: 20_000 });
  await pb.locator('[data-action="CANCEL_REQUEST"]').click(); await pb.locator("[data-cancel-reason]").waitFor();
  await pb.locator("[data-cancel-submit]").click(); await pb.waitForTimeout(400);
  ok("FO-7s3a p3 Q3 fail: Cancel with no reason is refused on the field and changes nothing",
    (await pb.locator("[data-cancel-reason]").getAttribute("aria-invalid")) === "true" && sql(`select cancelled_at is null from money_trust_request where id = '${r2.body?.id}'`) === "t");
  await pb.locator("[data-cancel-reason]").fill("The client paid by another route (Sample)"); await pb.locator("[data-cancel-submit]").click();
  await pb.locator("[data-request-status]").getByText("Cancelled", { exact: true }).waitFor({ timeout: 15_000 });
  await pb.waitForTimeout(300);
  ok("FO-7s3a p3 Q3 pass (break m3): after the cancel, focus is on the saved notice, not lost to the page", await pb.evaluate(() => !!document.activeElement?.querySelector("[data-request-said]")));
  ok("FO-7s3a p3 Q3 pass: with a reason the request is Cancelled, keeps its number, and offers no Record trust deposit or Cancel",
    sql(`select cancel_reason from money_trust_request where id = '${r2.body?.id}'`) === "The client paid by another route (Sample)" && (await pb.locator('[data-action="RECORD_DEPOSIT"]').count()) === 0 && (await pb.locator('[data-action="CANCEL_REQUEST"]').count()) === 0);
  // Q4: no trust details → saved unsent
  setDetails("");
  await partyPage(pb); await pb.locator("[data-new-request]").click(); await pb.locator("[data-request-amount]").fill("10.00"); await pb.locator("[data-request-purpose]").fill(`Unsent ${run}`);
  await pb.locator("[data-request-send]").click(); await pb.locator("[data-request-done]").waitFor({ timeout: 20_000 });
  const unsentW = await pb.locator("[data-request-done]").innerText();
  ok("FO-7s3a p3 Q4 pass: with the trust details empty the request is saved, not sent, in the API's words, and has no number",
    /Add your trust payment details/.test(unsentW) && sql(`select coalesce(number, '-') || (sent_at is null) from money_trust_request where firm_id = '${A}' and purpose = 'Unsent ${run}'`) === "-true", unsentW);
  setDetails(DETAILS);
  const unsentId = sql(`select id from money_trust_request where firm_id = '${A}' and purpose = 'Unsent ${run}'`);
  await pb.goto(`${BASE}/money/trust/requests/${unsentId}`); await pb.locator("[data-request-status]").getByText("Waiting", { exact: true }).waitFor({ timeout: 20_000 });
  ok("FO-7s3a p3 Q4 fail (break m2): an unsent request offers no Record trust deposit (the API would refuse it)", (await pb.locator('[data-action="RECORD_DEPOSIT"]').count()) === 0);
  // break M2: money lands while the Cancel dialog is open: the request is read again and not cancelled
  const r3 = await api(TBILL, "POST", `${M}/trust/requests`, { personId: PB, amountMinor: 30000, currency: "CAD", purpose: `Third deposit ${run}` });
  await pb.goto(`${BASE}/money/trust/requests/${r3.body?.id}`); await pb.locator('[data-action="CANCEL_REQUEST"]').waitFor({ timeout: 20_000 });
  await pb.locator('[data-action="CANCEL_REQUEST"]').click(); await pb.locator("[data-cancel-reason]").fill("Not needed (Sample)");
  const landed = await api(TBILL, "POST", `${M}/trust/deposits`, { personId: PB, trustRequestId: r3.body?.id, currency: "CAD", amountMinor: 20000, method: "WIRE", reference: `M2-${run}`, idempotencyKey: `fo7s3a3-${run}-m2` });
  await pb.locator("[data-cancel-submit]").click(); await pb.locator("[data-cancel-error]").waitFor({ timeout: 15_000 });
  ok("FO-7s3a p3 Q3 fail (break M2): CAD 200.00 paid on it while the Cancel dialog was open: not cancelled, said in words",
    landed.status === 201 && /CAD 200\.00 has been paid on DR-\d+, so it is not cancelled/.test(await pb.locator("[data-cancel-error]").innerText()) && sql(`select cancelled_at is null from money_trust_request where id = '${r3.body?.id}'`) === "t");
  await pb.keyboard.press("Escape");
  // break m1: the answer turns No while Record trust deposit is open on the client's page: the panel stays and says why
  await partyPage(pb); await pb.locator("[data-record-deposit]").click(); await pb.locator("[data-dep-method]").waitFor();
  await pb.locator("[data-dep-method]").selectOption("WIRE"); await pb.locator("[data-dep-amount]").fill("7.00");
  setAnswer("NO"); const dm1 = deposits();
  await pb.locator("[data-dep-save]").click(); await pb.locator("[data-dep-problem]").waitFor({ timeout: 15_000 });
  ok("FO-7s3a p3 D1 fail (break m1): the answer turned No while the deposit panel was open: the panel stays, shows the API's refusal, nothing written",
    (await dialog(pb).count()) === 1 && /trust/i.test(await pb.locator("[data-dep-problem]").innerText()) && deposits() === dm1, await pb.locator("[data-dep-problem]").innerText());
  setAnswer("YES"); await closeDialog(pb);
  // Q5: No with money held
  setAnswer("NO");
  await partyPage(pb); await pb.locator("[data-trust-section]").waitFor({ timeout: 20_000 }); await pb.waitForTimeout(800);
  ok("FO-7s3a p3 Q5 fail: answer No with money held: the trust section stays, but New trust request and Record trust deposit are gone",
    (await pb.locator("[data-trust-section]").count()) === 1 && (await pb.locator("[data-new-request], [data-record-deposit]").count()) === 0);
  setAnswer("YES");
  // Q6: C5
  const po = await tab(TOFF);
  const seesAllBefore = sql(`select coalesce((select value::text from platform_firm_setting where firm_id = '${A}' and key = 'platform.everyone_sees_all'), 'none')`);
  sql(`delete from platform_firm_setting where firm_id = '${A}' and key = 'platform.everyone_sees_all'; insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${A}', 'platform.everyone_sees_all', 'false'::jsonb, 'seed:FO-7s3a3')`);
  await po.goto(`${BASE}/money/trust/requests/${reqRow[0]}`); await po.locator("[data-request-missing], [data-request-number]").first().waitFor({ timeout: 30_000 });
  const offText = await po.locator("main").innerText();
  sql(`delete from platform_firm_setting where firm_id = '${A}' and key = 'platform.everyone_sees_all'`);
  if (seesAllBefore !== "none") sql(`insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${A}', 'platform.everyone_sees_all', '${seesAllBefore}'::jsonb, 'seed:FO-7s3a3')`);
  ok("FO-7s3a p3 Q6 fail: a Case Officer who cannot see Client B gets \"Trust request not found\", no amount", (await po.locator("[data-request-missing]").count()) === 1 && !/CAD/.test(offText));

  // ---------------------------------------------------------------------------------------------- P: Record payment, round 2
  // m5: No → Yes while the panel is open
  setAnswer("NO");
  await detail(pb, INV); await pb.getByRole("button", { name: "Record payment…" }).click(); await pb.locator("[data-pay-method]").waitFor(); await pb.waitForTimeout(800);
  const noGroup = await pb.locator("[data-pay-into-group]").count();
  setAnswer("YES");
  await pb.locator("[data-pay-method]").selectOption("WIRE"); await pb.locator("[data-pay-amount]").fill("100.00");
  const p0 = pays(INV);
  await pb.locator("[data-pay-save]").click(); await pb.locator("[data-pay-into-error]").waitFor({ timeout: 15_000 });
  ok("FO-7s3a p3 P m5 fail: opened while No, then Yes elsewhere: Record reads the answer again, asks where the money arrived and writes nothing",
    noGroup === 0 && pays(INV) === p0 && (await pb.locator("[data-pay-into-group]").count()) === 1, { noGroup });
  await pb.locator('[data-pay-into="OPERATING"]').check(); await pb.locator("[data-pay-save]").click(); await pb.locator("[data-pay-done]").waitFor({ timeout: 15_000 });
  ok("FO-7s3a p3 P m5 pass: with the pick made it records once, into OPERATING", pays(INV) === String(Number(p0) + 1) && sql(`select received_into from money_payment where invoice_id = '${INV}' order by received_at desc, id limit 1`) === "OPERATING");
  await closeDialog(pb);
  // review I1: Yes → No while open, with Trust account picked: never recorded into operating without a word
  await pb.getByRole("button", { name: "Record payment…" }).click(); await pb.locator("[data-pay-into-group]").waitFor({ timeout: 15_000 });
  await pb.locator("[data-pay-method]").selectOption("WIRE"); await pb.locator("[data-pay-amount]").fill("50.00"); await pb.locator('[data-pay-into="TRUST"]').check();
  setAnswer("NO");
  const p1 = pays(INV);
  await pb.locator("[data-pay-save]").click(); await pb.locator("[data-pay-problem]").waitFor({ timeout: 15_000 });
  const offW = await pb.locator("[data-pay-problem]").innerText();
  ok("FO-7s3a p3 P I1 fail: Trust account picked, then the answer turned No: refused in the API's words, nothing written (never into operating)",
    /doesn't hold client money in trust/.test(offW) && /Nothing was saved/.test(offW) && pays(INV) === p1, offW);
  setAnswer("YES");
  await closeDialog(pb);
  // n2: a refusal re-reads the money; the pick stays while the answer is read again (held 2 s)
  await pb.getByRole("button", { name: "Record payment…" }).click(); await pb.locator("[data-pay-into-group]").waitFor({ timeout: 15_000 });
  await pb.locator("[data-pay-method]").selectOption("CASH"); await pb.locator("[data-pay-amount]").fill("5.00"); await pb.locator('[data-pay-into="OPERATING"]').check(); await pb.locator("[data-pay-date]").fill("2099-01-01");
  await pb.route("**/api/front-office/money/trust/answer", async (r) => { await new Promise((res) => setTimeout(res, 2000)); await r.continue().catch(() => undefined); });   // unrouted meanwhile: already handled
  await pb.locator("[data-pay-save]").click();
  await pb.locator("[data-pay-problem]").waitFor({ timeout: 15_000 });
  const keptPick = await pb.locator("[data-pay-into-group]").count(), recOn = !(await pb.locator("[data-pay-save]").isDisabled());
  await pb.unroute("**/api/front-office/money/trust/answer");
  ok("FO-7s3a p3 P n2 fail: after a refusal, while the answer is read again, the pick stays and Record stays on", keptPick === 1 && recOn, { keptPick, recOn });
  await pb.locator("[data-pay-date]").fill(new Date().toISOString().slice(0, 10));
  // N3 + m7: no answer, then the answer read failing, then the key already used
  let posts = 0;
  await pb.route(`**/api/front-office/money/invoices/${INV}/payments`, async (r) => { posts++; if (posts === 1) await r.abort("failed"); else await r.fulfill({ status: 409, contentType: "application/problem+json", body: JSON.stringify({ title: "Not possible now", detail: "This idempotency key already recorded a different payment. Nothing was saved.", code: "KEY_USED" }) }); });
  await pb.locator("[data-pay-save]").click(); await pb.locator("[data-pay-unsure]").waitFor({ timeout: 15_000 });
  // the answer read now fails too (the network still down): the retry must not wait on it
  await pb.route("**/api/front-office/money/trust/answer", (r) => r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ detail: "Sample outage" }) }));
  await pb.evaluate(() => window.dispatchEvent(new Event("focus"))); await pb.waitForTimeout(800);
  const n3 = { notReady: await pb.locator("[data-pay-settings-error]").count(), recOn: !(await pb.locator("[data-pay-save]").isDisabled()) };
  ok("FO-7s3a p3 P N3 fail: after no answer, with the answer read failing too, there is no \"Not ready\" notice and Record still resends", n3.notReady === 0 && n3.recOn, n3);
  await pb.locator("[data-pay-save]").click(); await pb.waitForTimeout(1200);
  const m7 = { text: await pb.locator("[data-pay-unsure]").innerText().catch(() => ""), notRecorded: await dialog(pb).getByText("Not recorded", { exact: true }).count(), recOff: await pb.locator("[data-pay-save]").isDisabled(), posts };
  await pb.unroute(`**/api/front-office/money/invoices/${INV}/payments`); await pb.unroute("**/api/front-office/money/trust/answer");
  ok("FO-7s3a p3 P m7 fail: the key already used after no answer is a warning that it may already be recorded, never \"Not recorded\"; Record is off",
    /may already be recorded: the invoice shows it/.test(m7.text) && m7.notRecorded === 0 && m7.recOff && m7.posts === 2, m7);
  await closeDialog(pb);

  // ---------------------------------------------------------------------------------------------- K: widths, axe
  const pw = await tab(TBILL, 390);
  await partyPage(pw); await pw.locator("[data-record-deposit]").waitFor({ timeout: 20_000 });
  const s1 = await sideways(pw); axeAll.push(...(await serious(pw)).map((x) => `party-390: ${x}`)); await shot(pw, "party-390");
  await pw.locator("[data-record-deposit]").click(); await pw.locator("[data-dep-method]").waitFor(); const s2 = await sideways(pw);
  axeAll.push(...(await serious(pw, '[role="dialog"]')).map((x) => `deposit-390: ${x}`)); await shot(pw, "deposit-390");
  await pw.goto(`${BASE}/money/trust/requests/${reqRow[0]}`); await pw.locator("[data-request-number]").waitFor({ timeout: 20_000 }); const s3 = await sideways(pw);
  axeAll.push(...(await serious(pw)).map((x) => `request-page-390: ${x}`)); await shot(pw, "request-page-390");
  await partyPage(pb); axeAll.push(...(await serious(pb)).map((x) => `party-1440: ${x}`)); await shot(pb, "party-1440");
  ok("FO-7s3a p3 K pass: at 390 px the client's Money page, the deposit panel and the request page have no sideways scroll", !s1 && !s2 && !s3, { s1, s2, s3 });
  ok("FO-7s3a p3 K pass: axe-core finds 0 serious or critical (WCAG 2.2 A/AA) on the page, the dialog, the panel and the request page at 1440 and 390 px", axeAll.length === 0, axeAll);
  await pw.evaluate(() => { const i = document.createElement("input"); document.querySelector("main")?.appendChild(i); });
  ok("FO-7s3a p3 K fail: the same axe run finds an unlabelled field we add", (await serious(pw)).some((x) => x.startsWith("label")));
  ok("FO-7s3a p3: no page error in any tab", errs.length === 0, errs);
} catch (e) { failed++; ok(`FO-7s3a p3: the walk stopped: ${(e as Error).message.split("\n")[0]}`, false, process.env.DEBUG ? await Promise.all(browser.contexts().flatMap((c) => c.pages()).map((p, i) => p.screenshot({ path: `${process.env.DEBUG}/fail-${i}.png`, fullPage: true }).then(() => i).catch(() => -1))) : undefined); }
finally {
  sql(`set session_replication_role = replica; update money_payment_settings set trust_answer = '${before.answer}', trust_answered_by = ${q(before.by)}, trust_answered_at = ${before.at ? `'${before.at}'` : "null"}, trust_details = ${q(before.details)} where firm_id = '${A}'`);
  await api(TOWNER, "PATCH", `/platform/staff/${BIL}/roles`, { roles: ["CASE_MANAGER"], reason: "FO-7s3a part 3 check: put user-T back" });
  await browser.close();
}
process.exit(summary() || failed ? 1 : 0);
