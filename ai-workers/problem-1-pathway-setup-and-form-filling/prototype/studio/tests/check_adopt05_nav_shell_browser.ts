// ADOPT-05 (CR-870, R1.80 anchor; concept product/screens/adopt-05-nav-shell, the tech lead's answers on #6626): the staff
// menu in four groups from one nav config, the group as the crumb trail's first crumb, and the page scaffold. Walked on an
// isolated copy (never :4400), with a pass and a fail per rule:
//   N0  the check's own group table (fixed here, never read from the config: challenge M6) covers every entry of today's two
//       lists (ACCOUNT_SECTIONS, WORK_MENU) exactly once; ADOPT-13: the 16 firm entries the settings hub holds are in its own
//       HUB row (not in the side menu; one "Settings" entry stands for them), and the Firm settings group is named "Firm" (QA-1315; was "Settings");
//   BR-1 every entry the person may see appears exactly once, in the nav landmark of its group, in both menus (the wide side
//       column at 1440 and 1024, the narrow rows at 375), and nothing else is there; fail: the counter catches a planted duplicate;
//   BR-2 the Case officer sees exactly visibleSections' entries (unchanged); fail: Team (agent/staff:manage, not held) is absent;
//   BR-3 a group with no visible entry is not drawn (Node, a planted list: every real role sees Firm settings, challenge M2);
//   BR-5 Team, Firm profile and Offices are on the scaffold: one h1, and the crumb trail's last item equals it; Q2: the
//       trail's first crumb names the group ("Settings", ADOPT-13); fail: a page under no entry keeps "My account";
//   keyboard only: Tab from the menu's first link reaches Team and Enter opens it; axe-core: 0 serious or critical in the
//   menu and the page at 375, 1024 and 1440; no sideways scroll at 375.
// Sample firm and Sample staff only; US$0, no model call; live AI off. Screenshots (deviceScaleFactor 1, git-ignored) in
// product/screens/adopt-05-nav-shell/screenshots/. Run from prototype/:
//   zsh studio/tools/isolated.sh adopt05 4441 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_adopt05_nav_shell_browser.ts 4441 xr_studio_adopt05
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Locator, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import { ACCOUNT_SECTIONS, visibleSections, type AccountSection } from "../web/src/modules/platform/account-sections.ts";
import { CORPORATE_MENU, WORK_MENU } from "../web/src/modules/platform/home/release-one-menu.ts";
import { groupOf, navSections, placeCrumb } from "../web/src/modules/platform/nav-config.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { SEL, staffMenu, readCrumbs, waitForStaffMenu } = shell;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4441), process.argv[3] ?? "xr_studio_adopt05"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "adopt-05-nav-shell", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();

// ------------------------------------------------------------------------------------------------ the fixed group table
const LABEL = { work: "Work", clients: "Clients and cases", corporate: "Corporate", firm: "Firm", account: "My account" } as const;   // QA-1315 (amends ADOPT-13 Q3): the group is "Firm", its entry "Settings"
type G = keyof typeof LABEL;
const TABLE: Record<G, string[]> = {
  work: ["/home", "/tasks", "/front-office/leads", "/front-office/pipeline", "/front-office/bookings", "/platform/reports", "/platform/complaints"],
  clients: ["/clients", "/cases", "/platform/unmatched"],
  corporate: ["/corporate/employers"],   // CORP-NAV (P-1040): drawn only when the firm's plan allows corporate cases
  firm: ["/platform/settings", "/front-office/settings/web-form"],   // ADOPT-13: the hub's entry and Web form (Q3)
  account: ["/account", "/account/licence", "/account/availability", "/account/video", "/account/calendar", "/account/email", "/account/notifications", "/platform/support"],
};
/** ADOPT-13 BR-4: the firm entries that sit in the settings hub, not in the side menu. */
const HUB = ["/platform/connections", "/platform/team", "/platform/licences", "/platform/security", "/platform/terms", "/platform/firm-profile", "/platform/offices", "/platform/advanced",
  "/platform/branding", "/platform/templates", "/platform/import", "/platform/automatic-messages", "/platform/custom-fields", "/settings/billing", "/platform/your-data", "/platform/trust"];
