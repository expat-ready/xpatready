// qa M3-UI, 13 Dec: QA-1160..QA-1164, one line each; every line FAILS on main e57e8e959 and passes when its bug is fixed.
// Isolated copy only (never :4400). Run the ADOPT-19 builder check on the same copy first (it seeds the Read-only person).
//   zsh studio/tools/isolated.sh qa_m3 4471 start AI_LIVE=off PLATFORM_IDENTITY=local && \
//   tsx studio/tests/check_adopt19_no_access_browser.ts 4471 xr_studio_qa_m3 && node studio/tests/qa/check_qa1160_qa1164_m3_ui.cjs 4471 xr_studio_qa_m3
const STUDIO = require("path").resolve(__dirname, "../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const { execFileSync } = require("child_process");
const [port, DB] = process.argv.slice(2);
if (!port || port === "4400" || !/^xr_studio_(?!demo)\w+$/.test(DB || "")) { console.log("usage: <port, never 4400> <db>"); process.exit(2); }
const BASE = `http://localhost:${port}`;
const sql = (q) => execFileSync("psql", ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio", "-d", DB, "-At", "-c", q], { encoding: "utf8" }).trim().split("\n")[0];
const signIn = async (firmKey, who) => (await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, ...who, secondStep: true }) })).json()).token;
let fails = 0; const ok = (name, pass, info) => { if (!pass) fails++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${pass ? "" : "  " + JSON.stringify(info ?? "")}`); };

(async () => {
  const b = await chromium.launch(require(STUDIO + "/acceptance/lib/launch-options.cjs").launchOptions({ headless: true }));
  const page = async (o) => { const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(([t, a]) => { if (t) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3600000 })); if (a) localStorage.setItem("xr-actor", a); }, [o.token || null, o.actor || null]);
    return ctx.newPage(); };
  const OWNER = await signIn("sample-firm", { actorId: "user-R" });
  try {
    // QA-1160: a double-click on Next in the merge dialog closes the dialog (the second click lands on the backdrop of the shorter step 2)
    const A = sql(`select id from platform_firm where key='sample-firm'`);
    const mk = async (g, f) => { const tag = `${g}.${f}.${Date.now()}@example.org`.toLowerCase();
      await fetch(`${BASE}/api/front-office/leads`, { method: "POST", headers: { authorization: `Bearer ${OWNER}`, "content-type": "application/json" }, body: JSON.stringify({ requestId: require("crypto").randomUUID(), givenNames: g, familyName: f, email: tag, source: "Phone call", note: "qa", confirmedNew: true }) });
      return sql(`select id from fo_person where firm_id='${A}' and lower(email)='${tag}'`); };
    const [lo, hi] = [await mk("Omar", "Haddad"), await mk("Omar", "Hadad")].sort();
    const PAIR = sql(`insert into fo_dup_review (firm_id, kind, low_id, high_id, score, reasons, status) values ('${A}','PERSON','${lo}','${hi}',84,'[{"key":"NAME","similarity":0.84}]'::jsonb,'OPEN') on conflict (firm_id, low_id, high_id) do update set status='OPEN', decided_by=null, decided_at=null returning id`);
    let p = await page({ token: OWNER });
    await p.goto(BASE + "/front-office/duplicates"); await p.locator(`[data-dup-pair="${PAIR}"]`).getByRole("button", { name: "Merge…" }).click({ timeout: 30000 });
    await p.locator("[data-merge-dialog]").waitFor(); await p.getByRole("dialog").getByRole("button", { name: "Next" }).dblclick(); await p.waitForTimeout(1200);
    ok("QA-1160: a double-click on Next leaves the merge dialog open (on step 2 or 3)", (await p.getByRole("dialog").count()) === 1, { dialogs: await p.getByRole("dialog").count() });
    await p.context().close();

    // QA-1161: Read only opening Trust is told it needs "Invoice: show": the page names a permission that does not match what was opened
    const reader = await signIn("sample-firm", { email: sql(`select email from platform_staff where email like 'adopt19-read_only-%' order by created_at desc limit 1`) });
    p = await page({ token: reader }); await p.goto(BASE + "/money/trust"); await p.locator("main [data-no-access]").waitFor({ timeout: 30000 });
    const t = await p.locator("main [data-no-access]").innerText(), h1 = await p.locator("main h1").first().innerText();
    ok("QA-1161: the Trust refusal names the page (h1 says Trust) and a permission about trust, not \"Invoice: show\"", /trust/i.test(h1) && !t.includes("Invoice: show"), { h1, t });
    await p.context().close();

    // QA-1162: with trust off, To move shows one sentence and no next step: no way home in the banner, and the h1 is "Money", not the page
    const solo = await signIn("sample-solo", { actorId: "user-S" });
    p = await page({ token: solo }); await p.goto(BASE + "/money/to-move"); await p.locator("main [data-feature-off]").waitFor({ timeout: 30000 });
    const links = await p.locator("main [data-feature-off] a, main [data-feature-off] button").count(), h = await p.locator("main h1").first().innerText();
    ok("QA-1162: the feature-off state offers a next step (a link or button in it) and names the page", links > 0 && h.trim() !== "Money", { links, h1: h });
    await p.context().close();

    // QA-1163: on Shared library › Fields › Birth country, after a refused wording, "The client reads:" shows the refused words under "Accepted"; the date is the browser's locale (12/13/2026)
    p = await page({ actor: "user-A" }); await p.goto(`${BASE}/library/fields/person.birth_country`); const panel = p.locator("[data-client-words]"); await panel.waitFor({ timeout: 60000 });
    await panel.getByLabel(/The question as the client reads it/).fill("Where were {him} born?"); await panel.getByRole("button", { name: /Accept/ }).click(); await p.waitForTimeout(1200);
    const reads = await panel.locator("p", { hasText: "The client reads:" }).innerText().catch(() => ""), acc = await panel.innerText();
    ok("QA-1163: after a refusal, the line labelled \"The client reads:\" does not show the refused words", !reads.includes("{him}") && !/Where were him born/.test(reads), { reads });
    ok("QA-1163: the accepted date reads as the team's date (e.g. 13 Dec 2026), not 12/13/2026", !/\b\d{1,2}\/\d{1,2}\/\d{4}\b/.test(acc), { line: acc.split("\n").find((l) => l.startsWith("Accepted by")) });
    await p.context().close();

    // QA-1164: a wrong address under Firm settings (/platform/…) shows the crumb "My account › Page not found"
    p = await page({ token: OWNER }); await p.goto(BASE + "/platform/no-such-page"); await p.getByRole("heading", { level: 1, name: "Page not found" }).waitFor({ timeout: 30000 });
    const crumb = await p.locator("nav[aria-label*=readcrumb], [data-crumb], main nav").first().innerText().catch(() => "");
    ok("QA-1164: the not-found crumb under /platform/ does not say \"My account\"", !/My account/.test(crumb), { crumb });
    await p.context().close();
  } catch (e) { fails++; console.log("STOP  " + String(e).slice(0, 300)); }
  finally { await b.close(); }
  console.log(`${fails} failing`); process.exit(fails ? 1 : 0);
})();
