// QA-1301 and QA-1309 (FILM-CONSOLE, Lead 3, 15 Dec): our console reads finished on the golden copy with recording on.
// At 1440 and 390 px, signed in by the console's card as the Platform Owner (Sample):
//   recording ON  — the sign-in card has no "Local stand-in sign-in…" line; Integrations and Security settings show no
//                   "Stand-in", no "Go-live value (SA-…)" and no "Sample:"; the film's words are there instead; no
//                   sideways scroll at 390.
//   recording OFF — the same three pages keep every word for us (the control): the stand-in line, "Stand-in on this
//                   copy", "Go-live value (SA-12-28). Sample: …".
// Read-only on the copy, never :4400. Its usage line (run-suites.sh starts and stops the copy):
//   zsh studio/tools/isolated.sh film_console 4475 start PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on && node studio/tests/check_qa1309_film_console_browser.cjs 4475
// The golden copy as filmed: the same, then `bash tools/demo-golden.sh 4475` before the check (from studio/).
// Screenshots (git-ignored): product/screens/QA-1309/screenshots/. US$0: no model call.
const { mkdirSync } = require("node:fs");
const { join } = require("node:path");
const { chromium } = require("playwright");
const PORT = process.argv[2] || "4475";
if (PORT === "4400") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const OWNER = "ops.sample@expatready.example.com";   // Platform Owner (Sample), api/src/platform/system-identity/sample-staff.ts
const SHOTS = join(__dirname, "..", "..", "..", "product", "screens", "QA-1309", "screenshots"); mkdirSync(SHOTS, { recursive: true });
let failed = 0;
const ok = (id, name, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${id} ${name}${detail ? `  (${String(detail).slice(0, 160)})` : ""}`); };
const INTERNAL = [/stand-in/i, /Go-live value \(SA-/, /Sample:/, /\(SA-\d/];
const hits = (t) => INTERNAL.filter((re) => re.test(t)).map((re) => (t.match(new RegExp(`[^\\n]*${re.source}[^\\n]*`, re.flags)) || [""])[0].slice(0, 90));

async function openAt(b, width, recording) {
  const c = await b.newContext({ viewport: { width, height: width > 500 ? 900 : 844 } });
  await c.addInitScript((r) => { if (!sessionStorage.getItem("qa-init")) { if (r) localStorage.setItem("xr-demo-recording", "on"); else localStorage.removeItem("xr-demo-recording"); sessionStorage.setItem("qa-init", "1"); } }, recording);
  return { c, p: await c.newPage() };
}
const text = (p) => p.locator("main, body").first().innerText();
const sideways = (p) => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
async function settle(p, sel) { await p.locator(sel).first().waitFor({ timeout: 20_000 }); await p.waitForLoadState("networkidle"); }

/** A fresh copy lists every service as "Not checked yet" until the checks job's first round (within 5 minutes of the
 *  server starting; checks.ts). Wait for it on the server's own answer, so the page is read with real states. */
async function checked() {
  const t = (await (await fetch(`${BASE}/api/system/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: OWNER, secondStep: true }) })).json()).token;
  if (!t) { console.log(`STOP  our sign-in refused for ${OWNER} (PLATFORM_SYSTEM_IDENTITY=local, PLATFORM_SAMPLE_SEED=on)`); process.exit(2); }
  for (const end = Date.now() + 7 * 60_000; Date.now() < end; await new Promise((r) => setTimeout(r, 10_000))) {
    const items = (await (await fetch(`${BASE}/api/system/integrations`, { headers: { authorization: `Bearer ${t}` } })).json()).items ?? [];
    if (items.length && items.every((i) => i.state !== null)) return;
  }
  console.log("STOP  the integrations were not checked within 7 minutes of the copy starting"); process.exit(2);
}

(async () => {
  await checked();
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  try {
    for (const w of [1440, 390]) for (const rec of [true, false]) {
      const tag = `@${w} recording ${rec ? "on" : "off"}`, f = `${w}-rec-${rec ? "on" : "off"}`;
      const { c, p } = await openAt(b, w, rec);
      // QA-1301: the console's sign-in card.
      await p.goto(`${BASE}/system`, { waitUntil: "networkidle" });
      await settle(p, "[data-system-sign-in]");
      const card = await p.locator("[data-system-sign-in]").innerText();
      await p.screenshot({ path: join(SHOTS, `01-sign-in-${f}.png`), fullPage: true });
      ok("QA-1301", `console sign-in card ${rec ? "has no" : "keeps its"} stand-in line ${tag}`,
        rec ? !/stand-in|until our staff's sign-in pages are built/i.test(card) : /Local stand-in sign-in \(second step taken\)/.test(card), card.split("\n").slice(0, 3).join(" | "));
      ok("QA-1301", `card still opens with "For ExpatReady's own staff." ${tag}`, card.includes("For ExpatReady's own staff."));
      await p.getByLabel("Work email").fill(OWNER);
      await p.getByRole("button", { name: "Sign in", exact: true }).click();
      await p.locator("[data-system-sign-in]").waitFor({ state: "detached", timeout: 20_000 });
      // QA-1309: Integrations.
      await p.goto(`${BASE}/system/integrations`, { waitUntil: "networkidle" });
      await settle(p, "[data-int-list]");
      const it = await text(p);
      await p.screenshot({ path: join(SHOTS, `02-integrations-${f}.png`), fullPage: true });
      if (rec) {
        ok("QA-1309", `Integrations shows no internal words ${tag}`, hits(it).length === 0, hits(it).join(" / "));
        ok("QA-1309", `Integrations names its demo services plainly ${tag}`, /Demo service on this copy/.test(it) && /Local demo sign-in/.test(it) && /Demo billing \(no card is charged\)/.test(it));
      } else ok("QA-1309", `Integrations keeps "Stand-in on this copy" and the stand-in adapters for us ${tag}`, /Stand-in on this copy/.test(it) && /Local sign-in stand-in/.test(it) && /Billing stand-in/.test(it));
      ok("QA-1309", `Integrations has no sideways scroll ${tag}`, (await sideways(p)) <= 0);
      // QA-1309: Security settings.
      await p.goto(`${BASE}/system/security`, { waitUntil: "networkidle" });
      await settle(p, "[data-version-reason]");
      const sec = await text(p);
      await p.screenshot({ path: join(SHOTS, `03-security-${f}.png`), fullPage: true });
      if (rec) {
        ok("QA-1309", `Security settings shows no internal words ${tag}`, hits(sec).length === 0, hits(sec).join(" / "));
        ok("QA-1309", `Security settings reads "Go-live value." and "Go-live value: 60 minutes idle…" ${tag}`, /Go-live value\./.test(sec) && /Go-live value: 60 minutes idle/.test(sec));
      } else ok("QA-1309", `Security settings keeps the stored reasons for us ${tag}`, sec.includes("Go-live value (SA-12-28). Sample: the company's own domains are not named yet."));
      ok("QA-1309", `Security settings has no sideways scroll ${tag}`, (await sideways(p)) <= 0);
      await c.close();
    }
  } finally { await b.close(); }
  console.log(failed ? `FAIL  ${failed} check(s)` : "PASS  all checks");
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.log(`FAIL  ${e.message}`); process.exit(1); });
