// J-111 (R1.111, client statement and period exports for the accountant; FO-7r parts 1-3, FO-7s5 #4403; Lead 16's brief
// after qa's Partial on #4573, seeded from qa's walk tests/qa/qa_r111_walk.ts W1-W3): the row's walk on an isolated copy of
// the running app (its own database and port; never :4400), in a real browser against the real routes: no fake API, no
// stubbed request. The builder's check_fo7s5_statements_browser.ts exports an EMPTY period only; this walk exports a
// NON-EMPTY one and proves the row's two clauses where the Billing person meets them:
//   W1 (clause 1) the client's Money view › Send statement: in each block (INVOICES CAD, INVOICES USD, TRUST CAD) every
//      running balance on screen is the API's, each is the line before plus the line's amount, and the closing equals the
//      ledger; two currencies are never added; fail: a planted wrong amount breaks the chain the check walks;
//   W2 Send sends and says "Statement sent to <client>";
//   W3 (clause 2) Money › Exports for today, started from the screen, READY; the Invoices, Payments, Refunds and Trust
//      ledger CSVs downloaded with the screen's own buttons; per currency, invoices − payments into operating (+ refunds)
//      equals the statement's closing − opening for the same day, and the trust ledger's rows equal the TRUST change; the
//      screen's row counts equal the files'; fail: leaving the operating payment out does not equal the statement's change;
//   W4 the next capability's first step: the concept's next step, Getting paid (concept-settings.md walk step 1), has no
//      screen on main (FO-7s1 part 3 / FO-7s2 not built), so the walk ends where the Money area starts again: the Money
//      menu's Invoices, filtered to the same day, lists the exported invoices (P-348).
// Data (Sample firm, Sample figures): three issued invoices (CAD 1,000, CAD 500, USD 400), a CAD 300 cash payment, trust Yes
// and a CAD 200 deposit, through FO-7b's and FO-7t's real API as the Owner (the invoice and trust screens are other rows'
// journeys); the client row by SQL as the money checks do (tests/lib/money-visible.ts). Re-runnable: each run makes its own
// client. US$0, no model call, live AI off. Run from prototype/ (HEADED=1 for a visible browser):
//   zsh studio/tools/isolated.sh j111 4613 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j111 4613 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_111.ts j111 4613
import { mkdirSync, readFileSync } from "node:fs";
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

