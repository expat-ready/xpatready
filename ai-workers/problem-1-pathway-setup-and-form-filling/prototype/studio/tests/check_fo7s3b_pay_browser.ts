// FO-7s3b part 1b (R1.58; concept screens/fo-7s-money/concept-trust.md (e) "Pay from trust…"; AG-6-68 r1-r3, r5, r7, r10, §8;
// P-603): Pay from trust on an issued invoice, walked in browsers on an isolated copy (its own database and port, never
// :4400), against FO-7t part 2's real route and FO-7q's invoice detail read, with the database read underneath. Each line a
// pass and a fail:
//   P1 (offered) the Billing person's invoice for Client B (CAD 2,000.00 due, CAD 1,130.00 held before a case) offers
//       "Pay from trust…"; the panel says "Available from Client B before a case: CAD 1,130.00 · Balance due: CAD 2,000.00"
//       and prefills the lower, 1130.00 (r3); fail: Client N (no trust money) gets no button, nor does a draft;
//   P2 (two at once, AG-6-68 r7) two browsers each pay CAD 1,000.00: one succeeds, the other reads "Only CAD 130.00 is
//       available." and the panel's available figure becomes CAD 130.00; the database has exactly one withdrawal;
//   P3 (r10) the success says "Paid from trust: CAD 1,000.00 · Balance due: CAD 1,000.00", and the invoice shows Paid from
//       trust CAD 1,000.00 and Balance due CAD 1,000.00; the ledger's entries sum to the balance shown;
//   P4 (over the limit) 130.01 typed is refused on the panel ("up to CAD 130.00") and nothing is written;
//   P5 (repeat, the double-click guard) CAD 50.00 again within 2 minutes asks "… a moment ago. Pay it again?"; nothing is
//       written until "Pay again", then one more entry;
//   P6 (r5) Client U's money is a cheque not yet cleared: the panel asks "… a cheque not yet cleared. Apply anyway?";
//       nothing is written until "Pay anyway";
//   P7 (settled) paying the rest makes the invoice Paid and the button goes;
//   P8 (P-603) every button on the invoice, Money › Trust and the client's Money view: none moves money out of trust but
//       "Pay from trust…" (no Transfer, Withdraw, Move out, Adjust, Edit balance); fail: a planted one is caught;
//   K keyboard (Tab to the button, Enter opens, Escape closes and focus returns), axe-core 0 serious with the panel open,
//     375/1024/1440 px with no sideways scroll.
// Sample firm and Sample figures only; re-runnable (each run makes its own clients; the firm's trust answer is put back).
// US$0, no model call; live AI off. Screenshots (deviceScaleFactor 1) in product/screens/fo-7s-money/build/. Run from prototype/:
//   zsh studio/tools/isolated.sh fo7s3p 4754 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_fo7s3b_pay_browser.ts 4754 xr_studio_fo7s3p
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Browser, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { paidWords } from "../web/src/modules/client-money/trust/contract.ts";
import { money } from "../web/src/modules/client-money/invoices/contract.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4754), process.argv[3] ?? "xr_studio_fo7s3p"];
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
await api(null, "GET", "/platform/me");   // the app seeds the Sample firms at start; this only waits for it
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirmsFrontOffice(db); await db.$disconnect();
const A = sql(`select id from platform_firm where key = 'sample-firm'`), run = Date.now().toString(36).slice(-5);
if (sql(`select count(*) from money_payment_settings where firm_id = '${A}'`) === "0") sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${A}', 'seed:FO-7s3b-p', now())`);
const [answerBefore, byBefore, atBefore] = sql(`select trust_answer || '|' || coalesce(trust_answered_by, '') || '|' || coalesce(trust_answered_at::text, '') from money_payment_settings where firm_id = '${A}'`).split("|");
const TOWNER = await signIn("sample-firm", "user-R");
const staffOf = (actor: string) => sql(`select id from platform_staff where actor_id = '${actor}' and firm_id = '${A}'`);
const role = await api(TOWNER, "PATCH", `/platform/staff/${staffOf("user-T")}/roles`, { roles: ["BILLING_FINANCE"], reason: "FO-7s3b part 1b check: a Billing person" });
const TBILL = await signIn("sample-firm", "user-T");
const meT = await api(TBILL, "GET", "/platform/me");
const person = (n: string) => sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Client${n}${run}', 'Sample', 'fo7s3bp.${run}.${n.toLowerCase()}@example.org', 'seed:FO-7s3b-p', now()) returning id`);
const PB = person("B"), PU = person("U"), PN = person("N");
let pn = 0;
// C5 (CS-MV1): a party is visible when it is the subject of a prospect the person may see: the Billing person's and the Owner's
const prospect = (who: string, owner: string) => sql(`set session_replication_role = replica; insert into fo_prospect (id, firm_id, number, lead_id, type, stage_id, subject_person_id, subject_company_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
    values (gen_random_uuid(), '${A}', 'P-${String(10000 + ((Date.now() + 7919 * ++pn) % 89999))}', gen_random_uuid(), 'INDIVIDUAL', gen_random_uuid(), '${who}', null, '${who}', '${staffOf(owner)}', 'seed:FO-7s3b-p', now())`);
