// qa milestone M3-UI, 13 Dec (P-1009, P-1012): person-like walks for ADOPT-03, ADOPT-28, ADOPT-19 and PL-16c-1, on an
// isolated copy only (never :4400). Run the four builder checks on the same copy first (they seed the Sample people this
// reads: the ADOPT-19 Case officer and Read-only staff). Each state is audited at 1440, 1024, 720 (= 1440 at 200 % zoom)
// and 375 px: screenshot, axe-core WCAG 2.2 A/AA (every impact), sideways scroll, targets under 24 px, filled buttons
// under 44 px at 375, type sizes in the page's main column, and the visible words. US$0, live AI off.
//   node walks.cjs <port> <db> <outdir> <run>
const STUDIO = require("path").resolve(__dirname, "../../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const { default: AxeBuilder } = require(STUDIO + "/node_modules/@axe-core/playwright");
const { execFileSync } = require("child_process");
const fs = require("fs");
const { staffMenu } = require("../../lib/shell.cjs"); // UI-SHELL-TESTS: the shell's moving parts, read in one place
const [port, DB, out, run] = process.argv.slice(2);
if (!port || port === "4400" || !/^xr_studio_(?!demo)\w+$/.test(DB || "")) { console.log("usage: <port, never 4400> <db> <outdir> <run>"); process.exit(2); }
const BASE = `http://localhost:${port}`;
fs.mkdirSync(out, { recursive: true });
const sql = (q) => execFileSync("psql", ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio", "-d", DB, "-At", "-c", q], { encoding: "utf8" }).trim();
const log = []; const note = (row, k, v) => { log.push({ row, k, v }); console.log(`${row} | ${k} | ${typeof v === "string" ? v : JSON.stringify(v)}`); };
const signIn = async (firmKey, who) => (await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, ...who, secondStep: true }) })).json()).token;

