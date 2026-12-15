// qa milestone M3-UI, 14 Dec, round 6: PL-22-K5 (case home) re-score after PL22-K5-PLAIN (#6833), try 2. Isolated copy
// only; run the builder's check_pl22_k5_plain_browser first (it loads the configured checkpoint's family case).
//   node walks-r7.cjs <port> <db> <outdir> <run>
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
  const R = "PL-22-K5";
  const id = ((await (await fetch(`${BASE}/api/runtime/cases`, { headers: { "x-actor": "user-O" } })).json()).cases || []).find((c) => c.reference === "SAMPLE-VV-FAMILY-1")?.id;
  note(R, "family case id", id ? "found" : "none");
  const open = async (o) => {
    const x = await ctxFor({ ...o, actor: "user-O" }); const t0 = Date.now();
    await x.p.goto(`${BASE}/cases/${id}`); await x.p.locator("[data-case-details]").waitFor({ timeout: 60000 });
    await x.p.getByText(/missing or not confirmed/).first().waitFor({ timeout: 60000 }).catch(() => {});
    await x.p.locator("main [data-slot=skeleton]").first().waitFor({ state: "detached", timeout: 30000 }).catch(() => {});
    x.ms = Date.now() - t0; return x;
  };
  try {
    {
      const { ctx, p, ms } = await open({ width: 1440 });
      const text = await p.locator("main").innerText();
      note(R, "settled ms; P-codes and other decision/clause codes in main", { ms, pCodes: (text.match(/\bP-\d{2,4}\b/g) || []).length, otherCodes: [...new Set(text.match(/\b(?:BR|SA|QA|CR|AG|IR|LR)-\d+[a-z]?\b/g) || [])].slice(0, 10) });
      note(R, "first viewport words (1440 × 900)", await p.evaluate(() => { let n = 0; const tw = document.createTreeWalker(document.querySelector("main"), NodeFilter.SHOW_TEXT); while (tw.nextNode()) { const r = tw.currentNode.parentElement?.getBoundingClientRect(); if (r && r.top < innerHeight && r.bottom > 0 && r.width) n += tw.currentNode.textContent.trim().split(/\s+/).filter(Boolean).length; } return n; }));
      const icons = p.locator("main button:visible, main [role=button]:visible");
      const all = await icons.evaluateAll((bs) => bs.filter((b) => !/[\p{L}\p{N}]/u.test(b.textContent)).map((b) => ({ name: b.getAttribute("aria-label") || "", w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height) })));
      note(R, "icon-only buttons: count, smallest, names sample", { n: all.length, under24: all.filter((b) => b.w < 24 || b.h < 24), sample: all.slice(0, 4).map((b) => b.name) });
      const first = p.locator("main button[aria-label^='Actions for']").first();
      if (await first.count()) { await first.hover(); await p.locator("[role=tooltip]").first().waitFor({ timeout: 3000 }).catch(() => {}); note(R, "hover the first Actions menu: tooltip", await p.locator("[role=tooltip]").first().innerText().catch(() => "NONE")); await p.mouse.move(2, 2); await p.waitForTimeout(400); await first.focus(); await p.locator("[role=tooltip]").first().waitFor({ timeout: 3000 }).catch(() => {}); note(R, "keyboard focus on it: tooltip", await p.locator("[role=tooltip]").first().innerText().catch(() => "NONE")); await p.keyboard.press("Enter"); await p.locator("[role=menu]").first().waitFor({ timeout: 4000 }).catch(() => {}); note(R, "Enter opens its menu: items", await p.locator("[role=menu] [role=menuitem]").allInnerTexts().catch(() => [])); await p.keyboard.press("Escape"); }
      const rtf = (await p.locator("main").innerText()).split("\n").filter((l) => /missing or not confirmed/.test(l)).slice(0, 3);
      note(R, "Ready to file: first missing-facts lines (plain words?)", rtf.map((l) => l.slice(0, 200)));
      note(R, "13 Dec Shoulds: a phone number as one block (QA-1129)", (text.match(/\b\d{10}\b/g) || []).slice(0, 3));
      await p.reload(); await p.locator("[data-case-details]").waitFor({ timeout: 60000 });
      note(R, "reload: Details state kept, P-codes still 0", { details: await p.locator("[data-case-details]").getAttribute("data-case-details"), pCodes: ((await p.locator("main").innerText()).match(/\bP-\d{2,4}\b/g) || []).length });
      note(R, "page errors", p._errs); await ctx.close();
    }
    await audit(R, "case-home", (o) => open(o).then((x) => x));
  } finally { await browser.close(); fs.writeFileSync(`${out}/walk-r7-${run}.json`, JSON.stringify(log, null, 1)); }
})().catch((e) => { console.error(e); process.exit(1); });
