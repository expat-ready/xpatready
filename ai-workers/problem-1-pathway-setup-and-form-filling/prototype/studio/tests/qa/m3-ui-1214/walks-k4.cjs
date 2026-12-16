// qa milestone M3-UI, 14 Dec, round 5 (this lane): PL-22-K4 (Program structure) re-score after QA1126-WHERE-USED (#6837),
// tooltip rule BIC-14. Isolated copy only, on the configured checkpoint a fresh copy starts with (never the demo).
// As Configuration author (user-A), then the Approver (user-B): every greyed row action, its tooltip, the visible
// "See where used" link by mouse and by keyboard, double click, reload, Back; the page at 1440, 1024, 720, 375 px.
//   node walks-k4.cjs <port> <db> <outdir> <run>
const STUDIO = require("path").resolve(__dirname, "../../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const { default: AxeBuilder } = require(STUDIO + "/node_modules/@axe-core/playwright");
const fs = require("fs");
const [port, DB, out, run] = process.argv.slice(2);
if (!port || port === "4400" || !/^xr_studio_(?!demo)\w+$/.test(DB || "")) { console.log("usage: <port, never 4400> <db> <outdir> <run>"); process.exit(2); }
const BASE = `http://localhost:${port}`;
fs.mkdirSync(out, { recursive: true });
const R = "PL-22-K4";
const note = (k, v) => console.log(`${R} | ${k} | ${typeof v === "string" ? v : JSON.stringify(v)}`);
let browser;
const ctxFor = async (o) => {
  const ctx = await browser.newContext({ viewport: { width: o.width ?? 1440, height: o.width === 375 ? 812 : 900 }, reducedMotion: "reduce" });
  await ctx.addInitScript((actor) => { try { localStorage.setItem("xr-actor", actor); } catch { /* ignore */ } }, o.actor || "user-A");
  const p = await ctx.newPage(); p._errs = [];
  p.on("pageerror", (e) => p._errs.push("pageerror: " + e.message));
  p.on("console", (m) => { if (m.type() === "error") p._errs.push("console: " + m.text().slice(0, 160)); });
  p.on("response", (r) => { if (r.status() >= 400) p._errs.push(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`); });
  return { ctx, p };
};
const ready = (p) => p.waitForFunction(() => !document.querySelector('[aria-busy="true"]') && (document.querySelector("[data-tree], [data-list]") || /No structure yet|could not load/.test(document.querySelector("main")?.textContent ?? "")), null, { timeout: 60000 });
const openK4 = async (o) => { const x = await ctxFor(o); const t0 = Date.now(); await x.p.goto(`${BASE}/structure`); await ready(x.p); x.ms = Date.now() - t0; await x.p.waitForTimeout(300); return x; };
const tips = (p) => p.evaluate(() => [...document.querySelectorAll("[role=tooltip], [data-control-reason]")].filter((e) => e.getBoundingClientRect().width > 0).map((e) => ({ text: e.innerText.trim().slice(0, 200), controls: e.querySelectorAll("a, button, input, [tabindex]").length })));
const metrics = (p) => p.evaluate(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const main = document.querySelector("main") || document.body;
  const sizes = new Set(); const tw = document.createTreeWalker(main, NodeFilter.SHOW_TEXT); while (tw.nextNode()) { const e = tw.currentNode.parentElement; if (e && tw.currentNode.textContent.trim() && vis(e)) sizes.add(getComputedStyle(e).fontSize); }
  const see = [...document.querySelectorAll("[data-see-where]")].filter(vis).map((e) => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; });
  return { sideways: document.documentElement.scrollWidth > innerWidth + 1, sizes: [...sizes].sort(), h1: [...document.querySelectorAll("h1")].filter(vis).map((h) => h.textContent.trim()), seeLinks: see.length, seeSmallest: see.sort((a, b) => a.h - b.h)[0] };
});
const axe = async (p) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.impact} ${v.id} (${v.nodes.length}): ${v.nodes[0]?.target}`);
(async () => {
  browser = await chromium.launch(require(STUDIO + "/acceptance/lib/launch-options.cjs").launchOptions({ headless: true }));
  let bad = 0; const must = (k, ok, v) => { if (!ok) bad++; note(`${ok ? "OK" : "NOT"} ${k}`, v); };
  try {
    // 1. Configuration author opens Program structure; nothing hovered.
    const { ctx, p, ms } = await openK4({ width: 1440 });
    const rows = await p.locator("[data-row]").count();
    const greyed = p.locator("[data-row]").filter({ has: p.locator("[data-see-where]") });
    const nGreyed = await greyed.count();
    const names = await greyed.locator("[data-name]").allTextContents();
    note("settled ms · rows · rows with a greyed action and a See where used link", { ms, rows, nGreyed, names: names.slice(0, 12) });
    must("nothing hovered: no tooltip shown, every greyed row shows its See where used link", (await tips(p)).length === 0 && nGreyed > 0 && (await greyed.locator("[data-see-where]:visible").count()) === nGreyed, { tips: await tips(p), visible: await greyed.locator("[data-see-where]:visible").count() });
    // 2. Hover each greyed control: the tooltip holds the reason as text, 0 controls.
    const hovered = [];
    for (let i = 0; i < nGreyed; i++) {
      const r = greyed.nth(i); await r.evaluate((e) => e.scrollIntoView({ block: "center" }));
      const ctl = r.locator("[data-action]").first(); await p.mouse.move(0, 0); await p.waitForTimeout(150);
      await ctl.hover(); await p.waitForTimeout(700);
      const t = await tips(p);
      hovered.push({ name: names[i], disabled: await ctl.evaluate((e) => e.disabled || e.getAttribute("aria-disabled") === "true"), word: (await ctl.innerText()).trim(), tip: t[0]?.text, controls: t.reduce((s, x) => s + x.controls, 0) });
      await p.mouse.move(0, 0); await p.keyboard.press("Escape"); await p.waitForTimeout(150);
    }
    note("hover on each greyed control: word, tooltip, controls inside", hovered);
    must("BIC-14: every greyed control's tooltip says why, as text only (0 links or buttons)", hovered.every((h) => h.disabled && h.tip && h.controls === 0), hovered.filter((h) => !(h.disabled && h.tip && h.controls === 0)));
    // 3. Keyboard only: the tree's Tab stop, ↓ to the first greyed row, Tab to the greyed control (reason shows), Tab to the link, Enter.
    const target = names[0];
    await p.mouse.move(0, 0); await p.locator("[data-row] [data-edit]").first().focus();
    for (let i = 0; i < 60 && !(await p.evaluate((n) => document.activeElement?.closest("[data-row]")?.querySelector("[data-name]")?.textContent === n, target)); i++) { await p.keyboard.press("ArrowDown"); await p.waitForTimeout(50); }
    await p.keyboard.press("Tab"); await p.waitForTimeout(500);
    const onFocus = await tips(p);
    await p.keyboard.press("Tab"); await p.waitForTimeout(200);
    const focused = await p.evaluate(() => ({ see: document.activeElement?.hasAttribute("data-see-where"), name: document.activeElement?.textContent.trim(), ring: getComputedStyle(document.activeElement).outlineStyle + " " + getComputedStyle(document.activeElement).boxShadow.slice(0, 40) }));
    note("keyboard: tooltip on focus of the greyed control; the next Tab", { onFocus, focused });
    const t1 = Date.now(); await p.keyboard.press("Enter");
    const panel = p.locator("aside[aria-label$='details'] [data-where-panel]");
    await panel.waitFor({ timeout: 15000 }); await p.waitForFunction(() => !document.querySelector("[data-where-panel] [role=status]"), null, { timeout: 15000 }).catch(() => {});
    const panelText = (await panel.innerText()).replace(/\s+/g, " ").slice(0, 400);
    note("Enter on See where used: ms, panel text", { ms: Date.now() - t1, panelText });
    must("keyboard reaches See where used after the greyed control, and Enter opens the where-used list", onFocus.length > 0 && onFocus.every((x) => x.controls === 0) && focused.see && /See where used/.test(focused.name) && panelText.length > 20, null);
    await p.screenshot({ path: `${out}/k4-where-used-open-1440-run${run}.png` });
    note("axe with the where-used panel open (1440)", await axe(p));
    // Close, focus returns?
    await p.keyboard.press("Escape"); await p.waitForTimeout(300);
    note("after Escape: panel open? focus on", { open: await panel.isVisible().catch(() => false), focus: await p.evaluate(() => String(document.activeElement?.getAttribute("aria-label") || document.activeElement?.textContent || document.activeElement?.tagName || "").trim().slice(0, 60)) });
    // 4. Mouse: double click on the link → one panel, no error; reload; Back.
    await p.locator("aside[aria-label$='details']").getByRole("button", { name: "Close the details" }).click().catch(() => {});
    const link = greyed.first().locator("[data-see-where]"); await link.dblclick(); await panel.waitFor({ timeout: 15000 }); await p.waitForTimeout(400);
    note("double click on See where used: panels open, errors", { panels: await p.locator("[data-where-panel]").count(), errs: p._errs.filter((e) => !/^4\d\d GET \/api\/(auth|platform)/.test(e)) });
    const url = p.url(); await p.reload(); await ready(p); await p.waitForTimeout(400);
    note("reload with where-used open: address, panel still open, link visible", { url: url.replace(BASE, ""), panel: await p.locator("[data-where-panel]").count(), link: await greyed.first().locator("[data-see-where]").isVisible() });
    await p.goBack(); await p.waitForTimeout(600);
    note("Back after reload: address", p.url().replace(BASE, ""));
    await ctx.close();
    // 5. The Approver (read-only on structure): what the greyed rows show.
    { const { ctx, p } = await openK4({ width: 1440, actor: "user-B" });
      const g = p.locator("[data-row]").filter({ has: p.locator("[data-see-where]") });
      note("Approver: rows · See where used links · actions shown", { rows: await p.locator("[data-row]").count(), see: await g.count(), actions: (await p.locator("[data-row] [data-action]").allInnerTexts()).slice(0, 4), tips: await tips(p) });
      await ctx.close(); }
    // 6. The page at four widths: axe, sideways scroll, type sizes, the link's size.
    for (const width of [1440, 1024, 720, 375]) {
      const { ctx, p } = await openK4({ width });
      const m = await metrics(p); const a = await axe(p);
      await p.screenshot({ path: `${out}/k4-structure-${width}-run${run}.png`, fullPage: width === 375 });
      note(`page @${width}`, { axe: a, ...m, errs: p._errs.filter((e) => !/^4\d\d GET \/api\/(auth|platform)/.test(e)) });
      if (width !== 720 && a.length) bad++;
      await ctx.close();
    }
  } catch (e) { bad++; note("walk error", e.message.slice(0, 300)); }
  await browser.close();
  note("NOT lines", bad); process.exit(bad ? 1 : 0);
})();
