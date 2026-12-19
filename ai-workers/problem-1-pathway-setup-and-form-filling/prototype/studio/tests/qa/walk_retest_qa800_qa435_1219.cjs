// qa QA-RETEST-FIXED (b), 19 Dec: QA-800 and QA-435 by screens on the finished story's family case (BULK-MINOR-E, #7474),
// as the firm's Owner signed in, at 1440 and 390 px. QA-800: the case's Timeline names the opening lines in words ("Case opened"),
// never "Other change" for them. QA-435: no internal words on the case: "(P-242, P-411)", "(values: cicc, …)", "(not built
// here)", "(M3)" (accessible names included). Read-only. Isolated golden copy only, never :4400:
//   zsh tools/isolated.sh qa_g6 4475 start --ttl 60 PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on \
//     && bash tools/demo-golden.sh 4475 && node tests/qa/walk_retest_qa800_qa435_1219.cjs 4475 [shots]
const STUDIO = require("path").resolve(__dirname, "../..");
const fs = require("fs");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const launch = require(STUDIO + "/acceptance/lib/launch-options.cjs");
const PORT = process.argv[2] || "4475", SHOTS = process.argv[3] || "", BASE = `http://localhost:${PORT}`;
const res = []; const ok = (n, p, d = "") => { res.push(p); console.log(`${p ? "PASS" : "FAIL"}  ${n}${d ? `  (${String(d).replace(/\s+/g, " ").slice(0, 240)})` : ""}`); };
(async () => {
  const b = await chromium.launch(launch.launchOptions({ headless: true }));
  const family = (await (await fetch(`${BASE}/api/demo/status`, { headers: { "x-actor": "user-A" } })).json()).story?.cases?.family;
  if (!family) { console.log("STOP  no finished story"); process.exit(2); }
  try {
    for (const w of [1440, 390]) {
      const c = await b.newContext({ viewport: { width: w, height: w > 500 ? 900 : 844 } });
      const p = await c.newPage();   // the firm's Owner signs in by the sign-in page (the timeline is for firm staff)
      await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
      await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill("representative@sample-firm.example.com");
      await p.getByRole("button", { name: "Sign in", exact: true }).click();
      await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
      await p.goto(`${BASE}/cases/${family}`, { waitUntil: "networkidle" }); await p.waitForTimeout(1500);
      const words = `${await p.locator("body").innerText()}\n${(await p.locator("[aria-label], [title]").evaluateAll((els) => els.map((e) => `${e.getAttribute("aria-label") ?? ""} ${e.getAttribute("title") ?? ""}`))).join("\n")}`;
      if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); fs.writeFileSync(`${SHOTS}/case-${w}.txt`, words); }
      const tl = p.locator("[data-case-timeline]").first(); await tl.waitFor({ timeout: 20_000 }).catch(() => undefined);
      let tlText = "";
      if (await tl.count()) {
        const older = tl.locator("[data-timeline-older]");
        for (let i = 0; i < 30 && (await older.count()); i++) { await older.first().click(); await p.waitForTimeout(400); }
        tlText = await tl.innerText();
      }
      const opening = await p.locator("[data-timeline-type='case:opened'], [data-timeline-type='opened']").allInnerTexts().catch(() => []);
      ok(`QA-800 the Timeline is on the case and reads "Case opened" @${w}`, /Case opened/.test(tlText), tlText ? (tlText.match(/[^\n]*Case opened[^\n]*/) || [tlText.slice(-160)])[0] : "no timeline");
      ok(`QA-800 no opening line reads "Other change" @${w}`, !opening.some((t) => /Other change/.test(t)) && !/Other change[^\n]*\n[^\n]*(opened|C-20)/.test(tlText), `${(tlText.match(/Other change/g) || []).length} "Other change" lines in all`);
      for (const [name, re] of [["(P-242, P-411)", /P-242|P-411/], ["the regulatory body's raw values (cicc, law_society …)", /values: cicc|law_society|chambre_notaires_quebec/], ['"(not built here)"', /not built here/], ['"(M3)"', /\(M3\)/]])
        ok(`QA-435 no ${name} on the case @${w}`, !re.test(words), (words.match(new RegExp(`[^\\n]{0,60}${re.source}[^\\n]{0,40}`)) || [""])[0]);
      await c.close();
    }
  } finally { await b.close(); }
  const f = res.filter((x) => !x).length; console.log(`${res.length - f} passed, ${f} failed`); process.exit(f ? 1 : 0);
})();
