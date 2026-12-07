// W1-15 Questions and documents, slice 2 (runtime lane; board v2 agreed P-147): the Smart questionnaire (SQR) tab walked like a
// content publisher in a real browser. The strip, source chips and "Needs you"; "Who can be" folded to one line; rows of
// five things; the ⋯ menu whose greyed actions keep their reason as visible text; the side drawer with its locks in words
// (a declaration is always the client's; the case officer for a passport fact only with a written reason, P-155(3)); a
// save that the row then shows;
// the bulk bar on ticked rows with refusals in words and one Undo; an approver sees no ticks and no edits. A pass and a
// fail per rule; screenshots at 1440 and 1024 in screens/W1-questions-and-documents/screenshots/slice2/, axe (WCAG 2.2
// AA) on each state. No model call (US$0).
//   zsh studio/tools/isolated.sh runtime_w115c 4437 start && node studio/tests/check_w115_slice2_browser.cjs 4437 xr_studio_runtime_w115c
const path = require("node:path"); const fs = require("node:fs"); const { execFileSync } = require("node:child_process");
const { chromium } = require("../node_modules/playwright");
const AxeBuilder = require("../node_modules/@axe-core/playwright").default;
const { repoPath } = require("../engine/repo-paths.ts"); // clean-up stage 5: paths outside the studio through packages/repo-paths
const PORT = Number(process.argv[2] ?? 4437), DB = process.argv[3] ?? "xr_studio_runtime_w115c";
const BASE = `http://localhost:${PORT}`;
const ROOT = repoPath("solution");
const SHOTS = path.join(ROOT, "product", "screens", "W1-questions-and-documents", "screenshots", "slice2"); fs.mkdirSync(SHOTS, { recursive: true });
const sql = (q) => execFileSync("/opt/homebrew/opt/postgresql@18/bin/psql", [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim();
const CODES = /\bP-\d+\b/;
let fail = 0, pass = 0;
const step = (name, ok, detail) => { ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${String(detail).slice(0, 220)}` : ""}`); };

(async () => {
  const b = await chromium.launch({ channel: "chrome", headless: true });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  const p = await ctx.newPage(); const errs = [];
  p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|status of 4\d\d/.test(m.text())) errs.push(m.text()); });
  const api = async (pth, init = {}) => { const r = await p.request.fetch(`${BASE}/api${pth}`, { method: init.method ?? "GET", headers: { "x-actor": init.actor ?? "user-A", "content-type": "application/json" }, data: init.data, timeout: 180000 }); return { status: r.status(), body: await r.json().catch(() => null) }; };
  const settle = async () => { await p.waitForFunction(() => !document.querySelector('[aria-busy="true"]') && !document.querySelector(".animate-spin"), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(400); };
  let n = 0;
  const state = async (name) => {
    n++; const base = `${String(n).padStart(2, "0")}-${name}`;
    await settle();
    await p.screenshot({ path: path.join(SHOTS, `${base}-1440.png`) });
    const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    step(`axe: ${name} has no WCAG A/AA violation`, r.violations.length === 0, r.violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes[0]?.target?.join(" ")}`).join(" | "));
    await p.setViewportSize({ width: 1024, height: 768 }); await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(SHOTS, `${base}-1024.png`) });
    step(`1024 px: ${name} has no sideways page scroll`, !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)));
    await p.setViewportSize({ width: 1440, height: 900 });
  };

  // ======================================================== setup
  await p.goto(BASE); await p.evaluate(() => { try { localStorage.setItem("xr-actor", "user-A"); } catch { /* ignore */ } });
  await api("/demo/reset", { method: "POST", data: { confirm: "RESET" } });
  step("setup: the sample inputs load", (await api("/demo/load", { method: "POST" })).status === 201);
  const wp = sql("select id from combination where combination_key='wp.family'");
  const openAll = async () => { const b = p.getByRole("button", { name: "Open all sections" }); if (await b.count()) { await b.click(); await settle(); } };
  const go = async () => { await p.goto(`${BASE}/c/${wp}/questionnaires`); await p.getByRole("tablist", { name: "Combination" }).waitFor(); await p.locator("[data-source-strip]").waitFor(); await settle(); };
  await go();

  // ======================================================== the strip, the chips, the fold
  const strip = await p.locator("[data-source-strip]").innerText();
  const L = (await api(`/combinations/${wp}/fact-sources`)).body;
  step("C4.10 strip pass: full form = from documents + client answers + case officer enters, with the server's counts", strip.includes(String(L.counts.facts)) && strip.includes(String(L.counts.document)) && L.counts.facts === L.counts.document + L.counts.client + L.counts.agent && /✓ Every fact has one source/.test(strip), strip.replace(/\n/g, " "));
  step("C4.10 strip fail-guard: it shows no system key", !/\b[a-z_]+\.[a-z_]+\b/.test(strip));
  // Slice C1 (P-161 (2)): the people card moved to Before forms on Forms (its fold is checked in check_w1_before_forms_browser).
  step("P-161 (2) pass: Smart questionnaire (SQR) no longer holds the people card; one line names the people and links to Forms", await p.locator("[data-who-can-be]").count() === 0 && await p.locator("[data-who-can-be-moved]").getByRole("link", { name: "Change on Forms" }).count() === 1);
  const chips = await p.locator('[role="group"][aria-label="Where it comes from"]').innerText();
  step("EXPERIENCE §0 pass: source chips Document · Client · Case officer and Needs you · 0", /Document \d+/.test(chips) && /Client \d+/.test(chips) && /Case officer \d+/.test(chips) && /Needs you · 0/.test(chips), chips.replace(/\n/g, " "));
  step("P-154 fail-guard: the strip, the chips and the person line never say agent", !/\bagents?\b/i.test(`${strip} ${chips} ${await p.locator("[data-coverage]").innerText()}`) && /Case officer enters/.test(strip));
  // S2-1 (Lead, 29 Oct): the person's line uses slice 1's sources, with the chips' numbers.
  await p.waitForFunction(() => /from documents/.test(document.querySelector("[data-coverage]")?.textContent ?? ""), null, { timeout: 15000 }).catch(() => {});
  const line = await p.locator("[data-coverage]").innerText();
  const num = (re, t) => Number((t.match(re) ?? [])[1] ?? -1);
  const [cd, cc, ca] = [num(/Document (\d+)/, chips), num(/Client (\d+)/, chips), num(/Case officer (\d+)/, chips)];
  const [ld, lc, la, ln] = [num(/(\d+) from documents/, line), num(/(\d+) asked of the client/, line), num(/(\d+) entered by the case officer/, line), num(/(\d+) form facts/, line) /* UX-A part 1: the one facts words */];
  step("S2-1 pass: the person's line says documents · client · case officer with the chips' numbers, and they add up", ld === cd && lc === cc && la === ca && ln === cd + cc + ca, `${line} | chips ${cd}/${cc}/${ca}`);
  step("S2-1 fail: the line no longer uses the older split (\"filled by the case officer\")", !/filled by the case officer/.test(line), line);
  await state("questionnaires-strip-and-rows");

  // ======================================================== rows of five things, ⋯ menu
  const firstTable = p.locator("[data-section] table").first();
  const heads = (await firstTable.locator("thead th").allInnerTexts()).map((x) => x.trim()).filter(Boolean);
  step("P-147 Q1 pass: a row shows five things: Question · Comes from · Prospect questionnaire (PQR) · Only if · Status", JSON.stringify(heads) === JSON.stringify(["Question", "Comes from", "PQR", "Only if", "Status", "Actions"]), heads.join(" | "));
  await p.locator('[data-source-chip="DOCUMENT"]').click(); await settle();
  const docRows = p.locator('[data-question]:has([data-comes-from="DOCUMENT"])');
  step("chip pass: Document shows only rows from a document", await docRows.count() > 0 && await p.locator('[data-question]:not(:has([data-comes-from="DOCUMENT"]))').count() === 0, await docRows.count());
  const dob = p.locator('[data-question][data-fact="person.family_name"]').first();
  await dob.getByRole("button", { name: /^Actions for/ }).click();
  const menu = p.locator("[data-row-menu-items]"); await menu.waitFor();
  const menuText = await menu.innerText();
  step("P-147 Q1 pass: the ⋯ menu lists every action", ["Open details", "Change where it comes from…", "Back to the rules' default", "Change in the library…", "Move up or down", "Retire"].every((x) => menuText.includes(x)), menuText.replace(/\n/g, " | "));
  step("P-147 Q1 fail-guard: each greyed action keeps its reason as visible text (order inside a section set in the library, sections moved on their header; a line is not retired here)", /Questions keep the library's order inside .+ use Move up or Move down on its header\./.test(menuText) && /A question line is not retired here\. Retire the question in the library\./.test(menuText) && await menu.locator('[data-disabled] [data-menu-why]').count() >= 3, menuText.replace(/\n/g, " | "));
  await state("row-menu-greyed-reasons");
  await p.keyboard.press("Escape");

  // ======================================================== the drawer: locks in words, a save the row shows
  await dob.getByRole("button", { name: /^Details of/ }).click();
  const drawer = p.getByRole("dialog"); await drawer.locator("[data-fact-drawer]").waitFor();
  const agentOpt = drawer.locator('[data-source-option="AGENT"]');
  step("P-155(3) pass: Case officer may be chosen for a passport fact, saying it needs a written reason", !(await agentOpt.locator("input").isDisabled()) && /Case officer/.test(await agentOpt.innerText()) && /only with a written reason/.test(await agentOpt.innerText()), await agentOpt.innerText());
  step("M2 pass: the drawer says the fallback question is reachable and the override is for this combination only", /Fallback question reachable/.test(await drawer.locator("[data-fallback]").innerText()) && /override for this combination only/.test(await drawer.innerText()));
  step("drawer (QA-94): no system name on screen; the library link carries it", !/System name|person\.family_name/.test(await drawer.locator("[data-question-details]").innerText()) && /person\.family_name/.test(await drawer.locator("[data-library-link]").getAttribute("href") ?? ""));
  await state("drawer-passport-fact");
  // P-155(3): Case officer asks why; Save without it is refused in words; with it the row shows the reason.
  await agentOpt.locator("input").check();
  step("P-155(3) pass: choosing Case officer shows the required reason box", await drawer.locator("[data-officer-why] textarea").count() === 1);
  await drawer.getByRole("button", { name: "Save" }).click(); await settle();
  // The refusal arrives after the save request: wait for it before reading (a loaded runner read it too early once, #113).
  await drawer.locator("[data-drawer-error]").waitFor({ timeout: 10000 }).catch(() => {});
  step("P-155(3) fail: Save without a reason is refused in plain words (write why)", /write why/.test(await drawer.locator("[data-drawer-error]").innerText().catch(() => "")), await drawer.locator("[data-drawer-error]").innerText().catch(() => ""));
  await state("drawer-case-officer-needs-why");
  await drawer.locator("[data-officer-why] textarea").fill("Sample: the officer copies it from the LMIA file.");
  await drawer.getByRole("button", { name: "Save" }).click(); await settle();
  await p.locator('[data-source-chip="all"]').click(); await settle();
  await openAll();
  const oRow = p.locator('[data-question][data-fact="person.family_name"]').first();
  step("P-155(3) pass: the row says Case officer with \"Why: …\" under it", /Case officer/.test(await oRow.locator("[data-comes-from]").innerText()) && /Why: Sample: the officer copies it/.test(await oRow.locator("[data-source-reason]").innerText().catch(() => "")), await oRow.innerText());
  await state("row-case-officer-with-why");
  // The toast lasts 10 s; after a screenshot (slow under load) use the page note's Undo, which stays until used (QA-58).
  await p.locator("[data-note-undo]").click(); await settle();
  // The drawer is keyed on the row's version: wait for the undo to reach the row, or its refresh remounts the drawer
  // after it opens and drops the choices below (PR #155 review).
  await oRow.locator('[data-row-status="rules"]').waitFor({ timeout: 10000 }).catch(() => {});
  await oRow.getByRole("button", { name: /^Details of/ }).click();
  await drawer.locator("[data-fact-drawer]").waitFor();
  await drawer.locator('[data-source-option="CLIENT"] input').check();
  await drawer.locator("[data-pq-tick]").check();
  await drawer.getByRole("button", { name: "Save" }).click(); await settle();
  await p.locator('[data-source-chip="all"]').click(); await settle();
  await openAll();
  const row = p.locator('[data-question][data-fact="person.family_name"]').first();
  await row.waitFor();
  // Wait for the saved state on the row before reading it (and the undone state below): a loaded runner read them too early.
  await row.locator('[data-row-status="draft"]').waitFor({ timeout: 10000 }).catch(() => {});
  step("C4.10 M1 pass: the row now says Client, Ask, Changed here", /Client/.test(await row.locator("[data-comes-from]").innerText()) && /Ask/.test(await row.innerText()) && await row.locator('[data-row-status="draft"]').count() === 1, await row.innerText());
  await p.locator("[data-undo-toast] [data-undo]").waitFor({ timeout: 5000 }).catch(() => {});
  step("undo toast: one Undo for the save", await p.locator("[data-undo-toast] [data-undo]").count() === 1);
  await p.locator("[data-undo-toast] [data-undo]").click();
  // Lead, 30 Oct (main CI flake, the QA-116 family): under load the refetch lands after settle's fixed pause; wait on
  // the change itself (the row back on the rules), not a timer. A row that never goes back still fails below.
  await row.locator('[data-row-status="rules"]').waitFor({ timeout: 30000 }).catch(() => {}); await settle();
  step("Undo pass: the row goes back to the passport and the rules", /Document/.test(await row.locator("[data-comes-from]").innerText()) && await row.locator('[data-row-status="rules"]').count() === 1, await row.innerText());

  // ======================================================== a declaration: always the client
  const decl = L.facts.find((f) => f.clientOnly && f.role === "principal");
  const dRow = p.locator(`[data-question][data-fact="${decl.fact}"]`).first();
  step("C4.9 pass: a declarations section shows the lock (Always the client)", await p.locator("[data-client-only]").count() >= 1);
  await dRow.getByRole("button", { name: /^Details of/ }).click();
  const d2 = p.getByRole("dialog"); await d2.locator("[data-fact-drawer]").waitFor();
  step("C4.9 fail: Document and Agent are greyed on a declaration with \"Declarations are always answered by the client.\"", await d2.locator('[data-source-option="AGENT"] input').isDisabled() && /Declarations are always answered by the client\./.test(await d2.locator('[data-source-option="AGENT"]').innerText()), await d2.locator('[data-source-option="AGENT"]').innerText());
  step("words fail-guard: no decision code in the drawer", !CODES.test(await d2.innerText()));
  await p.keyboard.press("Escape"); await settle();

  // ======================================================== bulk bar: refusals in words, one Undo
  await p.locator('[data-source-chip="DOCUMENT"]').click(); await settle();
  const ticks = p.locator('[data-question]:has([data-comes-from="DOCUMENT"]) [data-row-tick]');
  step("P-147 Q2 fail-guard: no bulk bar while nothing is ticked", await p.locator("[data-bulk-bar]").count() === 0);
  await ticks.nth(0).check(); await ticks.nth(1).check();
  const bar = p.locator("[data-bulk-bar]");
  step("P-147 Q2 pass: two ticked rows show the bulk bar (Set where it comes from, Prospect questionnaire (PQR); no bulk remove, delete or retire)", /2 selected/.test(await bar.innerText()) && await bar.getByLabel("Set where it comes from").count() === 1 && await bar.getByLabel("Prospect questionnaire (PQR)").count() === 1 && !/^(Remove|Delete|Retire)/m.test(await bar.locator("button").allInnerTexts().then((x) => x.join("\n"))), await bar.innerText());
  await state("bulk-bar-two-ticked");
  await bar.getByLabel("Set where it comes from").selectOption("AGENT"); await settle();
  const refused = p.locator("[data-bulk-refused]");
  // Same for the bulk refusal list: wait for both rows before reading it.
  await refused.locator("li").nth(1).waitFor({ timeout: 10000 });
  step("P-155(3) fail (bulk): Case officer on two passport facts is refused per row, each in words with its question (write why in its details)", await refused.locator("li").count() === 2 && /The case officer enters only .+ Open its details to write why/.test(await refused.innerText()), await refused.innerText());
  await state("bulk-refused-in-words");
  await bar.getByLabel("Set where it comes from").selectOption("CLIENT"); await settle();
  const toast = p.locator("[data-undo-toast]");
  step("P-147 Q2 pass: set to the client for 2 questions, with one Undo", /set to the client for 2 questions/.test(await toast.innerText()) && await toast.locator("[data-undo]").count() === 1 && await p.locator("[data-bulk-bar]").count() === 0, await toast.innerText());
  const changed = (await api(`/combinations/${wp}/fact-sources`)).body.facts.filter((f) => f.change?.batchId);
  step("bulk: both rows carry one batch id", changed.length === 2 && changed[0].change.batchId === changed[1].change.batchId, changed.map((f) => f.fact).join(", "));
  await state("bulk-done-undo-toast");
  // The toast lasts 10 s; after a screenshot (slow under load) use the page note's Undo, which stays until used (QA-58).
  await p.locator("[data-note-undo]").click(); await settle();
  const after = (await api(`/combinations/${wp}/fact-sources`)).body.facts.filter((f) => f.change);
  step("Undo pass: one Undo takes both rows back", after.length === 0, after.map((f) => f.fact).join(", "));
  // Runtime Minors 1 Nov: the Prospect questionnaire (PQR) toast read "Prospect questionnaire (PQR) on on 2 questions".
  await ticks.nth(0).check(); await ticks.nth(1).check();
  await bar.getByLabel("Prospect questionnaire (PQR)").selectOption("on"); await settle();
  const pqToast = await toast.innerText();
  step("Minors 1 Nov pass: the bulk Prospect questionnaire (PQR) toast reads \"Prospect questionnaire (PQR) on for 2 questions\"", /^Prospect questionnaire \(PQR\) on for 2 questions/m.test(pqToast), pqToast);
  step("Minors 1 Nov fail-guard: no \"on on\" in the toast", !/\bon on\b/.test(pqToast), pqToast);
  await p.locator("[data-note-undo]").click(); await settle();
  step("Undo pass: the Prospect questionnaire (PQR) change is taken back too", (await api(`/combinations/${wp}/fact-sources`)).body.facts.filter((f) => f.change).length === 0);

  // ======================================================== Needs you: a release check on its row
  sql(`insert into fact_source (workspace_id, combination_id, lineage_key, role, canonical_field_key, source, version, status, origin, updated_by) select workspace_id, id, '${decl.role}|${decl.fact}', '${decl.role}', '${decl.fact}', 'AGENT', 1, 'DRAFT', 'HUMAN', 'user-A' from combination where id='${wp}'`);
  await go();
  step("Needs you pass: the chip counts the release check and the strip says one to fix", /Needs you · 1/.test(await p.locator('[data-source-chip="needs"]').innerText()) && /1 release check to fix/.test(await p.locator("[data-strip-state]").innerText()));
  await p.locator('[data-source-chip="needs"]').click(); await settle();
  step("Needs you pass: it shows only the row with the check, marked Release check", await p.locator("[data-question]").count() === 1 && await p.locator('[data-question] [data-row-status="check"]').count() === 1);
  await state("needs-you-release-check");
  sql(`delete from fact_source where combination_id='${wp}'`);

  // ======================================================== read only: the approver
  await p.evaluate(() => { try { localStorage.setItem("xr-actor", "user-B"); } catch { /* ignore */ } });
  await go();
  step("read only pass: the approver sees no ticks and no bulk bar", await p.locator("[data-row-tick]").count() === 0 && await p.locator("[data-bulk-bar]").count() === 0);
  await p.locator("[data-question]").first().getByRole("button", { name: /^Actions for/ }).click();
  const m2 = await p.locator("[data-row-menu-items]").innerText();
  step("read only fail: the approver's ⋯ menu greys every change with \"Read only: you do not hold the author duty.\"", /Read only: you do not hold the author duty\./.test(m2), m2.replace(/\n/g, " | "));
  await p.keyboard.press("Escape");
  await state("read-only-approver");
  await p.evaluate(() => { try { localStorage.setItem("xr-actor", "user-A"); } catch { /* ignore */ } });

  step("no page error or console error", errs.length === 0, errs.slice(0, 3).join(" | "));
  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
