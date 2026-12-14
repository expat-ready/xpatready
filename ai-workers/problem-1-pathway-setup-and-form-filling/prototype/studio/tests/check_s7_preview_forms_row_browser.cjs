// MINOR-BATCH-S7, QA-282 (C4.6 Preview › Forms and coverage): at 1024 px a form's line keeps its name readable (the name's
// button at least 16rem wide, the name never one word a line) and the Applies pill does not cover the name; at 1440 px the
// same line still fits on one row (the fail side: the fix only wraps where the row is too narrow).
// Isolated copy only (never :4400):
//   zsh studio/tools/isolated.sh s7 4462 start AI_LIVE=off PLATFORM_IDENTITY=local && \
//   node studio/tests/check_s7_preview_forms_row_browser.cjs 4462 xr_studio_s7
const STUDIO = require("path").resolve(__dirname, "..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const { execFileSync } = require("child_process");
const [port, DB] = process.argv.slice(2);
if (!port || port === "4400" || !/^xr_studio_(?!demo)\w+$/.test(DB || "")) { console.log("usage: <port, never 4400> <db>"); process.exit(2); }
const BASE = `http://localhost:${port}`;
const sql = (q) => execFileSync("psql", ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio", "-d", DB, "-At", "-c", q], { encoding: "utf8" }).trim();
let fails = 0; const ok = (name, pass, info) => { if (!pass) fails++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${info === undefined ? "" : "  " + JSON.stringify(info).slice(0, 400)}`); };

(async () => {
  const reset = await fetch(`${BASE}/api/demo/reset-to-six`, { method: "POST", headers: { "x-actor": "user-A", "content-type": "application/json" }, body: JSON.stringify({ confirm: "RESET" }) });
  ok("setup: Demo › Reset to the six", reset.status < 300, reset.status);
  const wp = sql("select id from combination where combination_key = 'vv.single'");
  const b = await chromium.launch(require(STUDIO + "/acceptance/lib/launch-options.cjs").launchOptions({ headless: true }));
  const measure = async (width) => {
    const ctx = await b.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
    await ctx.addInitScript(() => localStorage.setItem("xr-actor", "user-A"));
    const p = await ctx.newPage();
    await p.goto(`${BASE}/c/${wp}/preview?view=studio`);
    const tab = p.getByRole("button", { name: "Forms and coverage", exact: true }); await tab.waitFor({ timeout: 60_000 }); await tab.click();
    await p.locator("[data-form-name-button], button[aria-expanded]").first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(500);
    const rows = await p.evaluate(() => [...document.querySelectorAll("button[aria-expanded]")].filter((x) => x.closest(".rounded-xl")).map((btn) => {
      const name = btn.querySelector("span > span.font-medium")?.parentElement ?? btn, nb = name.getBoundingClientRect(), line = parseFloat(getComputedStyle(name).lineHeight) || 20;
      const pill = btn.nextElementSibling, pb = pill ? pill.getBoundingClientRect() : null;
      const overlap = pb ? !(pb.left >= nb.right - 1 || pb.top >= nb.bottom - 1 || pb.bottom <= nb.top + 1 || pb.right <= nb.left + 1) : false;
      return { text: btn.innerText.slice(0, 40), w: Math.round(btn.getBoundingClientRect().width), lines: Math.round(nb.height / line), overlap, sameRow: pb ? Math.abs(pb.top - btn.getBoundingClientRect().top) < 30 : true };
    }));
    await ctx.close();
    return rows;
  };
  try {
    const at1024 = await measure(1024);
    ok("QA-282 pass: at 1024 px every Forms and coverage line's name button is at least 16rem (256 px) wide and the pill covers no name",
      at1024.length > 0 && at1024.every((r) => r.w >= 255 && !r.overlap), at1024.filter((r) => r.w < 255 || r.overlap).slice(0, 5));
    ok("QA-282 pass: at 1024 px no form name takes more than 3 lines", at1024.every((r) => r.lines <= 3), at1024.map((r) => [r.text, r.lines]).filter((x) => x[1] > 3).slice(0, 5));
    const at1440 = await measure(1440);
    ok("QA-282 fail side: at 1440 px every line keeps its pill on the name's row and every name on one line (the wrap happens only where it must; review N2)", at1440.length > 0 && at1440.every((r) => r.sameRow && !r.overlap && r.lines === 1), at1440.filter((r) => !r.sameRow || r.overlap || r.lines !== 1).slice(0, 3));
  } catch (e) { fails++; console.log(`STOP  ${e.message}`); }
  await b.close();
  console.log(fails ? `\n${fails} failing` : "\nall passed");
  process.exit(fails ? 1 : 0);
})();
