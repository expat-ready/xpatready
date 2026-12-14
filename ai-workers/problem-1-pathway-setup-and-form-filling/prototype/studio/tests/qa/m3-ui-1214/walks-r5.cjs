// qa milestone M3-UI, 14 Dec, round 5 (Lead 8: ADOPT-13, PL-13, PL-6, PL-2; P-1009, P-1012). Isolated copy only.
//   node walks-r5.cjs <port> <db> <outdir> <run>
//   PL-2: the presenter writes walk residue through the screens, runs the one command (tools/demo-golden.sh <port>), then
//         reads the Demo menu's "Last reset" line and the Owner's pipeline; audits at 1440/1024/720/375.
//   PL-13: QA-1112 retest: a signing link with its last 3 characters changed, at 375 × 812.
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
const studio = require("path").resolve(STUDIO);
(async () => {
  browser = await chromium.launch(require(STUDIO + "/acceptance/lib/launch-options.cjs").launchOptions({ headless: true }));
  const OWNER = await signIn("sample-firm", { actorId: "user-R" });
  const R = "PL-2";
  const step = async (name, fn) => { try { await fn(); } catch (e) { note(name, "STEP FAILED", String(e.message).split("\n")[0]); } };
  try {
    // ---------------------------------------------------------------- J1 residue through the screens (Leads › Add a lead)
    await step("J1 residue", async () => {
      const { ctx, p } = await ctxFor({ width: 1440, token: OWNER });
      await p.goto(BASE + "/front-office/leads"); await p.locator("[data-add-lead-open]").waitFor({ timeout: 30000 });
      await p.locator("[data-add-lead-open]").click();
      await p.getByLabel("First name").fill(`Walk Test ${run}`); await p.getByLabel("Email").fill(`walk${run}.test@example.com`);
      const src = p.getByLabel("Source"); if (await src.count()) await src.first().fill("Walk");
      await p.locator("[data-add-lead] button", { hasText: /Save lead/ }).click(); await p.waitForTimeout(2000);
      note(R, "J1 residue lead added through Leads › Add a lead", sql(`select count(*) from fo_lead l join fo_person pe on pe.id=l.person_id where pe.given_names like 'Walk Test ${run}%' and l.state='OPEN'`));
      await ctx.close();
    });
    // ---------------------------------------------------------------- J2 the one command
    await step("J2 the one", async () => {
      const t0 = Date.now(); let outp = "", code = 0;
      try { outp = execFileSync("bash", [studio + "/tools/demo-golden.sh", port], { encoding: "utf8", timeout: 900000 }); } catch (e) { code = e.status; outp = (e.stdout || "") + (e.stderr || ""); }
      note(R, "J2 bash tools/demo-golden.sh <port>: exit, seconds, last lines", { code, s: Math.round((Date.now() - t0) / 1000), tail: outp.trim().split("\n").slice(-6) });
      note(R, "J2 underneath: residue lead after the command (status)", sql(`select coalesce(string_agg(l.state::text, ','),'none') from fo_lead l join fo_person pe on pe.id=l.person_id where pe.given_names like 'Walk Test ${run}%'`));
      let c2 = 0, o2 = ""; try { o2 = execFileSync("bash", [studio + "/tools/demo-golden.sh", "4479"], { encoding: "utf8", timeout: 60000 }); } catch (e) { c2 = e.status; o2 = (e.stdout || "") + (e.stderr || ""); }
      note(R, "J2 break: the command against a port where no copy answers", { code: c2, tail: o2.trim().split("\n").slice(-2) });
    });
    // ---------------------------------------------------------------- J3 the presenter reads the Demo menu and the pipeline
    await step("J3 the presenter", async () => {
      const { ctx, p } = await ctxFor({ width: 1440, token: OWNER });
      await p.goto(BASE + "/content"); const demo = p.getByRole("button", { name: /^Demo/ }).first(); await demo.waitFor({ timeout: 30000 });
      await demo.click(); await p.locator("[data-demo-last-reset]").waitFor({ timeout: 15000 }).catch(() => {});
      note(R, "J3 Demo menu: the Last reset line", await p.locator("[data-demo-last-reset]").innerText().catch(() => "NOT SHOWN"));
      await p.screenshot({ path: `${out}/PL-2-demo-menu-1440.png` }); await p.keyboard.press("Escape");
      const t1 = Date.now(); await p.goto(BASE + "/front-office/pipeline"); await p.locator("[data-stage]").first().waitFor({ timeout: 30000 }).catch(() => {}); await p.waitForTimeout(800);
      note(R, "J3 Owner's pipeline: stages and cards, ms", { ms: Date.now() - t1, stages: await p.locator("[data-stage]").evaluateAll((ss) => ss.map((s) => `${s.querySelector("h2,h3")?.textContent?.trim()}: ${s.querySelectorAll("a,[data-card],li").length}`)) });
      const body = await p.locator("main").innerText().catch(() => "");
      note(R, "J3 residue names visible on the board", (body.match(/Walk Test|\bTest\b|\(Sample\)/g) || []).slice(0, 5));
      note(R, "J3 page errors", p._errs); await ctx.close();
    });
    const at = (path, ready) => async (o) => { const x = await ctxFor({ ...o, token: OWNER }); await x.p.goto(BASE + path); await x.p.locator(ready).first().waitFor({ timeout: 30000 }).catch(() => {}); await x.p.waitForTimeout(600); return x; };
    await audit(R, "pipeline", at("/front-office/pipeline", "[data-stage]"));
    // ---------------------------------------------------------------- PL-13: QA-1112 retest
    await step("PL-13: QA-1112", async () => {
      const R13 = "PL-13";
      const { ctx, p } = await ctxFor({ width: 375 });
      await p.goto(BASE + "/sign/abcdefghijklmnopqrstuvwxyzXYZ"); await p.waitForTimeout(2500);
      note(R13, "QA-1112 retest: a changed signing link at 375", (await p.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 300));
      await p.screenshot({ path: `${out}/PL-13-broken-link-375.png` });
      note(R13, "links or buttons offered", await p.locator("main a, main button").evaluateAll((a) => a.map((x) => x.textContent.trim()).filter(Boolean)));
      await ctx.close();
    });
  } finally { await browser.close(); fs.writeFileSync(`${out}/walk-r5-${run}.json`, JSON.stringify(log, null, 1)); }
})().catch((e) => { console.error(e); process.exit(1); });
