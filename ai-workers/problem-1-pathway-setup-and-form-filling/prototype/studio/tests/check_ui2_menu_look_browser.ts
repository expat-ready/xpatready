// UI-2 (UI-SHELL-POLISH, R1.80; concept product/screens/UI-SHELL-POLISH/concept.md §2.1, §3, §8 Done-when, §13 G14, F2;
// P-1086 "Look OK, build them"): the side menu's look, walked as the Sample firm's Owner with recording on (the film's view),
// on an isolated copy (never :4400). Done-when, word for word as the checks below:
//   M1 "14/600 group headers, current group blue": at 1440 every group header of the side menu is 14 px / 600 in the text
//      colour; the group holding the current page is in the link colour with a 6 px dot before it, and only that one;
//      fail: a header measured at 12 px / 500 is caught by the same judge;
//   M2 "16 px icons": every entry has a 16 px icon, muted, the current entry's in the primary colour;
//   M3 "3 px active bar": the current entry carries a 3 px primary bar on the column's left edge, the selected tint and
//      600; entries are 36 px high in a 248 px column; fail: a bar measured 2 px wide is caught;
//   M4 "no Leads pill and no note under the menu": the Leads entry holds its icon and its words only; nothing but the groups'
//      navs (and the demo box when demo is on) sits in the column;
//   M5 (F2) "the menu is sticky": with the page scrolled 600 px the column's top stays under the header;
//   M6 (G14) "hub group labels 14/600": the settings hub's menu beside Team, at 1440, draws its group labels 14 px / 600 and
//      its current section in the selected tint at 600;
//   M7 at 390 (UI-4b, #7786, amends UI-2's "the menu rows keep their look"): no menu rows above the page; the menu is in the
//      drawer the header's "Open menu" opens, drawn as the side column (an icon per entry), with no sideways scroll;
//   M8 axe-core (WCAG 2.0/2.1/2.2 A and AA): 0 serious or critical on Home, Team and Settings at 1440 and 390.
// Sample firm and Sample staff only; US$0, no model call, live AI off. Shots (deviceScaleFactor 1) to SHOTS if set.
//   zsh studio/tools/isolated.sh screens_ui2 4451 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ui2_menu_look_browser.ts 4451
import { createRequire } from "node:module";
import { chromium, type Browser, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4451);
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, OWNER = "representative@sample-firm.example.com";   // the Sample firm's Owner (Sample)
const { ok, summary } = recorder();
const PAGES = [["Home", "/home", "work"], ["Team", "/platform/team", "firm"], ["Settings", "/platform/settings", "firm"], ["Cases", "/cases", "clients"], ["Profile", "/account", "account"]] as const;

async function signedIn(b: Browser, width: number) {
  const c = await b.newContext({ viewport: { width, height: width > 500 ? 900 : 844 }, deviceScaleFactor: 1 });
  await c.addInitScript({ content: "window.__name = (f) => f;" });   // tsx names the helpers inside page.evaluate with __name
  const p = await c.newPage();
  await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
  await p.goto(`${BASE}/home?recording=on`, { waitUntil: "networkidle" });
  return { c, p };
}
async function open(p: Page, path: string) {
  await p.goto(BASE + path, { waitUntil: "networkidle" });
  await p.locator("main h1").first().waitFor({ timeout: 20_000 });
}

