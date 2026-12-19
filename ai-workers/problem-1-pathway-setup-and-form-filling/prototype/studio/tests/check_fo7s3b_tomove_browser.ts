// FO-7s3b part 2 (R1.58; concept screens/fo-7s-money/concept-trust.md "To move"; AG-6-73 r3, r5, r6; P-603, P-634 (2);
// FO-7t part 3's routes GET/POST …/trust/to-move): the To move page, /money/to-move, for a holder of agent/payment:record.
// Browsers on an isolated copy, the database read underneath. Each line has a pass and a fail:
//   T1 the menu shows "To move" to a Billing person (agent/payment:record); a Case Officer has no menu item, the page says
//      the shared no-access state (ADOPT-19) naming "Payment: record", and the route answers 403;
//   T2 lines grouped per currency with a total in each direction ("Trust → operating: CAD 960.50"); each line in words
//      ("Move CAD 960.50 from trust to operating") with a link to its invoice and to the client's money, and no read per line
//      (review I2: no invoice detail read from this page); CAD and USD never summed;
//   T3 "I moved these" over a CAD line and a USD line with a bank transfer date records one batch per currency, the page
//      says which batches were recorded, and both lines leave the list; with no date, or a date in the future, nothing is
//      saved and the page says why in words;
//   T4 "Undo this batch…" without a reason is refused in words (no undo written); with a reason the batch is undone and its
//      line is back on the list (database and page);
//   T5 another session moves the line after the page loaded: "I moved these" shows the refusal in the database's words
//      (409 MOVE_REFUSED) and no batch is written;
//   T6 a line paid from a cheque not yet cleared asks "… Move anyway?"; nothing is written until "Move anyway";
//   T7 (P-603) every action on every trust page (an invoice, Money › Trust, a client's Money page, To move): the only ways out
//      of trust are "Pay from trust…" and "Refund to client…"; the To move page records a bank transfer already made, so it
//      offers neither and no "Transfer", "Withdraw" or "Move out" button;
//   T9 (review I1) the date's default: at 21:00 in Toronto (02:00 UTC) it is the person's own day, not the UTC tomorrow;
//      the latest day offered is the server's (UTC) day;
//   T10 (review I3) the question's heading follows its words: a cheque not yet cleared, or a reversal that left the client
//      short ("Check before you record"), never "A cheque…" over a reversal;
//   T11 (review N3) "All in CAD" over 150 lines makes batches of at most 100 lines (the server's limit);
//   T12 (break B1) one entry listed in both directions: ticking one row ticks only it, and "I moved these" sends one batch
//      in that direction;
//   T13 (break M1) a ticked line that leaves the list (moved in another session) is unticked; when it comes back (that
//      batch undone) it is not ticked, and nothing the person did not tick is sent;
//   T14 (break M2) a line partly moved in another session: the page says the list changed and offers no "Move anyway"
//      (never the server's shortfall question about a move already made); nothing is written;
//   T15 (round-2 break N1) "All in CAD" shows ticked once every CAD line is ticked, and a second click unticks them;
//   T8 empty list: "Nothing to move. Lines appear when trust pays an invoice or money reaches the wrong account."; trust not
//      showing (the read's 404): "This page is not available for your firm." and no trust word;
//   K  keyboard (Tab to a line's tick, Space ticks it, Tab reaches "I moved these"; the Undo panel's Escape returns focus),
//      axe-core 0 serious, 375/1024/1440 px with no sideways scroll.
// Sample firm and Sample figures only; re-runnable (each run makes its own clients; the firm's trust answer is put back).
// US$0, no model call; live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh fo7s3bm 4761 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_fo7s3b_tomove_browser.ts 4761 xr_studio_fo7s3bm
import { createRequire } from "node:module";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Browser, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { batchesOf } from "../web/src/modules/client-money/to-move/contract.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4761), process.argv[3] ?? "xr_studio_fo7s3bm"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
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
if (sql(`select count(*) from money_payment_settings where firm_id = '${A}'`) === "0") sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${A}', 'seed:FO-7s3b-m', now())`);
const [answerBefore, byBefore, atBefore] = sql(`select trust_answer || '|' || coalesce(trust_answered_by, '') || '|' || coalesce(trust_answered_at::text, '') from money_payment_settings where firm_id = '${A}'`).split("|");
const TOWNER = await signIn("sample-firm", "user-R");
const staffOf = (actor: string) => sql(`select id from platform_staff where actor_id = '${actor}' and firm_id = '${A}'`);
const role = await api(TOWNER, "PATCH", `/platform/staff/${staffOf("user-T")}/roles`, { roles: ["BILLING_FINANCE"], reason: "FO-7s3b part 2 check: a Billing person" });
const TBILL = await signIn("sample-firm", "user-T"), TCO = await signIn("sample-firm", "user-O");
const person = (n: string) => sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Client${n}${run}', 'Sample', 'fo7s3bm.${run}.${n.toLowerCase()}@example.org', 'seed:FO-7s3b-m', now()) returning id`);
const PB = person("B"), PC = person("C"), PD = person("D"), PU = person("U"), PE = person("E"), PF = person("F");
let pn = 0;
const prospect = (who: string, owner: string) => sql(`set session_replication_role = replica; insert into fo_prospect (id, firm_id, number, lead_id, type, stage_id, subject_person_id, subject_company_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
    values (gen_random_uuid(), '${A}', 'P-${String(10000 + ((Date.now() + 7919 * ++pn) % 89999))}', gen_random_uuid(), 'INDIVIDUAL', gen_random_uuid(), '${who}', null, '${who}', '${staffOf(owner)}', 'seed:FO-7s3b-m', now())`);
