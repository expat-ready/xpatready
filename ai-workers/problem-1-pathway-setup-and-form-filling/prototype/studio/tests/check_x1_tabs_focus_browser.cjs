// X1 (W1 setup checklist slice C2; concept §B/§C, board v3 "Forms 5"): each setup tab of a combination says how many
// open setup items land on it (StepBadge, counted from the summary's checklist, never recounted), and a ?focus= link
// from the checklist lands on its place on Documents and Smart questionnaire (SQR) (focused, outlined 2 s, address cleared), as it
// already does on Forms (C1); QA-120: counts on tabs read in words, one badge style; QA-121: a place gone says so. Walked in a real browser; axe (WCAG 2.2 AA) on the landed pages. No model call (US$0).
//   zsh studio/tools/isolated.sh screens_x1 4442 start && node studio/tests/check_x1_tabs_focus_browser.cjs 4442 xr_studio_screens_x1
const path = require("node:path"); const fs = require("node:fs"); const { execFileSync } = require("node:child_process");
const { chromium } = require("../node_modules/playwright");
const AxeBuilder = require("../node_modules/@axe-core/playwright").default;
const { tabCounts, tabOfFocus } = require("../contracts/setup-checklist.ts");
const { sourceEveryNumber } = require("./fixtures/source-every-number.cjs"); // G1 (C5.4)
const PORT = Number(process.argv[2] ?? 4442), DB = process.argv[3] ?? "xr_studio_screens_x1";
const BASE = `http://localhost:${PORT}`;
const ROOT = path.resolve(__dirname, "..", "..", "..");
const SHOTS = path.join(ROOT, "product", "screens", "F1-setup", "screenshots", "x1"); fs.mkdirSync(SHOTS, { recursive: true });
const sql = (q) => execFileSync("/opt/homebrew/opt/postgresql@18/bin/psql", [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim();
let fail = 0, pass = 0;
const step = (name, ok, detail) => { ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${typeof detail === "string" ? detail.slice(0, 240) : JSON.stringify(detail).slice(0, 240)}` : ""}`); };

(async () => {
  // ---------------------------------------------------------------- pure rules
  step("C11.10 X1 (rule): Before forms' pages and people, and forms items, count on Forms", tabOfFocus("pages:record") === "forms" && tabOfFocus("people:card") === "forms" && tabOfFocus("forms:lines") === "forms" && tabOfFocus("people proposal") === "forms");
  step("C11.10 X1 (rule): documents and questionnaires items count on their own tabs; release counts on none", tabOfFocus("documents:lines") === "documents" && tabOfFocus("questionnaires:gaps") === "questionnaires" && tabOfFocus("release") === null);
  step("C11.10 X1 (rule, review M3): proposals take their step's tab; a Not ready step-level key takes its step's tab", tabOfFocus("review:forms") === "forms" && tabOfFocus("review:people") === "forms" && tabOfFocus("review:documents") === "documents" && tabOfFocus("review:questions") === "questionnaires" && tabOfFocus("questions_documents:problems", "documents") === "documents" && tabOfFocus("questions_documents:problems", "review") === null);
  const c = tabCounts({ steps: [{ tab: "forms", open: [{ focus: "forms:sources", count: 3 }, { focus: "review:forms", count: 1 }, { focus: "forms:problems", count: 1 }] }, { tab: "documents", open: [{ focus: "documents:lines", count: 1 }, { focus: "questions_documents:problems", count: 2 }] }, { tab: "review", open: [{ focus: "release", count: 1 }] }] });
  step("C11.10 X1 (rule, review M3): a tab counts the sum of its items' counts, as the board's 'Forms 5' = 3 found + 1 proposal + 1 problem", c.forms === 5 && c.documents === 3 && c.questionnaires === 0, c);
  step("C11.10 X1 fail (rule): no checklist counts nothing (never a guess)", JSON.stringify(tabCounts(null)) === JSON.stringify({ forms: 0, documents: 0, questionnaires: 0 }));

  const b = await chromium.launch(require("../acceptance/lib/launch-options.cjs").chromiumOptions({ headless: true }));
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  const p = await ctx.newPage(); const errs = [];
  p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|status of 4\d\d/.test(m.text())) errs.push(m.text()); });
  const api = async (pth, init = {}) => { const r = await p.request.fetch(`${BASE}/api${pth}`, { method: init.method ?? "GET", headers: { "x-actor": "user-A", "content-type": "application/json" }, data: init.data }); return { status: r.status(), body: await r.json().catch(() => null) }; };
  await p.goto(BASE); await p.evaluate(() => { try { localStorage.setItem("xr-actor", "user-A"); } catch { /* ignore */ } });
  if (!(await api("/demo/status")).body?.loaded) step("setup: the sample loads", (await api("/demo/load", { method: "POST" })).status === 201);
  const axe = async (name) => { const r = await new AxeBuilder({ page: p }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze(); step(`axe: ${name} has no WCAG A/AA violation`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | ")); };
  const landed = async (key) => {
    await p.locator(`[data-focus="${key}"][data-focused]`).waitFor({ timeout: 10000 });
    return p.evaluate((k) => { const el = document.querySelector(`[data-focus="${k}"]`); return { outlined: !!el?.hasAttribute("data-focused"), focused: !!el && (el === document.activeElement || el.contains(document.activeElement)), focusInUrl: new URLSearchParams(location.search).has("focus") }; }, key);
  };

  // ---------------------------------------------------------------- badges on the tabs (Super visa: forms and documents open)
  const sv = sql("select id from combination where combination_key='sv.super_visa'");
  const sum = (await api(`/combinations/${sv}/summary`)).body;
  const want = tabCounts(sum.setup);
  await p.goto(`${BASE}/c/${sv}/overview`); await p.getByRole("tablist", { name: "Combination" }).waitFor();
  await p.locator("[data-step-badge]").first().waitFor({ timeout: 10000 });
  // K13: "Smart questionnaire (SQR)" has parentheses, so the tab name is escaped before it becomes a pattern.
  const badge = async (label) => { const t = p.getByRole("tab", { name: new RegExp(`^${label.replace(/[()]/g, "\\$&")}`) }); return { n: Number(await t.locator("[data-step-badge]").getAttribute("data-step-badge").catch(() => "0") ?? 0), name: await t.innerText() }; };
  const bf = await badge("Forms"), bd = await badge("Documents"), bq = await badge("Smart questionnaire (SQR)");
  step("C11.10 X1 pass: the Forms tab shows the number of open setup items that land on it", want.forms > 0 && bf.n === want.forms, { want, got: bf });
  step("C11.10 X1 pass: the Documents tab shows its number", want.documents > 0 && bd.n === want.documents, { want, got: bd });
  step("C11.10 X1 fail: a tab with nothing open shows no badge", want.questionnaires === 0 && bq.n === 0, { want, got: bq });
  step("C11.10 X1 (UX-A part 1): the badge says what it counts, the tab's name is exactly its text ('Forms 4 to do')", /^Forms \d+ to do$/.test(await p.getByRole("tab", { name: /^Forms/ }).getAttribute("aria-label")) && /^Forms\s*\d+ to do$/.test((await p.getByRole("tab", { name: /^Forms/ }).innerText()).trim()));
  await p.screenshot({ path: path.join(SHOTS, "01-tab-badges-1440.png"), clip: { x: 0, y: 0, width: 1440, height: 520 } });
  // QA-120: every count on a tab has one badge style and a space before it, and the tab's name says it in words.
  const fTab = p.getByRole("tab", { name: /^Forms/ });
  step("QA-120 pass (UX-A part 1): a setup-items tab is named by its visible text, and its tip says what the badge counts in full, naming the steps (review m1)", /^Forms \d+ to do$/.test(await fTab.getAttribute("aria-label") ?? "") && /^\d+ setup items? open on Forms \((Official pages|Who can be in this application|Forms)(, [^)]+)?\)$/.test(await fTab.getAttribute("title") ?? ""));
  let reviewTab = null;
  for (const key of ["sv.super_visa", "vv.single", "sp.student", "fs.outside", "lm.high_wage", "wp.family"]) {
    await p.goto(`${BASE}/c/${sql(`select id from combination where combination_key='${key}'`)}/overview`); await p.getByRole("tablist", { name: "Combination" }).waitFor();
    await p.waitForTimeout(300);
    const t = p.locator('[data-tab="review"]');
    if (await t.locator('[data-badge-tone="danger"]').count()) { reviewTab = { key, name: await t.getAttribute("aria-label"), tip: await t.getAttribute("title"), text: (await t.innerText()).trim(), cls: await t.locator('[data-badge-tone="danger"]').getAttribute("class"), warnCls: await p.locator('[data-badge-tone="warn"]').first().getAttribute("class").catch(() => null) }; break; }
  }
  // PL-19 (UX-6): "Nothing to release yet" is not counted (F8), so the sample as loaded may have no red count: give Visitor
  // visa a release-blocking error (its spouse with no filing set, as check_uxa2_to_review_browser does) and read it there.
  if (!reviewTab) {
    const vvId = sql("select id from combination where combination_key='vv.single'");
    const people = (await api(`/combinations/${vvId}/workspace?tab=forms`)).body.people;
    const broken = people.lines.map((l) => ({ role: l.role, label: l.label, min: l.min, max: l.max, applies: l.applies, filing: l.role === "spouse_or_partner" ? null : l.filing ?? null, ...(l.role === "spouse_or_partner" ? { filingMode: null } : {}) }));
    await api(`/combinations/${vvId}/people`, { method: "PATCH", data: { participants: broken, version: people.version, confirmRemove: true } });
    await p.goto(`${BASE}/c/${vvId}/overview`); await p.getByRole("tablist", { name: "Combination" }).waitFor();
    const t = p.locator('[data-tab="review"]');
    await t.locator('[data-badge-tone="danger"]').waitFor({ timeout: 15000 }).catch(() => undefined);
    if (await t.locator('[data-badge-tone="danger"]').count()) reviewTab = { key: "vv.single", name: await t.getAttribute("aria-label"), tip: await t.getAttribute("title"), text: (await t.innerText()).trim(), cls: await t.locator('[data-badge-tone="danger"]').getAttribute("class"), warnCls: await p.locator('[data-badge-tone="warn"]').first().getAttribute("class").catch(() => null) };
  }
  step("QA-120 setup: a sample combination has a problem to fix on Review and release", !!reviewTab, reviewTab);
  if (reviewTab) {
    step("QA-120 pass (UX-A part 1): Review and release reads \"Review and release 1 to fix\" (never \"Review and release1\"), its tip says it in full", /^Review and release \d+ to fix$/.test(reviewTab.name ?? "") && /^\d+ problems? blocks? release$/.test(reviewTab.tip ?? "") /* PL-19: the tip says step 5's words */, reviewTab);
    step("QA-120 pass: its visible text has a space before the count", /^Review and release \d+ to fix$/.test(reviewTab.text) && !/release\d/.test(reviewTab.text), reviewTab.text);
    step("QA-120 pass: one badge shape for both counts (rounded-full px-1.5 text-xs), danger in colour only", !!reviewTab.warnCls ? reviewTab.cls.replace(/bg-\S+|text-text-\S+/g, "").trim() === reviewTab.warnCls.replace(/bg-\S+|text-text-\S+/g, "").trim() : /rounded-full px-1\.5 text-xs/.test(reviewTab.cls), reviewTab);
  }
  const plainTab = p.getByRole("tab", { name: /^Overview/ });
  step("QA-120 fail: a tab with no count keeps its plain name and no tip", (await plainTab.getAttribute("aria-label")) === "Overview" && (await plainTab.getAttribute("title")) === null);
  await p.goto(`${BASE}/c/${sv}/overview`); await p.locator("[data-step-badge]").first().waitFor({ timeout: 10000 });

  // ---------------------------------------------------------------- Documents: the checklist's own link lands
  const docItem = sum.setup.steps.flatMap((s) => s.open).find((i) => i.focus === "documents:lines");
  step("setup: Super visa's checklist has a documents item", !!docItem, sum.setup.steps.map((s) => s.open.map((i) => i.focus)));
  await p.goto(`${BASE}/c/${sv}/documents?focus=documents%3Alines`); await p.getByRole("tablist", { name: "Combination" }).waitFor();
  let l = await landed("documents:lines");
  step("C11.10 X1 pass: ?focus=documents:lines lands on the Documents tab's checklist: focused, outlined, the address cleared", l.outlined && l.focused && !l.focusInUrl, l);
  await p.screenshot({ path: path.join(SHOTS, "02-documents-landed-1440.png") });
  await axe("Documents, landed");
  await p.waitForTimeout(2300);
  step("C11.10 X1: the outline goes after 2 s", await p.locator('[data-focus="documents:lines"][data-focused]').count() === 0);

  const wp = sql("select id from combination where combination_key='wp.family'");
  // G1 (C5.4): once its draft differs from Release 1, the work permit's unsourced numbers are problems too (Documents and
  // Questionnaires); they are answered first so the problems below are this check's own.
  await sourceEveryNumber(BASE, wp);
  // Review M1, M2: a document line's condition naming a field that does not exist is a Documents problem; "Fix 1 problem"
  // lands on the notice that lists it (never on a chip showing 0), and the Not ready key lands there too.
  step("C11.10 X1 fail (setup): no documents problems notice while there is nothing to fix", await (async () => { await p.goto(`${BASE}/c/${wp}/documents`); await p.locator("[data-documents]").waitFor(); return (await p.locator("[data-part-problems]").count()) === 0; })());
  const line = sql(`select lineage_key from document_requirement where combination_id='${wp}' and status <> 'RETIRED' order by lineage_key limit 1`);
  sql(`update document_requirement set attach_mode='ANSWER_CONDITIONAL', predicate_json='{"subjectKind":"PRINCIPAL","op":"eq","field":"person.no_such_fact_x1","value":true}', condition_plain='Has a fact that does not exist' where combination_id='${wp}' and lineage_key='${line}' and status <> 'RETIRED'`);
  // The written line bypasses the server's per-workspace checklist cache: restart this copy (same database) so it reads it.
  execFileSync("zsh", [path.join(__dirname, "..", "tools", "isolated.sh"), DB.replace(/^xr_studio_/, ""), String(PORT), "restart"], { stdio: "ignore" });
  const sum2 = (await api(`/combinations/${wp}/summary`)).body;
  const docProblems = sum2.setup.steps.flatMap((x) => x.open).filter((i) => i.focus === "documents:problems");
  step("setup: the broken condition is one documents problem on the checklist", docProblems.length === 1, sum2.setup.steps.flatMap((x) => x.open).map((i) => `${i.focus}:${i.count}`));
  await p.goto(`${BASE}/c/${wp}/documents?focus=documents%3Aproblems`); await p.getByRole("tablist", { name: "Combination" }).waitFor();
  l = await landed("documents:problems");
  const notice = await p.locator('[data-part-problems="documents"]').innerText();
  step("C11.10 X1 pass (review M2): 'Fix 1 problem' lands on the notice that lists the documents problem: focused, outlined, the address cleared", l.outlined && l.focused && !l.focusInUrl && /1 problem to fix in the documents/.test(notice) && /does not exist|no_such_fact_x1|Condition/i.test(notice), { l, notice: notice.slice(0, 160) });
  const bd2 = await badge("Documents");
  step("C11.10 X1 pass (review M3): the Documents badge counts it", bd2.n === tabCounts(sum2.setup).documents && bd2.n >= 1, { want: tabCounts(sum2.setup), got: bd2 });
  await p.screenshot({ path: path.join(SHOTS, "04-documents-problems-landed-1440.png") });
  await p.goto(`${BASE}/c/${wp}/documents?focus=questions_documents%3Aproblems`); await p.getByRole("tablist", { name: "Combination" }).waitFor();
  await p.locator('[data-focus-also~="questions_documents:problems"][data-focused]').waitFor({ timeout: 10000 });
  step("C11.10 X1 pass (review M1): a Not ready item's questions_documents:problems lands on the same notice and the address is cleared", !new URLSearchParams(new URL(p.url()).search).has("focus"));
  sql(`update document_requirement set attach_mode='COMBINATION_MANDATORY', predicate_json=null, condition_plain=null where combination_id='${wp}' and lineage_key='${line}' and status <> 'RETIRED'`);
  execFileSync("zsh", [path.join(__dirname, "..", "tools", "isolated.sh"), DB.replace(/^xr_studio_/, ""), String(PORT), "restart"], { stdio: "ignore" });

  // ---------------------------------------------------------------- Smart questionnaire (SQR)
  for (const key of ["questionnaires:gaps"]) {
    await p.goto(`${BASE}/c/${wp}/questionnaires?focus=${encodeURIComponent(key)}`); await p.getByRole("tablist", { name: "Combination" }).waitFor();
    l = await landed(key);
    step(`X1 pass: ?focus=${key} lands on the Smart questionnaire (SQR) tab: focused, outlined, the address cleared`, l.outlined && l.focused && !l.focusInUrl, l);
  }
  await p.screenshot({ path: path.join(SHOTS, "03-questionnaires-landed-1440.png") });
  await axe("Smart questionnaire (SQR), landed");

  await p.goto(`${BASE}/c/${wp}/questionnaires?focus=questionnaires%3Aproblems`); await p.getByRole("tablist", { name: "Combination" }).waitFor();
  await p.locator("[data-questions]").waitFor(); await p.waitForTimeout(500);
  step("C11.10 X1 fail (review M2): with no question problems, questionnaires:problems outlines nothing (never a chip showing 0)", await p.locator("[data-focused]").count() === 0 && await p.locator('[data-part-problems="questions"]').count() === 0);

  // Review M1 (second pass): a problem only in the released version (draft clean). The checklist's own link must lead to
  // the Smart questionnaire (SQR) notice that says the released version has it and what is left to do.
  const relId = sql(`select id from config_release where combination_id='${wp}' order by version desc limit 1`);
  const relWhen = sql(`select coalesce((snapshot->'rules'->0->'when')::text, '') from config_release where id='${relId}'`);
  step("setup: the released version has a rule to break", !!relId && relWhen !== "");
  sql(`update config_release set snapshot = jsonb_set(snapshot, '{rules,0,when}', '{"subjectKind":"PRINCIPAL","op":"eq","field":"person.no_such_fact_x1r","value":true}') where id='${relId}'`);
  execFileSync("zsh", [path.join(__dirname, "..", "tools", "isolated.sh"), DB.replace(/^xr_studio_/, ""), String(PORT), "restart"], { stdio: "ignore" });
  const sum3 = (await api(`/combinations/${wp}/summary`)).body;
  const href = sum3.setup?.next?.href ?? "";
  step("C11.10 X1 pass: a Not ready rule problem's link goes to Smart questionnaire (SQR), not Documents", /\/questionnaires\?focus=questionnaires%3Aproblems/.test(href) && sum3.setup.next.item.fromRelease === true, href);
  await p.goto(`${BASE}${href}`); await p.getByRole("tablist", { name: "Combination" }).waitFor();
  l = await landed("questionnaires:problems");
  const relNotice = await p.locator('[data-part-problems="questions"]').innerText();
  step("C11.10 X1 pass: it lands on the notice saying the released version has the problem and the draft is clean (release it)", l.outlined && l.focused && !l.focusInUrl && (await p.locator("[data-from-release]").count()) === 1 && /released version has 1 problem/.test(relNotice), { l, relNotice: relNotice.slice(0, 160) });
  const bq2 = await badge("Smart questionnaire (SQR)"), bd3 = await badge("Documents");
  step("C11.10 X1 pass: the Smart questionnaire (SQR) badge counts it; Documents does not", bq2.n >= 1 && bq2.n === tabCounts(sum3.setup).questionnaires && bd3.n === tabCounts(sum3.setup).documents, { want: tabCounts(sum3.setup), q: bq2.n, d: bd3.n });
  await p.screenshot({ path: path.join(SHOTS, "05-not-ready-release-only-1440.png") });
  sql(`update config_release set snapshot = jsonb_set(snapshot, '{rules,0,when}', $q$${relWhen}$q$::jsonb) where id='${relId}'`);
  step("setup: the released version is put back as it was", sql(`select (snapshot->'rules'->0->'when')::text from config_release where id='${relId}'`) === relWhen);
  execFileSync("zsh", [path.join(__dirname, "..", "tools", "isolated.sh"), DB.replace(/^xr_studio_/, ""), String(PORT), "restart"], { stdio: "ignore" });

  // ---------------------------------------------------------------- fail: a focus that names nothing
  await p.goto(`${BASE}/c/${wp}/documents?focus=documents%3Anothing`); await p.getByRole("tablist", { name: "Combination" }).waitFor();
  await p.locator("[data-documents]").waitFor();
  await p.waitForTimeout(500);
  step("C11.10 X1 fail: a focus that names nothing on the page outlines nothing and breaks nothing", await p.locator("[data-focused]").count() === 0 && errs.length === 0);
  // QA-121: a ?focus= place that is no longer on the page says so on the tab, and the key leaves the address.
  await p.locator("[data-done-since]").waitFor({ timeout: 5000 }).catch(() => { throw new Error("QA-121: the done-since notice never showed for a focus that names nothing"); });
  step("QA-121 pass: a focus whose place is not on Documents says \"This was done since you opened it\" on the tab", /This was done since you opened it\./.test(await p.locator("[data-done-since]").innerText()) && /\/documents$/.test(new URL(p.url()).pathname));
  step("QA-121 pass: the focus key leaves the address once it has been answered", !new URL(p.url()).searchParams.has("focus"), p.url());
  await axe("Documents, focus place gone");
  await p.goto(`${BASE}/c/${wp}/questionnaires?focus=questionnaires%3Aproblems`); await p.getByRole("tablist", { name: "Combination" }).waitFor();
  await p.locator("[data-questions]").waitFor();
  await p.locator("[data-done-since]").waitFor({ timeout: 5000 }).catch(() => { throw new Error("QA-121: the done-since notice never showed on Smart questionnaire (SQR)"); });
  step("QA-121 pass (Smart questionnaire (SQR)): with its question problems fixed, questionnaires:problems lands on the tab and says it was done", !new URL(p.url()).searchParams.has("focus") && await p.locator("[data-done-since]").count() === 1);
  await p.goto(`${BASE}/c/${sv}/documents?focus=documents%3Alines`); await p.getByRole("tablist", { name: "Combination" }).waitFor();
  await p.locator("[data-focused]").waitFor({ timeout: 5000 });
  await p.waitForTimeout(1800);
  step("QA-121 fail: a focus that lands says nothing about being done", await p.locator("[data-done-since]").count() === 0);
  // QA-121 review Major: a key another part of the tab owns (forms:*, not drawn by Before forms) never says "done".
  for (const key of ["forms:sources", "forms:lines", "forms:finder"]) { // forms:finder: C11.10 review M1 (never claimed by Forms)
    await p.goto(`${BASE}/c/${sv}/forms?focus=${encodeURIComponent(key)}`); await p.getByRole("tablist", { name: "Combination" }).waitFor();
    await p.locator("[data-people-words]").waitFor({ timeout: 15000 });
    await p.waitForTimeout(2200);
    step(`QA-121 fail guard (review Major): ${key} on Forms, still open, says nothing about being done`, await p.getByText("This was done since you opened it").count() === 0);
  }
  // QA-121 retest (25cefb67, #247's landing): forms:held with no held edition now says so on Forms and leaves the address.
  step("QA-121 setup: the combination has no held edition", await p.locator("[data-held-editions]").count() === 0);
  await p.goto(`${BASE}/c/${sv}/forms?focus=forms%3Aheld`); await p.getByRole("tablist", { name: "Combination" }).waitFor();
  await p.locator("[data-done-since]").waitFor({ timeout: 8000 }).catch(() => { throw new Error("QA-121: the done-since notice never showed for forms:held with no held edition"); });
  step("QA-121 pass (Forms): forms:held with no held edition says \"This was done since you opened it\" on Forms, and the key leaves the address", /This was done since you opened it\./.test(await p.locator("[data-done-since]").innerText()) && /\/forms$/.test(new URL(p.url()).pathname) && !new URL(p.url()).searchParams.has("focus"), p.url());
  await axe("Forms, held edition gone");
  // C11.10 review M2: places drawn from the summary (forms:held, a released version's forms:problems and documents:problems)
  // may come late, so the 1.5 s clock starts only once the summary is in: with it held back 2.5 s, nothing says "done"
  // before it arrives; after it, a key whose place is not drawn still does.
  for (const tab of ["forms", "documents"]) {
    await p.route("**/api/combinations/*/summary", async (route) => { await new Promise((r) => setTimeout(r, 2500)); await route.continue(); });
    await p.goto(`${BASE}/c/${sv}/${tab}?focus=${tab}%3Anothing-here`); await p.getByRole("tablist", { name: "Combination" }).waitFor();
    await p.waitForTimeout(2000);
    const early = await p.locator("[data-done-since]").count();
    await p.locator("[data-done-since]").waitFor({ timeout: 10000 }).catch(() => { throw new Error(`C11.10 M2: ${tab} never said done once the summary came in`); });
    step(`C11.10 review M2 fail guard (${tab}): with the summary 2.5 s late, nothing says "done" before it arrives; after it, the gone place still does`, early === 0 && !new URL(p.url()).searchParams.has("focus"), { early });
    await p.unroute("**/api/combinations/*/summary");
  }

  step("no page errors", errs.length === 0, errs.join(" | "));
  await b.close();
  console.log(`\n${pass}/${pass + fail} passed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("FAIL  unexpected", e); process.exit(1); });
