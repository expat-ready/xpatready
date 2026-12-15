// QA-1320 (UX · Minor; qa after-merge, 15 Dec, main b3d8c6f56d, after #7210 QA-1127): on the client questionnaire, a wrong
// postal code on an address's second half ("Current mailing address (2 of 2)") marks EVERY box of that half invalid
// (province, postal code, country all red, aria-invalid), while the message names the postal code only. Expected
// (skill qa §2, EXPERIENCE: "every validation message appears on the field that caused it"): only the postal code box is
// marked invalid and carries the message (aria-describedby). FAILs on main b3d8c6f56d; passes when fixed.
// Client A at 375 px on the configured checkpoint; isolated copy only (never :4400); US$0, no model call.
//   zsh studio/tools/isolated.sh qa_1320 4475 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local
//   then as user-A: POST /api/demo/reset {"confirm":"RESET"}, POST /api/demo/load {"sample":"configured"}
//   node studio/tests/qa/check_qa1320_address_piece_invalid.cjs 4475
const STUDIO = require("path").resolve(__dirname, "../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const launch = require(STUDIO + "/acceptance/lib/launch-options.cjs");
const PORT = Number(process.argv[2] ?? 4475), BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
let fails = 0; const ok = (l, c, info) => { if (!c) fails++; console.log(`${c ? "PASS" : "FAIL"}  ${l}${info === undefined ? "" : "  " + JSON.stringify(info).slice(0, 400)}`); };
(async () => {
  const cases = await (await fetch(`${BASE}/api/runtime/cases`, { headers: { "x-actor": "user-O" } })).json();
  const c = (cases.cases ?? []).find((x) => x.reference === "SAMPLE-VV-FAMILY-1") ?? (cases.cases ?? [])[0];
  if (!c) { console.log("STOP  no case on this copy: load the configured checkpoint first"); process.exit(2); }
  const b = await chromium.launch(launch.launchOptions({ headless: true }));
  const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
  await ctx.addInitScript((a) => { try { localStorage.setItem("xr-actor", a); } catch { /* ignore */ } }, c.client ?? "user-P");
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
  let part = null, total = 999;
  for (let n = 1; n <= total && part === null; n++) {
    await p.goto(`${BASE}/cases/${c.id}/questionnaire?part=${n}`); await p.getByText(/Part \d+ of \d+/).first().waitFor({ timeout: 60_000 });
    const t = await p.locator("main").innerText(); total = Number((t.match(/Part \d+ of (\d+)/) || [])[1] || total);
    if (/mailing address \(2 of 2\)/i.test(t)) part = n;
  }
  ok("an address's second half is a client part", part !== null, { part });
  if (part === null) { await b.close(); process.exit(1); }
  const country = p.getByLabel("Country", { exact: true }), postal = p.getByLabel(/^Postal code/), prov = p.getByLabel(/^Province/);
  await country.fill("Canada"); await postal.fill("12345");
  await p.getByRole("button", { name: "Save and continue" }).click();
  await p.getByText("A Canadian postal code looks like A1A 1A1.").first().waitFor({ timeout: 15_000 });
  const inv = async (l) => (await l.getAttribute("aria-invalid")) === "true";
  const said = await postal.evaluate((e) => (e.getAttribute("aria-describedby") || "").split(/\s+/).map((i) => document.getElementById(i)?.innerText || "").join(" "));
  ok("QA-1320: the postal code box is marked invalid", await inv(postal));
  ok("QA-1320: the province box (optional, empty, not at fault) is not marked invalid", !(await inv(prov)), { province: await prov.getAttribute("aria-invalid") });
  ok("QA-1320: the country box (Canada, correct) is not marked invalid", !(await inv(country)), { country: await country.getAttribute("aria-invalid") });
  ok("QA-1320: the postal code box carries the message (aria-describedby)", /A1A 1A1/.test(said), { describedby: said });
  ok("no page error", errs.length === 0, errs);
  await b.close(); console.log(`${6 - fails}/6 passed`); process.exit(fails ? 1 : 0);
})();
