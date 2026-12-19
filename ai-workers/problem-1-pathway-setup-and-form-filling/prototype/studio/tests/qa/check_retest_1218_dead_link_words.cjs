// qa retest QA-RETEST-1218 (18 Dec): BUG-BATCH A walk (tests/check_bug_batch_a_browser.cjs, copied at main f423401701) with one
// change: its BR-10 "fail side" step prints what Partner sees on their own page after the take back, and shots it.
//   zsh tools/isolated.sh qa_dl 4478 start --ttl 30 && trap "zsh tools/isolated.sh qa_dl 4478 stop" EXIT && node tests/qa/check_retest_1218_dead_link_words.cjs 4478
// BUG-BATCH A (P-1094, case page C6) by screens: QA-358 on the adult's own link and QA-360 on the officer's "Own links
// and privacy" row, walked like a person on a fresh isolated copy. It loads Demo › the configured checkpoint itself when
// Visitor visa is not released on the copy. A fresh case per run (Client A, Sample Partner 38); Sample data, no live AI,
// US$0. Screenshots at 1440 and 390 px go to $SHOTS (git-ignored; default var/shots-bug-batch-a). Every wait fails loudly.
//   zsh studio/tools/isolated.sh scr_bba 4509 start && node studio/tests/check_bug_batch_a_browser.cjs 4509
const { chromium } = require("../../node_modules/playwright");
const fs = require("node:fs"), path = require("node:path");
const PORT = process.argv[2] ?? "4509", BASE = `http://127.0.0.1:${PORT}`;
const SHOTS = process.env.SHOTS ?? path.join(__dirname, "../../var/shots-retest-1218-dead-link"); fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
const ok = (name, pass, detail = "") => { results.push(pass); console.log(`${pass ? "PASS" : "FAIL"}  ${name}${pass || !detail ? "" : ` — ${String(detail).replace(/\s+/g, " ").slice(0, 400)}`}`); };
const call = async (method, p, body, actor = "user-O") => { const r = await fetch(`${BASE}/api${p}`, { method, headers: { ...(actor ? { "x-actor": actor } : {}), "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }); return { status: r.status, body: await r.json().catch(() => null) }; };
const yearsAgo = (y) => { const d = new Date(); d.setUTCFullYear(d.getUTCFullYear() - y); return d.toISOString().slice(0, 10); };
const T = { timeout: 20000 };
const STAFF = /Confirm section|the officer's|is confirmed before filing/;
// Review round 1, finding 2: `at` (a row) is scrolled back into view at each width, so the shot shows it.
const shot = async (p, name, at) => { for (const w of [1440, 390]) { await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 }); if (at) await at.scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await p.screenshot({ path: path.join(SHOTS, `${name}-${w}.png`), fullPage: false }); } await p.setViewportSize({ width: 1440, height: 900 }); };

(async () => {
  const openable = async () => ((await call("GET", "/runtime/openable")).body ?? []).find((r) => /Visitor visa/.test(r.combination) && r.startable);
  let vv = await openable();
  if (!vv) {   // CI (run-suites.sh) starts a blank copy: load the configured checkpoint, as Demo › Load does
    const l = await call("POST", "/demo/load", { sample: "configured" }, "user-A");
    if (l.status >= 300) { console.error(`STOP  the configured checkpoint did not load (${l.status})`); process.exit(2); }
    vv = await openable();
  }
  if (!vv) { console.error("STOP  Visitor visa is not released on this copy after loading the configured checkpoint"); process.exit(2); }
  const run = Date.now().toString(36), ADDRESS = `partner.${run}@example.com`;
  const c = await call("POST", "/runtime/cases", { combinationId: vv.combination_id, reference: `BBA-${run}`, clientActor: "user-P", principal: { displayName: "Sample Client A" } });
  const id = c.body?.id, P = c.body?.people?.find((x) => x.role === "principal")?.subject_id;
  const S = (await call("POST", `/runtime/cases/${id}/people`, { role: "spouse_or_partner", displayName: "Sample Partner" })).body?.subject_id;
  for (const [s, d] of [[P, yearsAgo(40)], [S, yearsAgo(38)]]) await call("PUT", `/runtime/cases/${id}/answers/${s}/person.date_of_birth`, { value: d, expectedId: null });
  await call("PUT", `/runtime/cases/${id}/answers/${S}/person.email`, { value: `by.client.a.${run}@example.com`, expectedId: null }, "user-P");
  const sent = await call("POST", `/runtime/cases/${id}/people/${S}/link`, { address: ADDRESS, idempotencyKey: `bba-${run}` }, "user-P");
  if (!id || !S || sent.status >= 300) { console.error(`STOP  setup: case ${c.status}, send ${sent.status}`); process.exit(2); }
  const browser = await chromium.launch(require("../../acceptance/lib/launch-options.cjs").chromiumOptions({ headless: true }));
  const errors = []; let last = null;   // the page in use, for the failure line
  try {
    // ---- QA-358: Partner's own link, the Contact information part holding Client A's answer
    const cp = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const b = await cp.newPage(); last = b; b.on("pageerror", (e) => errors.push(e.message));
    const inbox = async () => (await call("GET", `/demo/inbox?address=${encodeURIComponent(ADDRESS)}`, undefined, null)).body?.messages ?? [];
    await b.goto(`${BASE}${(await inbox()).find((m) => m.kind === "link")?.link}`);
    await b.getByRole("button", { name: "Send me a code" }).click();
    await b.getByLabel("Code (required)").waitFor(T);
    const code = (/code is (\d{3}) (\d{3})/.exec((await inbox()).find((m) => m.kind === "code")?.body ?? "") ?? []).slice(1).join("");
    await b.getByLabel("Code (required)").fill(code); await b.getByRole("button", { name: "Continue" }).click();
    await b.getByRole("button", { name: "Continue to my questions" }).click();
    const parts = b.locator("button, a").filter({ hasText: /Contact information \(\d of \d\)/ });   // its parts by their visible words
    // Back from a part may land on the start page ("Continue to my questions") or the list: either way, on to the list.
    const toList = async () => { await b.waitForURL(/\/link/, T); await b.goto(`${BASE}/link`); await parts.first().waitFor(T); };
    await toList();
    const n = await parts.count();
    let page = "", found = false;
    for (let i = 0; i < n && !found; i++) {   // QA-1127 split Contact information into parts: find the one with Client A's answer
      await parts.nth(i).click();
      await b.getByRole("button", { name: "Back" }).first().waitFor(T);
      await b.waitForTimeout(500);
      page = await b.locator("body").innerText();
      found = /Answered by Client A/.test(page);
      if (!found) { await b.getByRole("button", { name: "Back" }).first().click(); await toList(); }
    }
    ok("QA-358 setup: a Contact information part on Partner's link holds Client A's answer (\"Answered by Client A\")", found, `${n} parts`);
    const staffWords = STAFF.exec(page);
    ok("QA-358: the adult's own part shows no staff words about Client A's answer (\"the officer's 'Confirm section'\")", !staffWords, staffWords ? page.slice(Math.max(0, staffWords.index - 160), staffWords.index + 60) : "");
    ok("QA-358: the part says who answered for them and that they keep or change it", /Answered for you by the person who started the application: it fills your forms now\. Keep it as your answer, or change it\./.test(page), page.slice(0, 600));
    await shot(b, "qa358-partner-link-contact");

    // ---- QA-360 (1): the officer's row after a take back
    const tb = await call("DELETE", `/runtime/cases/${id}/people/${S}/link`, { reason: "Asked by the person (Sample, bug batch A)" });
    ok("QA-360 setup: the officer takes Partner's link back", tb.status < 300, tb.status);
    const staff = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await staff.addInitScript(() => { localStorage.setItem("xr-actor", "user-O"); });
    const o = await staff.newPage(); o.on("pageerror", (e) => errors.push(e.message));
    await o.goto(`${BASE}/cases/${id}`);
    const panel = o.locator("section", { has: o.getByRole("heading", { name: "Own links and privacy" }) });
    const row = panel.locator(`[data-person="${S}"]`);
    await row.getByText(/Taken back /).first().waitFor(T);
    const words = await row.innerText();
    ok("QA-360: the officer's row does not give the person's dead-link words (\"Ask whoever sent it for a new one\")", !/Ask whoever sent it/.test(words), words);
    ok("QA-360: the officer's row says when, and what staff can do", /This link was taken back on .*\. Send a new link to let them answer on their own again\./.test(words), words);
    await shot(o, "qa360-officer-own-links", row);
    // Fail side (BR-10): the person's own dead-link page keeps its words for them.
    await b.reload();
    await b.getByText(/This link was taken back on /).first().waitFor(T);
    const rawText = await b.locator("body").innerText();
    const at = rawText.indexOf("Ask whoever");
    console.log(`INFO  raw (as the batch check reads it): ${JSON.stringify(rawText.slice(Math.max(0, at - 40), at + 50))}; matches the batch's regex: ${/Ask whoever sent it for a new one\./.test(rawText)}`);
    const deadText = rawText.replace(/\s+/g, " ");
    await b.screenshot({ path: path.join(SHOTS, "qa360-partner-dead-link-390.png"), fullPage: true });
    console.log(`INFO  Partner's own page after the take back: "${deadText.slice(0, 700)}"`);
    ok("QA-360 fail side: Partner's own page still reads \"Ask whoever sent it for a new one\"", /Ask whoever sent it for a new one\./.test(deadText), deadText.slice(0, 400));
    for (const [p, name] of [[b, "Partner's link"], [o, "the officer's case page"]]) for (const w of [1440, 390]) {
      await p.setViewportSize({ width: w, height: 900 });
      ok(`no sideways scroll on ${name} at ${w} px`, !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
    }
    ok("no page errors", errors.length === 0, errors.join(" | "));
  } catch (e) {
    ok("the walk ran to the end", false, `${String(e && e.message || e).slice(0, 300)} · at ${last?.url()} · ${last ? (await last.locator("body").innerText().catch(() => "")).slice(0, 400) : ""}`);
  } finally { await browser.close(); }
  const passed = results.filter(Boolean).length;
  console.log(`\n${passed}/${results.length} passed`); process.exit(passed === results.length ? 0 : 1);
})().catch((e) => { console.error(`STOP  ${e.message}`); process.exit(2); });
