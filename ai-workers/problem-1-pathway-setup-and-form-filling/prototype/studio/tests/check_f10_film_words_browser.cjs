// F-10 (tech lead, Lead 3, 15 Dec; the film's first-impression words): QA-1300, QA-1304, QA-1305, QA-1306 walked in a real
// browser. Recording mode (IR-1) is on as the film is shot; each "off" check proves the switch, not a lost word, hides it.
//   QA-1300 sign-in: no "Simulated" while recording (off: the words are there).
//   QA-1304 the family case: no decision number, "US$0" or "Paying is not built" while recording (off: the build note is
//           kept on the fee basis; the decision number and US$0 are gone either way).
//   QA-1305 the case's place line and tab name it by its case number, C-…, never its own reference; the client reads it too.
//   QA-1306 the link email and the client's first page name the firm; no "Unconfirmed: no counsel" in front of the client
//           while recording (off: our tag is shown, as before); the Send dialog says nothing about a prototype.
// One own-link send (QA-1306), so run it on an isolated golden copy, never :4400. US$0: no model call.
// It loads the golden copy itself (tools/demo-golden.sh) when the copy has no finished story yet.
//   zsh studio/tools/isolated.sh f10 4480 start PLATFORM_SAMPLE_SEED=on && node studio/tests/check_f10_film_words_browser.cjs 4480
const { chromium } = require("playwright");
const { crumbTrail } = require("./lib/shell.cjs"); // UI-SHELL-TESTS: the shell's moving parts, read in one place
const PORT = process.argv[2] || "4480";
const BASE = `http://localhost:${PORT}`;
const FIRM = "Sample immigration firm";
const results = [];
const ok = (name, pass, detail = "") => { results.push(pass); console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${String(detail).slice(0, 140)})` : ""}`); };

async function ctxAt(b, width, { actor = "", recording = "on" } = {}) {
  const c = await b.newContext({ viewport: { width, height: width > 500 ? 900 : 844 } });
  await c.addInitScript(([a, r]) => { if (!sessionStorage.getItem("f10-init")) { if (a) localStorage.setItem("xr-actor", a); if (r === "on") localStorage.setItem("xr-demo-recording", "on"); else localStorage.removeItem("xr-demo-recording"); sessionStorage.setItem("f10-init", "1"); } }, [actor, recording]);
  return c;
}
const body = async (p) => p.locator("body").innerText();

