// QA-1303 (film path; PRODUCT §4, P-926, Lead 4's answer on #7276 option (a)): the set-up module has one name on screen,
// "Content": its menu item, home heading, tab titles, place line and Back links say "Content", never "Immigration
// programs"; and the firm's case pages do not link firm staff to it (only a Studio person sees "Content →").
// Walked in a real browser at 1440 and 390 px; axe (WCAG 2.2 AA) on the home page. US$0.
//   zsh studio/tools/isolated.sh screens_c1303 4462 start && node studio/tests/check_qa1303_content_one_name_browser.cjs 4462 xr_studio_screens_c1303
const path = require("node:path"); const fs = require("node:fs"); const { execFileSync } = require("node:child_process");
const { chromium } = require("../node_modules/playwright");
const AxeBuilder = require("../node_modules/@axe-core/playwright").default;
const { whereLine, backLink, otherAreaLink } = require("./lib/shell.cjs"); // UI-SHELL-TESTS: the shell's moving parts, read in one place
const PORT = Number(process.argv[2] ?? 4462), DB = process.argv[3] ?? "xr_studio_screens_c1303";
const BASE = `http://localhost:${PORT}`;
const ROOT = path.resolve(__dirname, "..", "..", "..");
const SHOTS = path.join(ROOT, "product", "screens", "QA-1303", "screenshots"); fs.mkdirSync(SHOTS, { recursive: true });
const OLD = /Immigration programs/i;
const sql = (q) => execFileSync("/opt/homebrew/opt/postgresql@18/bin/psql", [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim();
let fail = 0, pass = 0;
const step = (name, ok, detail) => { if (ok) pass++; else fail++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${typeof detail === "string" ? detail.slice(0, 240) : JSON.stringify(detail).slice(0, 240)}` : ""}`); };

(async () => {
  const b = await chromium.launch(require("../acceptance/lib/launch-options.cjs").chromiumOptions({ headless: true }));
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  const p = await ctx.newPage(); const errs = [];
  p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|status of 4\d\d/.test(m.text())) errs.push(m.text()); });
  const api = async (pth, init = {}) => { const r = await p.request.fetch(`${BASE}/api${pth}`, { method: init.method ?? "GET", headers: { "x-actor": init.actor ?? "user-A", "content-type": "application/json" }, data: init.data, timeout: 240_000 }); return { status: r.status(), body: await r.json().catch(() => null) }; };
  const as = async (actor) => { await p.goto(`${BASE}/inbox`); await p.evaluate((a) => { try { localStorage.setItem("xr-actor", a); } catch { /* ignore */ } }, actor); };
  await p.goto(BASE);
  if (!(await api("/demo/status")).body?.loaded) step("setup: the configured sample loads", (await api("/demo/load", { method: "POST", data: { sample: "configured" } })).status < 300);
  const vv = sql("select id from combination where combination_key='vv.single'");
  const caseId = (await api("/runtime/cases", { actor: "user-O" })).body?.cases?.[0]?.id;
  step("setup: a Visitor visa combination and a case to open", !!vv && !!caseId, { vv, caseId });
  /** Every word the page shows: the tab, the text, and hover tips and names (title, aria-label). */
  const words = () => p.evaluate(() => `${document.title}\n${document.body.innerText}\n${[...document.querySelectorAll("[title], [aria-label]")].map((e) => `${e.getAttribute("title") ?? ""} ${e.getAttribute("aria-label") ?? ""}`).join("\n")}`);
  const settle = async () => { await whereLine(p).first().waitFor({ timeout: 30000 }); await p.waitForFunction(() => !document.querySelector('[aria-busy="true"]') && (document.querySelector("main")?.innerText.trim().length ?? 0) > 20, null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(300); };
  const PAGES = ["/content", `/c/${vv}/overview`, `/c/${vv}/forms`, "/structure", "/review", "/ai", "/release", "/releases", "/library/forms", "/library/no-such-page"];

  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: width > 600 ? 900 : 844 });
    await as("user-A");
    // ------------------------------------------------------------ home: heading, menu item, tab, place line
    await p.goto(`${BASE}/content`); await settle();
    const h1 = (await p.locator("main h1").first().innerText()).trim();
    step(`${width} px: the home's heading is "Content"`, h1 === "Content", h1);
    step(`${width} px: the tab reads "ExpatReady · Content" on the home`, await p.title() === "ExpatReady · Content", await p.title());
    // UI-1b: Content's home is its area's first page: no crumbs (parents only), the place itself is named "Content".
    const place = await p.locator("main[data-place-name]").getAttribute("data-place-name");
    step(`${width} px: the place names the home "Content", with no crumb trail above its title`, place === "Content" && await p.getByRole("navigation", { name: "Path" }).count() === 0, place);
    if (width === 1440) {
      const menu = await p.locator("[data-menu-column] a").evaluateAll((as) => as.map((a) => ({ text: a.textContent.trim(), href: a.getAttribute("href") })));
      step("1440 px: the menu's item for the home reads \"Content\" and opens /content", menu.some((m) => m.text === "Content" && m.href === "/content") && !menu.some((m) => OLD.test(m.text)), menu.slice(0, 4));
      await p.screenshot({ path: path.join(SHOTS, `home-${width}.png`) });
      const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      step("axe: the home has no WCAG A/AA violation", r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | "));
    } else await p.screenshot({ path: path.join(SHOTS, `home-${width}.png`) });
    step(`${width} px: the page never scrolls sideways`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

    // ------------------------------------------------------------ a combination page: tab, place line, Back
    await p.goto(`${BASE}/c/${vv}/overview`); await settle();
    await whereLine(p).locator('[data-place="Pathway type"]').waitFor({ timeout: 15000 }).catch(() => {});   // the line has the page's own path once its data is in
    step(`${width} px: a combination page's tab reads "ExpatReady · Content" (not "Immigration programs · …")`, await p.title() === "ExpatReady · Content", await p.title());
    const crumbs = await p.getByRole("navigation", { name: "Path" }).locator("a, span[data-place], span[aria-current]").allInnerTexts();
    step(`${width} px: the combination's place line starts "Content › Retail"`, crumbs[0]?.trim() === "Content" && crumbs[1]?.trim() === "Retail", crumbs);
    step(`${width} px: Back names Content`, await backLink(p).getAttribute("aria-label") === "Back: Content", await backLink(p).getAttribute("aria-label"));
    await p.screenshot({ path: path.join(SHOTS, `combination-${width}.png`) });

    // ------------------------------------------------------------ no page of the area uses the old name
    const seen = [];
    for (const url of PAGES) { await p.goto(`${BASE}${url}`); await settle(); const w = await words(); if (OLD.test(w)) seen.push(`${url}: ${w.match(new RegExp(`.{0,40}${OLD.source}.{0,20}`, "i"))?.[0]}`); }
    step(`${width} px: no Content page says "Immigration programs" (text, tab, tips; ${PAGES.length} pages)`, seen.length === 0, seen);

    // ------------------------------------------------------------ the firm's case page: no link to Content for firm staff
    await as("user-O"); await p.goto(`${BASE}/cases/${caseId}`); await settle();
    const officerLink = await otherAreaLink(p).count();
    step(`${width} px: the case officer's case page has no "Content →" on its place line`, officerLink === 0 && !/Content →|Content \(as /.test(await whereLine(p).innerText()), officerLink);
    await p.screenshot({ path: path.join(SHOTS, `case-officer-${width}.png`) });
    await as("user-B"); await p.goto(`${BASE}/cases/${caseId}`); await settle();
    const studio = otherAreaLink(p);
    step(`${width} px: a Studio person (the Approver) still has "Content" on the case page's line, and it opens /content as the same person`, await studio.count() === 1 && (await studio.innerText()).trim() === "Content" && await studio.getAttribute("href") === "/content", await studio.count() ? await studio.innerText() : "none");
    if (width === 390) {
      await studio.click(); await p.waitForURL((u) => u.pathname === "/content", { timeout: 15000 }).catch(() => {});
      step("390 px: the Approver's Content → lands on Content as the Approver", new URL(p.url()).pathname === "/content" && await p.evaluate(() => localStorage.getItem("xr-actor")) === "user-B", p.url());
    }
  }
  step("no page error or console error on the walk", errs.length === 0, errs.slice(0, 3));
  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
