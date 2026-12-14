// qa M3-UI round 5, ADOPT-04: is the find box's placeholder cut off only while the split page loads, or once it has settled?
// PF-30s F12 measures the moment [data-find] is attached. This probe measures the same thing then, after 1 s, and after the
// page is idle with fonts loaded, at 768, 850 and 1024 px, with the long staff name PF-30s uses. Isolated copy only.
//   node probe-a4-placeholder.cjs <port>   (copy started with PLATFORM_IDENTITY=local; Sample firms seeded by the copy or a check)
const STUDIO = require("path").resolve(__dirname, "../../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const port = process.argv[2];
if (!port || port === "4400") { console.log("usage: <port, never 4400>"); process.exit(2); }
const BASE = `http://localhost:${port}`;
const LONG = "Second representative of the Sample firm (Sample)";
const clipOf = (p) => p.evaluate(() => {
  const i = document.querySelector("[data-find-input]"); if (!i || i.getBoundingClientRect().width === 0) return { clip: null };
  const s = getComputedStyle(i), c = document.createElement("canvas").getContext("2d"); c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  const room = i.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
  return { clip: Math.max(0, Math.ceil(c.measureText(i.placeholder).width - room)), inputW: Math.round(i.getBoundingClientRect().width), placeholder: i.placeholder, fontsReady: document.fonts.status, skeleton: !!document.querySelector('[role=status][aria-label="Loading the page"], [data-page-loading]') };
});
(async () => {
  const email = process.argv[3];
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
  const { token } = await r.json(); if (!token) { console.log("sign-in refused"); process.exit(2); }
  const browser = await chromium.launch(require(STUDIO + "/acceptance/lib/launch-options.cjs").chromiumOptions());
  let cut = 0;
  for (const w of [768, 850, 1024]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }); const p = await ctx.newPage();
    await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3600000 })), token);
    await p.route("**/api/platform/me", async (rt) => { const res = await rt.fetch(); const j = await res.json(); await rt.fulfill({ response: res, json: { ...j, displayName: LONG } }); });
    await p.goto(`${BASE}/home`); await p.locator("[data-find]").waitFor({ state: "attached", timeout: 30000 });
    const atAttach = await clipOf(p); await p.waitForTimeout(1000); const after1s = await clipOf(p);
    await p.waitForLoadState("networkidle"); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500); const settled = await clipOf(p);
    await p.screenshot({ path: `${process.argv[4] || "."}/a4-findbox-${w}.png`, clip: { x: 0, y: 0, width: w, height: 80 } });
    console.log(`${w} px | at attach ${JSON.stringify(atAttach)} | after 1 s ${JSON.stringify(after1s)} | settled ${JSON.stringify(settled)}`);
    if (settled.clip) cut++;
    await ctx.close();
  }
  await browser.close();
  console.log(cut ? `FAIL QA-1290: the placeholder measures cut off at ${cut} of 3 widths` : "PASS QA-1290: the placeholder fits at 768, 850 and 1024 px"); process.exit(cut ? 1 : 0);
})();