(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const story = async () => (await (await fetch(`${BASE}/api/demo/status`, { headers: { "x-actor": "user-A" } })).json()).story?.cases?.family;
  let family = (await story()) || process.argv[3];
  if (!family) {
    const g = require("child_process").spawnSync("bash", [require("path").join(__dirname, "..", "tools", "demo-golden.sh"), PORT], { encoding: "utf8", timeout: 1_200_000 });
    if (g.status !== 0) { console.log(`FAIL  tools/demo-golden.sh ${PORT} exit ${g.status}: ${(g.stdout + g.stderr).slice(-400)}`); process.exit(1); }
    family = await story();
  }
  if (!family) { console.log("STOP  no finished story on this copy: run tools/demo-golden.sh first"); process.exit(2); }
  const caseRow = await (await fetch(`${BASE}/api/runtime/cases/${family}`, { headers: { "x-actor": "user-O" } })).json();
  const number = caseRow.case_number, reference = caseRow.reference;
  try {
    for (const w of [1440, 390]) {
      for (const rec of ["on", "off"]) {
        const c = await ctxAt(b, w, { recording: rec }); const p = await c.newPage();
        await p.goto(`${BASE}/sign-in`, { waitUntil: "networkidle" });
        await p.getByText(/More people/).first().click(); await p.waitForTimeout(300);
        const t = await body(p);
        if (rec === "on") ok(`QA-1300 pass: sign-in says no "Simulated" while recording @${w}`, !/simulated/i.test(t), (t.match(/[^\n]*imulated[^\n]*/) || [""])[0]);
        else ok(`QA-1300 fail-side: with recording off the sign-in still says "Simulated" (the switch hides it) @${w}`, /Simulated people: no passwords/.test(t) && /· Simulated/.test(t));
        await c.close();
      }
      for (const rec of ["on", "off"]) {
        const c = await ctxAt(b, w, { actor: "user-O", recording: rec }); const p = await c.newPage();
        await p.goto(`${BASE}/cases/${family}`, { waitUntil: "networkidle" }); await p.waitForTimeout(1200);
        // Every fold open, so the words checked are the whole page's (opened in the page: one call, no click per fold).
        await p.evaluate(() => document.querySelectorAll("details").forEach((d) => { d.open = true; }));
        await p.waitForTimeout(600);
        const title = await p.title(), overview = await body(p);
        const top = overview.split("\n").slice(0, 15).join(" ");
        // UI-9: the case is seven tabs (the fees and their basis on Submission); the words checked are every tab's,
        // each opened by its address (so it is the only panel drawn), every fold open, as the one long page was.
        let t = overview;
        for (const tab of ["people", "documents", "forms", "findings", "submission", "notes"]) {
          await p.goto(`${BASE}/cases/${family}/${tab}`, { waitUntil: "networkidle" }); await p.waitForTimeout(1200);
          await p.evaluate(() => document.querySelectorAll("details").forEach((d) => { d.open = true; }));
          await p.waitForTimeout(600);
          t += "\n" + await body(p);
        }
        if (rec === "on") {
          ok(`QA-1304 pass: no decision number, "US$0" or "Paying is not built" on the case while recording @${w}`, !/P-\d{2,4}|US\$0|Paying is not built/.test(t), (t.match(/P-\d{2,4}|US\$0|Paying is not built/g) || []).join(", "));
          ok(`QA-1305 pass: the place line and the tab name the case ${number}, not ${reference} @${w}`, /^C-\d{4}-\d{5}$/.test(number) && top.includes(number) && title.includes(number) && !title.includes(reference ?? "\u0000"), title);
        } else {
          ok(`QA-1304 fail-side: with recording off the fee basis keeps its build note, and still no decision number or "US$0" @${w}`, /Paying is not built/.test(t) && !/P-380|US\$0(?![.\d])/.test(t), (t.match(/P-380|US\$0/g) || []).join(", "));
          ok(`QA-1305 fail-side: the firm's own reference is still on the case (Details), moved from the line, never removed @${w}`, !reference || t.includes(reference));
        }
        await c.close();
      }
    }
    // QA-1305: a sub-page's place line (useCaseWhere) and the client's own line.
    { const c = await ctxAt(b, 1440, { actor: "user-O" }); const p = await c.newPage();
      await p.goto(`${BASE}/cases/${family}/questionnaire`, { waitUntil: "networkidle" }); await p.waitForTimeout(1200);
      const line = await crumbTrail(p).first().innerText().catch(() => "");
      ok("QA-1305 pass: a case sub-page's place line names the case number (Client questionnaire)", line.includes(number) && !line.includes(reference ?? "\u0000"), line.replace(/\s+/g, " "));
      await c.close(); }
    // QA-1304 (breaker m1): the case's Review page, the "US$0" asides (the Saved price pill "US$0.00" is a price, kept).
    for (const rec of ["on", "off"]) {
      const c = await ctxAt(b, 1440, { actor: "user-O", recording: rec }); const p = await c.newPage();
      await p.goto(`${BASE}/cases/${family}/review`, { waitUntil: "networkidle" });
      await p.locator("[data-run-steps]").first().waitFor({ timeout: 30_000 });
      const t = await body(p), aside = /US\$0(?![.\d])/;
      if (rec === "on") ok("QA-1304 pass: the case's Review page has no \"US$0\" aside while recording", !aside.test(t), (t.match(/[^\n]*US\$0(?![.\d])[^\n]*/) || [""])[0]);
      else ok("QA-1304 fail-side: with recording off the Review page keeps its \"US$0\" asides (the switch hides them)", aside.test(t));
      await c.close();
    }
    { const c = await ctxAt(b, 390, { actor: caseRow.client }); const p = await c.newPage();
      await p.goto(`${BASE}/cases/${family}/questionnaire`, { waitUntil: "networkidle" }); await p.waitForTimeout(1200);
      const t = await body(p);
      ok("QA-1305 pass: in the portal the client reads \"Case C-…\", not the firm's reference (unchanged from main; the link's line is checked below)", t.includes(`Case ${number}.`) && !t.includes(`Case ${reference}`), (t.match(/Case [^\n.]*\./) || [""])[0]);
      await c.close(); }
    // QA-1306: one send as the officer, then the client's link at 390 px; the code from the demo inbox.
    for (const rec of ["on", "off"]) {
      const c = await ctxAt(b, 1440, { actor: "user-O", recording: rec }); const p = await c.newPage(); p.on("dialog", (d) => d.accept());
      await p.goto(`${BASE}/cases/${family}/people`, { waitUntil: "networkidle" }); // UI-9: own links (Send…) are on the People tab
      await p.getByRole("button", { name: /^(Send…|Send to a new address…)$/ }).first().click();
      const dlg = p.locator('[role="dialog"]'); const dlgText = await dlg.innerText();
      if (rec === "on") ok("QA-1306 pass: the Send dialog says nothing about a prototype while recording", !/prototype/i.test(dlgText));
      else ok("QA-1306 fail-side: with recording off the Send dialog keeps its prototype hint", /prototype/i.test(dlgText));
      const to = `f10-${rec}-${Date.now()}@example.com`;
      await dlg.locator("input").first().fill(to); await dlg.getByRole("button", { name: /^Send/ }).last().click(); await p.waitForTimeout(1500);
      const inbox = async () => (await (await fetch(`${BASE}/api/demo/inbox?address=${encodeURIComponent(to)}`, { headers: { "x-actor": "user-O" } })).json()).messages || [];
      const link = (await inbox()).find((m) => m.kind === "link");
      if (rec === "on") ok("QA-1306 pass: the link email names the firm", !!link && link.body.startsWith(`${FIRM} asked you`) && !/a firm is handling/.test(link.body), link ? link.body.split("\n")[0] : "no link email");
      if (link) {
        // Recording on at 1440 (the header shows the frame's title there); off at 390.
        const q = await (await ctxAt(b, rec === "on" ? 1440 : 390, { recording: rec })).newPage();
        await q.goto(`${BASE}${link.link}`, { waitUntil: "networkidle" }); await q.getByRole("button", { name: "Send me a code" }).waitFor({ timeout: 20_000 });
        if (rec === "on") { // review r1 I2: the first page a client sees, "Check it's you", before any code
          await q.waitForFunction((f) => document.title.includes(f), FIRM, { timeout: 10_000 }).catch(() => null);
          const h = await q.locator("header").first().innerText(), tab0 = await q.title();
          ok("QA-1306 pass: the link's first page (before the code) names the firm in its header and tab @1440", h.includes(FIRM) && tab0 === `Your questions · ${FIRM}`, `${h.replace(/\s+/g, " ").slice(0, 60)} | ${tab0}`);
        }
        await q.getByRole("button", { name: "Send me a code" }).click(); await q.waitForTimeout(1200);
        const code = (((await inbox()).find((m) => m.kind === "code") || {}).body || "").match(/(\d{3}) ?(\d{3})/);
        await q.locator("input").first().fill(code ? code[1] + code[2] : ""); await q.getByRole("button", { name: "Continue" }).click();
        await q.getByText("Before you start").waitFor({ timeout: 20_000 });
        const t = await body(q), tab = await q.title(), header = await q.locator("header").first().innerText();
        if (rec === "on") {
          ok('QA-1306 pass: the client\'s first page names the firm and has no "Unconfirmed: no counsel"', !/Unconfirmed: no counsel/.test(t) && t.includes(`Your answers go to ${FIRM}`), t.split("\n").find((l) => /answers go to/.test(l)));
          ok("QA-1306 pass: Before you start is named for the firm (header title and tab) @1440", header.includes(FIRM) && tab === `Your questions · ${FIRM}`, tab);
          // review r1 I1: the client's own questions read the case number (the link's page, not the portal's).
          await q.getByRole("button", { name: "Continue to my questions" }).click();
          await q.getByText(/You answer your own questions/).waitFor({ timeout: 20_000 });
          const qs = await body(q);
          ok(`QA-1305 pass: on their own link the client reads "Case ${number}.", not the firm's reference`, qs.includes(`Case ${number}.`) && !qs.includes(reference ?? "\u0000"), (qs.match(/Case [^\n.]*\./) || [""])[0]);
        } else ok('QA-1306 fail-side: with recording off our counsel tag is shown (the switch hides it)', /Unconfirmed: no counsel/.test(t) && t.includes(`Your answers go to ${FIRM}`));
        await q.context().close();
      } else ok(`QA-1306: a link email arrived (recording ${rec})`, false, "no link email");
      await c.close();
    }
  } finally { await b.close(); }
  const failed = results.filter((r) => !r).length;
  console.log(`${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