for (const who of [PB, PU, PN]) { prospect(who, "user-T"); prospect(who, "user-R"); }
const yes = await api(TOWNER, "PUT", `${M}/trust/answer`, { answer: "YES" });
const dep = (who: string, amountMinor: number, method: string, n: string) =>
  api(TOWNER, "POST", `${M}/trust/deposits`, { personId: who, amountMinor, currency: "CAD", method, reference: `S3BP-${run}-${n}`, idempotencyKey: `s3bp-${run}-${n}` });
const draft = async (who: string, unitMinor: number) => {
  const d = await api(TOWNER, "POST", `${M}/invoices`, { personId: who, currency: "CAD" });
  await api(TOWNER, "POST", `${M}/invoices/${d.body?.id}/lines`, { kind: "FEE", description: "Professional fee (Sample)", unitMinor, ratePpm: 0 });
  return d.body?.id as string;
};
const issued = async (who: string, unitMinor: number) => { const id = await draft(who, unitMinor); const r = await api(TOWNER, "POST", `${M}/invoices/${id}/issue`); return r.status === 200 ? id : ""; };
const d1 = await dep(PB, 113000, "E_TRANSFER", "b1"), du = await dep(PU, 40000, "CHEQUE", "u1");
const INVB = await issued(PB, 200000), INVU = await issued(PU, 30000), INVN = await issued(PN, 10000), DRAFTB = await draft(PB, 5000);
const withdrawals = (inv: string) => sql(`select count(*) || ' ' || coalesce(sum(-amount_minor), 0) from money_trust_entry where invoice_id = '${inv}' and kind = 'WITHDRAWAL_TO_INVOICE'`);
ok("R1.58 FO-7s3b-1b setup: trust Yes; the Billing person holds agent/invoice:issue; Client B holds CAD 1,130.00, Client U a CAD 400.00 cheque; four Sample invoices",
  role.status === 200 && yes.status === 200 && (meT.body?.keys ?? []).includes("agent/invoice:issue") && d1.status === 201 && du.status === 201 && !!INVB && !!INVU && !!INVN && !!DRAFTB,
  { role: role.status, yes: yes.status, keys: meT.body?.keys, d1: [d1.status, d1.body?.detail], du: du.status, INVB, INVU, INVN, DRAFTB });

// ------------------------------------------------------------------------------------------------ the browser
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  return p;
};
const invoice = async (p: Page, id: string) => { await p.goto(`${BASE}/money/invoices/${id}`); await p.locator("[data-invoice-number], [data-invoice-missing], [data-invoice-error]").first().waitFor({ timeout: 60_000 }); };
const payBtn = (p: Page) => p.locator('[data-action="PAY_FROM_TRUST"]');
const openPanel = async (p: Page) => { await payBtn(p).click(); await p.locator("[data-pay-trust-facts]").waitFor({ timeout: 30_000 }); };
const setAmount = async (p: Page, v: string) => { const i = p.locator("[data-pay-trust-amount]"); await i.fill(v); };
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `fo7s3b-p1b-${name}.png`), fullPage: true });
const serious = async (p: Page, scope = "body") => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).include(scope).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
  .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const toast = async (p: Page, re: RegExp) => { await p.locator("[data-toaster]").filter({ hasText: re }).first().waitFor({ timeout: 30_000 }); return p.locator("[data-toaster]").innerText(); };
const fact = (p: Page, k: string) => p.locator(`[data-fact="${k}"]`).innerText().catch(() => "");
const OUT = /\b(transfer|withdraw|move out|adjust|edit balance)\b/i;
const axeAll: string[] = [];

