// QA1321-INVOICE-CASE (R1.62 client portal, R1.56 client invoices; qa QA-1321, GJ10): the "Case" picker on an invoice
// draft's detail page, walked in a browser on an isolated copy (its own database and port, never :4400), with the API and
// the database read underneath. CP1-STILLNEEDED's Sample family (tests/runtime/cp1-family.ts). Each line a pass and a fail:
//   P1  a staff member opens their draft for Client A: the picker lists Client A's own case by its number (never Client
//       B's), "No case" chosen; they choose the case with the keyboard only and press Save case: the page says it is saved,
//       the header shows the case, the database holds it; fail: choosing alone saves nothing (only Save case writes).
//   P2  the draft is issued through the firm's routes: Client A's portal Home shows "Pay Invoice INV-…" with the amount
//       due, and Pay opens the no-login pay page (the same number, no password asked); fail: a draft left at "No case",
//       issued, is not on Home.
//   P3  an issued invoice shows no picker (its case is fixed); a person who may not edit the draft (someone else's,
//       without agent/invoice:edit) sees no picker.
//   P4  the server's refusal is said on the page: the draft is issued in another tab, Save case answers the 409's words,
//       nothing is saved.
//   P5  axe-core 0 serious (WCAG 2.2 A/AA) on the draft's page with the picker at 375, 1024 and 1440 px, no sideways
//       scroll, the select and the button at least 44 px tall at 375; fail: the same axe run finds an unlabelled field we add.
// Sample people and amounts only; US$0, live AI off. Screenshots (deviceScaleFactor 1) in product/screens/QA1321-INVOICE-CASE/build/ (git-ignored).
// Run from prototype/:
//   zsh studio/tools/isolated.sh qa1321b 4437 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_qa1321_invoice_case_browser.ts 4437 xr_studio_qa1321b
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Locator, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { recorder } from "./runtime/api.ts";
import { cp1Family, REP } from "./runtime/cp1-family.ts";
import { moneyVisible } from "./lib/money-visible.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const { ok, summary } = recorder();
const PORT = Number(process.argv[2] ?? 4437), DBNAME = process.argv[3] ?? "xr_studio_qa1321b";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, M = "/front-office/money/invoices";
const SHOTS = join(import.meta.dirname, "..", "..", "..", "product", "screens", "QA1321-INVOICE-CASE", "build"); mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];

