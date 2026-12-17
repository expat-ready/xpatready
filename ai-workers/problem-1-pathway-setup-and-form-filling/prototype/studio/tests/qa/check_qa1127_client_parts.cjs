// QA-1127 (UX · Major; qa RETEST-MAJORS-F, 15 Dec; bar set by the tech lead, Lead 3, 15 Dec): the family questionnaire,
// as the client on a phone (375 × 812), holds at most 5 answer boxes on EVERY part (BIC-19), part 1 included. No bar on
// the number of parts. Opens each part by its own address (?part=n, as the part links do; Save and continue skips parts
// already done, so it cannot reach them all) and counts the visible answer boxes (input, select, textarea; a radio
// group counts once; not buttons, not hidden). Prints how many parts break the bar. FAILs on main 72ddc35cc0; passes
// when the 5-box split lands. Isolated copy on the configured checkpoint only (never :4400); US$0, no model call.
//   zsh studio/tools/isolated.sh qa_1127 4473 start --ttl 30 AI_LIVE=off && reset + load configured (see ui-proven-1213/README.md)
//   node studio/tests/qa/check_qa1127_client_parts.cjs 4473
const STUDIO = require("path").resolve(__dirname, "../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const launch = require(STUDIO + "/acceptance/lib/launch-options.cjs");
const PORT = Number(process.argv[2] ?? 4473), BASE = `http://localhost:${PORT}`;
const MAX_BOXES = 5;   // EXPERIENCE §6 BIC-19 "client pages hold at most five inputs per page"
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
  const url = (n) => `${BASE}/cases/${c.id}/questionnaire?part=${n}`;
  const parts = []; let total = 1;
  for (let n = 1; n <= total; n++) {
    await p.goto(url(n)); await p.getByText(/Part \d+ of \d+/).first().waitFor({ timeout: 60_000 }).catch(() => undefined); await p.waitForTimeout(300);
    const text = await p.locator("main").innerText();
    const of = text.match(/Part (\d+) of (\d+)/); if (of) total = Number(of[2]);
    const boxes = await p.locator("main").evaluate((m) => [...m.querySelectorAll("input, select, textarea")].filter((e) => {
      const t = (e.getAttribute("type") || "").toLowerCase(); if (["hidden", "button", "submit"].includes(t)) return false;
      const shown = (x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(x).visibility !== "hidden"; };
      return shown(e) || ((t === "radio" || t === "checkbox") && !!e.closest("label") && shown(e.closest("label")));
    }).reduce((acc, e) => { const t = (e.getAttribute("type") || "").toLowerCase(); if (t === "radio") { const k = "r:" + e.name; if (acc.seen.has(k)) return acc; acc.seen.add(k); } acc.count++; return acc; }, { count: 0, seen: new Set() }).count);
    parts.push({ n, shown: of ? Number(of[1]) : null, boxes, title: ((text.split("\n").find((l) => /Part \d+ of/.test(l)) || "").replace(/^Part \d+ of \d+ · /, "")).slice(0, 70) });
  }
  await b.close();
  const over = parts.filter((x) => x.boxes > MAX_BOXES);
  for (const x of over) console.log(`over  part ${x.n}: ${x.boxes} boxes · ${x.title}`);
  console.log(`parts ${parts.length} of ${total}; over ${MAX_BOXES} boxes: ${over.length}; most boxes on one part: ${Math.max(0, ...parts.map((x) => x.boxes))}`);
  ok("QA-1127: every part was opened at its own address (Part n of N reads n)", parts.length === total && parts.every((x) => x.shown === x.n), parts.filter((x) => x.shown !== x.n).slice(0, 5));
  ok(`QA-1127 (BIC-19): every part of ${total}, part 1 included, holds at most ${MAX_BOXES} answer boxes`, over.length === 0 && parts.length > 0, { over: over.length, first: over.slice(0, 5) });
  ok("no page error", errs.length === 0, errs);
  console.log(`${3 - fails}/3 passed`); process.exit(fails ? 1 : 0);
})();
