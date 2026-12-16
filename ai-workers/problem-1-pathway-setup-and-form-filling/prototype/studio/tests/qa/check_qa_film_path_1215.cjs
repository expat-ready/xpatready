// qa explore film-path first impression (15 Dec, for the tech lead, Lead 3): replayable checks for QA-1300, 1301, 1302, 1304, 1305, 1306, 1307 and 1314 (the rest of
// QA-1300 to QA-1315 are screen words and layout, evidenced in the report).
// Each check FAILS while its finding is open and passes once it is fixed. Read-only on the copy except one own-link send
// (QA-1306), so run it on an isolated golden copy, never :4400:
//   zsh tools/isolated.sh qa_film 4473 start --ttl 60 PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on \
//     && trap 'zsh tools/isolated.sh qa_film 4473 stop' EXIT && bash tools/demo-golden.sh 4473 && node tests/qa/check_qa_film_path_1215.cjs 4473
// Recording mode on (IR-1), as the investor film is shot. US$0: no model call.
const STUDIO = require("path").resolve(__dirname, "../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");   // the studio's pinned Playwright (qa tonight, Lead 4: a bare "playwright" found no browser in a cloud copy)
const launch = require(STUDIO + "/acceptance/lib/launch-options.cjs");
const PORT = process.argv[2] || "4473";
const BASE = `http://localhost:${PORT}`;
const OWNER = "representative@sample-firm.example.com";   // Elena Marchetti (Sample), the firm's Owner
const results = [];
const ok = (id, name, pass, detail = "") => { results.push({ id, pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id} ${name}${detail ? `  (${detail})` : ""}`); };

async function ctxAt(b, width, { actor, recording = "on" } = {}) {
  const c = await b.newContext({ viewport: { width, height: width > 500 ? 900 : 844 } });
  await c.addInitScript(([a, r]) => { if (!sessionStorage.getItem("qa-init")) { if (a) localStorage.setItem("xr-actor", a); if (r === "on") localStorage.setItem("xr-demo-recording", "on"); else localStorage.removeItem("xr-demo-recording"); sessionStorage.setItem("qa-init", "1"); } }, [actor || "", recording]);
  return c;
}
async function firmSignedIn(b, width) {
  const c = await ctxAt(b, width, { recording: "off" });   // the stand-in card shows only with recording off (IR-1)
  const p = await c.newPage();
  await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
  await p.goto(`${BASE}/home?recording=on`, { waitUntil: "networkidle" });
  return { c, p };
}

(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : launch.launchOptions({ headless: true }));
  const family = await (await fetch(`${BASE}/api/demo/status`, { headers: { "x-actor": "user-A" } })).json().then((v) => v.story?.cases?.family) || process.argv[3];
  if (!family) { console.log("STOP  no finished story on this copy: run tools/demo-golden.sh first (or pass the family case id as the second argument)"); process.exit(2); }
  try {
    for (const w of [1440, 390]) {
      // QA-1300: the sign-in page while recording.
      { const c = await ctxAt(b, w); const p = await c.newPage(); await p.goto(`${BASE}/sign-in`, { waitUntil: "networkidle" });
        const t = await p.locator("body").innerText();
        ok("QA-1300", `sign-in page says no "Simulated" while recording @${w}`, !/Simulated/.test(t), (t.match(/[^\n]*Simulated[^\n]*/) || [""])[0].slice(0, 80)); await c.close(); }
      // QA-1301: the console's sign-in card while recording.
      { const c = await ctxAt(b, w); const p = await c.newPage(); await p.goto(`${BASE}/system`, { waitUntil: "networkidle" });
        const t = await p.locator("body").innerText();
        ok("QA-1301", `console sign-in card has no stand-in words while recording @${w}`, !/stand-in|until our staff's sign-in pages are built/i.test(t)); await c.close(); }
      // QA-1302, QA-1305, QA-1314: the Owner, signed in to the firm, opens Cases and the family case.
      { const { c, p } = await firmSignedIn(b, w);
        const homeTitle = await p.title();
        ok("QA-1314", `firm Home's tab title names the page @${w}`, homeTitle !== "ExpatReady", homeTitle);
        await p.getByRole("link", { name: "Cases", exact: true }).first().click(); await p.waitForLoadState("networkidle"); await p.waitForTimeout(800);
        const header = await p.locator("header").first().innerText().catch(() => "");
        const actor = await p.evaluate(() => localStorage.getItem("xr-actor"));
        ok("QA-1302", `Cases keeps the firm's frame (firm name, the Owner, a way Home) @${w}`, /Sample immigration firm/.test(header) && /Elena Marchetti/.test(header), header.replace(/\s+/g, " ").slice(0, 80));
        ok("QA-1302", `Cases acts as the signed-in Owner, not the Case officer @${w}`, actor !== "user-O", `xr-actor=${actor}`);
        await p.goto(`${BASE}/cases/${family}`, { waitUntil: "networkidle" }); await p.waitForTimeout(800);
        const crumb = await p.locator("body").innerText();
        ok("QA-1305", `the case is named by its case number in the place line and tab @${w}`, !/SAMPLE-VV-FAMILY-1/.test(await p.title()) && /C-2026-00001/.test(crumb.split("\n").slice(0, 15).join(" ")), await p.title());
        ok("QA-1304", `no decision number, "US$0" or "not built" on the case @${w}`, !/P-380|US\$0|Paying is not built/.test(crumb), (crumb.match(/P-380|US\$0|Paying is not built/g) || []).join(", "));
        await p.goto(`${BASE}/clients`, { waitUntil: "networkidle" }); await p.waitForTimeout(600);
        const rows = await p.locator("table tbody tr").evaluateAll((rs) => rs.map((r) => r.cells[1]?.innerText.trim()));
        ok("QA-1307", `each client once on Clients @${w}`, new Set(rows).size === rows.length, rows.join(", "));
        await c.close(); }
    }
    // QA-1306: the client's own link (one send, then the code from the demo inbox).
    { const c = await ctxAt(b, 1440, { actor: "user-O" }); const p = await c.newPage(); p.on("dialog", (d) => d.accept());
      await p.goto(`${BASE}/cases/${family}`, { waitUntil: "networkidle" });
      await p.getByRole("button", { name: /^(Send…|Send to a new address…)$/ }).first().click();   // a person already sent shows "Send to a new address…"
      const dlg = p.locator('[role="dialog"]'); const dlgText = await dlg.innerText();
      ok("QA-1306", "the send dialog says nothing about a prototype while recording", !/prototype/i.test(dlgText));
      const to = `qa-film-${Date.now()}@example.com`;
      await dlg.locator("input").first().fill(to); await dlg.getByRole("button", { name: /^Send/ }).last().click(); await p.waitForTimeout(1500);
      const inbox = async () => (await (await fetch(`${BASE}/api/demo/inbox?address=${encodeURIComponent(to)}`, { headers: { "x-actor": "user-O" } })).json()).messages || [];
      const link = (await inbox()).find((m) => m.kind === "link");
      ok("QA-1306", "the link email names the firm", !!link && /Sample immigration firm/.test(link.body), link ? link.body.split("\n")[0] : "no link email");
      if (link) {
        const q = await (await ctxAt(b, 390)).newPage();
        await q.goto(`${BASE}${link.link}`, { waitUntil: "networkidle" }); await q.getByRole("button", { name: "Send me a code" }).click(); await q.waitForTimeout(1200);
        const code = (((await inbox()).find((m) => m.kind === "code") || {}).body || "").match(/(\d{3}) ?(\d{3})/);
        await q.locator("input").first().fill(code ? code[1] + code[2] : ""); await q.getByRole("button", { name: "Continue" }).click(); await q.waitForTimeout(1500);
        const t = await q.locator("body").innerText();
        ok("QA-1306", 'the client\'s first page has no "Unconfirmed: no counsel" and names the firm', !/Unconfirmed: no counsel/.test(t) && /Sample immigration firm/.test(t));
      }
      await c.close(); }
  } finally { await b.close(); }
  const failed = results.filter((r) => !r.pass).length;
  console.log(`${results.length - failed} passed, ${failed} failed (each FAIL is an open finding)`);
  process.exit(failed ? 1 : 0);
})();