/** What M1 to M5 judge, read from the side menu as it is drawn. */
const measure = (p: Page) => p.evaluate(() => {
  const col = document.querySelector<HTMLElement>("[data-staff-menu]")!, cr = col.getBoundingClientRect();
  const probe = document.createElement("span"); document.body.append(probe);
  const colour = (v: string) => { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; };
  const want = { text: colour("--color-text"), link: colour("--color-text-link"), muted: colour("--color-text-muted"), primary: colour("--color-primary") };
  probe.style.backgroundColor = "var(--color-selected, color-mix(in srgb, var(--color-primary) 10%, var(--color-surface-raised)))"; const selected = getComputedStyle(probe).backgroundColor; probe.remove();
  // UI-3a: a group's header is its [data-nav-group-head] (Work's link to Home, or the button that opens and closes a group);
  // an entry is a link in a group's list that is shown (a closed group's list is hidden), never Work's heading link.
  const heads = [...col.querySelectorAll<HTMLElement>("[data-nav-group]")].map((g) => g.querySelector<HTMLElement>("[data-nav-group-head]")!).map((h) => {
    const cs = getComputedStyle(h), dot = getComputedStyle(h, "::before");
    return { group: h.closest("[data-nav-group]")!.getAttribute("data-nav-group"), size: cs.fontSize, weight: cs.fontWeight, color: cs.color, dot: dot.content !== "none" ? { w: dot.width, h: dot.height, bg: dot.backgroundColor } : null };
  });
  const items = [...col.querySelectorAll<HTMLElement>("[data-nav-group] > div:not([hidden]) > a:not([data-nav-group-home])")].map((a) => {
    const cs = getComputedStyle(a), bar = getComputedStyle(a, "::before"), svg = a.querySelector("svg"), r = a.getBoundingClientRect();
    return { to: a.getAttribute("href"), current: a.hasAttribute("aria-current"), h: r.height, left: r.left, weight: cs.fontWeight, bg: cs.backgroundColor, color: cs.color,
      icon: svg ? { w: svg.getBoundingClientRect().width, h: svg.getBoundingClientRect().height, color: getComputedStyle(svg).color } : null,
      bar: bar.content !== "none" ? { w: bar.width, bg: bar.backgroundColor, left: r.left + parseFloat(bar.left) } : null,
      kids: [...a.children].map((k) => k.tagName.toLowerCase()) };
  });
  const strays = [...col.children].filter((k) => k.tagName !== "NAV").map((k) => k.outerHTML.slice(0, 60));
  return { want, selected, w: cr.width, left: cr.left, top: cr.top, heads, items, strays };
});
type M = Awaited<ReturnType<typeof measure>>;
const headsOk = (m: M, here: string) => m.heads.every((h) => h.size === "14px" && h.weight === "600"
  && (h.group === here ? h.color === m.want.link && !!h.dot && h.dot.w === "6px" && h.dot.bg === m.want.primary : h.color === m.want.text && !h.dot));
const iconsOk = (m: M) => m.items.every((i) => i.icon && i.icon.w === 16 && i.icon.h === 16 && i.icon.color === (i.current ? m.want.primary : m.want.muted));
const barOk = (m: M) => m.items.every((i) => i.current
  ? !!i.bar && i.bar.w === "3px" && i.bar.bg === m.want.primary && Math.abs(i.bar.left - m.left) <= 1 && i.bg === m.selected && i.weight === "600" && i.color === m.want.link
  : !i.bar) && m.items.every((i) => i.h === 36) && m.w === 248;