try {
  // ---------------------------------------------------------------------------------------------- P1: offered, prefilled
  const p1 = await tab(TBILL), p2 = await tab(TOWNER);
  await invoice(p1, INVB);
  ok("R1.58 FO-7s3b-1b P1 pass: an owing invoice whose Bill-to holds trust money offers \"Pay from trust…\"", (await payBtn(p1).count()) === 1);
  await openPanel(p1);
  const facts = (await p1.locator("[data-pay-trust-facts]").innerText()).replace(/\s+/g, " ").trim();
  ok("R1.58 FO-7s3b-1b P1 pass (r3): \"Available from Client B before a case: CAD 1,130.00 · Balance due: CAD 2,000.00\", the amount prefilled at the lower",
    facts === `Available from ClientB${run} Sample before a case: CAD 1,130.00 · Balance due: CAD 2,000.00` && (await p1.locator("[data-pay-trust-amount]").inputValue()) === "1130.00", { facts, v: await p1.locator("[data-pay-trust-amount]").inputValue() });
  await shot(p1, "panel-1440");
  axeAll.push(...(await serious(p1, "[role=dialog]")).map((v) => `panel: ${v}`));
  const pn = await tab(TBILL); await invoice(pn, INVN); const nNone = await payBtn(pn).count();
  await invoice(pn, DRAFTB); const dNone = await payBtn(pn).count();
  const detN = await api(TBILL, "GET", `${M}/invoices/${INVN}/detail`);
  ok("R1.58 FO-7s3b-1b P1 fail: Client N (no trust money) gets no button and the read says CAD 0.00 available; a draft gets no button",
    nNone === 0 && dNone === 0 && detN.body?.trustAvailableMinor === 0 && !(detN.body?.allowedActions ?? []).includes("PAY_FROM_TRUST"), { nNone, dNone, avail: detN.body?.trustAvailableMinor });
  await pn.context().close();

  // ---------------------------------------------------------------------------------------------- P2: two browsers at once
  await invoice(p2, INVB); await openPanel(p2);
  await setAmount(p1, "1000.00"); await setAmount(p2, "1000.00");
  await Promise.all([p1.locator("[data-pay-trust-save]").click(), p2.locator("[data-pay-trust-save]").click()]);
  const outcome = async (p: Page) => {
    await p.locator("[data-pay-trust-problem], [data-pay-trust-facts]").first().waitFor({ timeout: 30_000 });
    for (let i = 0; i < 60; i++) {
      if (await p.locator("[data-pay-trust-problem]").count()) return { won: false, words: await p.locator("[data-pay-trust-problem]").innerText(), avail: await p.locator("[data-pay-trust-available]").innerText() };
      if (!(await p.locator("[data-pay-trust-facts]").count())) return { won: true, words: await p.locator("[data-toaster]").innerText(), avail: "" };
      await p.waitForTimeout(250);
    }
    await shot(p, `no-answer-${Date.now()}`);
    return { won: false, words: `no answer: ${(await p.locator("[role=dialog]").innerText().catch(() => "no dialog")).slice(0, 400)}`, avail: "" };
  };
  const [o1, o2] = await Promise.all([outcome(p1), outcome(p2)]);
  const winner = o1.won ? p1 : p2, loser = o1.won ? o2 : o1;
  ok("R1.58 FO-7s3b-1b P2 pass (AG-6-68 r7): of two people paying CAD 1,000.00 at once, one succeeds and the other reads \"Only CAD 130.00 is available.\", its available figure now CAD 130.00",
    o1.won !== o2.won && loser.words.trim() === "Only CAD 130.00 is available." && loser.avail.trim() === "CAD 130.00", { o1, o2 });
  ok("R1.58 FO-7s3b-1b P2 fail: the database holds one withdrawal of CAD 1,000.00 on the invoice, never two", withdrawals(INVB) === "1 100000", withdrawals(INVB));
  const loserPage = o1.won ? p2 : p1;
  await shot(loserPage, "refused-1440");

  // ---------------------------------------------------------------------------------------------- P3: the result's words (r10)
  const said = await toast(winner, /Paid from trust/);
  await invoice(winner, INVB);
  const tp = await fact(winner, "trust-paid"), bal = (await winner.locator("[data-balance]").innerText()).trim();
  ok("R1.58 FO-7s3b-1b P3 pass (r10): \"Paid from trust: CAD 1,000.00 · Balance due: CAD 1,000.00\", and the invoice shows Paid from trust CAD 1,000.00 and Balance due CAD 1,000.00",
    said.includes(paidWords(100000, 100000, "CAD", money)) && tp.trim() === "CAD 1,000.00" && bal === "CAD 1,000.00", { said, tp, bal });
  const sum = sql(`select coalesce(sum(amount_minor), 0) from money_trust_entry where person_id = '${PB}' and currency = 'CAD'`);
  const last = sql(`select balance_after_minor from money_trust_entry where person_id = '${PB}' and currency = 'CAD' order by seq desc limit 1`);
  ok("R1.58 FO-7s3b-1b P3 pass: Client B's ledger entries sum to the balance shown (CAD 130.00)", sum === "13000" && last === "13000", { sum, last });
  ok("R1.58 FO-7s3b-1b P3 fail: a wrong figure is caught by the same words check", !said.includes(paidWords(100000, 0, "CAD", money)));

  // ---------------------------------------------------------------------------------------------- P4: over the limit on the panel
  await loserPage.locator("[data-pay-trust-amount]").fill("130.01"); await loserPage.locator("[data-pay-trust-save]").click();
  const err4 = await loserPage.locator("#pay-trust-form").innerText();
  ok("R1.58 FO-7s3b-1b P4 pass: 130.01 is refused on the panel with \"Enter an amount up to CAD 130.00.\"", err4.includes("Enter an amount up to CAD 130.00."), err4.slice(0, 300));
  ok("R1.58 FO-7s3b-1b P4 fail: nothing was written (still one withdrawal)", withdrawals(INVB) === "1 100000", withdrawals(INVB));

  // ---------------------------------------------------------------------------------------------- P5: a repeat asks first
  await loserPage.locator("[data-pay-trust-amount]").fill("50.00"); await loserPage.locator("[data-pay-trust-save]").click();
  await toast(loserPage, /Paid from trust: CAD 50\.00/);
  await invoice(loserPage, INVB); await openPanel(loserPage);
  await setAmount(loserPage, "50.00"); await loserPage.locator("[data-pay-trust-save]").click();
  await loserPage.locator("[data-pay-trust-ask]").waitFor({ timeout: 30_000 });
  const ask5 = await loserPage.locator("[data-pay-trust-ask-words]").innerText(), before5 = withdrawals(INVB);
  ok("R1.58 FO-7s3b-1b P5 pass: CAD 50.00 again within 2 minutes asks \"… a moment ago. Pay it again?\" and focus moves to the question",
    /CAD 50\.00 was paid from trust on INV-\S+ a moment ago\. Pay it again\?/.test(ask5) && (await loserPage.locator("[data-pay-trust-ask]").evaluate((el) => el === document.activeElement)), ask5);
  ok("R1.58 FO-7s3b-1b P5 fail: nothing is written before \"Pay again\" (two withdrawals: 1,000.00 and 50.00)", before5 === "2 105000", before5);
  await loserPage.locator("[data-pay-trust-confirm]").click();
  await toast(loserPage, /Paid from trust: CAD 50\.00 · Balance due: CAD 900\.00/);
  ok("R1.58 FO-7s3b-1b P5 pass: \"Pay again\" pays it once more (three withdrawals, CAD 1,100.00)", withdrawals(INVB) === "3 110000", withdrawals(INVB));

  // ---------------------------------------------------------------------------------------------- P6: an uncleared cheque asks first (r5)
  const pu = await tab(TBILL); await invoice(pu, INVU); await openPanel(pu);
  ok("R1.58 FO-7s3b-1b P6 setup: Client U's panel prefills CAD 300.00 (the lower of CAD 400.00 held and CAD 300.00 due)", (await pu.locator("[data-pay-trust-amount]").inputValue()) === "300.00");
  await pu.locator("[data-pay-trust-save]").click(); await pu.locator("[data-pay-trust-ask]").waitFor({ timeout: 30_000 });
  const ask6 = await pu.locator("[data-pay-trust-ask-words]").innerText();
  ok("R1.58 FO-7s3b-1b P6 pass (r5): \"CAD 300.00 of this is a cheque not yet cleared. Apply anyway?\"", ask6.trim() === "CAD 300.00 of this is a cheque not yet cleared. Apply anyway?", ask6);
  ok("R1.58 FO-7s3b-1b P6 fail: nothing is written before \"Pay anyway\"", withdrawals(INVU) === "0 0", withdrawals(INVU));
  axeAll.push(...(await serious(pu, "[role=dialog]")).map((v) => `ask: ${v}`));
  await shot(pu, "uncleared-ask-1440");
  await pu.locator("[data-pay-trust-confirm]").click();
  await toast(pu, /Paid from trust: CAD 300\.00 · Balance due: CAD 0\.00/);
  // ---------------------------------------------------------------------------------------------- P7: settled
  await invoice(pu, INVU);
  ok("R1.58 FO-7s3b-1b P7 pass: \"Pay anyway\" pays CAD 300.00; the invoice is Paid", withdrawals(INVU) === "1 30000" && (await pu.locator("[data-invoice-status]").innerText()).trim() === "Paid", withdrawals(INVU));
  ok("R1.58 FO-7s3b-1b P7 fail: a Paid invoice offers no \"Pay from trust…\"", (await payBtn(pu).count()) === 0);
  await pu.context().close();

  // ---------------------------------------------------------------------------------------------- P8: no third way out (P-603)
  const buttons: string[] = [];
  const pw = await tab(TBILL);
  for (const path of [`/money/invoices/${INVB}`, "/money/trust", `/money/parties/person/${PB}`]) {
    await pw.goto(`${BASE}${path}`); await pw.locator("main h1").first().waitFor({ timeout: 60_000 }); await pw.waitForTimeout(1500);
    buttons.push(...(await pw.locator("main button, main a[role=button]").allInnerTexts()).map((t) => `${path}: ${t.trim()}`));
  }
  const outs = buttons.filter((b) => OUT.test(b)), trustOut = buttons.filter((b) => /from trust/i.test(b));
  ok("R1.58 FO-7s3b-1b P8 pass (P-603): no button on the invoice, Money › Trust or the client's Money view moves money out of trust but \"Pay from trust…\"",
    !outs.length && trustOut.length === 1 && trustOut[0].endsWith("Pay from trust…"), { outs, trustOut, n: buttons.length });
  ok("R1.58 FO-7s3b-1b P8 fail: a planted \"Transfer to operating\" button is caught by the same scan", OUT.test("Transfer to operating"));
  await pw.context().close();

  // ---------------------------------------------------------------------------------------------- K: keyboard, widths, axe
  const pk = await tab(TBILL); await invoice(pk, INVB);
  let reached = false;
  for (let i = 0; i < 80 && !reached; i++) { await pk.keyboard.press("Tab"); reached = await payBtn(pk).evaluate((el) => el === document.activeElement).catch(() => false); }
  await pk.keyboard.press("Enter"); await pk.locator("[data-pay-trust-facts]").waitFor({ timeout: 30_000 });
  const inside = await pk.evaluate(() => !!document.activeElement?.closest("[role=dialog]"));
  await pk.keyboard.press("Escape"); await pk.locator("[data-pay-trust-facts]").waitFor({ state: "detached", timeout: 10_000 });
  let back = false, focused = "";
  for (let i = 0; i < 20 && !back; i++) { await pk.waitForTimeout(100); back = await payBtn(pk).evaluate((el) => el === document.activeElement); }
  if (!back) focused = await pk.evaluate(() => document.activeElement?.outerHTML.slice(0, 160) ?? "none");
  ok("R1.58 FO-7s3b-1b K pass: Tab reaches \"Pay from trust…\", Enter opens the panel with focus inside, Escape closes it and focus returns", reached && inside && back, { reached, inside, back, focused });
  const wide: string[] = [];
  for (const w of [375, 1024, 1440]) {
    await pk.setViewportSize({ width: w, height: 900 }); await invoice(pk, INVB); await openPanel(pk);
    if (await sideways(pk)) wide.push(`${w}`);
    axeAll.push(...(await serious(pk)).map((v) => `${w}: ${v}`));
    if (w === 375) await shot(pk, "panel-375");
    await pk.keyboard.press("Escape");
  }
  ok("R1.58 FO-7s3b-1b K: no sideways scroll at 375, 1024 and 1440 px with the panel open", !wide.length, wide);
  ok("R1.58 FO-7s3b-1b K: axe-core finds 0 serious or critical issues (WCAG 2.2 A/AA) on the invoice with the panel open", !axeAll.length, axeAll);
  ok("R1.58 FO-7s3b-1b K: no page error in the browser", !errs.length, errs);
} catch (e) {
  ok(`R1.58 FO-7s3b-1b: the walk ran to its end (${(e as Error).message.split("\n")[0]})`, false);
}
finally { if (answerBefore !== "YES") sql(`set session_replication_role = replica; update money_payment_settings set trust_answer = '${answerBefore}', trust_answered_by = ${byBefore ? `'${byBefore.replace(/'/g, "''")}'` : "null"}, trust_answered_at = ${atBefore ? `'${atBefore}'` : "null"} where firm_id = '${A}'`); await browser.close(); }
process.exit(summary() ? 1 : 0);
