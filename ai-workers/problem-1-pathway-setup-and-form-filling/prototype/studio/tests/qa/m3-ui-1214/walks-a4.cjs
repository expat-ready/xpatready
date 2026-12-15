// qa milestone M3-UI, 14 Dec, round 5: ADOPT-04 (code split per route, #6866) walked like a person on an isolated copy
// (never the demo). Run the builder's check_adopt04_split_browser.ts first on the same copy (it seeds the Sample firms).
// What a client on a slow phone and a staff member meet: how much code each downloads, the loading state, moving around
// (menu, Back, Forward, reload, deep link signed out), a double click while a page loads, keyboard focus after a move,
// a page whose code never arrives; each state at 1440, 1024 and 375 px with axe-core WCAG 2.2 A/AA.
//   node walks-a4.cjs <port> <db> <outdir> <run>
const STUDIO = require("path").resolve(__dirname, "../../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const { default: AxeBuilder } = require(STUDIO + "/node_modules/@axe-core/playwright");
const { execFileSync } = require("child_process");
const fs = require("fs");
const [port, DB, out, run] = process.argv.slice(2);
if (!port || port === "4400" || !/^xr_studio_(?!demo)\w+$/.test(DB || "")) { console.log("usage: <port, never 4400> <db> <outdir> <run>"); process.exit(2); }
const BASE = `http://localhost:${port}`;
fs.mkdirSync(out, { recursive: true });
const R = "ADOPT-04";
const note = (k, v) => console.log(`${R} | ${k} | ${typeof v === "string" ? v : JSON.stringify(v)}`);
const sql = (q) => execFileSync("psql", [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim();
const axe = async (p, include) => { let b = new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]); if (include) b = b.include(include); return (await b.analyze()).violations.map((v) => `${v.impact} ${v.id} (${v.nodes.length}): ${v.nodes[0]?.target}`); };
let browser, tok;
const ctxFor = async (o = {}) => {
  const ctx = await browser.newContext({ viewport: { width: o.width ?? 1440, height: o.width === 375 ? 812 : 900 }, reducedMotion: "reduce" });
  if (o.staff) await ctx.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3600000 })), tok);
  const p = await ctx.newPage(); p._errs = []; p._js = { n: 0, bytes: 0 };
  p.on("pageerror", (e) => p._errs.push("pageerror: " + e.message.slice(0, 160)));
  p.on("response", async (r) => { if (r.url().endsWith(".js")) { p._js.n++; const len = Number(r.headers()["content-length"] || 0) || (await r.body().catch(() => Buffer.alloc(0))).length; p._js.bytes += len; } });
  return { ctx, p };
};
const settle = async (p) => { await p.waitForLoadState("networkidle").catch(() => {}); await p.locator("[data-page-loading]").first().waitFor({ state: "detached", timeout: 30000 }).catch(() => {}); };
const h1 = (p) => p.locator("h1").first().textContent({ timeout: 15000 }).then((t) => t.trim()).catch(() => null);
(async () => {
  browser = await chromium.launch(require(STUDIO + "/acceptance/lib/launch-options.cjs").chromiumOptions());
  let bad = 0; const must = (k, ok, v) => { if (!ok) bad++; note(`${ok ? "OK" : "NOT"} ${k}`, v); };
  try {
    const email = sql("select email from platform_staff where actor_id = 'user-R' limit 1");
    tok = (await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) })).json()).token;
    note("signed in as the firm's Representative (Sample)", !!tok);
    // 1. A client on a phone with a slow connection opens the portal's sign-in (CDP: ~1.6 Mb/s down, 150 ms latency).
    for (const [name, url, staff] of [["portal sign-in", "/portal/sample-firm/sign-in", false], ["public pricing", "/pricing", false], ["staff home", "/home", true]]) {
      const { ctx, p } = await ctxFor({ width: 375, staff });
      const cdp = await ctx.newCDPSession(p); await cdp.send("Network.enable"); await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 200 * 1024, uploadThroughput: 90 * 1024 });
      const t0 = Date.now(); await p.goto(BASE + url); const title = await h1(p); const ms = Date.now() - t0; await settle(p);
      note(`slow phone (375, ~1.6 Mb/s): ${name}`, { h1: title, msToH1: ms, jsFiles: p._js.n, jsKB: Math.round(p._js.bytes / 1024), errs: p._errs });
      await ctx.close();
    }
    // 2. Staff moves around: Home → a menu link → Back → Forward → reload; each draws its own h1 and tab title.
    { const { ctx, p } = await ctxFor({ width: 1440, staff: true });
      await p.goto(BASE + "/home"); await settle(p);
      const homeH1 = await h1(p);
      const link = p.locator("a[data-work-link]").filter({ hasText: /Leads/i }).first();
      const hasLink = await link.count();
      const t0 = Date.now(); if (hasLink) await link.click(); else await p.goto(BASE + "/front-office/leads"); await settle(p);
      const leads = { h1: await h1(p), ms: Date.now() - t0, url: p.url().replace(BASE, ""), title: await p.title(), focus: await p.evaluate(() => document.activeElement?.tagName + " " + (document.activeElement?.getAttribute("aria-label") || document.activeElement?.textContent || "").trim().slice(0, 40)) };
      await p.goBack(); await settle(p); const back = { h1: await h1(p), url: p.url().replace(BASE, "") };
      await p.goForward(); await settle(p); const fwd = { h1: await h1(p), url: p.url().replace(BASE, "") };
      await p.reload(); await settle(p); const rel = { h1: await h1(p), url: p.url().replace(BASE, "") };
      note("staff: Home, menu link (or address) to Leads, Back, Forward, reload", { homeH1, menuLink: !!hasLink, leads, back, fwd, rel, errs: p._errs });
      must("each move draws its own page (no skeleton left, no error)", !!homeH1 && !!leads.h1 && back.h1 === homeH1 && fwd.h1 === leads.h1 && rel.h1 === leads.h1 && p._errs.length === 0, null);
      await ctx.close(); }
    // 3. Keyboard only on a public page: Tab reaches a link, Enter moves to another page; where is focus then?
    { const { ctx, p } = await ctxFor({ width: 1024 });
      await p.goto(BASE + "/pricing"); await settle(p);
      const stops = []; for (let i = 0; i < 8; i++) { await p.keyboard.press("Tab"); stops.push(await p.evaluate(() => { const a = document.activeElement; return `${a?.tagName} ${(a?.textContent || a?.getAttribute("aria-label") || "").trim().slice(0, 30)}`; })); }
      note("keyboard on /pricing: the first 8 Tab stops", stops);
      await ctx.close(); }
    // 4. Loading state: the next page's code held back 2.5 s; double click on the link meanwhile; the frame stays.
    for (const width of [1440, 1024, 375]) {
      const { ctx, p } = await ctxFor({ width, staff: true });
      let release; const gate = new Promise((r) => { release = r; });
      await p.route(/assets\/leads-page-.*\.js$/, async (r) => { await gate; await r.continue(); });
      await p.goto(BASE + "/front-office/leads");
      const shown = await p.locator("[data-page-loading]").first().waitFor({ timeout: 10000 }).then(() => true, () => false);
      const words = shown ? (await p.locator("[data-page-loading]").first().innerText()).trim() + " | aria: " + (await p.locator("[data-page-loading]").first().getAttribute("aria-label")) : null;
      const a = await axe(p);
      await p.screenshot({ path: `${out}/a4-loading-${width}-run${run}.png` });
      setTimeout(() => release(), 2500);
      await settle(p);
      note(`loading state @${width} (code held 2.5 s)`, { shown, words, axe: a, header: await p.locator("header").count(), then: await h1(p), errs: p._errs });
      if (a.length) bad++;
      await ctx.close();
    }
    { const { ctx, p } = await ctxFor({ width: 1440, staff: true });
      await p.goto(BASE + "/home"); await settle(p);
      let release; const gate = new Promise((r) => { release = r; });
      await p.route(/assets\/leads-page-.*\.js$/, async (r) => { await gate; await r.continue(); });
      const link = p.locator("a[data-work-link]").filter({ hasText: /Leads/i }).first();
      if (await link.count()) { await link.dblclick(); await p.waitForTimeout(400); const during = { header: await p.locator("header").count(), skeleton: await p.locator("[data-page-loading]").count() }; release(); await settle(p); note("double click on Leads while its code loads", { during, then: await h1(p), url: p.url().replace(BASE, ""), errs: p._errs }); }
      else { release(); note("double click on Leads", "no Leads menu link for this person"); }
      await ctx.close(); }
    // 5. A page whose code never arrives (a lost connection): what the person reads, and whether it offers a way on.
    for (const width of [1440, 1024, 375]) {
      const { ctx, p } = await ctxFor({ width, staff: true });
      await p.route(/assets\/leads-page-.*\.js$/, (r) => r.abort("internetdisconnected"));
      await p.goto(BASE + "/front-office/leads"); await p.waitForTimeout(4000); await settle(p);
      const text = (await p.locator("main, body").first().innerText()).replace(/\s+/g, " ").slice(0, 300);
      const actions = await p.locator("main button:visible, main a:visible").allInnerTexts().catch(() => []);
      const a = await axe(p);
      await p.screenshot({ path: `${out}/a4-never-loads-${width}-run${run}.png` });
      note(`code never arrives @${width}`, { text, actions: actions.map((x) => x.trim()).filter(Boolean).slice(0, 6), skeletonLeft: await p.locator("[data-page-loading]").count(), axe: a });
      if (a.length) bad++;
      await ctx.close();
    }
    // 6. Signed out, a staff deep link; and each first page at three widths: axe, sideways scroll.
    { const { ctx, p } = await ctxFor({ width: 1440 }); await p.goto(BASE + "/front-office/leads"); await settle(p);
      note("signed out: /front-office/leads", { url: p.url().replace(BASE, ""), h1: await h1(p), skeletonLeft: await p.locator("[data-page-loading]").count() }); await ctx.close(); }
    for (const [name, url, staff] of [["portal sign-in", "/portal/sample-firm/sign-in", false], ["public pricing", "/pricing", false], ["staff home", "/home", true], ["staff leads", "/front-office/leads", true]]) {
      for (const width of [1440, 1024, 375]) {
        const { ctx, p } = await ctxFor({ width, staff }); const t0 = Date.now(); await p.goto(BASE + url); await settle(p); const ms = Date.now() - t0;
        const a = await axe(p); const sideways = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
        await p.screenshot({ path: `${out}/a4-${name.replace(/ /g, "-")}-${width}-run${run}.png` });
        note(`${name} @${width}`, { h1: await h1(p), ms, axe: a, sideways, jsFiles: p._js.n, errs: p._errs });
        if (a.length || sideways) bad++;
        await ctx.close();
      }
    }
  } catch (e) { bad++; note("walk error", e.message.slice(0, 300)); }
  await browser.close();
  note("NOT lines", bad); process.exit(bad ? 1 : 0);
})();