const groupIn = (to: string) => (Object.keys(TABLE) as G[]).find((g) => TABLE[g].includes(to));
/** Addresses that appear more than once (the BR-1 counter). */
const dupes = (list: readonly string[]) => [...new Set(list.filter((x, i) => list.indexOf(x) !== i))];

const lists = [...ACCOUNT_SECTIONS.map((s) => s.path), ...WORK_MENU.map((l) => l.to), ...CORPORATE_MENU.map((l) => l.to)], tabled = [...Object.values(TABLE).flat(), ...HUB];
ok("ADOPT-05 N0: the check's group table holds every entry of today's two lists exactly once, and nothing else", dupes(tabled).length === 0 && dupes(lists).length === 0
  && lists.length === tabled.length && lists.every((x) => tabled.includes(x)), { notTabled: lists.filter((x) => !tabled.includes(x)), extra: tabled.filter((x) => !lists.includes(x)) });
ok("ADOPT-05 BR-1 fail: the counter catches an entry planted twice", JSON.stringify(dupes(["/a", "/b", "/a"])) === JSON.stringify(["/a"]) && dupes(["/a", "/b"]).length === 0);

// ------------------------------------------------------------------------------------------------ BR-3 and Q2 in Node
const planted: AccountSection[] = [
  { label: "Own", path: "/account", key: null, group: "account" },
  { label: "Firm thing", path: "/platform/firm-thing", key: "agent/test:firm", group: "firm" },
];
const groupsWith = (keys: string[]) => navSections(keys, planted, []).map((s) => s.group.id);
ok("ADOPT-05 BR-3 pass: a group whose every entry needs a key the person lacks is not drawn (no empty Firm settings heading)", JSON.stringify(groupsWith([])) === JSON.stringify(["account"]), groupsWith([]));
ok("ADOPT-05 BR-3 fail: holding that key draws the group", JSON.stringify(groupsWith(["agent/test:firm"])) === JSON.stringify(["firm", "account"]), groupsWith(["agent/test:firm"]));
ok("ADOPT-05 Q2 pass: an address under an entry takes its group (/platform/offices/x is Firm; /clients/x Clients and cases); ADOPT-13: the Settings crumb links to the hub; QA-1315: Web form's crumb is \"Settings\" too",
  groupOf("/platform/offices/abc")?.label === "Firm" && groupOf("/clients/abc")?.label === "Clients and cases" && placeCrumb("/platform/team").label === "Settings" && placeCrumb("/platform/team").to === "/platform/settings"
  && JSON.stringify(placeCrumb("/front-office/settings/web-form")) === JSON.stringify({ label: "Settings", to: "/platform/settings" }));
ok("ADOPT-05 Q2 fail: an address under no entry keeps \"My account\" (as before)", JSON.stringify(placeCrumb("/platform/no-such")) === JSON.stringify({ label: "My account", to: "/account" }));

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
// CORP-NAV (P-1040): the Corporate group shows only when the firm's plan allows corporate cases; the server answers.
const CORPORATE = (await api(OWNER.token, "GET", "/runtime/corporate")).body?.on === true ? CORPORATE_MENU.map((l) => l.to) : [];
ok("ADOPT-05 setup: the Owner (user-R) and the Case officer (user-O) of the Sample firm signed in; the officer holds fewer keys", OWNER.keys.length > OFFICER.keys.length && OFFICER.keys.length > 0, { owner: OWNER.keys.length, officer: OFFICER.keys.length });

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string, width: number) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
/** The menu as drawn: each group landmark's name and its links' addresses, in order. */
const readMenu = (box: Locator) => box.locator("nav[data-nav-group]").evaluateAll((navs) => navs.map((n) => ({ group: n.getAttribute("data-nav-group") ?? "", name: n.getAttribute("aria-label") ?? "",
  hrefs: [...n.querySelectorAll("a")].map((a) => new URL((a as HTMLAnchorElement).href).pathname) })));
