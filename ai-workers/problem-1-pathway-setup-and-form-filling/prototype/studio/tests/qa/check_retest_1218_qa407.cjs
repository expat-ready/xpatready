// qa retest QA-RETEST-1218 (18 Dec): QA-407 ("one approval, two times") after #7693 BUG-BATCH A, walked by screens on
// the golden copy's family case, whose filings the representative reviewed. The same pages read in a browser in UTC and
// in India (Asia/Kolkata), at 1440 and 390 px:
//   T1 Ready to file's record line ("Prepared by · Reviewed by … <time>") reads the same time in every browser zone, and
//      that time is the approval's own time in Toronto (the API's reviewed.at).
//   T2 the Representative's review header ("Sent by …, <time>" / "Reviewed in one step …, <time>") reads the same in
//      every browser zone, Toronto's time.
//   T3 (the row's 5 Dec part, front office, outside the batch) a prospect page's activity times read the same in every
//      browser zone. Reported, not counted in the batch's verdict: the row stays open on it while it differs.
// Run on an isolated golden copy, never :4400 (US$0, no model call):
//   zsh tools/isolated.sh qa_rt 4477 start --ttl 30 PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on \
//     && trap 'zsh tools/isolated.sh qa_rt 4477 stop' EXIT && bash tools/demo-golden.sh 4477 && node tests/qa/check_retest_1218_qa407.cjs 4477 [shots-dir]
const STUDIO = require("path").resolve(__dirname, "../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const launch = require(STUDIO + "/acceptance/lib/launch-options.cjs");
const fs = require("fs");
const PORT = process.argv[2] || "4477";
const SHOTS = process.argv[3] || "";
const RUN = process.env.RT_RUN || "";
const BASE = `http://localhost:${PORT}`;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const results = [], notes = [];
const ok = (name, pass, detail = "") => { results.push(pass); console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${String(detail).replace(/\s+/g, " ").slice(0, 400)})` : ""}`); };
const note = (name, pass, detail = "") => { notes.push(pass); console.log(`${pass ? "SEEN-OK" : "SEEN-DIFF"}  ${name}${detail ? `  (${String(detail).replace(/\s+/g, " ").slice(0, 400)})` : ""}`); };
const api = (p, actor = "user-O") => fetch(`${BASE}/api${p}`, { headers: { "x-actor": actor } }).then((r) => r.json());
const ZONES = ["UTC", "Asia/Kolkata"];
const TIME = /([A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2}\s?[ap]\.m\.)/;

