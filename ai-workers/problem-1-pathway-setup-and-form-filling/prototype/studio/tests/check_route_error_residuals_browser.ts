// ROUTE-ERROR-RESIDUALS (ADOPT-03 break M3, m1, m2): a malformed address never blanks the tab, and "Try again" puts keyboard
// focus back on the page. In a real browser on an isolated copy (never :4400):
//   M3 pass: /money/pay/%E0%A4%A, /portal/%E0%A4%A, /platform/templates/%E0%A4%A, /c/%E0%A4%A and /front-office/leads/%E0%A4%A,
//         signed out and signed in as staff, at 1440 and 375 px, each draw a visible page (a header, a main region, words in
//         #root), never the tab-wide error page, and no uncaught URIError (components/workspace.tsx guess());
//   M3 fail side: a well-formed address next to them (/c/nothing-here) draws as before;
//   m1 pass: the test switch (route-boundary.tsx TEST_THROW_KEY, local copy only) fails /pricing (signed out) and /tasks (staff)
//         at 1024 and 375 px; with the switch off, the keyboard reaches Try again and Enter draws the page afresh, and
//         document.activeElement is then the page's h1 or its main region inside the frame, never BODY; axe-core WCAG 2.2 A/AA
//         on the page after Try again, 0 violations;
//   m1 fail side: a retry that fails again leaves the error state (focus is then on BODY, as on main: a later row), never a
//         focused page heading;
//   m1, a page with no h1 (/c/nothing-here, breaker r1 m1): within 1 s of Try again focus is on its main region, never BODY;
//   m2: a link to the address already shown (the staff menu's Tasks on a failed /tasks) clears the failure once the switch is off.
// Mutations (the PR body): guess()'s try removed → every M3 line FAILs (URIError, empty #root); focusPage's call removed → the
// m1 focus lines FAIL (BODY).
// Sample firms; live AI off, US$0, no model or vendor call.
//   zsh studio/tools/isolated.sh screens_rer 4471 start PLATFORM_IDENTITY=local AI_LIVE=off && tsx studio/tests/check_route_error_residuals_browser.ts 4471 xr_studio_screens_rer
import "reflect-metadata";
import { createRequire } from "node:module";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type BrowserContext, type Page } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { staffMenuLink } = shell;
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
async function open(o: { staff?: boolean; width?: number; fail?: string } = {}): Promise<{ ctx: BrowserContext; p: Page; errors: string[] }> {
  const ctx = await browser.newContext({ viewport: { width: o.width ?? 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript(([tok, fail, key]) => {
    if (tok) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: tok, expiresAt: Date.now() + 3_600_000 }));
    if (fail && !sessionStorage.getItem("rer-seeded")) { sessionStorage.setItem("rer-seeded", "1"); sessionStorage.setItem(key, fail); }
  }, [o.staff ? session.token! : "", o.fail ?? "", KEY] as const);
  const p = await ctx.newPage(), errors: string[] = [];
  p.on("pageerror", (e) => { if (!/ADOPT-03: the test switch fails/.test(e.message)) errors.push(e.message); });
  return { ctx, p, errors };
}
const go = async (p: Page, url: string) => { await p.goto(`${BASE}${url}`); await p.waitForLoadState("networkidle").catch(() => undefined); };
const shown = (p: Page, sel: string) => p.locator(sel).first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
const off = (p: Page) => p.evaluate((k) => sessionStorage.removeItem(k), KEY);
const focused = (p: Page) => p.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName}${a.tagName === "H1" ? `:${a.textContent?.trim()}` : ""}${a.closest("main") ? " in main" : ""}` : "none"; });
async function visiblePage(p: Page) {
  // A drawn page: words in #root, a visible header and a main region, never the tab-wide error page.
  await p.locator("#root header").first().waitFor({ timeout: 15_000 }).catch(() => undefined);
  const words = (await p.locator("#root").innerText().catch(() => "")).trim().length;
  return { words, header: await p.locator("#root header").first().isVisible().catch(() => false),
    main: await p.locator("#root main, #root [role=main]").count(), tabWide: await p.locator("[data-error-page]").count() };
}

// ------------------------------------------------------------------------------------------------ M3: a malformed address
const BAD = ["/money/pay/%E0%A4%A", "/portal/%E0%A4%A", "/platform/templates/%E0%A4%A", "/c/%E0%A4%A", "/front-office/leads/%E0%A4%A"];
for (const staff of [false, true]) for (const width of [1440, 375]) for (const url of BAD) {
  const { ctx, p, errors } = await open({ staff, width });
  await go(p, url);
  const v = await visiblePage(p);
  const uri = errors.filter((e) => /URI/i.test(e));
  ok(`ROUTE-ERROR-RESIDUALS M3 pass (${staff ? "staff" : "signed out"}, ${width} px): ${url} draws a visible page, no uncaught URIError`,
    v.words > 40 && v.header && v.main >= 1 && v.tabWide === 0 && uri.length === 0, { ...v, uri, errors: errors.slice(0, 2) });
  await ctx.close();
}
{ // fail side: a well-formed unknown address draws as before (the guard changes nothing for an address that decodes).
  const { ctx, p, errors } = await open({ staff: true });
  await go(p, "/c/nothing-here");
  const v = await visiblePage(p);
  ok("ROUTE-ERROR-RESIDUALS M3 fail side: /c/nothing-here (decodes) draws a page as before, no page error", v.words > 40 && v.header && v.tabWide === 0 && errors.length === 0, { ...v, errors });
  await ctx.close();
}

// ------------------------------------------------------------------------------------------------ m1: focus after Try again
const RETRY = [
  { name: "/pricing (signed out)", url: "/pricing", staff: false, h1: "Plans for immigration firms" },
  { name: "/tasks (staff)", url: "/tasks", staff: true, h1: "Tasks" },
];
for (const c of RETRY) for (const width of [1024, 375]) {
  const { ctx, p, errors } = await open({ staff: c.staff, width, fail: c.url });
  await go(p, c.url);
  const failed = await shown(p, "[data-route-error]");
  ok(`ROUTE-ERROR-RESIDUALS m1 setup (${width} px): ${c.name} fails inside its frame on the switch`, failed);
  if (!failed) { await ctx.close(); continue; }   // breaker r1 m2: a setup that did not fail is reported, never a crash
  await off(p);
  let reached = false;
  for (let i = 0; i < 80 && !reached; i++) { await p.keyboard.press("Tab"); reached = await p.evaluate(() => document.activeElement?.hasAttribute("data-route-error-retry") ?? false); }
  ok(`ROUTE-ERROR-RESIDUALS m1 (${width} px): ${c.name}: the keyboard reaches Try again`, reached);
  if (reached) await p.keyboard.press("Enter"); else await p.locator("[data-route-error-retry]").click({ timeout: 5_000 }).catch((e) => ok(`ROUTE-ERROR-RESIDUALS m1 (${width} px): ${c.name}: Try again clicked`, false, String(e).slice(0, 120)));
  const back = await p.getByRole("heading", { level: 1, name: c.h1 }).waitFor({ timeout: 15_000 }).then(() => true, () => false);
  await p.waitForFunction(() => document.activeElement && document.activeElement !== document.body, null, { timeout: 5_000 }).catch(() => undefined);
  const at = await focused(p);
  ok(`ROUTE-ERROR-RESIDUALS m1 pass (${width} px): ${c.name}: after Try again focus is on the page's heading or main region, not BODY`,
    back && (at === `H1:${c.h1} in main` || at.startsWith("H1:" + c.h1) || at === "MAIN" || at === "MAIN in main"), at);
  if (width === 1024) {
    const v = (await new AxeBuilder({ page: p }).include("#root").withTags(TAGS).analyze()).violations.map((x) => `${x.id}: ${x.nodes.map((n) => n.target.join(" ")).join(", ")}`);
    ok(`ROUTE-ERROR-RESIDUALS m1: ${c.name} after Try again, axe-core WCAG 2.2 A/AA: 0 violations`, v.length === 0, v);
  }
  ok(`ROUTE-ERROR-RESIDUALS m1 (${width} px): ${c.name}: no page error`, errors.length === 0, errors.slice(0, 2));
  await ctx.close();
}
{ // fail side: the switch still on, Try again fails again: the error state stays (its Try again), no page heading is focused.
  const { ctx, p } = await open({ width: 1024, fail: "/pricing" });
  await go(p, "/pricing");
  await shown(p, "[data-route-error]");
  await p.locator("[data-route-error-retry]").click();
  await p.waitForTimeout(800);
  const at = await focused(p);
  ok("ROUTE-ERROR-RESIDUALS m1 fail side: a retry that fails again keeps the error state, focus never on a page heading",
    await p.locator("[data-route-error]").count() === 1 && !at.startsWith("H1:Plans"), at);
  await ctx.close();
}

