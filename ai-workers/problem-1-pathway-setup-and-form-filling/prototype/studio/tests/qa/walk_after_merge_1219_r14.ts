// qa after-merge 19 Dec, round 14 (Lead 21): a person's walk of #7826 (UI-3b, Leads in the one staff shell), on an
// isolated copy of today's main, live AI off, US$0, never :4400, nothing on staging.
//   As the Sample firm's Owner at 1440, 390 and 375 px:
//   * the Leads list and a lead's page keep the staff shell: the firm's name in the header (never "Sales"), the staff menu
//     (beside the page at 1440, its rows above the page on a phone) with Home and Cases, the Sales menu (beside at 1440,
//     above on a phone), the h1, no sideways scroll, no page error;
//   * Maple & Harbour's steps today: Add a lead (lands on the lead's page, "You own it"), take an unassigned lead (Take it),
//     Engage as Individual (lands on the prospect, which keeps the shell);
//   * Film 1's Leads moments: scene 3.1 (the lead's page), scene 3 (the prospect with its conflict panel), the Pipeline;
//   * Sign out from a Sales page: the front door, no lead rows left on screen.
//   zsh studio/tools/isolated.sh qa_walk14 4478 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local && npx tsx studio/tests/qa/walk_after_merge_1219_r14.ts 4478 <out dir>
import { chromium, type Browser, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2]);
const OUT = process.argv[3] ?? "/tmp/qa-walk14";
if (!PORT || PORT === 4400) { console.log("refused: never the demo"); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const BASE = `http://localhost:${PORT}`;
let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"} ${name}${cond ? "" : ` · ${JSON.stringify(detail)}`}`); };
const note = (s: string) => console.log(`note ${s}`);
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
const OWNER = "representative@sample-firm.example.com";   // the Sample firm's Owner (Sample)
const shot = (p: Page, w: number, n: string) => p.screenshot({ path: `${OUT}/${w}-${n}.png` });
const stamp = Date.now().toString(36);

async function owner(width: number) {
  const ctx = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 812 } });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`${width}: ${e.message}`));
  await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
  return { ctx, p };
}
const firmName = async (p: Page) => ((await p.locator("[data-area-name]:visible, [data-area-name-phone]:visible").first().textContent({ timeout: 2000 }).catch(() => null)) ?? "").trim();
async function open(p: Page, at: string) {
  await p.goto(`${BASE}${at}`, { waitUntil: "networkidle" }).catch(() => undefined);
  await p.locator("main h1").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
}
/** The shell as a person sees it on this page. */
async function shell(p: Page, w: number) {
  await p.waitForTimeout(1500);   // the Sales menu's counts arrive after the page's title
  const staff = w >= 768 ? "[data-staff-menu]" : "[data-staff-menu-small]";
  const hrefs = await p.locator(`${staff} a:visible`).evaluateAll((as) => as.map((a) => a.getAttribute("href"))).catch(() => [] as (string | null)[]);
  const sales = await p.evaluate(() => { const n = document.querySelector('nav[aria-label="Sales"][data-sales-menu]'), h = [...document.querySelectorAll("main h1")].find((e) => e.getClientRects().length > 0);
    if (!n || !h) return { has: !!n, beside: false, above: false }; const a = n.getBoundingClientRect(), b = h.getBoundingClientRect();
    return { has: true, beside: a.right <= b.left + 1, above: a.bottom <= b.top + 1 }; });
  return { firm: await firmName(p), hrefs, sales, h1: (await p.locator("main h1").first().innerText({ timeout: 1000 }).catch(() => "")).trim(),
    sideways: await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), salesTitle: (await p.locator("header").first().innerText({ timeout: 1000 }).catch(() => "")).split("\n").map((s) => s.trim()).includes("Sales") };
}
function judge(where: string, w: number, s: Awaited<ReturnType<typeof shell>>, firm: string, wantSalesMenu = true) {
  ok(`UI-3b ${where} (${w}): the header names the firm ("${firm}"), never "Sales"`, s.firm === firm && !s.salesTitle, s);
  ok(`UI-3b ${where} (${w}): the staff menu ${w >= 768 ? "beside the page" : "rows"} hold Home and Cases`, ["/home", "/cases"].every((h) => s.hrefs.includes(h)), s.hrefs);
  if (wantSalesMenu) ok(`UI-3b ${where} (${w}): the Sales menu ${w >= 1280 ? "beside" : "above"} the page`, s.sales.has && (w >= 1280 ? s.sales.beside : s.sales.above), s.sales);
  ok(`UI-3b ${where} (${w}): a page title, no sideways scroll`, !!s.h1 && s.sideways <= 1, { h1: s.h1, sideways: s.sideways });
}

