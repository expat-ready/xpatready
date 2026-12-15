// CP1-PORTAL-PAY (R1.62, R1.57; CP-1-60) in a browser, like a person at 1440 px: the portal's Home shows a payment to-do
// with its amount due; its Pay button opens the same no-login pay page as the emailed link (invoice number and amount due
// the same); the emailed link still opens it afterwards; once paid by hand the to-do is gone; a Pay on an invoice paid
// since Home loaded tells it in the To do section with focus there (review R2-1). Each with a pass and a fail,
// on an isolated copy (its own database and port, never :4400), CP1-STILLNEEDED's Sample family and one Sample invoice
// (its draft given the case by SQL: no route puts a case on an invoice yet). US$0, live AI off, the fake card rail.
//   zsh studio/tools/isolated.sh cp1payb 4435 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_cp1_portal_pay_browser.ts 4435 xr_studio_cp1payb
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { recorder } from "./runtime/api.ts";
import { cp1Family, REP } from "./runtime/cp1-family.ts";
import { moneyVisible } from "./lib/money-visible.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4435), DBNAME = process.argv[3] ?? "xr_studio_cp1payb";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = join(import.meta.dirname, "..", "..", "..", "product", "screens", "CP1-PORTAL-PAY", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
try {
  const F = await cp1Family(PORT, DBNAME, "payweb");
  const { caseId, A, api, sql } = F;
  const BASE = `http://localhost:${PORT}`, home = `${BASE}/portal/sample-firm`;
  const firm = sql(`select id from platform_firm where key = 'sample-firm'`);
  sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${firm}', 'seed:CP1-PORTAL-PAY', now()) on conflict (firm_id) do nothing`);
  const person = sql(`select cc.fo_person_id from case_client cc join runtime_case k on k.client_id = cc.id where k.id = '${caseId}'`);
  moneyVisible((q) => sql(q), firm, "person", person);
  const TR = (await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId: REP, secondStep: true })).body?.token as string ?? "";
  const d = await api(TR, "POST", "/front-office/money/invoices", { personId: person, currency: "CAD" }), id = String(d.body?.id ?? "");
  sql(`update money_invoice set case_id = '${caseId}' where id = '${id}'`);
  await api(TR, "POST", `/front-office/money/invoices/${id}/lines`, { kind: "FEE", description: "Professional fee: application review (Sample)", unitMinor: 138500 });
  const iss = await api(TR, "POST", `/front-office/money/invoices/${id}/issue`), number = String((iss.body?.invoice as { number?: string } | undefined)?.number ?? "");
  const emailed = await api(TR, "POST", `/front-office/money/invoices/${id}/pay-link`), emailPath = new URL(String(emailed.body?.url ?? "http://x/")).pathname;
  await api(TR, "PUT", `/platform/cases/${caseId}/portal-switch`, { on: true });
  ok("PAYB setup: Client A's portal, one issued invoice on the case (CAD 1,385.00), its emailed link, the portal on",
    !!A.token && /^INV-/.test(number) && emailed.status === 200 && emailPath.startsWith("/money/pay/"), [A.detail, iss.status, emailed.status]);

  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-portal-session")) sessionStorage.setItem("xr-portal-session", JSON.stringify({ token: t, firmKey: "sample-firm", expiresAt: Date.now() + 3_000_000 })); }, A.token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  const settled = (pg: Page) => pg.waitForFunction(() => { const s = document.querySelector("[data-portal-todos]")?.getAttribute("data-portal-todos"); return s === "todos" || s === "empty" || s === "error"; }, undefined, { timeout: 30_000 }).then(() => true, () => false);
  const row = p.locator(`[data-portal-todo="${caseId}~pay:${id}"]`);

  // ----------------------------------------------------------------------------------------------------- B1: Home
  await p.goto(home); await settled(p);
  ok("PAYB B1 pass: Home's To do shows the payment to-do: \"Pay Invoice <number>\", \"To pay\", \"Amount due CAD 1,385.00\"",
    (await row.count()) === 1 && (await row.locator("[data-todo-door=pay]").textContent()) === `Pay Invoice ${number}` && (await row.locator("[data-todo-status-words]").textContent()) === "To pay"
    && (await row.locator("[data-todo-amount]").textContent()) === "Amount due CAD 1,385.00", await row.textContent().catch(() => null));
  const axeHome = (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
  ok("PAYB B1 fail: no accessibility violation on Home with the payment to-do (axe, WCAG 2.2 AA)", axeHome.length === 0, axeHome);
  await p.screenshot({ path: join(SHOTS, "home-1440.png"), fullPage: true });

  // ----------------------------------------------------------------------------------------------------- B1b (review I3, I4)
  { const phone = await browser.newContext({ viewport: { width: 375, height: 800 }, reducedMotion: "reduce" });
    await phone.addInitScript((t) => { if (!sessionStorage.getItem("xr-portal-session")) sessionStorage.setItem("xr-portal-session", JSON.stringify({ token: t, firmKey: "sample-firm", expiresAt: Date.now() + 3_000_000 })); }, A.token);
    const m = await phone.newPage(); m.on("pageerror", (e) => errs.push(e.message)); await m.goto(home); await settled(m);
    const btn = m.locator(`[data-portal-todo="${caseId}~pay:${id}"] [data-todo-door=pay]`), h = (await btn.boundingBox())?.height ?? 0;
    ok("PAYB B1b pass (review I3, UXL-09): at 375 px the Pay button is at least 44 px tall", h >= 44, h);
    for (const [status, want, words] of [[500, "failed", "Check your connection"], [429, "tooMany", "Wait a minute"]] as const) {
      await m.route("**/api/portal/todos/*/pay", (r) => r.fulfill({ status, contentType: "application/problem+json", body: JSON.stringify({ status, title: "x", detail: "x" }) }));
      await btn.focus(); await m.keyboard.press("Enter");
      const said = m.locator(`[data-todo-pay-failed="${want}"]`); await said.waitFor({ timeout: 10_000 }).catch(() => undefined);
      const focused = await m.evaluate(() => document.activeElement?.getAttribute("data-todo-pay-failed") ?? document.activeElement?.tagName ?? null);
      ok(`PAYB B1b fail (review I4): a ${status} on Pay: the message "${words}…" shows and takes focus (never lost to the page)`, (await said.textContent().catch(() => ""))?.includes(words) === true && focused === want, { focused });
      await m.unroute("**/api/portal/todos/*/pay");
      await m.reload(); await settled(m);
    }
    await phone.close(); }

  // ----------------------------------------------------------------------------------------------------- B2: Pay
  await row.locator("[data-todo-door=pay]").click();
  await p.waitForURL(/\/money\/pay\/[0-9a-f]{32}\.[A-Za-z0-9_-]{43}$/, { timeout: 30_000 }).catch(() => undefined);
  await p.locator("[data-pay-number]").waitFor({ timeout: 30_000 }).catch(() => undefined);
  const portalPath = new URL(p.url()).pathname, shownN = await p.locator("[data-pay-number]").textContent().catch(() => null), shownDue = await p.locator("[data-pay-due]").textContent().catch(() => null);
  await p.screenshot({ path: join(SHOTS, "pay-from-portal-1440.png"), fullPage: true });
  ok("PAYB B2 pass: Pay opens the no-login pay page for that invoice: its number and \"CAD 1,385.00\" due",
    portalPath.startsWith("/money/pay/") && shownN === number && shownDue === "CAD 1,385.00", { portalPath, shownN, shownDue });
  ok("PAYB B2 fail: it is not the emailed link's address (a fresh portal link), and no sign-in was asked", portalPath !== emailPath && (await p.locator("input[type=password]").count()) === 0, portalPath);

  // ----------------------------------------------------------------------------------------------------- B3: the email
  const e = await ctx.newPage(); await e.goto(`${BASE}${emailPath}`); await e.locator("[data-pay-number]").waitFor({ timeout: 30_000 }).catch(() => undefined);
  ok("PAYB B3 pass: the emailed link still opens the same page: the same number and amount due",
    (await e.locator("[data-pay-number]").textContent().catch(() => null)) === number && (await e.locator("[data-pay-due]").textContent().catch(() => null)) === shownDue);

  // ----------------------------------------------------------------------------------------------------- B4: paid
  const settle = await api(TR, "POST", `/front-office/money/invoices/${id}/payments`, { method: "E_TRANSFER", amountMinor: 138500, idempotencyKey: `cp1payb-${F.run}` });
  await p.goto(home); await settled(p);
  ok("PAYB B4 fail: paid in full by hand: the payment to-do is gone from Home", settle.status < 300 && (await row.count()) === 0, settle.status);
  await e.reload(); await e.locator("[data-pay-state]").first().waitFor({ timeout: 30_000 }).catch(() => undefined);
  ok("PAYB B4 fail: the emailed link no longer offers payment once paid", (await e.locator("[data-pay-number]").count()) === 0, await e.locator("body").textContent().catch(() => null));
  // ----------------------------------------------------------------------------------------------------- B5 (review R2-1)
  // A second invoice, paid by hand after Home has loaded: the Pay answers 404, the row goes at the refetch, and the To do
  // section says so, naming the invoice, with focus on that message (never lost to the page).
  const d2 = await api(TR, "POST", "/front-office/money/invoices", { personId: person, currency: "CAD" }), id2 = String(d2.body?.id ?? "");
  sql(`update money_invoice set case_id = '${caseId}' where id = '${id2}'`);
  await api(TR, "POST", `/front-office/money/invoices/${id2}/lines`, { kind: "FEE", description: "Professional fee: follow-up (Sample)", unitMinor: 20000 });
  const n2 = String(((await api(TR, "POST", `/front-office/money/invoices/${id2}/issue`)).body?.invoice as { number?: string } | undefined)?.number ?? "");
  await p.goto(home); await settled(p);
  const row2 = p.locator(`[data-portal-todo="${caseId}~pay:${id2}"]`), had2 = await row2.count();
  await api(TR, "POST", `/front-office/money/invoices/${id2}/payments`, { method: "E_TRANSFER", amountMinor: 20000, idempotencyKey: `cp1payb2-${F.run}` });
  await row2.locator("[data-todo-door=pay]").focus(); await p.keyboard.press("Enter");
  const goneMsg = p.locator(`[data-todo-pay-failed="gone"]`); await goneMsg.waitFor({ timeout: 10_000 }).catch(() => undefined);
  await p.waitForFunction((sel) => !document.querySelector(sel), `[data-portal-todo="${caseId}~pay:${id2}"]`, { timeout: 15_000 }).catch(() => undefined);
  await p.waitForTimeout(1_000);
  const focusNow = await p.evaluate(() => document.activeElement?.getAttribute("data-todo-pay-failed") ?? document.activeElement?.tagName ?? null);
  ok("PAYB B5 pass (review R2-1): Pay on an invoice paid since Home loaded: the row goes and To do says the invoice may be paid already",
    had2 === 1 && (await row2.count()) === 0 && ((await goneMsg.textContent().catch(() => "")) ?? "").includes(`Invoice ${n2}`) && ((await goneMsg.textContent().catch(() => "")) ?? "").includes("may be paid already"), { had2, n2, msg: await goneMsg.textContent().catch(() => null) });
  ok("PAYB B5 fail (review R2-1): focus is on that message after the row goes, never on the page body", focusNow === "gone", focusNow);
  ok("PAYB run: no page error", errs.length === 0, errs);
} catch (err) {
  ok("PAYB run: no exception", false, String((err as Error)?.stack ?? err).slice(0, 600));
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
