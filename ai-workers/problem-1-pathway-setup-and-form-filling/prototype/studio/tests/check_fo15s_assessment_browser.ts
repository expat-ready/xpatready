// FO-15s (concept product/screens/FO-15s/concept.md BR-1..BR-10, challenge B1, M1-M5; R1.106, R1.107): the Assessment
// panel on a lead and a prospect, and the badge on the board and the List, in a real browser against FO-15b's real routes
// on an isolated copy. Programs: two provincial streams (Ontario, British Columbia) loaded by j_107's loader, cited rules,
// no score grids (AS-1c is not released); the score table is walked once on a Sample grid put into the history answer at
// the browser's edge (Playwright route, scaffolding until AS-1c's grids, concept §6 J6). Each rule a pass and a fail:
//   J1 two programs, the facts filled from the stream's eligible profile → two cards, cited rules, the disclaimer in each
//      with no close control | Run with no program → "Choose at least one program.", nothing run;
//   J2 an empty fact is named and its link focuses its field | no link on the card whose facts are all answered;
//   J3 override with no reason refused at the field, nothing stored | with a reason: the consultant's word, the engine's beside;
//   J4 the Owner sees Override and Mark reviewed | a Case Officer (run, view) sees neither;
//   J5 the board card and the List row show the badge word, no digit in it | a role without the view key gets no badge;
//   J6 the score table: factor, points, maximum, "—" for a missing point, the total | never "0" for a missing point;
//   J7 a run again without a reason is refused at Reason | with one, a RERUN line with its reason in History.
// Then mouse and keyboard walks at 1024 and 1440, axe-core (WCAG 2.2 AA) on every state, no sideways scroll at 375,
// 1024 and 1440, screenshots. Values are never written here: each comes from the stream's file (AGENTS rule 4). US$0.
//   zsh studio/tools/isolated.sh screens_fo15s 4561 start PLATFORM_IDENTITY=local && tsx studio/tests/check_fo15s_assessment_browser.ts 4561 xr_studio_screens_fo15s
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Locator, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { platformAuditWorkspaceId } from "../api/src/platform/audit/audit-event.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { EVERYONE_SEES_ALL, writeSetting } from "../api/src/platform/settings.ts";
import { client, recorder } from "./runtime/api.ts";
import { loadStream, STREAMS_DIR, streamFiles, type StreamFile } from "./runtime/setup_provincial_streams.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { repoPath } from "../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4561), DBNAME = process.argv[3] ?? "xr_studio_screens_fo15s";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = repoPath("product", "screens", "FO-15s", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { call, sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });

// --------------------------------------------------------------------------------------------- setup
const six = await fetch(`${BASE}/api/demo/reset-to-six`, { method: "POST", headers: { "content-type": "application/json", "x-actor": "user-A" }, body: JSON.stringify({ confirm: "RESET" }) });
await seedSampleFirms(db); await seedSampleFirmsFrontOffice(db);
const files = new Map(streamFiles(["on", "bc"]).map(({ name, file }) => [name, file]));
for (const [name, file] of files) { const r = await loadStream(call, rawSql, file); ok(`setup: ${name} (${file.label}) loaded and released through the routes`, !r.problems.length, r.problems); }
ok("setup: Demo › Reset to the six, the Sample firms", six.status < 300, six.status);
const ON = JSON.parse(readFileSync(join(STREAMS_DIR, "on.json"), "utf8")) as StreamFile & { profiles: { eligible: { role: string; known: Record<string, unknown> }[] } };
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: true, by: "seed:FO-15s-test", workspaceId: await platformAuditWorkspaceId(db), reason: "FO-15s test" });
const staffOf = (actor: string) => { const [id, email] = sql(`select id || '|' || email from platform_staff where actor_id = '${actor}'`).split("|"); return { id, email }; };
const R = staffOf("user-R"), O = staffOf("user-O");   // Owner: every assessment key; Case Officer: run and view only (PF-3's seed)
const addStaff = (tag: string, role: string) => { const email = `fo15s-${tag}-${run}@sample-firm.example.com`;
  const id = sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, updated_at) values (gen_random_uuid(), '${A}', '${email}', 'Sample ${tag} ${run}', 'fo15s-${tag}-${run}', now()) returning id`);
  sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${A}', '${id}', '${role}', 'seed:FO-15s-test')`); return { id, email }; };
