// QA-1127 (UX · Major; qa RETEST-MAJORS-F, 15 Dec): the family questionnaire, as the client on a phone (375 × 812), holds
// at most 5 answer boxes on every part it shows, and reads shorter than "Part 1 of 106". Walks the first parts by
// screens (Save and continue), counting the visible answer boxes (input, select, textarea; not buttons, not hidden).
// FAILs today (main 72ddc35cc0: part 1 has 10 boxes, 106 parts); passes when PL-17's grouping counts boxes.
// Isolated copy on the configured checkpoint only (never :4400); US$0, no model call.
//   zsh studio/tools/isolated.sh qa_1127 4473 start --ttl 30 AI_LIVE=off && curl reset + load configured (see ui-proven-1213/README.md)
//   node studio/tests/qa/check_qa1127_client_parts.cjs 4473 [parts to walk = 6]
const STUDIO = require("path").resolve(__dirname, "../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const launch = require(STUDIO + "/acceptance/lib/launch-options.cjs");
const PORT = Number(process.argv[2] ?? 4473), WALK = Number(process.argv[3] ?? 6), BASE = `http://localhost:${PORT}`;
const MAX_BOXES = 5, MAX_PARTS = 40;   // §6 BIC-19 "at most five inputs per page"; 40 parts is this check's reading of "reads shorter" (UX-12), a Lead may set it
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
  await p.goto(`${BASE}/cases/${c.id}/questionnaire`); await p.locator("h1").first().waitFor({ timeout: 60_000 });
  await p.getByRole("button", { name: /Continue where you left off|Start/ }).first().click().catch(() => undefined);
  await p.waitForLoadState("networkidle").catch(() => undefined); await p.waitForTimeout(800);
  const parts = [];
  for (let i = 0; i < WALK; i++) {
    const text = await p.locator("main").innerText();
    const of = text.match(/Part (\d+) of (\d+)/);
    const boxes = await p.locator("main").evaluate((m) => [...m.querySelectorAll("input, select, textarea")].filter((e) => {
      const t = (e.getAttribute("type") || "").toLowerCase(); if (["hidden", "button", "submit"].includes(t)) return false;
      const shown = (x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(x).visibility !== "hidden"; };
      return shown(e) || ((t === "radio" || t === "checkbox") && !!e.closest("label") && shown(e.closest("label")));
    }).reduce((n, e) => { const t = (e.getAttribute("type") || "").toLowerCase(); if (t === "radio") { const k = "r:" + e.name; if (n.seen.has(k)) return n; n.seen.add(k); } n.count++; return n; }, { count: 0, seen: new Set() }).count);
    parts.push({ part: of ? `${of[1]} of ${of[2]}` : "?", boxes, title: (text.split("\n").find((l) => /Part \d+ of/.test(l)) || "").slice(0, 90) });
    if (parts.length > 1 && parts[parts.length - 1].title === parts[parts.length - 2].title) { parts.pop(); console.log("note: Save and continue did not move on (a part left blank stays): the walk stops here"); break; }
    const next = p.getByRole("button", { name: "Save and continue" }).first();
    if (!(await next.count())) break;
    await next.click(); await p.waitForLoadState("networkidle").catch(() => undefined); await p.waitForTimeout(800);
    // A blank answer shows "Check these answers … leave them for now and continue" (BIC-04): the client presses on.
    if (/leave them for now/.test(await p.locator("main").innerText())) { const again = p.getByRole("button", { name: /continue/i }).first(); await again.click(); await p.waitForLoadState("networkidle").catch(() => undefined); await p.waitForTimeout(800); }
  }
  await b.close();
  console.log(JSON.stringify(parts));
  const total = Number((parts[0]?.part ?? "").split(" of ")[1] || 0);
  ok(`QA-1127: every part walked (${parts.length}) holds at most ${MAX_BOXES} answer boxes (a radio group counts once)`, parts.length > 0 && parts.every((x) => x.boxes <= MAX_BOXES), parts.filter((x) => x.boxes > MAX_BOXES));
  ok(`QA-1127: the family questionnaire reads shorter: at most ${MAX_PARTS} parts (was 106)`, total > 0 && total <= MAX_PARTS, { total });
  ok("no page error", errs.length === 0, errs);
  console.log(`${3 - fails}/3 passed`); process.exit(fails ? 1 : 0);
})();
