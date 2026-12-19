// UI-10 (R1.80; concept screens/UI-SHELL-POLISH/concept.md §11.4, §11.5 F11, §13 item 6 and G6, G11; P-1063, P-1078,
// P-1079; mockups design/mockups/tabs-1440.png and tabs-390.png): the tab row opens records only. Its first part,
// SETTINGS-NO-TAB (#7572), made settings and My account pages replace the view; this check now holds every rule of §11.4.
// Walked in a browser on an isolated copy (never :4400), at 1440 and 390. Lines:
//   S0 the rules' own lists, without a browser: every My account and settings address is a settings page (Calendar and Email
//      among them) and agrees with hub-sections.ts; a case (any of its pages), a client and a lead are records, and Home,
//      the lists, Tasks and every settings page are not; pinned tabs first; the least recently used unpinned tab makes
//      room; labels "Client · case number" and "Lead · name"; "+N" fitting; one view;
//   R1 (1440) menu clicks replace the page: from Home, Leads, Tasks, Calendar, Email and every settings and My account entry
//      of the side menu shows its page and makes no tab (no row; one view kept); after a reload the same;
//   R2 a lead opened from the list makes a tab labelled "Lead · name"; the menu's Home then replaces the page and the lead's
//      tab stays; the same lead opened again is focused, never a second tab; a Ctrl-click on a non-record (Calendar) makes
//      no in-app tab (the counter: a Ctrl-click on a lead does make one);
//   R3 a case opened from the case list makes a tab labelled "<client> · <case number>"; one of its own pages
//      (questionnaire) stays in that tab;
//   R4 close: the × is a 24 × 24 px target; a middle-click and Alt+Shift+W close a tab;
//   R5 "Close all" is a button 28 px high from 3 open tabs (not at 2); the right-click menu offers exactly Close, Close
//      others, Close to the right, Close all, Pin tab, Copy link; Close to the right and Close others close what they say;
//      Pin tab moves the tab first with a pin icon (an svg, never an emoji) and its usual label; Copy link copies its
//      address; Close all (menu and button) keeps the pinned tab;
//   R6 at most 12: with 12 lead tabs open, opening a 13th closes the least recently used unpinned tab (not the oldest:
//      the oldest was shown again), says so with "Undo", and Undo brings it back and closes the 13th;
//      (breaker on c2f59a7) Undo after the room was filled again, Back to a closed record's page and a typed 13th address
//      with every tab pinned never make a 13th tab nor close a pinned one;
//   R6b a record opened by its typed address counts as just used; the Undo message can be dismissed and goes with Close all
//      and with a sign-out (the next person sees none of it);
//   R7 tabs that do not fit fold into "+N": the shown tabs and N add up to the open records, the row never widens the page,
//      and "+N" opens a list of the folded ones; a folded one chosen from it comes forward;
//   R8 a dot marks unsaved changes (a lead's phone being typed) and closing that tab asks first (dismissed: it stays);
//   R9 Back through settings pages never puts a settings page in the row, and a lead's tab stays the lead's;
//   R10 keyboard: with a settings page shown, Tab reaches the row and Enter on the lead's tab brings the lead back; Shift+F10
//      opens the tab's menu, Escape closes it;
//   P1-P3 (390) the same at the phone width: every settings and My account entry of the phone's menu rows makes no tab; a
//      lead makes a tab with its 24 px ×; with 3 tabs the row folds into "+N" and shows "Close all"; the tab menu stays
//      inside the window; the page never scrolls sideways;
//   no page error anywhere. Shots: ui10-tabs@1440.png, ui10-tabs@390.png (SHOTS_DIR) beside the mockups.
// Sample firm only, fresh copy. US$0, no model call. Arguments: the isolated copy's port and database:
//   zsh studio/tools/isolated.sh ui10_tabs 4796 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_tab_row.ts 4796 xr_studio_ui10_tabs
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { NavigationType } from "react-router-dom";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { ACCOUNT_SECTIONS } from "../web/src/modules/platform/account-sections.ts";
import { hubPaths, hubSectionOf, normPath, SETTINGS_PATH } from "../web/src/modules/platform/settings/hub-sections.ts";
import { fitCount, isRecord, isSettingsPage, itemOf, oneView, recordOf, recordTitle, roomFrom, rowOf, sameItem, TAB_CAP, type Tab } from "../web/src/components/workspace-tabs.ts";
import { client, recorder } from "./runtime/api.ts";
import { call, firms, openCase } from "../acceptance/lib/m3.ts";   // a real case, opened as A24-2 does
import { tabs, until } from "./lib/multi-view.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs";   // UI-SHELL-TESTS: Sign out through the user menu