{ // a page with no h1 (breaker r1 m1): focus waits on the main region, never 3 s on BODY.
  const { ctx, p } = await open({ staff: true, width: 1440, fail: "/c/nothing-here" });
  await go(p, "/c/nothing-here");
  if (await shown(p, "[data-route-error]")) {
    await off(p);
    await p.locator("[data-route-error-retry]").focus();
    await p.keyboard.press("Enter");
    await p.waitForTimeout(1000);
    const at = await focused(p), h1 = await p.locator("#root main h1").count();
    ok("ROUTE-ERROR-RESIDUALS m1: /c/nothing-here (no h1) 1 s after Try again: focus on its main region (or a heading), not BODY",
      at !== "BODY" && (at.startsWith("MAIN") || at.startsWith("H1:")), { at, h1 });
  } else ok("ROUTE-ERROR-RESIDUALS m1 setup: /c/nothing-here fails on the switch", false);
  await ctx.close();
}

// ------------------------------------------------------------------------------------------------ m2: a link to the same address
{
  const { ctx, p } = await open({ staff: true, fail: "/tasks" });
  await go(p, "/tasks");
  await shown(p, "[data-route-error]");
  await off(p);
  const link = staffMenuLink(p, "/tasks").first();
  const has = await link.count() === 1;
  if (has) await link.click();
  const back = await p.getByRole("heading", { level: 1, name: "Tasks" }).waitFor({ timeout: 15_000 }).then(() => true, () => false);
  ok("ROUTE-ERROR-RESIDUALS m2: on a failed /tasks, the staff menu's Tasks link (the same address) clears the failure once the switch is off",
    has && back && await p.locator("[data-route-error]").count() === 0, { has, url: p.url() });
  await ctx.close();
}

await browser.close();
process.exit(summary() ? 1 : 0);