for (const who of [PB, PC, PD, PU, PE, PF]) { prospect(who, "user-T"); prospect(who, "user-R"); }
const yes = await api(TOWNER, "PUT", `${M}/trust/answer`, { answer: "YES" });
const dep = (who: string, amountMinor: number, currency: string, method: string, n: string) =>
  api(TOWNER, "POST", `${M}/trust/deposits`, { personId: who, amountMinor, currency, method, reference: `S3BM-${run}-${n}`, idempotencyKey: `s3bm-${run}-${n}` });
const paidFromTrust = async (who: string, currency: string, unitMinor: number) => {
  const d = await api(TOWNER, "POST", `${M}/invoices`, { personId: who, currency });
  await api(TOWNER, "POST", `${M}/invoices/${d.body?.id}/lines`, { kind: "FEE", description: "Professional fee (Sample)", unitMinor, ratePpm: 0 });
  const iss = await api(TOWNER, "POST", `${M}/invoices/${d.body?.id}/issue`);
  const app = await api(TOWNER, "POST", `${M}/trust/applications`, { invoiceId: d.body?.id, amountMinor: unitMinor, unclearedAcknowledged: true });
  const entry = sql(`select coalesce((select id::text from money_trust_entry where invoice_id = '${d.body?.id}' and kind = 'WITHDRAWAL_TO_INVOICE' order by seq desc limit 1), '')`);
  return { invoice: d.body?.id as string, number: sql(`select coalesce(number, '') from money_invoice where id = '${d.body?.id}'`), entry, ok: iss.status === 200 && (app.status === 200 || app.status === 201) && !!entry, why: `${iss.status} ${app.status} ${app.body?.detail ?? ""}` };
};
const dB = await dep(PB, 113000, "CAD", "E_TRANSFER", "b1"), dC = await dep(PC, 50000, "USD", "E_TRANSFER", "c1"), dD = await dep(PD, 50000, "CAD", "E_TRANSFER", "d1"), dU = await dep(PU, 40000, "CAD", "CHEQUE", "u1");
const LB = await paidFromTrust(PB, "CAD", 96050), LC = await paidFromTrust(PC, "USD", 20000), LD = await paidFromTrust(PD, "CAD", 10000), LU = await paidFromTrust(PU, "CAD", 30000);
const open = (entry: string) => sql(`select coalesce((select open_minor::text from money_to_move where source_entry_id = '${entry}' and direction = 'TRUST_TO_OPERATING'), '0')`);
const movedBatches = (entry: string) => sql(`select count(distinct l.batch_id) from money_move_line l where l.source_entry_id = '${entry}'`);
const undoneOf = (entry: string) => sql(`select count(*) from money_move_batch b where b.undoes_batch_id in (select l.batch_id from money_move_line l where l.source_entry_id = '${entry}')`);
const today = new Date().toISOString().slice(0, 10), tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
const dE = await dep(PE, 50000, "CAD", "E_TRANSFER", "e1"), dF = await dep(PF, 50000, "CAD", "E_TRANSFER", "f1");
const LE = await paidFromTrust(PE, "CAD", 50000), LF = await paidFromTrust(PF, "CAD", 50000);
ok("R1.58 FO-7s3b-2 setup (break M1, M2): Clients E and F each CAD 500.00 paid from trust, on the list", dE.status === 201 && dF.status === 201 && LE.ok && LF.ok && open(LE.entry) === "50000" && open(LF.entry) === "50000", { e: LE.why, f: LF.why });
ok("R1.58 FO-7s3b-2 setup: trust Yes; a Billing person; four invoices paid from trust (Client B CAD 960.50, Client C USD 200.00, Client D CAD 100.00, Client U CAD 300.00 from a cheque), each on the database's To move list",
  role.status === 200 && yes.status === 200 && [dB, dC, dD, dU].every((d) => d.status === 201) && [LB, LC, LD, LU].every((l) => l.ok) && open(LB.entry) === "96050" && open(LC.entry) === "20000",
  { role: role.status, yes: yes.status, d: [dB, dC, dD, dU].map((d) => d.status), l: [LB, LC, LD, LU].map((l) => l.why) });

