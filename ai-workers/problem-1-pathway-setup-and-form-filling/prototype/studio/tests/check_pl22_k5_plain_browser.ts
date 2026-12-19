// PL22-K5-PLAIN (QA-1120, QA-1121; P-1012; EXPERIENCE §5 and §2.10, BIC-14, BIC-19): the case home shows no decision
// codes to the officer, and every icon-only button on it has a tooltip that opens on hover and on keyboard focus.
// As Case officer on the configured checkpoint's family case (SAMPLE-VV-FAMILY-1): (1) 0 matches of /\bP-\d{2,4}\b/ in
// the visible text of the page's main, Ready to file and Submission to IRCC included (main 00ed1d811: 49, on 25 lines);
// (2) each visible icon-only control reachable by Tab (no letter or digit in its text) shows its own tooltip (role=tooltip,
// named by its aria-describedby) on hover and again on focus (main: 18 "Actions for …" menus and 3 "Help: …" buttons with none, or a bare title only);
// (3) each of those is at least 24×24 px (main: "What a release is" 14×14); (4) axe-core WCAG 2.2 A/AA: 0 violations at
// 1440, 1024 and 375 px. Mutation line in the PR: put "(P-242, P-411)" back in engine/runtime/readiness.ts's
// missing-facts words, or unwrap one menu's Tip, and this check fails. Loads the configured checkpoint when the copy has
// no case (about 3 minutes). No model call (US$0).
//   zsh studio/tools/isolated.sh screens_k5p 4588 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_pl22_k5_plain_browser.ts 4588 xr_studio_screens_k5p
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh screens_k5p 4588 stop)
import { createRequire } from "node:module";
import { request } from "node:http";
import { chromium, type Locator, type Page } from "playwright";
import { PORT, call } from "../acceptance/lib/m3.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const BASE = `http://localhost:${PORT}`;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 700)}` : ""}`); };

const post = (path: string, body: unknown) => new Promise<{ status: number }>((done) => {
  const data = JSON.stringify(body);
  const rq = request({ host: "127.0.0.1", port: PORT, path: `/api${path}`, method: "POST", timeout: 1_200_000, headers: { "content-type": "application/json", "x-actor": "user-A", "content-length": Buffer.byteLength(data) } }, (r) => { r.resume(); r.on("end", () => done({ status: r.statusCode ?? 0 })); });
  rq.on("timeout", () => rq.destroy(new Error("no answer in 20 minutes"))); rq.on("error", () => done({ status: 0 })); rq.end(data);
});
let cases = (await call("GET", "/runtime/cases")).body?.cases ?? [];
if (!cases.some((c: { reference: string }) => c.reference === "SAMPLE-VV-FAMILY-1")) {
  const r = await post("/demo/reset", { confirm: "RESET" }), l = r.status < 300 ? await post("/demo/load", { sample: "configured" }) : r;
  if (l.status >= 300) { console.log(`STOP  the configured checkpoint did not load: ${l.status}`); process.exit(2); }
  cases = (await call("GET", "/runtime/cases")).body?.cases ?? [];
}
const c = cases.find((x: { reference: string }) => x.reference === "SAMPLE-VV-FAMILY-1");
ok("setup: the configured checkpoint's family case (SAMPLE-VV-FAMILY-1) is on the copy", !!c, cases.map((x: { reference: string }) => x.reference));
if (!c) process.exit(1);
const id: string = c.id;

