// QA-1069 retest (qa lane, 14 Dec; GJ3 "Firm ready to work": a firm moving in imports its clients and open cases). Walks
// Settings › Import by screens as the Sample firm's Owner on an isolated copy (never :4400), with the database read underneath:
//   S1 People: a 1-row CSV (a new person, "moving-in" source) imports through the People target (the firm's contacts).
//   S2 Open cases for that same person: New import › "What you are importing" offers the case target; the file's one row
//      names the person's email, old number OLD-<run>, program "PR" (mapped to a released program on the Programs step).
//      GJ3 expects the case to import for the person the firm just brought in.
//   S3 Control: the same case file for a person who is already a case client (opened by a case officer) imports as a case.
//   S4 The next capability's first step: the imported case is found by its old number (GET /platform/find) and its case
//      page opens.
// It fails today if S2 cannot import the case of a person the People import brought in. Sample only; US$0, no model call.
//   zsh studio/tools/isolated.sh qa1069 4471 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa1069 4471 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/qa_1069_case_import.ts qa1069 4471
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { openFromHub } from "../lib/settings-hub.ts";

const [NAME, PORT] = [process.argv[2] ?? "qa1069", Number(process.argv[3] ?? 4471)];
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..", "..");
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = process.env.SHOTS ?? join(STUDIO, "..", "..", "product", "qa", "reports", "2026-12-14-capability-qa1069"); mkdirSync(SHOTS, { recursive: true });
const WIDTH = Number(process.env.WIDTH ?? 1440);
const { ok, summary } = recorder();
const { call, sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
const run = Date.now().toString(36).slice(-5);
const seen = (l: ReturnType<Page["locator"]>, ms = 8_000) => l.first().waitFor({ timeout: ms }).then(() => true, () => false);

await seedSampleFirms(db);
await seedSampleFirmsFrontOffice(db);
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
const R = sql(`select email from platform_staff where actor_id = 'user-R' and firm_id = '${A}'`);
const O = sql(`select email from platform_staff where actor_id = 'user-O' and firm_id = '${A}'`);
// A released, startable program to map "PR" to (Demo › Load's fixture, US$0).
type Openable = { combination_id: string; startable: boolean; stage?: unknown }[] | null;
let openable = (await call("GET", "/runtime/openable", undefined, "user-O")).body as Openable;
if (!(openable ?? []).some((r) => r.startable && !r.stage)) { await call("POST", "/demo/load", {}, "user-A"); openable = (await call("GET", "/runtime/openable", undefined, "user-O")).body as Openable; }
const combo = (openable ?? []).find((r) => r.startable && !r.stage)?.combination_id ?? "";
const comboKey = sql(`select combination_key from combination where id = '${combo}'`);
// Control client: a person who is already a case client (a case opened by the case officer), email on its person.
const opened = await call("POST", "/runtime/cases", { combinationId: combo, clientActor: "user-P", principal: { displayName: `Control Client ${run}` } }, "user-O");
const ctrlClient = sql(`select client_id from runtime_case where id = '${opened.body?.id}'`);
const CTRL = `control.${run}@client.test`;
sql(`update fo_person set email = '${CTRL}' where id = (select fo_person_id from case_client where id = '${ctrlClient}')`);
const NEWP = `moving.${run}@client.test`;
ok("setup: the Sample firm, Owner and Case Officer, a released program, a control person who is a case client", !!A && !!R && !!O && !!comboKey && !!ctrlClient, { comboKey, ctrlClient, status: opened.status });

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1", slowMo: process.env.HEADED === "1" ? 150 : 0 }));
const errors: string[] = [];
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `qa1069-${name}-${WIDTH}.png`), fullPage: true }).catch(() => undefined);
const ctx = await browser.newContext({ viewport: { width: WIDTH, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
await p.goto(`${BASE}/account`);
await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(R); await p.getByRole("button", { name: "Sign in", exact: true }).click();
await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 30_000 });
const token = await p.evaluate(() => (JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}") as { token?: string }).token ?? "");
const api = async (path: string) => { const r = await fetch(`${BASE}/api${path}`, { headers: { authorization: `Bearer ${token}` } }); return { status: r.status, body: await r.json().catch(() => null) as any }; };   // eslint-disable-line @typescript-eslint/no-explicit-any -- read loosely

async function newImport(targetLabel: RegExp | null, source: string, csv: string): Promise<string> {
  await openFromHub(p, "/platform/import");
  await p.locator("[data-new-import]").click();
  await p.locator("[data-step=\"file\"]").waitFor({ timeout: 20_000 });
  if (targetLabel) {
    const choice = p.locator("[data-target-choice]");
    if (!(await seen(choice, 5_000))) return "no target choice";
    const opts = await choice.locator("option").allInnerTexts();
    const pick = opts.find((o) => targetLabel.test(o));
    if (!pick) return `no case target among: ${opts.join(" | ")}`;
    await choice.selectOption({ label: pick });
  }
  await p.locator("[data-source]").fill(source);
  await p.locator("[data-file]").setInputFiles({ name: `${source}.csv`, mimeType: "text/csv", buffer: Buffer.from(csv, "utf8") });
  await p.locator("[data-upload]").click();
  return (await seen(p.locator('[data-step="columns"]'), 30_000)) ? "columns" : "no columns step";
}
async function toPreview(): Promise<void> {
  if (await p.locator("[data-declare]").count()) await p.locator("[data-declare]").check().catch(() => undefined);
  // 15 Dec (RETEST-MAJORS-F): the Owner's attestation box shows on the Columns step, before Preview; tick it first, so the
  // preview made after it is bound to it (else the run reads "An Owner must confirm first; then Preview again.").
  if (await seen(p.locator("[data-attest-tick]"), 5_000)) { await p.locator("[data-attest-tick]").click(); await p.locator("[data-attest]").waitFor({ state: "detached", timeout: 10_000 }).catch(() => undefined); }
  const next = p.locator("[data-to-programs], [data-preview]").first();
  await next.click();
  if (await seen(p.locator("[data-attest]"), 4_000)) { await p.locator("[data-attest-tick]").click(); await p.locator("[data-attest]").waitFor({ state: "detached", timeout: 10_000 }).catch(() => undefined); const again = p.locator("[data-to-programs]:visible, [data-preview]:visible").first(); if (await seen(again, 5_000)) await again.click(); }
}
async function runImport(): Promise<{ text: string; done: boolean }> {
  await seen(p.locator('[data-step="preview"]'), 30_000);
  if (await p.locator("[data-run]").isDisabled().catch(() => true)) return { text: `run blocked: ${(await p.locator("[data-run-why]").innerText().catch(() => "")).trim()} | ${(await p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 600)}`, done: false };
  await p.locator("[data-run]").click();
  if (await seen(p.locator("[data-undo-confirm]:visible, [role=dialog] button:has-text('Import')"), 2_000)) await p.locator("[role=dialog] button:has-text('Import')").first().click().catch(() => undefined);
  const done = await seen(p.locator("[data-done], [data-written]"), 60_000);
  return { text: (await p.locator("main").innerText().catch(() => "")).slice(0, 1500), done };
}
async function mapProgram(): Promise<string> {
  if (!(await seen(p.locator('[data-step="programs"]'), 15_000))) return "no programs step";
  const sel = p.locator('[data-import-program="PR"]');
  const opts = await sel.locator("option").evaluateAll((os) => os.map((o) => ({ v: (o as HTMLOptionElement).value, t: o.textContent ?? "" })));
  const prog = opts.find((o) => o.v === `P:${comboKey}`) ?? opts.find((o) => o.v.startsWith("P:"));
  if (!prog) return `no program offered: ${opts.map((o) => o.t).join(" | ")}`;
  await sel.selectOption(prog.v);
  await p.locator('[data-confirm="PR"]').check();
  await p.locator('[data-step="programs"] [data-preview]').click();
  return `mapped to ${prog.t}`;
}

try {
  // S1 People.
  const s1 = await newImport(null, `moving-in-${run}`, `Given names,Family name,Email,Client\r\nMara,Moving,${NEWP},yes\r\n`);
  await toPreview();
  const r1 = await runImport();
  await shot(p, "s1-people-done");
  const person = sql(`select id from fo_person where firm_id = '${A}' and email = '${NEWP}'`);
  ok("S1 People: the new person imports through Settings › Import (the firm's contacts)", s1 === "columns" && r1.done && !!person, { s1, done: r1.done, person, text: r1.done ? "" : r1.text });

  // S2 Open cases for the person just imported.
  const CASECOLS = "Client email,Case no.,Program,Submitted on,Owner";
  const s2 = await newImport(/case/i, `moving-cases-${run}`, `${CASECOLS}\r\n${NEWP},OLD-${run}-1,PR,2026-10-12,${O}\r\n`);
  await shot(p, "s2-columns");
  const s2cols = s2 === "columns" ? Object.fromEntries(await Promise.all(["Client email", "Case no.", "Program", "Submitted on", "Owner"].map(async (h) => [h, await p.locator(`[data-import-as="${h}"]`).inputValue().catch(() => "")]))) : {};
  if (s2 === "columns") await toPreview();
  const m2 = s2 === "columns" ? await mapProgram() : "-";
  await seen(p.locator('[data-step="preview"]'), 30_000);
  await shot(p, "s2-preview");
  const prev2 = (await p.locator('[data-row="1"]').innerText().catch(() => "")).replace(/\s+/g, " ").trim();
  const runOff2 = await p.locator("[data-run]").isDisabled().catch(() => true);
  const runWhy2 = (await p.locator("[data-run-why]").innerText().catch(() => "")).trim();
  const r2 = runOff2 ? { text: "", done: false } : await runImport();
  await shot(p, "s2-result");
  const case2 = sql(`select c.id from runtime_case c join case_client k on k.id = c.client_id where k.fo_person_id = '${person}'`);
  ok("S2 GJ3: the open case of the person the firm just imported imports as a case (Settings › Import, case target)",
    s2 === "columns" && !!case2, { s2, s2cols, m2, preview: prev2, runOff2, runWhy2, done: r2.done, case2 });

  // S3 Control: a person who is already a case client.
  const s3 = await newImport(/case/i, `control-cases-${run}`, `${CASECOLS}\r\n${CTRL},OLD-${run}-2,PR,2026-10-12,${O}\r\n`);
  if (s3 === "columns") await toPreview();
  const m3 = s3 === "columns" ? await mapProgram() : "-";
  await seen(p.locator('[data-step="preview"]'), 30_000);
  const prev3 = (await p.locator('[data-row="1"]').innerText().catch(() => "")).replace(/\s+/g, " ").trim();
  const r3 = await runImport();
  await shot(p, "s3-result");
  const case3 = sql(`select id from runtime_case where client_id = '${ctrlClient}' and old_system_number = 'OLD-${run}-2'`) || sql(`select id from runtime_case where client_id = '${ctrlClient}' and import_batch_id is not null`);
  ok("S3 control: a case for a person who is already a case client imports through the same screens", !!case3, { s3, m3, preview: prev3, done: r3.done, case3 });

  // S4 The next capability's first step: find by old number, open the case.
  const found = await api(`/platform/find?q=${encodeURIComponent(`OLD-${run}-2`)}`);
  const hit = JSON.stringify(found.body ?? "");
  let opens = false;
  if (case3) { await p.goto(`${BASE}/cases/${case3}`); opens = await seen(p.getByText(/Submitted/i), 20_000); await shot(p, "s4-case-page"); }
  ok("S4 next step: the imported case is found by its old number and its case page opens", hit.includes(case3) && opens, { status: found.status, hitHas: hit.includes(case3), opens });
  ok("no page error", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
