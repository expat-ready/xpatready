# PL-22a early look: the method (the injected stylesheet and the two scripts)

Kept as a record (this branch is records only: `product/tools/records-only.sh` counts only .md, images, .txt and .html under `product/` as records). To re-run, copy each block to a file outside the repository (`early-look.css`, `shoot.cjs`, `panels.cjs`), start an isolated copy with the finished story (`zsh studio/tools/isolated.sh pl22a 4466 start && bash studio/tools/demo-golden.sh 4466`), then:

```bash
node shoot.cjs before out
node shoot.cjs after out early-look.css
node shoot.cjs before out375 '' 375
node shoot.cjs after out375 early-look.css 375
node panels.cjs - 1440; node panels.cjs early-look.css 1440; node panels.cjs - 1024; node panels.cjs early-look.css 1024
```

The scripts use the studio's own `playwright` and `axe-core` packages and the pre-installed Chromium (`/opt/pw-browsers/chromium`; on the Mac drop `executablePath`). `bypassCSP: true` is set on the test browser context only, so axe can be injected; the app's CSP is unchanged. The family case id and the actors (`user-A` configuration author, `user-O` case officer, `user-P` the case's client) are this copy's; `shoot.cjs` reads the case id from `/api/demo/status` (`panels.cjs` has it written in: replace it on another copy).

## early-look.css (the one injected stylesheet, pass 3)

```css
/* PL-22a early look: the ONE stylesheet injected in the page (Playwright page.addStyleTag) for the "after" shots.
   Not loaded by the app; no product source changes. Values: design/production-look-patterns-2026-12.md §6. */

/* Radius: three steps, 4 / 8 / full (drop 6 and 12). Tailwind v4 reads these variables behind rounded-*. */
:root { --radius-xs: 4px; --radius-sm: 4px; --radius-md: 8px; --radius-lg: 8px; --radius-xl: 8px; --radius-2xl: 8px; --radius: 8px; }

/* Type scale 12/14/16/18/20/24 only: off-scale classes remapped by class. */
[class~="text-[10px]"], [class~="text-[11px]"] { font-size: 12px !important; line-height: 16px !important; }
[class~="text-[13px]"] { font-size: 14px !important; line-height: 20px !important; }
[class~="text-3xl"], [class~="text-4xl"] { font-size: 24px !important; line-height: 32px !important; }

/* Roles: page title 24/600, section heading 18/600 (headings stay Inter: Proxima Nova is not in the app, PL-21 Q1). */
main h1 { font-size: 24px !important; line-height: 32px !important; font-weight: 600 !important; letter-spacing: 0 !important; }
main h2[class~="text-lg"], main h2[class~="text-xl"], main h2[class~="text-base"] { font-size: 18px !important; line-height: 28px !important; font-weight: 600 !important; }

/* Controls: 36 default, 32 compact. */
/* From 768 px up and in Tailwind's utilities layer, so the app's own 44 px touch sizes (max-sm:h-11, min-h-11) keep
   winning on phones (review I6 on #6647: unlayered, this rule had shrunk them to 36 at 375). */
@media (min-width: 768px) { @layer utilities { [data-slot="button"] { height: 36px; min-height: 36px; } [data-slot="button"][class~="h-8"] { height: 32px; min-height: 32px; } } }
/* Raw <button>s outside the component: nothing under 24 (WCAG 2.5.8), the 28 px ones (h-7) to the 32 compact step.
   In Tailwind's utilities layer, so a button's own min-h-* class still wins (unlayered CSS would beat every utility). */
@layer utilities { main button { min-height: 24px; } main button[class~="h-7"], main a[class~="h-7"] { height: 32px; min-height: 32px; } }

/* Chrome and width: from 768 px up only. Below it the app's own narrow layout (and the Sample band) stay as they are:
   the header has no room for a badge at 375 px (pass 1 measured sideways scroll there). */
@media (min-width: 768px) {
/* Sample note: the band goes; a "Sample data" badge sits in the header. */
[data-sample-ribbon] { display: none !important; }
header[data-app-name] > div.ml-auto { order: 3; margin-left: 12px !important; }
header[data-app-name]::after {
  content: "Sample data"; order: 2; margin-left: auto; flex-shrink: 0;
  font: 600 12px/16px var(--font-sans, Inter, sans-serif); padding: 4px 8px; border-radius: 4px;
  color: var(--color-text-warn); background: color-mix(in srgb, var(--color-warn) 15%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-warn) 40%, transparent);
}

/* Widths: work pages fill the column with 24 px gutters; reading (client) pages 640 max. */
main { padding-left: 24px !important; padding-right: 24px !important; }
main [class~="mx-auto"][class~="max-w-5xl"] { max-width: none !important; }
main [class~="max-w-xl"][class~="mx-auto"] { max-width: 640px !important; }
main [class~="mx-auto"][class~="max-w-7xl"] { max-width: none !important; }

/* The where-line (frame.tsx, main > [data-where]) faked by CSS only. §6's chrome budget: header + ONE 40 px context row.
   Pages without the release band: the where-line itself becomes that 40 px row. Pages with the band (Content): the
   where-line is laid over the band's empty middle, so crumbs and release state share one row. Fixed positioning is the
   fake (it would not scroll away); the real change is in frame.tsx and App.tsx (one context row component), PL-22a proper. */
main > [data-where] { min-height: 40px; height: 40px; padding-top: 0 !important; padding-bottom: 0 !important; font-size: 14px; }
[data-frame] > header + div[role="status"], [data-frame] > div[role="status"] { min-height: 40px; padding-top: 0 !important; padding-bottom: 0 !important; font-size: 14px !important; }
@media (min-width: 1024px) {
[data-frame]:has(> div[role="status"]) main > [data-where] {
  position: fixed !important; top: 56px; left: 480px; right: 300px; z-index: 31;
  margin: 0 !important; padding: 0 12px !important; border: 0 !important; background: transparent !important;
}
}
}
```

## shoot.cjs (shots, measurements, axe)

```js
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
```

## panels.cjs (type sizes per bordered panel, BIC-19)

```js
const S = "/home/user/xpatready/ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio";
const { chromium } = require(S + "/node_modules/playwright"); const fs = require("fs");
const css = process.argv[2] && process.argv[2] !== '-' ? fs.readFileSync(process.argv[2], "utf8") : "";
(async () => { const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
 const p = await (await b.newContext({ viewport: { width: Number(process.argv[3] || 1440), height: 900 }, bypassCSP: true })).newPage();
 const F = "890dd2bd-9ab8-4eee-ba30-b87d1489f77b"; const out = {};
 for (const [k, path, who] of [["S-A", "/", "user-A"], ["S-B", "/structure", "user-A"], ["S-C", "/cases", "user-O"], ["S-D", `/cases/${F}`, "user-O"], ["S-E", `/cases/${F}/questionnaire`, "user-P"]]) {
  await p.goto("http://localhost:4466"); await p.evaluate((a) => localStorage.setItem("xr-actor", a), who);
  await p.goto("http://localhost:4466" + path); await p.waitForLoadState("networkidle"); await p.waitForTimeout(1200);
  if (css) { await p.addStyleTag({ content: css }); await p.waitForTimeout(300); }
  out[k] = await p.evaluate(() => {
   const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; };
   const panels = [...document.querySelectorAll("main [class~='border'][class*='rounded']")].filter((e) => vis(e) && e.getBoundingClientRect().height > 60 && e.getBoundingClientRect().top < innerHeight);
   const res = panels.map((pn) => { const s = new Set(); for (const e of pn.querySelectorAll("*")) { if (!vis(e)) continue; if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) s.add(getComputedStyle(e).fontSize); } return [...s].sort(); });
   return { panels: res.length, over3: res.filter((x) => x.length > 3).length, max: Math.max(0, ...res.map((x) => x.length)), worst: res.sort((a, b) => b.length - a.length)[0] };
  });
 } console.log(JSON.stringify(out)); await b.close(); })();
```
