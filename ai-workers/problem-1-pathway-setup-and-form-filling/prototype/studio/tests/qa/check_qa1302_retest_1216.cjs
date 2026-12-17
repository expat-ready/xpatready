// qa retest of QA-1302 (16 Dec, capability mode; fix #7272, main 6efab17055): the bug row's own steps, walked like a person
// by clicks only (Your firm › sign in as the Owner › Home › Cases › the family case › Settings and back), at 1440, 1024 and
// 390 px, then underneath: who the case area acts as (GET /api/platform/me, the request headers of a case write, the
// firm's audit lines). Fails on main 27c9d4dad0 (the bug), passes once the case area keeps the firm's frame.
// One case write ("Generate a new copy"), so an isolated golden copy only, never :4400. Recording on. US$0: no model call.
//   zsh tools/isolated.sh qa_1302 4473 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on \
//     && trap 'zsh tools/isolated.sh qa_1302 4473 stop' EXIT && bash tools/demo-golden.sh 4473 && node tests/qa/check_qa1302_retest_1216.cjs 4473 [shots folder]
const STUDIO = require("path").resolve(__dirname, "../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const launch = require(STUDIO + "/acceptance/lib/launch-options.cjs");
const PORT = process.argv[2] || "4473", SHOTS = process.argv[3] || "";
if (PORT === "4400") { console.log("refused: this check writes to a case; never the demo (:4400)"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, OWNER = "representative@sample-firm.example.com", FIRM = "Sample immigration firm", NAME = "Elena Marchetti";
let fail = 0;
const ok = (name, pass, detail = "") => { if (!pass) fail++; console.log(`${pass ? "PASS" : "FAIL"}  QA-1302 ${name}${detail ? `  (${String(detail).replace(/\s+/g, " ").slice(0, 260)})` : ""}`); };
const shot = async (p, name) => { await p.evaluate(() => window.scrollTo(0, 0)); if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png` }); };

(async () => {
  const b = await chromium.launch(launch.launchOptions({ headless: true }));
  try {
    for (const w of [1440, 1024, 390]) {
      const c = await b.newContext({ viewport: { width: w, height: w > 500 ? 900 : 844 } });
      const p = await c.newPage();
      // Step 1: Your firm › sign in as the Owner (the local stand-in card shows with recording off, IR-1).
      await p.goto(`${BASE}/account?recording=off`, { waitUntil: "networkidle" });
      await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
      await p.getByRole("button", { name: "Sign in", exact: true }).click();
      await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 30000 });
      await p.goto(`${BASE}/home?recording=on`, { waitUntil: "networkidle" });
      const frame = async () => {
        const header = (await p.locator("header").first().innerText()).replace(/\s+/g, " ");
        const groups = await p.locator("[data-staff-menu] [data-nav-group]:visible, [data-staff-menu-small] [data-nav-group]:visible").evaluateAll((ns) => ns.map((n) => n.getAttribute("data-nav-group")));
        const actor = await p.evaluate(() => localStorage.getItem("xr-actor"));
        const firm = header.includes(FIRM) && header.includes(NAME) && /Sign out/.test(header) && groups.includes("work") && groups.includes("firm") && (await p.locator("header select").count()) === 0;
        return { firm, actor, text: `header "${header.slice(0, 110)}" menu ${groups.join("+")} xr-actor=${actor}` };
      };
      const home = await frame(); await shot(p, `1-home-${w}`);
      ok(`step 1 @${w}: signed in as the Owner, Home shows the firm's frame`, home.firm, home.text);
      // Step 2: Home › Cases (a click on the menu's Cases).
      await p.getByRole("link", { name: "Cases", exact: true }).first().click();
      await p.waitForURL(/\/cases\/?$/, { timeout: 30000 }); await p.locator("[data-case-number]").first().waitFor({ timeout: 60000 });
      const list = await frame(); await shot(p, `2-cases-${w}`);
      ok(`step 2 @${w}: Cases keeps the firm's frame (firm name, the Owner, Sign out, Work and Settings), no picker`, list.firm, list.text);
      ok(`step 2 @${w}: Cases sets no simulated person (was xr-actor=user-O)`, list.actor !== "user-O", `xr-actor=${list.actor}`);
      ok(`step 2 @${w}: the old case-area header ("ExpatReady · Cases", "Content →") is gone`, !/ExpatReady · Cases|Content →/.test(list.text), list.text);
      // Step 3: open the case the row names, by its number where listed (else the first case), by a click.
      const numbers = await p.locator("[data-case-number]").allInnerTexts();
      const named = p.locator("[data-case-number]", { hasText: "C-2026-00001" });
      const target = (await named.count()) ? named.first() : p.locator("[data-case-number]").first();
      const number = (await target.innerText()).trim();
      await target.click(); await p.waitForURL(/\/cases\/[0-9a-f-]{36}$/, { timeout: 30000 }); await p.locator("[data-overview-next]").first().waitFor({ timeout: 60000 });
      const one = await frame(); await shot(p, `3-case-${w}`);
      const body = (await p.locator("main, body").first().innerText()).replace(/\s+/g, " ");
      ok(`step 3 @${w}: case ${number} keeps the firm's frame`, one.firm, `${one.text}; listed ${numbers.slice(0, 4).join(", ")}`);
      ok(`step 3 @${w}: the case is not worked as the Case officer (no simulated person, no "Jordan Reyes" as the person in the header)`, one.actor !== "user-O" && !/Jordan Reyes/.test(one.text), one.text);
      ok(`step 3 @${w}: the case page is the staff view, not a sign-in or "This page is for the case officer"`, !/This page is for the case officer|Choose who you are/.test(body), body.slice(0, 120));
      const caseUrl = p.url();
      if (w === 1440) {
        // Underneath: one case write as a person, its headers, then who the firm's audit says did it.
        const since = new Date(Date.now() - 1000).toISOString(), sent = [];
        p.on("request", (r) => { if (r.method() !== "GET" && /\/api\/runtime\/cases\//.test(r.url())) sent.push(`${r.method()} ${r.url().replace(BASE, "").replace(/[0-9a-f-]{36}/g, ":id").slice(0, 60)} x-actor=${r.headers()["x-actor"]} session=${!!r.headers()["x-staff-session"]}`); });
        p.on("dialog", (d) => void d.accept());
        const gen = p.getByRole("button", { name: "Generate a new copy" }).first();
        const formsTab = p.getByRole("tab", { name: "Forms", exact: true }).or(p.getByRole("link", { name: "Forms", exact: true })).or(p.getByRole("button", { name: "Forms", exact: true })).first();
        if (await formsTab.count()) await formsTab.click();
        await gen.waitFor({ timeout: 30000 }).catch(() => {}); await shot(p, `3a-case-forms-${w}`);
        if (await gen.count()) { await gen.click(); for (const until = Date.now() + 30000; Date.now() < until && !sent.length;) await p.waitForTimeout(250); await p.waitForTimeout(2500); }
        const token = await p.evaluate(() => JSON.parse(sessionStorage.getItem("xr-staff-session") || localStorage.getItem("xr-staff-session") || "{}").token);
        const api = async (path) => { const r = await fetch(`${BASE}/api${path}`, { headers: { authorization: `Bearer ${token}` } }); return { status: r.status, body: await r.json().catch(() => null) }; };
        const me = await api("/platform/me");
        console.log(`API   GET /api/platform/me → ${me.status} ${JSON.stringify({ name: me.body?.name ?? me.body?.person?.name, actorId: me.body?.actorId, roles: me.body?.roles ?? me.body?.role }).slice(0, 200)}`);
        ok("underneath: GET /api/platform/me is the Owner, with her own case-side id (not user-O)", me.status === 200 && JSON.stringify(me.body).includes(NAME) && me.body?.actorId !== "user-O", `actorId=${me.body?.actorId}`);
        ok("underneath: the case write goes with the staff session and the Owner's id, never user-O", sent.length > 0 && sent.every((s) => /session=true/.test(s) && !/x-actor=user-O/.test(s)), sent.join(" | ") || "no write sent (no Generate a new copy button on this case)");
        const day = (d) => new Date(d).toISOString().slice(0, 10);
        const audit = await api(`/platform/audit?from=${day(Date.now() - 86400000)}&to=${day(Date.now() + 86400000)}`);
        const lines = (audit.body?.lines ?? []).filter((l) => l.at >= since && l.area === "cases");
        console.log(`API   GET /api/platform/audit → ${audit.status}, case lines since the walk: ${JSON.stringify(lines.map((l) => `${l.who}: ${l.summary}`)).slice(0, 400)}`);
        ok("underneath: the firm's audit lines for the write name Elena Marchetti, none Jordan Reyes or the Case officer", lines.length > 0 && lines.every((l) => l.who === NAME), lines.map((l) => l.who).join(", "));
        await shot(p, `3b-case-after-write-${w}`);
      }
      // Step 4 (the film's case → settings step): Settings from the case page by the menu, one click, then back to the case.
      const firmNav = p.locator("[data-staff-menu] [data-nav-group=firm] a:visible, [data-staff-menu-small] [data-nav-group=firm] a:visible").first();
      const label = (await firmNav.count()) ? (await firmNav.innerText()).trim() : "(no link)";
      if (await firmNav.count()) { await firmNav.click(); await p.waitForLoadState("networkidle"); }
      const st = await frame(); await shot(p, `4-settings-${w}`);
      ok(`step 4 @${w}: from the case page the menu's Settings group opens a settings page in one click, firm's frame kept`, st.firm && p.url() !== caseUrl && !/\/cases\//.test(p.url()), `clicked "${label}" → ${p.url().replace(BASE, "")}`);
      const homeLink = p.locator('a[data-account-section="/home"]:visible').first();
      if (await homeLink.count()) { await homeLink.click(); await p.waitForLoadState("networkidle"); }
      ok(`step 4 @${w}: a way back Home without the browser's Back`, /\/home\/?$/.test(p.url()), p.url().replace(BASE, ""));
      // Reload and Back on the case page keep the frame.
      await p.goto(caseUrl, { waitUntil: "networkidle" }); await p.reload({ waitUntil: "networkidle" }); await p.locator("[data-overview-next]").first().waitFor({ timeout: 60000 }); await shot(p, `5-case-reloaded-${w}`);
      const re = await frame();
      ok(`step 5 @${w}: a reload of the case page keeps the firm's frame and the person`, re.firm && re.actor !== "user-O", re.text);
      // Sign out on the case page: the Owner's name is gone.
      await p.getByRole("button", { name: "Sign out" }).first().click(); await p.waitForTimeout(1500);
      const out = (await p.locator("body").innerText()).replace(/\s+/g, " "); await shot(p, `6-signed-out-${w}`);
      ok(`step 6 @${w}: after Sign out on the case page the Owner's name is gone`, !out.includes(NAME), out.slice(0, 100));
      await c.close();
    }
  } finally { await b.close(); }
  console.log(`\n${fail ? "FAIL" : "PASS"}: ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("STOP  " + (e && e.stack || e)); process.exit(2); });