const serious = async (p: Page, include: string[]) => {
  let b = new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]);
  for (const i of include) b = b.include(i);
  return (await b.analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} (${v.nodes.length})`);
};

try {
  for (const [who, person] of [["Owner", OWNER], ["Case officer", OFFICER]] as const) {
    const shown = [...visibleSections(ACCOUNT_SECTIONS, person.keys).map((s) => s.path).filter((x) => !HUB.includes(x)), ...WORK_MENU.filter((l) => !l.key || person.keys.includes(l.key)).map((l) => l.to), ...CORPORATE].filter((x) => groupIn(x) !== "account");   // BASIC; UI-3a: My account's entries are in the user menu, not the side menu (check_ui3a_user_menu_browser M2)S-SWEEP-ROLES R-1: a keyed entry only for its key's holders
    for (const width of [1440, 1024, 375]) {
      const narrow = width < 768;
      const p = await tab(person.token, width), box = staffMenu(p, { narrow });
      await p.goto(`${BASE}/platform/team`); await waitForStaffMenu(p, 60_000, { narrow });   // UI-4b: below 768 px it opens the phone drawer
      await box.locator("nav[data-nav-group]").first().waitFor({ timeout: 60_000 });
      if (CORPORATE.length) await box.locator('nav[data-nav-group="corporate"]').waitFor({ timeout: 30_000 });   // CORP-NAV: the section arrives with the server's answer
      await p.waitForTimeout(300);
      const menu = await readMenu(box), all = menu.flatMap((m) => m.hrefs);
      const misplaced = menu.flatMap((m) => m.hrefs.filter((h) => groupIn(h) !== m.group).map((h) => `${h} in ${m.group}`));
      const names = menu.every((m) => m.name === (narrow ? `${LABEL[m.group as G]} sections` : LABEL[m.group as G]));
      ok(`ADOPT-05 BR-1 pass (${who}, ${width} px, ${narrow ? "narrow rows" : "side column"}): every entry the person may see appears exactly once, in its group's landmark, and nothing else`,
        dupes(all).length === 0 && misplaced.length === 0 && all.length === shown.length && shown.every((x) => all.includes(x)) && names,
        { dupes: dupes(all), misplaced, missing: shown.filter((x) => !all.includes(x)), extra: all.filter((x) => !shown.includes(x)), groups: menu.map((m) => m.name) });
      ok(`ADOPT-05 BR-1 pass (${who}, ${width} px): the groups come in order Work, Clients and cases, Settings, My account`,
        JSON.stringify(menu.map((m) => m.group)) === JSON.stringify((["work", "clients", "corporate", "firm", "account"] as G[]).filter((g) => menu.some((m) => m.group === g))) && menu.length >= 3, menu.map((m) => m.group));
      if (who === "Case officer") {
        const hidden = ACCOUNT_SECTIONS.filter((s) => !visibleSections([s], person.keys).length).map((s) => s.path);
        ok(`ADOPT-05 BR-2 pass (${width} px): the Case officer sees none of the ${hidden.length} entries visibleSections drops`, hidden.length > 0 && hidden.every((h) => !all.includes(h)), { hidden, shownToo: hidden.filter((h) => all.includes(h)) });
        ok(`ADOPT-05 BR-2 fail (${width} px): Team, whose key (agent/staff:manage) the Case officer lacks, is not in the menu`, !person.keys.includes("agent/staff:manage") && !all.includes("/platform/team"));
      }
      // UI-4b: at 375 the menu is the phone drawer's (a list per group, not one row per group): no sideways scroll, and every
      // group sits inside the drawer's width.
      if (narrow) ok(`ADOPT-05 (${who}, 375 px): no sideways scroll; every group of the phone drawer's menu fits inside the drawer`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
        && (await p.evaluate(() => { const d = document.querySelector("[data-menu-drawer]")?.getBoundingClientRect(); return !!d && [...document.querySelectorAll("[data-menu-drawer] nav[data-nav-group]")].every((n) => { const r = n.getBoundingClientRect(); return r.left >= d.left - 1 && r.right <= d.right + 1; }); })));
      const v = await serious(p, narrow ? ["main"] : ["main", SEL.staffMenu]);
      ok(`ADOPT-05 axe (${who}, ${width} px): 0 serious or critical in the menu and the page`, v.length === 0, v);
      await p.screenshot({ path: join(SHOTS, `adopt05-${who === "Owner" ? "owner" : "officer"}-team@${width}.png`) });
      await p.context().close();
    }
  }

  // ---------------------------------------------------------------------------------------------- BR-5 and Q2 in the browser
  const p = await tab(OWNER.token, 1440);
  for (const [path, title] of [["/platform/team", "Team"], ["/platform/firm-profile", "Firm profile"], ["/platform/offices", "Offices"]] as const) {
    await p.goto(`${BASE}${path}`); await p.locator("main [data-page-scaffold] h1").waitFor({ timeout: 60_000 }); await p.waitForTimeout(200);
    const h1s = await p.locator("main h1").allInnerTexts();
    const trail = await readCrumbs(p).then((w) => w.crumbs);
    // UI-1b (concept §2.3, §13 G8): the trail lists the parents only, in the scaffold's header above the title; the title names
    // the page, so the trail never ends with it (it ended at it before UI-1b).
    ok(`ADOPT-05 BR-5 pass (${title}): on the page scaffold, one h1, and the crumb trail (parents only, in the scaffold) stops above it: "${trail.join(" › ")}"`,
      (await p.locator("main [data-page-scaffold]").count()) === 1 && h1s.length === 1 && h1s[0].trim() === title && trail.length > 0 && !trail.includes(title)
        && (await p.locator('main [data-page-scaffold] nav[aria-label="Path"]').count()) === 1, { h1s, trail });
    ok(`ADOPT-05 Q2 pass (${title}): the trail's first crumb names the group, "Settings" (ADOPT-13)`, trail[0]?.trim() === "Settings", trail);
  }
  // UI-1b (§13 G8): "My account" is a menu group, not a page, so a My account page draws no trail; the place still starts
  // "My account" (the tab and placeCrumb, Q2 above), and the title names the page.
  await p.goto(`${BASE}/account/availability`); await p.locator("main h1").first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(300);
  const own = await readCrumbs(p);
  ok("ADOPT-05 Q2 pass (Availability): a My account page shows no menu group as a crumb (UI-1b), its title names it", own.crumbs.length === 0 && !!own.title, own);
  await p.goto(`${BASE}/front-office/leads`); await p.locator("main").waitFor({ timeout: 60_000 }); await p.waitForTimeout(300);
  // UI-1b: Leads is a top-level page (its area's own first page), so it draws no trail at all, and never a menu group.
  const other = await readCrumbs(p);
  ok("ADOPT-05 Q2 fail: a page with its own area (Leads, the Sales area) shows no menu group as a crumb (UI-1b: none at all on a top-level page)", other.crumbs.length === 0 && !/\b(Work|Settings|Clients and cases)\b/.test(other.text), other);

  // ---------------------------------------------------------------------------------------------- keyboard only
  await p.goto(`${BASE}/home`); await staffMenu(p).locator('a').first().waitFor({ timeout: 60_000 });
  await staffMenu(p).locator('a').first().focus();
  let reached = false;
  for (let i = 0; i < 40 && !reached; i++) {
    reached = (await p.evaluate(() => new URL((document.activeElement as HTMLAnchorElement | null)?.href ?? "x:/").pathname)) === "/platform/settings";
    if (!reached) await p.keyboard.press("Tab");
  }
  if (reached) { await p.keyboard.press("Enter"); await p.waitForURL(`${BASE}/platform/settings`, { timeout: 15_000 }); }
  ok("ADOPT-05 keyboard: Tab from the menu's first link reaches Settings (ADOPT-13's hub entry) and Enter opens it", reached && new URL(p.url()).pathname === "/platform/settings", p.url());
  await p.screenshot({ path: join(SHOTS, "adopt05-owner-team-keyboard@1440.png") });
  await p.context().close();
  ok("ADOPT-05: no page error in any tab", errs.length === 0, errs);
} catch (e) {
  ok(`ADOPT-05: the check stopped: ${(e as Error).stack?.slice(0, 600)}`, false);
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