const [PORT, DBNAME] = [Number(process.argv[2]), process.argv[3] ?? ""];
if (!PORT || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.SHOTS_DIR ?? "/tmp";
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();

// ------------------------------------------------------------------------------------------------ S0: the rules' lists
const settingsEntries = ACCOUNT_SECTIONS.filter((s) => s.group === "account" || s.group === "firm").map((s) => s.path);
const mustBe = [...settingsEntries, ...hubPaths(), "/account/calendar", "/account/email", "/platform/settings", "/platform/offices/abc", "/platform/activity-log", "/front-office/settings/timings", "/money/settings/getting-paid", "/Account/Calendar/"];
const mustNot = ["/cases", "/cases/abc", "/clients/abc", "/front-office/leads", "/front-office/leads/abc", "/home", "/tasks", "/platform/unmatched", "/accounting", "/c/abc", "/platform/support/abc"];
ok("S0 every My account and settings address is a settings page (Calendar and Email among them)", mustBe.every(isSettingsPage), mustBe.filter((p) => !isSettingsPage(p)));
ok("S0 a case, a client, a lead and the work pages are not", !mustNot.some(isSettingsPage), mustNot.filter(isSettingsPage));
// Review I1 on #7572 (adopt04 FAIL 3): workspace-tabs.ts is in the first load, so it writes its list out instead of importing
// hub-sections.ts. This line holds that list to the rule read from hub-sections.ts (hubSectionOf).
const fromHub = (path: string) => { const p = normPath(itemOf(path)); return /^\/(account|settings)(\/|$)/.test(p) || p === SETTINGS_PATH || p === "/platform/support" || /^\/(front-office|money)\/settings(\/|$)/.test(p) || hubSectionOf(p) !== null; };
const sweep = [...new Set([...ACCOUNT_SECTIONS.map((s) => s.path), ...hubPaths(), ...hubPaths().map((h) => `${h}/abc`), ...mustBe, ...mustNot, "/platform/settings/abc", "/platform/activity-log/abc"])];
ok("S0 the first load's own list agrees with hub-sections.ts on every entry, section and sub-page", sweep.every((p) => isSettingsPage(p) === fromHub(p)), sweep.filter((p) => isSettingsPage(p) !== fromHub(p)));
const records = ["/cases/abc", "/cases/abc/questionnaire", "/cases/abc/representative-review/2?x=1#y", "/cases/clients/client-a", "/clients/abc", "/front-office/leads/abc"];
const notRecords = ["/", "/home", "/tasks", "/cases", "/cases/clients", "/clients", "/front-office/leads", "/front-office/prospects", "/platform/unmatched", "/account/calendar", "/account/email", ...mustBe];
ok("S0 records: a case (any of its pages), a client and a lead; never Home, a list, Tasks or a settings page", records.every(isRecord) && !notRecords.some(isRecord), { notRec: records.filter((p) => !isRecord(p)), rec: notRecords.filter(isRecord) });
ok("S0 (breaker S3) an LMIA file is no client record", !isRecord("/clients/lmia-files/abc") && !isRecord("/clients/lmia-files"));
ok("S0 a case's pages are one record; two cases are two", sameItem("/cases/abc", "/cases/abc/review") && !sameItem("/cases/abc", "/cases/abd") && recordOf("/front-office/leads/x")?.kind === "lead" && recordOf("/cases/clients/k")?.kind === "client");
const T = (id: string, path: string, extra: Partial<Tab> = {}): Tab => ({ id, path, title: id, nav: 0, type: NavigationType.Pop, scroll: 0, ...extra });
const set = [T("v", "/home"), T("a", "/cases/a", { used: 5 }), T("b", "/front-office/leads/b", { used: 1, pinned: true }), T("c", "/cases/c", { used: 2 }), T("d", "/clients/d", { used: 3 })];
ok("S0 the row: records only, pinned first", rowOf(set).map((t) => t.id).join() === "b,a,c,d");
ok("S0 the least recently used unpinned tab, not shown and with nothing unsaved, makes room", roomFrom(set, "a", () => false)?.id === "c" && roomFrom(set, "c", () => false)?.id === "d" && roomFrom(set, "a", (t) => t.id === "c")?.id === "d" && roomFrom([T("v", "/home"), T("p", "/cases/p", { pinned: true })], "", () => false) === null);
ok("S0 labels: \"Client · case number\" for a case, \"Lead · name\" for a lead", recordTitle("/cases/a", "C-2026-00001", { client: "Client A", number: "C-2026-00001" }) === "Client A · C-2026-00001" && recordTitle("/front-office/leads/x", "Client D", null) === "Lead · Client D" && recordTitle("/front-office/leads/x", "Lead · Client D", null) === "Lead · Client D" && recordTitle("/home", "Home", null) === "Home");
ok("S0 \"+N\": all fit, or as many as fit beside the +N button (at least one)", fitCount([100, 100], 300, 50) === 2 && fitCount([100, 100, 100], 300, 50) === 2 && fitCount([400], 300, 50) === 1);
ok("S0 one view: every record tab stays, and one other tab (a mounted one first)", oneView([T("x", "/home"), T("a", "/cases/a"), T("y", "/tasks")], new Set(["y"])).map((t) => t.id).join() === "a,y" && oneView([T("x", "/home"), T("y", "/tasks")]).map((t) => t.id).join() === "x" && TAB_CAP === 12);

// ------------------------------------------------------------------------------------------------ setup (Sample)
await fetch(`${BASE}/api/platform/me`);   // waits for the Sample seed
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirmsFrontOffice(db); await db.$disconnect();
const signIn = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: "user-R", secondStep: true }) }).then((r) => r.json()) as { token?: string };
if (!signIn.token) { console.error("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
let TOKEN = signIn.token;   // renewed after R6b's sign-out (the Owner's session ends there)
const run = Date.now().toString(36).slice(-4);
const ownerToken = async () => ((await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: "user-R", secondStep: true }) }).then((r) => r.json())) as { token?: string }).token ?? "";
const addLead = async (given: string) => (await fetch(`${BASE}/api/front-office/leads`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${TOKEN}` },
  body: JSON.stringify({ requestId: randomUUID(), source: "Phone call", givenNames: given, familyName: "Sample", email: `${given.toLowerCase()}@ui10.example`, phone: "+1 416 555 0100", confirmedNew: true }) }).then((r) => r.json()) as { id?: string }).id ?? "";
const LEADS: { id: string; path: string; name: string }[] = [];
for (let i = 0; i < 14; i++) { const name = `Row${run}${String.fromCharCode(97 + i)}`; const id = await addLead(name); LEADS.push({ id, path: `/front-office/leads/${id}`, name: `${name} Sample` }); }
const LEAD = LEADS[0];
const comboId = (key: string) => sql(`select c.id from combination c where c.combination_key='${key}' and exists (select 1 from config_release r where r.combination_id=c.id)`);
if (!comboId("vv.single")) { const l = await call("POST", "/demo/load", { sample: "configured" }, "user-A"); if (l.status >= 300) { console.error("STOP  the configured checkpoint did not load", l.status); process.exit(2); } }
const f = await firms(), officer = f.officer ?? "user-O";
const CASE = await openCase(comboId("vv.single"), undefined, f.rep ? { representative: f.rep, caseOfficers: [officer] } : undefined, `UI10-${run}`);
ok("setup: one case opened", !!CASE?.id, CASE);
ok("setup: the Owner signed in; 14 leads", LEADS.every((l) => !!l.id) && sql(`select count(*) from fo_lead where id = '${LEAD.id}'`) === "1", LEADS.map((l) => l.id));

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const page = async (width: number) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE }).catch(() => undefined);
  await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session") && !sessionStorage.getItem("ui10-own-sign-in")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, TOKEN);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e).slice(0, 300)));
  return p;
};
const at = (p: Page) => new URL(p.url()).pathname;
/** Every tab the workspace keeps (drawn or not), from sessionStorage: what a reload would bring back. */
const kept = (p: Page) => p.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith("xr.workspace.v1:")).flatMap((k) => ((JSON.parse(sessionStorage.getItem(k) ?? "null") as { tabs?: { path: string; title: string; pinned?: boolean }[] } | null)?.tabs ?? [])));
/** The tabs as `tabs()` reads them, without the words said only to screen readers after a pinned tab's label. */
const rowTabs = async (p: Page) => (await tabs(p)).map((t) => ({ ...t, title: t.title.replace(/, pinned$/, "") }));
const rowPaths = async (p: Page) => (await tabs(p)).map((t) => t.path);
const STRIP = "[data-workspace]:visible [data-workspace-strip]";
const tabAt = (p: Page, path: string) => p.locator(`${STRIP} [data-ws-tab][data-ws-path="${path}"]`);
const leadShown = (p: Page) => p.locator("main h1").first().waitFor({ timeout: 60_000 });
/** A link inside the shown page, followed as the person would (the workspace's own click handling decides). */
const follow = (p: Page, href: string, opts: { ctrl?: boolean } = {}) => p.evaluate(([h, ctrl]) => {
  const host = document.querySelector("[data-workspace] main") ?? document.querySelector("[data-workspace]");
  const a = document.createElement("a"); a.href = h as string; a.textContent = "go"; if (!ctrl) a.dataset.workspaceOpen = "";
  host!.appendChild(a); a.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ctrlKey: !!ctrl })); a.remove();
}, [href, !!opts.ctrl] as const);
const START = "/home";
/** The shown menu's own link to `to` (the firm's frame or the Sales one). */
const menuLink = (p: Page, to: string) => p.locator(`[data-workspace-open='menu'] a[href="${to}"]:visible`).first();
const noSideScroll = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

try {
  // ---------------------------------------------------------------------------------------------- R1: menu clicks replace the page
  {
    const p = await page(1440);
    // UI-3a (#7789): My account's entries (Calendar, Email, Licence …) are in the header's user menu; the side menu keeps Settings.
    await p.goto(`${BASE}${START}`); await p.locator("[data-staff-menu] [data-account-section]").first().waitFor({ timeout: 60_000 });
    await shell.openUserMenu(p);
    const mine = await p.locator(`${shell.SEL.userMenu} [data-account-section]`).evaluateAll((els) => els.map((e) => e.getAttribute("data-account-section") ?? ""));
    await shell.closeUserMenu(p);
    const entries = [...new Set([...(await p.locator("[data-staff-menu] [data-account-section]").evaluateAll((els) => els.map((e) => e.getAttribute("data-account-section") ?? ""))), ...mine])].filter(isSettingsPage);
    ok("R1 set-up: the side menu and the user menu list settings and My account entries, Calendar and Email among them", entries.includes("/account/calendar") && entries.includes("/account/email") && entries.length >= 4, entries);
    const all = await p.locator("[data-workspace-open='menu'] a:visible:not([data-demo-link])").evaluateAll((els) => els.map((e) => e.getAttribute("href") ?? ""));
    const bad: unknown[] = [], folded: string[] = [];
    for (const to of all) {
      if (at(p) !== START) { await p.goto(`${BASE}${START}`); await menuLink(p, START).waitFor({ timeout: 60_000 }); await p.waitForTimeout(400); }   // each entry from Home
      if (!(await menuLink(p, to).count())) { folded.push(to); continue; }   // inside a menu group folded since (its link is walked when shown)
      await menuLink(p, to).click({ timeout: 5000 }).catch(() => menuLink(p, to).dispatchEvent("click"));   // a menu still settling after the last page
      const there = await until(async () => at(p) === to, 20_000); await p.waitForTimeout(250);
      const row = await rowPaths(p), k = await kept(p);
      if (!there || row.length || k.length !== 1) bad.push({ to, at: at(p), row, kept: k });
    }
    for (const to of mine) {   // the user menu's entries, each from Home, opened as a person does
      if (at(p) !== START) { await p.goto(`${BASE}${START}`); await menuLink(p, START).waitFor({ timeout: 60_000 }); await p.waitForTimeout(400); }
      await shell.openAccountSection(p, to);
      const there = await until(async () => at(p) === to, 20_000); await p.waitForTimeout(250);
      const row = await rowPaths(p), k = await kept(p);
      if (!there || row.length || k.length !== 1) bad.push({ to, at: at(p), row, kept: k });
    }
    all.push(...mine);
    ok("R1 every menu entry (Home, Tasks, Leads, Clients, Cases, Calendar, Email, every settings and My account page) replaces the page: no tab, one view kept", ["/home", "/tasks", "/front-office/leads", "/cases", "/account/calendar", "/account/email"].every((h) => all.includes(h) && !folded.includes(h)) && bad.length === 0 && all.length - folded.length >= 12, { all, folded, bad });
    await p.goto(`${BASE}/account/calendar`); await p.locator("[data-staff-menu] [data-account-section]").first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(400);   // a full load: the kept view is used
    await shell.openAccountSection(p, "/account/email"); await until(async () => at(p) === "/account/email", 15_000); await p.waitForTimeout(300);
    ok("R1 after a reload, Email still makes no tab", (await rowPaths(p)).length === 0 && (await kept(p)).length === 1, { row: await rowPaths(p), kept: await kept(p) });
    await p.context().close();
  }

  // ---------------------------------------------------------------------------------------------- R2: a lead makes a tab
  {
    const p = await page(1440);
    await p.goto(`${BASE}/front-office/leads?view=all`); const link = p.locator(`main a[href="${LEAD.path}"]`).first();
    await link.waitFor({ timeout: 60_000 }).catch(() => undefined);
    if (await link.count()) await link.click(); else await follow(p, LEAD.path);
    await until(async () => at(p) === LEAD.path, 15_000); await leadShown(p);
    ok("R2 a lead opened from the list makes a tab labelled \"Lead · name\"", await until(async () => { const t = await tabs(p); return t.length === 1 && t[0].path === LEAD.path && t[0].title === `Lead · ${LEAD.name}` && t[0].selected; }, 15_000), await tabs(p));
    await menuLink(p, START).click(); await until(async () => at(p) === START, 15_000); await p.waitForTimeout(300);
    ok("R2 the menu's Home replaces the page; the lead's tab stays, not shown", JSON.stringify((await tabs(p)).map((t) => [t.path, t.selected])) === JSON.stringify([[LEAD.path, false]]), await tabs(p));
    await follow(p, LEAD.path); await until(async () => at(p) === LEAD.path, 15_000); await p.waitForTimeout(300);
    ok("R2 the same lead opened again is focused, never a second tab", JSON.stringify(await rowPaths(p)) === JSON.stringify([LEAD.path]) && (await kept(p)).filter((t) => t.path === LEAD.path).length === 1, { row: await rowPaths(p), kept: await kept(p) });
    await menuLink(p, START).click(); await until(async () => at(p) === START, 15_000);
    const pages = p.context().pages().length;
    await shell.openAccountSection(p, "/account/calendar", { modifiers: ["Control"] }); await p.waitForTimeout(800);   // UI-3a: from the user menu
    ok("R2 a Ctrl-click on Calendar (not a record) makes no in-app tab", !(await rowPaths(p)).includes("/account/calendar") && at(p) === START, { row: await rowPaths(p), at: at(p), pages: [pages, p.context().pages().length] });
    await follow(p, LEADS[1].path, { ctrl: true });
    ok("R2 the counter: a Ctrl-click on a lead opens its tab in the background", await until(async () => (await rowPaths(p)).includes(LEADS[1].path), 15_000) && at(p) === START, { row: await rowPaths(p), at: at(p) });
    for (const x of p.context().pages()) if (x !== p) await x.close();

    // ---------------------------------------------------------------------------------------- R4: close
    const box = await tabAt(p, LEAD.path).locator("[data-ws-close]").boundingBox();
    ok("R4 the × is a 24 × 24 px target (WCAG 2.5.8)", !!box && Math.round(box.width) >= 24 && Math.round(box.height) >= 24, box);
    await tabAt(p, LEADS[1].path).click({ button: "middle" });
    ok("R4 a middle-click closes a tab", await until(async () => !(await rowPaths(p)).includes(LEADS[1].path), 5000), await rowPaths(p));
    await tabAt(p, LEAD.path).click(); await until(async () => at(p) === LEAD.path, 15_000); await leadShown(p);
    await p.keyboard.press("Alt+Shift+W");
    ok("R4 Alt+Shift+W closes the shown tab; the view comes forward", await until(async () => (await rowPaths(p)).length === 0 && at(p) === START, 15_000), { row: await rowPaths(p), at: at(p) });

    // ---------------------------------------------------------------------------------------- R5: Close all, the menu, pin
    for (const l of LEADS.slice(0, 2)) { await follow(p, l.path); await until(async () => at(p) === l.path, 15_000); }
    await p.waitForTimeout(300);
    ok("R5 two tabs: no \"Close all\" button yet", (await rowPaths(p)).length === 2 && (await p.locator(`${STRIP} [data-ws-close-all]`).count()) === 0, await rowPaths(p));
    for (const l of LEADS.slice(2, 5)) { await follow(p, l.path); await until(async () => at(p) === l.path, 15_000); }
    await p.waitForTimeout(300);
    const ca = await p.locator(`${STRIP} [data-ws-close-all]`).boundingBox();
    ok("R5 from 3 tabs a visible \"Close all\" button, 28 px high, at the row's right end", !!ca && Math.round(ca.height) === 28 && ca.x + ca.width > 1440 - 60 && (await p.locator(`${STRIP} [data-ws-close-all]`).innerText()).trim() === "Close all", ca);
    await tabAt(p, LEADS[1].path).click({ button: "right" });
    const menu = p.locator("[data-ws-tab-menu]"); await menu.waitFor({ timeout: 5000 });
    const items = (await menu.locator("[role=menuitem]").allInnerTexts()).map((s) => s.replace(/Alt\+Shift\+W/, "").trim());
    ok("R5 the right-click menu: Close, Close others, Close to the right, Close all, Pin tab, Copy link", JSON.stringify(items) === JSON.stringify(["Close", "Close others", "Close to the right", "Close all", "Pin tab", "Copy link"]), items);
    await menu.locator("[data-ws-menu-item='close-right']").click(); await p.waitForTimeout(300);
    ok("R5 Close to the right closes the tabs right of it, the ones left stay", JSON.stringify(await rowPaths(p)) === JSON.stringify([LEADS[0].path, LEADS[1].path]), await rowPaths(p));
    for (const l of LEADS.slice(2, 4)) { await follow(p, l.path); await until(async () => at(p) === l.path, 15_000); }
    await tabAt(p, LEADS[2].path).click({ button: "right" }); await menu.locator("[data-ws-menu-item='pin']").click(); await p.waitForTimeout(300);
    const pinned = tabAt(p, LEADS[2].path), pinTabs = await rowTabs(p);
    ok("R5 Pin tab moves it first, with a pin icon (an svg, no emoji) and its usual label", pinTabs[0]?.path === LEADS[2].path && (await pinned.locator("svg[data-ws-pin]").count()) === 1 && pinTabs[0].title === `Lead · ${LEADS[2].name}` && !/\p{Extended_Pictographic}/u.test(pinTabs[0].title), pinTabs);
    ok("R5 the pin is kept for a reload", (await kept(p)).some((t) => t.path === LEADS[2].path && t.pinned), await kept(p));
    await tabAt(p, LEADS[3].path).click({ button: "right" }); await menu.locator("[data-ws-menu-item='copy']").click(); await p.waitForTimeout(300);
    const copied = await p.evaluate(() => navigator.clipboard.readText()).catch((e) => `unread: ${e}`);
    ok("R5 Copy link copies the tab's address", copied === `${BASE}${LEADS[3].path}`, copied);
    await tabAt(p, LEADS[3].path).click({ button: "right" }); await menu.locator("[data-ws-menu-item='close-others']").click(); await p.waitForTimeout(300);
    ok("R5 Close others keeps this tab and the pinned one", JSON.stringify((await rowPaths(p)).sort()) === JSON.stringify([LEADS[2].path, LEADS[3].path].sort()), await rowPaths(p));
    await follow(p, LEADS[4].path); await until(async () => at(p) === LEADS[4].path, 15_000); await p.waitForTimeout(300);
    await p.locator(`${STRIP} [data-ws-close-all]`).click(); await p.waitForTimeout(300);
    ok("R5 the \"Close all\" button closes every tab but the pinned one", JSON.stringify(await rowPaths(p)) === JSON.stringify([LEADS[2].path]), await rowPaths(p));
    await tabAt(p, LEADS[2].path).click({ button: "right" }); await menu.locator("[data-ws-menu-item='pin']").click(); await p.waitForTimeout(200);
    await tabAt(p, LEADS[2].path).click({ button: "right" }); await menu.locator("[data-ws-menu-item='close-all']").click(); await p.waitForTimeout(300);
    ok("R5 unpinned, the menu's Close all closes it too", (await rowPaths(p)).length === 0, await rowPaths(p));

    // ---------------------------------------------------------------------------------------- R6: at most 12, LRU, Undo
    for (const l of LEADS.slice(0, 12)) { await follow(p, l.path); await until(async () => at(p) === l.path, 15_000); }
    await p.waitForTimeout(300);
    await follow(p, LEADS[0].path); await until(async () => at(p) === LEADS[0].path, 15_000); await p.waitForTimeout(200);   // the oldest, shown again
    ok("R6 set-up: 12 lead tabs open", (await kept(p)).filter((t) => isRecord(t.path)).length === 12, (await kept(p)).length);
    await follow(p, LEADS[12].path); await until(async () => at(p) === LEADS[12].path, 15_000); await p.waitForTimeout(300);
    const k12 = (await kept(p)).filter((t) => isRecord(t.path)).map((t) => t.path), note = p.locator(`${STRIP} [data-ws-notice]`);
    ok("R6 a 13th closes the least recently used unpinned tab (the second, not the oldest shown again): still 12", k12.length === 12 && !k12.includes(LEADS[1].path) && k12.includes(LEADS[0].path) && k12.includes(LEADS[12].path), k12);
    ok("R6 a message says so, with \"Undo\"", (await note.count()) === 1 && /closed/.test(await note.innerText()) && (await note.locator("[data-ws-undo]").innerText()).trim() === "Undo", await note.innerText().catch(() => ""));
    await p.screenshot({ path: `${SHOTS}/ui10-cap-undo@1440.png` }).catch(() => undefined);
    await note.locator("[data-ws-undo]").click(); await p.waitForTimeout(400);
    const undone = (await kept(p)).filter((t) => isRecord(t.path)).map((t) => t.path);
    ok("R6 Undo brings the closed tab back and closes the 13th", undone.length === 12 && undone.includes(LEADS[1].path) && !undone.includes(LEADS[12].path) && at(p) === LEADS[1].path, { undone, at: at(p) });

    // Breaker M2 on c2f59a7: Undo after further changes never makes a 13th (a 13th closes one, the 13th is closed, another
    // lead fills the room, then Undo).
    const recs = async () => (await kept(p)).filter((t) => isRecord(t.path)).map((t) => t.path);
    await follow(p, LEADS[12].path); await until(async () => at(p) === LEADS[12].path, 15_000); await p.waitForTimeout(300);
    const afterM2 = await recs(), closedM2 = LEADS.slice(0, 12).map((l) => l.path).find((x) => !afterM2.includes(x));   // the one the 13th closed
    const undoBefore = await note.locator("[data-ws-undo]").count();
    await tabAt(p, LEADS[12].path).locator("[data-ws-close]").click(); await p.waitForTimeout(300);
    await follow(p, LEADS[13].path); await until(async () => at(p) === LEADS[13].path, 15_000); await p.waitForTimeout(300);
    // Review r2 N1, I2: Undo is offered while the 13th is open, and withdrawn once it is closed (nothing left to undo), so the
    // room filled again can never become a 13th tab.
    ok("R6 (breaker M2, review r2 I2) closing the tab that made room withdraws its Undo; the room filled again stays 12", undoBefore === 1 && (await note.locator("[data-ws-undo]").count()) === 0 && (await recs()).length === 12 && !(await recs()).includes(closedM2 ?? "-"), { undoBefore, recs: await recs(), closedM2, note: await note.innerText().catch(() => "") });
    // Breaker M1 on c2f59a7: Back to a closed record's page reopens it, closing the least recently used one: still 12.
    for (let i = 0; i < 40 && at(p) !== closedM2; i++) { await p.goBack(); await p.waitForTimeout(150); }
    ok("R6 (breaker M1) Back to a closed record's page reopens it and keeps at most 12 tabs", at(p) === closedM2 && await until(async () => (await recs()).length === 12 && (await recs()).includes(closedM2 ?? "-"), 10_000), { at: at(p), closedM2, recs: await recs() });

    // ---------------------------------------------------------------------------------------- R7: "+N"
    const shown = await tabs(p), more = p.locator(`${STRIP} [data-ws-more]`);
    const n = Number(((await more.innerText().catch(() => "")) || "+0").replace("+", ""));
    ok("R7 tabs that do not fit fold into \"+N\": shown + N = 12, the row never widens the page", n > 0 && shown.length + n === 12 && await noSideScroll(p), { shown: shown.length, n });
    await more.click(); const list = p.locator(`${STRIP} [data-ws-more-list] [data-ws-more-item]`);
    ok("R7 \"+N\" opens a list of the folded tabs", (await list.count()) === n, await list.count());
    const pick = (await list.last().getAttribute("data-ws-path")) ?? "";
    await list.last().click();
    ok("R7 a folded tab chosen from the list comes forward and into the row", await until(async () => at(p) === pick && (await rowPaths(p)).includes(pick), 15_000), { pick, at: at(p) });
    // Breaker M3 on c2f59a7: 12 pinned tabs and a 13th record's address typed: no pinned tab closes; its list shows, said.
    await p.evaluate(() => { for (const k of Object.keys(sessionStorage).filter((x) => x.startsWith("xr.workspace.v1:"))) { const v = JSON.parse(sessionStorage.getItem(k)!); v.tabs = v.tabs.map((t: { pinned?: boolean }) => ({ ...t, pinned: true })); sessionStorage.setItem(k, JSON.stringify(v)); } });
    const pinnedBefore = await recs(), typed = LEADS.map((l) => l.path).find((x) => !pinnedBefore.includes(x))!;
    await p.goto(`${BASE}${typed}`); await p.locator(`${STRIP} [data-ws-notice]`).waitFor({ timeout: 30_000 }).catch(() => undefined);
    ok("R6 (breaker M3) with 12 pinned tabs a typed 13th address closes none: its list shows, and the message says why", JSON.stringify((await recs()).sort()) === JSON.stringify([...pinnedBefore].sort()) && at(p) === "/front-office/leads" && /pinned/.test(await p.locator(`${STRIP} [data-ws-notice]`).innerText().catch(() => "")), { before: pinnedBefore.length, after: await recs(), at: at(p) });
    await p.context().close();
  }

  // ------------------------------------------------- R6b (review r2 on 027cbeb): a typed address counts as just used
  {
    const p = await page(1440);
    const recs = async () => (await kept(p)).filter((t) => isRecord(t.path)).map((t) => t.path);
    await p.goto(`${BASE}${START}`); await p.locator("[data-workspace] main").first().waitFor({ timeout: 60_000 });
    for (const l of LEADS.slice(0, 11)) { await follow(p, l.path); await until(async () => at(p) === l.path, 15_000); }
    await p.goto(`${BASE}${LEADS[11].path}`); await p.locator("[data-workspace] main").first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(500);   // typed
    await tabAt(p, LEADS[5].path).click().catch(async () => { await follow(p, LEADS[5].path); }); await until(async () => at(p) === LEADS[5].path, 15_000); await p.waitForTimeout(300);
    await follow(p, LEADS[12].path); await until(async () => at(p) === LEADS[12].path, 15_000); await p.waitForTimeout(300);
    const r = await recs();
    ok("R6b (review r2 I1) a record opened by its typed address counts as just used: a 13th closes the oldest, not it", r.length === 12 && r.includes(LEADS[11].path) && !r.includes(LEADS[0].path), r);
    const note = p.locator(`${STRIP} [data-ws-notice]`);
    ok("R6b the message offers Undo and can be dismissed", (await note.locator("[data-ws-undo]").count()) === 1 && (await note.locator("[data-ws-notice-dismiss]").count()) === 1);
    await p.locator(`${STRIP} [data-ws-close-all]`).click(); await p.waitForTimeout(400);
    await follow(p, LEADS[13].path); await until(async () => at(p) === LEADS[13].path, 15_000); await p.waitForTimeout(300);
    ok("R6b (review r2 I2) after Close all no old Undo comes back", (await note.locator("[data-ws-undo]").count()) === 0 && (await recs()).length === 1, { recs: await recs(), note: await note.innerText().catch(() => "") });
    // Review r3 I1 on e14184d: a sign-out with an Undo message showing; the next person signing in here sees none of it.
    for (const l of LEADS.slice(0, 12)) { await follow(p, l.path); await until(async () => at(p) === l.path, 15_000); }
    await p.waitForTimeout(300);
    const lastTitle = ((await note.innerText().catch(() => "")).match(/“([^”]+)”/) ?? [])[1] ?? "";
    const undoShown = await note.locator("[data-ws-undo]").count();
    await p.evaluate(() => sessionStorage.setItem("ui10-own-sign-in", "1"));   // from here this tab signs in by the form
    await shell.signOutViaUserMenu(p);
    const other = sql("select email from platform_staff where actor_id = 'user-T' limit 1");
    for (let i = 0; i < 40 && !(await p.locator("[data-stand-in-sign-in] input").count()); i++) {
      if (await p.locator("[data-door-sign-in]").count()) await p.locator("[data-door-sign-in]").first().click().catch(() => undefined);
      await p.waitForTimeout(250);
    }
    await p.locator("[data-stand-in-sign-in] input").first().fill("sample-firm");
    await p.locator('[data-stand-in-sign-in] input[type="email"]').fill(other);
    await p.locator('[data-stand-in-sign-in] button[type="submit"]').click();
    await p.locator("[data-staff-name]").waitFor({ timeout: 30_000 });
    await p.locator("[data-workspace] main").first().waitFor({ timeout: 30_000 });
    const fresh = LEADS.find((l) => !lastTitle.includes(l.name))!;   // a lead other than the one the message named
    await follow(p, fresh.path); await until(async () => at(p) === fresh.path, 15_000); await p.waitForTimeout(500);
    const body = await p.locator("body").innerText();
    ok("R6b (review r3 I1) after a sign-out with Undo showing, the next person sees no Undo, no earlier title and one tab", undoShown === 1 && !!lastTitle && (await p.locator("[data-ws-undo]").count()) === 0 && !body.includes(lastTitle) && (await rowPaths(p)).length === 1, { undoShown, lastTitle, row: await rowPaths(p), note: await note.innerText().catch(() => "") });
    TOKEN = await ownerToken();   // the Owner signs in again for the checks after this one
    await p.context().close();
  }

  // ---------------------------------------------------------------------------------------------- R3: a case's tab
  {
    const p = await page(1440);
    await p.goto(`${BASE}/cases`); const c = p.locator(`a[href="/cases/${CASE!.id}"]`).first();
    await c.waitFor({ timeout: 60_000 }); const number = (await c.getAttribute("data-case-number")) ?? (await c.innerText()).trim();
    await c.click(); await until(async () => at(p) === `/cases/${CASE!.id}`, 15_000);
    ok("R3 a case makes a tab labelled \"<client> · <case number>\"", await until(async () => { const t = await tabs(p); return t.length === 1 && /^Sample Client A · C-\d{4}-\d+$/.test(t[0].title) && t[0].title.endsWith(number.match(/C-\d{4}-\d+/)?.[0] ?? "?"); }, 30_000), { tabs: await tabs(p), number });
    await follow(p, `/cases/${CASE!.id}/questionnaire`); await until(async () => at(p) === `/cases/${CASE!.id}/questionnaire`, 15_000); await p.waitForTimeout(400);
    ok("R3 one of the case's own pages stays in the case's tab", (await rowPaths(p)).length === 1 && (await rowPaths(p))[0].startsWith(`/cases/${CASE!.id}`), await rowPaths(p));
    await p.context().close();
  }

  // ---------------------------------------------------------------------------------------------- R8: unsaved dot, ask first
  {
    const p = await page(1440);
    await p.goto(`${BASE}${LEAD.path}`); await leadShown(p);
    await follow(p, LEADS[1].path); await until(async () => at(p) === LEADS[1].path, 15_000);
    await tabAt(p, LEAD.path).click(); await until(async () => at(p) === LEAD.path, 15_000);
    await p.locator("[data-phone-edit-open]").first().click(); await p.locator("[data-phone-input]").fill("+1 416 555 0199");
    ok("R8 a dot marks the tab with unsaved changes", await until(async () => (await tabs(p)).some((t) => t.path === LEAD.path && t.dirty), 5000), await tabs(p));
    let asked = "";
    p.once("dialog", async (d) => { asked = d.message(); await d.dismiss(); });
    await tabAt(p, LEAD.path).locator("[data-ws-close]").click(); await p.waitForTimeout(400);
    ok("R8 closing it asks first; dismissed, the tab stays", /unsaved changes/.test(asked) && (await rowPaths(p)).includes(LEAD.path), { asked, row: await rowPaths(p) });
    p.once("dialog", (d) => d.accept()); await tabAt(p, LEAD.path).locator("[data-ws-close]").click(); await p.waitForTimeout(400);
    await p.context().close();
  }

  // ---------------------------------------------------------------------------------------------- R9: Back (review I1 on #7572)
  {
    const p = await page(1440);
    await p.goto(`${BASE}${LEAD.path}`); await leadShown(p);
    const menu = (to: string) => p.locator(`[data-workspace-open='menu'] a[href="${to}"]`).first();
    const go = async (to: string) => { await menu(to).click(); await until(async () => at(p) === to, 15_000); await p.waitForTimeout(250); };
    const leadTab = async () => { await tabAt(p, LEAD.path).click(); await until(async () => at(p) === LEAD.path, 15_000); await p.waitForTimeout(250); };
    await go("/front-office/settings/web-form"); await go("/front-office/settings/assignment"); await leadTab();
    await go("/front-office/settings/web-form"); await leadTab();
    const seen: unknown[] = [];
    for (let i = 1; i <= 4; i++) {
      await p.goBack(); await p.waitForTimeout(600);
      const k = await kept(p), row = await rowPaths(p);
      seen.push({ back: i, at: at(p), row, kept: k.map((t) => t.path) });
      if (!k.some((t) => t.path === LEAD.path) || row.some((r) => !isRecord(r))) { ok(`R9 Back ${i}: the lead keeps its tab and no settings page is in the row`, false, seen); break; }
    }
    ok("R9 four Backs through settings pages: the lead's tab stays the lead's, and no settings page is drawn as a tab", seen.length === 4, seen);
    await p.context().close();
  }
  // ---------------------------------------------------------------------------------------------- R10: keyboard
  {
    const p = await page(1440);
    await p.goto(`${BASE}${LEAD.path}`); await leadShown(p);
    await p.locator("[data-workspace-open='menu'] a[href='/front-office/settings/web-form']").first().click();
    await until(async () => at(p) === "/front-office/settings/web-form", 15_000); await p.waitForTimeout(400);
    const stops = await p.locator(`${STRIP} [data-ws-tab]`).evaluateAll((els) => els.map((e) => (e as HTMLElement).tabIndex));
    ok("R10 with a settings page shown, exactly one row tab is a Tab stop", stops.filter((t) => t === 0).length === 1, stops);
    await p.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur(); window.scrollTo(0, 0); });
    let reached: string | null = null;
    for (let i = 0; i < 80 && !reached; i++) { await p.keyboard.press("Tab"); reached = await p.evaluate(() => document.activeElement?.closest("[data-ws-strip]") ? document.activeElement.getAttribute("data-ws-path") : null); }
    ok("R10 Tab from the top of the page reaches the row (the way back to the record)", reached === LEAD.path, { reached });
    await p.keyboard.press("Shift+F10");
    ok("R10 Shift+F10 on the focused tab opens its menu, focus in it", await until(async () => (await p.locator("[data-ws-tab-menu]").count()) === 1 && await p.evaluate(() => !!document.activeElement?.closest("[data-ws-tab-menu]")), 3000));
    await p.keyboard.press("Escape");
    ok("R10 Escape closes the menu and focus goes back to the tab", await until(async () => (await p.locator("[data-ws-tab-menu]").count()) === 0 && !!(await p.evaluate(() => document.activeElement?.getAttribute("data-ws-path") ?? "")), 3000) && await p.evaluate(() => document.activeElement?.getAttribute("data-ws-path")) === LEAD.path);
    await p.keyboard.press("Enter");
    ok("R10 Enter on the lead's tab brings the lead back", await until(async () => at(p) === LEAD.path, 15_000), { at: at(p) });
    // The 1440 shot, as the mockup: a pinned case-like first tab, the shown tab, an unsaved dot, two leads, "+N" and Close all, the menu open.
    for (const l of LEADS.slice(1, 9)) { await follow(p, l.path); await until(async () => at(p) === l.path, 15_000); }
    await tabAt(p, LEADS[1].path).click({ button: "right" }); await p.locator("[data-ws-menu-item='pin']").click();
    await tabAt(p, LEAD.path).click().catch(() => undefined); await follow(p, LEAD.path); await until(async () => at(p) === LEAD.path, 15_000); await leadShown(p);
    const r = await tabAt(p, LEAD.path).boundingBox(); if (r) await p.mouse.click(r.x + 20, r.y + 10, { button: "right" });
    await p.waitForTimeout(300); await p.screenshot({ path: `${SHOTS}/ui10-tabs@1440.png` }).catch(() => undefined);
    await p.context().close();
  }

  // ---------------------------------------------------------------------------------------------- R11: save, move, Back
  // Lead 21 on #7779 (rq07b in the queue): a page that saves and then moves to a new record stays in its tab behind it, so
  // its form must close first. Client page › New case › Open the case › Back: the client page is ready again (New case, no
  // open panel, nothing busy), and one case was made.
  {
    const p = await page(1440);
    // A won Sample client with its first case (as rq07b makes one), so the client page offers New case.
    const post = async (path: string, body?: unknown) => { const r = await fetch(`${BASE}/api${path}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(body ?? {}) }); const t = await r.text(); try { return { status: r.status, body: JSON.parse(t) as Record<string, unknown> }; } catch { return { status: r.status, body: {} as Record<string, unknown> }; } };
    const A = sql(`select id from platform_firm where key = 'sample-firm'`), vvId = comboId("vv.single"), R = sql(`select id from platform_staff where actor_id = 'user-R'`);
    const service = sql(`select id from fo_service where firm_id = '${A}' and combination_id = '${vvId}'`)
      || sql(`insert into fo_service (firm_id, label, combination_id, sort_order, created_by) values ('${A}', 'Sample service', '${vvId}', 900, 'seed:ui10') returning id`);
    const person = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Rhea', 'Sample', 'rhea.${run}@ui10.example', 'seed:ui10', now()) returning id`);
    const lead = sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, interested_in_service_id, created_by, updated_at) values (gen_random_uuid(), '${A}', '${person}', 'MANUAL', 'Phone call', '${R}', '${service}', 'seed:ui10', now()) returning id`);
    const prospectId = String((await post(`/front-office/leads/${lead}/engage`)).body.id ?? "");
    await post("/front-office/conflict-checks", { prospectId, requestId: randomUUID(), result: "NO_CONFLICT" });
    await post(`/front-office/prospects/${prospectId}/convert`, {});
    let clientId = "";
    for (const end = Date.now() + 20_000; !clientId && Date.now() < end;) { clientId = sql(`select id from case_client where prospect_id = '${prospectId}'`); if (!clientId) await new Promise((r) => setTimeout(r, 200)); }
    const first = await post(`/runtime/clients/${clientId}/open-case`, { clientActor: "user-P" });
    ok("R11 setup: a won Sample client with its first case", !!clientId && first.status === 201, { clientId, status: first.status });
    const casesOf = () => Number(sql(`select count(*) from runtime_case where client_id = '${clientId}'`));
    const before = casesOf(), CLIENT = `/clients/${clientId}`;
    await p.goto(`${BASE}${CLIENT}`); await p.locator("[data-client-page]").waitFor({ timeout: 60_000 });
    await p.locator("[data-new-case]").click({ timeout: 30_000 });
    const prog = p.locator("[data-new-case-program]"); await prog.waitFor({ timeout: 60_000 });
    const vv = comboId("vv.single"), values = await prog.locator("option").evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value).filter(Boolean));
    await prog.selectOption(values.includes(vv) ? vv : values[0]);
    if (await p.locator("[data-new-case-contact]").count()) { const c = await p.locator("[data-new-case-contact] option").evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value).filter(Boolean)); await p.locator("[data-new-case-contact]").selectOption(c[0]); }
    if (await p.locator("[data-new-case-principal-input]").count()) await p.locator("[data-new-case-principal-input]").fill("Rhea Sample");
    await p.locator("[data-new-case-open]").click();
    const moved = await until(async () => /^\/cases\/[0-9a-f-]{36}$/.test(at(p)), 60_000), made = at(p);
    const both = await until(async () => { const r = await rowPaths(p); return r.includes(made) && r.includes(CLIENT); }, 15_000);
    ok("R11 New case › Open the case moves to the new case, in its own tab beside the client's", moved && both, { at: made, row: await rowPaths(p) });
    await p.goBack();
    await p.locator("[data-client-page]").waitFor({ timeout: 60_000 });
    const ready = await until(async () => (await p.locator("[data-workspace]:visible [data-new-case]").count()) === 1, 15_000);
    ok("R11 Back shows the client page ready to use: New case is there, no panel is left open, nothing is busy, one case was made",
      ready && at(p) === CLIENT && (await p.locator("[data-workspace]:visible [data-new-case-panel]").count()) === 0 && (await p.locator("[data-workspace]:visible [aria-busy='true']").count()) === 0 && casesOf() === before + 1,
      { at: at(p), ready, panel: await p.locator("[data-new-case-panel]").count(), before, now: casesOf() });
    // R12, the reverse (Lead 21 on #7779): the client's tab is already open, so "New case from this case" on the new case
    // only changes that tab's address; the panel still opens, linked to the case, and the preset leaves the address.
    await tabAt(p, made).click(); await until(async () => at(p) === made, 15_000);
    // UI-6 moved the button under the case header's More actions (tests/lib/case-more.cjs on main); before it, it sat on the page.
    const W = "[data-workspace]:visible", direct = p.locator(`${W} button[data-new-case-from-this-case]`), more = p.locator(`${W} [data-case-more]`).first();
    await until(async () => (await direct.count()) > 0 || (await more.count()) > 0, 60_000);
    if (await more.count()) {
      const item = p.locator(`[data-case-more-item="new-case-from"]`).first();
      for (let i = 0; i < 20; i++) {
        if (!(await item.isVisible().catch(() => false))) await more.click();
        await item.waitFor({ timeout: 5000 });
        if ((await item.getAttribute("data-disabled")) === null) { await item.click(); break; }
        await p.keyboard.press("Escape"); await p.waitForTimeout(500);
      }
    } else await direct.first().click();
    const madeNo = sql(`select case_number from runtime_case where id = '${made.split("/")[2]}'`), panelBox = p.locator("[data-workspace]:visible [data-new-case-panel]");
    const linked = await until(async () => at(p) === CLIENT && (await panelBox.count()) === 1 && (await panelBox.innerText()).includes(`Linked to ${madeNo}`), 30_000);
    ok("R12 with the client's tab open, \"New case from this case\" shows that tab with the New case panel linked to the case; no second client tab, nothing made",
      linked && (await rowPaths(p)).filter((x) => x === CLIENT).length === 1 && !p.url().includes("newCaseFrom") && casesOf() === before + 1,
      { at: at(p), url: p.url(), row: await rowPaths(p), panel: await panelBox.count(), madeNo });
    await p.locator("[data-workspace]:visible [data-new-case-cancel]").click().catch(() => undefined);
    // R13 (review round 13 on #7779): on a case page the row scrolls away with the page (the case index keeps top-14), so
    // going to another tab and back must still bring the case back where it was read: the tab's focus never scrolls.
    await tabAt(p, made).click(); await until(async () => at(p) === made, 15_000);
    await p.locator("[data-workspace]:visible [data-case-index]").waitFor({ timeout: 60_000 });
    const room = await p.evaluate(() => document.documentElement.scrollHeight - window.innerHeight), y = Math.min(600, room);
    await p.evaluate((v) => window.scrollTo(0, v), y); await p.waitForTimeout(1500);
    // Before round 13's fix the tab's focus pulled the page back up to the row (scrollY 0). The page must come back no
    // higher than it was left. (It comes back 187 px lower in this run with the row sticky too: a drift in the tab's scroll
    // restore, reported to the tech lead on #7779; not this step's subject.)
    const left = await p.evaluate(() => window.scrollY);
    const rowFixed = await p.evaluate(() => getComputedStyle(document.querySelector("[data-workspace]:not([hidden]) [data-workspace-strip]") ?? document.body).position);
    await p.keyboard.press("Alt+PageUp"); await until(async () => at(p) === CLIENT, 15_000);
    await p.keyboard.press("Alt+PageDown"); await until(async () => at(p) === made, 15_000); await p.waitForTimeout(800);
    const back = await p.evaluate(() => window.scrollY);
    ok("R13 a scrolled case page, left for the client's tab and shown again (Alt+PageUp, Alt+PageDown), is not pulled back to its top; its row is not sticky there",
      left > 100 && back >= left - 8 && rowFixed === "relative", { y, left, back, rowFixed, room });
    await p.context().close();
  }

  // ---------------------------------------------------------------------------------------------- P1-P3: 390
  {
    const p = await page(390);
    // UI-4b (#7786): at 390 the menu is in the drawer the header's "Open menu" opens; a menu entry's click closes it.
    const drawer = async () => { await p.locator("header [data-menu-button]").waitFor({ timeout: 60_000 }); if ((await p.locator("header [data-menu-button]").getAttribute("aria-expanded")) !== "true") await p.locator("header [data-menu-button]").click(); };
    await p.goto(`${BASE}${START}`); await drawer(); await p.locator("[data-staff-menu-small] [data-account-section]").first().waitFor({ timeout: 60_000 });
    const inDrawer = await p.locator("[data-staff-menu-small] [data-account-section]").evaluateAll((els) => els.map((e) => e.getAttribute("data-account-section") ?? ""));
    await shell.closePhoneMenu(p);
    // UI-3a (#7789): My account's entries are in the user menu at every width; the drawer keeps Settings.
    await shell.openUserMenu(p);
    const mine = await p.locator(`${shell.SEL.userMenu} [data-account-section]`).evaluateAll((els) => els.map((e) => e.getAttribute("data-account-section") ?? ""));
    await shell.closeUserMenu(p);
    const entries = [...new Set([...inDrawer, ...mine])].filter(isSettingsPage);
    const bad: unknown[] = [];
    for (const e of entries) {
      if (mine.includes(e)) { await shell.closePhoneMenu(p); await shell.openAccountSection(p, e); }
      else { await drawer(); await p.locator(`[data-staff-menu-small] [data-account-section="${e}"]`).first().click(); }
      const there = await until(async () => at(p) === e, 15_000); await p.waitForTimeout(250);
      const row = await rowPaths(p), k = await kept(p);
      if (!there || row.length || k.length !== 1) bad.push({ e, at: at(p), row, kept: k });
    }
    ok("P1 (390) each settings and My account entry, Calendar and Email among them, shows its page and makes no tab", entries.includes("/account/calendar") && entries.includes("/account/email") && bad.length === 0, { entries, bad });
    await p.goto(`${BASE}${LEAD.path}`); await leadShown(p);
    // Queue run on #7779 (UI-6 D1 at 375 × 812): on a phone one record that is the page shown draws no row (it would lead
    // nowhere); the row comes with the second record. The tab is still kept.
    await p.waitForTimeout(400);
    ok("P2 (390) one lead, shown: no row on a phone, and its tab is kept", (await p.locator(`${STRIP}`).count()) === 0 && (await kept(p)).some((t) => t.path === LEAD.path), { strip: await p.locator(STRIP).count(), kept: await kept(p) });
    await follow(p, LEADS[1].path); await until(async () => at(p) === LEADS[1].path, 15_000);
    const more2 = async () => Number(((await p.locator(`${STRIP} [data-ws-more]`).innerText().catch(() => "")) || "+0").replace("+", ""));
    const two = await until(async () => (await p.locator(STRIP).count()) === 1 && (await rowPaths(p)).length + await more2() === 2, 15_000);
    const x = await tabAt(p, LEADS[1].path).locator("[data-ws-close]").boundingBox();
    ok("P2 (390) a second lead draws the row: two tabs (shown or in \"+N\"), the shown one with its 24 px ×", two && (await rowPaths(p)).includes(LEADS[1].path) && !!x && Math.round(x.width) >= 24 && Math.round(x.height) >= 24, { row: await rowPaths(p), more: await more2(), x });
    for (const l of LEADS.slice(2, 3)) { await follow(p, l.path); await until(async () => at(p) === l.path, 15_000); }
    await p.waitForTimeout(400);
    const shown = (await tabs(p)).length, n = Number(((await p.locator(`${STRIP} [data-ws-more]`).innerText().catch(() => "")) || "+0").replace("+", ""));
    ok("P3 (390) three tabs: what does not fit folds into \"+N\", \"Close all\" shows, the page never scrolls sideways", n > 0 && shown + n === 3 && (await p.locator(`${STRIP} [data-ws-close-all]`).isVisible()) && await noSideScroll(p), { shown, n });
    const t = await tabAt(p, LEADS[2].path).boundingBox(); if (t) await p.mouse.click(t.x + 20, t.y + 10, { button: "right" });
    const m = await p.locator("[data-ws-tab-menu]").boundingBox();
    ok("P3 (390) the tab menu opens inside the window", !!m && m.x >= 0 && m.x + m.width <= 390 && m.y + m.height <= 900, m);
    await p.screenshot({ path: `${SHOTS}/ui10-tabs@390.png` }).catch(() => undefined);
    await p.context().close();
  }
  ok("no page error in any tab", errors.length === 0, errors);
} catch (e) {
  ok(`the check stopped: ${(e as Error).stack?.slice(0, 1500)}`, false);
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
