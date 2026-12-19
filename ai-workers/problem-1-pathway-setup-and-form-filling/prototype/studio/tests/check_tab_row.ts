// UI-10, first part (SETTINGS-NO-TAB, R1.80; concept screens/UI-SHELL-POLISH/concept.md §11.4 and fault F11; P-1063, the
// records-only tab row): on staging, My account › Calendar and Email opened as workspace tabs ("Calendar ×", "Email ×").
// Every settings and My account page now replaces the view and makes no tab; a case's and a lead's page still make one.
// Walked in a browser on an isolated copy (never :4400), at 1440 and 390. Lines:
//   S0 the rule's own list: every My account and firm entry of ACCOUNT_SECTIONS, the hub and each hub section, a sub-page
//      of one (an office) and the front office's own settings are settings pages; a case, a client, a lead, Home are not;
//   S1 (1440) from Home, each settings and My account entry of the side menu (Calendar and Email among them) shows its
//      page and the tab row holds no tab for it (only Home's tab, the way back), one click back; after a reload the same;
//      from a lead's page, the Sales menu's own Settings entries (Web form, …) make no tab either;
//   S2 (390) the same entries from the phone's menu rows: the page shows and no tab is made;
//   S3 records still make tabs: a Ctrl-click on a lead in the list and on a case in the case list each add that record's tab;
//   S4 fail case (the counter can see a tab): a Ctrl-click on Calendar in the menu, the person's explicit ask for a second
//      tab, does add one;
//   S5 (review I1) Back through settings pages shown in the one view tab never moves a lead's tab onto a settings page;
//   S6 (review I2) plain clicks: the menu's Leads, from Home and from a settings page, makes its own tab (the settings page
//      stays in the hidden view tab), and a lead opened from that list keeps a tab;
//   S7 (REVIEW-7572, EXPERIENCE §M12 roving tabindex) keyboard: with a settings page in the hidden view tab, Tab reaches the
//      row (its first tab takes tabIndex 0) and Enter on the lead's tab brings the lead back;
//   S8 (review N1) Home › Calendar › Leads, closing Leads brings Home forward, not the hidden Calendar;
//   S9 (review N2) a tab opened by Ctrl-click on Licence and made active is not taken over by the next settings menu link;
//      no page error anywhere. (Review N3, Back recomputing `view`, has no visible effect while offRow hides it: read, not walked.)
// Sample firm only, fresh copy. US$0, no model call. Arguments: the isolated copy's port and database:
//   zsh studio/tools/isolated.sh ui10_tabs 4796 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_tab_row.ts 4796 xr_studio_ui10_tabs
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import shell from "./lib/shell.cjs";
import { ACCOUNT_SECTIONS } from "../web/src/modules/platform/account-sections.ts";
import { hubPaths, hubSectionOf, normPath, SETTINGS_PATH } from "../web/src/modules/platform/settings/hub-sections.ts";
import { isSettingsPage, itemOf } from "../web/src/components/workspace-tabs.ts";
import { client, recorder } from "./runtime/api.ts";
import { call, firms, openCase } from "../acceptance/lib/m3.ts";   // a real case, opened as A24-2 does
import { tabs, until } from "./lib/multi-view.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const [PORT, DBNAME] = [Number(process.argv[2]), process.argv[3] ?? ""];
if (!PORT || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();

// ------------------------------------------------------------------------------------------------ S0: the rule's list
const settingsEntries = ACCOUNT_SECTIONS.filter((s) => s.group === "account" || s.group === "firm").map((s) => s.path);
const mustBe = [...settingsEntries, ...hubPaths(), "/account/calendar", "/account/email", "/platform/settings", "/platform/offices/abc", "/platform/activity-log", "/front-office/settings/timings", "/money/settings/getting-paid", "/Account/Calendar/"];
const mustNot = ["/cases", "/cases/abc", "/clients/abc", "/front-office/leads", "/front-office/leads/abc", "/home", "/tasks", "/platform/unmatched", "/accounting", "/c/abc", "/platform/support/abc"];
ok("S0 every My account and settings address is a settings page (Calendar and Email among them)", mustBe.every(isSettingsPage), mustBe.filter((p) => !isSettingsPage(p)));
ok("S0 a case, a client, a lead and the work pages are not", !mustNot.some(isSettingsPage), mustNot.filter(isSettingsPage));
// Review I1 (adopt04 FAIL 3): workspace-tabs.ts is in the first load, so it writes its list out instead of importing
// hub-sections.ts. This line holds that list to the rule read from hub-sections.ts (hubSectionOf) on every menu entry, every
// hub section, a sub-page of each, and the lines above: a section added to the hub and not to SETTINGS_PREFIXES fails here.
const fromHub = (path: string) => { const p = normPath(itemOf(path)); return /^\/(account|settings)(\/|$)/.test(p) || p === SETTINGS_PATH || p === "/platform/support" || /^\/(front-office|money)\/settings(\/|$)/.test(p) || hubSectionOf(p) !== null; };
const sweep = [...new Set([...ACCOUNT_SECTIONS.map((s) => s.path), ...hubPaths(), ...hubPaths().map((h) => `${h}/abc`), ...mustBe, ...mustNot, "/platform/settings/abc", "/platform/activity-log/abc"])];
ok("S0 the first load's own list agrees with hub-sections.ts on every entry, section and sub-page", sweep.every((p) => isSettingsPage(p) === fromHub(p)), sweep.filter((p) => isSettingsPage(p) !== fromHub(p)));

// ------------------------------------------------------------------------------------------------ setup (Sample)
await fetch(`${BASE}/api/platform/me`);   // waits for the Sample seed
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirmsFrontOffice(db); await db.$disconnect();
const signIn = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: "user-R", secondStep: true }) }).then((r) => r.json()) as { token?: string };
if (!signIn.token) { console.error("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
const T = signIn.token, run = Date.now().toString(36).slice(-4);
const lead = await fetch(`${BASE}/api/front-office/leads`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${T}` },
  body: JSON.stringify({ requestId: randomUUID(), source: "Phone call", givenNames: `Row${run}`, familyName: "Sample", email: `row${run}@ui10.example`, phone: "+1 416 555 0100", confirmedNew: true }) }).then((r) => r.json()) as { id?: string };
const LEAD = lead.id ?? "", LEAD_PATH = `/front-office/leads/${LEAD}`;
const comboId = (key: string) => sql(`select c.id from combination c where c.combination_key='${key}' and exists (select 1 from config_release r where r.combination_id=c.id)`);
if (!comboId("vv.single")) { const l = await call("POST", "/demo/load", { sample: "configured" }, "user-A"); if (l.status >= 300) { console.error("STOP  the configured checkpoint did not load", l.status); process.exit(2); } }
const f = await firms(), officer = f.officer ?? "user-O";
const CASE = await openCase(comboId("vv.single"), undefined, f.rep ? { representative: f.rep, caseOfficers: [officer] } : undefined, `UI10-${run}`);
ok("setup: one case opened", !!CASE?.id, CASE);
ok("setup: the Owner signed in; one lead", !!LEAD && sql(`select count(*) from fo_lead where id = '${LEAD}'`) === "1", lead);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const page = async (width: number) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, T);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e).slice(0, 300)));
  return p;
};
const at = (p: Page) => new URL(p.url()).pathname;
/** Every tab the workspace keeps (drawn or not), from sessionStorage: what a reload would bring back. */
const kept = (p: Page) => p.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith("xr.workspace.v1:")).flatMap((k) => ((JSON.parse(sessionStorage.getItem(k) ?? "null") as { tabs?: { path: string; view?: boolean }[] } | null)?.tabs ?? [])));
/** The tabs the person sees: the strip's tabs at 1440, the "Open items" list at 390. */
const rowPaths = async (p: Page) => (await tabs(p)).map((t) => t.path);
const phoneItems = async (p: Page) => { const m = p.locator("[data-workspace]:visible [data-ws-menu]"); return (await m.count()) ? (await m.innerText()).trim() : ""; };
const leadShown = (p: Page) => p.locator("main h1").first().waitFor({ timeout: 60_000 });
const START = "/home";

try {
  // ---------------------------------------------------------------------------------------------- S1: 1440, the side menu
  {
    const p = await page(1440);
    // UI-3a (#7789): My account's entries are in the user menu (header, top right); the side menu keeps Settings. S1 reads both
    // and opens each entry as a person does (shell.openAccountSection: the user menu for a My account entry).
    await p.goto(`${BASE}${START}`); await p.locator("[data-staff-menu] [data-account-section]").first().waitFor({ timeout: 60_000 });
    const sideEntries = await p.locator("[data-staff-menu] [data-account-section]").evaluateAll((els) => els.map((e) => e.getAttribute("data-account-section") ?? ""));
    await shell.openUserMenu(p);
    const menuEntries = await p.locator(`${shell.SEL.userMenu} [data-account-section]`).evaluateAll((els) => els.map((e) => e.getAttribute("data-account-section") ?? ""));
    await shell.closeUserMenu(p);
    const entries = [...new Set([...sideEntries, ...menuEntries])].filter(isSettingsPage);
    ok("S1 set-up: the side menu and the user menu list settings and My account entries, Calendar and Email among them", entries.includes("/account/calendar") && entries.includes("/account/email") && entries.length >= 4, entries);
    const bad: unknown[] = [];
    for (const e of entries) {
      await shell.openAccountSection(p, e);
      const there = await until(async () => at(p) === e, 15_000); await p.waitForTimeout(300);
      const row = await rowPaths(p);
      if (!there || row.some(isSettingsPage) || row.join() !== START) bad.push({ e, at: at(p), row });
    }
    ok("S1 each settings and My account entry shows its page and makes no tab: the row holds only Home's tab", bad.length === 0 && entries.length > 0, bad);
    const k = await kept(p);
    ok("S1 the workspace keeps one view tab for all of them, never one tab per page", k.filter((t) => isSettingsPage(t.path)).length === 1 && k.length === 2, k);
    await shell.openAccountSection(p, "/account/email"); await until(async () => at(p) === "/account/email", 15_000);
    await p.locator(`[data-workspace]:visible [data-ws-strip] [data-ws-tab][data-ws-path="${START}"]`).click();
    ok("S1 one click on Home's tab brings Home back; then no row shows (one item open)", await until(async () => at(p) === START && (await tabs(p)).length === 0, 15_000), { at: at(p), row: await tabs(p) });
    await p.reload(); await p.locator("[data-staff-menu] [data-account-section]").first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(500);
    await shell.openAccountSection(p, "/account/calendar"); await until(async () => at(p) === "/account/calendar", 15_000); await p.waitForTimeout(300);
    ok("S1 after a reload, Calendar still makes no tab (the view tab is kept as such)", JSON.stringify(await rowPaths(p)) === JSON.stringify([START]), { row: await rowPaths(p), kept: await kept(p) });
    await p.screenshot({ path: `${process.env.SHOTS_DIR ?? "/tmp"}/ui10-calendar-no-tab@1440.png` }).catch(() => undefined);

    // ---------------------------------------------------------------------------------------- S4: the counter can see a tab
    await shell.openAccountSection(p, "/account/licence", { modifiers: ["Control"] });
    ok("S4 fail case: a Ctrl-click on a menu entry (an explicit ask for a second tab) adds that tab, so S1's count can see one",
      await until(async () => (await rowPaths(p)).includes("/account/licence"), 15_000) && at(p) === "/account/calendar", { row: await rowPaths(p), at: at(p) });
    // S1b: a lead's page (the Sales area's frame): its menu's own Settings entries make no tab
    await p.goto(`${BASE}${LEAD_PATH}`); await leadShown(p);
    const sales = (await p.locator("[data-workspace-open='menu'] a[href^='/front-office/settings/']").evaluateAll((els) => els.map((e) => e.getAttribute("href") ?? ""))).filter(isSettingsPage);
    const bad2: unknown[] = [], before = (await rowPaths(p)).length;   // S4's Ctrl-clicked Licence tab is still open: an explicit tab
    for (const e of sales) {
      await p.locator(`[data-workspace-open='menu'] a[href="${e}"]`).first().click();
      const there = await until(async () => at(p) === e, 15_000); await p.waitForTimeout(300);
      const row = await rowPaths(p);
      if (!there || row.includes(e) || row.length > Math.max(before, 2)) bad2.push({ e, at: at(p), row });
    }
    ok("S1b from a lead's page, each Sales Settings entry shows its page and makes no tab (the lead's tab stays in the row)", sales.length >= 1 && bad2.length === 0 && (await rowPaths(p)).includes(LEAD_PATH), { sales, bad2, row: await rowPaths(p) });
    await p.context().close();
  }

  // ---------------------------------------------------------------------------------------------- S2: 390, the phone's menu rows
  {
    const p = await page(390);
    // UI-4b (#7786): at 390 the menu is in the drawer the header's "Open menu" opens; a menu entry's click closes it.
    const drawer = async () => { await p.locator("header [data-menu-button]").waitFor({ timeout: 60_000 }); if ((await p.locator("header [data-menu-button]").getAttribute("aria-expanded")) !== "true") await p.locator("header [data-menu-button]").click(); };
    await p.goto(`${BASE}${START}`); await drawer(); await p.locator("[data-staff-menu-small] [data-account-section]").first().waitFor({ timeout: 60_000 });
    const drawerEntries = await p.locator("[data-staff-menu-small] [data-account-section]").evaluateAll((els) => els.map((e) => e.getAttribute("data-account-section") ?? ""));
    await shell.closePhoneMenu(p);
    // UI-3a (#7789): My account's entries are in the user menu at every width; the drawer keeps Settings.
    await shell.openUserMenu(p);
    const menuEntries = await p.locator(`${shell.SEL.userMenu} [data-account-section]`).evaluateAll((els) => els.map((e) => e.getAttribute("data-account-section") ?? ""));
    await shell.closeUserMenu(p);
    const entries = [...new Set([...drawerEntries, ...menuEntries])].filter(isSettingsPage);
    const bad: unknown[] = [];
    for (const e of entries) {
      if (menuEntries.includes(e)) await shell.openAccountSection(p, e);
      else { await drawer(); await p.locator(`[data-staff-menu-small] [data-account-section="${e}"]`).first().click(); }
      const there = await until(async () => at(p) === e, 15_000); await p.waitForTimeout(300);
      const items = await phoneItems(p), k = await kept(p);
      if (!there || items !== "" || k.length !== 1) bad.push({ e, at: at(p), items, kept: k });
    }
    ok("S2 (390) each settings and My account entry, Calendar and Email among them, shows its page and makes no tab (no Open items)", entries.includes("/account/calendar") && entries.includes("/account/email") && bad.length === 0, { entries, bad });
    await p.context().close();
  }

  // ---------------------------------------------------------------------------------------------- S3: records still make tabs
  {
    const p = await page(1440);
    await p.goto(`${BASE}/front-office/leads?view=all`); await p.locator(`a[href="${LEAD_PATH}"]`).first().waitFor({ timeout: 60_000 }).catch(() => undefined);
    if (!(await p.locator(`a[href="${LEAD_PATH}"]`).count())) { await p.goto(`${BASE}/front-office/leads`); await p.locator(`a[href^="/front-office/leads/"]`).first().waitFor({ timeout: 60_000 }); }
    const leadLink = (await p.locator(`a[href="${LEAD_PATH}"]`).count()) ? p.locator(`a[href="${LEAD_PATH}"]`).first() : p.locator(`a[href^="/front-office/leads/"]`).first();
    const leadHref = (await leadLink.getAttribute("href")) ?? "";
    await leadLink.click({ modifiers: ["Control"] });
    ok("S3 a lead's page still makes a tab (Ctrl-click in the list)", await until(async () => (await rowPaths(p)).includes(leadHref), 15_000), { row: await rowPaths(p), leadHref });
    await p.goto(`${BASE}/cases`); await p.locator("a[data-case-number]").first().waitFor({ timeout: 60_000 });
    const caseHref = (await p.locator("a[data-case-number]").first().getAttribute("href")) ?? "";
    await p.locator("a[data-case-number]").first().click({ modifiers: ["Control"] });
    ok("S3 a case's page still makes a tab (Ctrl-click in the case list)", /^\/cases\/./.test(caseHref) && await until(async () => (await rowPaths(p)).includes(caseHref), 15_000), { row: await rowPaths(p), caseHref });
    await p.context().close();
  }
  // ---------------------------------------------------------------------------------------------- S5: Back (review I1)
  {
    const p = await page(1440);
    await p.goto(`${BASE}${LEAD_PATH}`); await leadShown(p);
    const menu = (to: string) => p.locator(`[data-workspace-open='menu'] a[href="${to}"]`).first();
    const go = async (to: string) => { await menu(to).click(); await until(async () => at(p) === to, 15_000); await p.waitForTimeout(250); };
    const leadTab = async () => { await p.locator(`[data-workspace]:visible [data-ws-strip] [data-ws-tab][data-ws-path="${LEAD_PATH}"]`).click(); await until(async () => at(p) === LEAD_PATH, 15_000); await p.waitForTimeout(250); };
    await go("/front-office/settings/web-form"); await go("/front-office/settings/assignment"); await leadTab();
    await go("/front-office/settings/web-form"); await leadTab();
    const seen: unknown[] = [];
    for (let i = 1; i <= 4; i++) {
      await p.goBack(); await p.waitForTimeout(600);
      const k = await kept(p), row = await rowPaths(p);
      seen.push({ back: i, at: at(p), row, kept: k.map((t) => `${t.path}${t.view ? " (view)" : ""}`) });
      if (!k.some((t) => t.path === LEAD_PATH) || row.some(isSettingsPage)) { ok(`S5 Back ${i}: the lead keeps its tab and no settings page is in the row`, false, seen); break; }
    }
    ok("S5 four Backs through the view tab's settings pages: the lead's tab stays the lead's, and no settings page is drawn as a tab", seen.length === 4, seen);
    await p.context().close();
  }

  // ---------------------------------------------------------------------------------------------- S6: plain clicks (review I2)
  {
    const p = await page(1440);
    await p.goto(`${BASE}${START}`); await p.locator("[data-staff-menu] [data-account-section]").first().waitFor({ timeout: 60_000 });
    await p.locator("[data-staff-menu] [data-work-link='/front-office/leads']").click();
    ok("S6 a plain click on the menu's Leads from Home makes its own tab", await until(async () => (await rowPaths(p)).includes("/front-office/leads") && (await rowPaths(p)).includes(START), 15_000), await rowPaths(p));
    await p.locator(`[data-workspace]:visible [data-ws-strip] [data-ws-tab][data-ws-path="${START}"]`).click(); await until(async () => at(p) === START, 15_000);
    await shell.openAccountSection(p, "/account/calendar"); await until(async () => at(p) === "/account/calendar", 15_000); await p.waitForTimeout(300);
    await p.locator(`[data-workspace]:visible [data-ws-strip] [data-ws-tab][data-ws-path="/front-office/leads"] [data-ws-close]`).click(); await p.waitForTimeout(300);
    await p.locator("[data-staff-menu] [data-work-link='/front-office/leads']").waitFor({ timeout: 15_000 });   // UI-3a: Calendar's entry is in the closed user menu
    await p.locator("[data-staff-menu] [data-work-link='/front-office/leads']").click();
    await until(async () => at(p) === "/front-office/leads", 15_000); await p.waitForTimeout(300);
    const k = await kept(p), row = await rowPaths(p);
    ok("S6 from a settings page, a plain click on Leads makes its own tab; Calendar stays in the hidden view tab (fails if a menu click on any page took the view tab)",
      row.includes("/front-office/leads") && !row.some(isSettingsPage) && k.some((t) => t.view && t.path === "/account/calendar") && k.some((t) => !t.view && t.path === "/front-office/leads"), { row, kept: k });
    await p.goto(`${BASE}/front-office/leads?view=all`); const link = p.locator(`main a[href^="/front-office/leads/"]`).first(); await link.waitFor({ timeout: 60_000 });
    const href = (await link.getAttribute("href")) ?? ""; await link.click(); await until(async () => at(p) === href, 15_000); await p.waitForTimeout(300);
    await p.locator("[data-staff-menu-small], [data-workspace-open='menu'], header [data-menu-button]").first().waitFor({ timeout: 15_000 }).catch(() => undefined);
    const after = await kept(p);
    ok("S6 a lead opened by a plain click from the list is shown in an ordinary tab (never the view tab)", after.some((t) => !t.view && t.path === href), after);
    await p.context().close();
  }
  // ---------------------------------------------------------------------------------------------- S7: keyboard (REVIEW-7572)
  {
    const p = await page(1440);
    await p.goto(`${BASE}${LEAD_PATH}`); await leadShown(p);
    await p.locator("[data-workspace-open='menu'] a[href='/front-office/settings/web-form']").first().click();
    await until(async () => at(p) === "/front-office/settings/web-form", 15_000); await p.waitForTimeout(400);
    const stops = await p.locator("[data-workspace]:visible [data-ws-strip] [data-ws-tab]").evaluateAll((els) => els.map((e) => ({ path: e.getAttribute("data-ws-path"), tabIndex: (e as HTMLElement).tabIndex })));
    ok("S7 with a settings page shown, exactly one row tab is a Tab stop (tabIndex 0), the first one", stops.length >= 1 && stops[0].tabIndex === 0 && stops.filter((t) => t.tabIndex === 0).length === 1, stops);
    await p.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur(); window.scrollTo(0, 0); });
    let reached: string | null = null;
    for (let i = 0; i < 80 && !reached; i++) { await p.keyboard.press("Tab"); reached = await p.evaluate(() => document.activeElement?.closest("[data-ws-strip]") ? document.activeElement.getAttribute("data-ws-path") : null); }
    ok("S7 Tab from the top of the page reaches the row (the way back to the record), within 80 presses", reached === LEAD_PATH, { reached });
    if (reached) { await p.keyboard.press("Enter"); }
    ok("S7 Enter on the lead's tab brings the lead back", await until(async () => at(p) === LEAD_PATH, 15_000), { at: at(p) });
    await p.context().close();
  }
  // ---------------------------------------------------------------------------------------------- S8: close (review N1)
  {
    const p = await page(1440);
    await p.goto(`${BASE}${START}`); await p.locator("[data-staff-menu] [data-account-section]").first().waitFor({ timeout: 60_000 });
    await shell.openAccountSection(p, "/account/calendar"); await until(async () => at(p) === "/account/calendar", 15_000); await p.waitForTimeout(300);
    await p.locator("[data-staff-menu] [data-work-link='/front-office/leads']").click(); await until(async () => at(p) === "/front-office/leads", 15_000); await p.waitForTimeout(300);
    await p.locator(`[data-workspace]:visible [data-ws-strip] [data-ws-tab][data-ws-path="/front-office/leads"] [data-ws-close]`).click();
    ok("S8 Home › Calendar › Leads, then close Leads: Home comes forward, never the hidden Calendar (review N1)", await until(async () => at(p) === START, 15_000), { at: at(p), row: await rowPaths(p), kept: await kept(p) });
    await p.context().close();
  }
  // ---------------------------------------------------------------------------------------------- S9: an asked tab (review N2)
  {
    const p = await page(1440);
    await p.goto(`${BASE}${START}`); await p.locator("[data-staff-menu] [data-account-section]").first().waitFor({ timeout: 60_000 });
    await shell.openAccountSection(p, "/account/licence", { modifiers: ["Control"] });
    const licTab = p.locator(`[data-workspace]:visible [data-ws-strip] [data-ws-tab][data-ws-path="/account/licence"]`);
    await licTab.waitFor({ timeout: 15_000 }); await licTab.click(); await until(async () => at(p) === "/account/licence", 15_000); await p.waitForTimeout(300);
    await shell.openAccountSection(p, "/account/calendar"); await until(async () => at(p) === "/account/calendar", 15_000); await p.waitForTimeout(300);
    const row = await rowPaths(p);
    ok("S9 a tab the person opened by Ctrl-click (Licence), made active, keeps its tab when a settings menu link is clicked next (review N2)", row.includes("/account/licence") && !row.includes("/account/calendar"), { row, kept: await kept(p) });
    await p.context().close();
  }
  ok("no page error in any tab", errors.length === 0, errors);
} catch (e) {
  ok(`the check stopped: ${(e as Error).stack?.slice(0, 600)}`, false);
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
