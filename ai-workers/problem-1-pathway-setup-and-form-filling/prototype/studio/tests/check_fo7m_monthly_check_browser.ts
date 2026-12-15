// FO-7m (R1.58; concept screens/fo-7s-money/concept-trust.md (h); AG-6-74; review I3): Money → Monthly check in a browser,
// like a person, on an isolated copy (never the demo on :4400). A pass and a fail each:
//   B1 the journey: Money → Monthly check → statement date 30 Nov → the parts (case balances CAD 169.50) → type 169.50 →
//      difference 0.00, no note field → Save → "Check saved" and the check in Saved checks, with who saved it;
//      fail: before Save the history is empty;
//   B2 a difference: 189.50 opens the note field and Save waits for it ("Add a short note about the difference"), nothing saved;
//      with a note it saves, shown in red with its note;
//   B3 figures that change while the form is open (break M2): Save is refused in words on the page and the figures reload;
//   B4 keyboard only: Tab to the bank figure, type, Tab to Save, Enter; arrow keys move between the currency tabs;
//   B5 axe-core 0 serious (WCAG 2.2 A/AA) at 1440 px; no sideways scroll at 375, 1024 and 1440 px;
//   B7 a refusal, then the bank figure corrected to zero: no note asked, and a note typed earlier is not stored (round 3);
//   B8 the firm's "today", not the browser's: firm in Pacific/Kiritimati, browser in UTC−12 (round 3, LR-138);
//   B6 trust off (sample-solo: unanswered, nothing held): no "Monthly check" in the menu, and the page says only "not available".
// Ledger rows are seeded in SQL (a deposit at a past time, as tests/check_fo7m_monthly_check.ts does). No network, no model
// call (US$0). Amounts are Sample. Start the copy with local sign-in:
//   zsh studio/tools/isolated.sh fo7m 4472 start PLATFORM_IDENTITY=local && tsx studio/tests/check_fo7m_monthly_check_browser.ts 4472 xr_studio_fo7m
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { chromium, type Browser, type Locator, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4472), process.argv[3] ?? "xr_studio_fo7m"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
/** The last value line (psql's command tags, INSERT 0 1 and the like, are not values). */
const sql = (q: string) => (rawSql(q) ?? "").split("\n").map((l) => l.trim()).filter((l) => l && !/^(INSERT|UPDATE|DELETE|SET)\b/.test(l)).at(-1) ?? "";
const signIn = async (firmKey: string, actorId: string): Promise<string> => {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, actorId, secondStep: true }) });
  const b = await r.json() as { token?: string };
  if (b.token) return b.token;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${JSON.stringify(b).slice(0, 300)}`); process.exit(2);
};
await fetch(`${BASE}/api/platform/me`);   // the app seeds the Sample firms at start; this only waits for it
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
if (sql(`select count(*) from money_payment_settings where firm_id = '${A}'`) === "0") sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${A}', 'seed:FO-7m', now())`);
sql(`update money_payment_settings set trust_answer = 'YES', trust_answered_by = 'user-R' where firm_id = '${A}' and trust_answer <> 'YES'`);
const run = randomUUID().slice(0, 8);
/** A cleared deposit into trust at a past time (the ledger's time is the database's: placed afterwards with triggers off). */
const deposit = (amount: number, at: string) => {
  const p = randomUUID();
  const e = sql(`insert into money_payment (id, firm_id, method, amount_minor, currency, received_into, received_at, idempotency_key, recorded_by, cleared) values ('${p}', '${A}', 'E_TRANSFER', ${amount}, 'CAD', 'TRUST', now(), 'key-fo7mb-${run}-${amount}', 'user-R', true);
    insert into money_trust_entry (firm_id, person_id, kind, amount_minor, currency, payment_id, created_by) values ('${A}', '${randomUUID()}', 'DEPOSIT', ${amount}, 'CAD', '${p}', 'user-R') returning id`);
  sql(`set session_replication_role = replica; update money_trust_entry set created_at = '${at}' where id = '${e}'`);
};
const already = Number(sql(`select coalesce(sum(amount_minor), 0) from money_trust_entry where firm_id = '${A}' and currency = 'CAD' and created_at < '2026-12-01T05:00:00Z'`));
if (already !== 0) { console.error(`STOP  this check needs a fresh copy: sample-firm already holds ${already} CAD in trust at 30 Nov`); process.exit(2); }
deposit(16950, "2026-11-20T12:00:00Z");
const checks = () => Number(sql(`select count(*) from money_monthly_check where firm_id = '${A}'`));
const TR = await signIn("sample-firm", "user-R"), TS = await signIn("sample-solo", "user-S");

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const tab = async (token: string, width = 1440): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width, height: 1000 } });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  return ctx.newPage();
};
// A cancelled animation (a reload or a re-render mid-transition) rejects its `finished` with AbortError: it has ended all the same.
const settled = (p: Page) => p.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))).then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));   // animations ended, two frames painted
const serious = async (p: Page) => (await settled(p), await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
  .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const focused = (l: Locator) => l.evaluate((el) => el === document.activeElement).catch(() => false);
const reach = async (p: Page, target: Locator, max = 60) => {
  for (let i = 0; i < max; i++) { if (await focused(target)) return; await p.keyboard.press("Tab"); }
  throw new Error("not reached by Tab");
};
const figure = (p: Page, key: string) => p.locator(`[data-monthly-part="${key}"] [data-monthly-figure]`).innerText();
const setDate = async (p: Page, d: string) => { await p.locator("[data-monthly-date]").fill(d); await p.locator('[data-monthly-part="caseBalancesMinor"] [data-monthly-figure]').waitFor({ timeout: 30_000 }); };

let failed = 0;
try {
  // ------------------------------------------------------------------------------------------- B6: trust off (fail side first)
  const off = await tab(TS);
  await off.goto(`${BASE}/money/monthly-check`);
  await off.locator("[data-monthly-off], [data-monthly-refused]").first().waitFor({ timeout: 60_000 });
  const offText = await off.locator("body").innerText();
  ok("FO-7m B6 fail: sample-solo, trust unanswered and nothing held: the page says only \"not available\" and no \"Monthly check\" anywhere, menu included",
    (await off.locator("[data-monthly-off]").count()) === 1 && !/Monthly check/i.test(offText), offText.slice(0, 300));

  // ---------------------------------------------------------------------------------------------- B1: the journey
  const p = await tab(TR);
  await p.goto(`${BASE}/money/invoices`);
  const menu = p.locator('[data-money-menu="Monthly check"]').first();
  await menu.waitFor({ timeout: 60_000 });
  ok("FO-7m B6 pass: sample-firm, trust Yes, the Owner: Money shows \"Monthly check\" in its menu", await menu.isVisible());
  await menu.click(); await p.locator("[data-monthly-check]").waitFor({ timeout: 30_000 });
  await p.locator("[data-monthly-history-empty], [data-monthly-history-row]").first().waitFor({ timeout: 30_000 });
  ok("FO-7m B1 fail: before Save there is no saved check (\"No check saved in CAD yet.\")", (await p.locator("[data-monthly-history-empty]").count()) === 1 && checks() === 0);
  await setDate(p, "2026-11-30");
  ok("FO-7m B1 pass: on 30 Nov the parts show case balances CAD 169.50, waiting CAD 0.00 and fees CAD 0.00, each with its source in words",
    (await figure(p, "caseBalancesMinor")) === "CAD 169.50" && (await figure(p, "waitingToMoveMinor")) === "CAD 0.00" && (await figure(p, "feesNotCoveredMinor")) === "CAD 0.00"
    && /Total of every case's and pre-case trust balance on 30 Nov 2026/.test(await p.locator("[data-monthly-check]").innerText()));
  await p.locator("[data-monthly-bank]").fill("169.50");
  ok("FO-7m B1 pass: typed 169.50 → expected CAD 169.50, difference CAD 0.00, no note field",
    (await p.locator("[data-monthly-expected]").innerText()) === "CAD 169.50" && (await p.locator("[data-monthly-difference]").innerText()) === "CAD 0.00" && (await p.locator("[data-monthly-note]").count()) === 0);
  const axe = await serious(p);
  ok("FO-7m B5 pass: axe-core finds 0 serious or critical issues on the form at 1440 px", axe.length === 0, axe);
  await p.locator("[data-monthly-save]").click();
  await p.locator("[data-monthly-saved]").waitFor({ timeout: 30_000 });
  await p.locator('[data-monthly-history-row="2026-11-30"]').first().waitFor({ timeout: 30_000 });
  const row1 = await p.locator('[data-monthly-history-row="2026-11-30"]').first().innerText();
  ok("FO-7m B1 pass: Save → \"Check saved\" and the check in Saved checks (CAD): 30 Nov, bank and expected CAD 169.50, difference CAD 0.00, who saved it",
    checks() === 1 && /30 Nov 2026/.test(row1) && /CAD 0\.00/.test(row1) && (await p.locator("[data-monthly-saved-by]").first().innerText()).trim().length > 0, row1);

  // ---------------------------------------------------------------------------------------------- B2: a difference
  await p.locator("[data-monthly-bank]").fill("189.50");
  const noteShown = (await p.locator("[data-monthly-note]").count()) === 1, diff = await p.locator("[data-monthly-difference]").innerText();
  await p.locator("[data-monthly-save]").click();
  await p.locator("[data-monthly-form]", { hasText: "Add a short note about the difference" }).waitFor({ timeout: 30_000 }).catch(() => undefined);   // the words, or the check below fails
  ok("FO-7m B2 fail: 189.50 shows a difference of CAD 20.00 and the note field; Save without a note says \"Add a short note about the difference.\" and saves nothing",
    noteShown && diff === "CAD 20.00" && /Add a short note about the difference/.test(await p.locator("[data-monthly-form]").innerText()) && checks() === 1, diff);
  await p.locator("[data-monthly-note]").fill("Bank fee not yet recorded");
  await p.locator("[data-monthly-save]").click();
  await p.locator('[data-monthly-history-difference]', { hasText: "CAD 20.00" }).first().waitFor({ timeout: 30_000 });
  ok("FO-7m B2 pass: with a note it saves (nothing blocked), and Saved checks shows CAD 20.00 with the note",
    checks() === 2 && /Bank fee not yet recorded/.test(await p.locator("[data-monthly-check]").innerText()));

  // ------------------------------------------------------------------------- B3: figures change while the form is open
  await p.locator("[data-monthly-bank]").fill("169.50");
  const before = await p.locator("[data-monthly-difference]").innerText();
  deposit(500, "2026-11-25T12:00:00Z");   // recorded meanwhile, dated before the statement date
  await p.locator("[data-monthly-save]").click();
  await p.locator("[data-monthly-problem]").waitFor({ timeout: 30_000 });
  const problem = await p.locator("[data-monthly-problem]").innerText();
  await p.locator('[data-monthly-part="caseBalancesMinor"] [data-monthly-figure]', { hasText: "CAD 174.50" }).waitFor({ timeout: 30_000 });
  ok("FO-7m B3 fail→pass (break M2): the page showed CAD 0.00, the figures changed meanwhile; Save is refused in words on the page, the figures reload (CAD 174.50) and the note field opens; nothing saved",
    before === "CAD 0.00" && /Add a short note about the difference/.test(problem) && (await p.locator("[data-monthly-note]").count()) === 1 && checks() === 2
    && (await p.locator("[data-monthly-difference]").innerText()) === "−CAD 5.00", [before, problem]);

  // ------------------------------------------- B7 (Lead 15, round 3; break m-a): corrected to zero, no note asked or stored
  await p.locator("[data-monthly-bank]").fill("174.50");
  const zeroAfter = await p.locator("[data-monthly-difference]").innerText(), noteAfter = await p.locator("[data-monthly-note]").count();
  ok("FO-7m B7 fail→pass: after the refusal the bank figure is corrected to 174.50 (difference CAD 0.00): the note field closes and no note is asked",
    zeroAfter === "CAD 0.00" && noteAfter === 0, [zeroAfter, noteAfter]);
  await p.locator("[data-monthly-bank]").fill("100.00");
  await p.locator("[data-monthly-note]").fill("stale words");   // typed while there was a difference
  await p.locator("[data-monthly-bank]").fill("174.50");
  await p.locator("[data-monthly-save]").click();
  await p.waitForFunction(() => document.querySelectorAll("[data-monthly-history-row]").length >= 3, null, { timeout: 30_000 }).catch(() => undefined);   // the earlier "Check saved" notice is still shown: wait for the third saved row
  const last = sql(`select coalesce(note, '<none>') || '|' || difference_minor from money_monthly_check where firm_id = '${A}' order by saved_at desc limit 1`);
  ok("FO-7m B7 pass/fail: a note typed while there was a difference is not stored once the difference is CAD 0.00 (saved with no note)",
    checks() === 3 && last === "<none>|0", last);

  // ------------------------------------------------ B8 (Lead 15, round 3; LR-138): "today" is the firm's, never the browser's
  sql(`insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${A}', 'platform.time_zone', '"Pacific/Kiritimati"', 'fo7m-b')`);
  const firmToday = sql(`select to_char(now() at time zone 'Pacific/Kiritimati', 'YYYY-MM-DD')`), firmLatest = sql(`select to_char((now() at time zone 'Pacific/Kiritimati')::date - 1, 'YYYY-MM-DD')`);
  const zctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, timezoneId: "Etc/GMT+12" });   // the browser 26 hours behind the firm
  await zctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, TR);
  const z = await zctx.newPage();
  await z.goto(`${BASE}/money/monthly-check`); await z.locator("[data-monthly-check]").waitFor({ timeout: 60_000 });
  const max = await z.locator("[data-monthly-date]").getAttribute("max");
  await z.locator("[data-monthly-date]").fill(firmLatest);
  await z.locator('[data-monthly-part="caseBalancesMinor"] [data-monthly-figure]').waitFor({ timeout: 30_000 });
  const zText = await z.locator("[data-monthly-form]").innerText();
  sql(`delete from platform_firm_setting where firm_id = '${A}' and key = 'platform.time_zone' and changed_by = 'fo7m-b'`);
  ok("FO-7m B8 fail→pass: with the firm in Pacific/Kiritimati and the browser in UTC−12, the latest statement date is the firm's yesterday (max and accepted), never the browser's",
    max === firmLatest && !/Choose a day before today/.test(zText), [firmToday, firmLatest, max]);
  await zctx.close();

  // ----------------------------------------------------------------------------------------------- B4: keyboard only
  const k = await tab(TR);
  await k.goto(`${BASE}/money/monthly-check`); await k.locator("[data-monthly-check]").waitFor({ timeout: 60_000 });
  await k.locator("[data-monthly-date]").fill("2026-10-31"); await k.locator('[data-monthly-part="caseBalancesMinor"] [data-monthly-figure]').waitFor({ timeout: 30_000 });
  await reach(k, k.locator("[data-monthly-bank]")); await k.keyboard.type("0.00");
  await reach(k, k.locator("[data-monthly-save]")); await k.keyboard.press("Enter");
  await k.locator('[data-monthly-history-row="2026-10-31"]').first().waitFor({ timeout: 30_000 });
  ok("FO-7m B4 pass: keyboard only, a check for 31 Oct (CAD 0.00, before any entry) is typed and saved by Tab and Enter", checks() === 4);
  await k.locator('[data-monthly-tab="CAD"]').focus(); await k.keyboard.press("ArrowRight");
  const onUsd = await k.locator('[data-monthly-tab="USD"]').getAttribute("aria-selected"), usdFocused = await focused(k.locator('[data-monthly-tab="USD"]'));
  await k.keyboard.press("ArrowLeft");
  ok("FO-7m B4 pass/fail: ArrowRight moves to the USD tab (selected and focused, its own empty history), ArrowLeft back to CAD",
    onUsd === "true" && usdFocused && (await k.locator('[data-monthly-tab="CAD"]').getAttribute("aria-selected")) === "true");

  // ---------------------------------------------------------------------------------------------- B5: widths
  const wide: string[] = [];
  for (const w of [375, 1024, 1440]) { await p.setViewportSize({ width: w, height: 900 }); await settled(p); if (await sideways(p)) wide.push(String(w)); }
  ok("FO-7m B5 pass: no sideways scroll at 375, 1024 and 1440 px", wide.length === 0, wide);
  // QA-872 (MINOR-BATCH-S7): at 400 px the saved check with a difference still says its note and who saved it (visible text).
  await p.setViewportSize({ width: 400, height: 900 }); await settled(p);
  const diffRow = p.locator("[data-monthly-history-row]", { has: p.locator("[data-monthly-history-difference]", { hasText: "CAD 20.00" }) }).first();
  const narrow = await diffRow.innerText();   // innerText leaves out what is display:none
  ok("FO-7m QA-872 pass: at 400 px the row with CAD 20.00 shows its note \"Bank fee not yet recorded\" and \"Saved by\"", /Bank fee not yet recorded/.test(narrow) && /Saved by /.test(narrow), narrow);
  await p.setViewportSize({ width: 1440, height: 900 }); await settled(p);
  ok("FO-7m QA-872 fail side: at 1440 px the note shows once, in its own column", (await diffRow.innerText()).split("Bank fee not yet recorded").length === 2);
  // Breaker m4/m5 (MINOR-BATCH-S7 round 1): an unbroken 200-character note must not push Difference out at 400 px, and the row reads one day format.
  const longNote = "N".repeat(200);   // the table is insert-only: a new check for 15 Oct, through the API, with a difference and the long note
  const lc = await fetch(`${BASE}/api/front-office/money/monthly-check`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${TR}` }, body: JSON.stringify({ currency: "CAD", statementDate: "2026-10-15", bankBalanceMinor: 123400, inTransitMinor: 0, note: longNote }) });
  ok("FO-7m QA-872 setup (breaker m4): a check for 15 Oct with a difference and a 200-character unbroken note saves", lc.status === 201 || lc.status === 200, lc.status);
  await p.setViewportSize({ width: 400, height: 900 }); await p.reload(); await settled(p);
  const lr = p.locator('[data-monthly-history-row="2026-10-15"]').first();
  await lr.waitFor({ timeout: 30_000 });
  const fit = await lr.evaluate((tr) => { const box = (tr.closest('[role="region"]') ?? tr.closest("table")!.parentElement!).getBoundingClientRect(), d = tr.querySelector("[data-monthly-history-difference]")!.getBoundingClientRect(); return { inside: d.right <= box.right + 1 && d.width > 0, right: d.right, box: box.right }; });
  ok("FO-7m QA-872 breaker m4: at 400 px a 200-character unbroken note leaves that row's Difference in view inside the table", fit.inside, fit);
  const savedBy = await lr.locator("[data-monthly-saved-by-narrow]").innerText();
  ok("FO-7m QA-872 breaker m5: at 400 px the saved-by date reads like the row's date (\"14 Dec 2026\"), not \"Dec 14, 2026\"", /, \d{1,2} [A-Z][a-z]{2} \d{4}$/.test(savedBy.trim()), savedBy);
  // Fresh review F1: a check saved in September reads "30 Sep 2026" like day(), not ICU's en-GB "30 Sept 2026" (the history answer's savedAt set to 30 Sep).
  await p.route("**/monthly-check/history**", async (route) => { const r = await route.fetch(), b = await r.json() as { items: { statementDate: string; savedAt: string }[] };
    for (const c of b.items) if (c.statementDate === "2026-10-15") c.savedAt = "2026-09-30T12:00:00.000Z";
    await route.fulfill({ response: r, json: b }); });
  await p.reload(); await lr.waitFor({ timeout: 30_000 });
  const sept = (await lr.locator("[data-monthly-saved-by-narrow]").innerText()).trim();
  await p.unroute("**/monthly-check/history**");
  ok("FO-7m QA-872 fresh review F1: a check saved on 30 Sep reads \", 30 Sep 2026\" at 400 px (not \"Sept\")", sept.endsWith(", 30 Sep 2026"), sept);
} catch (e) {
  failed++; ok("FO-7m browser: the check ran to the end", false, e instanceof Error ? e.message : String(e));
} finally { await browser.close(); }
process.exit(summary() || failed ? 1 : 0);
