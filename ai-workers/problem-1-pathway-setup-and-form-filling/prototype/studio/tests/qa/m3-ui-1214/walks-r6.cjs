// qa milestone M3-UI, 14 Dec, round 5: PL-13 re-score after QA1112-DEAD-LINK (#6880), try 3 of 3. Isolated copy only.
//   node walks-r6.cjs <port> <db> <outdir> <run>
// The client opens a signing link that no longer works (changed, cut short, malformed, very long, non-Latin) on a phone and
// on a laptop; each state audited at 1440/1024/720/375. The live link's journey is the builder's check_pl13 (run first).
//   node walks.cjs <port> <db> <outdir> <run>
const STUDIO = require("path").resolve(__dirname, "../../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const { default: AxeBuilder } = require(STUDIO + "/node_modules/@axe-core/playwright");
const fs = require("fs");
const [port, DB, out, run] = process.argv.slice(2);
if (!port || port === "4400" || !/^xr_studio_(?!demo)\w+$/.test(DB || "")) { console.log("usage: <port, never 4400> <db> <outdir> <run>"); process.exit(2); }
const BASE = `http://localhost:${port}`;
fs.mkdirSync(out, { recursive: true });
const log = []; const note = (row, k, v) => { log.push({ row, k, v }); console.log(`${row} | ${k} | ${typeof v === "string" ? v : JSON.stringify(v)}`); };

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
(async () => {
  browser = await chromium.launch(require(STUDIO + "/acceptance/lib/launch-options.cjs").launchOptions({ headless: true }));
  const R = "PL-13";
  try {
    const real = ""; // tokens are stored only as sha256 (fo_signer.link_token_sha256); a real token changed is the builder's check
    const cases = { changed: real ? real.slice(0, -3) + (real.slice(-3) === "xyz" ? "abc" : "xyz") : "abcdefghijklmnopqrstuvwxyzXYZ", cut: real ? real.slice(0, Math.floor(real.length / 2)) : "abcdef", malformed: "%%%%", long: "x".repeat(600), chinese: "签名链接" };
    for (const [k, tok] of Object.entries(cases)) {
      const { ctx, p } = await ctxFor({ width: 375 });
      const t0 = Date.now(); await p.goto(BASE + "/sign/" + encodeURIComponent(tok)); await p.waitForTimeout(2500);
      const main = (await p.locator("main").innerText().catch(() => p.locator("body").innerText())).replace(/\s+/g, " ").trim();
      note(R, `${k} link at 375: words, ms`, { words: main.slice(0, 320), ms: Date.now() - t0 });
      note(R, `${k}: focus, links/buttons, sideways`, { focus: await p.evaluate(() => `${document.activeElement?.tagName} ${document.activeElement?.textContent?.trim().slice(0, 40)}`), offered: await p.locator("main a, main button").evaluateAll((a) => a.map((x) => x.textContent.trim()).filter(Boolean)), sideways: (await metrics(p)).sideways, errs: p._errs.filter((e) => !/^40[04]/.test(e) && !/status of 40[04]/.test(e)) });
      await p.reload(); await p.waitForTimeout(1500); note(R, `${k}: after reload, same words`, (await p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ").trim() === main);
      await ctx.close();
    }
    const at = (tok) => async (o) => { const x = await ctxFor(o); await x.p.goto(BASE + "/sign/" + tok); await x.p.waitForTimeout(2000); return x; };
    await audit(R, "changed-link", at(cases.changed));
  } finally { await browser.close(); fs.writeFileSync(`${out}/walk-r6-${run}.json`, JSON.stringify(log, null, 1)); }
})().catch((e) => { console.error(e); process.exit(1); });
