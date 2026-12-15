// qa capability GJ14-RETEST, 15 Dec: PL-22b's Done-when axe line, which its own check (static) does not run: axe
// colour contrast 0 violations at 1440, 1024 and 375 px on /cases/<id> and /content, on an isolated copy (never :4400).
// Run from prototype/:
//   zsh studio/tools/isolated.sh qa_pl22b 4474 start --ttl 30 AI_LIVE=off && trap 'zsh studio/tools/isolated.sh qa_pl22b 4474 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_pl22b_contrast.ts 4474 xr_studio_qa_pl22b
import { createRequire } from "node:module";
import { chromium } from "playwright";
import { AUTHOR, PORT, DB, call, needVisitorVisa, ok, openCase, rec, sql } from "../../acceptance/lib/m3.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
if (PORT === 4400 || DB === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
if (!sql(`select r.id from config_release r join combination c on c.id = r.combination_id where c.combination_key = 'vv.single' and r.status = 'RELEASED'`)?.trim()) {
  const l = await call("POST", "/demo/load", { sample: "configured" }, AUTHOR); ok("setup: Demo › Load the configured checkpoint (not under test)", l.status < 300, l.status);
}
const c = await openCase(needVisitorVisa());
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
for (const [path, actor] of [[`/cases/${c.id}`, c.officer], ["/content", AUTHOR]] as const) {
  for (const w of [1440, 1024, 375]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
    await ctx.addInitScript((a) => localStorage.setItem("xr-actor", a), actor);
    const page = await ctx.newPage(); await page.goto(`${BASE}${path}`); await page.waitForLoadState("networkidle"); await page.waitForTimeout(800);
    const v = (await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze()).violations;
    ok(`PL-22b axe: colour contrast on ${path.replace(c.id, "<id>")} at ${w} px: 0 violations`, v.length === 0 && (await page.locator("main").count()) > 0, v.map((x) => `${x.id}: ${x.nodes.length} ${x.nodes[0]?.target}`));
    await ctx.close();
  }
}
await browser.close();
process.exit(rec.summary() ? 1 : 0);
