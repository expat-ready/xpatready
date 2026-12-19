// UI-1b (UI-SHELL-POLISH, R1.80; concept product/screens/UI-SHELL-POLISH/concept.md §2.3, §3 "Chrome above title", §8 row
// UI-1b, §9 Q3, §13 G8; P-1079, P-1107; Carbon breadcrumb [C3]): the crumbs and Back sit above the page's title, the
// separate "where am I" band is gone. Done-when, word for word as the checks below:
//   C1 "crumbs list parents only": the pure rule (parentsOf) drops the page itself, a menu group and a link to this very
//      address; a combination's levels (each a link) stay; fail: the page's own crumb kept is caught;
//   C2 "the where-line is gone": no full-width band above the page: the crumb row starts at the title's left edge, has no
//      border or fill of its own, and the title starts within 64 px of the header's foot (was 24 + 37 + 20 = 81+);
//   C3 "crumbs and Back sit above the title": on a case page "Back" and "Cases" sit above the title, 12 px over it, and the
//      trail never ends with the title's own words; on a client page "Clients"; on a settings section ("Team", the
//      scaffold) "Settings", 12 px above the title, the page's actions level with the title (mockup case-1440);
//      Plan and billing (not on the scaffold yet) "Settings" 12 px over its title, below the phone's menu rows (review I2); a
//      combination page's trail never ends with its title's words (review I3);
//   C4 "none on top-level pages": Home, Leads, Cases and Clients (the firm's Owner) and a Studio top page draw no trail;
//   C5 Back goes one level up (the case page's Back opens Cases);
//   C6 axe-core (WCAG 2.2 A and AA): 0 serious or critical on the case page and Team at each width.
// Each at 1440 and 390 px. Sample firm, Sample people only; US$0, no model call, live AI off. Shots to SHOTS if set.
//   zsh studio/tools/isolated.sh screens_ui1b 4451 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ui1b_crumbs_browser.ts 4451
import { createRequire } from "node:module";
import { chromium, type Browser, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs";
import { MENU_GROUPS, parentsOf } from "../web/src/components/where.ts";
import { NAV_GROUPS } from "../web/src/modules/platform/nav-config.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const { readCrumbs, goBack } = shell;

const PORT = Number(process.argv[2] ?? 4451);
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, OWNER = "representative@sample-firm.example.com";   // the Sample firm's Owner (Sample)
const { ok, summary } = recorder();

// ------------------------------------------------------------------------------------------------------ C1, the rule
ok("UI-1b C1: where.ts's menu group words are the staff menu's (nav-config.ts NAV_GROUPS), so a group is never drawn as a parent",
  JSON.stringify([...MENU_GROUPS].sort()) === JSON.stringify(NAV_GROUPS.map((g) => g.label).sort()), { where: [...MENU_GROUPS], nav: NAV_GROUPS.map((g) => g.label) });
const caseTrail = [{ label: "Cases", to: "/cases" }, { label: "C-2026-00004" }];
ok("UI-1b C1 pass: a case's trail keeps its parent (Cases), not the case itself", JSON.stringify(parentsOf(caseTrail, "/cases/x").map((c) => c.label)) === '["Cases"]');
ok("UI-1b C1 pass: Home's trail (Work › Home) and Leads' (Sales › Leads, Sales linking to this address) draw nothing",
  parentsOf([{ label: "Work", to: "/home" }, { label: "Home" }], "/home").length === 0 && parentsOf([{ label: "Sales", to: "/front-office/leads" }, { label: "Leads" }], "/front-office/leads").length === 0);
ok("UI-1b C1 pass: Cases under its menu group (Clients and cases › Cases) and a Studio group (Shared library › Fields) draw nothing",
  parentsOf([{ label: "Clients and cases", to: "/clients" }, { label: "Cases" }], "/cases").length === 0 && parentsOf([{ label: "Shared library" }, { label: "Fields" }], "/library/fields").length === 0);
ok("UI-1b C1 pass: a settings section keeps Settings; a deeper page keeps both parents (Settings › Advanced)",
  JSON.stringify(parentsOf([{ label: "Settings", to: "/platform/settings" }, { label: "Advanced", to: "/platform/advanced" }, { label: "Timings" }], "/platform/advanced/timings").map((c) => c.label)) === '["Settings","Advanced"]');
ok("UI-1b C1 pass: a lead's trail (Sales › Leads › the lead) shows \"Leads\" (Sales is the area's name); Pipeline (Sales › Pipeline) none",
  JSON.stringify(parentsOf([{ label: "Sales", to: "/front-office/leads" }, { label: "Leads", to: "/front-office/leads" }, { label: "Avery Sample" }], "/front-office/leads/1").map((c) => c.label)) === '["Leads"]'
  && parentsOf([{ label: "Sales", to: "/front-office/leads" }, { label: "Pipeline" }], "/front-office/pipeline").length === 0);
const levels = [{ label: "Content", to: "/content" }, { label: "Temporary residence", to: "/content?p=1" }, { label: "Visitor visa", to: "/content?p=2" }];
ok("UI-1b C1 pass: a combination's levels all link, so each is a parent and stays", parentsOf(levels, "/c/1").length === 3);
ok("UI-1b C1 pass (review I3): the last level with the title's own words is the page, so it goes; fail: another title keeps it",
  JSON.stringify(parentsOf(levels, "/c/1", undefined, "Visitor visa").map((c) => c.label)) === '["Content","Temporary residence"]' && parentsOf(levels, "/c/1", undefined, "Transit visa").length === 3);
ok("UI-1b C1 pass: two levels opening the same list both stay (a combination opened from the list: Content and Retail open it); fail: dropping one",
  JSON.stringify(parentsOf([{ label: "Content", to: "/content?f=all&sel=v" }, { label: "Retail", to: "/content?f=all&sel=v" }, { label: "Visitors", to: "/content?prog=v" }], "/c/1", undefined, "Visitor visa").map((c) => c.label)) === '["Content","Retail","Visitors"]');
// The fail side: the old trail (everything, the page itself last) is exactly what the rule must not give.
ok("UI-1b C1 fail: the old trail, which ended with the page itself, is not what the rule gives", JSON.stringify(parentsOf(caseTrail, "/cases/x")) !== JSON.stringify(caseTrail));

// ------------------------------------------------------------------------------------------------------ the walk
async function ownerAt(b: Browser, width: number) {
  const c = await b.newContext({ viewport: { width, height: width > 500 ? 900 : 844 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  const p = await c.newPage();
  await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 30_000 });
  await p.goto(`${BASE}/home?recording=on`, { waitUntil: "networkidle" });
  return { c, p };
}
async function open(p: Page, path: string) {
  await p.goto(BASE + path, { waitUntil: "networkidle" });
  await p.locator("main h1").first().waitFor({ timeout: 30_000 });
  await p.waitForFunction(() => !document.querySelector('[aria-busy="true"]') && !document.querySelector("main .animate-spin"), null, { timeout: 30_000 }).catch(() => {});
  await p.waitForTimeout(300);
}
/** Where the row, the title and the header sit, read as drawn. */
const geometry = (p: Page) => p.evaluate(() => {
  const h1 = document.querySelector("main h1")!, row = document.querySelector("[data-page-crumbs]");
  // UI-10 (#7779): a record shows its tab row under the header even alone (1440); C2's "header's foot" is then the row's foot.
  const strip = [...document.querySelectorAll("[data-workspace-strip]")].find((e) => e.getBoundingClientRect().height > 0);
  const head = strip && strip.getBoundingClientRect().bottom > document.querySelector("body header")!.getBoundingClientRect().bottom ? strip : document.querySelector("body header")!;
  const rs = row ? getComputedStyle(row) : null;
  const acts = document.querySelector("[data-page-scaffold] [data-page-actions]");
  return { h1: h1.getBoundingClientRect().toJSON(), row: row ? row.getBoundingClientRect().toJSON() : null, head: head.getBoundingClientRect().toJSON(), title: (h1 as HTMLElement).innerText.trim(),
    rowBorder: rs ? rs.borderBottomWidth : null, rowFill: rs ? rs.backgroundColor : null, acts: acts ? acts.getBoundingClientRect().toJSON() : null,
    bands: document.querySelectorAll("main > [data-where]:not([data-page-crumbs])").length };
});
const plain = (bg: string | null) => !bg || bg === "rgba(0, 0, 0, 0)" || bg === "transparent";

async function aCase(p: Page) {
  const api = async (path: string, init: { method?: string; data?: unknown; actor?: string } = {}) => {
    const r = await p.request.fetch(`${BASE}/api${path}`, { method: init.method ?? "GET", headers: { "x-actor": init.actor ?? "user-A", "content-type": "application/json" }, ...(init.data ? { data: init.data } : {}), timeout: 600_000 });
    try { return await r.json(); } catch { return null; }
  };
  let first = (await api("/runtime/cases", { actor: "user-O" }))?.cases?.[0];
  if (!first) { await api("/demo/load", { method: "POST", data: { sample: "configured" } }); first = (await api("/runtime/cases", { actor: "user-O" }))?.cases?.[0]; }
  return { caseId: first?.id as string | undefined };
}

const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
try {
  for (const width of [1440, 390]) {
    const W = `${width}`;
    // ---------------------------------------------------------------- the case officer: a case page and a client page
    {
      const c = await b.newContext({ viewport: { width, height: width > 500 ? 900 : 844 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
      const p = await c.newPage();
      await p.goto(`${BASE}/inbox?recording=on`);
      const { caseId } = await aCase(p);
      ok(`UI-1b setup ${W}: a case to open (the configured checkpoint)`, !!caseId, { caseId });
      await p.evaluate(() => localStorage.setItem("xr-actor", "user-O"));
      await open(p, `/cases/${caseId}`);
      const g = await geometry(p), crumbs = await readCrumbs(p);
      ok(`UI-1b C2 ${W} case: no band: the row starts at the title's edge, no border, no fill`, !!g.row && Math.abs(g.row.left - g.h1.left) <= 1 && g.rowBorder === "0px" && plain(g.rowFill) && g.bands === 0, g);
      ok(`UI-1b C2 ${W} case: the title starts within 64 px of the header's foot`, g.h1.top - g.head.bottom <= 64, { gap: g.h1.top - g.head.bottom });
      ok(`UI-1b C3 ${W} case: Back and "Cases" above the title, 12 px over it`, crumbs.back === "Back: Cases" && JSON.stringify(crumbs.crumbs) === '["Cases"]' && !!g.row && Math.abs(g.h1.top - g.row.bottom - 12) <= 1, { crumbs, gap: g.row ? g.h1.top - g.row.bottom : null });
      ok(`UI-1b C3 ${W} case: the trail never ends with the title's own words`, !crumbs.crumbs.includes(g.title) && !crumbs.crumbs.some((x) => /^C-\d{4}-/.test(x)), { crumbs: crumbs.crumbs, title: g.title });
      if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/ui1b-case-${W}.png` });
      const axe = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      const bad = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      ok(`UI-1b C6 ${W} case: axe finds 0 serious or critical`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.length}`));
      await goBack(p); await p.waitForURL(/\/cases$/, { timeout: 15_000 }).catch(() => {});
      ok(`UI-1b C5 ${W}: the case page's Back opens Cases`, new URL(p.url()).pathname === "/cases", p.url());
      // A combination page (the configuration author): its levels above the title, never the title's own words (review I3).
      await p.evaluate(() => localStorage.setItem("xr-actor", "user-A"));
      const cat = await (await p.request.get(`${BASE}/api/catalogue`, { headers: { "x-actor": "user-A" } })).json().catch(() => null) as { rows?: { combinationId?: string }[] } | null;
      const combo = cat?.rows?.find((r) => r.combinationId)?.combinationId ?? null;
      if (combo) {
        await open(p, `/c/${combo}`);
        await p.locator('main nav[aria-label="Path"] [data-place]').first().waitFor({ timeout: 15_000 }).catch(() => {});
        const k = await readCrumbs(p), t = (k.title ?? "").split("\n")[0].trim();
        ok(`UI-1b C3 ${W} combination: its levels above the title, the trail never ends with the title's words`, k.crumbs[0] === "Content" && k.crumbs.length >= 2 && k.crumbs.at(-1) !== t && !!t, { crumbs: k.crumbs, t });
      } else ok(`UI-1b setup ${W}: a combination to open`, false, combo);
      // A Studio top page (the configuration author): Back to Content, no trail.
      await p.evaluate(() => localStorage.setItem("xr-actor", "user-A"));
      await open(p, "/structure");
      const s = await readCrumbs(p);
      ok(`UI-1b C4 ${W} Studio top page: no trail, Back to Content`, s.crumbs.length === 0 && s.back === "Back: Content", s);
      await c.close();
    }
    // ---------------------------------------------------------------- the firm's Owner: top-level pages and a settings section
    {
      const { c, p } = await ownerAt(b, width);
      for (const path of ["/home", "/front-office/leads", "/cases", "/clients"]) {
        await open(p, path);
        const k = await readCrumbs(p);
        ok(`UI-1b C4 ${W} ${path}: a top-level page draws no trail`, k.crumbs.length === 0 && (await p.locator('main nav[aria-label="Path"]').count()) === 0, k);
        if (process.env.SHOTS && path === "/home") await p.screenshot({ path: `${process.env.SHOTS}/ui1b-home-${W}.png` });
      }
      // A client page: the first client the Owner's list links to.
      await open(p, "/clients");
      const href = await p.locator('main a[href^="/clients/"]').first().getAttribute("href", { timeout: 10_000 }).catch(() => null);
      ok(`UI-1b setup ${W}: a client to open`, !!href, href);
      if (href) {
        await open(p, href);
        const k = await readCrumbs(p), t = (await p.locator("main h1").first().innerText()).trim();
        ok(`UI-1b C3 ${W} client: "Clients" above the title, never the client's own name`, JSON.stringify(k.crumbs) === '["Clients"]' && !k.crumbs.includes(t), { crumbs: k.crumbs, t });
        if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/ui1b-client-${W}.png` });
      }
      // Plan and billing, not on the scaffold yet: "Settings" sits 12 px over its title at every width (review I2); below 768 px
      // it is under the header with no menu rows above the page (UI-4b: the menu is in the phone drawer, closed here).
      await open(p, "/settings/billing");
      { const g = await geometry(p), k = await readCrumbs(p);
        const menuFoot = await p.locator("[data-staff-menu-small]").first().evaluate((e) => e.getClientRects().length ? e.getBoundingClientRect().bottom : null).catch(() => null);
        // UI-10 (#7779): the client's tab row draws under the header while a settings page shows; the page starts at its foot.
        const headFoot = await p.evaluate(() => Math.max(document.querySelector("body header")!.getBoundingClientRect().bottom,
          ...[...document.querySelectorAll("[data-workspace-strip]")].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0).map((r) => r.bottom)));
        ok(`UI-1b C3 ${W} Plan and billing: "Settings" 12 px above the title${width < 768 ? ", under the header with no menu rows above the page (UI-4b)" : ""}`, JSON.stringify(k.crumbs) === '["Settings"]' && !!g.row && Math.abs(g.h1.top - g.row.bottom - 12) <= 1
          && Math.abs(g.row.left - g.h1.left) <= 1 && (width < 768 ? menuFoot === null && g.row.top >= headFoot && g.row.top - headFoot <= 24 : menuFoot === null || g.row.top >= menuFoot), { k: k.crumbs, row: g.row, h1: g.h1.top, menuFoot, headFoot });
        if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/ui1b-billing-${W}.png` }); }
      await open(p, "/platform/team");
      const g = await geometry(p), k = await readCrumbs(p);
      ok(`UI-1b C3 ${W} Team: "Settings" in the page header, 12 px above the title`, JSON.stringify(k.crumbs) === '["Settings"]' && !!g.row && Math.abs(g.h1.top - g.row.bottom - 12) <= 1
        && (await p.locator("[data-page-scaffold] [data-page-crumbs]").count()) === 1 && (await p.locator("[data-page-crumbs]").count()) === 1, { k, g });
      if (width > 768) ok(`UI-1b C3 ${W} Team: the page's actions sit level with the title, not the crumbs`, !!g.acts && g.acts.top >= g.h1.top - 1, { acts: g.acts?.top, h1: g.h1.top });
      const axe = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      const bad = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      ok(`UI-1b C6 ${W} Team: axe finds 0 serious or critical`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.length}`));
      if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/ui1b-team-${W}.png` });
      await c.close();
    }
  }
} finally { await b.close(); }
process.exit(summary() ? 1 : 0);   // summary() returns the number of failures
