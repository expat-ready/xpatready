// qa retest of MINOR-BATCH-S1 (#6885) on main, 15 Dec: QA-118, QA-123, QA-136, QA-140, QA-141, QA-147, QA-158.
// Independent of the builder's tests/check_minor_batch_s1.ts: the edges it does not walk (wrong input and double Enter in
// Copies, the Save close path, the Copy/Remove dialog's words in the browser, 400 and 1024 px, axe on the touched screens).
// Run AFTER the builder's check on the same fresh copy (it leaves a submitted draft whose new document type waits on To review).
//   zsh studio/tools/isolated.sh qa_mb1 4471 start && tsx studio/tests/check_minor_batch_s1.ts 4471 xr_studio_qa_mb1 \
//     && tsx studio/tests/qa/qa_mb1_retest.ts 4471 xr_studio_qa_mb1
// US$0, configured checkpoint, live AI off. Never the demo.
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "playwright";
import { createRequire } from "node:module";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2]), DB = process.argv[3] ?? "", OUT = process.argv[4] ?? "../../var";
if (!PORT || PORT === 4400 || !/^xr_studio_(?!demo)[a-z0-9_]+$/.test(DB)) { console.log("usage: <isolated port, never 4400> <xr_studio_<name>> [shot dir]"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, AUTHOR = "user-A", APPROVER = "user-B", OFFICER = "user-O";
const { ok, summary } = recorder();
const { call, sql } = client(PORT, DB);
const shot = (n: string) => OUT.startsWith("/") ? `${OUT}/${n}` : fileURLToPath(new URL(`${OUT}/${n}`, import.meta.url));
const idOf = (key: string) => sql(`select id from combination where combination_key='${key}'`);
const as = async (page: Page, actor: string, path: string) => { await page.goto(BASE); await page.evaluate((a) => localStorage.setItem("xr-actor", a), actor); await page.goto(`${BASE}${path}`); };
const focused = (page: Page) => page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return a && a !== document.body ? (a.getAttribute("aria-label") ?? a.innerText ?? a.tagName).slice(0, 80) : "BODY"; });
const axe = async (page: Page, label: string) => {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`axe ${label}: no serious or critical violation`, bad.length === 0, bad.map((v) => `${v.id} ×${v.nodes.length}`));
};

const vvId = idOf("vv.single");
const ee = sql(`select combination_id from library_change where kind='document_type' and action='ADD' and key='provincial_nomination_certificate'`);
const waiting = sql(`select status from library_change where kind='document_type' and action='ADD' and key='provincial_nomination_certificate'`);
if (waiting !== "WAITING") { ok("precondition: run after the builder's check (new document type WAITING)", false, waiting); process.exit(1); }

