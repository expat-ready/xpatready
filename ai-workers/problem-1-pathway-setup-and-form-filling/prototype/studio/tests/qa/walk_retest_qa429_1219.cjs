// qa QA-RETEST-FIXED (b), 19 Dec: QA-429 by screens. On the finished story's family case, the case officer opens "Record the
// submission…": each person's "UCI" box starts from that person's own UCI answer, still editable, with the hint that says
// so. Nothing is saved (the dialog is closed with Escape). 1440 and 390 px. Isolated golden copy only, never :4400:
//   zsh tools/isolated.sh qa_g5 4476 start --ttl 60 PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on \
//     && bash tools/demo-golden.sh 4476 && node tests/qa/walk_retest_qa429_1219.cjs 4476 [shots]
const STUDIO = require("path").resolve(__dirname, "../..");
const fs = require("fs");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const launch = require(STUDIO + "/acceptance/lib/launch-options.cjs");
const PORT = process.argv[2] || "4476", SHOTS = process.argv[3] || "", BASE = `http://localhost:${PORT}`;
const res = []; const ok = (n, p, d = "") => { res.push(p); console.log(`${p ? "PASS" : "FAIL"}  ${n}${d ? `  (${String(d).replace(/\s+/g, " ").slice(0, 240)})` : ""}`); };
(async () => {
  const b = await chromium.launch(launch.launchOptions({ headless: true }));
  const family = (await (await fetch(`${BASE}/api/demo/status`, { headers: { "x-actor": "user-A" } })).json()).story?.cases?.family;
  if (!family) { console.log("STOP  no finished story"); process.exit(2); }
  try {
    for (const w of [1440, 390]) {
      const c = await b.newContext({ viewport: { width: w, height: w > 500 ? 900 : 844 } });
      await c.addInitScript(() => { if (!sessionStorage.getItem("qa")) { localStorage.setItem("xr-actor", "user-O"); sessionStorage.setItem("qa", "1"); } });
      const p = await c.newPage();
      await p.goto(`${BASE}/cases/${family}`, { waitUntil: "networkidle" }); await p.waitForTimeout(1200);
      const btn = p.getByRole("button", { name: /^Record the submission/ }).first();
      if (!(await btn.count())) { ok(`QA-429 a "Record the submission…" button is on the family case @${w}`, false, "none"); await c.close(); continue; }
      await btn.scrollIntoViewIfNeeded(); await btn.click();
      const dlg = p.locator('[role="dialog"]'); await dlg.waitFor({ timeout: 15_000 }); await p.waitForTimeout(800);
      const boxes = dlg.getByLabel(/’s UCI$/);
      const n = await boxes.count(); const vals = [];
      for (let i = 0; i < n; i++) vals.push(await boxes.nth(i).inputValue());
      const text = await dlg.innerText();
      if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: `${SHOTS}/qa429-record-${w}.png`, fullPage: false }); }
      ok(`QA-429 every person's UCI box starts from their answer (not empty) @${w}`, n > 0 && vals.every((v) => /^\d{8,10}$/.test(v.replace(/\D/g, ""))), `${n} boxes: ${vals.join(", ")}`);
      ok(`QA-429 the hint says it comes from the person's answers @${w}`, /From this person’s answers; change it if IRCC gave another/.test(text));
      if (n) { await boxes.first().fill("1234567890"); ok(`QA-429 the box stays editable @${w}`, (await boxes.first().inputValue()) === "1234567890"); }
      await p.keyboard.press("Escape"); await c.close();
    }
  } finally { await b.close(); }
  const f = res.filter((x) => !x).length; console.log(`${res.length - f} passed, ${f} failed`); process.exit(f ? 1 : 0);
})();
