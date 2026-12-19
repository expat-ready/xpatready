// ADOPT-03 (CR-868; R1.80 anchor): a page that fails to draw fails inside its own frame, and an unknown staff address is the
// not-found body inside the staff shell. In a real browser on an isolated copy (never :4400), at 375, 1024 and 1440 px:
//   pass: the test switch (components/ui/route-boundary.tsx TEST_THROW_KEY, local copy only) fails one staff page (/tasks),
//         one portal page (the portal's Sign in) and one public page (/pricing), and one Content page (/library/fields); each
//         shows the error state inside that page's own frame (header, menus, footer still there), a menu link still moves,
//         "Try again" recovers once the switch is off, and the tab-wide error page (IR-12 BR-7) never shows;
//   fail: where /api/demo is not served (a 404) or failing (a 502) the switch is never on; a page with no switch draws as before;
//   not found: /platform/no-such-page signed in shows the not-found body inside the staff frame with its menus; a public address
//         under a staff area (/money/pay/…/x) and /no-such-page stay the public not-found page;
//   keyboard: Tab reaches "Try again" and Enter recovers; axe-core WCAG 2.2 A/AA on the error state, 0 violations.
// Mutations (the PR body): the Frame's RouteBoundary removed → "/pricing fails inside its own frame" fails (the tab-wide page shows);
// PlatformFrame's RouteBoundary removed → the "names Tasks" and small-menu lines fail (review I1 on bd4bf68c).
// Sample firms; live AI off, US$0, no model or vendor call.
//   zsh studio/tools/isolated.sh screens_adopt03 4463 start PLATFORM_IDENTITY=local AI_LIVE=off && tsx studio/tests/check_adopt03_error_boundary_browser.ts 4463 xr_studio_screens_adopt03
import "reflect-metadata";
import { createRequire } from "node:module";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type BrowserContext, type Page } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { openAccountSection, openPhoneMenu, closePhoneMenu, staffMenu, whereLine } = shell;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2]), DBNAME = process.argv[3] ?? "";
if (!PORT || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const KEY = "xr-test-throw";   // route-boundary.tsx TEST_THROW_KEY

// ------------------------------------------------------------------------------------------------ setup (Sample)
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
await db.$disconnect();
const ownerEmail = sql(`select email from platform_staff where actor_id = 'user-R'`);
const session = await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: ownerEmail, secondStep: true }) })).json() as { token?: string };
if (!session.token) { console.error("STOP  setup: the local sign-in is missing (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }

const browser = await chromium.launch(launchLib.chromiumOptions());
const errors: string[] = [];
async function open(o: { staff?: boolean; width?: number; fail?: string } = {}): Promise<{ ctx: BrowserContext; p: Page }> {
  const ctx = await browser.newContext({ viewport: { width: o.width ?? 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript(([tok, fail, key]) => {
    if (tok) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: tok, expiresAt: Date.now() + 3_600_000 }));
    // Once per tab: the test turns the switch off later, and a reload must not turn it back on.
    if (fail && !sessionStorage.getItem("adopt03-seeded")) { sessionStorage.setItem("adopt03-seeded", "1"); sessionStorage.setItem(key, fail); }
  }, [o.staff ? session.token! : "", o.fail ?? "", KEY] as const);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => { if (!/ADOPT-03: the test switch fails/.test(e.message)) errors.push(e.message); });
  return { ctx, p };
}
const go = async (p: Page, url: string) => { await p.goto(`${BASE}${url}`); await p.waitForLoadState("networkidle").catch(() => undefined); };
const shown = (p: Page, sel: string) => p.locator(sel).first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
const off = (p: Page) => p.evaluate((k) => sessionStorage.removeItem(k), KEY);
const axeOn = async (p: Page, sel: string) => (await new AxeBuilder({ page: p }).include(sel).withTags(TAGS).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);

type Case = { name: string; url: string; staff?: boolean; frame: string; chrome: string[]; home: string; back: (p: Page) => Promise<boolean>; menu?: { link: string; to: string } };
const CASES: Case[] = [
  { name: "staff page /tasks", url: "/tasks", staff: true, frame: '[data-frame="outside"][data-workspace]', chrome: ["[data-staff-name]", "[data-ws-slot], [data-workspace]"], home: "/home",
    back: (p) => p.getByRole("heading", { level: 1, name: "Tasks" }).isVisible().catch(() => false), menu: { link: "/home", to: "/home" } },
  { name: "portal page (Sign in)", url: "/portal/sample-firm/sign-in", frame: "[data-portal-frame]", chrome: ["[data-portal-footer]", "[data-portal-frame] header"], home: "/portal/sample-firm",
    back: async (p) => (await p.locator("[data-portal-frame] main h1").count()) === 1 && (await p.locator("[data-route-error]").count()) === 0 },
  { name: "public page /pricing", url: "/pricing", frame: '[data-frame="outside"]', chrome: ['[data-frame="outside"] header [data-area-name]'], home: "/",
    back: (p) => p.getByRole("heading", { level: 1, name: "Plans for immigration firms" }).isVisible().catch(() => false), menu: { link: "[data-route-error-home]", to: "/" } },   // a public frame has no menu: the error state's own way to the home page
  { name: "Content page /library/fields", url: "/library/fields", frame: '[data-frame="studio"]', chrome: ['nav[aria-label="Studio"]'], home: "/content",
    back: async (p) => (await p.locator("[data-route-error]").count()) === 0 && (await p.locator("main h1").count()) >= 1, menu: { link: 'nav[aria-label="Studio"] a[href="/library/sections"]', to: "/library/sections" } },
];

// ------------------------------------------------------------------------------------------------ pass: inside each frame
for (const c of CASES) {
  for (const width of [1440, 1024, 375]) {
    const { ctx, p } = await open({ staff: c.staff, width, fail: c.url });
    await go(p, c.url);
    const inFrame = await shown(p, `${c.frame} [data-route-error]`);
    const text = inFrame ? await p.locator("[data-route-error]").innerText() : "";
    ok(`ADOPT-03 pass (${width} px): ${c.name} fails inside its own frame, the tab-wide error page never shows`, inFrame && await p.locator("[data-route-error]").count() === 1 && await p.locator("[data-error-page]").count() === 0, { url: p.url(), text: text.slice(0, 120) });
    const chrome = await Promise.all(c.chrome.map(async (s) => (await p.locator(s).count()) > 0));
    ok(`ADOPT-03 pass (${width} px): ${c.name}'s frame stays drawn around it (${c.chrome.join("; ")})`, chrome.every(Boolean), chrome);
    if (c.staff) {
      // Review I1 on bd4bf68c: the staff frame's own boundary catches it (not the shared Frame's around it): its place (the
      // staff frame's Place) still names the page and, at 375 px, its small menu (UI-4b: in the phone drawer) is still there with links.
      // UI-1b: Tasks is a top-level page, so it draws no crumb row (parents only, none on top-level pages); the place it names
      // is read from the browser tab, which the frame names after the place's last crumb ("Tasks · ExpatReady"; without the
      // staff frame's Place the address alone names it "Your questions").
      const where = await p.title();
      ok(`ADOPT-03 pass (${width} px): ${c.name}: the staff frame's own boundary holds it: the place still names Tasks (the tab reads "Tasks · ExpatReady"), no crumb row on a top-level page`, /^Tasks · /.test(where) && await whereLine(p).count() === 0, where);
      // UI-4b: below 768 px the small menu is the phone drawer's content: the header's menu button opens it.
      if (width < 768) await openPhoneMenu(p);
      if (width < 768) ok(`ADOPT-03 pass (${width} px): ${c.name}: the small staff menu stays, its links there`, await staffMenu(p, { narrow: true }).locator('a[data-account-section], a[data-work-link]').count() > 0);
      if (width < 768) await closePhoneMenu(p);   // UI-4b: closed again, so the page (Try again) is the person's again
    }
    if (width === 1440) {
      ok(`ADOPT-03 pass: ${c.name}: its words, Try again, the frame's way home (${c.home}) and a reference; no stack or code message`,
        text.includes("This page could not be shown") && await p.locator("[data-route-error-retry]").count() === 1 && await p.locator("[data-route-error-home]").getAttribute("href") === c.home
          && /Reference: \d{4}-\d\d-\d\d \d\d:\d\d:\d\d UTC · /.test(text) && !/at [A-Za-z]+ \(|Error:|on purpose/.test(text), text);
      ok(`ADOPT-03 pass: ${c.name}: the error state is announced (role=alert) with one heading`, await p.locator('[data-route-error][role="alert"]').count() === 1 && await p.locator("[data-route-error] h1").count() === 1);
    }
    const axe = await axeOn(p, "[data-route-error]");
    ok(`ADOPT-03 pass (${width} px): ${c.name}: the error state has no axe-core (WCAG 2.2 A/AA) violation`, axe.length === 0, axe);
    if (width === 1440 && c.menu) {
      // The frame's own links still work while the page has failed; coming back with the switch on fails it again.
      if (c.staff) await openAccountSection(p, c.menu.link); else await p.locator(c.menu.link).first().click();   // staff: an address (the shell's helper); others: their frame's own selector
      await p.waitForURL((u) => u.pathname === c.menu!.to, { timeout: 15_000 }).catch(() => undefined);
      await p.waitForLoadState("networkidle").catch(() => undefined);
      // ADOPT-04 (Lead OK on #6866): a move is a React transition, committed a moment after the address changes: wait for the error state to go (5 s, then FAIL), never one read.
      const gone = await p.locator("[data-route-error]").first().waitFor({ state: "detached", timeout: 5_000 }).then(() => true, () => false);
      ok(`ADOPT-03 pass: ${c.name}: a link in the frame still moves (to ${c.menu.to}) and the error state goes`, new URL(p.url()).pathname === c.menu.to && gone, p.url());
      await go(p, c.url);
      ok(`ADOPT-03 pass: ${c.name}: back at the page with the switch still on, it fails again (the switch, not chance)`, await shown(p, `${c.frame} [data-route-error]`));
    }
    if (width === 1440 && c.staff) {
      // Review N3 on bd4bf68c: any move clears the error state, a query change too (the switch names the path, so it fails
      // again at the new address while on: the state is drawn afresh, never kept from the last one).
      await off(p);
      await p.evaluate(() => { history.pushState(null, "", "/tasks?adopt03=1"); dispatchEvent(new PopStateEvent("popstate")); });
      await p.waitForTimeout(300);
      ok(`ADOPT-03 pass: ${c.name}: a query change (switch off) clears the error state`, await p.locator("[data-route-error]").count() === 0, p.url());
      await p.evaluate((k) => sessionStorage.setItem(k, "/tasks"), KEY);
      await go(p, c.url);
      await shown(p, `${c.frame} [data-route-error]`);
      // Break m2 on bd4bf68c: a link to the same address (the menu's own Tasks) clears it once the switch is off.
      await off(p);
      await openAccountSection(p, "/tasks");
      let cleared = false;
      for (let i = 0; i < 30 && !cleared; i++) { cleared = await c.back(p) && await p.locator("[data-route-error]").count() === 0; if (!cleared) await p.waitForTimeout(250); }
      ok(`ADOPT-03 pass: ${c.name}: the menu's link to the same address (switch off) draws the page again`, cleared, p.url());
      await p.evaluate((k) => sessionStorage.setItem(k, "/tasks"), KEY);
      await go(p, c.url);
      await shown(p, `${c.frame} [data-route-error]`);
    }
    await off(p);
    if (width === 1440) {
      // Keyboard: Tab reaches Try again; Enter draws the page afresh.
      let reached = false;
      for (let i = 0; i < 60 && !reached; i++) { await p.keyboard.press("Tab"); reached = await p.evaluate(() => document.activeElement?.hasAttribute("data-route-error-retry") ?? false); }
      ok(`ADOPT-03 pass: ${c.name}: the keyboard reaches Try again`, reached);
      if (reached) await p.keyboard.press("Enter"); else await p.locator("[data-route-error-retry]").click();
    } else await p.locator("[data-route-error-retry]").click();
    await p.waitForLoadState("networkidle").catch(() => undefined);
    let back = false;
    for (let i = 0; i < 30 && !back; i++) { back = await c.back(p); if (!back) await p.waitForTimeout(250); }
    ok(`ADOPT-03 pass (${width} px): ${c.name}: Try again recovers once the switch is off, at the same address`, back && await p.locator("[data-route-error]").count() === 0 && new URL(p.url()).pathname === c.url, p.url());
    await ctx.close();
  }
}

// ------------------------------------------------------------------------------------------------ fail side: the switch is never on off a local copy
for (const [status, why] of [[404, "where /api/demo is not served (a production build)"], [502, "where the demo status fails (502)"], [403, "where a proxy answers 403 (break m5)"], [429, "where a proxy answers 429 (break m5)"]] as const) {
  const { ctx, p } = await open({ fail: "/pricing" });
  await p.route("**/api/demo/status", (r) => r.fulfill({ status, body: "" }));
  await go(p, "/pricing"); await p.waitForTimeout(500);
  ok(`ADOPT-03 fail side: ${why}, the switch is never on: /pricing draws as before`, await p.getByRole("heading", { level: 1, name: "Plans for immigration firms" }).isVisible() && await p.locator("[data-route-error]").count() === 0);
  await ctx.close();
}
{
  const { ctx, p } = await open({ staff: true, fail: "/home" });
  await go(p, "/tasks");
  ok("ADOPT-03 fail side: the switch names one address; another page (/tasks) draws as before", await p.getByRole("heading", { level: 1, name: "Tasks" }).isVisible() && await p.locator("[data-route-error]").count() === 0);
  await ctx.close();
}

// ------------------------------------------------------------------------------------------------ not found inside the staff shell
for (const width of [1440, 375]) {
  const { ctx, p } = await open({ staff: true, width });
  await go(p, "/platform/no-such-page");
  const nf = await shown(p, '[data-frame="outside"][data-workspace] [data-not-found]');
  if (width !== 1440) await openPhoneMenu(p);   // UI-4b: the small menu is in the phone drawer
  const menu = staffMenu(p, { narrow: width !== 1440 });
  ok(`ADOPT-03 pass (${width} px): signed in, /platform/no-such-page is the not-found body inside the staff shell, its menu there`, nf && await menu.locator("a[data-work-link]").count() > 0 && await p.locator("[data-staff-name]").count() === 1 && await p.locator("[data-public-footer]").count() === 0);
  if (width === 1440) {
    // UI-1b: no crumb row on a page with no parents; the place itself (the tab's words) names it.
    ok("ADOPT-03 pass (review N2): the place names it \"Page not found\"", (await p.locator("main[data-place-name]").getAttribute("data-place-name")) === "Page not found" && (await p.title()).startsWith("Page not found"));
    ok("ADOPT-03 pass: the not-found body names the address and leads back to Home", (await p.locator("[data-not-found-address]").innerText()) === "/platform/no-such-page" && await p.locator("[data-not-found-back]").getAttribute("href") === "/home");
    const axe = await axeOn(p, "[data-not-found]");
    ok("ADOPT-03 pass: the not-found body in the shell has no axe-core violation", axe.length === 0, axe);
    await openAccountSection(p, "/home");
    await p.waitForURL((u) => u.pathname === "/home", { timeout: 15_000 }).catch(() => undefined);
    ok("ADOPT-03 pass: the staff menu beside it still moves (to /home)", new URL(p.url()).pathname === "/home" && await p.locator("[data-not-found]").count() === 0);
    await go(p, "/PLATFORM/no-such-page");
    ok("ADOPT-03 pass (break m3): the address in other letter case (/PLATFORM/…) is the not-found body inside the staff shell too", await shown(p, '[data-frame="outside"][data-workspace] [data-not-found]') && await staffMenu(p).locator('a').count() > 0);
    for (const a of ["/money/pay/no-such-token/extra", "/MONEY/PAY/no-such-token/extra", "/no-such-page"]) {
      await go(p, a);
      ok(`ADOPT-03 fail side: ${a} is not a staff page: the public not-found page, never the staff shell`, await shown(p, "[data-not-found]") && await p.locator("[data-public-footer]").count() === 1 && await staffMenu(p).count() === 0);
    }
  }
  await ctx.close();
}

ok("ADOPT-03 pass: no page error on the walk (other than the switch's own)", errors.length === 0, errors.slice(0, 5));
await browser.close();
process.exit(summary() ? 1 : 0);
