// AG18-CLOSEDa (R1.35; concept addendum screens/PF-10s/concept-addendum-ag18-closeda.md §4, §5): the import's Programs
// step, each rule with a pass and a fail. Part 1, in Node: the page's helpers (contract.ts) — a choice as a select value
// and back, "Map all selected to …" confirms, "Not this group" splits one name off, the footer's count, the map sent,
// the stale reason when only the programs changed. Part 2, in a browser on an isolated copy started with the check-only
// switch IMPORT_CHECK_TARGET=1 (scaffolding: "Sample matters (check)", the one target with a program field until
// AG18-CASE re-runs this check on the case target and removes the switch), with the Visitor visa released (Sample):
// keyboard only, File (the target chosen) → Columns → Programs (Exact and Near chips, "Not a case" + Confirm, "Map all
// selected to …", "Not this group", "Add a service") → the footer's count → Preview (BUILD-13's line and count) → Import;
// the next import from the same source gets the saved map back (banner, groups confirmed); "Add a service" absent without
// agent/prospect:edit; axe-core 0 serious or critical and no sideways scroll at 1024 and 1440. US$0, no model call.
//   zsh studio/tools/isolated.sh runtime_ag18ca 4751 start IMPORT_CHECK_TARGET=1 PLATFORM_IDENTITY=local && tsx studio/tests/check_ag18_closeda_browser.ts 4751 xr_studio_runtime_ag18ca
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { COPY, mapSelected, programsPayload, runBlocked, splitName, toOf, unconfirmedWords, valueOf, type Batch, type UiGroup } from "../web/src/modules/platform/import/contract.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const { ok, summary } = recorder();
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 0), DB = process.argv[3] ?? "";
const studio = join(import.meta.dirname, "..");

// ------------------------------------------------------------------------------------------------ part 1: the helpers
const G = (id: string, names: [string, number][], value = "", confirmed = false): UiGroup => ({ id, names: names.map(([name, rows]) => ({ name, rows })), suggestion: null, value, confirmed, fromSaved: false, gone: false, isNew: false });
const gs = [G("g1", [["Fed Skilled Worker", 2], ["FSW", 3]], "P:sample.a"), G("g2", [["Notary", 1]], "none", true), G("g3", [["Other", 4]])];
ok("AG18-CLOSEDa helpers pass: a choice and its select value round-trip (program, service, nothing)", valueOf(toOf("P:x.y")) === "P:x.y" && valueOf(toOf("S:abc")) === "S:abc" && toOf("none") === null && toOf("") === null);
ok("AG18-CLOSEDa helpers pass: the footer counts the groups not confirmed and their rows; one group reads \"its 1 row\"",
  unconfirmedWords(gs) === "2 programs not confirmed: their 9 rows will not be imported as cases." && unconfirmedWords([G("a", [["x", 1]])]) === "1 program not confirmed: its 1 row will not be imported as cases.");
const mapped = mapSelected(gs, new Set(["g1", "g3"]), "S:svc");
ok("AG18-CLOSEDa helpers pass: \"Map all selected to …\" sets and confirms only the selected groups", mapped[0].value === "S:svc" && mapped[0].confirmed && mapped[2].confirmed && mapped[1].value === "none" && unconfirmedWords(mapped) === "Every program is confirmed.");
ok("AG18-CLOSEDa helpers fail: \"Map all selected\" with nothing chosen confirms nothing", mapSelected(gs, new Set(["g3"]), "")[2].confirmed === false);
const split = splitName(gs, "g1", "FSW");
ok("AG18-CLOSEDa helpers pass/fail: \"Not this group\" takes one name into its own group, nothing chosen; a group of one name cannot be split",
  split.length === 4 && split[0].names.length === 1 && split[1].names[0].name === "FSW" && split[1].value === "" && !split[1].confirmed && splitName(gs, "g2", "Notary") === gs);