const BF = addStaff("billing", "BILLING_FINANCE");
const BF_VIEW = sql(`select count(*) from platform_role_permission where role = 'BILLING_FINANCE' and permission_key = 'agent/assessment:view'`) !== "0";
let n = 0;
const lead = (tag: string) => { const pid = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Client ${tag}${run}', 'Sample', 'fo15s-${tag.toLowerCase()}-${run}-${n++}@example.com', 'test', now()) returning id`);
  const lid = sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, created_by, updated_at) values (gen_random_uuid(), '${A}', '${pid}', 'MANUAL', 'WEBSITE', '${R.id}', 'test', now()) returning id`); return { pid, lid }; };
const runs = (pid: string) => Number(sql(`select count(*) from fo_assessment where person_id = '${pid}'`));
async function signIn(email: string): Promise<string> {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string }; if (b.token) return b.token;
  console.error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`); process.exit(2);
}
const tok = { R: await signIn(R.email), O: await signIn(O.email), BF: await signIn(BF.email) };
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
async function pageAs(t: string, width = 1440): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }), p = await ctx.newPage();
  await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), t);
  p.on("pageerror", (e) => errors.push(String(e))); return p;
}
const panel = (p: Page) => p.locator("[data-assessment-panel]");
const sheet = (p: Page) => p.getByRole("dialog", { name: "Assess" });
const card = (p: Page, prefix: string) => panel(p).locator(`[data-assessment-card^="${prefix}"]`);
const openLead = async (p: Page, lid: string) => { await p.goto(`${BASE}/front-office/leads/${lid}`); await panel(p).waitFor({ timeout: 30_000 }); await panel(p).locator("[data-loading]").waitFor({ state: "detached", timeout: 15_000 }); };
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
const axe = async (p: Page, where: string) => { const r = await new AxeBuilder({ page: p }).withTags(TAGS).include("[data-assessment-panel], [role=dialog], [data-card], [data-prospect-row]").analyze(); const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`FO-15s axe-core (WCAG 2.2 AA): no serious or critical finding — ${where}`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(" ")).join(", ")}`)); };
/** Answers one fact as a person would: its select or its box. */
async function answer(scope: Locator, role: string, key: string, value: unknown) {
  const el = scope.locator(`[id="fo15s-fact-${role}-${key.replace(/[^a-z0-9_]/gi, "-")}"]`);
  if (!(await el.count())) return;
  if ((await el.evaluate((e) => e.tagName)) === "SELECT") await el.selectOption(value === true ? "yes" : value === false ? "no" : String(value));
  else await el.fill(String(value));
}
const program = (p: Page, prefix: string) => sheet(p).locator(`[data-program^="${prefix}"]`);
const runButton = (p: Page) => sheet(p).getByRole("button", { name: "Run", exact: true });

try {
  // ------------------------------------------------------------------------------------- J1: two programs, the cards
  const P1 = lead("J");
  const r = await pageAs(tok.R);
  await openLead(r, P1.lid);
  ok("FO-15s empty state: \"Not assessed yet.\" before any run", await panel(r).locator("[data-assess-empty]").isVisible());
  await axe(r, "the lead page, not assessed"); await shot(r, "empty-1440");
  await panel(r).getByRole("button", { name: "Assess", exact: true }).click(); await sheet(r).waitFor();
  await program(r, "Ontario").waitFor({ timeout: 15_000 });
  await runButton(r).click();
  await sheet(r).getByText("Choose at least one program.").waitFor({ timeout: 5_000 });
  ok("FO-15s J1 fail: Run with no program chosen says \"Choose at least one program.\" and runs nothing", runs(P1.pid) === 0);
  await program(r, "Ontario").check(); await program(r, "British Columbia").check();
  await sheet(r).locator("[data-facts-role=principal]").waitFor({ timeout: 15_000 });
  ok("FO-15s M5: each question says which program asks it", (await sheet(r).getByText("Asked for: Ontario", { exact: false }).count()) > 0);
  for (const pr of ON.profiles.eligible) for (const [k, v] of Object.entries(pr.known)) await answer(sheet(r), pr.role, k, v);
  await axe(r, "the Assess panel, filled"); await shot(r, "assess-1440");
  await runButton(r).click();
  await sheet(r).waitFor({ state: "detached", timeout: 30_000 });
  await card(r, "Ontario").waitFor({ timeout: 15_000 }); await card(r, "British Columbia").waitFor({ timeout: 15_000 });
  const onCard = card(r, "Ontario"), bcCard = card(r, "British Columbia");
  await onCard.locator("[data-rules] summary").click();
  ok("FO-15s J1 pass: two programs give two cards; Ontario's eligible answers give Qualifies (P-236), every rule met with its official page and read date",
    runs(P1.pid) === 2 && (await onCard.locator("[data-outcome]").getAttribute("data-outcome")) === "LIKELY_ELIGIBLE"
    && (await onCard.locator("[data-rule]").count()) > 0 && (await onCard.locator("[data-rule]").filter({ hasText: "Not met" }).count()) === 0
    && (await onCard.locator("[data-rule] a[href^='https://']").count()) === (await onCard.locator("[data-rule]").count()) && /\(read \d{4}-\d{2}-\d{2}\)/.test(await onCard.locator("[data-rule]").first().innerText()),
  { runs: runs(P1.pid), on: await onCard.innerText().catch(() => "") });
  const disclaimers = await panel(r).locator("[data-assessment-card] [data-disclaimer]").count();
  ok("FO-15s J1 pass (BR-5): the disclaimer is inside every card, labelled Sample wording, with no close control",
    disclaimers === 2 && (await panel(r).locator("[data-disclaimer] button").count()) === 0 && (await onCard.locator("[data-disclaimer]").innerText()).includes("Sample wording"), disclaimers);
  ok("FO-15s BR-4: the card names the release and the day of the run (rules as of)", /Release \d+ · rules as of the run on/.test(await onCard.locator("[data-rules-as-of]").innerText()));
  ok("FO-15s BR-9: the panel's badge is the roll-up word, no digit", /^(Qualifies|Can't tell yet|Does not qualify)$/.test((await panel(r).locator("[data-assessment-badge]").first().innerText()).trim()));
  await axe(r, "two result cards"); await shot(r, "cards-1440");
  // Review I1 (M1): the current runs come whole, whatever page History is on.
  const h1 = await (await fetch(`${BASE}/api/front-office/people/${P1.pid}/assessment/history?limit=1`, { headers: { authorization: `Bearer ${tok.R}` } })).json() as { current: unknown[]; items: unknown[] };
  ok("FO-15s M1: history with a page of one still returns both programs' current runs in `current` (the cards read it)", h1.current.length === 2 && h1.items.length === 1, { current: h1.current.length, items: h1.items.length });

  // ------------------------------------------------------------------------------------- J2: the missing fact's link
  const links = bcCard.locator("[data-missing-link]");
  ok("FO-15s J2 fail: no missing link on Ontario's card, whose facts are all answered", (await onCard.locator("[data-missing-link]").count()) === 0);
  ok("FO-15s J2 pass: British Columbia's card names its missing answers as links", (await links.count()) > 0, await bcCard.innerText());
  const key = await links.first().getAttribute("data-missing-link");
  await links.first().click(); await sheet(r).waitFor();
  const want = `fo15s-fact-principal-${(key ?? "").replace(/[^a-z0-9_]/gi, "-")}`;
  let focusedId = "";
  for (const until = Date.now() + 10_000; focusedId !== want && Date.now() < until; await r.waitForTimeout(100)) focusedId = await r.evaluate(() => document.activeElement?.id ?? "");
  ok("FO-15s J2 pass: the link opens Assess with British Columbia chosen and focuses that fact's field", focusedId === want && await program(r, "British Columbia").isChecked(), { focusedId, want });
  await sheet(r).getByRole("button", { name: "Cancel" }).click(); await sheet(r).waitFor({ state: "detached" });

  // ------------------------------------------------------------------------------------- J7: run again needs a reason
  await panel(r).getByRole("button", { name: "Assess", exact: true }).click(); await sheet(r).waitFor();
  await program(r, "Ontario").check();
  await sheet(r).locator("[data-assess-reason]").waitFor({ timeout: 15_000 });
  await runButton(r).click();
  await sheet(r).getByText("Say why this program is run again", { exact: false }).waitFor({ timeout: 10_000 });
  ok("FO-15s J7 fail: running a program again with no reason is refused at Reason, nothing run",
    (await sheet(r).locator("[data-assess-reason]").getAttribute("aria-invalid")) === "true" && runs(P1.pid) === 2);
  await sheet(r).locator("[data-assess-reason]").fill("Sample: the client sent a newer language result");
  await runButton(r).click(); await sheet(r).waitFor({ state: "detached", timeout: 30_000 });
  await panel(r).locator("[data-history] summary").click();
  await panel(r).locator("[data-history-run=RERUN]").first().waitFor({ timeout: 15_000 });
  ok("FO-15s J7 pass: with a reason, the run is stored and History shows it as run again with its reason",
    runs(P1.pid) === 3 && (await panel(r).locator("[data-history-run=RERUN]").first().innerText()).includes("Why: Sample: the client sent a newer language result"));

  // ------------------------------------------------------------------------------------- J3: override needs a reason
  const overrides = () => Number(sql(`select count(*) from fo_assessment_override o join fo_assessment a on a.id = o.assessment_id where a.person_id = '${P1.pid}'`));
  await card(r, "Ontario").getByRole("button", { name: "Override" }).click();
  const ov = r.getByRole("dialog", { name: "Override the outcome" }); await ov.waitFor();
  await ov.getByLabel("Outcome").selectOption("NOT_ELIGIBLE");
  await ov.getByRole("button", { name: "Override", exact: true }).click();
  const reasonBox = ov.locator("[data-override-reason]");
  await ov.getByText("Give the reason", { exact: false }).waitFor({ timeout: 10_000 });
  ok("FO-15s J3 fail: an override with no reason is refused at the Reason field, nothing stored", (await reasonBox.getAttribute("aria-invalid")) === "true" && overrides() === 0);
  await axe(r, "the override panel with its error"); await shot(r, "override-error-1440");
  await reasonBox.fill("Sample: the consultant read the job offer as part time");
  await ov.getByRole("button", { name: "Override", exact: true }).click(); await ov.waitFor({ state: "detached", timeout: 15_000 });
  await card(r, "Ontario").locator("[data-outcome=NOT_ELIGIBLE]").waitFor({ timeout: 15_000 });
  ok("FO-15s J3 pass: with a reason, the card shows the consultant's word and the engine's beside it, the reason listed; stored once",
    overrides() === 1 && (await card(r, "Ontario").locator("[data-engine-outcome]").innerText()).includes("engine: Qualifies") && (await card(r, "Ontario").locator("[data-overrides]").innerText()).includes("part time"));

  // ------------------------------------------------------------------------------------- J4: review and the keys
  await card(r, "Ontario").getByRole("button", { name: "Mark reviewed" }).click();
  const rv = r.getByRole("dialog", { name: "Mark reviewed" }); await rv.waitFor();
  await rv.getByRole("button", { name: "Mark reviewed", exact: true }).click(); await rv.waitFor({ state: "detached", timeout: 15_000 });
  await card(r, "Ontario").locator("[data-reviews]").waitFor({ timeout: 15_000 });
  ok("FO-15s J4 pass: the Owner sees Override and Mark reviewed; a review shows \"Reviewed by\"", (await card(r, "Ontario").locator("[data-reviews]").innerText()).startsWith("Reviewed by"));
  const o = await pageAs(tok.O); await openLead(o, P1.lid); await card(o, "Ontario").waitFor({ timeout: 15_000 });
  ok("FO-15s J4 fail: a Case Officer (run and view only) sees Assess but no Override and no Mark reviewed",
    await panel(o).getByRole("button", { name: "Assess", exact: true }).isVisible() && (await panel(o).getByRole("button", { name: "Override" }).count()) === 0 && (await panel(o).getByRole("button", { name: "Mark reviewed" }).count()) === 0);
  await axe(o, "the Case Officer's view"); await o.context().close();

  // ------------------------------------------------------------------------------------- M2: an emptied answer is cleared
  const onKey = Object.keys(ON.profiles.eligible[0].known).find((k) => typeof ON.profiles.eligible[0].known[k] === "boolean")!;
  const numKey = Object.keys(ON.profiles.eligible[0].known).find((k) => typeof ON.profiles.eligible[0].known[k] === "number")!;
  const stored = (k: string) => sql(`select count(*) from fo_assessment_fact where person_id = '${P1.pid}' and key = '${k}'`);
  await panel(r).getByRole("button", { name: "Assess", exact: true }).click(); await sheet(r).waitFor();
  await program(r, "Ontario").check(); await sheet(r).locator("[data-facts-role=principal]").waitFor({ timeout: 15_000 });
  // Review nit 1: text a number field cannot read is refused at the field, and nothing is sent.
  const numBox = sheet(r).locator(`[id="fo15s-fact-principal-${numKey.replace(/[^a-z0-9_]/gi, "-")}"]`);
  const before = runs(P1.pid);
  await numBox.fill(""); await numBox.pressSequentially("7e");
  await sheet(r).locator("[data-assess-reason]").fill("Sample: checking the cleared answer");
  await runButton(r).click();
  await sheet(r).locator("[data-fact-error]").waitFor({ timeout: 5_000 });
  ok("FO-15s nit 1 fail: \"7e\" in a number field is refused at that field (focused), nothing run and the stored answer kept",
    runs(P1.pid) === before && stored(numKey) === "1" && (await numBox.evaluate((e) => e === document.activeElement)) && (await numBox.getAttribute("aria-invalid")) === "true");
  // Review r2 I1: emptying that box with the keyboard lifts the refusal (React sends no change for "7e" → ""): Run goes.
  await numBox.press("ControlOrMeta+a"); await numBox.press("Backspace");
  await runButton(r).click(); await sheet(r).waitFor({ state: "detached", timeout: 30_000 });
  ok("FO-15s review r2 I1: \"7e\" then emptied with the keyboard → Run goes (no error left), the emptied answer is cleared", runs(P1.pid) === before + 1 && stored(numKey) === "0", { runs: runs(P1.pid) - before, stored: stored(numKey) });
  await panel(r).getByRole("button", { name: "Assess", exact: true }).click(); await sheet(r).waitFor();
  await program(r, "Ontario").check(); await sheet(r).locator("[data-facts-role=principal]").waitFor({ timeout: 15_000 });
  await sheet(r).locator("[data-assess-reason]").fill("Sample: checking the cleared answer");
  await numBox.fill(String(ON.profiles.eligible[0].known[numKey]));
  await answer(sheet(r), "principal", onKey, "");
  ok("FO-15s nit 3: the field's note says what Run will do with what was typed", (await sheet(r).locator(`[data-fact="${onKey}"]`).innerText()).includes("Cleared when you run"));
  await runButton(r).click(); await sheet(r).waitFor({ state: "detached", timeout: 30_000 });
  await card(r, "Ontario").locator(`[data-missing-link="${onKey}"]`).waitFor({ timeout: 15_000 });
  ok("FO-15s M2 pass: an answered fact emptied and run again is removed from the person, and the card names it with its Answer link",
    stored(onKey) === "0" && stored(numKey) === "1" && runs(P1.pid) === before + 2 && (await card(r, "Ontario").locator("[data-outcome]").getAttribute("data-outcome")) === "POSSIBLY_ELIGIBLE", { stored: stored(onKey) });

  // ------------------------------------------------------------------------------------- breaker M3: a stored value kept
  const P3 = lead("V"), ynKey = onKey;
  await fetch(`${BASE}/api/front-office/people/${P3.pid}/assessment/facts`, { method: "PUT", headers: { authorization: `Bearer ${tok.R}`, "content-type": "application/json" }, body: JSON.stringify({ facts: [{ role: "principal", key: ynKey, value: "maybe" }] }) });
  await openLead(r, P3.lid); await panel(r).getByRole("button", { name: "Assess", exact: true }).click(); await sheet(r).waitFor();
  await program(r, "Ontario").check(); await sheet(r).locator("[data-facts-role=principal]").waitFor({ timeout: 15_000 });
  const shownAs = await sheet(r).locator(`[id="fo15s-fact-principal-${ynKey.replace(/[^a-z0-9_]/gi, "-")}"] option:checked`).innerText();
  await runButton(r).click(); await sheet(r).waitFor({ state: "detached", timeout: 30_000 });
  const kept = sql(`select value::text from fo_assessment_fact where person_id = '${P3.pid}' and key = '${ynKey}'`);
  ok("FO-15s breaker M3: a stored yes/no answer the form cannot read shows \"(as stored)\" and a Run that never touched it keeps it (never turned into No)", shownAs.includes("(as stored)") && kept === '"maybe"' && runs(P3.pid) === 1, { shownAs, kept });
  await openLead(r, P1.lid);

  // ------------------------------------------------------------------------------------- J6: the score table (Sample grid)
  const s = await pageAs(tok.R);
  await s.route(`**/api/front-office/people/${P1.pid}/assessment/history*`, async (route) => {
    const res = await route.fetch(), body = await res.json();
    // Sample grid (invented factor names and points, AGENTS rule 4) on the first current card: scaffolding until AS-1c.
    body.current[0].scores = [{ grid: "Sample grid", total: 12, lines: [{ factor: "sample.language", points: 12, max: 24, source_ref: null }, { factor: "sample.work", points: null, max: 15, source_ref: null }] }];
    await route.fulfill({ response: res, json: body });
  });
  await openLead(s, P1.lid); const grid = panel(s).locator("[data-score-grid='Sample grid']"); await grid.waitFor({ timeout: 15_000 });
  const cells = async (f: string) => (await grid.locator(`[data-score-line='${f}'] td`).allInnerTexts()).map((t) => t.trim());
  ok("FO-15s J6 pass: the breakdown shows factor, points and maximum, and the total", (await cells("sample.language")).join("|") === "sample.language|12|24" && (await grid.locator("[data-score-total]").innerText()).includes("12"));
  ok("FO-15s J6 fail: a missing point shows \"—\", never 0", (await cells("sample.work")).join("|") === "sample.work|—|15", await cells("sample.work"));
  await axe(s, "the score table"); await s.context().close();

  // ------------------------------------------------------------------------------------- J5: the badge on the board and List
  const eng = await fetch(`${BASE}/api/front-office/leads/${P1.lid}/engage`, { method: "POST", headers: { authorization: `Bearer ${tok.R}` } });
  const number = (await eng.json() as { number?: string }).number ?? "";
  let ownerAsked = 0; const countAsk = (q: { url: () => string }) => { if (/\/assessment\//.test(new URL(q.url()).pathname)) ownerAsked++; };
  r.on("request", countAsk);
  await r.goto(`${BASE}/front-office/pipeline`); const boardCard = r.locator(`[data-card="${number}"]`); await boardCard.waitFor({ timeout: 30_000 });
  await boardCard.locator("[data-assessment-badge]").waitFor({ timeout: 15_000 });
  const word = (await boardCard.locator("[data-assessment-badge]").innerText()).trim();
  const server = (await (await fetch(`${BASE}/api/front-office/people/${P1.pid}/assessment/badge`, { headers: { authorization: `Bearer ${tok.R}` } })).json() as { badge: string }).badge;
  const WORDS: Record<string, string> = { LIKELY_ELIGIBLE: "Qualifies", POSSIBLY_ELIGIBLE: "Can't tell yet", NOT_ELIGIBLE: "Does not qualify", NOT_ASSESSED: "Not assessed" };
  ok("FO-15s J5 pass: the board card shows the person's badge word, the server's roll-up (one answer for the whole list, B1)", eng.status === 201 && word === WORDS[server], { status: eng.status, word, server });
  r.off("request", countAsk);
  ok("FO-15s B1: the board, for the Owner (who holds the view key), asks no assessment route: the badges come with the list", ownerAsked === 0, ownerAsked);
  ok("FO-15s J5 fail: the badge carries no number and the card no score", !/\d/.test(word) && !/score|points/i.test(await boardCard.innerText()));
  await axe(r, "the board with a badge"); await shot(r, "board-1440");
  await r.goto(`${BASE}/front-office/pipeline?view=list`); const row = r.locator(`[data-prospect-row="${number}"]`); await row.waitFor({ timeout: 30_000 });
  ok("FO-15s J5 pass: the List row shows the same word", (await row.locator("[data-assessment-badge]").innerText()).trim() === word);
  const pros = sql(`select id from fo_prospect where number = '${number}'`);
  await r.goto(`${BASE}/front-office/prospects/${pros}`); await panel(r).locator("[data-assessment-card]").first().waitFor({ timeout: 30_000 });
  ok("FO-15s M1 (FO-4 r2): the prospect page shows the same panel and cards", (await panel(r).locator("[data-assessment-card]").count()) === 2);
  await axe(r, "the prospect page");
  const bf = await pageAs(tok.BF); let asked = 0;
  bf.on("request", (q) => { if (/\/assessment\//.test(new URL(q.url()).pathname)) asked++; });
  await bf.goto(`${BASE}/front-office/pipeline`); await bf.locator(`[data-card="${number}"]`).waitFor({ timeout: 30_000 }).catch(() => undefined);
  ok(`FO-15s J5 fail (BR-10): a role without the assessment view key (Billing and finance${BF_VIEW ? ", which holds it: skipped" : ""}) sees no badge and asks for none`,
    BF_VIEW || ((await bf.locator("[data-assessment-badge]").count()) === 0 && asked === 0), { asked });
  await bf.context().close();

  // ------------------------------------------------------------------------------------- mouse and keyboard at 1024 and 1440
  const mouseLeads: string[] = [];
  for (const w of [1024, 1440]) {
    const m = lead(`M${w}`); mouseLeads.push(m.lid);
    const p = await pageAs(tok.R, w); await openLead(p, m.lid);
    await panel(p).getByRole("button", { name: "Assess", exact: true }).click(); await sheet(p).waitFor();
    await program(p, "Ontario").click(); await sheet(p).locator("[data-facts-role=principal]").waitFor({ timeout: 15_000 });
    await runButton(p).click(); await card(p, "Ontario").waitFor({ timeout: 30_000 });
    ok(`FO-15s ${w} px mouse: Assess, choose a program, Run → its card (unanswered facts named)`, (await card(p, "Ontario").locator("[data-missing-link]").count()) > 0);
    await shot(p, `mouse-${w}`); await p.context().close();
    const k = lead(`K${w}`), q = await pageAs(tok.R, w); await openLead(q, k.lid);
    await panel(q).getByRole("button", { name: "Assess", exact: true }).focus(); await q.keyboard.press("Enter"); await sheet(q).waitFor();
    // The panel opens on its first field, the first program's box.
    await program(q, "British Columbia").or(program(q, "Ontario")).first().waitFor({ timeout: 15_000 });
    for (let i = 0; i < 10 && !(await q.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.program ?? "")).startsWith("Ontario"); i++) await q.keyboard.press("Tab");
    await q.keyboard.press("Space"); await sheet(q).locator("[data-facts-role=principal]").waitFor({ timeout: 15_000 });
    let onRun = false;
    for (let i = 0; i < 80 && !onRun; i++) { await q.keyboard.press("Tab"); onRun = await q.evaluate(() => document.activeElement?.hasAttribute("data-assess-run") ?? false); }
    await q.keyboard.press("Enter"); await card(q, "Ontario").waitFor({ timeout: 30_000 }).catch(() => undefined);
    const back = await q.evaluate(() => document.activeElement?.hasAttribute("data-assess-open") ?? false);
    ok(`FO-15s ${w} px keyboard only: Tab to a program, Space, Tab to Run, Enter → its card; focus returns to Assess`, onRun && runs(k.pid) === 1 && back, { onRun, runs: runs(k.pid), back });
    await q.context().close();
  }
  // Breaker M1: one long unbroken word in an override's reason and a review's note must wrap, never widen the page.
  const long = "Sample" + "x".repeat(470);
  const cur = (await (await fetch(`${BASE}/api/front-office/people/${P1.pid}/assessment/history`, { headers: { authorization: `Bearer ${tok.R}` } })).json() as { current: { id: string; program: { name: string } }[] }).current;
  const onRun = cur.find((c) => c.program.name.startsWith("Ontario"))!.id;
  const post = (path: string, body: unknown) => fetch(`${BASE}/api/front-office/people/${P1.pid}/assessment/${onRun}/${path}`, { method: "POST", headers: { authorization: `Bearer ${tok.R}`, "content-type": "application/json" }, body: JSON.stringify(body) });
  ok("setup: an override and a review with a 476-character unbroken word", (await post("override", { consultant_label: "POSSIBLY_ELIGIBLE", reason: long })).status === 201 && (await post("review", { note: long })).status === 201);
  for (const w of [375, 1024, 1440]) {
    const p = await pageAs(tok.R, w); await openLead(p, P1.lid);
    await panel(p).locator("[data-history] summary").click(); await card(p, "Ontario").waitFor({ timeout: 15_000 });
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`FO-15s ${w} px: no sideways scroll on the lead page with two cards, History open, a 476-character word in a reason and a note (breaker M1)`, wide <= 1, wide);
    await shot(p, `lead-${w}`); await axe(p, `the lead page at ${w} px`); await p.context().close();
  }
  // Breaker M4: a card listing every Ontario fact as missing (ten "Answer:" links) at 375 px meets WCAG 2.5.8's target size.
  const all = await pageAs(tok.R, 375); await openLead(all, mouseLeads[0]); await card(all, "Ontario").waitFor({ timeout: 15_000 });
  ok("setup: the all-missing card lists at least seven Answer links", (await card(all, "Ontario").locator("[data-missing-link]").count()) >= 7);
  await axe(all, "a card with every answer missing at 375 px"); await all.context().close();
  // Breaker M2: more than 20,000 runs of other people never drop P1's badge from the list, and the list stays under 1 s.
  const B = lead("Z"); const cols = sql(`select string_agg(column_name, ', ' order by ordinal_position) from information_schema.columns where table_name = 'fo_assessment' and column_name not in ('id', 'person_id', 'created_at')`);
  sql(`insert into fo_assessment (id, person_id, created_at, ${cols}) select gen_random_uuid(), '${B.pid}', now() + (g || ' milliseconds')::interval, ${cols} from fo_assessment, generate_series(1, 21000) g where id = '${onRun}'`);
  await fetch(`${BASE}/api/front-office/leads/${B.lid}/engage`, { method: "POST", headers: { authorization: `Bearer ${tok.R}` } });
  const t0 = Date.now(); const list = await (await fetch(`${BASE}/api/front-office/prospects?type=INDIVIDUAL`, { headers: { authorization: `Bearer ${tok.R}` } })).json() as { number: string; assessmentBadge: string | null }[]; const ms = Date.now() - t0;
  const p1Badge = (await (await fetch(`${BASE}/api/front-office/people/${P1.pid}/assessment/badge`, { headers: { authorization: `Bearer ${tok.R}` } })).json() as { badge: string }).badge;
  ok("FO-15s breaker M2: with 21,000 newer runs on another prospect, P1's list badge is still its own badge (no cap drops it), and the list answers under 1 s",
    list.find((x) => x.number === number)?.assessmentBadge === p1Badge && p1Badge !== "NOT_ASSESSED" && ms < 1000, { got: list.find((x) => x.number === number)?.assessmentBadge, p1Badge, ms });
  ok("FO-15s: no page error in any browser step", errors.length === 0, errors);
} finally {
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
