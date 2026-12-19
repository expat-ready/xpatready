// ADOPT-04 (CR-869; R1.80 anchor): the split app in a browser, like a person (tests/check_adopt04_chunks.ts proves the chunks
// from the build). On an isolated copy, at 375, 1024 and 1440 px:
//   pass: the portal's Sign in, /pricing, /coverage, staff /home and /front-office/leads draw, no skeleton left; the portal's and
//         the public pages fetch no staff chunk; axe-core WCAG 2.2 A/AA 0 serious or critical; Tab moves focus into the page;
//   skeleton: a tab's first page with its chunk held back shows PageLoading (role=status, "Loading the page"), axe clean, then the page;
//   move (review r1 I2): /home → Leads (a menu link: a new workspace tab) with the Leads chunk held back keeps the staff header and
//         menus on screen (the skeleton inside the staff frame), then Leads draws;
//   recovery (review r1 I3): a chunk that answers 404 once (an old file name after a deploy) reloads the page once and it draws;
//   fail: a chunk that never loads reloads once only (no loop) and then shows the tab's error page;
//   picker (review r10): a pick in the old frame while the case area's code is held, and on /CASES, goes by the address.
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
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { whereLine } = shell;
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
  // UI-5: count the staff header, not a page's own header (PageScaffold's <header data-page-scaffold>), which the loading page has not yet drawn.
  const before = { header: await p.locator("header:not([data-page-scaffold])").count(), links: await p.locator("a[data-work-link]").count() };
  const asked = p.waitForRequest(/assets\/leads-page-.*\.js$/, { timeout: 15000 });
  await p.locator('a[data-work-link="/front-office/leads"]').first().click();
  await asked;   // the chunk is asked for and held: what a person sees meanwhile
  const during = { header: await p.locator("header:not([data-page-scaffold])").count(), links: await p.locator("a[data-work-link]").count(), skeleton: await p.locator("[data-page-loading]").count() };
  ok(`move: /home → Leads with its chunk held keeps the staff header and menus (before ${JSON.stringify(before)}, during ${JSON.stringify(during)})`, before.header > 0 && before.links > 0 && during.header === before.header && during.links === before.links);
  release(); await p.waitForURL(/\/front-office\/leads$/);
  ok("move: then Leads draws", await p.locator("h1", { hasText: /lead/i }).first().waitFor({ timeout: 15000 }).then(() => true, () => false));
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
  await p.getByText(/went wrong|could not|try again/i).first().waitFor({ timeout: 20000 }).catch(() => undefined);
  const text = await p.locator("body").innerText();
  ok(`fail: a chunk that never loads reloads once only (${loads} loads) and then shows an error, not a blank page or a skeleton`, loads === 2 && /went wrong|could not|try again|reload/i.test(text) && await p.locator("[data-page-loading]").count() === 0, text.slice(0, 200));
  await ctx.close();
}
// Picker (review r10, 4d87a436): a pick made in the old frame while the next area's code loads goes by the address.
const simulated = async (who: string) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript((a) => { if (!sessionStorage.getItem("adopt04-set")) { localStorage.setItem("xr-actor", a); sessionStorage.setItem("adopt04-set", "1"); } }, who);
  return ctx;
};
const pickerOf = (p: import("playwright").Page) => p.locator('header select[aria-label="Simulated person"]');
{
  const ctx = await simulated("user-A"); const p = await ctx.newPage(); let release!: () => void; const gate = new Promise<void>((r) => { release = r; });
  await p.goto(BASE + "/content"); await whereLine(p).first().waitFor({ timeout: 15000 });
  await p.route(/\/assets\/.*\.js$/, async (r) => { await gate; await r.continue().catch(() => undefined); });   // every chunk not yet here is held
  await pickerOf(p).selectOption("user-O");
  await p.waitForURL((u) => u.pathname === "/cases", { timeout: 15000 });
  const frameHeld = await p.locator("[data-frame]").first().getAttribute("data-frame");
  await pickerOf(p).selectOption("user-C");   // the Studio's picker, still on screen while the case area's code is held
  const moved = await p.waitForURL((u) => u.pathname === "/content", { timeout: 10000 }).then(() => true, () => false);
  release();
  ok(`picker: with the case area's code held (frame on screen: ${frameHeld}), choosing the Content reviewer still opens the Studio (${new URL(p.url()).pathname})`, moved && await p.evaluate(() => localStorage.getItem("xr-actor")) === "user-C");
  await ctx.close();
}
{
  const ctx = await simulated("user-O"); const p = await ctx.newPage();
  await p.goto(BASE + "/CASES"); await p.getByRole("button", { name: "Open a case" }).waitFor({ timeout: 15000 });
  await pickerOf(p).selectOption("user-C");
  const moved = await p.waitForURL((u) => u.pathname === "/content", { timeout: 10000 }).then(() => true, () => false);
  ok(`picker: on /CASES (the router ignores case), choosing the Content reviewer opens the Studio (${new URL(p.url()).pathname})`, moved && await p.getByText("Cases are worked by the firm").first().waitFor({ state: "detached", timeout: 10000 }).then(() => true, () => false));   // the case area's notice may show until the Studio draws
  await ctx.close();
}
ok("no page error on the way", errors.length === 0, errors);
await browser.close();
process.exit(summary() ? 1 : 0);
