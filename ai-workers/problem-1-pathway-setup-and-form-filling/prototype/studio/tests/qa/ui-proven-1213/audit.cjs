// qa UI-proven audit (P-1009): per screen, at 1440 / 1024 / 375 (+ 720 = 1440 at 200 % zoom): screenshot, axe, layout metrics, keyboard focus.
// usage: node audit.cjs <port> <outdir> <name> <path> [actor] [staffActor] [waitSelector]
const STUDIO = require("path").resolve(__dirname, "../../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const { default: AxeBuilder } = require(STUDIO + "/node_modules/@axe-core/playwright");
const fs = require("fs");
const [port, out, screenName, path, actor, staffActor, waitSel] = process.argv.slice(2);
const BASE = `http://localhost:${port}`;
fs.mkdirSync(out, { recursive: true }); fs.mkdirSync("/tmp/qa-ui-proven/full", { recursive: true });
(async () => {
  let token = null;
  if (staffActor && staffActor !== "-") {
    const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: staffActor, secondStep: true }) });
    token = (await r.json()).token;
  }
  const b = await chromium.launch(require(STUDIO + "/acceptance/lib/launch-options.cjs").launchOptions({ headless: true }));
  const res = { name: screenName, path, widths: {} };
  for (const w of [1440, 1024, 720, 375]) {
    const ctx = await b.newContext({ viewport: { width: w, height: w === 375 ? 812 : 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
    if (actor && actor !== "-") await ctx.addInitScript((a) => { try { localStorage.setItem("xr-actor", a); } catch { /* storage blocked: ignore */ } }, actor);
    if (token) await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3600000 })); }, token);
    const p = await ctx.newPage(); const errs = [];
    p.on("pageerror", (e) => errs.push("pageerror: " + e.message));
    p.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text().slice(0, 200)); });
    const t0 = Date.now();
    await p.goto(BASE + path, { waitUntil: "domcontentloaded" });
    if (waitSel && waitSel !== "-") await p.locator(waitSel).first().waitFor({ timeout: 60000 }).catch(() => errs.push("wait: " + waitSel + " not seen"));
    await p.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});
    const loadMs = Date.now() - t0;
    await p.waitForTimeout(800);
    await p.screenshot({ path: `${out}/${screenName}-${w}.png` });
    if (w === 375 || w === 1440) await p.screenshot({ path: `/tmp/qa-ui-proven/full/${screenName}-${w}-full.png`, fullPage: true });
    const m = await p.evaluate(() => {
      const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
      const main = document.querySelector("main") || document.body;
      const btns = [...document.querySelectorAll("button, a[role=button], [data-slot=button]")].filter(vis);
      const filled = btns.filter((e) => { const bg = getComputedStyle(e).backgroundColor; const m = bg.match(/rgba?\(([^)]+)\)/); if (!m) return false; const [r, g, bb, a] = m[1].split(",").map(Number); if (a === 0) return false; const lum = (0.299 * r + 0.587 * g + 0.114 * bb); return lum < 140; });
      const targets = [...document.querySelectorAll("a[href], button, input, select, textarea, [role=button], summary")].filter(vis).map((e) => { const r = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute("aria-label") || e.tagName).trim().slice(0, 40), h: Math.round(r.height), w: Math.round(r.width), tag: e.tagName, inline: e.tagName === "A" && getComputedStyle(e).display === "inline" }; });
      const small = targets.filter((x) => (x.h < 24 || x.w < 24) && !x.inline);
      const filledSmall = filled.map((e) => ({ t: e.textContent.trim().slice(0, 40), h: Math.round(e.getBoundingClientRect().height) })).filter((x) => x.h < 44);
      const sizes = new Set(); const tw = document.createTreeWalker(main, NodeFilter.SHOW_TEXT); while (tw.nextNode()) { const e = tw.currentNode.parentElement; if (e && tw.currentNode.textContent.trim() && vis(e)) sizes.add(getComputedStyle(e).fontSize); }
      const text = main.innerText || "";
      const uuids = (text.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g) || []).length;
      const longIds = (text.match(/\b[A-Z0-9]{2,}-[0-9]{4,}-[0-9]{4,}\b|\b[0-9]{9,}\b/g) || []).slice(0, 5);
      const blank = [...document.querySelectorAll("a[target=_blank]")].filter(vis).map((a) => a.getAttribute("href"));
      const reds = [...main.querySelectorAll("*")].filter(vis).filter((e) => { const c = getComputedStyle(e).color.match(/\d+/g); return c && +c[0] > 170 && +c[1] < 80 && +c[2] < 80 && e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); }).map((e) => e.textContent.trim().slice(0, 50)).slice(0, 8);
      return {
        sideways: document.documentElement.scrollWidth > innerWidth + 1, scrollW: document.documentElement.scrollWidth,
        h1: [...document.querySelectorAll("h1")].filter(vis).map((h) => h.textContent.trim().slice(0, 80)),
        headings: [...document.querySelectorAll("h1,h2,h3,h4")].filter(vis).map((h) => h.tagName + ":" + h.textContent.trim().slice(0, 50)).slice(0, 40),
        filled: filled.map((e) => e.textContent.trim().slice(0, 40)), filledSmall, small: small.slice(0, 15), smallCount: small.length,
        typeSizes: [...sizes], uuids, longIds, blank, reds, words: text.split(/\s+/).filter(Boolean).length,
        title: document.title, lang: document.documentElement.lang,
      };
    });
    let axe = null;
    if (w !== 720) { const a = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze(); axe = a.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, first: String(v.nodes[0]?.target), html: (v.nodes[0]?.html || "").slice(0, 160) })); }
    let focus = null;
    if (w === 1440) {
      focus = []; await p.mouse.click(1, 1).catch(() => {});
      for (let i = 0; i < 25; i++) { await p.keyboard.press("Tab"); focus.push(await p.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const s = getComputedStyle(e); const vis = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== "none"); return { t: (e.textContent || e.getAttribute("aria-label") || e.tagName).trim().slice(0, 30), vis }; })); }
    }
    res.widths[w] = { loadMs, errs: errs.slice(0, 8), ...m, axe, focus };
    await ctx.close();
  }
  await b.close();
  fs.writeFileSync(`/tmp/qa-ui-proven/full/${screenName}.json`, JSON.stringify(res, null, 1));
  const s = (w) => res.widths[w];
  console.log(JSON.stringify({ name: screenName, load: s(1440).loadMs, h1: s(1440).h1, filled1440: s(1440).filled, sideways: [1440, 1024, 720, 375].map((w) => s(w).sideways ? `${w}:${s(w).scrollW}` : null).filter(Boolean), axe1440: s(1440).axe.map((v) => `${v.id}/${v.impact}/${v.n}`), axe375: s(375).axe.map((v) => `${v.id}/${v.impact}/${v.n}`), small375: s(375).smallCount, filledSmall375: s(375).filledSmall, types: s(1440).typeSizes, uuids: s(1440).uuids, longIds: s(1440).longIds, blank: s(1440).blank, reds: s(1440).reds, errs: s(1440).errs, focusNoVis: (s(1440).focus || []).filter((f) => f && !f.vis).map((f) => f.t).slice(0, 6), words: s(1440).words }, null, 0));
})().catch((e) => { console.error("AUDIT ERROR", e); process.exit(1); });
