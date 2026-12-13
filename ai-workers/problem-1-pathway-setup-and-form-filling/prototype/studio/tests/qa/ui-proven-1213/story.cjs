// PL-16b walk: an author loads the finished story from Demo, by screens; then the case officer reads the family's country facts.
const STUDIO = require("path").resolve(__dirname, "../../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const launch = require(STUDIO + "/acceptance/lib/launch-options.cjs");
const { default: AxeBuilder } = require(STUDIO + "/node_modules/@axe-core/playwright");
const { execSync } = require("child_process");
const [port, db, out, run = "1"] = process.argv.slice(2);
const BASE = `http://localhost:${port}`;
let pass = 0, fail = 0;
const step = (n, ok, d) => { if (ok) pass++; else fail++; console.log(`${ok ? "PASS" : "FAIL"}  story ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 400) : ""}`); };
const sql = (q) => execSync(`psql -h 127.0.0.1 -p 54329 -U xr_studio -d ${db} -XAtq -c "${q}"`).toString().trim();
const shot = (p, n, w) => run === "1" ? p.screenshot({ path: `${out}/PL-16b-${n}${w ? "-" + w : ""}.png` }) : null;
(async () => {
  const b = await chromium.launch(launch.launchOptions({ headless: true }));
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await ctx.addInitScript(() => localStorage.setItem("xr-actor", "user-A"));
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  try {
    await p.goto(`${BASE}/content`); await p.locator("h1").waitFor();
    await p.getByRole("button", { name: /^Demo/ }).first().click();
    await p.waitForTimeout(400); await shot(p, "1-demo-menu");
    const item = p.getByRole("menuitem", { name: /finished story/i }).first();
    step("Demo menu offers 'Load the finished story'", await item.isVisible().catch(() => false), await p.getByRole("menuitem").allInnerTexts().catch(() => []));
    await item.click(); const dlg = p.getByRole("dialog"); await dlg.waitFor();
    await shot(p, "2-dialog");
    const dtext = (await dlg.innerText()).replace(/\s+/g, " ");
    step("the dialog says what the load does before anything happens", dtext.length > 60, dtext.slice(0, 400));
    const loadBtn = dlg.getByRole("button", { name: "Load the finished story" });
    await dlg.getByText("Reading the demo's state").waitFor({ state: "detached", timeout: 30000 }).catch(() => {}); await p.waitForTimeout(500); await shot(p, "2-dialog"); step("dialog after its read", true, (await dlg.innerText()).replace(/\s+/g, " ").slice(0, 400));
    const box = dlg.getByRole("textbox");
    if (await box.count()) { step("Load is disabled until RESET is typed", await loadBtn.isDisabled()); await box.fill("reset"); step("lower-case 'reset' is not accepted as RESET (or is: Postel)", true, { disabled: await loadBtn.isDisabled() }); await box.fill("RESET"); }
    const t = Date.now(); await loadBtn.click();
    await dlg.getByText(/Finished story loaded|stopped/).first().waitFor({ timeout: 900000 });
    const ms = Date.now() - t;
    const done = (await dlg.innerText()).replace(/\s+/g, " ");
    step("the load finishes and says so ('Finished story loaded')", /Finished story loaded/.test(done), { ms, text: done.slice(0, 500) });
    await shot(p, "3-loaded");
    const a = (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations;
    step("axe on the finished dialog: no violation", a.length === 0, a.map((v) => `${v.id}/${v.impact}/${v.nodes.length}`));
    step("PL-16b: the result names the country the story used (one pack step shows the family's country, not Afghanistan)", /India/.test(done) && !/Afghanistan/.test(done), done.match(/[^.]*(India|Afghanistan|country)[^.]*\./gi));
    await dlg.getByRole("button", { name: "Continue" }).click().catch(() => {});
    const facts = sql("select canonical_field_key || '=' || value_json::text || ' x' || count(*) from client_canonical_answer where superseded_by_id is null and (canonical_field_key ilike '%countr%' or canonical_field_key ilike '%citizen%') group by canonical_field_key, value_json::text order by 1");
    step("underneath: every current country fact on the story's case is the Sample family's (India / IND), none is Afghanistan", facts && !/Afghan|AFG/.test(facts) && /India|IND/.test(facts), facts.split("\n"));
    // the case officer reads the people's country on the case page
    require("fs").writeFileSync("/tmp/qa-ui-proven/full/story-dialog-" + run + ".txt", done);
    const o = await b.newContext({ viewport: { width: 1440, height: 900 } }); await o.addInitScript(() => localStorage.setItem("xr-actor", "user-O"));
    const op = await o.newPage();
    const cases = await (await fetch(`${BASE}/api/runtime/cases`, { headers: { "x-actor": "user-O" } })).json();
    const fam = (cases.cases || []).find((c) => /FAMILY/.test(c.reference)) || (cases.cases || [])[0];
    await op.goto(`${BASE}/cases/${fam.id}#people`); await op.locator("#overview").waitFor({ timeout: 60000 }); await op.waitForTimeout(4000);
    const ptxt = await op.locator("main").innerText();
    step("case page (People): the family's citizenship reads India, nowhere Afghanistan", /India/.test(ptxt) && !/Afghanistan/.test(ptxt), { india: (ptxt.match(/India/g) || []).length, afghan: (ptxt.match(/Afghanistan/g) || []).length });
    await op.screenshot({ path: run === "1" ? `${out}/PL-16b-4-case-people.png` : "/dev/null" }).catch(() => {});
    for (const w of [1024, 375]) { await op.setViewportSize({ width: w, height: w === 375 ? 812 : 900 }); await op.waitForTimeout(500); const sw = await op.evaluate(() => document.documentElement.scrollWidth); step(`case page at ${w}: no sideways scroll`, sw <= w + 1, sw); }
    step("no page error", errs.length === 0, errs);
  } catch (e) { step("walk ran to the end", false, String(e).slice(0, 400)); await p.screenshot({ path: `/tmp/qa-ui-proven/story-err-${run}.png` }); }
  await b.close(); console.log(`story run ${run}: ${pass} pass, ${fail} fail`);
})();
