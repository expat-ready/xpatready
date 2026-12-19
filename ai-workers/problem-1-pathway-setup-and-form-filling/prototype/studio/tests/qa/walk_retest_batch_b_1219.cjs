// qa QA-RETEST-FIXED (19 Dec): QA-288 and QA-386 by screens on the finished story (MINOR-BATCH-B, #7433), at 1440 and 390 px.
// QA-288: every Download (and View form) button of the family case's copies has its own accessible name, naming the form
// and the person. QA-386: the recorded Paper filing's "Print and sign in pen" header reads Done, and its mailing step is
// not "not recorded". Read-only. Isolated golden copy only, never :4400:
//   zsh tools/isolated.sh qa_rbb 4478 start --ttl 40 PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on \
//     && trap 'zsh tools/isolated.sh qa_rbb 4478 stop' EXIT && bash tools/demo-golden.sh 4478 && node tests/qa/walk_retest_batch_b_1219.cjs 4478 [shots]
const STUDIO = require("path").resolve(__dirname, "../..");
const fs = require("fs");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const launch = require(STUDIO + "/acceptance/lib/launch-options.cjs");
const PORT = process.argv[2] || "4478", SHOTS = process.argv[3] || "", BASE = `http://localhost:${PORT}`;
const results = [];
const ok = (id, name, pass, detail = "") => { results.push(pass); console.log(`${pass ? "PASS" : "FAIL"}  ${id} ${name}${detail ? `  (${String(detail).replace(/\s+/g, " ").slice(0, 220)})` : ""}`); };
(async () => {
  const b = await chromium.launch(launch.launchOptions({ headless: true }));
  const family = (await (await fetch(`${BASE}/api/demo/status`, { headers: { "x-actor": "user-A" } })).json()).story?.cases?.family;
  if (!family) { console.log("STOP  no finished story: run tools/demo-golden.sh first"); process.exit(2); }
  try {
    for (const w of [1440, 390]) {
      const c = await b.newContext({ viewport: { width: w, height: w > 500 ? 900 : 844 } });
      await c.addInitScript(() => { if (!sessionStorage.getItem("qa")) { localStorage.setItem("xr-actor", "user-O"); sessionStorage.setItem("qa", "1"); } });
      const p = await c.newPage();
      await p.goto(`${BASE}/cases/${family}`, { waitUntil: "networkidle" }); await p.waitForTimeout(1500);
      const names = await p.locator('button[aria-label^="Download "]').evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
      const dupes = names.filter((n, i) => names.indexOf(n) !== i);
      ok("QA-288", `the copies' Download buttons each have their own name @${w}`, names.length > 1 && dupes.length === 0, `${names.length} buttons, ${dupes.length} repeated; e.g. "${names[0]}"`);
      ok("QA-288", `each Download name names a form (IMM …) and a person @${w}`, names.length > 0 && names.every((n) => /\b[A-Z]{3} \d{4}\b/.test(n) && / for \S/.test(n)), names.slice(0, 3).join(" | "));
      const blocks = p.locator("section, div").filter({ has: p.getByRole("heading", { name: "Print and sign in pen" }) });
      const heads = await p.getByRole("heading", { name: "Print and sign in pen" }).count();
      let header = "", mail = "";
      if (heads) {
        const h = p.getByRole("heading", { name: "Print and sign in pen" }).first();
        const box = h.locator("xpath=ancestor::*[.//*[@data-step-why] or count(.//li) > 2][1]");
        header = (await h.locator("xpath=..").innerText()).replace(/\s+/g, " ");
        mail = (await box.innerText().catch(() => "")).replace(/\s+/g, " ");
      }
      if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: `${SHOTS}/qa288-386-case-${w}.png`, fullPage: true }); }
      const paperRecorded = heads > 0 && /Paper/.test(mail) && /Recorded as submitted/.test(mail);
      if (!paperRecorded) { console.log(`SKIP  QA-386 no Paper filing recorded as submitted on this copy @${w}: the pen block reads "${header.slice(0, 80)}"`); await c.close(); continue; }
      ok("QA-386", `the recorded Paper filing's "Print and sign in pen" header reads Done @${w}`, heads > 0 && /Done/.test(header) && !/In progress/.test(header), header.slice(0, 120));
      ok("QA-386", `its mailing step does not say it is not recorded @${w}`, heads > 0 && !/not recorded in the product yet/i.test(mail), (mail.match(/[^.]*Mailed to IRCC[^.]*\.?[^.]*\.?/) || [mail.slice(0, 160)])[0]);
      await c.close();
    }
  } finally { await b.close(); }
  const f = results.filter((x) => !x).length; console.log(`${results.length - f} passed, ${f} failed`); process.exit(f ? 1 : 0);
})();