const b = await chromium.launch(launchLib.launchOptions({ headless: true }));
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(() => { localStorage.setItem("xr-actor", "user-O"); });
const p = await ctx.newPage(); const errs: string[] = [];
p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|status of 4\d\d/.test(m.text())) errs.push(m.text()); });
// UI-9: the case page is one tab at a time (/cases/:id/<tab>). A tab is whole once its panel is shown and its skeletons are gone;
// the readiness lines (Ready to file) sit on Forms and the filings' fee basis (Submission to IRCC) on Submission and fees.
const TABS = [["overview", ""], ["people", "/people"], ["documents", "/documents"], ["forms", "/forms"], ["review", "/findings"], ["submission", "/submission"], ["notes", "/notes"]] as const;
const settle = async (pg: Page, tab = "overview") => {
  await pg.locator("[data-case-details]").waitFor({ timeout: 60_000 });
  await pg.locator(`[data-case-tab-panel=${tab}]:not([hidden])`).waitFor({ timeout: 60_000 });
  if (tab === "forms") await pg.getByText(/missing or not confirmed/).first().waitFor({ timeout: 60_000 });
  if (tab === "submission") await pg.getByText(/Paying is not built/).first().waitFor({ timeout: 60_000 });
  await pg.waitForTimeout(400);
  await pg.locator("main [data-slot=skeleton]").first().waitFor({ state: "detached", timeout: 30_000 }).catch(() => {});
};
// #7732 (CI part 5, d6ebb4f605): axe judges the page from its top, as check_c95 (NIGHTLY 50412764114), UI-1b (check_c44) and BK-3
// (check_forms_s4) do. Left where the icon pass scrolled it (scrollY 423 at 1440), the case's tab row (y 62-106) sat under the sticky
// header and open-items row (y 0-101, #7779): axe "target-size: partially obscured, 88.5 x 5.7 px" on the selected tab. Which control
// straddles the bars' edge depends on the scroll position (at scrollY 60 it is the breadcrumb's links), not on its size; at the top
// and at scrollY 120 and 200 nothing does, and a tab focused by keyboard scrolls fully into view (scroll-padding: --ws-top + 16 px).
const axe = async (pg: Page, name: string) => { await pg.evaluate(() => window.scrollTo(0, 0)); await pg.waitForTimeout(150); const v = (await new AxeBuilder({ page: pg }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations;
  ok(`K5-PLAIN axe: ${name}: 0 WCAG 2.2 A/AA violations on the case page`, v.length === 0, v.map((x) => `${x.id} ${x.impact} (${x.nodes.length}): ${x.nodes[0]?.target}`)); };

// (1) No decision code in the visible text of main (QA-1120), on every tab.
const codesNow = () => p.evaluate(() => { const out: string[] = []; const tw = document.createTreeWalker(document.querySelector("main")!, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) { const t = tw.currentNode.textContent ?? "", e = tw.currentNode.parentElement; if (e && e.getClientRects().length && /\bP-\d{2,4}\b/.test(t)) out.push(t.trim().slice(0, 160)); } return out; });
// (2) and (3) Every visible icon-only control a person can reach by Tab (a button, a link, or any element with tabindex 0,
// such as the Role ⓘ, review I-1): its own tooltip on hover and on focus; a target of at least 24×24 px (QA-1121).
// Details opened first, so the controls inside it are measured too (break report M1: its ⓘ was 14×14).
// Review N-2: the tip must be this control's own: Radix names the open content in the trigger's aria-describedby.
const tipOf = async (el: Locator) => { for (let t = 0; t < 25; t++) { const words = await el.evaluate((e) => { const id = e.getAttribute("aria-describedby"); const d = id ? document.getElementById(id) : null; return d?.closest("[role=tooltip]") || d?.getAttribute("role") === "tooltip" ? (d.textContent ?? "").trim() : ""; }); if (words) return words; await p.waitForTimeout(100); } return ""; };
const tipShows = async (el: Locator) => (await tipOf(el)).length > 0;
const away = async () => { await p.keyboard.press("Escape"); await p.mouse.move(2, 2); await p.locator("[role=tooltip]").first().waitFor({ state: "detached", timeout: 2_500 }).catch(() => {}); };
const codes: string[] = [], noHover: string[] = [], noFocus: string[] = [], small: string[] = [];
let lines = 0, paying = 0, n = 0, unique = 0; // unique (review nit): the header's icons counted once, each tab's own once
for (const [tab, slug] of TABS) {
  await p.goto(`${BASE}/cases/${id}${slug}`); await settle(p, tab);
  codes.push(...(await codesNow()).map((t) => `${tab}: ${t}`));
  if (tab === "forms") lines = await p.getByText(/missing or not confirmed/).count();
  if (tab === "submission") paying = await p.getByText(/Paying is not built/).count();
  if ((await p.locator("[data-case-details]").getAttribute("data-case-details")) !== "open") { await p.locator("[data-case-details] > summary").click(); await p.waitForTimeout(300); }
  ok(`K5-PLAIN setup (${tab}): Details is open for the icon pass`, (await p.locator("[data-case-details]").getAttribute("data-case-details")) === "open");
  const icons = p.locator("main :is(button, a[href], [tabindex='0']):visible").filter({ hasNotText: /[\p{L}\p{N}]/u });
  const k = await icons.count(); n += k;
  const inPanel = await icons.evaluateAll((xs) => xs.filter((e) => !!e.closest("[data-case-tab-panel]")).length);
  unique += tab === "overview" ? k : inPanel;
  for (let i = 0; i < k; i++) {
    const el = icons.nth(i); const name = `${tab}: ${(await el.getAttribute("aria-label")) ?? `(button ${i})`}`;
    await el.scrollIntoViewIfNeeded(); const box = await el.boundingBox();
    if (!box || box.width < 24 || box.height < 24) small.push(`${name} ${box ? `${Math.round(box.width)}×${Math.round(box.height)}` : "no box"}`);
    await away(); await el.hover(); if (!(await tipShows(el))) noHover.push(name);
    await away(); await p.locator("h1").focus().catch(() => {}); await el.focus(); if (!(await tipShows(el))) noFocus.push(name);
    await away(); await el.blur().catch(() => {});
  }
  await axe(p, `1440 px, ${tab} tab`);
}
ok("K5-PLAIN setup: Ready to file's missing-facts lines (Forms tab) and Submission to IRCC's fee basis (Submission and fees tab) are there (the words checked are there)", lines >= 10 && paying >= 1, { lines, paying });
ok("K5-PLAIN fail-guard (QA-1120): 0 decision codes (P-nnn) in the visible text of any case tab (main 00ed1d811: 25 lines)", codes.length === 0, codes);
await p.goto(`${BASE}/cases/${id}/forms`); await settle(p, "forms");
ok("K5-PLAIN pass: the missing-facts line keeps its plain meaning (fills the form at once; confirmed before filing)", (await p.getByText(/An answer fills the form as soon as it is given; each is confirmed before filing\./).count()) >= 1);
await p.goto(`${BASE}/cases/${id}/submission`); await settle(p, "submission");
ok("K5-PLAIN pass: the fee basis still says it is Sample until the immigration expert confirms", (await p.getByText(/Sample until the immigration expert confirms\./).count()) >= 1);
ok("K5-PLAIN setup: the case tabs have their icon-only controls (18 Actions menus, the help ?s, What a release is, the Role and Principal applicant ⓘ), the header's counted once", unique >= 18, { unique, walked: n });
ok(`K5-PLAIN fail-guard (QA-1121): each of the ${n} icon-only controls shows its own tooltip on hover`, n > 0 && noHover.length === 0, noHover);
ok(`K5-PLAIN fail-guard (QA-1121, BIC-14): each of the ${n} icon-only controls shows its own tooltip on keyboard focus (a bare title fails here)`, n > 0 && noFocus.length === 0, noFocus);
ok("K5-PLAIN fail-guard (QA-1121): each icon-only control is at least 24×24 px (What a release is was 14×14, the Role ⓘ 12×12)", small.length === 0, small);

// The person menus are on the People tab (UI-9).
await p.goto(`${BASE}/cases/${id}/people`); await settle(p, "people");
// A menu still opens from its button with the tip on it, and the tip names the menu.
const menu = p.locator("[data-person-menu]").first();
await menu.focus(); const tip = await tipOf(menu);
ok("K5-PLAIN pass: a person's menu button's tooltip names it (\"Actions for <person>\")", tip.startsWith("Actions for ") && tip.includes(((await menu.getAttribute("aria-label")) ?? "").replace("Actions for ", "")), tip);
await p.keyboard.press("Enter"); await p.locator("[role=menu]").first().waitFor({ timeout: 5_000 }).catch(() => {});
ok("K5-PLAIN pass: Enter on the menu button still opens its menu", (await p.locator("[role=menu]").count()) >= 1);
await p.keyboard.press("Escape");

// Break report m5 (review R2-I1): another button's hover tip never draws over an open menu. Person 1's menu covers person
// 2's button, so the hover goes to person 3's; the line first proves that tip opened and overlaps the menu's box (else it
// could not fail), then samples the overlap: every point must hit the menu.
const m0 = p.locator("[data-person-menu]").nth(0), m2 = p.locator("[data-person-menu]").nth(2);
await away(); await m0.focus(); await p.keyboard.press("Enter"); await p.locator("[role=menu]").first().waitFor({ timeout: 5_000 });
await m2.hover({ force: true }); await p.locator("[data-slot=tooltip-content]").first().waitFor({ state: "visible", timeout: 3_000 });
const over = await p.evaluate(() => { const m = document.querySelector("[role=menu]"), t = document.querySelector("[data-slot=tooltip-content]"); if (!m || !t) return { overlap: false, hits: [m ? "no tip" : "no menu"] };
  const a = m.getBoundingClientRect(), b = t.getBoundingClientRect(), l = Math.max(a.left, b.left), r = Math.min(a.right, b.right), tp = Math.max(a.top, b.top), bt = Math.min(a.bottom, b.bottom);
  if (r - l < 2 || bt - tp < 2) return { overlap: false, hits: [] as string[] }; const hits: string[] = [];
  for (const fx of [0.1, 0.5, 0.9]) for (const fy of [0.1, 0.5, 0.9]) { const x = l + (r - l) * fx, y = tp + (bt - tp) * fy, top = document.elementFromPoint(x, y); if (top && !m.contains(top)) hits.push(`${Math.round(x)},${Math.round(y)}: ${top.closest("[data-slot=tooltip-content]") ? "the tip" : top.tagName}`); }
  return { overlap: true, hits }; });
ok("K5-PLAIN setup (review R2-I1): with person 1's menu open, person 3's hover tip opens and overlaps the menu's box", over.overlap, over);
ok("K5-PLAIN fail-guard (break m5): where they overlap, the open menu is on top (the tip never covers it)", over.overlap && over.hits.length === 0, over.hits);
await p.keyboard.press("Escape"); await away();

// Review I2: every tab at 1024 and 375, as main's one page covered every panel at both widths.
for (const [w, h, tab, slug] of [1024, 375].flatMap((w) => TABS.map(([t, sl]) => [w, 800, t, sl] as const))) {
  await p.setViewportSize({ width: w, height: h }); await p.goto(`${BASE}/cases/${id}${slug}`); await settle(p, tab); await axe(p, `${w} px, ${tab} tab`);
  // Review R2-I2: a size-6 icon in a wrapping flex header shrank to 14 px wide at 375; every icon-only control, every width.
  if ((await p.locator("[data-case-details]").getAttribute("data-case-details")) !== "open") { await p.locator("[data-case-details] > summary").click(); await p.waitForTimeout(300); }
  const tiny = await p.locator("main :is(button, a[href], [tabindex='0']):visible").filter({ hasNotText: /[\p{L}\p{N}]/u }).evaluateAll((xs) => xs.map((e) => { const r = e.getBoundingClientRect(); return { n: e.getAttribute("aria-label") ?? e.tagName, w: r.width, h: r.height }; }).filter((x) => x.w < 23.5 || x.h < 23.5).map((x) => `${x.n.slice(0, 50)} ${Math.round(x.w)}×${Math.round(x.h)}`));
  ok(`K5-PLAIN fail-guard (review R2-I2): ${w} px, ${tab} tab: each icon-only control is at least 24×24 px`, tiny.length === 0, tiny);
}
ok("K5-PLAIN: no page error or console error during the walk", errs.length === 0, errs.slice(0, 3));
await b.close();
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
