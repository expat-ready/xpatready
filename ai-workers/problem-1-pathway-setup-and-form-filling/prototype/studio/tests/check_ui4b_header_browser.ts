// UI-4b (UI-SHELL-POLISH, R1.80; concept product/screens/UI-SHELL-POLISH/concept.md §2.1 Phone, §2.2, §8 row UI-4, §13 G7, G10;
// P-1078, P-1079, P-1107): the staff header, walked as the Sample firm's Owner with recording on (the film's view), on an
// isolated copy (never :4400). Done-when, word for word as the checks below:
//   H1 "the full firm name at 1440": the name is 16 px / 600 in the heading font, on one line, never cut (no "…", its box
//      holds all of it); the page's place under it in 12 px;
//   H2 "on 2 lines at 390 with no '…'": at 390 the name takes at most 2 lines and its box holds all of it; no sideways scroll;
//   H3 "the logo, or a monogram in the firm's colour": the Sample firm has no logo, so the header draws a 32 px tile with
//      its initials, in the colour GET /api/platform/branding/header answers (UI-4a), at 1440 and 390;
//   H4 "the unread dot in brand blue with its count in the label": with 2 unread, the bell is named "Notifications, 2 unread"
//      and carries an 8 px dot in the primary colour (red is for errors, BIC-19); with none, no dot;
//   H5 "the menu button becomes Close menu while the drawer is open" (390): "Open menu" opens a 300 px drawer with the firm's
//      name in full and the menu; the button is then "Close menu" (aria-expanded true); Escape closes it and focus is back
//      on the button; the scrim closes it too; a menu entry opens its page and closes it; Search and Help are in the drawer
//      (the tech lead's question on #7786, recommendation taken), Search opens Find's box and Escape gives focus back to
//      the menu button; at 1440 there is no menu button;
//      (H5, with main's UI-3b: an area page (Money) has the drawer too at 390, Find and Help leave its header; review I1, N5)
//   H1 fail case: a 110-character firm name takes at most 2 lines at 1280 and 1440 and never widens the page (review I2);
//   H1 fail case: at 768 and 820 the Sample name's words stay whole, every header control on screen (break report B1);
//   H5 fail cases: the drawer follows the header's bottom on resize (B3); widened past 768 focus stays visible (B4);
//   H6 axe-core (WCAG 2.0/2.1/2.2 A and AA): 0 problems on Home at 1440 and at 390 with the drawer open.
// Fail on origin/main: no [data-firm-monogram], the name is 14 px and cut, the badge is a numbered pill, no menu button.
// Sample firm and Sample staff only; US$0, no model call, live AI off. Shots (deviceScaleFactor 1) to SHOTS if set.
//   zsh studio/tools/isolated.sh screens_ui4b 4472 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ui4b_header_browser.ts 4472 xr_studio_screens_ui4b
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4472), DBNAME = process.argv[3] ?? "xr_studio_screens_ui4b";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, FIRM = "sample-firm", OWNER = "representative@sample-firm.example.com";   // the Sample firm's Owner (Sample)
const SHOTS = process.env.SHOTS;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0]!.trim();

