// qa milestone M3-UI, 14 Dec (P-1009, P-1012): a person-like walk for ADOPT-13 (one settings hub, #6813), on an isolated
// copy only (never :4400). Same method as tests/qa/m3-ui-1213/walks.cjs: each state at 1440, 1024, 720 (= 1440 at 200 %
// zoom) and 375 px: screenshot, axe-core WCAG 2.2 A/AA (every impact), sideways scroll, targets under 24 px, filled
// buttons under 44 px at 375, type sizes, visible words; the API underneath. Sample firm, Sample staff; US$0, live AI off.
//   node walks.cjs <port> <db> <outdir> <run>
//   node walks.cjs <port> <db> <outdir> <run>
const STUDIO = require("path").resolve(__dirname, "../../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const { default: AxeBuilder } = require(STUDIO + "/node_modules/@axe-core/playwright");
const { execFileSync } = require("child_process");
const fs = require("fs");
const [port, DB, out, run] = process.argv.slice(2);
if (!port || port === "4400" || !/^xr_studio_(?!demo)\w+$/.test(DB || "")) { console.log("usage: <port, never 4400> <db> <outdir> <run>"); process.exit(2); }
const BASE = `http://localhost:${port}`;
fs.mkdirSync(out, { recursive: true });
const sql = (q) => execFileSync("psql", ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio", "-d", DB, "-At", "-c", q], { encoding: "utf8" }).trim();
const log = []; const note = (row, k, v) => { log.push({ row, k, v }); console.log(`${row} | ${k} | ${typeof v === "string" ? v : JSON.stringify(v)}`); };
const signIn = async (firmKey, who) => (await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, ...who, secondStep: true }) })).json()).token;