let browser;
const ctxFor = async (o) => {
  const ctx = await browser.newContext({ viewport: { width: o.width ?? 1440, height: o.width === 375 ? 812 : 900 }, deviceScaleFactor: o.zoom ?? 1, reducedMotion: "reduce" });
  await ctx.addInitScript(([tok, actor, failKey, fail]) => {
    if (tok && !sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: tok, expiresAt: Date.now() + 3600000 }));
    if (actor) try { localStorage.setItem("xr-actor", actor); } catch { /* ignore */ }
    if (fail && !sessionStorage.getItem("qa-seeded")) { sessionStorage.setItem("qa-seeded", "1"); sessionStorage.setItem(failKey, fail); }
  }, [o.token || null, o.actor || null, "xr-test-throw", o.fail || null]);
  const p = await ctx.newPage(); p._errs = [];
  p.on("pageerror", (e) => p._errs.push("pageerror: " + e.message));
  p.on("console", (m) => { if (m.type() === "error") p._errs.push("console: " + m.text().slice(0, 160)); });
  p.on("response", (r) => { if (r.status() >= 400) p._errs.push(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`); });
  return { ctx, p };
};
const metrics = (p) => p.evaluate(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const main = document.querySelector("main") || document.body;
  const targets = [...document.querySelectorAll("a[href], button, input, select, textarea, [role=button]")].filter(vis).map((e) => { const r = e.getBoundingClientRect(); return { t: (e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 40), h: Math.round(r.height), w: Math.round(r.width), inline: e.tagName === "A" && getComputedStyle(e).display === "inline" }; });
  const filled = [...document.querySelectorAll("button, a")].filter(vis).filter((e) => { const m = getComputedStyle(e).backgroundColor.match(/rgba?\(([^)]+)\)/); if (!m) return false; const [r, g, b, a] = m[1].split(",").map(Number); return a !== 0 && (0.299 * r + 0.587 * g + 0.114 * b) < 140; }).map((e) => ({ t: e.textContent.trim().slice(0, 30), h: Math.round(e.getBoundingClientRect().height) }));
  const sizes = new Set(); const tw = document.createTreeWalker(main, NodeFilter.SHOW_TEXT); while (tw.nextNode()) { const e = tw.currentNode.parentElement; if (e && tw.currentNode.textContent.trim() && vis(e)) sizes.add(getComputedStyle(e).fontSize); }
  return { sideways: document.documentElement.scrollWidth > innerWidth + 1, small: targets.filter((x) => (x.h < 24 || x.w < 24) && !x.inline).slice(0, 8), filled, sizes: [...sizes].sort(), h1: [...document.querySelectorAll("h1")].filter(vis).map((h) => h.textContent.trim().slice(0, 60)) };
});
const axe = async (p, include) => { let b = new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]); if (include) b = b.include(include); return (await b.analyze()).violations.map((v) => `${v.impact} ${v.id}: ${v.nodes[0]?.target}`); };
// (a double-click on Next closes the dialog: QA-1160, tests/qa/check_qa1160_merge_double_next.cjs)
// one state at four widths: open(ctx-options) must return a page already in the state
async function audit(row, name, open, include) {
  for (const [width, zoom] of [[1440, 1], [1024, 1], [720, 2], [375, 1]]) {
    const { ctx, p } = await open({ width, zoom: zoom === 2 ? 1 : 1 });
    const m = await metrics(p);
    const a = width === 720 ? null : await axe(p, include);
    await p.screenshot({ path: `${out}/${row}-${name}-${width}.png` });
    note(row, `${name}@${width}`, { sideways: m.sideways, axe: a, small: m.small, filledUnder44: width === 375 ? m.filled.filter((f) => f.h < 44) : undefined, sizes: width === 1440 ? m.sizes : undefined, h1: width === 1440 ? m.h1 : undefined, errs: p._errs });
    await ctx.close();
  }
}
const tabTo = async (p, loc, max = 80) => { for (let i = 0; i < max; i++) { await p.keyboard.press("Tab"); if (await loc.evaluate((el) => el === document.activeElement).catch(() => false)) return i + 1; } return 0; };

(async () => {
  browser = await chromium.launch(require(STUDIO + "/acceptance/lib/launch-options.cjs").launchOptions({ headless: true }));
  const OWNER = await signIn("sample-firm", { actorId: "user-R" });
  try {
    // ---------------------------------------------------------------- ADOPT-03: a page that fails, inside its own frame
    const R3 = "ADOPT-03";
    const failing = (path, staff) => async (o) => { const x = await ctxFor({ ...o, token: staff ? OWNER : null, fail: path }); await x.p.goto(BASE + path); await x.p.locator("[data-route-error]").first().waitFor({ timeout: 30000 }).catch(() => {}); await x.p.waitForTimeout(400); return x; };
    {
      const { ctx, p } = await failing("/tasks", true)({ width: 1440 });
      const t0 = Date.now();
      note(R3, "officer opens Work › Tasks with the page failing: error text", await p.locator("[data-route-error]").innerText().catch(() => "NOT SHOWN"));
      note(R3, "frame still there (staff name, menus)", { staffName: await p.locator("[data-staff-name]").count(), menus: await staffMenu(p).count(), tabWidePage: await p.locator("[data-error-page]").count() });
      const tryAgain = p.getByRole("button", { name: /Try again/ });
      note(R3, "keyboard: Tabs to reach Try again", await tabTo(p, tryAgain));
      // break: press Try again while the page still fails (switch on) → it must fail again, calmly, once
      await tryAgain.click(); await tryAgain.click().catch(() => {}); await p.waitForTimeout(600);
      note(R3, "double Try again while still failing: error states shown", await p.locator("[data-route-error]").count());
      await p.evaluate(() => sessionStorage.removeItem("xr-test-throw"));
      await p.getByRole("button", { name: /Try again/ }).press("Enter"); await p.getByRole("heading", { level: 1, name: "Tasks" }).waitFor({ timeout: 15000 }).catch(() => {});
      note(R3, "Enter on Try again once fixed: Tasks back, ms", { back: await p.getByRole("heading", { level: 1, name: "Tasks" }).isVisible(), ms: Date.now() - t0 });
      await p.reload(); await p.waitForTimeout(800);
      note(R3, "reload after recovery: still fine", { h1: await p.locator("main h1").first().innerText().catch(() => ""), errState: await p.locator("[data-route-error]").count() });
      note(R3, "page errors in the walk (expected: the planted throw only)", p._errs);
      await ctx.close();
    }
    await audit(R3, "staff-tasks-error", failing("/tasks", true), "main");
    await audit(R3, "portal-signin-error", failing("/portal/sample-firm/sign-in", false), "main");
    await audit(R3, "public-pricing-error", failing("/pricing", false), "main");
    const notFound = (path, staff) => async (o) => { const x = await ctxFor({ ...o, token: staff ? OWNER : null }); await x.p.goto(BASE + path); await x.p.waitForLoadState("networkidle").catch(() => {}); await x.p.waitForTimeout(500); return x; };
    {
      const { ctx, p } = await notFound("/platform/no-such-page", true)({ width: 1440 });
      note(R3, "Owner types a wrong staff address: main text", (await p.locator("main").innerText()).slice(0, 400));
      note(R3, "menus inside the not-found", { menus: await staffMenu(p).count(), links: await p.locator("main a").evaluateAll((as) => as.map((a) => a.textContent.trim() + " → " + a.getAttribute("href"))) });
      const firstLink = p.locator("main a").first();
      if (await firstLink.count()) { await firstLink.click(); await p.waitForTimeout(800); note(R3, "first link from not-found goes to", new URL(p.url()).pathname); }
      await ctx.close();
      const x = await notFound("/front-office/zzz-%E4%B8%AD%E6%96%87-" + "a".repeat(300), true)({ width: 1440 });
      note(R3, "very long, non-English wrong staff address", { inShell: await staffMenu(x.p).count(), sideways: (await metrics(x.p)).sideways, h1: (await metrics(x.p)).h1 }); await x.ctx.close();
      const y = await notFound("/tasks", false)({ width: 1440 });
      note(R3, "signed out at a staff address", { url: new URL(y.p.url()).pathname, h1: (await metrics(y.p)).h1 }); await y.ctx.close();
    }
    await audit(R3, "staff-not-found", notFound("/platform/no-such-page", true), "main");

    // ---------------------------------------------------------------- ADOPT-28: one step frame (merge dialog, import)
    const R28 = "ADOPT-28";
    const A = sql(`select id from platform_firm where key='sample-firm'`);
    const mk = async (given, family) => { const tag = `${given.normalize("NFD").replace(/[^a-z]/gi, "").toLowerCase()}.${family.replace(/\W/g, "").toLowerCase()}.${run}${Date.now() % 1e5}@example.org`;
      const r = await fetch(`${BASE}/api/front-office/leads`, { method: "POST", headers: { authorization: `Bearer ${OWNER}`, "content-type": "application/json" }, body: JSON.stringify({ requestId: require("crypto").randomUUID(), givenNames: given, familyName: family, email: tag, source: "Phone call", note: "qa walk", confirmedNew: true }) });
      if (r.status !== 201) throw new Error("lead " + r.status + " " + (await r.text()).slice(0, 300)); return sql(`select id from fo_person where firm_id='${A}' and lower(email)='${tag}'`); };
    const newPair = async () => { const [lo, hi] = [await mk("Aïcha", "Benali"), await mk("Aicha", "Ben Ali")].sort();
      return sql(`insert into fo_dup_review (firm_id, kind, low_id, high_id, score, reasons, status) values ('${A}','PERSON','${lo}','${hi}',84,'[{"key":"NAME","similarity":0.84}]'::jsonb,'OPEN') on conflict (firm_id, low_id, high_id) do update set status = 'OPEN', decided_by = null, decided_at = null returning id`).split("\n")[0]; };
    const PAIR = await newPair();
    const dialogAt = (step) => async (o) => { const x = await ctxFor({ ...o, token: OWNER }); await x.p.goto(BASE + "/front-office/duplicates");
      await x.p.locator(`[data-dup-pair="${PAIR}"]`).getByRole("button", { name: "Merge…" }).click({ timeout: 30000 });
      await x.p.locator("[data-merge-dialog]").waitFor({ timeout: 15000 });
      for (let n = 2; n <= step; n++) { await x.p.getByRole("dialog").getByRole("button", { name: "Next" }).click(); await x.p.locator(`[data-merge-dialog][data-step="${n}"]`).waitFor({ timeout: 10000 }); }
      await x.p.waitForTimeout(400); return x; };
    {
      const { ctx, p } = await dialogAt(1)({ width: 1440 });
      const dlg = p.getByRole("dialog");
      note(R28, "Owner opens Merge…: dialog text step 1", (await dlg.innerText()).slice(0, 500));
      const next = dlg.getByRole("button", { name: "Next" });
      await next.click(); await p.locator('[data-merge-dialog][data-step="2"]').waitFor({ timeout: 10000 });
      note(R28, "Next: step reached", await p.locator("[data-merge-dialog]").getAttribute("data-step"));
      note(R28, "step 2 heading, live line, focus", { heading: await dlg.locator("[data-step-heading]").innerText().catch(() => ""), live: await dlg.locator("[aria-live=polite]").innerText().catch(() => ""), focus: await p.evaluate(() => document.activeElement?.textContent?.slice(0, 60)) });
      note(R28, "step 2 text", (await dlg.innerText()).slice(0, 500));
      await dlg.getByRole("button", { name: "Next" }).click(); await p.waitForTimeout(500);
      note(R28, "step 3 text and buttons", { text: (await dlg.innerText()).slice(0, 500), buttons: await dlg.getByRole("button").allInnerTexts() });
      await p.keyboard.press("Escape"); await p.waitForTimeout(400);
      note(R28, "Escape on step 3: dialog closed, nothing merged", { open: await p.getByRole("dialog").count(), status: sql(`select status from fo_dup_review where id='${PAIR}'`) });
      await p.locator(`[data-dup-pair="${PAIR}"]`).getByRole("button", { name: "Merge…" }).click(); await p.locator("[data-merge-dialog]").waitFor();
      note(R28, "reopen after Escape starts at step", await p.locator("[data-merge-dialog]").getAttribute("data-step"));
      await p.reload(); await p.waitForTimeout(1000);
      note(R28, "reload mid-dialog: dialog open, pair status", { open: await p.getByRole("dialog").count(), status: sql(`select status from fo_dup_review where id='${PAIR}'`) });
      note(R28, "page errors", p._errs); await ctx.close();
    }
    await audit(R28, "merge-step1", dialogAt(1), "[role=dialog]");
    await audit(R28, "merge-step2", dialogAt(2), "[role=dialog]");
    await audit(R28, "merge-step3", dialogAt(3), "[role=dialog]");
    // finish one merge through the frame, then read underneath
    {
      const { ctx, p } = await dialogAt(3)({ width: 1024 });
      const dlg = p.getByRole("dialog"); const btns = await dlg.getByRole("button").allInnerTexts();
      const finish = dlg.getByRole("button", { name: /^Merge/ });
      if (await finish.count()) { await finish.first().click(); await p.waitForTimeout(1500); }
      note(R28, "finish: buttons, after", { btns, dialog: await p.getByRole("dialog").count(), status: sql(`select status from fo_dup_review where id='${PAIR}'`), merged: sql(`select count(*) from fo_person where firm_id='${A}' and merged_into_id is not null and family_name in ('Benali','Ben Ali') and created_at > now() - interval '30 minutes'`), toast: await p.locator("[data-toaster]").innerText().catch(() => "") });
      await ctx.close();
    }
    const importNew = async (o) => { const x = await ctxFor({ ...o, token: OWNER }); await x.p.goto(BASE + "/platform/import/new"); await x.p.locator("ol[aria-label=Steps]").first().waitFor({ timeout: 30000 }).catch(() => {}); await x.p.waitForTimeout(400); return x; };
    { const { ctx, p } = await importNew({ width: 1440 }); note(R28, "import: New import text", (await p.locator("main").innerText()).slice(0, 400)); note(R28, "import: current step", await p.locator("ol[aria-label=Steps] [aria-current=step]").innerText().catch(() => "none")); await ctx.close(); }
    await audit(R28, "import-new", importNew, "main");

    // ---------------------------------------------------------------- ADOPT-19: one "no access" state, feature-off banner
    const R19 = "ADOPT-19";
    const em = (role) => sql(`select email from platform_staff where email like 'adopt19-${role}-%' order by created_at desc limit 1`);
    const TOFF = await signIn("sample-firm", { email: em("case_officer") }), TREAD = await signIn("sample-firm", { email: em("read_only") });
    const TSOLO = await signIn("sample-solo", { actorId: "user-S" });
    const at = (tok, path, sel) => async (o) => { const x = await ctxFor({ ...o, token: tok }); await x.p.goto(BASE + path); await x.p.locator(sel).first().waitFor({ timeout: 30000 }).catch(() => {}); await x.p.waitForTimeout(500); return x; };
    {
      const t0 = Date.now(); const { ctx, p } = await at(TOFF, "/money/exports", "main [data-no-access]")({ width: 1440 });
      note(R19, "Case officer opens Money › Exports: state text, ms", { text: await p.locator("main [data-no-access]").innerText().catch(() => "NOT SHOWN"), ms: Date.now() - t0 });
      note(R19, "menu still offers the page? (links to /money/exports)", await p.locator('a[href="/money/exports"]').count());
      const home = p.locator("[data-no-access-home]");
      note(R19, "keyboard: Tabs to 'Go to your home'", await tabTo(p, home)); await p.keyboard.press("Enter"); await p.waitForTimeout(800);
      note(R19, "Enter lands on", new URL(p.url()).pathname); await p.goBack(); await p.waitForTimeout(800);
      note(R19, "Back returns to the refusal", await p.locator("main [data-no-access]").count());
      // what the API says underneath for the same person (the screen must not be the only wall)
      const r = await fetch(`${BASE}/api/client-money/exports`, { headers: { authorization: `Bearer ${TOFF}` } }).catch(() => null);
      note(R19, "API underneath for the Case officer", r ? r.status : "no answer"); note(R19, "page errors", p._errs); await ctx.close();
    }
    { const { ctx, p } = await at(TREAD, "/money/trust", "main [data-no-access]")({ width: 1440 }); note(R19, "Read only opens Money › Trust", await p.locator("main [data-no-access]").innerText().catch(() => "NOT SHOWN")); await ctx.close(); }
    {
      const { ctx, p } = await at(TOFF, "/front-office/bookings", "main h1")({ width: 1440 });
      note(R19, "Case officer on the booking calendar (a 403-on-save page): h1 and any refusal", { h1: (await metrics(p)).h1, refusal: await p.locator("main [data-no-access]").count() }); await ctx.close();
    }
    { const { ctx, p } = await at(TSOLO, "/money/to-move", "main [data-feature-off]")({ width: 1440 }); note(R19, "Solo owner, trust off, Money › To move: banner and main", { banner: await p.locator("main [data-feature-off]").innerText().catch(() => "NOT SHOWN"), main: (await p.locator("main").innerText()).slice(0, 300) }); await ctx.close(); }
    await audit(R19, "no-access-exports", at(TOFF, "/money/exports", "main [data-no-access]"), "main");
    await audit(R19, "no-access-trust", at(TREAD, "/money/trust", "main [data-no-access]"), "main");
    await audit(R19, "feature-off-to-move", at(TSOLO, "/money/to-move", "main [data-feature-off]"), "main");

    // ---------------------------------------------------------------- PL-16c-1: a refused client wording, at the field
    const R16 = "PL-16c-1"; const FIELD = "person.birth_country";
    const field = async (o) => { const x = await ctxFor({ ...o, actor: "user-A" }); await x.p.goto(`${BASE}/library/fields/${encodeURIComponent(FIELD)}`); await x.p.locator("[data-client-words]").waitFor({ timeout: 60000 }); await x.p.waitForTimeout(400); return x; };
    const look = (p) => p.evaluate(() => { const panel = document.querySelector("[data-client-words]"); const box = panel.querySelector("input,textarea"); const n = document.getElementById(box.getAttribute("aria-describedby") || "-");
      return { invalid: box.getAttribute("aria-invalid"), note: n?.innerText || "", focused: document.activeElement === box, value: box.value, toasts: [...document.querySelectorAll("[data-toaster] > *")].map((t) => t.innerText) }; });
    const refused = async (o) => { const x = await field(o); const panel = x.p.locator("[data-client-words]"); await panel.getByLabel(/The question as the client reads it/).fill(Array.from({ length: 26 }, (_, i) => "word" + i).join(" ")); await panel.getByRole("button", { name: /Accept/ }).click(); await x.p.waitForTimeout(1200); return x; };
    {
      const { ctx, p } = await field({ width: 1440 }); const panel = p.locator("[data-client-words]"); const box = panel.getByLabel(/The question as the client reads it/); const accept = panel.getByRole("button", { name: /Accept/ });
      note(R16, "Author opens Birth country: panel text", (await panel.innerText()).slice(0, 500));
      await box.fill("Where were {him} born?"); const t0 = Date.now(); await accept.click(); await p.waitForFunction(() => document.querySelector("[data-client-words] [aria-invalid=true]"), null, { timeout: 10000 }).catch(() => {});
      note(R16, "unknown slot {him}: field state, ms", { ...(await look(p)), ms: Date.now() - t0 });
      await p.keyboard.type(" x"); note(R16, "typing again clears the reason", await look(p));
      await box.fill(Array.from({ length: 26 }, (_, i) => "word" + i).join(" ")); await accept.dblclick(); await p.waitForTimeout(1500);
      note(R16, "26 words, double-click Accept", { ...(await look(p)), reasonsShown: await panel.locator("[id]").evaluateAll((els) => els.filter((e) => /20 words/.test(e.textContent || "")).length) });
      await box.fill("Dans quel pays {you} êtes-vous né(e) ? 出生国"); await accept.click(); await p.waitForTimeout(1500);
      note(R16, "non-English wording with {you}", await look(p));
      const good = `In which country were {you} born (qa ${run}${Date.now() % 1000})?`;
      await box.fill(good); await accept.click(); await p.waitForTimeout(1500);
      note(R16, "valid wording: field and toast", await look(p));
      note(R16, "underneath: rows holding the accepted wording (placements of the field), status, by", sql(`select count(*), string_agg(distinct client_words_status, ','), string_agg(distinct client_words_by, ',') from section_question where client_question_text = '${good.replace(/'/g, "''")}'`));
      note(R16, "underneath: rows still holding the refused words", sql(`select count(*) from section_question where client_question_text like 'Where were {him}%' or client_question_text like 'word0 word1%'`));
      await p.reload(); await p.locator("[data-client-words]").waitFor();
      note(R16, "after reload: box value and chip", { value: await p.locator("[data-client-words]").getByLabel(/The question as the client reads it/).inputValue(), text: (await p.locator("[data-client-words]").innerText()).slice(0, 200) });
      note(R16, "page errors (the 400s are expected)", p._errs); await ctx.close();
    }
    await audit(R16, "refused-at-field", refused, "[data-client-words]");
  } catch (e) { console.log("WALK STOPPED: " + (e.stack || e).toString().slice(0, 600)); process.exitCode = 1; }
  finally { fs.writeFileSync(`${out}/walks-${run}.json`, JSON.stringify(log, null, 1)); await browser.close(); }
})();