const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: FIRM, email: OWNER, secondStep: true }) });
const TOKEN = ((await r.json()) as { token?: string }).token;
if (!TOKEN) { console.log("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(1); }
const me = (await (await fetch(`${BASE}/api/platform/me`, { headers: { authorization: `Bearer ${TOKEN}` } })).json()) as { staffId: string; firmId: string };
// The firm's logo, if another check on this copy uploaded one: put aside for H1-H5 (the monogram case), back for H3's logo case.
const LOGO_KEY = "platform.branding.logo";
const savedLogo = sql(`select value::text from platform_firm_setting where firm_id = '${me.firmId}' and key = '${LOGO_KEY}'`);
sql(`delete from platform_firm_setting where firm_id = '${me.firmId}' and key = '${LOGO_KEY}'`);
const header = (await (await fetch(`${BASE}/api/platform/branding/header`, { headers: { authorization: `Bearer ${TOKEN}` } })).json()) as { name: string; logo: string | null; colour?: string };
ok("UI-4b setup: the Sample firm has no logo and the read answers a #rrggbb colour (UI-4a)", header.logo === null && /^#[0-9a-f]{6}$/i.test(header.colour ?? ""), header);
const unread = (n: number) => {
  sql(`delete from msg_notification where staff_id = '${me.staffId}'`);
  for (let i = 0; i < n; i++) sql(`insert into msg_notification (id, firm_id, staff_id, kind, "group", item_kind, item_id, created_at) values (gen_random_uuid(), '${me.firmId}', '${me.staffId}', 'lead-assigned', 'WORK_HANDED_TO_ME', 'lead', gen_random_uuid(), date_trunc('milliseconds', now()) - interval '${i + 1} minutes')`);
};

const browser: Browser = await chromium.launch(launchLib.launchOptions());
async function at(width: number, recording = true): Promise<Page> {
  const c = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 844 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await c.addInitScript({ content: "window.__name = (f) => f;" });   // tsx names the helpers inside page.evaluate with __name
  const p = await c.newPage();
  await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill(FIRM); await p.getByLabel("Work email").fill(OWNER);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
  await p.goto(`${BASE}/home${recording ? "?recording=on" : ""}`, { waitUntil: "networkidle" });
  await p.locator("main h1").first().waitFor({ timeout: 20_000 });
  await p.locator("header [data-notifications-bell]").waitFor({ timeout: 20_000 });
  return p;
}
const shot = async (p: Page, name: string) => { if (SHOTS) await p.screenshot({ path: join(SHOTS, `${name}.png`) }); };

/** The header's firm block and bell, as drawn. */
const read = (p: Page) => p.evaluate(() => {
  const name = document.querySelector<HTMLElement>("header [data-area-name]"), line = document.querySelector<HTMLElement>("header [data-area-line]");
  const mono = document.querySelector<HTMLElement>("header [data-firm-monogram]"), bell = document.querySelector<HTMLElement>("header [data-notifications-bell]");
  const dot = bell?.querySelector<HTMLElement>("[data-notifications-badge]");
  const probe = document.createElement("span"); document.body.append(probe); probe.style.color = "var(--color-primary)"; const primary = getComputedStyle(probe).color; probe.remove();
  const ns = name ? getComputedStyle(name) : null, lh = ns ? parseFloat(ns.lineHeight) : 0, nr = name?.getBoundingClientRect();
  return {
    name: name ? { text: name.innerText, size: ns!.fontSize, weight: ns!.fontWeight, family: ns!.fontFamily, lines: Math.round(nr!.height / lh), whole: name.scrollHeight <= name.clientHeight + 1 && name.scrollWidth <= name.clientWidth + 1, right: nr!.right } : null,
    line: line ? { text: line.innerText, size: getComputedStyle(line).fontSize, shown: line.offsetParent !== null } : null,
    mono: mono ? { letters: mono.getAttribute("data-firm-monogram"), w: mono.getBoundingClientRect().width, bg: getComputedStyle(mono).backgroundColor, shown: mono.offsetParent !== null } : null,
    bell: bell ? { label: bell.getAttribute("aria-label") } : null,
    dot: dot ? { w: dot.getBoundingClientRect().width, h: dot.getBoundingClientRect().height, bg: getComputedStyle(dot).backgroundColor } : null,
    primary, sw: document.documentElement.scrollWidth, vw: window.innerWidth,
  };
});
const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`; };
const axe = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id} (${v.nodes.length})`);
const WANT_LETTERS = header.name.replace(/\([^)]*\)/g, " ").split(/\s+/).filter(Boolean).filter((w) => !/^(inc|ltd|llp|llc|corp|co|limited|incorporated|corporation)\.?$/i.test(w)).map((w) => w.match(/\p{L}/u)?.[0] ?? "").filter(Boolean).slice(0, 2).join("").toUpperCase();

// ------------------------------------------------------------------------------------------------------------------ 1440
unread(2);
{
  const p = await at(1440);
  await p.waitForFunction(() => /2 unread/.test(document.querySelector("header [data-notifications-bell]")?.getAttribute("aria-label") ?? ""), null, { timeout: 20_000 }).catch(() => undefined);
  const m = await read(p);
  await shot(p, "ui4b-home-1440");
  ok("UI-4b H1: at 1440 the firm's name is 16 px / 600 in the heading font, on one line, whole (no \"…\")", !!m.name && m.name.size === "16px" && m.name.weight === "600" && /Inter|Proxima/i.test(m.name.family) && m.name.lines === 1 && m.name.whole && m.name.text === header.name, m.name);
  ok("UI-4b H1: the page's place under it in 12 px (\"Home\")", !!m.line && m.line.shown && m.line.size === "12px" && m.line.text === "Home", m.line);
  ok("UI-4b H3: no logo, so a 32 px monogram with the firm's initials in the read's colour", !!m.mono && m.mono.shown && m.mono.w === 32 && m.mono.letters === WANT_LETTERS && m.mono.bg === rgb(header.colour!), { mono: m.mono, want: WANT_LETTERS, colour: header.colour });
  ok("UI-4b H4: 2 unread: the bell is named \"Notifications, 2 unread\" and carries an 8 px dot in the primary colour", m.bell?.label === "Notifications, 2 unread" && !!m.dot && m.dot.w === 8 && m.dot.h === 8 && m.dot.bg === m.primary, { bell: m.bell, dot: m.dot, primary: m.primary });
  ok("UI-4b H5: at 1440 there is no menu button (the side column is the menu)", !(await p.locator("header [data-menu-button]").isVisible()));
  const v = await axe(p);
  ok("UI-4b H6: axe 0 problems on Home at 1440", v.length === 0, v);
  unread(0);
  await p.reload({ waitUntil: "networkidle" }); await p.locator("main h1").first().waitFor();
  await p.waitForFunction(() => /none unread/.test(document.querySelector("header [data-notifications-bell]")?.getAttribute("aria-label") ?? ""), null, { timeout: 20_000 }).catch(() => undefined);
  const z = await read(p);
  ok("UI-4b H4 fail case: none unread: \"Notifications, none unread\" and no dot", z.bell?.label === "Notifications, none unread" && !z.dot, z.bell);
  await p.context().close();
}

// ------------------------------------------------------------------------------------------------------------------- 390
unread(2);
{
  const p = await at(390);
  const m = await read(p);
  await shot(p, "ui4b-home-390");
  ok("UI-4b H2: at 390 the firm's name is on at most 2 lines and whole (no \"…\"); no sideways scroll", !!m.name && m.name.lines <= 2 && m.name.whole && m.name.text === header.name && m.sw <= m.vw, { name: m.name, sw: m.sw });
  ok("UI-4b H3: at 390 the monogram is there, 32 px, in the firm's colour", !!m.mono && m.mono.shown && m.mono.w === 32 && m.mono.bg === rgb(header.colour!), m.mono);
  ok("UI-4b H4: at 390 the dot is there, in the primary colour", !!m.dot && m.dot.bg === m.primary, m.dot);
  ok("UI-4b H5: Search and Help are not in the header at 390 (they are in the drawer)", !(await p.locator("header [data-find-open]").isVisible()) && !(await p.locator("header [data-help-button]").isVisible()));
  const btn = p.locator("header [data-menu-button]");
  ok("UI-4b H5: the menu button is \"Open menu\", 44 px, closed", (await btn.getAttribute("aria-label")) === "Open menu" && (await btn.getAttribute("aria-expanded")) === "false" && (await btn.boundingBox())?.width === 44);
  // Keyboard: focus the button, Enter opens.
  await btn.focus(); await p.keyboard.press("Enter");
  const drawer = p.locator("[data-menu-drawer]");
  await drawer.waitFor({ timeout: 5_000 });
  const d = await drawer.evaluate((el) => { const r = el.getBoundingClientRect(); return { w: r.width, left: r.left, top: r.top, firm: el.querySelector<HTMLElement>("[data-menu-drawer-firm]")?.innerText ?? "", focusIn: el.contains(document.activeElement), menu: !!el.querySelector("[data-staff-menu-small] [data-nav-group]") }; });
  await shot(p, "ui4b-menu-open-390");
  ok("UI-4b H5: Enter opens a 300 px drawer under the header, the firm's name in full on top, the menu in it, focus inside", d.w === 300 && d.left === 0 && d.top === 56 && d.firm === header.name && d.menu && d.focusIn, d);
  ok("UI-4b H5: while it is open the button reads \"Close menu\" (aria-expanded true)", (await btn.getAttribute("aria-label")) === "Close menu" && (await btn.getAttribute("aria-expanded")) === "true");
  ok("UI-4b H5: Search and Help are in the drawer", await drawer.locator("[data-menu-drawer-find]").isVisible() && await drawer.locator("[data-help-button]").isVisible());
  const v = await axe(p);
  ok("UI-4b H6: axe 0 problems at 390 with the drawer open", v.length === 0, v);
  await p.keyboard.press("Escape");
  await drawer.waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
  await p.waitForTimeout(100);
  ok("UI-4b H5: Escape closes it and focus is back on the menu button, now \"Open menu\"", (await drawer.count()) === 0 && await btn.evaluate((el) => el === document.activeElement) && (await btn.getAttribute("aria-label")) === "Open menu");
  await btn.click(); await drawer.waitFor();
  await p.mouse.click(370, 400);   // the scrim, right of the 300 px drawer
  await drawer.waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
  ok("UI-4b H5: a tap on the scrim closes it", (await drawer.count()) === 0);
  await btn.click(); await drawer.waitFor();
  await btn.click();
  await drawer.waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
  ok("UI-4b H5 fail case: Close menu itself closes it (it never stays open after its own button)", (await drawer.count()) === 0);
  await btn.click(); await drawer.locator('[data-account-section="/tasks"]').click();
  await p.waitForURL(/\/tasks$/, { timeout: 15_000 });
  await drawer.waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
  ok("UI-4b H5: a menu entry opens its page and closes the drawer", (await drawer.count()) === 0 && (await btn.getAttribute("aria-expanded")) === "false");
  await btn.click(); await drawer.locator("[data-menu-drawer-find]").click();
  await p.waitForFunction(() => document.activeElement?.matches("[data-find-input]"), null, { timeout: 5_000 }).catch(() => undefined);
  const findFocused = await p.evaluate(() => !!document.activeElement?.matches("[data-find-input]"));
  await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  ok("UI-4b H5: the drawer's Search opens Find's box (focus in it); Escape gives focus back to the menu button", findFocused && (await drawer.count()) === 0 && await btn.evaluate((el) => el === document.activeElement), { findFocused });
  await p.context().close();
  // With recording off the Sample band sits above the header: the drawer opens under the header, never over its Close menu.
  const q = await at(390, false);
  const qb = q.locator("header [data-menu-button]");
  await qb.click(); await q.locator("[data-menu-drawer]").waitFor();
  const under = await q.evaluate(() => Math.round(document.querySelector("[data-menu-drawer]")!.getBoundingClientRect().top) === Math.round(document.querySelector("header [data-menu-button]")!.closest("header")!.getBoundingClientRect().bottom));
  await qb.click({ timeout: 5_000 }).catch(() => undefined);
  await q.locator("[data-menu-drawer]").waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
  ok("UI-4b H5 fail case: with the Sample band shown (recording off), the drawer starts under the header and Close menu still closes it", under && (await q.locator("[data-menu-drawer]").count()) === 0, { under });
  await q.context().close();
}
// H5 (review I1 on 0202463293, updated with main's UI-3b): an area's page (Money) now has the staff side menu too (its own
// menu above the page below 1280 px), so at 390 it has the drawer like every signed-in page: Find and Help leave its header,
// and the drawer holds the side menu. (Before UI-3b it had no drawer and kept them in the header.)
{
  const p = await at(390);
  await p.goto(`${BASE}/money/invoices?recording=on`, { waitUntil: "networkidle" }); await p.locator("main h1").first().waitFor({ timeout: 20_000 });
  const a = { menu: await p.locator("header [data-menu-button]").count(), find: await p.locator("header [data-find-open]").isVisible(), help: await p.locator("header [data-help-button]").isVisible(), side: false };
  if (a.menu) { await p.locator("header [data-menu-button]").click(); a.side = await p.locator("[data-menu-drawer] [data-staff-menu-small]").first().isVisible({ timeout: 5_000 }).catch(() => false); }
  ok("UI-4b H5: at 390 an area page (Money) has the drawer: Find and Help leave its header, the drawer holds the side menu", a.menu === 1 && !a.find && !a.help && a.side, a);
  await p.context().close();
}
// H1 fail case (review I2 on 0202463293): a very long firm name (up to 200 characters) wraps to at most 2 lines and never
// widens the page, at 1280 and 1440; its tip is the whole name. The Sample firm's name is put back after.
{
  const firmName = sql(`select operating_name from platform_firm where id = '${me.firmId}'`);
  const long = "Northbridge Immigration and Visa Consultants of Greater Toronto and the Golden Horseshoe Incorporated (Sample)";
  sql(`update platform_firm set operating_name = '${long}' where id = '${me.firmId}'`);
  try {
    for (const w of [1280, 1440]) {
      const p = await at(w), m = await read(p), tip = await p.locator("header [data-area-name]").getAttribute("title");
      ok(`UI-4b H1 fail case: at ${w} a ${long.length}-character name takes at most 2 lines, the page does not scroll sideways, its tip is whole`, !!m.name && m.name.lines <= 2 && m.sw <= m.vw && tip === long, { lines: m.name?.lines, sw: m.sw, vw: m.vw });
      await p.context().close();
    }
  } finally { sql(`update platform_firm set operating_name = '${firmName.replace(/'/g, "''")}' where id = '${me.firmId}'`); }
}
// H1 fail case (break report B1 on a00252d368): on a tablet (768, 820) the Sample firm's name keeps its words whole on its
// 2 lines (it was cut mid-word in 66 px at 768), the page does not scroll sideways and every header control is on screen.
for (const w of [768, 820]) {
  const p = await at(w);
  const t = await p.evaluate(() => {
    const n = document.querySelector<HTMLElement>("header [data-area-name]")!, text = n.firstChild as Text, words: string[] = [];
    let at = 0;
    for (const word of (text.textContent ?? "").split(" ")) { const r = document.createRange(); r.setStart(text, at); r.setEnd(text, at + word.length); if (new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size > 1) words.push(word); at += word.length + 1; }
    const off = [...document.querySelectorAll<HTMLElement>("header button, header a, header input")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > innerWidth + 1; }).map((e) => e.getAttribute("aria-label") ?? e.textContent?.trim());
    return { name: n.textContent, lines: Math.round(n.getBoundingClientRect().height / parseFloat(getComputedStyle(n).lineHeight)), cut: n.scrollHeight > n.clientHeight + 1, broken: words, off, sw: document.documentElement.scrollWidth, vw: innerWidth };
  });
  ok(`UI-4b H1 fail case: at ${w} the firm's name has whole words on at most 2 lines, no sideways scroll, every header control on screen`, t.broken.length === 0 && !t.cut && t.lines <= 2 && t.sw <= t.vw && t.off.length === 0, t);
  await p.context().close();
}
// H5 fail cases (break report B3, B4 on a00252d368): with the Sample band shown, the drawer follows the header's bottom when
// the window is resized while it is open; opened by keyboard and then widened past 768, it closes and focus is on a visible
// control, never lost to the page.
{
  const p = await at(390, false);
  await p.locator("header [data-menu-button]").click();
  await p.locator("[data-menu-drawer]").waitFor({ timeout: 5_000 });
  await p.setViewportSize({ width: 740, height: 900 }); await p.waitForTimeout(300);
  const g = await p.evaluate(() => ({ header: Math.round(document.querySelector("header")!.getBoundingClientRect().bottom), drawer: Math.round(document.querySelector<HTMLElement>("[data-menu-drawer]")?.getBoundingClientRect().top ?? -1), scrim: Math.round(document.querySelector<HTMLElement>("[data-menu-scrim]")?.getBoundingClientRect().top ?? -1) }));
  ok("UI-4b H5 fail case: resized while open (390 -> 740), the drawer and scrim still start at the header's bottom", Math.abs(g.drawer - g.header) <= 1 && Math.abs(g.scrim - g.header) <= 1, g);
  await p.context().close();
  const k = await at(390);
  await k.locator("header [data-menu-button]").focus(); await k.keyboard.press("Enter");
  await k.locator("[data-menu-drawer]").waitFor({ timeout: 5_000 });
  await k.setViewportSize({ width: 1024, height: 900 }); await k.waitForTimeout(400);
  const f = await k.evaluate(() => { const a = document.activeElement as HTMLElement | null; const r = a?.getBoundingClientRect(); return { drawer: !!document.querySelector("[data-menu-drawer]"), on: a?.tagName ?? null, body: a === document.body || !a, visible: !!r && r.width > 0 && r.height > 0 }; });
  ok("UI-4b H5 fail case: opened by keyboard then widened to 1024, the drawer closes and focus is on a visible control (not the page body)", !f.drawer && !f.body && f.visible, f);
  await k.context().close();
}
// H7 fail case (CI on 583564a0dc, CORP-HIDE-RETAIL at 390): a tap on "Open menu" straight after a list page loads must stay
// open. The page settles its address with a same-page replace an instant after load; the drawer took that for a move to
// another page and closed. The CPU runs 6x slower here, so the tap lands before the replace, as on a slow phone or runner.
{
  const p = await at(390);
  const cdp = await p.context().newCDPSession(p); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  await p.goto(`${BASE}/cases`, { waitUntil: "commit" });
  const btn = p.locator("header [data-menu-button]"); await btn.waitFor({ timeout: 60_000 }); await btn.click();
  await p.waitForTimeout(3000);
  const kept = { expanded: await btn.getAttribute("aria-expanded"), drawer: await p.locator("[data-menu-drawer]").count(), at: new URL(p.url()).pathname };
  ok("UI-4b H7 fail case: at 390 a tap on Open menu straight after /cases loads keeps the drawer open (a same-page replace is not a move)", kept.expanded === "true" && kept.drawer === 1 && kept.at === "/cases", kept);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  // and an entry for the page already shown still closes it (a link to the current page is a replace in the router)
  if (kept.drawer === 1) {
    await p.locator('[data-menu-drawer] a[href="/cases"]').first().click();
    await p.locator("[data-menu-drawer]").waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
    ok("UI-4b H7: in the drawer, the entry for the page already shown (Cases on /cases) still closes it", (await p.locator("[data-menu-drawer]").count()) === 0 && new URL(p.url()).pathname === "/cases", { drawer: await p.locator("[data-menu-drawer]").count() });
  }
  // review N2 on b6943ef2c5: on Home, with the drawer open, the header's home link (the page already shown) closes it too
  await p.goto(`${BASE}/home`, { waitUntil: "networkidle" }); await p.locator("main h1").first().waitFor({ timeout: 20_000 });
  await p.locator("header [data-menu-button]").click(); await p.locator("[data-menu-drawer]").waitFor({ timeout: 5_000 });
  await p.locator('header a[href="/home"]').first().click();
  await p.locator("[data-menu-drawer]").waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
  ok("UI-4b H7: on Home with the drawer open, the header's home link (the page already shown) closes it", (await p.locator("[data-menu-drawer]").count()) === 0 && new URL(p.url()).pathname === "/home", { drawer: await p.locator("[data-menu-drawer]").count() });
  await p.context().close();
}
unread(0);
// H3's other half: with a logo the header draws it at 32 px and no monogram (only when this copy has a logo to put back).
if (savedLogo) {
  sql(`insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${me.firmId}', '${LOGO_KEY}', '${savedLogo.replace(/'/g, "''")}'::jsonb, 'check:ui4b')`);
  const p = await at(1440);
  await p.locator("header [data-firm-logo]").waitFor({ timeout: 20_000 }).catch(() => undefined);
  const l = await p.evaluate(() => { const i = document.querySelector<HTMLImageElement>("header [data-firm-logo]"); return { logo: i ? { w: i.getBoundingClientRect().width, h: i.getBoundingClientRect().height, loaded: i.complete && i.naturalWidth > 0 } : null, mono: !!document.querySelector("header [data-firm-monogram]") }; });
  ok("UI-4b H3: with a logo the header draws it at 32 px and no monogram", !!l.logo && l.logo.w === 32 && l.logo.h === 32 && l.logo.loaded && !l.mono, l);
  await p.context().close();
} else console.log("note  UI-4b H3 logo case not run: this copy has no logo to put back (the monogram case ran)");
await browser.close();
process.exit(summary() ? 1 : 0);
