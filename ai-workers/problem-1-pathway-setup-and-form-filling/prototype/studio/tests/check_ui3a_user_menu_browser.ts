// UI-3a (UI-SHELL-POLISH, R1.80; concept product/screens/UI-SHELL-POLISH/concept.md §2.2, §8 row UI-3; UXL-06, UXL-08;
// P-1107): the user menu at the header's right and the side menu's collapsible groups, walked in a real browser on an
// isolated copy (never :4400), signed in through the local stand-in as the Sample firm's Owner and Case Officer. Done-when,
// word for word as the checks below:
//   M1 "Enter opens the user menu, the arrows move, Escape closes it and focus returns" (1440 and 390): Tab reaches the
//      header's user-menu button; Enter opens the menu with focus on its first entry; ArrowDown moves to the next entry;
//      Escape closes it and focus is back on the button;
//   M2 "My account entries and Sign out only there": the side menu (1440) and the phone drawer (390) hold no My account
//      entry; the user menu holds them, in its groups (Profile, Connections, Notifications, Help), and one Sign out;
//      the header has no other Sign out; for the Owner and the Case Officer, the menu's entries are exactly
//      userMenuGroups(their keys) (who sees which entry);
//   M3 "groups collapse by mouse and keyboard and are remembered after a reload": a group that does not hold the page
//      closes by a click (aria-expanded false, its list hidden), stays closed after a reload, opens again by Enter; the
//      group holding the page cannot close (aria-disabled);
//   M4 "the Owner's menu has no scroll at 1440 × 900": the open user menu is whole on screen and does not scroll, and the
//      side menu column does not scroll;
//   M5 axe-core (WCAG 2.0/2.1/2.2 A and AA): 0 problems on Home with the user menu open, at 1440 and 390.
// Fail on origin/main: no [data-user-menu-button] (the name and a Sign out button in the header), the My account entries in
// the side menu, no group toggles.
// Sample firm and Sample staff only; US$0, no model call, live AI off. Shots (deviceScaleFactor 1) to SHOTS if set.
//   zsh studio/tools/isolated.sh screens_ui3a 4474 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ui3a_user_menu_browser.ts 4474 xr_studio_screens_ui3a
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { userMenuGroups } from "../web/src/modules/platform/user-menu-groups.ts";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4474), DBNAME = process.argv[3] ?? "xr_studio_screens_ui3a";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, FIRM = "sample-firm";
const OWNER = "representative@sample-firm.example.com", OFFICER = "user-o@sample-firm.example.com";   // Sample staff
const SHOTS = process.env.SHOTS;
const { ok, summary } = recorder();

