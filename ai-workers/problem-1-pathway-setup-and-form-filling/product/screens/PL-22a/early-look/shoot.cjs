// PL-22a early look: before/after screenshots at 1440x900, measurements and axe counts.
// node shoot.cjs <before|after> <outdir> [css] [width]
const S = "/home/user/xpatready/ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio";
const { chromium } = require(S + "/node_modules/playwright");
const fs = require("fs");
const [mode, out, cssPath, wArg] = process.argv.slice(2);
const W = Number(wArg || 1440), H = 900;
const BASE = "http://localhost:4466";
const css = mode === "after" ? fs.readFileSync(cssPath, "utf8") : "";
const axeSrc = fs.readFileSync(S + "/node_modules/axe-core/axe.min.js", "utf8");
fs.mkdirSync(out, { recursive: true });

async function settle(p) {
  await p.waitForLoadState("networkidle").catch(() => {});
  await p.waitForTimeout(1200);
  if (css) await p.addStyleTag({ content: css });
  await p.waitForTimeout(300);
}

async function measure(p) {
  return p.evaluate(() => {
    const main = document.querySelector("main") || document.body;
    const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
    const sizes = {}, radii = {}, btnH = {};
    for (const el of main.querySelectorAll("*")) {
      if (!vis(el)) continue;
      const s = getComputedStyle(el);
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (own) sizes[s.fontSize] = (sizes[s.fontSize] || 0) + 1;
      const r = s.borderTopLeftRadius;
      if (r && r !== "0px" && (s.borderTopWidth !== "0px" || s.backgroundColor !== "rgba(0, 0, 0, 0)")) radii[r] = (radii[r] || 0) + 1;
    }
    for (const b of main.querySelectorAll('button, a[data-slot="button"], [data-slot="button"]')) {
      if (!vis(b)) continue; const h = Math.round(b.getBoundingClientRect().height) + "px"; btnH[h] = (btnH[h] || 0) + 1;
    }
    const h1 = main.querySelector("h1");
    const h1r = h1 && h1.getBoundingClientRect();
    const h1s = h1 && getComputedStyle(h1);
    const h2 = [...main.querySelectorAll("h2")].filter(vis).map((e) => getComputedStyle(e).fontSize + "/" + getComputedStyle(e).fontWeight);
    // the content column: the widest direct block under main after the where-line
    const kids = [...main.children].filter((e) => !e.matches("[data-where]") && vis(e));
    const col = kids[0] ? kids[0].getBoundingClientRect() : null;
    // words in first viewport (inside main)
    let words = 0; const tw = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    while (tw.nextNode()) { const n = tw.currentNode; const pe = n.parentElement; if (!pe || !vis(pe)) continue; const r = pe.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) words += n.textContent.trim().split(/\s+/).filter(Boolean).length; }
    const filled = [...main.querySelectorAll('[data-slot="button"]')].filter((b) => vis(b) && /bg-primary(\s|$)/.test(b.className) && b.getBoundingClientRect().top < innerHeight).length;
    const where = document.querySelector("main > [data-where]");
    const wr = where && where.getBoundingClientRect();
    return {
      title: document.title, h1: h1 ? { text: h1.textContent.trim().slice(0, 60), y: Math.round(h1r.top), x: Math.round(h1r.left), size: h1s.fontSize, weight: h1s.fontWeight, font: h1s.fontFamily.split(",")[0] } : null,
      h2, column: col ? { left: Math.round(col.left), width: Math.round(col.width) } : null,
      sizes, radii, buttonHeights: btnH, wordsFirstViewport: words, filledButtonsFirstViewport: filled,
      whereLine: wr ? { y: Math.round(wr.top), h: Math.round(wr.height) } : null,
      sideScroll: document.documentElement.scrollWidth > innerWidth,
      ribbon: !!document.querySelector("[data-sample-ribbon]") && vis(document.querySelector("[data-sample-ribbon]")),
    };
  });
}

async function axe(p) {
  await p.addScriptTag({ content: axeSrc });
  return p.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
    const v = r.violations.filter((x) => x.impact === "serious" || x.impact === "critical");
    return { serious: v.filter((x) => x.impact === "serious").reduce((a, x) => a + x.nodes.length, 0), critical: v.filter((x) => x.impact === "critical").reduce((a, x) => a + x.nodes.length, 0), rules: v.map((x) => `${x.id}(${x.impact},${x.nodes.length})`) };
  });
}

(async () => {
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, bypassCSP: true });
  const p = await ctx.newPage();
  const st = await (await fetch(BASE + "/api/demo/status", { headers: { "x-actor": "user-A" } })).json();
  const family = st.story && st.story.cases && st.story.cases.family;
  await p.goto(BASE); await p.evaluate(() => localStorage.setItem("xr-actor", "user-A"));
  const shots = [["S-A", "/", "user-A"], ["S-B", "/structure", "user-A"], ["S-C", "/cases", "user-O"], ["S-D", `/cases/${family}`, "user-O"], ["S-E", `/cases/${family}/questionnaire`, "user-P"]];
  const res = {};
  for (const [k, path, who] of shots) {
    await p.goto(BASE); await p.evaluate((a) => localStorage.setItem("xr-actor", a), who);
    await p.goto(BASE + path); await settle(p);
    await p.screenshot({ path: `${out}/${k}-${mode}.png` });
    res[k] = { path, ...(await measure(p)), axe: await axe(p) };
    console.error(k, "done");
  }
  fs.writeFileSync(`${out}/measure-${mode}-${W}.json`, JSON.stringify(res, null, 1));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