// ------------------------------------------------------------------------------------------------ the browser
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
let detailReads = 0;
const tab = async (token: string, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  p.on("request", (r) => { if (/\/invoices\/[^/]+\/detail/.test(r.url())) detailReads++; });
  return p;
};
const toMove = async (p: Page) => { await p.goto(`${BASE}/money/to-move`); await p.locator("[data-tomove], [data-tomove-refused], [data-tomove-off], [data-tomove-error]").first().waitFor({ timeout: 60_000 }); };
const line = (p: Page, entry: string) => p.locator(`[data-move-line="${entry}"]`);
const lineShown = async (p: Page, entry: string) => (await line(p, entry).count()) === 1;
const tick = (p: Page, entry: string) => line(p, entry).locator("input[type=checkbox]").check();
const setDate = (p: Page, d: string) => p.locator("[data-tomove-date]").fill(d);
const moved = (p: Page) => p.locator("[data-tomove-save]").click();
const settled = (p: Page) => p.waitForResponse((r) => r.url().includes("/trust/to-move") && r.request().method() === "GET", { timeout: 30_000 }).catch(() => null);
const serious = async (p: Page, scope = "body") => (await p.waitForLoadState("networkidle"), await new AxeBuilder({ page: p }).include(scope).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
  .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const OUT = /\b(transfer|withdraw|move out|adjust|edit balance)\b/i;
const axeAll: string[] = [];

try {
  // ---------------------------------------------------------------------------------------------- T1: who sees To move
  const pb = await tab(TBILL); await toMove(pb);
  const menuB = await pb.locator('[data-money-menu="To move"]').count();
  ok("R1.58 FO-7s3b-2 T1 pass: a Billing person (agent/payment:record) has \"To move\" in the Money menu and the page opens", menuB >= 1 && (await pb.locator("[data-tomove]").count()) === 1, { menuB });
  const po = await tab(TCO); await toMove(po);
  const menuO = await po.locator('[data-money-menu="To move"]').count(), refusedO = await po.locator("[data-tomove-refused]").innerText().catch(() => "");
  const oApi = await api(TCO, "GET", `${M}/trust/to-move`);
  ok("R1.58 FO-7s3b-2 T1 fail: a Case Officer has no \"To move\" item, the page shows the shared no-access state naming \"Payment: record\" and the route answers 403",
    menuO === 0 && refusedO.includes("\"Payment: record\" permission") && oApi.status === 403, { menuO, refusedO, oApi: oApi.status });
  await po.context().close();

  // ---------------------------------------------------------------------------------------------- T2: grouped per currency, in words
  const words = await line(pb, LB.entry).innerText().catch(() => "");
  const totalsCad = await pb.locator('[data-tomove-currency="CAD"] [data-tomove-total]').allInnerTexts(), totalsUsd = await pb.locator('[data-tomove-currency="USD"] [data-tomove-total]').allInnerTexts();
  const cadOwn = Number(sql(`select coalesce(sum(open_minor), 0) from money_to_move where firm_id = '${A}' and currency = 'CAD' and direction = 'TRUST_TO_OPERATING'`));
  const cadWords = `Trust → operating: CAD ${(cadOwn / 100).toLocaleString("en-CA", { minimumFractionDigits: 2 })}`;
  const hrefs = await line(pb, LB.entry).locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  ok("R1.58 FO-7s3b-2 T2 pass: the line reads \"Move CAD 960.50 from trust to operating\", links its invoice and the client's money, and CAD's total is the database's open trust → operating amount",
    words.includes("Move CAD 960.50 from trust to operating") && hrefs.includes(`/money/invoices/${LB.invoice}`) && hrefs.includes(`/money/parties/person/${PB}`) && totalsCad.some((t) => t.includes(cadWords)), { words, hrefs, totalsCad, cadWords });
  ok("R1.58 FO-7s3b-2 T2 fail (review I2): the page makes no invoice detail read per line (one list read only)", detailReads === 0, { detailReads });
  ok("R1.58 FO-7s3b-2 T2 fail: the USD line sits under USD with its own total, never added to CAD's",
    (await pb.locator(`[data-tomove-currency="USD"] [data-move-line="${LC.entry}"]`).count()) === 1 && (await pb.locator(`[data-tomove-currency="CAD"] [data-move-line="${LC.entry}"]`).count()) === 0
      && totalsUsd.some((t) => /Trust → operating: USD/.test(t)) && !totalsCad.some((t) => /USD/.test(t)), { totalsUsd, totalsCad });

  // ---------------------------------------------------------------------------------------------- T3: "I moved these", one batch per currency
  await tick(pb, LB.entry); await tick(pb, LC.entry); await setDate(pb, ""); await moved(pb);
  const noDate = await pb.locator("[data-tomove-form]").innerText();
  await setDate(pb, tomorrow); await moved(pb);
  const future = await pb.locator("[data-tomove-form]").innerText();
  ok("R1.58 FO-7s3b-2 T3 fail: no date, or a date in the future, saves nothing and says why in words",
    /Enter the date the bank transfer was made/.test(noDate) && /can't be in the future/.test(future) && movedBatches(LB.entry) === "0" && movedBatches(LC.entry) === "0", { noDate: noDate.slice(0, 300), future: future.slice(0, 300) });
  await setDate(pb, today); const s3 = settled(pb); await moved(pb); await s3;
  await pb.locator("[data-tomove-recorded]").first().waitFor({ timeout: 30_000 });
  const said3 = await pb.locator("[data-tomove-result]").innerText();
  const both = sql(`select count(distinct b.id) || ' ' || string_agg(distinct b.currency::text, ',' order by b.currency::text) from money_move_batch b join money_move_line l on l.batch_id = b.id where l.source_entry_id in ('${LB.entry}', '${LC.entry}')`);
  await line(pb, LB.entry).waitFor({ state: "detached", timeout: 30_000 }); await line(pb, LC.entry).waitFor({ state: "detached", timeout: 30_000 });
  ok("R1.58 FO-7s3b-2 T3 pass: \"I moved these\" over a CAD and a USD line records one batch per currency, the page names both, and both lines leave the list",
    both === "2 CAD,USD" && /CAD 960\.50/.test(said3) && /USD 200\.00/.test(said3) && open(LB.entry) === "0" && open(LC.entry) === "0" && !(await lineShown(pb, LB.entry)) && !(await lineShown(pb, LC.entry)),
    { both, said3: said3.slice(0, 300), b: open(LB.entry), c: open(LC.entry) });

  // ---------------------------------------------------------------------------------------------- T4: Undo this batch
  const undoBtn = pb.locator('[data-tomove-recorded="CAD"] [data-tomove-undo]');
  await undoBtn.click(); await pb.locator("[data-undo-reason]").waitFor({ timeout: 30_000 });
  await pb.locator("[data-undo-save]").click();
  const noReason = await pb.locator("[role=dialog]").innerText();
  ok("R1.58 FO-7s3b-2 T4 fail: Undo without a reason is refused in words and nothing is undone", /Say why this batch is undone/.test(noReason) && undoneOf(LB.entry) === "0", { noReason: noReason.slice(0, 300) });
  await pb.locator("[data-undo-reason]").fill("The bank sent the transfer back (Sample)");
  const s4 = settled(pb); await pb.locator("[data-undo-save]").click(); await s4;
  await line(pb, LB.entry).waitFor({ timeout: 30_000 });   // a timeout fails the walk loudly
  ok("R1.58 FO-7s3b-2 T4 pass: with a reason the batch is undone and its line is back on the list (database and page); the USD batch stays moved",
    undoneOf(LB.entry) === "1" && open(LB.entry) === "96050" && (await lineShown(pb, LB.entry)) && open(LC.entry) === "0"
      && /Undone/.test(await pb.locator('[data-tomove-recorded="CAD"]').innerText()), { undone: undoneOf(LB.entry), b: open(LB.entry) });
  await pb.context().close();

  // ---------------------------------------------------------------------------------------------- T5: moved in another session
  const p5 = await tab(TBILL); await toMove(p5);
  const other = await api(TBILL, "POST", `${M}/trust/to-move/batches`, { currency: "CAD", direction: "TRUST_TO_OPERATING", transferDate: today, lines: [{ sourceEntryId: LD.entry, amountMinor: 10000 }] });
  const before5 = movedBatches(LD.entry);
  await tick(p5, LD.entry); await setDate(p5, today); await moved(p5);
  await p5.locator("[data-tomove-problem]").waitFor({ timeout: 30_000 });   // a timeout fails the walk loudly
  const said5 = await p5.locator("[data-tomove-problem]").innerText().catch(() => "");
  ok("R1.58 FO-7s3b-2 T5 pass: the line moved in another session: the page shows the refusal in the database's words, and no second batch is written",
    (other.status === 201 || other.status === 200) && before5 === "1" && movedBatches(LD.entry) === "1" && /money rules refused|moved this line|Nothing was saved/i.test(said5), { other: other.status, said5 });
  ok("R1.58 FO-7s3b-2 T5 fail: it never says the move was recorded", (await p5.locator('[data-tomove-recorded="CAD"]').count()) === 0);
  await p5.context().close();

  // ---------------------------------------------------------------------------------------------- T6: a cheque not yet cleared
  const p6 = await tab(TBILL); await toMove(p6);
  await tick(p6, LU.entry); await setDate(p6, today); await moved(p6);
  await p6.locator("[data-tomove-ask]").waitFor({ timeout: 30_000 });   // a timeout fails the walk loudly
  const ask6 = await p6.locator("[data-tomove-ask]").innerText().catch(() => "");
  ok("R1.58 FO-7s3b-2 T6 fail: a line paid from a cheque not yet cleared asks \"… Move anyway?\" under \"A cheque has not cleared yet\", and nothing is written yet", /^A cheque has not cleared yet/.test(ask6) && /not yet cleared/.test(ask6) && /Move anyway\?/.test(ask6) && movedBatches(LU.entry) === "0", { ask6 });
  const s6 = settled(p6); await p6.locator("[data-tomove-confirm]").click(); await s6;
  await p6.locator('[data-tomove-recorded="CAD"]').waitFor({ timeout: 30_000 });   // a timeout fails the walk loudly
  ok("R1.58 FO-7s3b-2 T6 pass: \"Move anyway\" records the batch and the line leaves the list", movedBatches(LU.entry) === "1" && open(LU.entry) === "0", { n: movedBatches(LU.entry) });
  await p6.context().close();

  // ---------------------------------------------------------------------------------------------- T7: no third way out (P-603)
  const buttons: string[] = [];
  const p7 = await tab(TBILL);
  for (const path of [`/money/invoices/${LB.invoice}`, "/money/trust", `/money/parties/person/${PB}`, "/money/to-move"]) {
    await p7.goto(`${BASE}${path}`); await p7.locator("main h1").first().waitFor({ timeout: 60_000 }); await p7.waitForLoadState("networkidle");
    buttons.push(...(await p7.locator("main button, main a[role=button]").allInnerTexts()).map((t) => `${path}: ${t.trim()}`));
  }
  const outs = buttons.filter((b) => OUT.test(b)), ways = buttons.filter((b) => /from trust|refund/i.test(b)).map((b) => b.replace(/^[^:]+: /, ""));
  const onToMove = buttons.filter((b) => b.startsWith("/money/to-move: ")).map((b) => b.replace(/^[^:]+: /, ""));
  ok("R1.58 FO-7s3b-2 T7 pass (P-603): across the invoice, Money › Trust, the client's Money page and To move, the only ways out of trust are \"Pay from trust…\" and \"Refund to client…\"",
    !outs.length && ways.length >= 1 && ways.every((w) => w === "Pay from trust…" || w === "Refund to client…") && onToMove.includes("I moved these") && !onToMove.some((b) => /from trust|refund/i.test(b)), { outs, ways, onToMove });
  ok("R1.58 FO-7s3b-2 T7 fail: a planted \"Transfer to operating\" or \"Move out of trust\" button is caught by the same scan", OUT.test("Transfer to operating") && OUT.test("Move out of trust"));
  await p7.context().close();

  // ---------------------------------------------------------------------------------------------- T9: the date's default (review I1)
  const utcDay = new Date().toISOString().slice(0, 10), fixedAt = Date.parse(`${utcDay}T02:00:00Z`);
  const prev = new Date(Date.parse(`${utcDay}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  const west = await (async () => { const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: "America/Toronto", deviceScaleFactor: 1 });
    await ctx.addInitScript(([t, until]) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: until })); }, [TBILL, Math.max(Date.now(), fixedAt) + 3_600_000] as const);
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p; })();
  await west.clock.setFixedTime(new Date(fixedAt));   // 21:00 the evening before in Toronto
  await toMove(west);
  const dflt9 = await west.locator("[data-tomove-date]").inputValue(), max9 = await west.locator("[data-tomove-date]").getAttribute("max");
  ok("R1.58 FO-7s3b-2 T9 fail (review I1): at 21:00 in Toronto (02:00 UTC) the bank transfer date defaults to the person's day, not the UTC tomorrow; the latest day offered is the server's",
    dflt9 === prev && max9 === utcDay, { dflt9, max9, prev, utcDay });
  await west.context().close();

  // ---------------------------------------------------------------------------------------------- T10: the question's heading (review I3)
  const p10 = await tab(TBILL);
  const shortWords = "CAD 100.00 of this is more than the client's trust money here covers: a reversal left it short. Move anyway?";
  await p10.route("**/api/front-office/money/trust/to-move/batches", (r) => r.fulfill({ status: 409, contentType: "application/problem+json", body: JSON.stringify({ status: 409, title: "Not possible now", detail: shortWords, code: "UNCLEARED", acknowledge: "unclearedAcknowledged" }) }));
  await toMove(p10); await tick(p10, LB.entry); await setDate(p10, today); await moved(p10);
  await p10.locator("[data-tomove-ask]").waitFor({ timeout: 30_000 });
  const ask10 = await p10.locator("[data-tomove-ask]").innerText();
  ok("R1.58 FO-7s3b-2 T10 fail (review I3): a reversal's shortfall question is not headed \"A cheque has not cleared yet\"; it reads \"Check before you record\" with the server's words",
    !/cheque/i.test(ask10) && /^Check before you record/.test(ask10) && ask10.includes(shortWords), { ask10 });
  await p10.context().close();

  // ---------------------------------------------------------------------------------------------- T11: batches of at most 100 lines (review N3)
  const many = Array.from({ length: 150 }, (_, i) => ({ sourceEntryId: `e${i}`, kind: "TRUST_APPLIED", direction: "TRUST_TO_OPERATING" as const, currency: "CAD", personId: null, companyId: null, caseId: null, invoiceId: null, openMinor: 100, sourceDate: "2026-12-01T00:00:00Z", over25Days: false }));
  const split = batchesOf(many).map((b) => b.lines.length);
  ok("R1.58 FO-7s3b-2 T11 fail (review N3): \"All in CAD\" over 150 lines makes two batches (100 and 50), never one the server refuses", split.join(",") === "100,50", { split });

  // ---------------------------------------------------------------------------------------------- T12: one entry, two directions (break B1)
  const p12 = await tab(TBILL), sent12: { direction?: string; lines?: unknown[] }[] = [];
  const base12 = { sourceEntryId: LB.entry, kind: "TRUST_APPLIED", currency: "CAD", personId: PB, companyId: null, caseId: null, invoiceId: LB.invoice, openMinor: 25000, sourceDate: new Date().toISOString(), over25Days: false };
  await p12.route("**/api/front-office/money/trust/to-move", (r) => r.request().method() === "GET" ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
    lines: [{ ...base12, direction: "TRUST_TO_OPERATING" }, { ...base12, direction: "OPERATING_TO_TRUST" }],
    totals: [{ currency: "CAD", direction: "TRUST_TO_OPERATING", openMinor: 25000, lines: 1 }, { currency: "CAD", direction: "OPERATING_TO_TRUST", openMinor: 25000, lines: 1 }] }) }) : r.continue());
  await p12.route("**/api/front-office/money/trust/to-move/batches", (r) => { const b = r.request().postDataJSON(); sent12.push(b);
    return r.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ batchId: "00000000-0000-4000-8000-000000000012", currency: "CAD", direction: b.direction, transferDate: b.transferDate, totalMinor: 25000, lines: [] }) }); });
  await toMove(p12);
  await p12.locator(`[data-move-line="${LB.entry}"][data-move-direction="OPERATING_TO_TRUST"] input[type=checkbox]`).check();
  const other12 = await p12.locator(`[data-move-line="${LB.entry}"][data-move-direction="TRUST_TO_OPERATING"] input[type=checkbox]`).isChecked().catch(() => null);
  await setDate(p12, today); await moved(p12); await p12.locator('[data-tomove-recorded="CAD"]').first().waitFor({ timeout: 30_000 });
  ok("R1.58 FO-7s3b-2 T12 fail (break B1): one entry listed both ways: ticking \"back to trust\" leaves the other row unticked, and one batch is sent, operating → trust",
    other12 === false && sent12.length === 1 && sent12[0].direction === "OPERATING_TO_TRUST" && sent12[0].lines?.length === 1, { other12, sent12 });
  await p12.context().close();

  // ---------------------------------------------------------------------------------------------- T13: a line that left and came back (break M1)
  const p13 = await tab(TBILL); await toMove(p13);
  // a re-read on window focus (@tanstack/query-core 5.101.1 focusManager listens to "visibilitychange" on window); the list is
  // fresh for the app's 2 s staleTime (lib/api.ts), so the event is sent again until the GET goes out
  const refetch = async (p: Page) => { for (let i = 0; i < 20; i++) { const r = p.waitForResponse((x) => x.url().includes("/trust/to-move") && x.request().method() === "GET", { timeout: 1_000 }).then(() => true, () => false); await p.evaluate(() => window.dispatchEvent(new Event("visibilitychange"))); if (await r) return; } throw new Error("the list was not read again on focus"); };
  await tick(p13, LE.entry);
  const away = await api(TBILL, "POST", `${M}/trust/to-move/batches`, { currency: "CAD", direction: "TRUST_TO_OPERATING", transferDate: today, lines: [{ sourceEntryId: LE.entry, amountMinor: 50000 }] });
  await refetch(p13);
  const gone13 = await line(p13, LE.entry).waitFor({ state: "detached", timeout: 10_000 }).then(() => true, () => false);
  const back = await api(TBILL, "POST", `${M}/trust/to-move/batches/${away.body?.batchId}/undo`, { reason: "The bank sent it back (Sample)" });
  await refetch(p13);
  await line(p13, LE.entry).waitFor({ timeout: 10_000 });
  const backTicked = await line(p13, LE.entry).locator("input[type=checkbox]").isChecked();
  const counter13 = await p13.locator("[data-tomove-form]").innerText();
  ok("R1.58 FO-7s3b-2 T13 fail (break M1): a ticked line moved in another session leaves the list; back after an undo, it is not ticked (\"0 lines ticked\")",
    (away.status === 201 || away.status === 200) && back.status < 300 && gone13 && backTicked === false && /\b0 lines ticked/.test(counter13), { away: away.status, back: back.status, gone13, backTicked });
  await p13.context().close();

  // ---------------------------------------------------------------------------------------------- T14: partly moved elsewhere (break M2)
  const p14 = await tab(TBILL); await toMove(p14);
  await tick(p14, LF.entry);
  const part = await api(TBILL, "POST", `${M}/trust/to-move/batches`, { currency: "CAD", direction: "TRUST_TO_OPERATING", transferDate: today, lines: [{ sourceEntryId: LF.entry, amountMinor: 20000 }] });
  await setDate(p14, today); await moved(p14);
  await p14.locator("[data-tomove-problem]").waitFor({ timeout: 30_000 });
  const said14 = await p14.locator("[data-tomove-problem]").innerText(), asked14 = await p14.locator("[data-tomove-ask]").count();
  const still14 = !(await line(p14, LF.entry).locator("input[type=checkbox]:not(:checked)").waitFor({ timeout: 10_000 }).then(() => true, () => false));
  ok("R1.58 FO-7s3b-2 T14 fail (break M2): a line partly moved in another session: \"… changed in another session …\", no \"Move anyway\", nothing more written",
    (part.status === 201 || part.status === 200) && asked14 === 0 && /another session/.test(said14) && movedBatches(LF.entry) === "1" && open(LF.entry) === "30000", { part: part.status, said14, asked14, open: open(LF.entry) });
  ok("R1.58 FO-7s3b-2 T14 fail (round-2 break N3, review N1): the changed line is no longer ticked, so the words \"tick again\" match the page", still14 === false, { still14 });
  await p14.context().close();

  // ---------------------------------------------------------------------------------------------- T15: "All in CAD" (round-2 break N1)
  const p15 = await tab(TBILL); await toMove(p15);
  const allBox = p15.locator('[data-tomove-all="CAD"]'), cadBoxes = p15.locator('[data-tomove-currency="CAD"] [data-move-line] input[type=checkbox]');
  await allBox.click();
  const on15 = await allBox.isChecked(), allTicked = (await cadBoxes.evaluateAll((bs) => bs.every((b) => (b as HTMLInputElement).checked))) && (await cadBoxes.count()) > 0;
  await allBox.click();
  const off15 = !(await allBox.isChecked()), noneTicked = await cadBoxes.evaluateAll((bs) => bs.every((b) => !(b as HTMLInputElement).checked));
  ok("R1.58 FO-7s3b-2 T15 fail (round-2 break N1): \"All in CAD\" ticks every CAD line and shows ticked; clicked again, it unticks them all",
    on15 && allTicked && off15 && noneTicked, { on15, allTicked, off15, noneTicked });
  await p15.context().close();

  // ---------------------------------------------------------------------------------------------- T8: empty, and trust not showing
  const p8 = await tab(TBILL);
  await p8.route("**/api/front-office/money/trust/to-move", (r) => r.request().method() === "GET" ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ lines: [], totals: [] }) }) : r.continue());
  await toMove(p8);
  const empty = await p8.locator("[data-tomove-empty]").innerText().catch(() => "");
  ok("R1.58 FO-7s3b-2 T8 pass: an empty list says \"Nothing to move. Lines appear when trust pays an invoice or money reaches the wrong account.\" and offers no \"I moved these\"",
    empty.includes("Nothing to move. Lines appear when trust pays an invoice or money reaches the wrong account.") && (await p8.locator("[data-tomove-save]").count()) === 0, { empty });
  await p8.unroute("**/api/front-office/money/trust/to-move");
  await p8.route("**/api/front-office/money/trust/to-move", (r) => r.fulfill({ status: 404, contentType: "application/problem+json", body: JSON.stringify({ status: 404, title: "Not found", detail: "No trust record." }) }));
  await toMove(p8);
  // the page itself: since UI-3b the area's own menu (Money: Invoices, Payments, Trust …) sits inside <main>, beside the page
  const off = await p8.locator("main [data-area-page], main:not(:has([data-area-page]))").first().innerText();
  ok("R1.58 FO-7s3b-2 T8 fail: trust not showing (the read's 404): \"This page is not available for your firm.\" and no trust word on the page",
    off.includes("This page is not available for your firm.") && !/trust/i.test(off), { off: off.slice(0, 300) });
  await p8.context().close();

  // ---------------------------------------------------------------------------------------------- K: keyboard, widths, axe
  const pk = await tab(TBILL); await toMove(pk);
  const box = line(pk, LB.entry).locator("input[type=checkbox]");
  let reached = false;
  for (let i = 0; i < 120 && !reached; i++) { await pk.keyboard.press("Tab"); reached = await box.evaluate((el) => el === document.activeElement).catch(() => false); }
  await pk.keyboard.press("Space"); const ticked = await box.isChecked();
  let toSave = false;
  for (let i = 0; i < 120 && !toSave; i++) { await pk.keyboard.press("Tab"); toSave = await pk.locator("[data-tomove-save]").evaluate((el) => el === document.activeElement).catch(() => false); }
  ok("R1.58 FO-7s3b-2 K pass: Tab reaches a line's tick, Space ticks it, and Tab reaches \"I moved these\"", reached && ticked && toSave, { reached, ticked, toSave });
  const wide: string[] = [];
  for (const w of [375, 1024, 1440]) {
    await pk.setViewportSize({ width: w, height: 900 }); await toMove(pk);
    if (await sideways(pk)) wide.push(`${w}`);
    axeAll.push(...(await serious(pk)).map((v) => `${w}: ${v}`));
  }
  // the Undo panel: record a batch, open Undo, Escape returns focus to its button
  await pk.setViewportSize({ width: 1440, height: 900 }); await toMove(pk);
  await tick(pk, LB.entry); await setDate(pk, today); const sk = settled(pk); await moved(pk); await sk;
  const undoK = pk.locator('[data-tomove-recorded="CAD"] [data-tomove-undo]');
  await undoK.waitFor({ timeout: 30_000 }); await undoK.focus(); await pk.keyboard.press("Enter"); await pk.locator("[data-undo-reason]").waitFor({ timeout: 30_000 });
  axeAll.push(...(await serious(pk)).map((v) => `undo panel: ${v}`));
  await pk.keyboard.press("Escape");
  const backed = await pk.waitForFunction(() => document.activeElement?.hasAttribute("data-tomove-undo") ?? false, null, { timeout: 5_000 }).then(() => true, () => false);
  ok("R1.58 FO-7s3b-2 K pass: Escape closes the Undo panel and focus returns to \"Undo this batch…\"", backed, { backed });
  ok("R1.58 FO-7s3b-2 K: no sideways scroll at 375, 1024 and 1440 px", !wide.length, wide);
  ok("R1.58 FO-7s3b-2 K: axe-core finds 0 serious or critical issues (WCAG 2.2 A/AA), the page and the Undo panel", !axeAll.length, axeAll);
  ok("R1.58 FO-7s3b-2 K: no page error in the browser", !errs.length, errs);
  await pk.context().close();
} catch (e) {
  ok(`R1.58 FO-7s3b-2: the walk ran to its end (${(e as Error).message.split("\n")[0]})`, false);
}
finally { if (answerBefore !== "YES") sql(`set session_replication_role = replica; update money_payment_settings set trust_answer = '${answerBefore}', trust_answered_by = ${byBefore ? `'${byBefore.replace(/'/g, "''")}'` : "null"}, trust_answered_at = ${atBefore ? `'${atBefore}'` : "null"} where firm_id = '${A}'`); await browser.close(); }
process.exit(summary() ? 1 : 0);