(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : launch.launchOptions({ headless: true }));
  try {
    const list = await api("/runtime/cases");
    const cases = list.cases || list.items || list;
    let pick = null;
    for (const c of cases) {
      const v = await api(`/runtime/cases/${c.id}/prepare`).catch(() => null);   // the view Ready to file draws
      // readiness: one entry per filing; the newest approval is the one the latest Representative's review shows
      for (const r of Object.values(v?.readiness || {})) if (r?.reviewed?.at && (!pick || r.reviewed.at > pick.at)) pick = { id: c.id, ref: c.reference, at: r.reviewed.at, filing: r.filing };
      if (pick) break;
    }
    ok("setup: a case whose filing the representative reviewed", !!pick, JSON.stringify(cases.map((c) => c.reference)).slice(0, 300));
    if (!pick) throw new Error("no reviewed filing");
    const toronto = new Date(pick.at).toLocaleString("en-CA", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Toronto" });
    console.log(`INFO  case ${pick.ref} filing ${pick.filing} reviewed.at ${pick.at} = Toronto "${toronto}"`);
    const seen = { rec: {}, rev: {}, fo: {} };
    for (const tz of ZONES) for (const width of [1440, 390]) {
      const c = await b.newContext({ viewport: { width, height: width > 500 ? 900 : 844 }, locale: "en-CA", timezoneId: tz });
      await c.addInitScript(() => localStorage.setItem("xr-actor", "user-O"));
      const p = await c.newPage(); const tag = `${tz.replace("/", "-")}-${width}`;
      await p.goto(`${BASE}/cases/${pick.id}`);
      const line = p.locator(`[data-readiness-filing="${pick.filing}"] [data-reviewed]`).first();
      await line.waitFor({ timeout: 30_000 }).catch(() => {});
      const recText = (await line.innerText().catch(() => "")).replace(/\s+/g, " ");
      if (SHOTS) { await line.scrollIntoViewIfNeeded().catch(() => {}); await p.screenshot({ path: `${SHOTS}/${RUN}${tag}-ready-to-file.png` }); }
      seen.rec[tag] = (recText.match(TIME) || [])[1] || recText;
      await p.goto(`${BASE}/cases/${pick.id}/representative-review`);
      const head = p.locator("[data-review-page] p").first(); await head.waitFor({ timeout: 30_000 }).catch(() => {});
      const revText = (await head.innerText().catch(() => "")).replace(/\s+/g, " ");
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/${RUN}${tag}-representative-review.png` });
      seen.rev[tag] = (revText.match(TIME) || [])[1] || revText;
      console.log(`INFO  ${tag}: Ready to file "${recText.slice(0, 160)}" · review "${revText.slice(0, 200)}"`);
      await c.close();
    }
    for (const width of [1440, 390]) {
      const a = seen.rec[`UTC-${width}`], i = seen.rec[`Asia-Kolkata-${width}`];
      const norm = (s) => String(s).replace(/\s/g, "").replace(/\./g, "").toLowerCase();
      ok(`T1 ${width}: Ready to file's record line reads the same time in UTC and India`, a === i && TIME.test(a), `UTC "${a}" · India "${i}"`);
      ok(`T1 ${width}: that time is the approval's time in Toronto`, norm(a) === norm(toronto), `screen "${a}" · Toronto "${toronto}"`);
      const ra = seen.rev[`UTC-${width}`], ri = seen.rev[`Asia-Kolkata-${width}`];
      ok(`T2 ${width}: the Representative's review header reads the same time in UTC and India`, ra === ri && TIME.test(ra), `UTC "${ra}" · India "${ri}"`);
    }
    // T3: the row's 5 Dec part (front office), seen only.
    const r = {};
    for (const tz of ZONES) {
      const c = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-CA", timezoneId: tz });
      const s = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: "user-R", secondStep: true }) }).then((x) => x.json());
      await c.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), s.token);
      const p = await c.newPage();
      await p.goto(`${BASE}/front-office/pipeline`); await p.getByText("Daniel Haddad").first().waitFor({ timeout: 30_000 });
      await p.getByText("Daniel Haddad").first().click(); await p.waitForURL(/\/front-office\/prospects\//, { timeout: 15_000 });
      await p.locator("main").waitFor(); await p.waitForTimeout(2500);
      const t = (await p.locator("main").innerText()).replace(/\s+/g, " ");
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/${RUN}${tz.replace("/", "-")}-1440-prospect.png`, fullPage: true });
      r[tz] = { times: (t.match(/\d{1,2} [A-Z][a-z]{2} \d{4}, \d{2}:\d{2}/g) || []).slice(0, 4), zoneWords: (t.match(/Times in [^.]+\./g) || []) };
      await c.close();
    }
    note("T3 (row's 5 Dec part, front office) prospect activity times read the same in UTC and India", JSON.stringify(r.UTC.times) === JSON.stringify(r["Asia/Kolkata"].times), JSON.stringify(r));
  } catch (e) { ok("walk", false, String(e).slice(0, 400)); }
  await b.close();
  const f = results.filter((x) => !x).length;
  console.log(`${f ? "FAIL" : "PASS"}  QA-407 retest (C6 part): ${results.length - f}/${results.length} checks; front-office part: ${notes.filter((x) => !x).length ? "still differs" : "same"}`);
  process.exit(f ? 1 : 0);
})();
