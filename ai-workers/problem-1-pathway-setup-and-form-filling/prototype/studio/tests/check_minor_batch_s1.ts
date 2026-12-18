// MINOR-BATCH-S1 (screens minor batch, 13 Dec): QA-118, QA-123, QA-136, QA-140, QA-141, QA-147, QA-158. Each line names
// its finding and fails on main e57e8e959 (before the fix); QA-142 is closed by its proof line (passes on main too).
//   QA-147 C1.5: a line's "only if" typed as "if using …" reads "only if using …" in Copy/Remove, never "only if if".
//   QA-141 C5.1: Review and release says a new library item waits for a second person, and Approve is off, before the refusal.
//   QA-142 C5.3 (proof, already fixed): To review names a new document type "the new document type", not "the new field".
//   QA-136 C3.2: Reject on Proposals says "Rejected 1 proposal" and never that a new library item waits for a second person.
//   QA-140 C6.1: Open a case names a release "Release N", the studio's words (as the case page does), not the combination's version.
//   QA-158 C5.6: a Demo release is marked in Open a case (API and dialog) and on the case page.
//   QA-123 C4.2: closing a Questionnaires details drawer (Escape, Cancel) returns focus to the button that opened it.
//   QA-118 C1.8: Line drawer › Copies: typing 3 and pressing Enter saves it to the draft and closes the drawer; Enter in
//     the Sources panel opened over the drawer saves nothing (review I-1, break B1).
//   Review I-2: a returned library item is named "returned", never "waits for a second person".
// US$0, configured checkpoint, live AI off. Never the demo.
//   zsh studio/tools/isolated.sh screens_mb1 4441 start && tsx studio/tests/check_minor_batch_s1.ts 4441 xr_studio_screens_mb1
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2]), DB = process.argv[3] ?? "";
if (!PORT || PORT === 4400 || !/^xr_studio_(?!demo)[a-z0-9_]+$/.test(DB)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, AUTHOR = "user-A", APPROVER = "user-B", OFFICER = "user-O";
const { ok, summary } = recorder();
// Review N-2: screenshots go to the studio's own var/, wherever the check is run from.
const shot = (name: string) => fileURLToPath(new URL(`../var/${name}`, import.meta.url));
const { call, sql } = client(PORT, DB);

const has = sql(`select count(*) from config_release r join combination c on c.id=r.combination_id where c.combination_key='vv.single'`) !== "0";
const loaded = has ? { status: 200 } : await call("POST", "/demo/load", { sample: "configured" }, AUTHOR);
if (loaded.status >= 300) { ok("the configured checkpoint loads", false, loaded); process.exit(summary() ? 1 : 0); }
const idOf = (key: string) => sql(`select id from combination where combination_key='${key}'`);
// Two released combinations that both file IMM 5476 only if a condition holds (the configured checkpoint).
// Never the combination QA-141 submits below (its ids differ per load): a change there would need the expert's sign-off first.
const ee = sql(`select combination_id from library_change where kind='document_type' and action='ADD' and key='provincial_nomination_certificate'`);
const both = sql(`select string_agg(combination_id::text, ',' order by combination_id) from (select distinct combination_id from combination_form where lineage_key='IMM 5476' and status='PUBLISHED' and attach_mode='ANSWER_CONDITIONAL' and combination_id<>'${ee}' limit 2) x`).split(",");

// ---------------------------------------------------------------- QA-147 (API)
{
  const [a, b] = both;
  const set = await call("PATCH", `/combinations/${a}/forms/${encodeURIComponent("IMM 5476")}`, { attachMode: "ANSWER_CONDITIONAL", conditionPlain: "if using an authorized representative" }, AUTHOR);
  const pv = await call("POST", "/lines/bulk/preview", { line: { combinationId: a, kind: "form", key: "IMM 5476" }, op: "remove", combinationIds: [b] }, AUTHOR);
  const words: string = pv.body?.line?.words ?? pv.body?.source?.words ?? JSON.stringify(pv.body);
  ok("QA-147 the line's \"if …\" reads \"only if using an authorized representative\", never \"only if if\"", set.status < 300 && pv.status === 200 && /only if using an authorized representative/.test(words) && !/only if if/i.test(JSON.stringify(pv.body)), { set: set.status, words });
  const set2 = await call("PATCH", `/combinations/${a}/forms/${encodeURIComponent("IMM 5476")}`, { attachMode: "ANSWER_CONDITIONAL", conditionPlain: "When the client appoints a representative" }, AUTHOR);
  const pv2 = await call("POST", "/lines/bulk/preview", { line: { combinationId: a, kind: "form", key: "IMM 5476" }, op: "remove", combinationIds: [b] }, AUTHOR);
  ok("QA-147 a condition starting \"When …\" reads \"only if the client appoints …\"", set2.status < 300 && /only if the client appoints a representative/.test(JSON.stringify(pv2.body)), JSON.stringify(pv2.body).slice(0, 300));
}

// ---------------------------------------------------------------- QA-141, QA-142 (API)
// A new document type waiting for a second person: the checkpoint's accepted one, put back to waiting (as if its
// second person had not decided yet), on a combination whose draft uses it.
sql(`update library_change set status='WAITING', decided_by=null, decided_at=null, released_in=null where kind='document_type' and action='ADD' and key='provincial_nomination_certificate'`);
{
  const q = await call("GET", "/review-queue", undefined, APPROVER);
  const row = (q.body?.items ?? []).find((i: { title?: string; kind?: string }) => i.kind === "library_change" && /Provincial nomination certificate/.test(i.title ?? ""));
  ok("QA-142 (proof, closed) To review: the new document type's row says \"Approve or return the new document type\"", row?.next?.label === "Approve or return the new document type", row?.next);
  const line = sql(`select lineage_key from combination_form where combination_id='${ee}' and status='PUBLISHED' and lineage_key<>'IMM 5476' order by lineage_key limit 1`);
  const patched = await call("PATCH", `/combinations/${ee}/forms/${encodeURIComponent(line)}`, { copies: 2 }, AUTHOR);
  const sub = await call("POST", `/combinations/${ee}/submit`, { note: "QA-141 check" }, AUTHOR);
  const view = await call("GET", `/combinations/${ee}`, undefined, APPROVER);
  const waits: string | null = view.body?.draft?.waiting_library ?? null;
  ok("QA-141 API: the combination's draft says the release waits for a second person on To review", patched.status < 300 && sub.status < 300 && /Provincial nomination certificate/.test(waits ?? "") && /second person on To review/.test(waits ?? ""), { patched: patched.status, sub: sub.status, waits });
  const refused = await call("POST", `/combinations/${ee}/approve`, undefined, APPROVER);
  ok("QA-141 the release itself is still refused, in the same words", refused.status === 409 && /Provincial nomination certificate/.test(refused.body?.detail ?? ""), refused.body?.detail);
}

// ---------------------------------------------------------------- QA-140, QA-158 (API)
const openable = await call("GET", "/runtime/openable", undefined, OFFICER);
const rows: { combination_id: string; version: number; label?: string; demo?: boolean }[] = Array.isArray(openable.body) ? openable.body : [];
const vv = rows.find((r) => r.combination_id === idOf("vv.single"));
const pack = sql(`select coalesce(p.version, r.version) from config_release r left join pack_version p on p.id=r.pack_version_id where r.combination_id='${vv?.combination_id}' order by r.version desc limit 1`);
ok("QA-140 API: Open a case names each release \"Release N\", the studio's pack number", !!vv && vv.label === `Release ${pack}` && rows.every((r) => /^Release \d+$/.test(r.label ?? "")), { vv, pack });
ok("QA-158 API: a Demo release is marked in Open a case's list", !!vv && vv.demo === true, vv);
const opened = await call("POST", "/runtime/cases", { combinationId: vv?.combination_id, clientActor: "user-P", principal: { displayName: `Sample Client MB1 ${Date.now() % 100000}` }, representative: "user-R", caseOfficers: [OFFICER] }, OFFICER);
const caseId: string = opened.body?.id ?? "";
const got = await call("GET", `/runtime/cases/${caseId}`, undefined, OFFICER);
ok("QA-158 API: the case's release is marked a Demo release", opened.status < 300 && got.body?.release?.demo === true, { opened: opened.status, release: got.body?.release });

// ---------------------------------------------------------------- browser
const as = async (page: Page, actor: string, path: string) => { await page.goto(BASE); await page.evaluate((a) => localStorage.setItem("xr-actor", a), actor); await page.goto(`${BASE}${path}`); };
const focused = (page: Page) => page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return a && a !== document.body ? (a.getAttribute("aria-label") ?? a.innerText ?? a.tagName).slice(0, 80) : "BODY"; });
// QA-123: the shared panel gives focus back one task after its content leaves the page (Radix FocusScope returns it in a
// setTimeout(0) after unmount, then onCloseAutoFocus picks the opener). Read right at "detached", focus is still on BODY
// (measured in the page: atDetach=BODY, 50 ms later the opener). So wait up to 5 s for the focus to arrive, then read it:
// a page that never gives focus back still reads BODY and fails.
const focusedOnceBack = async (page: Page, want: string | null) => { await page.waitForFunction((w) => { const a = document.activeElement as HTMLElement | null; return !!a && a !== document.body && (a.getAttribute("aria-label") ?? a.innerText ?? a.tagName).slice(0, 80) === w; }, want, { timeout: 5_000 }).catch(() => undefined); return focused(page); };
const browser = await chromium.launch(launchLib.chromiumOptions());
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await ctx.newPage();

  // QA-141: Review and release, as the approver.
  await as(page, APPROVER, `/c/${ee}/review`);
  const approve = page.getByRole("button", { name: /Approve and release/ });
  await approve.waitFor({ timeout: 30_000 });
  const note = page.locator("[data-waiting-library]");
  const shown = await note.waitFor({ timeout: 10_000 }).then(() => true, () => false);
  ok("QA-141 Review and release: the approver reads that release waits for a second person, before pressing Approve", shown && /Provincial nomination certificate/.test(await note.innerText()) && await approve.isDisabled(), { shown, disabled: await approve.isDisabled() });
  await page.screenshot({ path: shot("mb1-qa141-review-1440.png"), fullPage: true }).catch(() => undefined);
  sql(`update library_change set status='RETURNED', decided_by='user-B', decision_note='QA-141 check' where kind='document_type' and action='ADD' and key='provincial_nomination_certificate'`);
  await page.reload();
  await note.waitFor({ timeout: 30_000 });
  const ret = (await note.innerText()).replace(/\s+/g, " ");
  ok("Review I-2: a returned item is named returned to the author, and nothing says it waits for a second person", /returned to the author/.test(ret) && !/wait(s|ing)? for a second person/.test(ret) && !/waits for a second person/.test(await approve.getAttribute("title") ?? ""), ret);
  sql(`update library_change set status='WAITING', decided_by=null, decision_note=null where kind='document_type' and action='ADD' and key='provincial_nomination_certificate'`);

  // QA-136: Reject one proposal on To review › Proposals.
  await as(page, AUTHOR, "/review/proposals");
  const openBtn = page.getByRole("button", { name: /^Open / }).first();
  await openBtn.waitFor({ timeout: 30_000 });
  await openBtn.click();
  await page.locator("#proposal-reason").fill("Not needed for this check (QA-136).");
  await page.getByRole("button", { name: "Reject", exact: true }).click();
  const bar = page.getByRole("status").filter({ hasText: /Undo \(/ }).first();
  await bar.waitFor({ timeout: 20_000 });
  const words = (await bar.innerText()).replace(/\s+/g, " ");
  ok("QA-136 after Reject the notice says \"Rejected 1 proposal\" and never that a new library item waits for a second person", /Rejected 1 proposal/.test(words) && !/wait(s)? for a second person/.test(words), words);

  // QA-140, QA-158: Open a case, as the officer; then the case page.
  await as(page, OFFICER, "/cases");
  await page.getByRole("button", { name: "Open a case" }).click();
  const select = page.getByLabel("Program", { exact: true });
  await select.waitFor({ timeout: 20_000 });
  await select.selectOption(vv?.combination_id ?? "");
  const option = (await select.locator("option:checked").innerText()).trim();
  const demoMark = await page.locator("[data-open-case-demo]").count();
  ok("QA-140 Open a case: the release reads \"Release N\" (the studio's number), not the combination's version", option.includes(`Release ${pack}`) && !/release \d/.test(option), option);
  ok("QA-158 Open a case: the chosen Demo release carries the Demo release mark", demoMark === 1 && /Demo release/.test(option), { option, demoMark });
  await page.screenshot({ path: shot("mb1-qa158-open-case-1440.png") }).catch(() => undefined);
  await page.keyboard.press("Escape");
  await page.goto(`${BASE}/cases/${caseId}`);
  await page.locator("[data-case-release]").first().waitFor({ state: "attached", timeout: 30_000 });
  // Review N-1: the release sits in the case's Details; opened, the mark is seen beside it.
  // The page settles first (a late refetch can redraw Details): then open it once, and wait for the mark to show.
  await page.waitForLoadState("networkidle");
  if ((await page.locator("[data-case-details]").first().getAttribute("data-case-details")) !== "open") await page.locator("[data-case-details] summary").first().click();
  await page.locator("[data-case-details]").first().and(page.locator('[data-case-details="open"]')).waitFor({ timeout: 15_000 });
  const mark = page.locator("[data-case-demo-release]").first();
  const seen = await mark.waitFor({ state: "visible", timeout: 15_000 }).then(() => true, () => false);
  ok("QA-158 the case page marks its Demo release beside the release, visible in Details", seen && /Demo release/.test(await mark.innerText()), await page.locator("[data-case-release]").first().innerText());

  // QA-123: a Questionnaires details drawer gives focus back to its opener on Escape and on Cancel.
  await as(page, AUTHOR, `/c/${idOf("vv.single")}/questionnaires`);
  const detail = page.getByRole("button", { name: /^Details of: / }).first();
  await detail.waitFor({ timeout: 30_000 });
  const name = await detail.getAttribute("aria-label");
  await page.waitForLoadState("networkidle");
  await detail.focus(); await page.keyboard.press("Enter");
  await page.getByRole("dialog").waitFor({ timeout: 15_000 });
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached", timeout: 15_000 });
  const afterEsc = await focusedOnceBack(page, name);
  ok("QA-123 Escape closes the details drawer and focus is back on the button that opened it", afterEsc === name, { afterEsc, name });
  // A refetch after the first close can redraw the drawer while it opens: let the page settle before the second opening.
  await page.waitForLoadState("networkidle");
  await detail.focus(); await page.keyboard.press("Enter");
  await page.getByRole("dialog").waitFor({ timeout: 15_000 });
  await page.waitForLoadState("networkidle");
  const cancel = page.getByRole("dialog").getByRole("button", { name: /^(Cancel|Close)$/ }).last();
  await cancel.click();
  await page.getByRole("dialog").waitFor({ state: "detached", timeout: 15_000 });
  const afterCancel = await focusedOnceBack(page, name);
  ok("QA-123 Cancel (or Close) closes it and focus is back on the opener", afterCancel === name, { afterCancel, name });

  // QA-118: Line drawer › Copies, Enter saves to the draft.
  const vvId = idOf("vv.single");
  const code = sql(`select f.lineage_key from combination_form f join gov_form_def g on g.id=f.gov_form_def_id where f.combination_id='${vvId}' and f.status in ('PUBLISHED','DRAFT') and g.form_kind<>'document' order by f.lineage_key limit 1`);
  await as(page, AUTHOR, `/c/${vvId}/forms`);
  const change = page.getByRole("button", { name: `Change ${code}`, exact: true });
  await change.waitFor({ timeout: 30_000 });
  await change.click();
  const copies = page.getByRole("dialog").getByLabel("Copies");
  await copies.waitFor({ timeout: 15_000 });
  await copies.fill("3"); await copies.press("Enter");
  const closed = await page.getByRole("dialog").waitFor({ state: "detached", timeout: 15_000 }).then(() => true, () => false);
  const stored = sql(`select copies from combination_form where combination_id='${vvId}' and lineage_key='${code}' order by version desc limit 1`);
  ok("QA-118 typing 3 in Copies and pressing Enter saves it to the draft and closes the drawer", closed && stored === "3", { code, closed, stored });
  const afterSave = await focusedOnceBack(page, `Change ${code}`);
  ok("QA-123 (same fix) after the save the focus is back on the line's Change button", afterSave === `Change ${code}`, afterSave);

  // Review I-1 / break B1: Enter typed in the Sources panel opened over the line drawer never saves the line.
  const aged = await call("PATCH", `/combinations/${vvId}/forms/${encodeURIComponent(code)}`, { minAge: 18 }, AUTHOR);
  const versions = () => sql(`select count(*) from combination_form where combination_id='${vvId}' and lineage_key='${code}'`);
  await page.reload();
  await change.waitFor({ timeout: 30_000 }); await change.click();
  const src = page.getByRole("dialog").getByRole("button", { name: /^Source of / }).first();
  await src.waitFor({ timeout: 15_000 }); await src.click();
  await page.waitForFunction(() => document.querySelectorAll('[role="dialog"]').length >= 2, undefined, { timeout: 15_000 });
  const inner = page.getByRole("dialog").last().locator('input:not([type="radio"]):not([type="checkbox"]):not([type="hidden"]):not([disabled])').first();
  await inner.waitFor({ timeout: 15_000 });
  const before = versions();
  await inner.fill("https://www.canada.ca/check"); await inner.press("Enter");
  await page.waitForTimeout(1500);
  // A modal over a modal hides the one below from the accessibility tree, so both are counted in the page itself.
  const dialogs = await page.locator('[role="dialog"]').count();
  const kept = await inner.inputValue().catch(() => "");
  ok("Review I-1: Enter in the Sources panel over the line drawer sends no save of the line and keeps the line drawer open", aged.status < 300 && versions() === before && dialogs === 2 && kept === "https://www.canada.ca/check", { aged: aged.status, before, after: versions(), dialogs, kept });
  await ctx.close();
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
