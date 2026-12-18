// IR-5 Person rows under People and filings (runtime lane; investor-ready audit fix 5, QA-430): on a Visitor visa case
// where the principal's application is recorded as submitted and an adult child's is not started, each person's row
// reads its own filing: the principal "Submitted" with their own date and number, the child "Not started" with none.
// The note that nothing changes once a submission is recorded is said once, above the table, never per row, and the
// screen never says "not built here". Read at 1440 px like a person, by the row's text. The principal's record is
// written straight into filing_record (one row, as submission.ts writes it): recording through Prepare needs every form
// of the group ready, which this screen does not depend on. No model call (US$0).
//   zsh studio/tools/isolated.sh runtime_ir5 4471 start && node studio/tests/check_ir5_person_rows_browser.cjs 4471 xr_studio_runtime_ir5 [screenshot-dir]
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("../node_modules/playwright");
const { execFileSync, spawnSync } = require("node:child_process");

const STUDIO = path.resolve(__dirname, "..");
const PORT = Number(process.argv[2] ?? 4471), DB = process.argv[3] ?? "xr_studio_runtime_ir5", BASE = `http://localhost:${PORT}`, SHOTS = process.argv[4] ?? null;
const PSQL = process.env.PSQL || (fs.existsSync("/opt/homebrew/opt/postgresql@18/bin/psql") ? "/opt/homebrew/opt/postgresql@18/bin/psql" : "psql");
const sql = (q) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim();
const T = { timeout: 15000 };
let pass = 0, fail = 0;
const ok = (name, cond, detail) => { if (cond) { pass++; console.log(`PASS  ${name}`); } else { fail++; console.log(`FAIL  ${name}${detail === undefined ? "" : ` — ${JSON.stringify(detail).slice(0, 400)}`}`); } };
const call = async (method, p, body, actor = "user-O") => { const r = await fetch(`${BASE}/api${p}`, { method, headers: { "x-actor": actor, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, body: await r.json().catch(() => null) }; };
const yearsAgo = (y) => { const d = new Date(); d.setUTCFullYear(d.getUTCFullYear() - y); return d.toISOString().slice(0, 10); };
const NUMBER = "V300000501", ON = "2026-12-06";

(async () => {
  // A fresh copy (run-suites, CI): the released Visitor visa combination first, as check_c613_filing_changes_browser.cjs does.
  if (sql("select count(*) from combination where combination_key='vv.single'") === "0") {
    const tsx = (f) => { const r = spawnSync(path.join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", path.join(STUDIO, "api", "tsconfig.json"), path.join(STUDIO, f), String(PORT), DB], { encoding: "utf8", timeout: 600000, maxBuffer: 1 << 26 }); return `${f}: exit ${r.status}, ${String(r.stdout ?? "").trim().split("\n").pop()}`; };
    const done = [tsx("tests/runtime/setup_visitor_visa.ts"), tsx("acceptance/lib/setup_vv_m3.ts")];
    ok("setup: a fresh copy gets the released Visitor visa combination", sql("select count(*) from combination where combination_key='vv.single'") !== "0", done);
  }
  const combinationId = sql("select id from combination where combination_key='vv.single'");
  const firm = (await call("GET", "/runtime/firm")).body;
  const rep = (firm?.users ?? []).find((u) => (u.duties ?? []).includes("represent"))?.id ?? null;
  const open = await call("POST", "/runtime/cases", { combinationId, reference: `WALK-IR5-${Date.now().toString(36)}`, clientActor: "user-P", principal: { displayName: "Sample Client A" }, ...(rep ? { representative: rep } : {}), caseOfficers: ["user-O"] });
  const id = open.body?.id;
  ok("setup: a Visitor visa case opens", open.status === 201 || open.status === 200, open.body);
  const principal = (open.body?.people ?? []).find((p) => p.role === "principal")?.subject_id;
  await call("PUT", `/runtime/cases/${id}/answers/${principal}/person.date_of_birth`, { value: yearsAgo(45), expectedId: null });
  const child = await call("POST", `/runtime/cases/${id}/people`, { role: "child", displayName: "Sample Child A1" });
  await call("PUT", `/runtime/cases/${id}/answers/${child.body?.subject_id}/person.date_of_birth`, { value: yearsAgo(19), expectedId: null });

  // The principal's own filing, recorded as submitted (the row submission.ts writes; prepared and recorded by the officer).
  const prep = await call("GET", `/runtime/cases/${id}/prepare`);
  const own = (s) => (prep.body?.filings ?? []).find((f) => (f.owner?.subject ?? f.applicants?.[0]?.subject) === s);
  const fP = own(principal), fC = own(child.body?.subject_id);
  ok("setup: the principal and the adult child each have their own application", !!fP && !!fC && fP.id !== fC.id, prep.body?.filings);
  sql(`insert into filing_record (id, workspace_id, firm_id, case_id, filing_id, submission_group_id, our_reference, submitted_on, application_number, prepared_by, recorded_by, filed_facts)
       select gen_random_uuid(), f.workspace_id, f.firm_id, f.case_id, f.id, f.submission_group_id, 'SAMPLE-REF-IR5', '${ON}', '${NUMBER}', 'user-O', 'user-O', '[]'::jsonb from filing f where f.id = '${fP.id}'`);
  sql(`update filing set application_number = '${NUMBER}' where id = '${fP.id}'`);

  const browser = await chromium.launch(require("../acceptance/lib/launch-options.cjs").chromiumOptions({ headless: true }));
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  await ctx.addInitScript(() => { localStorage.setItem("xr-actor", "user-O"); });
  const p = await ctx.newPage();
  try {
    await p.goto(`${BASE}/cases/${id}/people`);
    const section = p.locator("section[data-people-filings]");
    await section.getByRole("heading", { name: "People and filings" }).waitFor(T);
    await section.locator("[data-recorded-note]").waitFor(T);
    await section.scrollIntoViewIfNeeded();
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await section.screenshot({ path: path.join(SHOTS, "ir5-people-and-filings.png") }); }
    const rowP = await section.locator("tr", { hasText: "Sample Client A" }).locator("[data-person-status]").innerText();
    const rowC = await section.locator("tr", { hasText: "Sample Child A1" }).locator("[data-person-status]").innerText();
    ok("IR-5 pass: the principal's row reads their own status and number (Submitted, To IRCC on 2026-12-06 · V300000501)",
      /Submitted/.test(rowP) && rowP.includes(`To IRCC on ${ON} · ${NUMBER}`), rowP);
    ok("IR-5 fail: the not-started child's row reads Not started, with no date and no number (never the principal's)",
      /Not started/.test(rowC) && !/Submitted|IRCC|V3\d{8}/.test(rowC), rowC);
    const text = await section.innerText();
    ok("IR-5 pass: the lifecycle note is said once for the table, not on each row", (await section.locator("[data-recorded-note]").count()) === 1 && (text.match(/Taking back a submitted application/g) ?? []).length === 1, text);
    ok("IR-5 fail: the screen never says \"not built here\", and the principal's number shows once", !/not built here/i.test(text) && text.split(NUMBER).length === 2, text);
    ok("IR-5 pass (BR-7 kept): with a recorded application no row offers a change", (await section.locator("[data-person-menu]").count()) === 0);
  } catch (e) { ok(`the walk ran to its end (${e.message.split("\n")[0]})`, false); }
  await browser.close();
  console.log(`\n${pass}/${pass + fail} passed`);
  process.exitCode = fail ? 1 : 0;
})();
