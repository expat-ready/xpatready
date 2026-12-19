// ADOPT-13 (CR-878, R1.92; concept product/screens/adopt-13-settings-hub §8, §9, the tech lead's approval): one settings
// hub at /platform/settings with a menu in six groups, each section at its own old address. The row's Done when, a pass and
// a fail each:
//   DW1 the Owner sees every group (pass: the six groups in the row's order with all 16 sections, at 375, 1024 and 1440;
//       fail: a planted group whose every section needs an unheld key is not drawn, Node);
//   DW2 a Case officer sees only the sections their keys allow, the same set as visibleSections (pass: the hub equals a
//       fixed list held here, challenge M5, and visibleSections agrees; fail: Team is absent and its address still shows the
//       page's own refusal);
//   DW3 each section's old address opens that section with the hub's menu and its item marked current (pass: all 16 at
//       1440, aria-current "page"; four sub-addresses mark their section "true"; the side menu's "Settings" entry is marked;
//       the trail starts "Settings"; fail: /home and /account/licence have no hub menu, at 1024 the menu is not shown and the
//       page keeps today's width, the side menu holds no hub entry);
//   DW4 the browser's Back returns to the previous section (hub → Team → Offices, Back → Team, Back → the hub; one workspace
//       tab throughout, challenge M3);
//   common ADOPT conditions: keyboard only, axe-core 0 serious or critical on the hub and on Team at 375, 1024 and 1440.
// Node cases for hubSectionOf (challenge M5). Sample firm and Sample staff only; US$0, no model call; live AI off.
// Screenshots (deviceScaleFactor 1, git-ignored) in product/screens/adopt-13-settings-hub/screenshots/. Run from prototype/:
//   zsh studio/tools/isolated.sh adopt13 4443 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_adopt13_settings_hub_browser.ts 4443 xr_studio_adopt13
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import { ACCOUNT_SECTIONS, visibleSections, type AccountSection } from "../web/src/modules/platform/account-sections.ts";
import { hubGroups, hubPaths, hubSectionOf, underSettings } from "../web/src/modules/platform/settings/hub-sections.ts";
import { navSections, placeCrumb } from "../web/src/modules/platform/nav-config.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { accountSection, staffMenu, crumbTrail, readCrumbs } = shell;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4443), process.argv[3] ?? "xr_studio_adopt13"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "adopt-13-settings-hub", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();

// ------------------------------------------------------------------------------------------------ the row's table (fixed)
const ROW: [string, string[]][] = [
  ["Firm details", ["/platform/firm-profile", "/platform/offices", "/platform/branding", "/platform/terms", "/platform/advanced"]],
  ["People", ["/platform/team", "/platform/licences", "/platform/security"]],
  ["Messages", ["/platform/templates", "/platform/automatic-messages", "/platform/connections"]],   // QA-1315: Notifications is My account's only
  ["Data", ["/platform/import", "/platform/custom-fields", "/platform/your-data"]],
  ["Billing", ["/settings/billing"]],
  ["Help", ["/platform/trust"]],   // QA-1315: Help & support is My account's only
];
const ALL = ROW.flatMap(([, p]) => p);
/** DW2: the Case officer's hub sections (Sample firm's starter role; challenge M5: held here, not computed from the hub). */
const OFFICER_HUB = ["/platform/firm-profile", "/platform/terms", "/platform/advanced", "/platform/templates", "/platform/trust"];

ok("ADOPT-13 N1: the hub's groups are the row's six, in its order, with its 16 sections (QA-1315: Notifications and Help & support left for My account); each is an ACCOUNT_SECTIONS entry",
  JSON.stringify(hubGroups(["*"], undefined, ACCOUNT_SECTIONS.map((s) => ({ ...s, key: null }))).map((g) => [g.group.label, g.sections.map((s) => s.path)])) === JSON.stringify(ROW)
  && ALL.length === 16 && ALL.every((p) => ACCOUNT_SECTIONS.some((s) => s.path === p)) && hubPaths().length === 16);
