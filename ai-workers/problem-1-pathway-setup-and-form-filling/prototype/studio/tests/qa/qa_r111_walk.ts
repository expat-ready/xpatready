// qa walk of R1.111 (client statement and period exports for the accountant; FO-7r parts 1-3, FO-7s5 #4403), independent of
// the builder's check_fo7s5_statements_browser.ts, which proves an EMPTY period's export only. This walk takes a NON-EMPTY
// period through the screens and checks the row's two clauses where a person meets them:
//   W1 the statement preview's running balance, line by line, is the line before plus the line's amount, and each
//      account's closing equals the API's ledger (clause 1);
//   W2 Send statement sends and says to whom;
//   W3 Money › Exports for today: started from the screen, READY, the Invoices, Payments and Trust ledger CSVs downloaded
//      with the screen's own buttons; per currency, invoices − payments into operating equals the statement's INVOICES
//      closing − opening, and the client's trust ledger rows sum to the TRUST change (clause 2); the screen's row
//      counts equal the files';
//   W4 wrong input: To before From is refused on the field, nothing starts; no file chosen is refused;
//   W5 walls: a Case Officer (no agent/billing:export) at /money/exports by URL is refused in words; another firm's
//      person at this export's address sees "Export not found";
//   W6 reload mid-way: reloading the export's address shows the same export; 400/1024/1440 px no sideways scroll; axe 0
//      serious on Exports and the statement panel.
// Sample firm, Sample figures; its own isolated copy (never :4400); US$0, live AI off. Run from studio/:
//   tsx --tsconfig api/tsconfig.json tests/qa/qa_r111_walk.ts <port> <db> <shots dir>
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { moneyVisible } from "../lib/money-visible.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME, SHOTS] = [Number(process.argv[2]), process.argv[3], process.argv[4] ?? "/tmp"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, M = "/front-office/money";
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- read loosely
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const signIn = async (firmKey: string, actorId: string) => (await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true })).body?.token as string;
const minor = (s: string) => Math.round(Number(s.replace(/"/g, "")) * 100);
const csv = (text: string) => text.replace(/^\uFEFF/, "").trim().split(/\r?\n/).map((l) => l.split(","));   // the walk's values hold no comma

// ---------------------------------------------------------------- data (Sample; the API, as the check's fixtures)
await api(null, "GET", "/platform/me");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirmsFrontOffice(db); await db.$disconnect();
const A = sql(`select id from platform_firm where key = 'sample-firm'`), run = Date.now().toString(36).slice(-5);
if (sql(`select count(*) from money_payment_settings where firm_id = '${A}'`) === "0") sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${A}', 'seed:qa-r111', now())`);
const TOWNER = await signIn("sample-firm", "user-R");
const staffOf = (actor: string) => sql(`select id from platform_staff where actor_id = '${actor}' and firm_id = '${A}'`);
await api(TOWNER, "PATCH", `/platform/staff/${staffOf("user-T")}/roles`, { roles: ["BILLING_FINANCE"], reason: "qa R1.111 walk: a Billing person" });
const TBILL = await signIn("sample-firm", "user-T"), TOFFICER = await signIn("sample-firm", "user-O"), TSOLO = await signIn("sample-solo", "user-S");
const NAME = `Walk${run} Sample`;
const PB = moneyVisible(sql, A, "person", sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Walk${run}', 'Sample', 'qa111.${run}@example.org', 'seed:qa-r111', now()) returning id`));
const issue = async (currency: string, unitMinor: number) => {
  const d = await api(TOWNER, "POST", `${M}/invoices`, { personId: PB, currency });
  await api(TOWNER, "POST", `${M}/invoices/${d.body?.id}/lines`, { kind: "FEE", description: "Fee (Sample)", unitMinor, ratePpm: 0 });
  const i = await api(TOWNER, "POST", `${M}/invoices/${d.body?.id}/issue`);
  return { id: d.body?.id as string, ok: i.status < 300 };
};
const i1 = await issue("CAD", 100000), i2 = await issue("CAD", 50000), i3 = await issue("USD", 40000);
const pay = await api(TOWNER, "POST", `${M}/invoices/${i1.id}/payments`, { method: "CASH", amountMinor: 30000, currency: "CAD", reference: `W-${run}`, idempotencyKey: `w-${run}-pay` });
const yes = await api(TOWNER, "PUT", `${M}/trust/answer`, { answer: "YES" });
const dep = await api(TOWNER, "POST", `${M}/trust/deposits`, { personId: PB, amountMinor: 20000, currency: "CAD", method: "E_TRANSFER", reference: `WT-${run}`, idempotencyKey: `wt-${run}` });
ok("setup: three issued invoices (CAD 1,000, CAD 500, USD 400), a CAD 300 cash payment, trust Yes and a CAD 200 deposit", i1.ok && i2.ok && i3.ok && pay.status < 300 && yes.status === 200 && dep.status === 201,
  { pay: [pay.status, pay.body?.detail], yes: yes.status, dep: [dep.status, dep.body?.detail] });

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errs: string[] = [];
const tab = async (token: string, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true, reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const shot = (p: Page, n: string) => p.screenshot({ path: join(SHOTS, `r111-${n}.png`), fullPage: true });
const serious = async (p: Page, scope = "body") => (await new AxeBuilder({ page: p }).include(scope).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
  .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const exportsPage = async (p: Page, q = "") => { await p.goto(`${BASE}/money/exports${q}`); await p.locator("[data-export-start], [data-export], [data-export-missing], [data-export-error], [data-exports-refused]").first().waitFor({ timeout: 60_000 }); };

let failed = 0;
try {
  // ---------------------------------------------------------------- W1, W2: the statement on the client's Money view
  const pb = await tab(TBILL);
  await pb.goto(`${BASE}/money/parties/person/${PB}`);
  await pb.locator("[data-party-money], [data-party-missing], [data-party-error]").first().waitFor({ timeout: 60_000 });
  ok("W1: the Billing person opens the client's Money view and it shows the client's name", (await pb.locator("body").innerText()).includes(NAME));
  await pb.locator("[data-send-statement]").click();
  await pb.locator("[data-statement-preview], [data-statement-empty], [data-statement-error]").first().waitFor({ timeout: 30_000 });
  await shot(pb, "statement-preview");
  const st = (await api(TBILL, "GET", `${M}/parties/person/${PB}/statement?pageSize=200`)).body;
  const ui = await pb.locator("[data-statement-account]").evaluateAll((els) => els.map((el) => ({
    account: el.getAttribute("data-statement-account"), currency: el.getAttribute("data-currency"),
    rows: [...el.querySelectorAll("[data-statement-line]")].map((tr) => [...tr.querySelectorAll("td")].map((td) => td.textContent ?? "")),
    closing: el.querySelector("[data-closing]")?.textContent ?? "" })));
  const fig = (s: string) => { const m = s.replace(/[^0-9.\-−]/g, "").replace("−", "-"); return Math.round(Number(m) * 100); };
  for (const a of st?.accounts ?? []) {
    const u = ui.find((x) => x.account === a.account && x.currency === a.currency);
    let run0 = a.openingMinor, chain = true;
    const lines = (st.items ?? []).filter((l: any) => l.account === a.account && l.currency === a.currency);   // eslint-disable-line @typescript-eslint/no-explicit-any -- as answered
    for (const l of lines) { if (l.balanceAfterMinor !== run0 + l.amountMinor) chain = false; run0 = l.balanceAfterMinor; }
    const uiRun = (u?.rows ?? []).map((r) => fig(r.at(-1) ?? "")), apiRun = lines.map((l: any) => l.balanceAfterMinor);   // eslint-disable-line @typescript-eslint/no-explicit-any -- as answered
    ok(`W1 clause 1: ${a.account} ${a.currency}: each running balance is the one before plus the line (API), the screen shows the same running balances and the closing equals the ledger (${a.closingMinor})`,
      chain && run0 === a.closingMinor && JSON.stringify(uiRun) === JSON.stringify(apiRun) && fig(u?.closing ?? "") === a.closingMinor, { apiRun, uiRun, closing: u?.closing, a: { o: a.openingMinor, c: a.closingMinor } });
  }
  const accts = (st?.accounts ?? []).map((a: any) => `${a.account} ${a.currency}`).sort().join(", ");   // eslint-disable-line @typescript-eslint/no-explicit-any -- as answered
  ok("W1: the statement has INVOICES CAD, INVOICES USD and TRUST CAD, never added across currencies; CAD closing 1,200.00, USD 400.00, trust 200.00",
    accts === "INVOICES CAD, INVOICES USD, TRUST CAD" && st.accounts.find((a: any) => a.account === "INVOICES" && a.currency === "CAD")?.closingMinor === 120000   // eslint-disable-line @typescript-eslint/no-explicit-any -- as answered
      && st.accounts.find((a: any) => a.account === "TRUST")?.closingMinor === 20000, accts);   // eslint-disable-line @typescript-eslint/no-explicit-any -- as answered
  ok("W6: the statement panel has 0 serious axe findings", (await serious(pb, "[data-statement-panel]")).length === 0, await serious(pb, "[data-statement-panel]"));
  await pb.locator("[data-statement-send]").click();
  await pb.locator("[data-statement-sent], [data-statement-refusal]").first().waitFor({ timeout: 30_000 });
  const sentText = await pb.locator("[data-statement-panel]").innerText();
  await shot(pb, "statement-sent");
  ok("W2: Send statement says it was sent and to whom", /sent/i.test(sentText) && sentText.includes(NAME), sentText.slice(0, 300));

  // ---------------------------------------------------------------- W4: wrong input on Exports
  const px = await tab(TBILL);
  await exportsPage(px);
  // QA-881 (P-1026): Exports and the statement cut the firm's days; the form opens on the firm's today (GET exports/period)
  const today = await px.locator("[data-export-to]").inputValue(), yday = new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);   // utc-day: calendar arithmetic on the firm's day
  await shot(px, "exports-start");
  const jobs0 = sql(`select count(*) from audit_event where action = 'money_export.created'`);
  await px.locator("[data-export-from]").fill(today); await px.locator("[data-export-to]").fill(yday);
  await px.locator("[data-export-go]").click(); await px.waitForTimeout(1500);
  const toErr = await px.locator("[data-export-start]").innerText();
  await shot(px, "exports-to-before-from");
  ok("W4: To before From: a message in plain words on the form and no export starts", /before|after|earlier|later/i.test(toErr) && !(await px.locator("[data-export]").count()) && sql(`select count(*) from audit_event where action = 'money_export.created'`) === jobs0, toErr.slice(0, 400));
  await px.locator("[data-export-to]").fill(today);
  for (const k of await px.locator("[data-export-kind]").all()) if (await k.isChecked()) await k.uncheck();
  await px.locator("[data-export-go]").click();
  ok("W4: no file chosen: \"Choose at least one file.\" and nothing starts", await px.locator("[data-export-none]").isVisible() && sql(`select count(*) from audit_event where action = 'money_export.created'`) === jobs0);
  for (const k of await px.locator("[data-export-kind]").all()) await k.check();

  // ---------------------------------------------------------------- W3: a non-empty export from the screen (clause 2)
  await px.locator("[data-export-go]").click();
  await px.locator('[data-export="READY"], [data-export="FAILED"]').first().waitFor({ timeout: 120_000 });
  await shot(px, "exports-ready");
  const url = px.url(), state = await px.locator("[data-export]").getAttribute("data-export");
  ok("W3: Start export from the screen ends READY with a download per file", state === "READY" && (await px.locator("[data-export-file]").count()) === 7, { state, url });
  const files: Record<string, string[][]> = {}, shown: Record<string, number> = {};
  for (const kind of ["INVOICES", "PAYMENTS", "TRUST_LEDGER", "REFUNDS"]) {
    const li = px.locator(`[data-export-file="${kind}"]`);
    const rowsAttr = await li.locator("[data-export-rows]").getAttribute("data-export-rows").catch(() => null);
    shown[kind] = rowsAttr === null ? -1 : Number(rowsAttr);
    const [dl] = await Promise.all([px.waitForEvent("download", { timeout: 30_000 }), li.locator("button").click()]);
    files[kind] = csv(readFileSync((await dl.path())!, "utf8"));
  }
  const mine = (k: string, cur: string) => (files[k] ?? []).slice(1).filter((r) => r[2] === NAME && r[7] === cur);
  const sum = (k: string, cur: string, only: (r: string[]) => boolean = () => true) => mine(k, cur).filter(only).reduce((s, r) => s + minor(r[5]!), 0);
  const stDay = (await api(TBILL, "GET", `${M}/parties/person/${PB}/statement?from=${today}&to=${today}&pageSize=200`)).body;
  for (const cur of ["CAD", "USD"]) {
    const exported = sum("INVOICES", cur) - sum("PAYMENTS", cur, (r) => r[9] === "OPERATING") + sum("REFUNDS", cur);
    const a = stDay.accounts.find((x: any) => x.account === "INVOICES" && x.currency === cur);   // eslint-disable-line @typescript-eslint/no-explicit-any -- as answered
    ok(`W3 clause 2: today's export ${cur}: invoices − payments into operating (+ refunds) = ${exported}, the statement's closing − opening = ${a ? a.closingMinor - a.openingMinor : "none"}`,
      !!a && exported === a.closingMinor - a.openingMinor && exported !== 0, { inv: mine("INVOICES", cur), pay: mine("PAYMENTS", cur) });
  }
  const tr = (files.TRUST_LEDGER ?? []).slice(1).filter((r) => r[3] === `WT-${run}` || r[4] === NAME || r[1] === NAME);
  const tA = stDay.accounts.find((x: any) => x.account === "TRUST");   // eslint-disable-line @typescript-eslint/no-explicit-any -- as answered
  ok("W3 clause 2: the trust ledger's row for the deposit is CAD 200.00 and the TRUST change on the statement is the same",
    tr.length >= 1 && tr.reduce((s, r) => s + minor(r[5]!), 0) === 20000 && !!tA && tA.closingMinor - tA.openingMinor === 20000, { tr, tA });
  ok("W3: the screen's row counts equal the downloaded files' rows (Refunds: \"No records in this period\" and header only)",
    ["INVOICES", "PAYMENTS", "TRUST_LEDGER"].every((k) => shown[k] === files[k]!.length - 1) && files.REFUNDS!.length === 1
      && (await px.locator('[data-export-file="REFUNDS"]').innerText()).includes("No records in this period"), { shown, lens: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, v.length - 1])) });
  const audit = sql(`select count(*) from audit_event where action = 'money_export.created'`);
  ok("W3 underneath: the export wrote one money_export.created audit line", Number(audit) === Number(jobs0) + 1, { audit, jobs0 });

  // ---------------------------------------------------------------- W6: reload, widths, axe
  await px.reload(); await px.locator("[data-export]").first().waitFor({ timeout: 30_000 });
  ok("W6: reloading the export's address shows the same export, READY", px.url() === url && (await px.locator("[data-export]").getAttribute("data-export")) === "READY");
  ok("W6: Exports has 0 serious axe findings", (await serious(px)).length === 0, await serious(px));
  for (const w of [400, 1024, 1440]) {
    const pw = await tab(TBILL, w); await pw.goto(url); await pw.locator("[data-export]").first().waitFor({ timeout: 30_000 });
    await pw.goto(`${BASE}/money/parties/person/${PB}`); await pw.locator("[data-send-statement]").click();
    await pw.locator("[data-statement-preview]").waitFor({ timeout: 30_000 });
    const sw = await sideways(pw); await shot(pw, `statement-${w}`);
    ok(`W6: ${w} px: the statement panel has no sideways scroll`, !sw);
    await pw.context().close();
  }

  // ---------------------------------------------------------------- W5: walls
  const po = await tab(TOFFICER); await exportsPage(po);
  ok("W5: a Case Officer at /money/exports by URL is refused in words", await po.locator("[data-exports-refused]").isVisible(), (await po.locator("body").innerText()).slice(0, 200));
  const ps = await tab(TSOLO); await ps.goto(url); await ps.locator("[data-export-missing], [data-export-error], [data-exports-refused], [data-export]").first().waitFor({ timeout: 60_000 });
  const solo = await ps.locator("body").innerText();
  ok("W5: another firm's person at this export's address sees \"Export not found\" and no file", solo.includes("Export not found") && !(await ps.locator("[data-export-file]").count()), solo.slice(0, 300));
  ok("no page error in any tab", errs.length === 0, errs);
} catch (e) {
  failed++; console.log(`FAIL  walk stopped: ${(e as Error).message}`);
} finally {
  await browser.close();
}
const nFailed = summary(); process.exit(nFailed + failed ? 1 : 0);
