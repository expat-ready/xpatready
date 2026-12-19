// qa QA-RETEST-FIXED (19 Dec): the parts of the film-path rows QA-1304, QA-1305, QA-1306, QA-1309 and QA-1310 that
// check_qa_film_path_1215.cjs does not read (the 16 Dec close sweep's narrowed remainders). Each FAIL is the part still open.
// Read-only on the copy except one own-link send. Isolated golden copy only, never :4400:
//   zsh tools/isolated.sh qa_rt 4473 start --ttl 60 PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on \
//     && trap 'zsh tools/isolated.sh qa_rt 4473 stop' EXIT && bash tools/demo-golden.sh 4473 && node tests/qa/walk_retest_fixed_1219.cjs 4473 [shots dir]
// US$0: no model call.
const STUDIO = require("path").resolve(__dirname, "../..");
const fs = require("fs");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const launch = require(STUDIO + "/acceptance/lib/launch-options.cjs");
const PORT = process.argv[2] || "4473";
const SHOTS = process.argv[3] || "";
const BASE = `http://localhost:${PORT}`;
const OWNER = "representative@sample-firm.example.com";
const results = [];
const ok = (id, name, pass, detail = "") => { results.push({ id, pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id} ${name}${detail ? `  (${String(detail).replace(/\s+/g, " ").slice(0, 160)})` : ""}`); };
const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }); } };
const dump = (name, t) => { if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true }); if (SHOTS) fs.writeFileSync(`${SHOTS}/${name}.txt`, t); };

async function ctxAt(b, width, { actor, recording } = {}) {
  const c = await b.newContext({ viewport: { width, height: width > 500 ? 900 : 844 } });
  await c.addInitScript(([a, r]) => { if (!sessionStorage.getItem("qa-init")) { if (a) localStorage.setItem("xr-actor", a); if (r === "on") localStorage.setItem("xr-demo-recording", "on"); else localStorage.removeItem("xr-demo-recording"); sessionStorage.setItem("qa-init", "1"); } }, [actor || "", recording || "off"]);
  return c;
}
async function firmSignedIn(b, width, recording) {
  const c = await ctxAt(b, width, { recording: "off" });
  const p = await c.newPage();
  await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
  await p.goto(`${BASE}/home?recording=${recording}`, { waitUntil: "networkidle" });
  return { c, p };
}
// The date shapes QA-1310 lists: ISO day, "15 Dec, 10:14", "Dec 15, 2026, 10:14 a.m.", "15/12/2026, 10:35:38", "today at 10:13 a.m.".
const SHAPES = {
  iso: /\b20\d\d-\d\d-\d\d\b/, dayMonTime: /\b\d{1,2} [A-Z][a-z]{2},? \d\d:\d\d\b/, monDayYear: /\b[A-Z][a-z]{2} \d{1,2}, 20\d\d\b/,
  slash: /\b\d{1,2}\/\d{1,2}\/20\d\d\b/, monDay: /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2}\b(?!,? 20)/, relative: /\btoday at \d/i,
};
const shapesIn = (t) => Object.entries(SHAPES).filter(([, re]) => re.test(t)).map(([k, re]) => `${k}:"${t.match(re)[0]}"`);

(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : launch.launchOptions({ headless: true }));
  const status = await (await fetch(`${BASE}/api/demo/status`, { headers: { "x-actor": "user-A" } })).json();
  const family = status.story?.cases?.family;
  if (!family) { console.log("STOP  no finished story on this copy: run tools/demo-golden.sh first"); process.exit(2); }
  const allShapes = new Set();
  try {
    for (const w of [1440, 390]) {
      // QA-1304: the Own links "Stand-in" chip with recording off (the close sweep's remainder).
      { const { c, p } = await firmSignedIn(b, w, "off");
        await p.goto(`${BASE}/cases/${family}`, { waitUntil: "networkidle" }); await p.waitForTimeout(1000);
        const t = await p.locator("body").innerText(); dump(`case-${w}`, t); await shot(p, `qa1304-1305-case-${w}`);
        const chips = await p.getByText("Stand-in", { exact: true }).count();
        ok("QA-1304", `no "Stand-in" chip on the family case, recording off @${w}`, chips === 0, `${chips} chip(s)`);
        // QA-1305: tab title and the case named by its number, not its reference or a short id.
        const title = await p.title();
        ok("QA-1305", `the case's tab title names the case number @${w}`, /C-20\d\d-\d{5}/.test(title) && !/SAMPLE-VV/.test(title), title);
        const top = t.split("\n").slice(0, 25).join(" | ");
        ok("QA-1305", `the case page's top does not name the case by its reference @${w}`, !/SAMPLE-VV-FAMILY-1/.test(top), (top.match(/[^|]*SAMPLE-VV-FAMILY-1[^|]*/) || [""])[0]);
        shapesIn(t).forEach((s) => allShapes.add(`case:${s}`));
        // Activity: "on case 98dcf35b"
        await p.goto(`${BASE}/platform/activity-log`, { waitUntil: "networkidle" }); await p.waitForTimeout(2000);   // the firm's Activity log (AUD-4s)
        const at = await p.locator("body").innerText(); dump(`case-activity-${w}`, at); await shot(p, `qa1305-activity-${w}`);
        const shortId = at.match(/\bon case [0-9a-f]{8}\b/);
        const lines = (at.match(/\bon a case\b|\bcase\b/gi) || []).length;
        ok("QA-1305", `Activity names no case by a short id (log loaded: ${lines} case mentions) @${w}`, lines > 0 && !shortId, shortId ? shortId[0] : "");
        shapesIn(at).forEach((s) => allShapes.add(`activity:${s}`));
        // Cases list, Home, the Configurator and the client page: dates and the client's address.
        await p.goto(`${BASE}/cases`, { waitUntil: "networkidle" }); await p.waitForTimeout(800);
        const ct = await p.locator("body").innerText(); dump(`cases-${w}`, ct); await shot(p, `qa1305-cases-${w}`);
        ok("QA-1305", `the Cases list names the family case by its number only, no reference under it @${w}`, !/SAMPLE-VV-FAMILY-1/.test(ct), (ct.match(/C-2026-00001\s+SAMPLE-VV-FAMILY-1/) || [""])[0]); shapesIn(ct).forEach((s) => allShapes.add(`cases:${s}`));
        await p.goto(`${BASE}/home`, { waitUntil: "networkidle" }); await p.waitForTimeout(800);
        const ht = await p.locator("body").innerText(); dump(`home-${w}`, ht); shapesIn(ht).forEach((s) => allShapes.add(`home:${s}`));
        await p.goto(`${BASE}/clients`, { waitUntil: "networkidle" }); await p.waitForTimeout(800);
        const first = p.locator("table tbody tr a").first();
        if (await first.count()) { await first.click(); await p.waitForTimeout(1000);
          const url = new URL(p.url()).pathname;
          ok("QA-1305", `a client's page address carries no actor id @${w}`, !/\/user-[A-Z]\b/.test(url), url); }
        await c.close(); }
    }
    // QA-1310: the Configurator and the console.
    { const c = await ctxAt(b, 1440, { actor: "user-A" }); const p = await c.newPage();
      await p.goto(`${BASE}/library`, { waitUntil: "networkidle" }); await p.waitForTimeout(800);
      const t = await p.locator("body").innerText(); dump("configurator-1440", t); shapesIn(t).forEach((s) => allShapes.add(`configurator:${s}`)); await c.close(); }
    const sys = await (await fetch(`${BASE}/api/system/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "ops.sample@expatready.example.com", secondStep: true }) })).json();
    if (!sys.token) ok("QA-1309", "our console sign-in", false, JSON.stringify(sys));
    else for (const w of [1440, 390]) {
      const c = await b.newContext({ viewport: { width: w, height: w > 500 ? 900 : 844 } });
      await c.addInitScript((tok) => { sessionStorage.setItem("xr-system-session", JSON.stringify({ token: tok, expiresAt: Date.now() + 3_600_000 })); localStorage.setItem("xr-demo-recording", "on"); }, sys.token);
      const p = await c.newPage();
      await p.goto(`${BASE}/system/firms`, { waitUntil: "networkidle" }); await p.waitForTimeout(1200);
      const t = await p.locator("body").innerText(); dump(`console-firms-${w}`, t); await shot(p, `qa1309-firms-${w}`);
      const cells = await p.locator("[data-account-manager]").allInnerTexts();
      ok("QA-1309", `every firm shows an Account manager, not "None" (recording on) @${w}`, cells.length > 0 && cells.every((x) => !/^None\b/.test(x.trim())), cells.join(" / ") || "no cells");
      shapesIn(t).forEach((s) => allShapes.add(`console:${s}`));
      await c.close();
    }
    // QA-1306: the client portal's footer gives a way to contact the firm (one own-link send).
    { const c = await ctxAt(b, 1440, { actor: "user-O" }); const p = await c.newPage(); p.on("dialog", (d) => d.accept());
      await p.goto(`${BASE}/cases/${family}`, { waitUntil: "networkidle" });
      await p.getByRole("button", { name: /^(Send…|Send to a new address…)$/ }).first().click();
      const dlg = p.locator('[role="dialog"]');
      const to = `qa-retest-${Date.now()}@example.com`;
      await dlg.locator("input").first().fill(to); await dlg.getByRole("button", { name: /^Send/ }).last().click(); await p.waitForTimeout(1500);
      const inbox = async () => (await (await fetch(`${BASE}/api/demo/inbox?address=${encodeURIComponent(to)}`, { headers: { "x-actor": "user-O" } })).json()).messages || [];
      const msgs = await inbox(); const link = msgs.find((m) => m.kind === "link");
      if (!link) ok("QA-1306", "the own link arrives", false, "no link email");
      else for (const w of [1440, 390]) {
        const q = await (await ctxAt(b, w, { recording: "on" })).newPage();   // the film's view
        await q.goto(`${BASE}${link.link}`, { waitUntil: "networkidle" });
        if (await q.getByRole("button", { name: "Send me a code" }).count()) {
          await q.getByRole("button", { name: "Send me a code" }).click(); await q.waitForTimeout(1200);
          const code = ((((await inbox()).filter((m) => m.kind === "code").pop()) || {}).body || "").match(/(\d{3}) ?(\d{3})/);
          await q.locator("input").first().fill(code ? code[1] + code[2] : ""); await q.getByRole("button", { name: "Continue" }).click(); await q.waitForTimeout(1500);
        }
        const cont = q.getByRole("button", { name: /Continue to my questions/ }).or(q.getByRole("link", { name: /Continue to my questions/ })).first();
        if (await cont.count()) { await cont.click(); await q.waitForTimeout(1500); }
        const t = await q.locator("body").innerText(); dump(`portal-${w}`, t); await shot(q, `qa1306-portal-${w}`);
        const foot = (await q.locator("[data-portal-footer]").allInnerTexts()).join(" ");
        ok("QA-1306", `the client's own-link page gives a way to contact the firm (an email, phone or link; the client portal's footer is web/src/modules/portal/frame.tsx:73, words only) @${w}`, /@/.test(foot) || (await q.locator('a[href^="mailto:"], a[href^="tel:"]').count()) > 0, foot || "no footer, no mailto or tel link");
        const caseRef = t.match(/Case SAMPLE-[A-Z0-9-]+/);
        ok("QA-1305", `the client reads no case reference @${w}`, !caseRef, caseRef ? caseRef[0] : "");
        shapesIn(t).forEach((s) => allShapes.add(`portal:${s}`));
        await q.context().close();
      }
      await c.close(); }
  } finally { await b.close(); }
  const kinds = new Set([...allShapes].map((s) => s.split(":")[1]));
  console.log(`INFO  QA-1310 date shapes seen: ${[...allShapes].join(" · ")}`);
  ok("QA-1310", "one date shape across the walk (Cases, case, Activity, Home, Configurator, console, portal)", kinds.size <= 1, `${kinds.size} shapes: ${[...kinds].join(", ")}`);
  const failed = results.filter((r) => !r.pass).length;
  console.log(`${results.length - failed} passed, ${failed} failed (each FAIL is an open part)`);
  process.exit(failed ? 1 : 0);
})();
