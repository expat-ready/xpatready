// QA-138 (UX · Minor, C11.8; P-decisions on AI off, US$0): with AI switched off on this copy, Forms › a form › Draft
// with AI offered "Live … up to US$5" as a choosable option (the server refused it, so nothing was spent). Now the dialog
// plans Live when it opens (no model call, US$0), greys it with the reason and starts on Saved, as the form finder's
// dialog does. A pass and a failing case; the server's own refusal is checked too. No AI call (US$0).
//   zsh studio/tools/isolated.sh forms_q138 4454 start && node studio/tests/check_forms_qa138_live_off_browser.cjs 4454 xr_studio_forms_q138
const fs = require("node:fs"); const { execFileSync } = require("node:child_process");
const { chromium } = require("../node_modules/playwright");
const PORT = Number(process.argv[2] ?? 4454), DB = process.argv[3] ?? "xr_studio_forms_q138";
const BASE = `http://localhost:${PORT}`;
const PSQL = fs.existsSync("/opt/homebrew/opt/postgresql@18/bin/psql") ? "/opt/homebrew/opt/postgresql@18/bin/psql" : "psql";
const sql = (q) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim();
let fail = 0, pass = 0;
const step = (name, ok, detail) => { if (ok) pass++; else fail++; console.log(`${ok ? "PASS" : "FAIL"}  QA-138: ${name}${!ok && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`); };

(async () => {
  const b = await chromium.launch(require("../acceptance/lib/launch-options.cjs").chromiumOptions({ headless: true }));
  try {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const p = await ctx.newPage();
    const api = async (pth, init = {}) => { const r = await p.request.fetch(`${BASE}/api${pth}`, { method: init.method ?? "GET", headers: { "x-actor": "user-A", "content-type": "application/json" }, data: init.data }); return { status: r.status(), body: await r.json().catch(() => null) }; };
    await p.goto(BASE); await p.evaluate(() => { try { localStorage.setItem("xr-actor", "user-A"); } catch { /* storage off: the default actor */ } });
    step("setup: the demo sample loads", (await api("/demo/load", { method: "POST", data: {} })).status < 300);
    const vv = sql("select id from combination where combination_key='vv.single'");
    const att = sql(`select id from source_attachment where combination_id='${vv}' and file_name='imm5257e.pdf' limit 1`);
    const plan = (await api("/ai/plan", { method: "POST", data: { scope: { kind: "source", ids: [att] }, mode: "LIVE", draftAgain: true } })).body;
    step("setup: AI is switched off on this copy (the plan says so, no model call)", plan?.live?.on === false, plan?.live);
    const jobs0 = sql(`select count(*) from drafting_job where combination_id='${vv}'`);

    await p.goto(`${BASE}/c/${vv}/forms`); await p.locator("[data-filing]").first().waitFor({ timeout: 30000 });
    await p.getByRole("button", { name: /^Draft with AI/ }).first().click();
    const dlg = p.getByRole("dialog"); await dlg.waitFor();
    // The Live line says why once the plan is in (a loud wait: a timeout fails the check).
    await dlg.locator("[data-live-off-why]").waitFor({ timeout: 20000 });
    const live = dlg.locator('input[type="radio"]').first();
    step("fail case: Live cannot be chosen while AI is switched off on this copy", await live.isDisabled() && !(await live.isChecked()), { disabled: await live.isDisabled(), checked: await live.isChecked() });
    const words = await dlg.locator("[data-live-off-why]").innerText();
    step("pass: the Live line says AI is switched off and no paid call can start, and offers no price", /AI is switched off on this copy/.test(words) && !/US\$5/.test(words), words);
    const start = dlg.locator("[data-draft-start]");
    step("pass: the dialog starts on Saved (US$0), never Start Live", (await start.getAttribute("data-mode")) === "replay" && /Use Saved \(US\$0\)/.test(await start.innerText()), await start.innerText());
    await dlg.getByRole("button", { name: "Cancel" }).click();
    step("pass: opening the dialog started nothing", sql(`select count(*) from drafting_job where combination_id='${vv}'`) === jobs0);
    const refused = await api(`/attachments/${att}/draft`, { method: "POST", data: { mode: "live", idempotencyKey: `q138-${Date.now()}` } });
    step("control: the server still refuses a live draft at the door (nothing spent)", refused.status >= 400, refused);
  } finally { await b.close(); }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("STOP", e); process.exit(1); });