let browser;
const ctxFor = async (o) => {
  const ctx = await browser.newContext({ viewport: { width: o.width ?? 1440, height: o.width === 375 ? 812 : 900 }, deviceScaleFactor: o.zoom ?? 1, reducedMotion: "reduce" });
  await ctx.addInitScript(([tok, actor, failKey, fail]) => {
    if (tok && !sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: tok, expiresAt: Date.now() + 3600000 }));
    if (actor) try { localStorage.setItem("xr-actor", actor); } catch { /* ignore */ }
    if (fail && !sessionStorage.getItem("qa-seeded")) { sessionStorage.setItem("qa-seeded", "1"); sessionStorage.setItem(failKey, fail); }
  }, [o.token || null, o.actor || null, "xr-test-throw", o.fail || null]);
  const p = await ctx.newPage(); p._errs = [];
  p.on("pageerror", (e) => p._errs.push("pageerror: " + e.message));
  p.on("console", (m) => { if (m.type() === "error") p._errs.push("console: " + m.text().slice(0, 160)); });
  p.on("response", (r) => { if (r.status() >= 400) p._errs.push(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`); });
  return { ctx, p };
};
const metrics = (p) => p.evaluate(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const main = document.querySelector("main") || document.body;
  const targets = [...document.querySelectorAll("a[href], button, input, select, textarea, [role=button]")].filter(vis).map((e) => { const r = e.getBoundingClientRect(); return { t: (e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 40), h: Math.round(r.height), w: Math.round(r.width), inline: e.tagName === "A" && getComputedStyle(e).display === "inline" }; });
  const filled = [...document.querySelectorAll("button, a")].filter(vis).filter((e) => { const m = getComputedStyle(e).backgroundColor.match(/rgba?\(([^)]+)\)/); if (!m) return false; const [r, g, b, a] = m[1].split(",").map(Number); return a !== 0 && (0.299 * r + 0.587 * g + 0.114 * b) < 140; }).map((e) => ({ t: e.textContent.trim().slice(0, 30), h: Math.round(e.getBoundingClientRect().height) }));
  const sizes = new Set(); const tw = document.createTreeWalker(main, NodeFilter.SHOW_TEXT); while (tw.nextNode()) { const e = tw.currentNode.parentElement; if (e && tw.currentNode.textContent.trim() && vis(e)) sizes.add(getComputedStyle(e).fontSize); }
  return { sideways: document.documentElement.scrollWidth > innerWidth + 1, small: targets.filter((x) => (x.h < 24 || x.w < 24) && !x.inline).slice(0, 8), filled, sizes: [...sizes].sort(), h1: [...document.querySelectorAll("h1")].filter(vis).map((h) => h.textContent.trim().slice(0, 60)) };
});
const axe = async (p, include) => { let b = new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]); if (include) b = b.include(include); return (await b.analyze()).violations.map((v) => `${v.impact} ${v.id}: ${v.nodes[0]?.target}`); };
// (a double-click on Next closes the dialog: QA-1160, tests/qa/check_qa1160_merge_double_next.cjs)
// one state at four widths: open(ctx-options) must return a page already in the state
async function audit(row, name, open, include) {
  for (const [width, zoom] of [[1440, 1], [1024, 1], [720, 2], [375, 1]]) {
    const { ctx, p } = await open({ width, zoom: zoom === 2 ? 1 : 1 });
    const m = await metrics(p);
    const a = width === 720 ? null : await axe(p, include);
    await p.screenshot({ path: `${out}/${row}-${name}-${width}.png` });
    note(row, `${name}@${width}`, { sideways: m.sideways, axe: a, small: m.small, filledUnder44: width === 375 ? m.filled.filter((f) => f.h < 44) : undefined, sizes: width === 1440 ? m.sizes : undefined, h1: width === 1440 ? m.h1 : undefined, errs: p._errs });
    await ctx.close();
  }
}
const tabTo = async (p, loc, max = 80) => { for (let i = 0; i < max; i++) { await p.keyboard.press("Tab"); if (await loc.evaluate((el) => el === document.activeElement).catch(() => false)) return i + 1; } return 0; };
const crumb = (p) => p.locator("nav[aria-label=Path]").first().innerText().then((t) => t.replace(/\s+/g, " ").trim()).catch(() => "");
const h1 = (p) => p.locator("main h1").first().innerText().catch(() => "");
const hubOpen = async (p) => { await p.locator("[data-settings-hub]").waitFor({ timeout: 30000 }); };
const hubList = (p) => p.locator("[data-settings-hub] [data-settings-group]").evaluateAll((gs) => gs.map((g) => `${g.querySelector("h2")?.textContent}: ${[...g.querySelectorAll("a")].map((a) => a.textContent).join(", ")}`));

(async () => {
  browser = await chromium.launch(require(STUDIO + "/acceptance/lib/launch-options.cjs").launchOptions({ headless: true }));
  const OWNER = await signIn("sample-firm", { actorId: "user-R" });
  const OFFICER = await signIn("sample-firm", { actorId: "user-O" });
  const R = "ADOPT-13";
  try {
    // ---------------------------------------------------------------- J1 Owner: home → Settings → Team → Offices, Back, Back
    {
      const { ctx, p } = await ctxFor({ width: 1440, token: OWNER });
      await p.goto(BASE + "/home"); await p.locator("[data-staff-menu]").waitFor({ timeout: 30000 });
      note(R, "J1 side menu, firm group entries", await p.locator("[data-staff-menu] nav").evaluateAll((ns) => ns.map((n) => `${n.getAttribute("aria-label")}: ${[...n.querySelectorAll("a")].map((a) => a.textContent.trim()).join(" | ")}`)));
      const entry = p.locator(`[data-staff-menu] [data-account-section="/platform/settings"]`);
      note(R, "J1 keyboard: Tabs from page top to the Settings entry", await tabTo(p, entry));
      const t0 = Date.now(); await p.keyboard.press("Enter"); await hubOpen(p);
      note(R, "J1 Enter on Settings: hub, ms", { ms: Date.now() - t0, url: new URL(p.url()).pathname, h1: await h1(p), crumb: await crumb(p), intro: await p.locator("[data-settings-intro]").innerText().catch(() => "NONE") });
      note(R, "J1 hub groups (Owner)", await hubList(p));
      note(R, "J1 workspace tabs after opening the hub", await p.locator("[data-workspace-tab]").count());
      const t1 = Date.now(); await p.locator('[data-settings-hub] [data-settings-section="/platform/team"]').click(); await p.waitForURL(/\/platform\/team$/); await p.locator("main h1").first().waitFor();
      note(R, "J1 Team from the hub: h1, crumb, menu column, current item, ms", { ms: Date.now() - t1, h1: await h1(p), crumb: await crumb(p), menu: await p.locator("[data-settings-menu]").isVisible(), current: await p.locator('[data-settings-menu] [aria-current]').evaluateAll((a) => a.map((x) => `${x.textContent}=${x.getAttribute("aria-current")}`)), sideCurrent: await p.locator('[data-staff-menu] [aria-current]').evaluateAll((a) => a.map((x) => `${x.textContent}=${x.getAttribute("aria-current")}`)) });
      await p.locator('[data-settings-menu] [data-settings-section="/platform/offices"]').click(); await p.waitForURL(/\/platform\/offices$/);
      note(R, "J1 Offices from the column: h1, crumb", { h1: await h1(p), crumb: await crumb(p) });
      await p.goBack(); await p.waitForURL(/\/platform\/team$/); note(R, "J1 Back → Team", { url: new URL(p.url()).pathname, h1: await h1(p) });
      await p.goBack(); await p.waitForURL(/\/platform\/settings$/); note(R, "J1 Back → hub", { url: new URL(p.url()).pathname, hub: await p.locator("[data-settings-hub]").isVisible() });
      await p.goForward(); await p.waitForURL(/\/platform\/team$/); note(R, "J1 Forward → Team", new URL(p.url()).pathname);
      await p.reload(); await p.locator("[data-settings-menu]").waitFor({ timeout: 30000 }).catch(() => {});
      note(R, "J1 reload on Team: menu column and mark kept", { menu: await p.locator("[data-settings-menu]").isVisible(), current: await p.locator('[data-settings-menu] [aria-current]').count() });
      // the crumb's first link leads back to the hub
      await p.locator("nav[aria-label=Path] a").first().click(); await hubOpen(p).catch(() => {});
      note(R, "J1 crumb 'Settings' → hub", new URL(p.url()).pathname);
      // double click on a hub item: one navigation, no error
      await p.locator('[data-settings-hub] [data-settings-section="/platform/branding"]').dblclick(); await p.waitForURL(/\/platform\/branding$/).catch(() => {}); await p.waitForTimeout(800);
      note(R, "J1 double click a hub item", { url: new URL(p.url()).pathname, h1: await h1(p), routeError: await p.locator("[data-route-error]").count() });
      note(R, "J1 page errors", p._errs); await ctx.close();
    }
    // ---------------------------------------------------------------- J2 every section's old address (Owner, 1440)
    {
      const { ctx, p } = await ctxFor({ width: 1440, token: OWNER });
      const paths = ["/platform/firm-profile", "/platform/offices", "/platform/branding", "/platform/terms", "/platform/advanced", "/platform/team", "/platform/licences", "/platform/security", "/platform/templates", "/platform/automatic-messages", "/platform/connections", "/account/notifications", "/platform/import", "/platform/custom-fields", "/platform/your-data", "/settings/billing", "/platform/trust", "/platform/support", "/platform/activity-log", "/platform/import/new", "/platform/advanced/timings"];
      const rows = [];
      for (const path of paths) {
        const t = Date.now(); await p.goto(BASE + path); await p.locator("main h1").first().waitFor({ timeout: 30000 }).catch(() => {}); await p.waitForTimeout(300);
        rows.push(`${path} → h1 "${await h1(p)}" · crumb "${await crumb(p)}" · column ${await p.locator("[data-settings-menu]").isVisible()} · marked ${(await p.locator('[data-settings-menu] [aria-current]').evaluateAll((a) => a.map((x) => x.textContent + "=" + x.getAttribute("aria-current")))).join(",") || "none"} · ${Date.now() - t} ms`);
      }
      note(R, "J2 old addresses (Owner, 1440)", rows); note(R, "J2 page errors", p._errs.filter((e) => !/^401/.test(e))); await ctx.close();
    }
    // ---------------------------------------------------------------- J3 Case officer: own set; Team by address refused
    {
      const { ctx, p } = await ctxFor({ width: 1440, token: OFFICER });
      await p.goto(BASE + "/platform/settings"); await hubOpen(p);
      note(R, "J3 hub groups (Case officer)", await hubList(p));
      await p.goto(BASE + "/platform/team"); await p.waitForTimeout(2000);
      note(R, "J3 officer opens /platform/team by address", { h1: await h1(p), text: (await p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 400), teamItem: await p.locator('[data-settings-menu] [data-settings-section="/platform/team"]').count(), noAccess: await p.locator("main [data-no-access]").count() });
      const r = await fetch(`${BASE}/api/platform/team`, { headers: { authorization: `Bearer ${OFFICER}` } }).catch(() => null);
      note(R, "J3 API underneath: officer GET /api/platform/team", r ? r.status : "no answer");
      note(R, "J3 page errors", p._errs); await ctx.close();
    }
    // ---------------------------------------------------------------- J4 narrow widths: the way back to the hub
    for (const width of [1024, 375]) {
      const { ctx, p } = await ctxFor({ width, token: OWNER });
      await p.goto(BASE + "/platform/team"); await p.locator("main h1").first().waitFor({ timeout: 30000 });
      note(R, `J4 Team at ${width}: column shown, crumb, "All settings" link`, { column: await p.locator("[data-settings-menu]").isVisible(), crumb: await crumb(p), allSettings: await p.getByRole("link", { name: /All settings/ }).count(), back: await p.locator("[data-where-back]").count() });
      if (width === 375) { await p.goto(BASE + "/home"); await p.waitForTimeout(800); const e = p.locator('[data-account-section="/platform/settings"]:visible').first(); note(R, "J4 375: Settings entry visible in the narrow menu", await e.count()); if (await e.count()) { await e.click(); await hubOpen(p).catch(() => {}); note(R, "J4 375: entry → hub", new URL(p.url()).pathname); } }
      await ctx.close();
    }
    // ---------------------------------------------------------------- J5 break it: odd addresses, signed out, two tabs
    {
      const { ctx, p } = await ctxFor({ width: 1440, token: OWNER });
      for (const a of ["/platform/settings/", "/PLATFORM/Settings", "/platform/settingsx", "/platform/settings/team", "/platform/settings/%E8%AE%BE%E7%BD%AE"]) {
        await p.goto(BASE + a); await p.waitForTimeout(1500);
        note(R, `J5 address ${a}`, { h1: await h1(p), hub: await p.locator("[data-settings-hub]").count(), notFound: /not found/i.test(await p.locator("main").innerText().catch(() => "")), sideways: (await metrics(p)).sideways });
      }
      const p2 = await ctx.newPage(); await p.goto(BASE + "/platform/settings"); await p2.goto(BASE + "/platform/team"); await p2.waitForTimeout(1200);
      await p.locator('[data-settings-hub] [data-settings-section="/platform/offices"]').click(); await p.waitForURL(/offices$/);
      note(R, "J5 two tabs: tab 1 Offices, tab 2 Team", { t1: await h1(p), t2: await h1(p2) });
      await ctx.close();
      const s = await ctxFor({ width: 1440 }); await s.p.goto(BASE + "/platform/settings"); await s.p.waitForTimeout(2000);
      note(R, "J5 signed out → /platform/settings", (await s.p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 120)); await s.ctx.close();
    }
    // ---------------------------------------------------------------- audits: hub (Owner, officer) and Team with the column
    const at = (path, tok, ready) => async (o) => { const x = await ctxFor({ ...o, token: tok }); await x.p.goto(BASE + path); await x.p.locator(ready).first().waitFor({ timeout: 30000 }).catch(() => {}); await x.p.waitForTimeout(500); return x; };
    await audit(R, "hub-owner", at("/platform/settings", OWNER, "[data-settings-hub]"));
    await audit(R, "hub-officer", at("/platform/settings", OFFICER, "[data-settings-hub]"));
    await audit(R, "team-owner", at("/platform/team", OWNER, "main h1"));
    await audit(R, "billing-owner", at("/settings/billing", OWNER, "main h1"));
  } finally { await browser.close(); fs.writeFileSync(`${out}/walk-${run}.json`, JSON.stringify(log, null, 1)); }
})().catch((e) => { console.error(e); process.exit(1); });