const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
try {
  // ---------------------------------------------------------------------------------------------- 1440: M1 to M6, M8
  {
    const { c, p } = await signedIn(b, 1440);
    for (const [name, path, here] of PAGES) {
      await open(p, path);
      const m = await measure(p);
      ok(`UI-2 M1: ${name} at 1440: group headers 14 px / 600; "${here}" alone blue with a 6 px dot`, headsOk(m, here), m.heads);
      ok(`UI-2 M2: ${name} at 1440: every entry has a 16 px icon, muted, the current one primary`, iconsOk(m), m.items.filter((i) => !i.icon || i.icon.w !== 16).map((i) => i.to));
      ok(`UI-2 M3: ${name} at 1440: current entry has the 3 px bar, the tint and 600; entries 36 px; column 248 px`, barOk(m),
        { w: m.w, cur: m.items.filter((i) => i.current), heights: [...new Set(m.items.map((i) => i.h))] });
      ok(`UI-2 M4: ${name} at 1440: nothing but the groups in the column`, m.strays.length === 0, m.strays);
      if (path === "/home") {
        // Home is the Work heading itself (NAV-HOME-FIX): its heading takes the selected tint; no entry is current.
        ok("UI-2 M3: Home at 1440: no entry is current, the Work heading is", m.items.every((i) => !i.current) && await p.locator('[data-staff-menu] [data-nav-group-home][aria-current="page"]').count() === 1);
        const leads = m.items.find((i) => i.to === "/front-office/leads");
        ok("UI-2 M4: the Leads entry holds its icon and its words, no pill", !!leads && leads.kids.join() === "svg", leads?.kids);
      }
      if (path === "/platform/team") {
        await p.evaluate(() => window.scrollTo(0, 600)); await p.waitForTimeout(200);
        const top = await p.evaluate(() => { const el = document.querySelector<HTMLElement>("[data-staff-menu]")!, r = el.getBoundingClientRect();
          return { menu: r.top, bottom: r.bottom, h: innerHeight, y: scrollY, overflow: getComputedStyle(el).overflowY,
            ws: parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--ws-top")) || 56 }; });
        ok("UI-2 M5 (F2): Team scrolled: the menu stays under the header", top.y > 0 && Math.abs(top.menu - top.ws) <= 1, top);
        // Review Nit 3: and it fits the window and scrolls itself.
        ok("UI-2 M5 (F2): Team scrolled: the menu's foot is the window's foot and it scrolls itself", Math.abs(top.bottom - top.h) <= 1 && top.overflow === "auto", top);
        const foot = async () => { await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(100);
          return p.evaluate(() => ({ bottom: document.querySelector("[data-staff-menu]")!.getBoundingClientRect().bottom, h: innerHeight })); };
        const f900 = await foot();
        ok("UI-2 M5 (F2): Team at the top: the menu's foot is the window's foot", Math.abs(f900.bottom - f900.h) <= 1, f900);
        // Round 2 R2-1: in a window taller than the menu the white column still reaches the window's foot (a full-height column).
        await p.setViewportSize({ width: 1440, height: 1400 }); const f1400 = await foot(); await p.setViewportSize({ width: 1440, height: 900 });
        ok("UI-2 M5 (F2): Team at 1440 x 1400: the column still reaches the window's foot", Math.abs(f1400.bottom - f1400.h) <= 1, f1400);
        await p.evaluate(() => window.scrollTo(0, 0));
        const hub = await p.evaluate(() => [...document.querySelectorAll("[data-settings-menu] [data-settings-group-head]")].map((h) => { const cs = getComputedStyle(h); return `${cs.fontSize}/${cs.fontWeight}`; }));
        ok("UI-2 M6 (G14): the hub's group labels are 14 px / 600", hub.length > 0 && hub.every((x) => x === "14px/600"), hub);
        const cur = await p.evaluate(() => { const a = document.querySelector<HTMLElement>('[data-settings-menu] [aria-current]'); const cs = a && getComputedStyle(a); return cs && { w: cs.fontWeight, bg: cs.backgroundColor }; });
        ok("UI-2 M6 (G14): the hub's current section (Team) is in the selected tint at 600", !!cur && cur.w === "600" && cur.bg === m.selected, cur);
      }
      const axe = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      const bad = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      ok(`UI-2 M8: ${name} at 1440: axe finds 0 serious or critical`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.length}`));
      if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/ui2-${name.toLowerCase()}-1440.png` });
    }
    // Fail cases: the same judges on a measure changed the way a regression would change it.
    await open(p, "/platform/team");
    const m = await measure(p);
    ok("UI-2 M1 fail: a header measured 12 px / 500 is caught", !headsOk({ ...m, heads: m.heads.map((h, i) => i ? h : { ...h, size: "12px", weight: "500" }) }, "firm"));
    ok("UI-2 M1 fail: a second blue group is caught", !headsOk(m, "work"));
    ok("UI-2 M3 fail: a 2 px bar is caught", !barOk({ ...m, items: m.items.map((i) => i.current && i.bar ? { ...i, bar: { ...i.bar, w: "2px" } } : i) }));
    ok("UI-2 M2 fail: an entry with no icon is caught", !iconsOk({ ...m, items: m.items.map((i, k) => k ? i : { ...i, icon: null }) }));
    await c.close();
  }
  // ---------------------------------------------------------------------------------------------- 390: M7, M8
  {
    const { c, p } = await signedIn(b, 390);
    for (const [name, path] of PAGES.slice(0, 3)) {
      await open(p, path);
      const rows = await p.locator("main [data-staff-menu-small]").count();
      await p.locator("header [data-menu-button]").click(); await p.locator("[data-menu-drawer] [data-staff-menu-small]").waitFor({ timeout: 5_000 });
      const small = await p.evaluate(() => { const s = document.querySelector("[data-menu-drawer] [data-staff-menu-small]"); const links = s ? [...s.querySelectorAll("[data-nav-group] > div:not([hidden]) > a:not([data-nav-group-home])")] : []; return { shown: !!s && (s as HTMLElement).offsetParent !== null, links: links.length, icons: links.filter((a) => a.querySelector("svg")).length, sw: document.documentElement.scrollWidth }; });
      await p.locator("header [data-menu-button]").click();
      ok(`UI-2 M7 (UI-4b): ${name} at 390: no menu rows above the page; the drawer's menu has an icon per entry, no sideways scroll`, rows === 0 && small.shown && small.links > 0 && small.icons === small.links && small.sw === 390, { rows, ...small });
      const axe = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      const bad = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      ok(`UI-2 M8: ${name} at 390: axe finds 0 serious or critical`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.length}`));
      if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/ui2-${name.toLowerCase()}-390.png` });
    }
    await c.close();
  }
} finally { await b.close(); }
process.exit(summary() ? 1 : 0);
