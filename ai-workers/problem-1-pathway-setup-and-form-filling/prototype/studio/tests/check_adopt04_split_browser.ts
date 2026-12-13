// ADOPT-04 (CR-869; R1.80 anchor): the split app in a browser, like a person (tests/check_adopt04_chunks.ts proves the chunks
// from the build). On an isolated copy, at 375, 1024 and 1440 px:
//   pass: the portal's Sign in, /pricing, /coverage, staff /home and /front-office/leads draw, no skeleton left; the portal's and
//         the public pages fetch no staff chunk; axe-core WCAG 2.2 A/AA 0 serious or critical; Tab moves focus into the page;
//   skeleton: a tab's first page with its chunk held back shows PageLoading (role=status, "Loading the page"), axe clean, then the page;
//   move (review r1 I2): /home → Leads (a menu link: a new workspace tab) with the Leads chunk held back keeps the staff header and
//         menus on screen (the skeleton inside the staff frame), then Leads draws;
//   move in an area (review r2 R2-1): Pipeline → Leads with Leads held back keeps the Sales frame's own menus and place line;
//   recovery (review r1 I3): a chunk that answers 404 once (an old file name after a deploy) reloads the page once and it draws;
//   fail: a chunk that never loads reloads once only (no loop) and then shows the tab's error page.
// US$0, no model.
//   zsh studio/tools/isolated.sh screens_adopt04 4471 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_adopt04_split_browser.ts 4471 xr_studio_screens_adopt04
import "reflect-metadata";
import { createRequire } from "node:module";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2]), DBNAME = process.argv[3] ?? "";
if (!PORT || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const sql = (q: string) => client(PORT, DBNAME).sql(q).split("\n")[0].trim();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}` }) });
await seedSampleFirms(db); await db.$disconnect();
const email = sql(`select email from platform_staff where actor_id = 'user-R'`);
const tok = ((await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) })).json()) as { token: string }).token;
const browser = await chromium.launch(launchLib.chromiumOptions());
const pages = [
  { name: "portal sign-in", url: "/portal/sample-firm/sign-in", staff: false, h1: "main h1" },
  { name: "public pricing", url: "/pricing", staff: false, h1: "h1" },
  { name: "public coverage", url: "/coverage", staff: false, h1: "h1" },
  { name: "staff home", url: "/home", staff: true, h1: "h1" },
  { name: "staff leads", url: "/front-office/leads", staff: true, h1: "h1" },
];
const errors: string[] = [];
for (const width of [375, 1024, 1440]) for (const pg of pages) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  if (pg.staff) await ctx.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), tok);
  const p = await ctx.newPage(); const js: string[] = [];
  p.on("request", (r) => { if (r.url().endsWith(".js")) js.push(new URL(r.url()).pathname); });
  p.on("pageerror", (e) => errors.push(`${pg.url}: ${e.message}`));
  await p.goto(BASE + pg.url); await p.waitForLoadState("networkidle");
  const h1 = await p.locator(pg.h1).first().textContent({ timeout: 15000 }).then((t) => t, () => null);   // null fails below
  ok(`${width} px ${pg.name}: the page draws (h1 "${h1?.trim()}"), no skeleton left`, !!h1 && await p.locator("[data-page-loading]").count() === 0);
  if (!pg.staff && pg.url.startsWith("/portal")) {
    const staffJs = js.filter((u) => /assets\/(leads-page|pipeline-page|cases|combination|clients|programs|team-page|tasks-page)-/.test(u) || /\/assets\/frame-/.test(u));
    ok(`${width} px ${pg.name}: no staff chunk fetched (${js.length} scripts)`, staffJs.length === 0, staffJs);
  }
  if (!pg.staff && width === 1440) ok(`${pg.name}: ${js.length} scripts fetched: ${js.map((u) => u.replace(/^\/assets\//, "")).join(", ")}`, true);
  const axe = (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id);
  ok(`${width} px ${pg.name}: axe 0 serious or critical`, axe.length === 0, axe);
  await p.keyboard.press("Tab"); const focused = await p.evaluate(() => document.activeElement?.tagName ?? "");
  ok(`${width} px ${pg.name}: Tab moves focus into the page (${focused})`, focused !== "BODY" && focused !== "");
  await ctx.close();
}
// The skeleton: a staff page's chunk held back shows PageLoading (role=status), then the page.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), tok);
  const p = await ctx.newPage(); let release!: () => void; const gate = new Promise<void>((r) => { release = r; });
  await p.route(/assets\/leads-page-.*\.js$/, async (r) => { await gate; await r.continue(); });
  await p.goto(BASE + "/front-office/leads");
  const sk = await p.locator("[data-page-loading][role=status]").waitFor({ timeout: 10000 }).then(() => true, () => false);
  ok("skeleton: while the page's chunk loads, PageLoading shows (role=status, 'Loading the page')", sk && (await p.locator("[data-page-loading]").textContent())?.includes("Loading the page") === true);
  const axe = (await new AxeBuilder({ page: p }).include("[data-page-loading]").analyze()).violations.map((v) => v.id);
  ok("skeleton: axe 0 violations", axe.length === 0, axe);
  release(); await p.locator("[data-page-loading]").waitFor({ state: "detached", timeout: 15000 });
  ok("skeleton: then the page draws", await p.locator("h1").first().waitFor({ timeout: 15000 }).then(() => true, () => false));
  await ctx.close();
}
const staffCtx = async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), tok);
  return ctx;
};
// Move (review r1 I2): the frame stays while the next page's chunk loads.
{
  const ctx = await staffCtx(); const p = await ctx.newPage(); let release!: () => void; const gate = new Promise<void>((r) => { release = r; });
  await p.route(/assets\/leads-page-.*\.js$/, async (r) => { await gate; await r.continue(); });
  await p.goto(BASE + "/home"); await p.locator("h1").first().waitFor({ timeout: 15000 });
  const before = { header: await p.locator("header").count(), links: await p.locator("a[data-work-link]").count() };
  await p.locator('a[data-work-link="/front-office/leads"]').first().click();
  await p.waitForTimeout(600);   // the chunk is held: what a person sees meanwhile
  // Leads is a Sales page: while it loads, the Sales frame (header, Sales menu) with the skeleton, never a bare page (review r2 R2-1).
  const during = { header: await p.locator("header").count(), menuLinks: await p.locator("nav a").count(), sales: await p.locator('nav a[href="/front-office/pipeline"]').count(), skeleton: await p.locator("[data-page-loading]").count() };
  ok(`move: /home → Leads with its chunk held keeps a staff header and shows the Sales frame's menus around the skeleton (before ${JSON.stringify(before)}, during ${JSON.stringify(during)})`, before.header > 0 && before.links > 0 && during.header === before.header && during.menuLinks > 0 && during.sales > 0 && during.skeleton === 1);
  release(); await p.waitForURL(/\/front-office\/leads$/);
  ok("move: then Leads draws", await p.locator("h1", { hasText: /lead/i }).first().waitFor({ timeout: 15000 }).then(() => true, () => false));
  await ctx.close();
}
// Move inside an area (review r2 R2-1): Pipeline → Leads keeps the Sales frame's own menu and place line while Leads loads.
{
  const ctx = await staffCtx(); const p = await ctx.newPage(); let release!: () => void; const gate = new Promise<void>((r) => { release = r; });
  await p.goto(BASE + "/front-office/leads"); await p.locator("h1").first().waitFor({ timeout: 15000 });   // the staff frames' code arrives on this first wait
  await p.goto(BASE + "/front-office/pipeline"); await p.locator("h1").first().waitFor({ timeout: 15000 });
  await p.route(/assets\/leads-page-.*\.js$/, async (r) => { await gate; await r.continue(); });
  // The visible menus' links, word for word (Suspense keeps the old page in the document, hidden; the place line's last crumb
  // names the page itself, so it is not compared).
  const menus = () => p.locator("nav a").evaluateAll((els) => els.filter((e) => e.checkVisibility()).map((e) => (e as HTMLElement).innerText.replace(/\s+/g, " ").trim()).join(" | "));
  const before = await menus();
  const link = p.locator('a[href="/front-office/leads"]').first();
  await link.click();
  await p.waitForTimeout(600);
  const during = await menus();
  ok(`move in Sales: Pipeline → Leads with its chunk held keeps the Sales menus and place line (no Work frame)`, before.length > 0 && during === before, { before: before.slice(0, 200), during: during.slice(0, 200) });
  release();
  ok("move in Sales: then Leads draws", await p.locator("h1", { hasText: /lead/i }).first().waitFor({ timeout: 15000 }).then(() => true, () => false));
  await ctx.close();
}
// Recovery (review r1 I3): a chunk that answers 404 once reloads the page once, and the page draws.
{
  const ctx = await staffCtx(); const p = await ctx.newPage(); let refused = 0, loads = 0;
  p.on("load", () => { loads++; });
  await p.route(/assets\/leads-page-.*\.js$/, async (r) => { if (refused++ === 0) await r.fulfill({ status: 404, body: "" }); else await r.continue(); });
  await p.goto(BASE + "/front-office/leads");
  const drew = await p.locator("h1", { hasText: /lead/i }).first().waitFor({ timeout: 20000 }).then(() => true, () => false);
  ok(`recovery: a chunk refused once (404) reloads the page once and Leads draws (loads ${loads}, chunk asked ${refused} times)`, drew && loads === 2 && await p.locator("[data-error-page], [role=alert]").filter({ hasText: /went wrong|could not/i }).count() === 0);
  await ctx.close();
}
// Fail: a chunk that never loads reloads once only, then the tab's error page shows (no loop).
{
  const ctx = await staffCtx(); const p = await ctx.newPage(); let loads = 0;
  p.on("load", () => { loads++; });
  p.on("pageerror", () => undefined);
  await p.route(/assets\/leads-page-.*\.js$/, (r) => r.fulfill({ status: 404, body: "" }));
  await p.goto(BASE + "/front-office/leads");
  await p.waitForTimeout(4000);
  const text = await p.locator("body").innerText();
  ok(`fail: a chunk that never loads reloads once only (${loads} loads) and then shows an error, not a blank page or a skeleton`, loads === 2 && /went wrong|could not|try again|reload/i.test(text) && await p.locator("[data-page-loading]").count() === 0, text.slice(0, 200));
  await ctx.close();
}
ok("no page error on the way", errors.length === 0, errors);
await browser.close();
process.exit(summary() ? 1 : 0);