async function keysOf(email: string): Promise<string[] | null> {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: FIRM, email, secondStep: true }) });
  const token = ((await r.json()) as { token?: string }).token;
  if (!token) return null;
  return ((await (await fetch(`${BASE}/api/platform/me`, { headers: { authorization: `Bearer ${token}` } })).json()) as { keys: string[] }).keys;
}
const OWNER_KEYS = await keysOf(OWNER), OFFICER_KEYS = await keysOf(OFFICER);
if (!OWNER_KEYS || !OFFICER_KEYS) { console.log("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(1); }

const browser: Browser = await chromium.launch(launchLib.launchOptions());
const errors: string[] = [];
async function at(width: number, email = OWNER): Promise<Page> {
  const c = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 844 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill(FIRM); await p.getByLabel("Work email").fill(email);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
  await p.goto(`${BASE}/home?recording=on`, { waitUntil: "networkidle" });
  await p.locator("main h1").first().waitFor({ timeout: 20_000 });
  await p.locator("header [data-user-menu-button]").waitFor({ timeout: 20_000 });
  return p;
}
const shot = async (p: Page, name: string) => { if (SHOTS) await p.screenshot({ path: join(SHOTS, `${name}.png`) }); };
const BUTTON = "header [data-user-menu-button]", MENU = "[data-user-menu]";
const active = (p: Page) => p.evaluate(() => { const a = document.activeElement; return { user: !!a?.hasAttribute("data-user-menu-button"), role: a?.getAttribute("role") ?? null, text: a?.textContent?.trim() ?? "" }; });
const menuItems = (p: Page) => p.locator(`${MENU} [role="menuitem"]`).evaluateAll((es) => es.map((e) => e.textContent?.trim() ?? ""));
async function openByKeyboard(p: Page) {
  await p.locator(BUTTON).focus();
  await p.keyboard.press("Enter");
  await p.locator(MENU).waitFor({ timeout: 5_000 });
  await shell.waitForMenuFocus(p, MENU).catch(() => undefined);   // focus settled on the first entry (no key in the instant Radix moves it)
}
async function axe(name: string, p: Page) {
  const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  ok(`${name}: axe (WCAG 2.2 AA) finds 0 problems`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes.length} ${v.nodes[0]?.target}`));
}

try {
  for (const w of [1440, 390]) {
    const p = await at(w);
    // ------------------------------------------------------------------------------------------------ M1 keyboard
    await p.locator("body").click({ position: { x: 5, y: 400 } });
    let reached = false;
    for (let i = 0; i < 60 && !reached; i++) { await p.keyboard.press("Tab"); reached = (await active(p)).user; }
    ok(`UI-3a M1 @${w}: Tab reaches the header's user-menu button`, reached);
    await openByKeyboard(p);
    const first = await active(p), items = await menuItems(p);
    ok(`UI-3a M1 @${w}: Enter opens the user menu with focus on its first entry`, first.role === "menuitem" && first.text === items[0], { first, items });
    await p.keyboard.press("ArrowDown");
    // Radix's roving focus moves focus for a key in a setTimeout (react-roving-focus 1.1.x): wait until it has left the
    // first entry (up to 5 s), then read where it went.
    await p.waitForFunction((t) => { const a = document.activeElement; return a?.getAttribute("role") === "menuitem" && a.textContent?.trim() !== t; }, first.text, { timeout: 5_000, polling: 50 }).catch(() => {});
    const second = await active(p);
    ok(`UI-3a M1 @${w}: ArrowDown moves to the next entry`, second.role === "menuitem" && second.text === items[1], second);
    await shot(p, `ui3a-user-menu-open-${w}`);
    await axe(`UI-3a M5 @${w} (user menu open)`, p);
    if (w === 1440) {
      // ------------------------------------------------------------------------------------------ M4 no scroll at 1440 × 900
      const fit = await p.evaluate((sel) => { const m = document.querySelector<HTMLElement>(sel)!, r = m.getBoundingClientRect(), s = document.querySelector<HTMLElement>("[data-staff-menu]");
        return { menu: { scroll: m.scrollHeight - m.clientHeight, top: Math.round(r.top), bottom: Math.round(r.bottom) }, side: s ? s.scrollHeight - s.clientHeight : null, vh: window.innerHeight }; }, MENU);
      ok("UI-3a M4 @1440 × 900: the Owner's user menu is whole on screen and does not scroll", fit.menu.scroll <= 1 && fit.menu.top >= 0 && fit.menu.bottom <= fit.vh, fit);
      ok("UI-3a M4 @1440 × 900: the Owner's side menu does not scroll", fit.side !== null && fit.side <= 1, fit);
    }
    await p.keyboard.press("Escape");
    await p.locator(MENU).waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
    ok(`UI-3a M1 @${w}: Escape closes the menu and focus is back on the button`, (await p.locator(MENU).count()) === 0 && (await active(p)).user);

    // ------------------------------------------------------------------------------------------------ M2 only there
    const want = userMenuGroups(OWNER_KEYS);
    await p.locator(BUTTON).click(); await p.locator(MENU).waitFor();
    const groups = await p.locator(`${MENU} [data-user-menu-group]`).evaluateAll((gs) => gs.map((g) => ({ id: g.getAttribute("data-user-menu-group"), paths: [...g.querySelectorAll("[data-account-section]")].map((a) => a.getAttribute("data-account-section")) })));
    const signOuts = await p.locator(`${MENU} [data-sign-out]`).count();
    ok(`UI-3a M2 @${w}: the Owner's user menu holds userMenuGroups(her keys), in order, and one Sign out`,
      JSON.stringify(groups) === JSON.stringify(want.map((g) => ({ id: g.id, paths: g.entries.map((e) => e.path) }))) && signOuts === 1, { groups, want: want.map((g) => g.id), signOuts });
    await p.keyboard.press("Escape");
    const accountPaths = want.flatMap((g) => g.entries.map((e) => e.path));
    if (w < 768) await p.locator("header [data-menu-button]").click();   // UI-4b: below 768 px the side menu is the drawer's content
    const side = await p.locator(w < 768 ? "[data-staff-menu-small]" : "[data-staff-menu]").locator("[data-account-section]").evaluateAll((es) => es.map((e) => e.getAttribute("data-account-section")));
    ok(`UI-3a M2 @${w}: the ${w < 768 ? "phone drawer" : "side menu"} holds no My account entry`, side.length > 0 && !side.some((s) => accountPaths.includes(s!)), side);
    if (w < 768) await p.keyboard.press("Escape");
    ok(`UI-3a M2 @${w}: the header has no Sign out button of its own`, (await p.locator("header").getByRole("button", { name: "Sign out" }).count()) === 0);
    if (w < 768) {
      // Break report M1 (ee6c49191a): with the phone drawer open, a user-menu entry opens its page in a new workspace tab;
      // the hidden tab's drawer kept the page's scroll lock (html overflow hidden) and Availability could not scroll.
      const to = accountPaths.includes("/account/availability") ? "/account/availability" : accountPaths[0]!;
      await p.locator("header [data-menu-button]").click(); await p.locator("[data-menu-drawer]").waitFor();
      await p.locator(BUTTON).click(); await p.locator(MENU).waitFor();
      await p.locator(`${MENU} [data-account-section="${to}"]`).click();
      await p.waitForURL((u) => u.pathname === to, { timeout: 20_000 });
      await p.waitForFunction(() => document.documentElement.scrollHeight > window.innerHeight + 200, null, { timeout: 20_000 }).catch(() => {});
      await p.waitForFunction(() => document.documentElement.style.overflow !== "hidden", null, { timeout: 5_000 }).catch(() => {});
      const st = await p.evaluate(() => ({ overflow: document.documentElement.style.overflow, inert: [...document.querySelectorAll<HTMLElement>("[data-drawer-inert]")].filter((e) => e.inert && e.getClientRects().length > 0).length,
        drawers: [...document.querySelectorAll<HTMLElement>("[data-menu-drawer]")].filter((e) => e.getClientRects().length > 0).length, height: document.documentElement.scrollHeight }));
      await p.mouse.move(195, 600); await p.mouse.wheel(0, 600);
      const moved = await p.waitForFunction(() => window.scrollY > 0, null, { timeout: 5_000, polling: 50 }).then(() => true, () => false);
      ok(`UI-3a B-M1 @${w}: an entry chosen in the user menu while the phone drawer is open leaves no scroll lock: the new page scrolls and takes clicks`,
        st.overflow !== "hidden" && st.inert === 0 && st.drawers === 0 && moved, { to, ...st, moved, scrollY: await p.evaluate(() => window.scrollY) });
    }
    await p.context().close();
  }

  // ------------------------------------------------------------------------------------------------ M2 who sees which entry
  {
    const p = await at(1440, OFFICER);
    await p.locator(BUTTON).click(); await p.locator(MENU).waitFor();
    const paths = await p.locator(`${MENU} [data-account-section]`).evaluateAll((es) => es.map((e) => e.getAttribute("data-account-section")));
    const want = userMenuGroups(OFFICER_KEYS).flatMap((g) => g.entries.map((e) => e.path)), owners = userMenuGroups(OWNER_KEYS!).flatMap((g) => g.entries.map((e) => e.path));
    ok("UI-3a M2: the Case Officer's user menu holds exactly userMenuGroups(his keys)", JSON.stringify(paths) === JSON.stringify(want), { paths, want });
    ok("UI-3a M2: an entry only the Owner's keys show is not in the Case Officer's menu", owners.filter((x) => !want.includes(x)).every((x) => !paths.includes(x)), owners.filter((x) => !want.includes(x)));
    await p.context().close();
  }

  // ------------------------------------------------------------------------------------------------ M3 groups
  {
    const p = await at(1440);
    const toggles = await p.locator("[data-staff-menu] [data-nav-group]").evaluateAll((ns) => ns.map((n) => ({ id: n.getAttribute("data-nav-group"), open: n.getAttribute("data-nav-group-open"), current: !!n.querySelector('[data-nav-group-toggle][aria-disabled="true"]') })));
    const pick = toggles.find((t) => t.open === "open" && !t.current && t.id !== "work");
    const cur = toggles.find((t) => t.current);
    ok("UI-3a M3: the group holding the page (Work, on Home) cannot close (aria-disabled)", cur?.id === "work", toggles);
    if (pick) {
      const nav = p.locator(`[data-staff-menu] [data-nav-group="${pick.id}"]`), btn = nav.locator("[data-nav-group-toggle]").first();
      const list = async () => nav.evaluate((n) => { const b = n.querySelector("[data-nav-group-toggle]")!, l = document.getElementById(b.getAttribute("aria-controls")!); return { expanded: b.getAttribute("aria-expanded"), hidden: !!l?.hidden }; });
      await btn.click();
      const closed = await list();
      ok(`UI-3a M3: a click closes the ${pick.id} group (aria-expanded false, its list hidden)`, closed.expanded === "false" && closed.hidden, closed);
      await p.reload({ waitUntil: "networkidle" }); await p.locator("[data-staff-menu]").waitFor();
      const after = await list();
      ok(`UI-3a M3: the ${pick.id} group is still closed after a reload`, after.expanded === "false" && after.hidden, after);
      await btn.focus(); await p.keyboard.press("Enter");
      const opened = await list();
      ok(`UI-3a M3: Enter opens the ${pick.id} group again`, opened.expanded === "true" && !opened.hidden, opened);
      await p.reload({ waitUntil: "networkidle" }); await p.locator("[data-staff-menu]").waitFor();
      ok(`UI-3a M3: open again after a reload`, (await list()).expanded === "true");
    } else ok("UI-3a M3: an open group that does not hold the page is there to close", false, toggles);
    await p.context().close();
  }
  ok("UI-3a: no page error", errors.length === 0, errors.slice(0, 3));
} catch (e) {
  ok(`UI-3a: the check stopped — ${(e as Error).message.split("\n")[0]}`, false);
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