try {
  const F = await cp1Family(PORT, DBNAME, "q1321b");
  const { sql, api, caseId, A, B } = F;
  const firm = sql(`select id from platform_firm where key = 'sample-firm'`);
  sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${firm}', 'seed:QA1321', now()) on conflict (firm_id) do nothing`);
  const clientOf = (k: string) => sql(`select cc.fo_person_id from case_client cc join runtime_case k on k.client_id = cc.id where k.id = '${k}'`);
  const personA = clientOf(caseId), caseB = ((await api(B.token, "GET", "/portal/cases")).body as unknown as { caseId: string }[] | null)?.[0]?.caseId ?? "";
  moneyVisible((q) => sql(q), firm, "person", personA);
  const label = sql(`select case_number from runtime_case where id = '${caseId}'`), labelB = sql(`select case_number from runtime_case where id = '${caseB}'`);
  const signIn = async (actorId: string) => (await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId, secondStep: true })).body?.token as string ?? "";
  const TR = await signIn(REP), TO = await signIn("user-O");
  await api(TR, "PUT", `/platform/cases/${caseId}/portal-switch`, { on: true });
  const draft = async () => { const d = await api(TR, "POST", M, { personId: personA, currency: "CAD" }), id = String(d.body?.id ?? ""); await api(TR, "POST", `${M}/${id}/lines`, { kind: "FEE", description: "Professional fee: application review (Sample)", unitMinor: 138500 }); return id; };
  const D1 = await draft(), DNONE = await draft(), D4 = await draft();
  const stored = (id: string) => sql(`select coalesce(case_id::text, '') from money_invoice where id = '${id}'`);
  ok("Q1321b setup: the Sample family, Client A's portal on, three drafts for Client A made through the firm's routes (no case)", !!caseId && !!caseB && !!label && !!D1 && !!DNONE && !!D4 && stored(D1) === "", { label, labelB });

  const staffTab = async (token: string, width = 1440) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
    await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
  };
  const open = async (p: Page, id: string, picker = true) => {
    await p.goto(`${BASE}/money/invoices/${id}`); await p.locator("[data-invoice-number]").waitFor({ timeout: 60_000 });
    if (picker) await p.locator("[data-case-select], [data-case-none], [data-case-error]").first().waitFor({ timeout: 30_000 });
  };
  const reach = async (p: Page, target: Locator, max = 80) => {
    for (let i = 0; i < max; i++) { if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return; await p.keyboard.press("Tab"); }
    throw new Error("not reached by Tab");
  };
  const serious = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
    .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`);

  // ----------------------------------------------------------------------------------------------------- P1
  const p = await staffTab(TR); await open(p, D1);
  const select = p.locator("[data-case-select]"), save = p.locator("[data-case-save]");
  const options = await select.locator("option").allInnerTexts();
  ok("Q1321b P1 pass: the draft's page shows a labelled \"Case\" list: \"No case\" (chosen) and Client A's own case by its number, never Client B's",
    (await p.getByLabel("Case", { exact: true }).count()) === 1 && JSON.stringify(options) === JSON.stringify(["No case", label]) && !options.includes(labelB) && (await select.inputValue()) === "", options);
  await reach(p, select); await p.keyboard.press("ArrowDown");   // keyboard only: the next option is the case
  const chosen = await select.inputValue();
  ok("Q1321b P1 fail: choosing a case alone saves nothing (only Save case writes)", chosen === caseId && stored(D1) === "", { chosen, stored: stored(D1) });
  await reach(p, save); await p.keyboard.press("Enter");
  await p.locator("[data-case]").waitFor({ timeout: 30_000 });
  const said = await p.locator("[data-case-done]").innerText(), header = await p.locator("[data-case]").innerText();
  await p.screenshot({ path: join(SHOTS, "q1321-draft-case-saved-1440.png"), fullPage: true });
  // Break F3: focus is back on Save case after the save (the button is disabled while it saves). Break F1: a stale page.
  await p.waitForFunction(() => (document.activeElement as HTMLElement | null)?.hasAttribute("data-case-save"), undefined, { timeout: 10_000 });
  const focusBack = await save.evaluate((el) => el === document.activeElement);
  const elsewhere = await api(TR, "PUT", `${M}/${D1}/case`, { caseId: null });   // the case is removed in another session; this page still shows it
  await save.click(); await p.waitForFunction(() => /^Saved/.test(document.querySelector("[data-case-done]")?.textContent ?? ""), undefined, { timeout: 30_000 });
  ok("Q1321b P1 pass (break F3, F1): after the save, focus is on Save case again; on a page whose copy is stale (the case removed elsewhere), Save case still saves what the page shows",
    focusBack && elsewhere.status === 200 && stored(D1) === caseId, { focusBack, elsewhere: elsewhere.status, stored: stored(D1) });
  ok("Q1321b P1 pass: with the keyboard only, Save case saves it: the page says so, the header shows the case, the database holds it",
    said === `Saved: this draft is for case ${label}.` && header === label && stored(D1) === caseId && (await select.inputValue()) === caseId, { said, header, stored: stored(D1) });

  // ----------------------------------------------------------------------------------------------------- P2
  const iss = await api(TR, "POST", `${M}/${D1}/issue`), number = String((iss.body?.invoice as { number?: string } | undefined)?.number ?? "");
  const issNone = await api(TR, "POST", `${M}/${DNONE}/issue`);
  const cctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await cctx.addInitScript((t) => { sessionStorage.setItem("xr-portal-session", JSON.stringify({ token: t, firmKey: "sample-firm", expiresAt: Date.now() + 3_000_000 })); }, A.token);
  const c = await cctx.newPage(); c.on("pageerror", (e) => errs.push(e.message));
  await c.goto(`${BASE}/portal/sample-firm`);
  const payRow = c.locator(`[data-portal-todo="${caseId}~pay:${D1}"]`); await payRow.waitFor({ timeout: 60_000 });
  const rowText = (await payRow.innerText()).replace(/\s+/g, " ");
  await c.screenshot({ path: join(SHOTS, "q1321-portal-home-pay-1440.png"), fullPage: true });
  ok("Q1321b P2 pass: once issued, Client A's portal Home shows \"Pay Invoice INV-…\", \"To pay\" and \"Amount due CAD 1,385.00\"",
    /^INV-/.test(number) && rowText.includes(`Pay Invoice ${number}`) && rowText.includes("To pay") && rowText.includes("Amount due CAD 1,385.00"), { iss: iss.status, rowText });
  ok("Q1321b P2 fail: the draft left at \"No case\", issued, is not on Client A's Home", issNone.status === 200 && (await c.locator(`[data-portal-todo$="pay:${DNONE}"]`).count()) === 0 && (await c.locator("[data-todo-door=pay]").count()) === 1);
  await payRow.locator("[data-todo-door=pay]").focus(); await c.keyboard.press("Enter");
  await c.waitForURL(/\/money\/pay\//, { timeout: 30_000 }); await c.locator("[data-pay-number]").waitFor({ timeout: 30_000 });
  await c.screenshot({ path: join(SHOTS, "q1321-pay-page-1440.png"), fullPage: true });
  ok("Q1321b P2 pass: Pay opens the no-login pay page for that invoice: the same number and \"CAD 1,385.00\" due, no password asked",
    (await c.locator("[data-pay-number]").textContent()) === number && (await c.locator("[data-pay-due]").textContent()) === "CAD 1,385.00" && (await c.locator("input[type=password]").count()) === 0, c.url().replace(/[0-9a-f]{20,}.*/, "…"));
  await cctx.close();

  // ----------------------------------------------------------------------------------------------------- P3
  await open(p, D1, false); await p.locator("[data-action=DOWNLOAD_PDF]").waitFor({ timeout: 30_000 });
  ok("Q1321b P3 fail: an issued invoice shows no Case picker (its case is fixed) and still names its case", (await p.locator("[data-draft-case], [data-case-select], [data-case-save]").count()) === 0 && (await p.locator("[data-case]").innerText()) === label);
  const po = await staffTab(TO); await open(po, D4, false); await po.locator("[data-invoice-section=overview]").waitFor(); await po.waitForTimeout(800);
  const noEdit = await api(TO, "PUT", `${M}/${D4}/case`, { caseId });
  ok("Q1321b P3 fail: a person who may not edit this draft (someone else's, without agent/invoice:edit) sees no Case picker, and the route refuses them (403)",
    (await po.locator("[data-draft-case], [data-case-select], [data-case-save], [data-case-none]").count()) === 0 && noEdit.status === 403 && stored(D4) === "", noEdit.status);
  await po.context().close();

  // ----------------------------------------------------------------------------------------------------- P4
  await open(p, D4); await p.locator("[data-case-select]").selectOption(caseId);
  const issued4 = await api(TR, "POST", `${M}/${D4}/issue`), n4 = String((issued4.body?.invoice as { number?: string } | undefined)?.number ?? "");   // issued elsewhere, while the page is open
  await p.locator("[data-case-save]").click();
  const refusal = await p.locator("[data-case-failed]").innerText({ timeout: 30_000 });
  ok("Q1321b P4 fail: when the draft was issued meanwhile, Save case says the server's words (its case is fixed) and nothing is saved",
    issued4.status === 200 && refusal === `This invoice is issued (${n4}): its case is fixed. Nothing was saved.` && stored(D4) === "", { refusal, stored: stored(D4) });

  // ----------------------------------------------------------------------------------------------------- P5
  const D5 = await draft(), axeAll: string[] = [], sizes: Record<string, unknown> = {};
  for (const w of [375, 1024, 1440]) {
    const pw = await staffTab(TR, w); await open(pw, D5);
    axeAll.push(...(await serious(pw)).map((x) => `${w}: ${x}`));
    sizes[`sideways-${w}`] = await pw.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    if (w === 375) { sizes.select = (await pw.locator("[data-case-select]").boundingBox())?.height ?? 0; sizes.button = (await pw.locator("[data-case-save]").boundingBox())?.height ?? 0; }
    await pw.screenshot({ path: join(SHOTS, `q1321-draft-case-${w}.png`), fullPage: true });
    if (w === 1440) {
      await pw.evaluate(() => { const i = document.createElement("input"); i.type = "text"; document.querySelector("[data-draft-case]")!.appendChild(i); });
      ok("Q1321b P5 fail: the same axe run finds an unlabelled field we add", (await serious(pw)).some((x) => x.startsWith("label")));
    }
    await pw.context().close();
  }
  ok("Q1321b P5 pass: axe-core finds 0 serious or critical (WCAG 2.2 A/AA) on the draft's page with the picker at 375, 1024 and 1440 px", axeAll.length === 0, axeAll);
  ok("Q1321b P5 pass: no sideways scroll at 375, 1024 and 1440 px; at 375 px the list and Save case are at least 44 px tall",
    sizes["sideways-375"] === false && sizes["sideways-1024"] === false && sizes["sideways-1440"] === false && Number(sizes.select) >= 44 && Number(sizes.button) >= 44, sizes);
  ok("Q1321b: no page error in the walk", errs.length === 0, errs.slice(0, 5));
} catch (e) {
  ok("Q1321b run: no exception", false, String((e as Error)?.stack ?? e).slice(0, 800));
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