const browser = await chromium.launch(launchLib.chromiumOptions());
try {
  for (const width of [400, 1024, 1440]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } }), page = await ctx.newPage();
    const w = `@${width}`;

    // QA-141: the approver sees why before pressing Approve, at every width; Approve is off and says why.
    await as(page, APPROVER, `/c/${ee}/review`);
    const approve = page.getByRole("button", { name: /Approve and release/ });
    await approve.waitFor({ timeout: 30_000 });
    const note = page.locator("[data-waiting-library]");
    const seen = await note.waitFor({ state: "visible", timeout: 10_000 }).then(() => true, () => false);
    const text = seen ? (await note.innerText()).replace(/\s+/g, " ") : "";
    ok(`QA-141${w} the waiting note is visible, names the item and says "second person", Approve is off`, seen && /Provincial nomination certificate/.test(text) && /second person/.test(text) && await approve.isDisabled(), text.slice(0, 200));
    await page.screenshot({ path: shot(`qa141-review${w}.png`), fullPage: true });
    if (width === 1440) await axe(page, "Review and release (QA-141)");

    // QA-140, QA-158: Open a case at this width.
    await as(page, OFFICER, "/cases");
    await page.getByRole("button", { name: "Open a case" }).click();
    const select = page.getByLabel("Program", { exact: true });
    await select.waitFor({ timeout: 20_000 });
    const options = (await select.locator("option").allInnerTexts()).map((s) => s.trim()).filter((s) => s && !/^Choose/i.test(s));
    ok(`QA-140${w} every release in Open a case reads "Release N", none "release N" or "version N"`, options.length > 0 && options.every((o) => /Release \d+/.test(o) && !/\brelease \d|version \d/.test(o)), options.slice(0, 6));
    await select.selectOption(vvId);
    const mark = page.locator("[data-open-case-demo]");
    const markSeen = await mark.waitFor({ state: "visible", timeout: 10_000 }).then(() => true, () => false);
    ok(`QA-158${w} the Demo release mark is visible in the Open a case dialog`, markSeen && /Demo release/.test(await mark.innerText()), null);
    await page.screenshot({ path: shot(`qa158-open-case${w}.png`) });
    if (width === 1440) await axe(page, "Open a case dialog (QA-140, QA-158)");
    await page.keyboard.press("Escape");
    await ctx.close();
  }

  // QA-140/QA-158 underneath: the same release reads the same in Open a case and on the case, and a non-demo release is never marked.
  {
    const rows = (await call("GET", "/runtime/openable", undefined, OFFICER)).body as { combination_id: string; label: string; demo: boolean }[];
    ok("QA-158 API: every Open a case row says demo true or false (no row without the flag)", Array.isArray(rows) && rows.every((r) => typeof r.demo === "boolean"), { marked: rows.filter((r) => r.demo).length, rows: rows.length });
    const c = sql(`select id from runtime_case order by created_at desc limit 1`).trim();
    const got = c ? await call("GET", `/runtime/cases/${c}`, undefined, OFFICER) : null;
    // Review 7242 I-1: GET /runtime/cases/:id names its combination as combination_id; the row must be found.
    const row = rows.find((r) => r.combination_id === got?.body?.combination_id);
    ok("QA-140 the case's release label equals the one Open a case showed for it", !!got && !!row && /^Release \d+$/.test(row.label) && row.label === got.body?.release?.label, { case: got?.body?.release, combination_id: got?.body?.combination_id, openable: row?.label });
  }

  const ctx = await browser.newContext({ viewport: { width: 1024, height: 900 } }), page = await ctx.newPage();

  // QA-118 edges: wrong input + Enter keeps the drawer open with the message on the field; double Enter saves once.
  {
    const code = sql(`select f.lineage_key from combination_form f join gov_form_def g on g.id=f.gov_form_def_id where f.combination_id='${vvId}' and f.status in ('PUBLISHED','DRAFT') and g.form_kind<>'document' order by f.lineage_key desc limit 1`);
    const versions = () => sql(`select count(*) from combination_form where combination_id='${vvId}' and lineage_key='${code}'`);
    await as(page, AUTHOR, `/c/${vvId}/forms`);
    const change = page.getByRole("button", { name: `Change ${code}`, exact: true });
    await change.waitFor({ timeout: 30_000 }); await change.click();
    const copies = page.getByRole("dialog").getByLabel("Copies");
    await copies.waitFor({ timeout: 15_000 });
    const before = versions();
    await copies.fill("3x"); await copies.press("Enter");
    await page.waitForTimeout(1200);
    const open = await page.getByRole("dialog").count();
    const msg = await page.getByRole("dialog").innerText().catch(() => "");
    ok("QA-118 \"3x\" + Enter: nothing saved, the drawer stays open and Copies says what is wrong", open >= 1 && versions() === before && /cop(y|ies)/i.test(msg) && /number|whole|digits/i.test(msg), { open, before, after: versions(), msg: msg.match(/[^.\n]*(number|whole|digits)[^.\n]*/i)?.[0] });
    await page.screenshot({ path: shot("qa118-wrong-input@1024.png") });
    // A value different from the stored one, so the save must change something (review 7242 N-3), counted in the audit trail.
    const was = sql(`select copies from combination_form where combination_id='${vvId}' and lineage_key='${code}' order by version desc limit 1`);
    const target = was === "2" ? "4" : "2";
    const auditN = () => Number(sql(`select count(*) from audit_event where combination_id='${vvId}' and (coalesce(entity_key,'') || summary || coalesce(detail::text,'')) like '%${code}%'`).trim());
    const auditBefore = auditN();
    await copies.fill(target);
    await copies.press("Enter"); await copies.press("Enter").catch(() => undefined);
    await page.getByRole("dialog").waitFor({ state: "detached", timeout: 15_000 }).catch(() => undefined);
    await page.waitForTimeout(1500);
    const stored = sql(`select copies from combination_form where combination_id='${vvId}' and lineage_key='${code}' order by version desc limit 1`);
    const added = Number(versions()) - Number(before), logged = auditN() - auditBefore;
    ok("QA-118 Enter twice in Copies saves the new value once: one audit line, at most one new version", stored === target && logged === 1 && added <= 1, { was, target, stored, added, logged });
    ok("QA-123 after the Enter save focus is on the line's Change button", await focused(page) === `Change ${code}`, await focused(page));
  }

  // QA-147 in the browser: the Remove dialog's line words on a combination whose IMM 5476 reads "if using …".
  {
    const a = sql(`select combination_id from combination_form where lineage_key='IMM 5476' and condition_plain ilike 'when the client appoints%' order by updated_at desc limit 1`) || sql(`select combination_id from combination_form where lineage_key='IMM 5476' and attach_mode='ANSWER_CONDITIONAL' limit 1`);
    const set = await call("PATCH", `/combinations/${a}/forms/${encodeURIComponent("IMM 5476")}`, { attachMode: "ANSWER_CONDITIONAL", conditionPlain: "If using an authorized representative" }, AUTHOR);
    await as(page, AUTHOR, `/c/${a}/forms`);
    const menu = page.getByRole("button", { name: "Actions for IMM 5476" });
    await menu.waitFor({ timeout: 30_000 }); await menu.click();
    await page.locator('[data-bulk-menu="remove"]').click();
    const intro = page.locator("[data-bulk-intro]");
    await intro.waitFor({ timeout: 20_000 });
    await page.waitForFunction(() => /Line: /.test(document.querySelector("[data-bulk-intro]")?.textContent ?? ""), undefined, { timeout: 20_000 }).catch(() => undefined);
    const words = (await intro.innerText()).replace(/\s+/g, " ");
    ok("QA-147 browser: the Remove dialog reads \"only if using an authorized representative\" for a capitalised \"If …\", never \"only if if\"", set.status < 300 && /only if using an authorized representative/.test(words) && !/only if if/i.test(words), words.slice(0, 220));
    await page.screenshot({ path: shot("qa147-remove-dialog@1024.png") });
    await axe(page, "Remove from other combinations dialog (QA-147)");
    await page.keyboard.press("Escape");
  }

  // QA-123 Save path: edit a Questionnaires details drawer, Save, focus goes back to its row's Details button.
  {
    await as(page, AUTHOR, `/c/${vvId}/questionnaires`);
    const detail = page.getByRole("button", { name: /^Details of: / }).nth(1);
    await detail.waitFor({ timeout: 30_000 });
    await page.waitForLoadState("networkidle");
    const name = await detail.getAttribute("aria-label");
    await detail.focus(); await page.keyboard.press("Enter");
    const dlg = page.getByRole("dialog");
    await dlg.waitFor({ timeout: 15_000 });
    await page.waitForLoadState("networkidle");
    // The drawer's change is a choice (radio) or the pre-qualification tick with its reason: tick it and give a reason.
    const tickBox = dlg.locator('input[type=checkbox]:not([disabled])').first();
    const hasField = await tickBox.count() > 0;
    if (hasField) {
      await tickBox.setChecked(!(await tickBox.isChecked()));
      const why = dlg.locator("textarea:not([disabled]), input[type=text]:not([disabled])").first();
      if (await why.count()) await why.fill("qa retest QA-123 (Save path)");
    }
    const save = dlg.locator("[data-drawer-save]");
    const canSave = hasField && await save.count() > 0 && await save.isEnabled();
    if (canSave) {
      await save.click();
      await dlg.waitFor({ state: "detached", timeout: 15_000 }).catch(() => undefined);
      await page.waitForTimeout(800);
      const after = await focused(page);
      ok("QA-123 Save closes the details drawer and focus is back on its row's Details button (or the redrawn row's)", after === name, { after, name });
    } else ok("QA-123 Save path: an editable field to change", false, { hasField });
    await page.screenshot({ path: shot("qa123-after-save@1024.png") });
  }

  // QA-136: Reject, then Undo; the proposal is back and nothing was added to the library.
  {
    // Review 7242 N-2: the whole library_change table (id and status of every row), not a count of two statuses.
    const lib = () => sql(`select coalesce(string_agg(id::text || ':' || status, ',' order by id), '') from library_change`);
    const libBefore = lib();
    await as(page, AUTHOR, "/review/proposals");
    const openBtn = page.getByRole("button", { name: /^Open / }).first();
    const any = await openBtn.waitFor({ timeout: 20_000 }).then(() => true, () => false);
    if (any) {
      const countBefore = await page.getByRole("button", { name: /^Open / }).count();
      await openBtn.click();
      await page.locator("#proposal-reason").fill("qa retest QA-136");
      await page.getByRole("button", { name: "Reject", exact: true }).click();
      const bar = page.getByRole("status").filter({ hasText: /Undo \(/ }).first();
      await bar.waitFor({ timeout: 20_000 });
      const words = (await bar.innerText()).replace(/\s+/g, " ");
      ok("QA-136 the Reject notice says rejected and nothing added, never \"wait for a second person\"", /Rejected 1 proposal/.test(words) && /Nothing was added/.test(words) && !/second person/.test(words), words);
      await page.screenshot({ path: shot("qa136-reject@1024.png") });
      await bar.getByRole("button", { name: /Undo/ }).click();
      await page.waitForTimeout(2000);
      const countAfter = await page.getByRole("button", { name: /^Open / }).count();
      ok("QA-136 Undo puts the proposal back, and the library is unchanged", countAfter === countBefore && lib() === libBefore, { countBefore, countAfter });
    } else ok("QA-136 a proposal to reject (configured checkpoint)", false, "none listed");
  }
  await ctx.close();
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