let firm = "";
for (const w of [1440, 390, 375]) {
  const { ctx, p } = await owner(w);
  await open(p, "/home"); firm = firm || await firmName(p);
  if (w === 1440) ok("setup: Home names the firm", !!firm && firm !== "Sales", firm);

  // The Leads list
  await open(p, "/front-office/leads");
  let s = await shell(p, w); judge("Leads", w, s, firm);
  ok(`UI-3b Leads (${w}): titled Leads`, s.h1 === "Leads", s.h1);
  await shot(p, w, "leads");

  // Maple & Harbour, step 1: Add a lead
  const given = `Walk${w}`, mail = `walk14-${w}-${stamp}@example.com`;
  await p.getByRole("button", { name: "Add a lead" }).first().click();
  await p.getByLabel("First name").fill(given);
  await p.getByLabel("Email").fill(mail);
  await p.getByLabel("Source").fill("Phone call");
  await p.waitForTimeout(1200);   // the duplicate hint
  await p.getByRole("button", { name: "Save lead" }).click();
  await p.waitForURL(/\/front-office\/leads\/[^/?]+$/, { timeout: 20_000 }).catch(() => undefined);
  await p.locator("main h1").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
  const toast = (await p.getByText(/Lead \S+ added\. You own it\./).first().innerText({ timeout: 3000 }).catch(() => "")).trim();
  ok(`M&H add a lead (${w}): lands on the new lead's page with "Lead … added. You own it."`, /\/front-office\/leads\/[^/]+$/.test(new URL(p.url()).pathname) && !!toast, { url: p.url(), toast });
  s = await shell(p, w); judge("Film 1 scene 3.1, the lead's page", w, s, firm);
  ok(`the new lead's page (${w}) names the person`, s.h1.includes(given), s.h1);
  await shot(p, w, "lead-page");

  // Maple & Harbour, step 2: take an unassigned lead. A visitor's enquiry through the firm's hosted web form makes one.
  await open(p, "/front-office/settings/web-form");
  const hosted = await p.getByLabel("Hosted form page").inputValue({ timeout: 15_000 }).catch(() => "");
  // The Sample firm's form starts off: switch it on, as a firm does before taking web enquiries (R1.26).
  const on = p.getByRole("button", { name: "Switch the form on" });
  if (await on.waitFor({ state: "visible", timeout: 3000 }).then(() => true, () => false)) {
    await on.click();
    ok(`web form (${w}): "Switch the form on" says it is on`, await p.getByText(/^Switched on\./).first().waitFor({ timeout: 10_000 }).then(() => true, () => false));
  }
  const webName = `Web${w}`;
  if (hosted) {
    const v = await browser.newContext({ viewport: { width: w, height: 900 } }); const vp = await v.newPage();
    await vp.goto(hosted.replace(/^https?:\/\/[^/]+/, BASE), { waitUntil: "networkidle" });
    note(`(${w}) hosted form ${hosted} → ${vp.url()}: ${(await vp.locator("body").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 200)}`);
    try {
    await vp.getByLabel("First name").fill(webName, { timeout: 10_000 }); await vp.getByLabel("Email", { exact: true }).fill(`web14-${w}-${stamp}@example.com`);
    const consent = vp.locator('form input[type="checkbox"]').first(); if (await consent.count()) await consent.check();
    await vp.waitForTimeout(4000);
    await vp.getByRole("button", { name: "Send my enquiry" }).click();
    await vp.waitForTimeout(3000);
    note(`(${w}) visitor's enquiry: ${(await vp.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 160)}`);
    } catch (e) { note(`(${w}) visitor's enquiry could not be sent: ${String(e).slice(0, 160)}`); }
    await v.close();
  } else note(`(${w}) no hosted web form link`);
  await open(p, "/front-office/leads?view=unassigned");
  const rowTake = p.getByRole("button", { name: "Take it" }).first();
  if (await rowTake.waitFor({ state: "visible", timeout: 8000 }).then(() => true, () => false)) {
    const link = p.locator("main a[href^='/front-office/leads/']").first();
    const href = await link.getAttribute("href", { timeout: 2000 }).catch(() => null);
    await open(p, href ?? "/front-office/leads");
    s = await shell(p, w); judge("an unassigned lead's page", w, s, firm);
    const take = p.locator('aside[aria-label="Owner and actions"]').getByRole("button", { name: "Take it" });
    const had = await take.waitFor({ state: "visible", timeout: 8000 }).then(() => true, () => false);
    if (had) await take.click();
    const ownerNow = had ? await p.locator("[data-owner]").filter({ hasNotText: "Nobody yet" }).first().innerText({ timeout: 10_000 }).catch(() => "") : "";
    ok(`M&H take it (${w}): Take it on an unassigned lead's page makes the Owner its owner`, had && !!ownerNow.trim(), { had, ownerNow, href });
    await shot(p, w, "lead-taken");
  } else note(`(${w}) no unassigned lead to take on this copy (the "Unassigned leads" view is empty)`);

  // Maple & Harbour, step 3: engage (the lead added above)
  await p.goBack().catch(() => undefined);
  await open(p, "/front-office/leads?view=mine");
  await p.getByText(given, { exact: false }).first().click({ timeout: 10_000 }).catch(() => undefined);
  await p.waitForURL(/\/front-office\/leads\/[^/?]+$/, { timeout: 15_000 }).catch(() => undefined);
  await p.locator('aside[aria-label="Owner and actions"]').getByRole("button", { name: "Engage" }).click({ timeout: 10_000 }).catch(() => undefined);
  await p.getByRole("button", { name: "Engage as Individual" }).click({ timeout: 10_000 }).catch(() => undefined);
  await p.waitForURL(/\/front-office\/prospects\/[^/?]+$/, { timeout: 20_000 }).catch(() => undefined);
  await p.locator("main h1").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
  ok(`M&H engage (${w}): Engage as Individual lands on the prospect`, /\/front-office\/prospects\/[^/]+$/.test(new URL(p.url()).pathname), p.url());
  s = await shell(p, w); judge("Film 1 scene 3, the prospect", w, s, firm);
  const conflict = await p.locator("[data-conflict-panel]").first().waitFor({ state: "visible", timeout: 15_000 }).then(() => true, () => false);
  ok(`Film 1 scene 3 (${w}): the prospect shows its conflict check panel`, conflict);
  await shot(p, w, "prospect");

  // Prospects (Pipeline), the staff menu's Work entry
  await open(p, "/front-office/pipeline");
  s = await shell(p, w); judge("Prospects (Pipeline)", w, s, firm);
  await shot(p, w, "pipeline");

  // Sign out from a Sales page: the front door, and no lead rows left
  if (w !== 375) {
    await open(p, "/front-office/leads");
    await p.getByRole("button", { name: "Sign out" }).first().click();
    await p.waitForTimeout(2500);
    const body = await p.locator("body").innerText().catch(() => "");
    ok(`UI-3b sign out from Leads (${w}): signed out (Sign in shown), and no lead's name left on screen`, /\bSign in\b/.test(body) && !body.includes(given), { url: p.url(), has: body.includes(given) });
  }
  await ctx.close();
}
ok("no page error", errors.length === 0, errors);
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