const planted: AccountSection[] = [{ label: "Open", path: "/x/open", key: null, group: "firm" }, { label: "Locked", path: "/x/locked", key: "agent/test:locked", group: "firm" }];
const plantedGroups = [{ id: "a", label: "A", paths: ["/x/open"] }, { id: "b", label: "B", paths: ["/x/locked"] }];
ok("ADOPT-13 DW1 fail (Node): a group whose every section needs a key the person lacks is not drawn; holding the key draws it",
  JSON.stringify(hubGroups([], plantedGroups, planted).map((g) => g.group.id)) === '["a"]' && JSON.stringify(hubGroups(["agent/test:locked"], plantedGroups, planted).map((g) => g.group.id)) === '["a","b"]');
const cases: [string, string | null][] = [["/platform/team", "/platform/team"], ["/platform/import/new", "/platform/import"], ["/platform/advanced/timings", "/platform/advanced"],
  ["/account/notifications/all", null], ["/account/notifications", null], ["/platform/support", null], ["/platform/activity-log", "/platform/your-data"], ["/platform/offices/abc", "/platform/offices"],
  ["/platform/reports", null], ["/platform/teamx", null], ["/platform/settings", null], ["/account/licence", null],
  // break B3, B4: the router matches any case, decoded, with a trailing slash; so does the hub.
  ["/platform/TEAM", "/platform/team"], ["/platform/te%61m", "/platform/team"], ["/platform/team/", "/platform/team"]];
const wrong = cases.filter(([p, want]) => hubSectionOf(p) !== want);
ok("ADOPT-13 hubSectionOf (Node): an address belongs to its own section, a section above it, or the Activity log's; none else", wrong.length === 0, wrong.map(([p]) => `${p} → ${hubSectionOf(p)}`));
ok("ADOPT-13 crumb (Node): a firm section starts \"Settings\" linking to the hub; the hub is \"Settings\" alone; Notifications keeps \"My account\"",
  JSON.stringify(placeCrumb("/platform/team")) === JSON.stringify({ label: "Settings", to: "/platform/settings" }) && JSON.stringify(placeCrumb("/platform/activity-log")) === JSON.stringify({ label: "Settings", to: "/platform/settings" })
  && JSON.stringify(placeCrumb("/platform/settings")) === JSON.stringify({ label: "Settings" }) && placeCrumb("/account/notifications").label === "My account"
  && underSettings("/platform/team") && !underSettings("/account/notifications") && !underSettings("/home")
  && JSON.stringify(placeCrumb("/platform/settings/")) === JSON.stringify({ label: "Settings" }) && placeCrumb("/platform/TEAM").label === "Settings" && underSettings("/platform/settings/"));
const ownerSide = navSections(["agent/staff:manage", "agent/notification:manage-preferences", "agent/support-ticket:list"]).flatMap((s) => s.entries.map((e) => e.to));
ok("ADOPT-13 BR-4 (Node): the side menu holds no firm hub entry; one \"Settings\" entry; Notifications and Help & support stay in My account",
  ownerSide.includes("/platform/settings") && !ownerSide.includes("/platform/team") && !ownerSide.includes("/platform/trust") && ownerSide.includes("/account/notifications") && ownerSide.includes("/platform/support"), ownerSide);

// ------------------------------------------------------------------------------------------------ the browser
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const signIn = async (actorId: string): Promise<{ token: string; keys: string[] }> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId, secondStep: true });
  if (!r.body?.token) { console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2); }
  const me = await api(r.body.token, "GET", "/platform/me");
  return { token: r.body.token as string, keys: (me.body?.keys ?? []) as string[] };
};

await api(null, "GET", "/platform/me");   // the app seeds the Sample firms at start; this only waits for it
const OWNER = await signIn("user-R"), OFFICER = await signIn("user-O");
ok("ADOPT-13 setup: the Owner (user-R) and the Case officer (user-O) of the Sample firm signed in", OWNER.keys.length > OFFICER.keys.length && OFFICER.keys.length > 0, { owner: OWNER.keys.length, officer: OFFICER.keys.length });

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string, width: number) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const path = (p: Page) => new URL(p.url()).pathname;
/** The hub page's groups as drawn: heading and section addresses, in order. */
const readHub = (p: Page) => p.locator("[data-settings-hub] [data-settings-group]").evaluateAll((gs) => gs.map((g) => [g.querySelector("h2")?.textContent?.trim() ?? "",
  [...g.querySelectorAll("[data-settings-section]")].map((a) => a.getAttribute("data-settings-section") ?? "")] as [string, string[]]));
