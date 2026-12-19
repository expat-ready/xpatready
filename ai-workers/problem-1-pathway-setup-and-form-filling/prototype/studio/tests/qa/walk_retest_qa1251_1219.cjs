// qa QA-RETEST-FIXED (b), 19 Dec: QA-1251 by screens. The firm's Owner, Settings › Import › New import, chooses open cases,
// uploads a small file, goes through Columns (and Programs) to Preview: the run button counts cases ("Import 1 case",
// "Import 0 cases"), never people, and no people merge note shows. Nothing is run (Preview only). 1440 and 390 px.
// Isolated copy only, never :4400:
//   zsh tools/isolated.sh qa_g5 4476 start --ttl 60 PLATFORM_IDENTITY=local … && node tests/qa/walk_retest_qa1251_1219.cjs 4476 [shots]
const STUDIO = require("path").resolve(__dirname, "../..");
const fs = require("fs");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const launch = require(STUDIO + "/acceptance/lib/launch-options.cjs");
const PORT = process.argv[2] || "4476", SHOTS = process.argv[3] || "", BASE = `http://localhost:${PORT}`;
const res = []; const ok = (n, p, d = "") => { res.push(p); console.log(`${p ? "PASS" : "FAIL"}  ${n}${d ? `  (${String(d).replace(/\s+/g, " ").slice(0, 240)})` : ""}`); };
const run = Date.now().toString(36).slice(-5);
(async () => {
  const b = await chromium.launch(launch.launchOptions({ headless: true }));
  try {
    for (const w of [1440, 390]) {
      const tok = (await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: "user-R", secondStep: true }) })).json()).token;
      const c = await b.newContext({ viewport: { width: w, height: w > 500 ? 900 : 844 } });
      await c.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), tok);
      const p = await c.newPage();
      await p.goto(`${BASE}/platform/import/new`, { waitUntil: "networkidle" });
      const sel = p.locator("[data-target-choice]"); await sel.waitFor({ timeout: 20_000 });
      const opts = await sel.locator("option").evaluateAll((os) => os.map((o) => ({ v: o.value, t: o.textContent })));
      const pick = opts.find((o) => o.v === "case") || opts.find((o) => /case/i.test(o.t || ""));
      if (!pick) { ok(`QA-1251 the open-cases target is offered @${w}`, false, JSON.stringify(opts)); await c.close(); continue; }
      await sel.selectOption(pick.v);
      await p.locator("[data-source]").fill(`Old CRM ${run}`);
      const file = `Email,Program,Old case number\r\nnobody.${run}.${w}@client.test,Visitor visa,OF-${run}\r\n`;
      await p.locator("[data-file]").setInputFiles({ name: "cases.csv", mimeType: "text/csv", buffer: Buffer.from(file) });
      await p.locator("[data-upload]").click();
      await p.locator('[data-step="columns"]').first().waitFor({ timeout: 30_000 });
      if (await p.locator("[data-attest-tick]").count()) { await p.locator("[data-attest-tick]").check(); await p.waitForTimeout(500); }
      if (await p.locator("[data-to-programs]").count()) {
        await p.locator("[data-to-programs]").click(); await p.locator('[data-step="programs"]').first().waitFor({ timeout: 30_000 }); await p.waitForTimeout(800);
        for (const box of await p.locator("[data-confirm]").all()) if (!(await box.isChecked())) await box.check();
      }
      await p.locator("[data-to-preview]").click();
      await p.locator("[data-run]").first().waitFor({ timeout: 30_000 }); await p.waitForTimeout(800);
      const btn = (await p.locator("[data-run]").first().innerText()).trim();
      const note = await p.locator("[data-merge-note]").count();
      if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: `${SHOTS}/qa1251-preview-${w}.png`, fullPage: true }); }
      ok(`QA-1251 the open-cases Preview's button counts cases, not people @${w}`, /^Import \d+ cases?$/.test(btn) && !/person|people/i.test(btn), btn);
      ok(`QA-1251 no people merge note on the open-cases Preview @${w}`, note === 0, note ? await p.locator("[data-merge-note]").innerText() : "");
      await c.close();
    }
  } finally { await b.close(); }
  const f = res.filter((x) => !x).length; console.log(`${res.length - f} passed, ${f} failed`); process.exit(f ? 1 : 0);
})();
