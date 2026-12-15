// MINOR-SWEEP-E4 (qa close-by-evidence, 15 Dec): QA-1113, the case page's "What a release is" help button is at least
// 24 x 24 px (WCAG 2.2 SC 2.5.8) at 1440 and 375 px. FAILS while the button is 14 x 14 (main 1624c66b80), passes when fixed.
// Isolated copy only (never :4400); loads the configured checkpoint (US$0, AI_LIVE=off) unless NO_LOAD=1:
//   zsh studio/tools/isolated.sh qa_e4c 4475 start AI_LIVE=off PLATFORM_IDENTITY=local && node studio/tests/qa/minor-sweep-e4/check_qa1113_help.cjs 4475
const STUDIO = require("path").resolve(__dirname, "../../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const [port] = process.argv.slice(2);
if (!port || port === "4400") { console.log("usage: <port, never 4400>"); process.exit(2); }
const BASE = `http://localhost:${port}`;
const api = (u, body) => fetch(`${BASE}/api${u}`, { method: "POST", headers: { "x-actor": "user-A", "content-type": "application/json" }, body: JSON.stringify(body) });
(async () => {
  if (!process.env.NO_LOAD) { await api("/demo/reset", { confirm: "RESET" }); const l = await api("/demo/load", { sample: "configured" }); if (l.status !== 201) { console.log("STOP  configured load answered " + l.status); process.exit(1); } }
  const b = await chromium.launch(require(STUDIO + "/acceptance/lib/launch-options.cjs").launchOptions({ headless: true }));
  let fails = 0, caseUrl = null;
  try {
    for (const w of [1440, 375]) {
      const ctx = await b.newContext({ viewport: { width: w, height: w === 375 ? 812 : 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
      await ctx.addInitScript(() => localStorage.setItem("xr-actor", "user-O"));
      const p = await ctx.newPage();
      if (!caseUrl) { await p.goto(`${BASE}/cases`); await p.getByRole("link", { name: /Priya Raman|SAMPLE-VV-FAMILY-1/ }).first().click({ timeout: 60000 }); await p.locator("[data-overview-next]").waitFor({ timeout: 60000 }); caseUrl = p.url().split("#")[0]; }
      else { await p.goto(caseUrl); await p.locator("[data-overview-next]").waitFor({ timeout: 60000 }); }
      await p.waitForLoadState("networkidle").catch(() => {});
      const box = await p.getByRole("button", { name: "What a release is" }).first().boundingBox({ timeout: 30000 });
      const pass = !!box && box.width >= 24 && box.height >= 24; if (!pass) fails++;
      console.log(`${pass ? "PASS" : "FAIL"}  QA-1113 at ${w}: "What a release is" is ${box ? `${Math.round(box.width)} x ${Math.round(box.height)}` : "not found"} px (>= 24 x 24)`);
      await ctx.close();
    }
  } catch (e) { fails++; console.log("STOP  " + String(e).slice(0, 300)); } finally { await b.close(); }
  console.log(`${fails} failing`); process.exit(fails ? 1 : 0);
})();
