// qa retest QA-RETEST-1218 (18 Dec): QA-1340 and QA-1341 walked like a person at 1440 and 390 px, after #7491
// STRAY-SIGNIN-GATE. The row's own check (tests/check_stray_signin_gate_browser.ts) walks 1440 px only; this adds 390.
// "Run as staging" = the browser sees GET /api/demo/status answer 404 (the web's only off-local signal, as that check).
//   S1 staging, signed out: the row's addresses show the firm's sign-in card at the same address with its line; no
//      "Acting as", no "Simulated", no person picker, nothing stored as xr-actor.
//   S2 staging, the Owner signed in: /content and /review show the firm's frame and "Content is not one of your firm's
//      pages"; /cases and /cases/<id> open in the firm's frame (the Owner's name), no picker.
//   S3 local, signed out: /cases is the simulated case area as before (the picker), no card.
// Run on an isolated golden copy, never :4400 (US$0, no model call):
//   zsh tools/isolated.sh qa_rt 4475 start --ttl 30 PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on \
//     && trap 'zsh tools/isolated.sh qa_rt 4475 stop' EXIT && bash tools/demo-golden.sh 4475 && node tests/qa/check_retest_1218_stray.cjs 4475 [shots-dir]
const STUDIO = require("path").resolve(__dirname, "../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const launch = require(STUDIO + "/acceptance/lib/launch-options.cjs");
const fs = require("fs");
const PORT = process.argv[2] || "4475";
const SHOTS = process.argv[3] || "";
const RUN = process.env.RT_RUN || "";
const BASE = `http://localhost:${PORT}`;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
const ok = (name, pass, detail = "") => { results.push(pass); console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${String(detail).replace(/\s+/g, " ").slice(0, 300)})` : ""}`); };
const slug = (s) => s.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "root";

// The text of a marker if the page has it now, else "" (never waits for an absent one).
const textNow = async (p, sel) => ((await p.locator(sel).count()) ? (await p.locator(sel).first().innerText()).trim() : "");
async function look(p) {
  // Wait for what a person sees (the sign-in card, the Content gate, the firm frame or the case area), never network idle.
  await p.locator("[data-sign-in-goal], [data-gate-content], [data-staff-name], [data-person-picker], main h1").first().waitFor({ timeout: 20_000 }).catch(() => {});
  await p.waitForTimeout(700);
  const text = (await p.locator("body").innerText()).replace(/\s+/g, " ");
  return {
    text, path: new URL(p.url()).pathname,
    goal: await textNow(p, "[data-sign-in-goal]"),
    picker: await p.locator("[data-person-picker]").count(),
    acting: /Acting as/.test(text), simulated: /\(simulated\)|Simulated/.test(text),
    stored: await p.evaluate(() => localStorage.getItem("xr-actor")),
    staffName: await textNow(p, "[data-staff-name]"),
    gateContent: await p.locator("[data-gate-content]").count(),
  };
}

(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : launch.launchOptions({ headless: true }));
  try {
    const list = await fetch(`${BASE}/api/runtime/cases`, { headers: { "x-actor": "user-O" } }).then((r) => r.json()).catch(() => []);
    const caseId = (Array.isArray(list) ? list : list.cases || list.items || [])[0]?.id;
    ok("setup: a case on the copy", !!caseId, JSON.stringify(list).slice(0, 200));
    const s = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: "user-R", secondStep: true }) }).then((r) => r.json());
    ok("setup: the Owner's local session", !!s.token);
    const CASES = ["/cases", "/cases/", "/Cases", "/cases/clients", `/cases/${caseId}`, `/cases/${caseId}/eligibility`, `/cases/${caseId}/review`, `/cases/${caseId}/questionnaire`];
    const CONTENT = ["/content", "/review", "/release", "/releases", "/structure", "/start", "/library/fields", "/library/forms", "/ai", "/activity", "/content/"];
    for (const width of [1440, 390]) {
      const vp = { viewport: { width, height: width > 500 ? 900 : 844 }, locale: "en-CA" };
      // S1 staging, signed out
      {
        const c = await b.newContext(vp); await c.route("**/api/demo/status", (r) => r.fulfill({ status: 404, body: "" }));
        const p = await c.newPage();
        for (const [addrs, goal] of [[CASES, "Cases"], [CONTENT, "Content"]]) for (const a of addrs) {
          await p.goto(`${BASE}${a}`); const v = await look(p);
          const pass = v.goal.includes(`Sign in to open ${goal}`) && v.path === a && !v.picker && !v.acting && !v.simulated && !v.stored;
          let shot = "";
          if (SHOTS && (a === "/cases" || a === `/cases/${caseId}/eligibility` || a === "/content" || a === "/review")) { shot = `${RUN}${width}-S1${slug(a.replace(caseId, "id"))}.png`; await p.screenshot({ path: `${SHOTS}/${shot}`, fullPage: true }); }
          ok(`${width} S1 staging signed out ${a.replace(caseId, "<id>")}: firm sign-in card "${goal}"`, pass, pass ? shot : JSON.stringify({ ...v, text: v.text.slice(0, 160) }));
        }
        await c.close();
      }
      // S2 staging, the Owner signed in
      {
        const c = await b.newContext(vp); await c.route("**/api/demo/status", (r) => r.fulfill({ status: 404, body: "" }));
        await c.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), s.token);
        const p = await c.newPage();
        for (const a of ["/content", "/review", "/library/fields"]) {
          await p.goto(`${BASE}${a}`); const v = await look(p);
          const pass = v.gateContent > 0 && /Content is not one of your firm's pages/.test(v.text) && !v.acting && !v.simulated && !v.picker;
          let shot = ""; if (SHOTS && a === "/content") { shot = `${RUN}${width}-S2-owner-content.png`; await p.screenshot({ path: `${SHOTS}/${shot}`, fullPage: true }); }
          ok(`${width} S2 staging Owner ${a}: firm frame, "Content is not one of your firm's pages"`, pass, pass ? shot : JSON.stringify({ ...v, text: v.text.slice(0, 200) }));
        }
        for (const a of ["/cases", `/cases/${caseId}`]) {
          await p.goto(`${BASE}${a}`); const v = await look(p);
          const pass = !v.goal && !v.picker && !v.acting && !v.simulated && !v.stored && (v.staffName.length > 0 || /Elena Marchetti/.test(v.text));
          let shot = ""; if (SHOTS) { shot = `${RUN}${width}-S2-owner${slug(a.replace(caseId, "id"))}.png`; await p.screenshot({ path: `${SHOTS}/${shot}`, fullPage: true }); }
          ok(`${width} S2 staging Owner ${a.replace(caseId, "<id>")}: the case area in the firm's frame`, pass, pass ? shot : JSON.stringify({ ...v, text: v.text.slice(0, 200) }));
        }
        await c.close();
      }
      // S3 local, signed out
      {
        const c = await b.newContext(vp); const p = await c.newPage();
        await p.goto(`${BASE}/cases`); const v = await look(p);
        ok(`${width} S3 local signed out /cases: the simulated case area as before, no card`, !v.goal && (v.picker > 0 || v.acting), JSON.stringify({ goal: v.goal, picker: v.picker, acting: v.acting }));
        await c.close();
      }
    }
  } catch (e) { ok("walk", false, String(e).slice(0, 400)); }
  await b.close();
  const f = results.filter((x) => !x).length;
  console.log(`${f ? "FAIL" : "PASS"}  QA-1340/QA-1341 retest: ${results.length - f}/${results.length} checks`);
  process.exit(f ? 1 : 0);
})();