const sent = programsPayload(gs);
ok("AG18-CLOSEDa helpers pass/fail: the map sent: a chosen but unticked group is not confirmed; \"Not a case\" ticked is confirmed to nothing",
  JSON.stringify(sent.groups[0]) === JSON.stringify({ names: ["Fed Skilled Worker", "FSW"], to: { kind: "PROGRAM", key: "sample.a" }, confirmed: false }) && sent.groups[1].to === null && sent.groups[1].confirmed);
const b: Batch = { id: "b", target: "sample_matter_check", targetLabel: "Sample matters (check)", sourceName: "Old CRM", state: "DRY_RUN_READY", rows: 3, header: ["Ref", "Program"], sample: [], dryRunHash: "a".repeat(64), phase: "DRY_RUN",
  mapping: { columns: { Ref: "ref", Program: "program" }, declared: false, programs: { groups: [{ names: ["Notary"], to: null, confirmed: true }] } }, totals: { CREATE: 3, MERGE: 0, SKIP: 0, ERROR: 0 }, attestationNeeded: false, counts: { created: 0, merged: 0, skipped: 0, errors: 0 }, createdAt: "", finishedAt: null, programField: "program" };
ok("AG18-CLOSEDa helpers pass/fail: Import waits with \"The programs changed\" when only the map changed after the preview; the same map may run",
  runBlocked(b, { Ref: "ref", Program: "program" }, false, [G("g2", [["Notary", 1]], "none", true)]) === null && runBlocked(b, { Ref: "ref", Program: "program" }, false, [G("g2", [["Notary", 1]], "none", false)]) === COPY.staleProgram);