const [NAME_ARG, PORT] = [process.argv[2] ?? "j111", Number(process.argv[3] ?? 4613)];
const DBNAME = `xr_studio_${NAME_ARG}`;
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, M = "/front-office/money";
const SHOTS = join(import.meta.dirname, "..", "..", "..", "..", "product", "screens", "J-111"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely, as in the other walks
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
const minor = (s: string) => Math.round(Number(s.replace(/"/g, "")) * 100);
const csv = (text: string) => text.replace(/^\uFEFF/, "").trim().split(/\r?\n/).map((l) => l.split(","));   // the walk's values hold no comma
type Line = { account: string; currency: string; amountMinor: number; balanceAfterMinor: number };
type Acct = { account: string; currency: string; openingMinor: number; closingMinor: number };
/** Walks a block's lines from its opening: true when each running balance is the one before plus the line's amount and
 *  the last equals the closing. W1's fail line feeds it a planted wrong amount to show it catches a broken chain. */
const chains = (a: Acct, lines: Line[]) => { let run0 = a.openingMinor; for (const l of lines) { if (l.balanceAfterMinor !== run0 + l.amountMinor) return false; run0 = l.balanceAfterMinor; } return run0 === a.closingMinor; };

// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "GET", "/platform/me");   // the app seeds the Sample firms at start; this only waits for it
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirmsFrontOffice(db); await db.$disconnect();
const A = sql(`select id from platform_firm where key = 'sample-firm'`), run = Date.now().toString(36).slice(-5);
if (sql(`select count(*) from money_payment_settings where firm_id = '${A}'`) === "0") sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${A}', 'seed:J-111', now())`);
const TOWNER = await signIn("sample-firm", "user-R");
const staffOf = (actor: string) => sql(`select id from platform_staff where actor_id = '${actor}' and firm_id = '${A}'`);
const role = await api(TOWNER, "PATCH", `/platform/staff/${staffOf("user-T")}/roles`, { roles: ["BILLING_FINANCE"], reason: "J-111: a Billing person" });
const TBILL = await signIn("sample-firm", "user-T");
const NAME = `J111${run} Sample`;
const PB = moneyVisible(sql, A, "person", sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'J111${run}', 'Sample', 'j111.${run}@example.org', 'seed:J-111', now()) returning id`));
const issue = async (currency: string, unitMinor: number) => {
  const d = await api(TOWNER, "POST", `${M}/invoices`, { personId: PB, currency });
  const l = await api(TOWNER, "POST", `${M}/invoices/${d.body?.id}/lines`, { kind: "FEE", description: "Fee (Sample)", unitMinor, ratePpm: 0 });
  const i = await api(TOWNER, "POST", `${M}/invoices/${d.body?.id}/issue`);
  return { id: d.body?.id as string, ok: d.status === 201 && l.status < 300 && i.status < 300, why: [d.status, l.status, i.status, i.body?.detail] };
};
const i1 = await issue("CAD", 100000), i2 = await issue("CAD", 50000), i3 = await issue("USD", 40000);
const pay = await api(TOWNER, "POST", `${M}/invoices/${i1.id}/payments`, { method: "CASH", amountMinor: 30000, currency: "CAD", reference: `J-${run}`, idempotencyKey: `j111-${run}-pay` });
const yes = await api(TOWNER, "PUT", `${M}/trust/answer`, { answer: "YES" });
const dep = await api(TOWNER, "POST", `${M}/trust/deposits`, { personId: PB, amountMinor: 20000, currency: "CAD", method: "E_TRANSFER", reference: `JT-${run}`, idempotencyKey: `j111-${run}-dep` });
ok("J-111 setup: a Billing person; three issued invoices (CAD 1,000, CAD 500, USD 400), a CAD 300 cash payment, trust Yes and a CAD 200 deposit",
  role.status < 300 && i1.ok && i2.ok && i3.ok && pay.status < 300 && yes.status === 200 && dep.status === 201,
  { role: role.status, i: [i1.why, i2.why, i3.why], pay: [pay.status, pay.body?.detail], yes: yes.status, dep: [dep.status, dep.body?.detail] });

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
let stopped = 0;
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce", acceptDownloads: true });
  await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, TBILL);
  const p: Page = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  const shot = (n: string) => p.screenshot({ path: join(SHOTS, `${n}.png`), fullPage: true });
  const serious = async (scope = "body") => (await new AxeBuilder({ page: p }).include(scope).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
    .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`);

  // ----------------------------------------------------------------------------------------------------------- W1
  await p.goto(`${BASE}/money/parties/person/${PB}`);
  await p.locator("[data-party-money], [data-party-missing], [data-party-error]").first().waitFor({ timeout: 60_000 });
  ok("J-111 W1: the Billing person opens the client's Money view and it names the client", (await p.locator("body").innerText()).includes(NAME));
  await p.getByRole("button", { name: /Send statement/ }).click();
  await p.locator("[data-statement-preview], [data-statement-empty], [data-statement-error]").first().waitFor({ timeout: 30_000 });
  await shot("w1-statement-1440");
  const st = (await api(TBILL, "GET", `${M}/parties/person/${PB}/statement?pageSize=200`)).body as { accounts: Acct[]; items: Line[] };
  const ui = await p.locator("[data-statement-account]").evaluateAll((els) => els.map((el) => ({
    account: el.getAttribute("data-statement-account"), currency: el.getAttribute("data-currency"),
    run: [...el.querySelectorAll("[data-statement-line]")].map((tr) => [...tr.querySelectorAll("td")].at(-1)?.textContent ?? ""),
    closing: el.querySelector("[data-closing]")?.textContent ?? "" })));
  const fig = (s: string) => Math.round(Number(s.replace("−", "-").replace(/[^0-9.-]/g, "")) * 100);
  for (const a of st?.accounts ?? []) {
    const u = ui.find((x) => x.account === a.account && x.currency === a.currency);
    const lines = (st.items ?? []).filter((l) => l.account === a.account && l.currency === a.currency);
    const uiRun = (u?.run ?? []).map(fig), apiRun = lines.map((l) => l.balanceAfterMinor);
    ok(`J-111 W1 pass (clause 1): ${a.account} ${a.currency}: each running balance is the one before plus the line, the screen shows the API's running balances and the closing equals the ledger (${a.closingMinor})`,
      lines.length > 0 && chains(a, lines) && JSON.stringify(uiRun) === JSON.stringify(apiRun) && fig(u?.closing ?? "") === a.closingMinor, { apiRun, uiRun, closing: u?.closing, a });
  }
  const cad = st?.accounts?.find((a) => a.account === "INVOICES" && a.currency === "CAD");
  const cadLines = (st?.items ?? []).filter((l) => l.account === "INVOICES" && l.currency === "CAD");
  ok("J-111 W1 fail: the same chain with one line's amount off by CAD 0.01 is caught (the check is not always true)",
    !!cad && cadLines.length > 1 && !chains(cad, cadLines.map((l, n) => n === 1 ? { ...l, amountMinor: l.amountMinor + 1 } : l)));
  const accts = (st?.accounts ?? []).map((a) => `${a.account} ${a.currency}`).sort().join(", ");
  ok("J-111 W1: blocks INVOICES CAD, INVOICES USD and TRUST CAD, never added across currencies; closings CAD 1,200.00, USD 400.00, trust CAD 200.00",
    accts === "INVOICES CAD, INVOICES USD, TRUST CAD" && cad?.closingMinor === 120000
      && st.accounts.find((a) => a.account === "INVOICES" && a.currency === "USD")?.closingMinor === 40000
      && st.accounts.find((a) => a.account === "TRUST")?.closingMinor === 20000, { accts, accounts: st?.accounts });
  const shownDays = await p.locator('[data-statement-line="INVOICE"] [data-statement-day]').evaluateAll((els) => els.map((e) => e.getAttribute("data-statement-day")));   // QA-881: read against the list's day in W3
  ok("J-111 W1: the statement panel has 0 serious axe findings", (await serious("[data-statement-panel]")).length === 0, await serious("[data-statement-panel]"));

  // ----------------------------------------------------------------------------------------------------------- W2
  await p.locator("[data-statement-send]").click();
  await p.locator("[data-statement-sent], [data-statement-refusal]").first().waitFor({ timeout: 30_000 });
  const sent = await p.locator("[data-statement-panel]").innerText();
  await shot("w2-sent-1440");
  ok("J-111 W2: Send says \"Statement sent to <client>\"", sent.includes(`Statement sent to ${NAME}`), sent.slice(0, 300));

  // ----------------------------------------------------------------------------------------------------------- W3
  // QA-881 (P-1026): Money uses the firm's local day everywhere, so the day typed is the firm's: the one the Invoices list
  // itself gives for the client's invoices (issuedOn), the same in Exports, the statement and the list, at any hour of the
  // nightly (it runs near 02:00 UTC, still yesterday in the Sample firm's zone)
  const listedDays = ((await api(TBILL, "GET", `${M}/invoices?partyKind=PERSON&partyId=${PB}&pageSize=50`)).body?.items as { issuedOn: string | null }[] | undefined ?? []).map((x) => x.issuedOn);
  const today = listedDays.length === 3 && listedDays.every((d) => d === listedDays[0]) && listedDays[0] ? listedDays[0] : "not known";
  ok("J-111 W3: the client's three invoices share one firm's day (issuedOn), the day this walk types", today !== "not known", listedDays);
  ok("J-111 W1 (QA-881): the statement on screen dates the three invoices on that same firm's day, never the UTC day", shownDays.length === 3 && shownDays.every((d) => d === today), { shownDays, today, utcDay: new Date().toISOString().slice(0, 10) });
  await p.goto(`${BASE}/money/invoices`);   // the Money area's home (MONEY_AREA.home); its menu shows Exports only with agent/billing:export
  const exportsLink = p.locator('[data-money-menu="Exports"]:visible').first();
  await exportsLink.waitFor({ timeout: 60_000 }); await exportsLink.click();
  await p.locator("[data-export-start]").waitFor({ timeout: 60_000 });
  const audits0 = Number(sql(`select count(*) from audit_event where action = 'money_export.created'`));
  await p.locator("[data-export-from]").fill(today); await p.locator("[data-export-to]").fill(today);
  for (const k of await p.locator("[data-export-kind]").all()) await k.check();
  await shot("w3-exports-start-1440");
  await p.locator("[data-export-go]").click();
  await p.locator('[data-export="READY"], [data-export="FAILED"]').first().waitFor({ timeout: 120_000 });
  await shot("w3-exports-ready-1440");
  const state = await p.locator("[data-export]").getAttribute("data-export");
  ok("J-111 W3: Start export from the screen ends READY with one download per file (7) and one money_export.created audit line",
    state === "READY" && (await p.locator("[data-export-file]").count()) === 7 && Number(sql(`select count(*) from audit_event where action = 'money_export.created'`)) === audits0 + 1, { state, url: p.url() });
  const files: Record<string, string[][]> = {}, shown: Record<string, number> = {};
  for (const kind of ["INVOICES", "PAYMENTS", "REFUNDS", "TRUST_LEDGER"]) {
    const li = p.locator(`[data-export-file="${kind}"]`);
    const rowsAttr = await li.locator("[data-export-rows]").getAttribute("data-export-rows").catch(() => null);
    shown[kind] = rowsAttr === null ? -1 : Number(rowsAttr);
    const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 30_000 }), li.getByRole("button").click()]);
    files[kind] = csv(readFileSync((await dl.path())!, "utf8"));
  }
  // AG-6-31 rule 2's columns: date, number, client, case, Bill to, amount, tax, currency, method, received into, …
  const mine = (k: string, cur: string) => (files[k] ?? []).slice(1).filter((r) => r[2] === NAME && r[7] === cur);
  const sum = (k: string, cur: string, only: (r: string[]) => boolean = () => true) => mine(k, cur).filter(only).reduce((s, r) => s + minor(r[5]!), 0);
  const stDay = (await api(TBILL, "GET", `${M}/parties/person/${PB}/statement?from=${today}&to=${today}&pageSize=200`)).body as { accounts: Acct[] };
  const change = (account: string, cur: string) => { const a = stDay?.accounts?.find((x) => x.account === account && x.currency === cur); return a ? a.closingMinor - a.openingMinor : null; };
  for (const cur of ["CAD", "USD"]) {
    const exported = sum("INVOICES", cur) - sum("PAYMENTS", cur, (r) => r[9] === "OPERATING") + sum("REFUNDS", cur);
    ok(`J-111 W3 pass (clause 2): today's export, ${cur}: invoices − payments into operating (+ refunds) = ${exported}, the statement's closing − opening for the same day = ${change("INVOICES", cur)}`,
      exported !== 0 && exported === change("INVOICES", cur), { inv: mine("INVOICES", cur), pay: mine("PAYMENTS", cur) });
  }
  ok("J-111 W3 fail: CAD invoices alone (the operating payment left out) do not equal the statement's change, so the sum above counts the payment",
    sum("PAYMENTS", "CAD", (r) => r[9] === "OPERATING") === 30000 && sum("INVOICES", "CAD") !== change("INVOICES", "CAD"), { inv: sum("INVOICES", "CAD"), change: change("INVOICES", "CAD") });
  const tr = (files.TRUST_LEDGER ?? []).slice(1).filter((r) => r.includes(`JT-${run}`));
  ok("J-111 W3 pass (clause 2): the trust ledger's row for the deposit is CAD 200.00 and equals the statement's TRUST change for the day",
    tr.length === 1 && minor(tr[0]![5]!) === 20000 && change("TRUST", "CAD") === 20000, { tr, change: change("TRUST", "CAD") });
  ok("J-111 W3: the screen's row counts equal the downloaded files' rows; Refunds is header-only and says \"No records in this period\"",
    ["INVOICES", "PAYMENTS", "TRUST_LEDGER"].every((k) => shown[k] === files[k]!.length - 1) && files.REFUNDS!.length === 1
      && (await p.locator('[data-export-file="REFUNDS"]').innerText()).includes("No records in this period"), { shown, lens: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, v.length - 1])) });
  ok("J-111 W3: Exports has 0 serious axe findings", (await serious()).length === 0, await serious());

  // ----------------------------------------------------------------------------------------------------------- W4
  await p.locator('[data-money-menu="Invoices"]:visible').first().click();
  await p.locator("[data-filter-from]").waitFor({ timeout: 60_000 });
  // the same firm's day as W3's export and statement (QA-881, P-1026): one date, one day, across Money
  await p.locator("[data-filter-from]").fill(today); await p.locator("[data-filter-to]").fill(today);
  const rows = p.locator("[data-invoice-row]").filter({ hasText: NAME });
  await rows.nth(2).waitFor({ timeout: 30_000 });   // the third of the client's invoices; a timeout fails the walk loudly
  await shot("w4-invoices-1440");
  const listed = await rows.count(), exportedInv = mine("INVOICES", "CAD").length + mine("INVOICES", "USD").length;
  ok("J-111 W4 (the next capability's first step): Money › Invoices, issued today, lists the client's three invoices, as many as the export's Invoices file holds",
    listed === 3 && exportedInv === 3 && p.url().includes("/money/invoices"), { listed, exportedInv, firmDay: today, utcDay: new Date().toISOString().slice(0, 10), url: p.url() });
  ok("J-111: no page error in any browser step", errors.length === 0, errors);
} catch (e) {
  stopped++; console.log(`FAIL  J-111 walk stopped: ${(e as Error).message}`);
} finally {
  await browser.close();
}
const nFailed = summary(); process.exit(nFailed + stopped ? 1 : 0);