const marked = (p: Page) => p.locator("[data-settings-menu] [aria-current]").evaluateAll((as) => as.map((a) => `${a.getAttribute("data-settings-section")}=${a.getAttribute("aria-current")}`));
const trail = (p: Page) => readCrumbs(p).then((w) => w.crumbs);
const serious = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).include("main").analyze()).violations
  .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} (${v.nodes.length})`);
const openAt = async (p: Page, to: string, wait = "main h1") => { await p.goto(`${BASE}${to}`); await p.locator(wait).first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(250); };

try {
  // ---------------------------------------------------------------------------------------------- DW1, DW2, axe on the hub
  for (const [who, person] of [["Owner", OWNER], ["Case officer", OFFICER]] as const) {
    for (const width of [1440, 1024, 375]) {
      const p = await tab(person.token, width);
      await openAt(p, "/platform/settings", "[data-settings-hub] [data-settings-section]");
      const hub = await readHub(p), shown = hub.flatMap(([, s]) => s);
      if (who === "Owner") ok(`ADOPT-13 DW1 pass (${width} px): the Owner sees every group, in the row's order, with all 16 sections`, JSON.stringify(hub) === JSON.stringify(ROW), hub);
      else {
        const byKeys = visibleSections(ACCOUNT_SECTIONS, person.keys).map((s) => s.path).filter((x) => ALL.includes(x));
        ok(`ADOPT-13 DW2 pass (${width} px): the Case officer sees exactly their sections (the fixed list), the same set as visibleSections`,
          JSON.stringify([...shown].sort()) === JSON.stringify([...OFFICER_HUB].sort()) && JSON.stringify([...byKeys].sort()) === JSON.stringify([...OFFICER_HUB].sort())
          && hub.every(([label, s]) => s.length > 0 && JSON.stringify(s) === JSON.stringify(ROW.find(([l]) => l === label)![1].filter((x) => OFFICER_HUB.includes(x)))), { shown, byKeys });
      }
      ok(`ADOPT-13 (${who}, ${width} px): one h1 "Settings" with its one-line description, the trail is "Settings" alone, no hub menu column on the hub page`,
        JSON.stringify(await p.locator("main h1").allInnerTexts()) === '["Settings"]' && (await p.locator("[data-settings-intro]").count()) === 1 && JSON.stringify(await trail(p)) === '[]' && (await p.locator("[data-settings-menu]").count()) === 0, await trail(p));   // UI-1b: the hub is top-level: no crumb (its title says Settings)
      if (width === 375) ok(`ADOPT-13 (${who}, 375 px): no sideways scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      const v = await serious(p);
      ok(`ADOPT-13 axe (${who}, hub, ${width} px): 0 serious or critical`, v.length === 0, v);
      await p.screenshot({ path: join(SHOTS, `adopt13-${who === "Owner" ? "owner" : "officer"}-hub@${width}.png`), fullPage: true });
      await p.context().close();
    }
  }
  // DW2 fail: Team by its address, as the Case officer.
  {
    const p = await tab(OFFICER.token, 1440);
    await openAt(p, "/platform/team", "[data-team-refused]");
    const items = await p.locator("[data-settings-menu] [data-settings-section]").evaluateAll((as) => as.map((a) => a.getAttribute("data-settings-section")));
    ok("ADOPT-13 DW2 fail: the Case officer opening Team by its address sees the page's own refusal, beside the hub's menu without a Team item",
      (await p.locator("[data-team-refused]").count()) === 1 && items.length === OFFICER_HUB.length && !items.includes("/platform/team"), items);
    await p.context().close();
  }

  // ---------------------------------------------------------------------------------------------- DW3 at 1440
  const p = await tab(OWNER.token, 1440);
  const missed: string[] = [];
  for (const to of ALL) {
    await openAt(p, to, "[data-settings-menu]");
    const m = await marked(p);
    if (!(await p.locator("[data-settings-menu]").isVisible()) || JSON.stringify(m) !== JSON.stringify([`${to}=page`])) missed.push(`${to}: ${m.join(",")}`);
  }
  ok("ADOPT-13 DW3 pass: each of the 16 old addresses opens its section with the hub's menu, its item alone marked aria-current=\"page\"", missed.length === 0, missed);
  const subs: [string, string][] = [["/platform/advanced/timings", "/platform/advanced"], ["/platform/import/new", "/platform/import"], ["/platform/activity-log", "/platform/your-data"]];
  const subMissed: string[] = [];
  for (const [to, section] of subs) { await openAt(p, to, "[data-settings-menu]"); const m = await marked(p); if (JSON.stringify(m) !== JSON.stringify([`${section}=true`])) subMissed.push(`${to}: ${m.join(",")}`); }
  ok("ADOPT-13 DW3 pass: a page under a section (Timings, New import, Activity log) marks that section aria-current=\"true\"", subMissed.length === 0, subMissed);
  await openAt(p, "/platform/team", "[data-settings-menu]");
  const side = accountSection(p, "/platform/settings");
  ok("ADOPT-13 DW3 pass (Team): the side menu's \"Settings\" entry is marked (aria-current=\"true\"); the trail is \"Settings\" above the title Team (UI-1b: parents only), linking to the hub",
    (await side.getAttribute("aria-current")) === "true" && JSON.stringify(await trail(p)) === '["Settings"]' && (await readCrumbs(p)).title === "Team"
    && (await crumbTrail(p).locator("a").first().getAttribute("href")) === "/platform/settings", await trail(p));
  const sideHubEntries = await staffMenu(p).locator('a').evaluateAll((as, hub) => as.map((a) => new URL((a as HTMLAnchorElement).href).pathname).filter((x) => (hub as string[]).includes(x)), ALL);
  ok("ADOPT-13 DW3 fail: the side menu holds no hub entry (QA-1315: Notifications and Help & support are My account's only, not in the hub)", sideHubEntries.length === 0, sideHubEntries);
  await p.screenshot({ path: join(SHOTS, "adopt13-owner-team@1440.png") });
  const navNames = await p.locator("nav[aria-label]").evaluateAll((ns) => ns.filter((n) => (n as HTMLElement).offsetParent !== null).map((n) => n.getAttribute("aria-label")));
  ok("ADOPT-13 (review I3, break B1): every navigation landmark shown on Team at 1440 px has its own name", new Set(navNames).size === navNames.length && navNames.includes("Settings sections"), navNames);
  ok("ADOPT-13 (break B2): on a section page the page's h1 is the first heading in main (the hub's group names are not headings)",
    await p.locator("main").evaluate((m) => m.querySelector("h1, h2, h3")?.tagName === "H1"));
  const v1440 = await serious(p);
  ok("ADOPT-13 axe (Owner, Team, 1440 px): 0 serious or critical", v1440.length === 0, v1440);
  for (const to of ["/home", "/account/licence"]) { await openAt(p, to, "main"); await p.waitForTimeout(300); ok(`ADOPT-13 DW3 fail: ${to} has no hub menu`, (await p.locator("[data-settings-menu]").count()) === 0); }

  // ---------------------------------------------------------------------------------------------- keyboard at 1440
  await openAt(p, "/platform/team", "[data-settings-menu]");
  await p.locator("[data-settings-menu] a").first().focus();
  const order: string[] = [];
  for (let i = 0; i < ALL.length; i++) { order.push(await p.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute("data-settings-section") ?? "")); await p.keyboard.press("Tab"); }
  let onOffices = false;
  await p.locator('[data-settings-menu] a[data-settings-section="/platform/firm-profile"]').focus();
  for (let i = 0; i < 4 && !onOffices; i++) { await p.keyboard.press("Tab"); onOffices = (await p.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute("data-settings-section"))) === "/platform/offices"; }
  if (onOffices) { await p.keyboard.press("Enter"); await p.waitForURL(`${BASE}/platform/offices`, { timeout: 15_000 }); }
  ok("ADOPT-13 keyboard: Tab walks the hub's menu in the row's order; Enter on Offices opens it", JSON.stringify(order) === JSON.stringify(ALL) && path(p) === "/platform/offices", { order, at: path(p) });
  await p.context().close();

  // ---------------------------------------------------------------------------------------------- DW3 below 1280, axe on Team
  for (const width of [1024, 375]) {
    const q = await tab(OWNER.token, width);
    await openAt(q, "/account/licence", "main h1"); const before = await q.locator("main").evaluate((m) => m.getBoundingClientRect().width);
    await openAt(q, "/platform/team", "main h1"); const after = await q.locator("main").evaluate((m) => m.getBoundingClientRect().width);
    ok(`ADOPT-13 DW3 fail (${width} px): below 1280 px the hub's menu is not shown and the page keeps today's width; the trail's "Settings" leads to the hub`,
      !(await q.locator("[data-settings-menu]").isVisible()) && Math.abs(before - after) < 1 && (await crumbTrail(q).locator("a").first().getAttribute("href")) === "/platform/settings", { before, after });
    const v = await serious(q);
    ok(`ADOPT-13 axe (Owner, Team, ${width} px): 0 serious or critical`, v.length === 0, v);
    await q.screenshot({ path: join(SHOTS, `adopt13-owner-team@${width}.png`) });
    await q.context().close();
  }
  for (const [to, name] of [["/platform/branding", "branding"], ["/platform/templates", "templates"]] as const) {
    for (const width of [1440, 1024]) { const q = await tab(OWNER.token, width); await openAt(q, to, "main h1"); await q.screenshot({ path: join(SHOTS, `adopt13-owner-${name}@${width}.png`) }); await q.context().close(); }
  }

  // ---------------------------------------------------------------------------------------------- DW4: Back
  {
    const q = await tab(OWNER.token, 1440);
    await openAt(q, "/platform/settings", "[data-settings-hub] [data-settings-section]");
    await q.locator('[data-settings-hub] [data-settings-section="/platform/team"]').click(); await q.waitForURL(`${BASE}/platform/team`); await q.locator("[data-settings-menu]").waitFor();
    await q.locator('[data-settings-menu] [data-settings-section="/platform/offices"]').click(); await q.waitForURL(`${BASE}/platform/offices`); await q.waitForTimeout(250);
    const tabsAfter = await q.locator("[data-ws-tab]").count();   // review I2: the strip's tabs (none while one item is open)
    await q.goBack(); await q.waitForURL(`${BASE}/platform/team`, { timeout: 15_000 }); await q.locator("[data-settings-menu] [aria-current]").first().waitFor({ timeout: 15_000 }); await q.waitForTimeout(250);
    const backTeam = path(q), markTeam = await marked(q);
    await q.goBack(); await q.waitForURL(`${BASE}/platform/settings`, { timeout: 15_000 });
    ok("ADOPT-13 DW4 pass: hub → Team → Offices; Back returns to Team with Team marked, Back again to the hub",
      backTeam === "/platform/team" && JSON.stringify(markTeam) === '["/platform/team=page"]' && path(q) === "/platform/settings", { backTeam, markTeam, last: path(q) });
    ok("ADOPT-13 DW4 (challenge M3): the hub's links move the one workspace tab; no second tab opened", tabsAfter === 0, { tabsAfter });
    await openAt(q, "/platform/team", "[data-settings-menu]");
    // UI-10 (P-1063): only records open as tabs: a Ctrl-click on a hub item keeps the browser's own way (no in-app tab), and the
    // count can still see one: a record's link (a lead) Ctrl-clicked opens its tab in the background.
    await q.locator('[data-settings-menu] [data-settings-section="/platform/licences"]').click({ modifiers: ["Control"] }); await q.waitForTimeout(600);
    const hubTabs = await q.locator("[data-ws-tab]").count();
    for (const x of q.context().pages()) if (x !== q) await x.close();
    await q.evaluate(() => { const a = document.createElement("a"); a.href = "/front-office/leads/adopt13-count"; a.textContent = "lead"; document.querySelector("[data-workspace] main")!.appendChild(a); a.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ctrlKey: true })); a.remove(); });
    await q.locator('[data-ws-tab][data-ws-path="/front-office/leads/adopt13-count"]').waitFor({ timeout: 15_000 }).catch(() => undefined);
    ok("ADOPT-13 DW4 fail case (review I2; UI-10): a Ctrl-click on a hub item opens no in-app tab, and a lead's link Ctrl-clicked does, so the count above can see a tab",
      hubTabs === 0 && (await q.locator("[data-ws-tab]").count()) === 1 && path(q) === "/platform/team", { hubTabs, tabs: await q.locator("[data-ws-tab]").count(), at: path(q) });
    await q.context().close();
  }
  ok("ADOPT-13: no page error in any tab", errs.length === 0, errs);
} catch (e) {
  ok(`ADOPT-13: the check stopped: ${(e as Error).stack?.slice(0, 600)}`, false);
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