// ------------------------------------------------------------------------------------------------ part 2: the browser
if (!PORT || PORT === 4400 || !DB) { ok("AG18-CLOSEDa browser part: an isolated copy's port and database are given (never :4400)", false, { PORT, DB }); process.exit(summary() ? 1 : 0); }
const BASE = `http://localhost:${PORT}`, { sql: rawSql } = client(PORT, DB), sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
if (sql("select count(*) from config_release r join combination k on k.id = r.combination_id where k.combination_key = 'vv.single'") === "0") {
  const r = spawnSync(join(studio, "node_modules", ".bin", "tsx"), ["--tsconfig", join(studio, "api", "tsconfig.json"), join(studio, "tests", "runtime", "setup_visitor_visa.ts"), String(PORT), DB], { encoding: "utf8", timeout: 600_000, maxBuffer: 1 << 26 });
  ok("setup: the Visitor visa (Sample) released on this copy (setup_visitor_visa.ts)", r.status === 0, r.stderr?.slice(-300));
}
const browser = await chromium.launch(launchLib.chromiumOptions());
const errors: string[] = [];
const signIn = async (actor: string, width = 1440): Promise<Page> => {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: actor, secondStep: true }) });
  const token = ((await r.json()) as { token: string }).token;
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p;
};
const seen = (p: Page, sel: string, ms = 20_000) => p.locator(sel).first().waitFor({ timeout: ms }).then(() => true, () => false);
const focusedIs = (p: Page, sel: string) => p.evaluate((s) => document.activeElement?.matches(s) ?? false, sel);
const tabTo = async (p: Page, sel: string, max = 120) => { for (let i = 0; i < max; i++) { if (await focusedIs(p, sel)) return true; await p.keyboard.press("Tab"); } return focusedIs(p, sel); };
/** A closed select changed from the keyboard only (arrows; End for the last option). */
const choose = async (p: Page, want: (v: string, text: string) => boolean, max = 40) => {
  for (let i = 0; i < max; i++) {
    const cur = await p.evaluate(() => { const s = document.activeElement as HTMLSelectElement | null; return s?.tagName === "SELECT" ? { v: s.value, t: s.selectedOptions[0]?.text ?? "" } : null; });
    if (!cur) return false;
    if (want(cur.v, cur.t)) return true;
    await p.keyboard.press("ArrowDown");
  }
  return false;
};
const axe = async (p: Page, step: string, bad: string[]) => {
  await p.waitForTimeout(300);
  const v = (await new AxeBuilder({ page: p }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations;
  bad.push(...v.filter((x) => x.impact === "serious" || x.impact === "critical").map((x) => `${step}: ${x.id} ${x.nodes[0]?.target}`));
};
const fits = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const run = Date.now().toString(36).slice(-5);
const FILE = ["First name,Last name,Email,Program",
  `Client,K1,k1.${run}@client.test,Fed Skilled Worker`, `Client,K2,k2.${run}@client.test,FSW`, `Client,K3,k3.${run}@client.test,fsw `,
  `Client,K4,k4.${run}@client.test,Notary`, `Client,K5,k5.${run}@client.test,Visitor visa`, `Client,K6,k6.${run}@client.test,visitor VISA`].join("\r\n") + "\r\n";
const SOURCE = `Old CRM ${run}`;

/** File and Columns from the keyboard; ends on the Programs step. */
async function toPrograms(p: Page, source: string, file: string) {
  await p.goto(`${BASE}/platform/import/new`);
  await seen(p, "[data-target-choice]");
  const kTarget = await tabTo(p, "[data-target-choice]") && await choose(p, (_v, t) => t === "Sample matters (check)");
  const kSource = await tabTo(p, "[data-source]"); await p.keyboard.type(source);
  await p.locator("[data-file]").setInputFiles({ name: "m.csv", mimeType: "text/csv", buffer: Buffer.from(file) });   // a file picker is the system's dialog
  const kUp = await tabTo(p, "[data-upload]"); await p.keyboard.press("Enter");
  const onCols = await seen(p, '[data-step="columns"]', 30_000);
  let kAttest = true;
  if (await seen(p, "[data-attest-tick]", 4_000)) { kAttest = await tabTo(p, "[data-attest-tick]"); await p.keyboard.press("Space"); await p.locator("[data-attest]").waitFor({ state: "detached", timeout: 10_000 }); }
  const kNext = await tabTo(p, "[data-to-programs]"); await p.keyboard.press("Enter");
  const onProg = await seen(p, '[data-step="programs"]', 30_000) && await seen(p, "[data-group]");
  return { kTarget, kSource, kUp, onCols, kAttest, kNext, onProg };
}

try {
  // One service of the firm's own, made through the writer (a name to refuse twice below).
  const tok = ((await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: "user-R", secondStep: true }) })).json()) as { token: string }).token;
  const made = await fetch(`${BASE}/api/front-office/services`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${tok}` }, body: JSON.stringify({ label: `Sample service ${run}` }) });
  ok("setup: a firm service made through POST /api/front-office/services (201)", made.status === 201, made.status);
  const p = await signIn("user-R");
  const reach = await toPrograms(p, SOURCE, FILE);
  ok("AG18-CLOSEDa keyboard pass: File (the check-only target chosen from the keyboard), the source, Next, Next: programs — all by Tab and keys; the steps read File · Columns · Programs · Preview",
    Object.values(reach).every(Boolean) && (await p.locator('ol[aria-label="Steps"] li').allInnerTexts()).join("|") === "1. File|2. Columns|3. Programs|4. Preview", reach);
  const groupOf = (name: string) => p.locator(`[data-group="${name}"]`);
  const names = async (name: string) => (await groupOf(name).locator("li > span:first-child").allInnerTexts()).join("|");
  ok("AG18-CLOSEDa BR-1/BR-2 pass: 3 groups; \"Fed Skilled Worker\", \"FSW\", \"fsw\" one group (no program of that name: no chip); \"Visitor visa\" and \"visitor VISA\" one group, chip Exact",
    (await p.locator("[data-group]").count()) === 3 && await names("Fed Skilled Worker") === "Fed Skilled Worker|FSW|fsw" && await names("Visitor visa") === "Visitor visa|visitor VISA"
    && (await groupOf("Visitor visa").locator('[data-suggestion="EXACT"]').count()) === 1 && (await groupOf("Fed Skilled Worker").locator("[data-chip-none]").count()) === 1, [await names("Fed Skilled Worker"), await names("Visitor visa")]);
  const preselected = await groupOf("Visitor visa").locator("[data-import-program]").inputValue(), preConfirmed = await groupOf("Visitor visa").locator("[data-confirm]").isChecked();
  ok("AG18-CLOSEDa BR-3 fail: an Exact suggestion is pre-selected but never pre-confirmed; the footer counts 3 groups and 6 rows", preselected === "P:vv.single" && !preConfirmed && (await p.locator("[data-unconfirmed]").innerText()) === "3 programs not confirmed: their 6 rows will not be imported as cases.", { preselected, preConfirmed });
  const bad1440: string[] = []; await axe(p, "programs", bad1440);

  // "Not a case" for Notary + Confirm, from the keyboard.
  const kNotary = await tabTo(p, '[data-import-program="Notary"]'); await p.keyboard.press("End");
  const notCase = (await groupOf("Notary").locator("[data-import-program]").inputValue()) === "none";
  const kConfirm = await tabTo(p, '[data-confirm="Notary"]'); await p.keyboard.press("Space");
  // Confirm the Exact group.
  const kConfirmVv = await tabTo(p, '[data-confirm="Visitor visa"]'); await p.keyboard.press("Space");
  // Select the FSW group, "Map all selected to" the Visitor visa, Apply.
  const kPick = await tabTo(p, '[data-group="Fed Skilled Worker"] [data-pick]'); await p.keyboard.press("Space");
  const kMapAll = await tabTo(p, "[data-map-all-select]") && await choose(p, (v) => v === "P:vv.single");
  const kApply = await tabTo(p, "[data-map-all-apply]"); await p.keyboard.press("Enter");
  const fswMapped = (await groupOf("Fed Skilled Worker").locator("[data-import-program]").inputValue()) === "P:vv.single" && await groupOf("Fed Skilled Worker").locator("[data-confirm]").isChecked();
  ok("AG18-CLOSEDa keyboard pass: \"Not a case\" (End) + Confirm (Space), Confirm on the Exact group, a row selected and \"Map all selected to …\" + Apply (Enter) maps and confirms it",
    kNotary && notCase && kConfirm && kConfirmVv && kPick && kMapAll && kApply && fswMapped, { kNotary, notCase, kConfirm, kConfirmVv, kPick, kMapAll, kApply, fswMapped });
  ok("AG18-CLOSEDa pass: every group confirmed → the footer says so", (await p.locator("[data-unconfirmed]").innerText()) === "Every program is confirmed.");
  // "Not this group": fsw split off, unconfirmed.
  const kSplit = await tabTo(p, '[data-split="fsw"]'); await p.keyboard.press("Enter");
  const fswAlone = await seen(p, '[data-group="fsw"]', 5_000) && await names("Fed Skilled Worker") === "Fed Skilled Worker|FSW" && (await groupOf("fsw").locator("[data-import-program]").inputValue()) === "";
  ok("AG18-CLOSEDa fail (\"Not this group\"): fsw taken out by the keyboard becomes its own group, nothing chosen; the footer: \"1 program not confirmed: its 1 row …\"",
    kSplit && fswAlone && (await p.locator("[data-unconfirmed]").innerText()) === "1 program not confirmed: its 1 row will not be imported as cases.", { kSplit, fswAlone });
  // "Add a service" (Owner has agent/prospect:edit): for fsw, a new service, chosen for that group (not confirmed).
  const kAdd = await tabTo(p, '[data-group="fsw"] [data-add-service]'); await p.keyboard.press("Enter");
  const dialog = await seen(p, "[data-service-name]", 10_000);
  // A name the firm already has (its first service, in other letters).
  const have = `SAMPLE SERVICE ${run.toUpperCase()}`;
  await p.locator("[data-service-name]").focus(); await p.keyboard.type(have); await p.keyboard.press("Enter");
  const dupErr = await p.getByText("Your firm already has a service with this name.").first().waitFor({ timeout: 5_000 }).then(() => true, () => false);
  await p.keyboard.press("Control+A"); await p.keyboard.type(`Legacy matters ${run}`); await p.keyboard.press("Enter");
  await p.locator("[data-service-name]").waitFor({ state: "detached", timeout: 10_000 });
  const chosenSvc = await groupOf("fsw").locator("[data-import-program]").evaluate((s: HTMLSelectElement) => s.selectedOptions[0]?.text ?? "");
  ok("AG18-CLOSEDa BR-6 pass: \"Add a service\" from the keyboard: a name the firm has → refused in the field; a new one saved and chosen for that group, not confirmed",
    kAdd && dialog && dupErr && chosenSvc === `Legacy matters ${run}` && !(await groupOf("fsw").locator("[data-confirm]").isChecked()) && sql(`select count(*) from fo_service where label = 'Legacy matters ${run}'`) === "1", { kAdd, dialog, dupErr, chosenSvc });

  // Preview with fsw left unconfirmed: allowed (nothing refused), its row noted.
  const kPrev = await tabTo(p, "[data-preview]"); await p.keyboard.press("Enter");
  const onPrev = await seen(p, '[data-step="preview"]', 30_000) && await seen(p, "[data-row]");
  const count = onPrev ? (await p.locator("[data-no-program-count]").innerText()) : "";
  const r4 = onPrev ? await p.locator('[data-row="4"] [data-reason]').innerText() : "", r3 = onPrev ? await p.locator('[data-row="3"] [data-reason]').innerText() : "", r1 = onPrev ? await p.locator('[data-row="1"] [data-reason]').innerText() : "";
  ok("AG18-CLOSEDa BR-3/BR-5 pass: Preview with one group unconfirmed is not refused: rows 3 (fsw, unconfirmed) and 4 (Notary, not a case) read BUILD-13's line, counted 2; row 1 (mapped) does not",
    kPrev && onPrev && count.startsWith("2 rows: No program or service: not imported as a case") && r3 === "No program or service: not imported as a case" && r4 === r3 && r1 !== r3, { kPrev, onPrev, count, r1, r3, r4 });
  const curMapped = onPrev ? (await p.locator('ol[aria-label="Steps"] li[aria-current="step"]').allInnerTexts()).join("|") : "";
  ok("AG18-CLOSEDa pass (review r2 I2): the program column mapped: Preview is the current step, \"4. Preview\"", curMapped === "4. Preview", curMapped);
  await axe(p, "preview", bad1440);
  const kRun = await tabTo(p, "[data-run]"); await p.keyboard.press("Enter");
  const done = await seen(p, "[data-done]", 60_000);
  ok("AG18-CLOSEDa BR-5 pass: Import ran: all 6 clients made (the 2 rows without a case too); the 4 mapped rows each wrote the check-only matter line",
    kRun && done && sql(`select count(*) from fo_person where email like '%.${run}@client.test'`) === "6" && sql(`select count(*) from audit_event where action = 'platform.import.check_matter' and summary like 'Check only%' and detail->>'program' = 'PROGRAM:vv.single'`) === "4", { kRun, done });
  ok("AG18-CLOSEDa BR-5 fail: no matter line for the unconfirmed or not-a-case rows (4 lines, not 6)", sql("select count(*) from audit_event where action = 'platform.import.check_matter'") === "4");
  await p.context().close();

  // BR-7: the next import from the same source: the banner and the groups confirmed as saved; fsw comes back as its own group.
  const q = await signIn("user-R", 1024);
  const reach2 = await toPrograms(q, SOURCE, FILE.replace(/\.(\w{5})@/g, ".$1b@"));
  const banner = await seen(q, "[data-saved-programs]", 5_000);
  const vvBack = await q.locator('[data-group="Visitor visa"] [data-confirm]').isChecked(), fswBack = await q.locator('[data-group="Fed Skilled Worker"] [data-import-program]').inputValue();
  ok("AG18-CLOSEDa BR-7 pass: the next import from the same source opens with \"Programs from your last import from …\" and the groups confirmed as saved (the split kept)",
    Object.values(reach2).every(Boolean) && banner && (await q.locator("[data-saved-programs]").innerText()).includes(`Programs from your last import from ${SOURCE}.`) && vvBack && fswBack === "P:vv.single" && (await q.locator('[data-group="fsw"]').count()) === 1, { reach2, banner, vvBack, fswBack });
  const bad1024: string[] = []; await axe(q, "programs", bad1024);
  ok("AG18-CLOSEDa pass: axe-core: no serious or critical violation on Programs and Preview at 1440, nor on Programs at 1024; no sideways scroll at 1024",
    bad1440.length === 0 && bad1024.length === 0 && await fits(q), { bad1440, bad1024 });
  await q.context().close();

  // BR-6 fail: without agent/prospect:edit there is no "Add a service" (the person's keys stubbed: every Sample role has it).
  const n = await signIn("user-R");
  await n.route("**/api/platform/me", async (r) => { const res = await r.fetch(); const j = await res.json() as { keys: string[] }; await r.fulfill({ response: res, json: { ...j, keys: j.keys.filter((k) => k !== "agent/prospect:edit") } }); });
  const reach3 = await toPrograms(n, `No key ${run}`, FILE);
  ok("AG18-CLOSEDa BR-6 fail: without agent/prospect:edit the step shows no \"Add a service\"", reach3.onProg && (await n.locator("[data-add-service]").count()) === 0 && (await n.locator("[data-import-program]").count()) === 3, reach3);
  await n.context().close();

  // A target with a program field but no program column in the file (review r2 I2): three steps, Preview current.
  const u = await signIn("user-R");
  await u.goto(`${BASE}/platform/import/new`); await seen(u, "[data-target-choice]");
  await u.locator("[data-target-choice]").selectOption({ label: "Sample matters (check)" }); await u.locator("[data-source]").fill(`No program ${run}`);
  await u.locator("[data-file]").setInputFiles({ name: "u.csv", mimeType: "text/csv", buffer: Buffer.from(`First name,Last name,Email\r\nClient,U1,u1.${run}@client.test\r\n`) }); await u.locator("[data-upload]").click();
  await seen(u, '[data-step="columns"]', 30_000);
  if (await seen(u, "[data-attest-tick]", 4_000)) { await u.locator("[data-attest-tick]").check(); await u.locator("[data-attest]").waitFor({ state: "detached", timeout: 10_000 }); }
  const uNoProg = (await u.locator("[data-to-programs]").count()) === 0;
  await u.locator("[data-preview]").click();
  const uPrev = await seen(u, '[data-step="preview"]', 30_000);
  const uCur = uPrev ? (await u.locator('ol[aria-label="Steps"] li[aria-current="step"]').allInnerTexts()).join("|") : "";
  ok("AG18-CLOSEDa fail (review r2 I2): a program field but no program column mapped: no Programs step, and Preview is the current step, \"3. Preview\"", uNoProg && uPrev && uCur === "3. Preview", { uNoProg, uPrev, uCur });
  await u.context().close();

  // People keeps its three steps (no program field).
  const o = await signIn("user-R");
  await o.goto(`${BASE}/platform/import/new`); await seen(o, "[data-target-choice]");
  await o.locator("[data-target-choice]").selectOption("person"); await o.locator("[data-source]").fill(`People ${run}`);
  await o.locator("[data-file]").setInputFiles({ name: "p.csv", mimeType: "text/csv", buffer: Buffer.from(`Email,First name\r\npp.${run}@client.test,Pp\r\n`) }); await o.locator("[data-upload]").click();
  await seen(o, '[data-step="columns"]', 30_000);
  ok("AG18-CLOSEDa fail: People has no program field: three steps and Preview straight from Columns (no Programs step)",
    (await o.locator('ol[aria-label="Steps"] li').allInnerTexts()).join("|") === "1. File|2. Columns|3. Preview" && (await o.locator("[data-to-programs]").count()) === 0 && (await o.locator("[data-preview]").count()) === 1);
  await o.context().close();
  ok("AG18-CLOSEDa: no page error", errors.length === 0, errors.slice(0, 3));
} catch (e) {
  ok("AG18-CLOSEDa: the check ran to its end", false, String((e as Error).stack ?? e).slice(0, 600));
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
