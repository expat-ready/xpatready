// qa walk, R1.107 by screens (6 Dec, Lead 32's ask after FO-15s #5263 merged): the Assessment panel on a lead, for each of
// the five provincial streams (Ontario, British Columbia, Saskatchewan, Alberta, Manitoba), as an Owner would use it:
//   S1 eligible: open the lead, Assess, choose the stream, answer its eligible profile → the card says Qualifies
//      (LIKELY_ELIGIBLE), every rule Met with its official https page and read date, the disclaimer inside the card;
//   S2 not: a second lead, the stream's "not" profile → Does not qualify (NOT_ELIGIBLE), the failed rule (profiles.not_fails)
//      shown Not met, with its official page;
//   S3 clause 2 (a client copy can be sent), by screens since AS-2cs (#5282): on each eligible lead (and the first
//      stream's "not" lead) the neutral lead shows "Engage the lead to share an assessment" and no button; Engage (rail →
//      Engage as Individual); back on the lead, Share with client → the dialog: the PDF preview, Mark reviewed (the firm's
//      review setting is on by default), Share → the toast, one stored copy, the copy listed under Documents; and
//   S4 "Send by email" is out of clause 2 since Lead 43's narrowing (7 Dec, #5494 comment 7462524100: "stored and attached
//      under Documents"; Send by email is R1.107-later, after PF-19s): reported as a note, never a PASS or FAIL.
// Values come from samples/provincial-streams/*.json (AGENTS rule 4), never written here. Isolated copy only; US$0.
//   zsh studio/tools/isolated.sh qa107s 4476 start --ttl 30 PLATFORM_IDENTITY=local AI_LIVE=off && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/walk_r1107_five_streams_screens.ts 4476 xr_studio_qa107s
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Locator, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { platformAuditWorkspaceId } from "../../api/src/platform/audit/audit-event.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { EVERYONE_SEES_ALL, writeSetting } from "../../api/src/platform/settings.ts";
import { client, recorder } from "../runtime/api.ts";
import { loadStream, streamFiles, type StreamFile } from "../runtime/setup_provincial_streams.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { repoPath } from "../../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4476), DBNAME = process.argv[3] ?? "xr_studio_qa107s";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const WIDTH = Number(process.env.WIDTH ?? 1440);
const SHOTS = repoPath("product", "qa", "reports", process.env.QA_REPORT ?? "2026-12-06-capability-R1.107-share", `shots-${WIDTH}`); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { call, sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });

type Profile = { role: string; known: Record<string, unknown> };
type Stream = StreamFile & { profiles: { eligible: Profile[]; not: Profile[]; not_fails: string } };
const six = await fetch(`${BASE}/api/demo/reset-to-six`, { method: "POST", headers: { "content-type": "application/json", "x-actor": "user-A" }, body: JSON.stringify({ confirm: "RESET" }) });
ok("setup: Demo › Reset to the six", six.status < 300, six.status);
await seedSampleFirms(db); await seedSampleFirmsFrontOffice(db);
const streams = streamFiles() as { name: string; file: Stream }[];
for (const { name, file } of streams) { const r = await loadStream(call, rawSql, file); ok(`setup: ${name} (${file.label}) loaded and released through the routes`, !r.problems.length, r.problems); }
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: true, by: "seed:qa-R1.107", workspaceId: await platformAuditWorkspaceId(db), reason: "qa R1.107 walk" });
const [Rid, Remail] = sql(`select id || '|' || email from platform_staff where actor_id = 'user-R'`).split("|");   // the Owner
let n = 0;
const lead = (tag: string) => { const pid = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Client ${tag}', 'Sample', 'qa107-${run}-${n++}@example.com', 'qa', now()) returning id`);
  const lid = sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, created_by, updated_at) values (gen_random_uuid(), '${A}', '${pid}', 'MANUAL', 'WEBSITE', '${Rid}', 'qa', now()) returning id`); return { pid, lid }; };
const signed = await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: Remail, secondStep: true }) })).json() as { token?: string };
if (!signed.token) { console.error("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
const ctx = await browser.newContext({ viewport: { width: WIDTH, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
await ctx.addInitScript((x) => { try { sessionStorage?.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })); } catch { /* a PDF or blob frame has no storage: the harness, not the app */ } }, signed.token);
const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
const panel = () => p.locator("[data-assessment-panel]");
const sheet = () => p.getByRole("dialog", { name: "Assess" });
async function answer(scope: Locator, role: string, key: string, value: unknown) {
  const el = scope.locator(`[id="fo15s-fact-${role}-${key.replace(/[^a-z0-9_]/gi, "-")}"]`);
  if (!(await el.count())) return false;
  if ((await el.evaluate((e) => e.tagName)) === "SELECT") await el.selectOption(value === true ? "yes" : value === false ? "no" : String(value));
  else await el.fill(String(value));
  return true;
}
async function assess(lid: string, prefix: string, profiles: Profile[]): Promise<Locator> {
  await p.goto(`${BASE}/front-office/leads/${lid}`); await panel().waitFor({ timeout: 30_000 }); await panel().locator("[data-loading]").waitFor({ state: "detached", timeout: 15_000 }).catch(() => undefined);
  await panel().getByRole("button", { name: "Assess", exact: true }).click(); await sheet().waitFor();
  const box = sheet().locator(`[data-program^="${prefix}"]`); await box.waitFor({ timeout: 15_000 }); await box.check();
  await sheet().locator("[data-facts-role=principal]").waitFor({ timeout: 15_000 });
  for (const pr of profiles) for (const [k, v] of Object.entries(pr.known)) await answer(sheet(), pr.role, k, v);
  await sheet().getByRole("button", { name: "Run", exact: true }).click();
  await sheet().waitFor({ state: "detached", timeout: 30_000 });
  const c = panel().locator(`[data-assessment-card^="${prefix}"]`); await c.waitFor({ timeout: 15_000 });
  await c.locator("[data-rules] summary").click().catch(() => undefined);
  return c;
}
const axe = async (where: string) => { const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).include("[data-assessment-panel]").analyze();
  const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical"); ok(`R1.107 axe: no serious or critical finding — ${where}`, bad.length === 0, bad.map((v) => v.id)); };

try {
  let emailSeen = false;
  const dialog = () => p.getByRole("dialog", { name: "Share with client" });
  const openLead = async (lid: string) => { await p.goto(`${BASE}/front-office/leads/${lid}`); await panel().waitFor({ timeout: 30_000 }); await panel().locator("[data-loading]").waitFor({ state: "detached", timeout: 15_000 }).catch(() => undefined);
    await panel().locator("[data-share-documents], [data-share-engage-line], [data-share-open]").first().waitFor({ timeout: 15_000 }).catch(() => undefined); };
  const copies = (pid: string) => Number(sql(`select count(*) from fo_assessment_share s join fo_assessment a on a.id = s.assessment_id where a.person_id = '${pid}'`));
  async function share(L: { pid: string; lid: string }, prefix: string, profile: string, pics: boolean) {
    await openLead(L.lid);
    const line = await panel().locator("[data-share-engage-line]").innerText().catch(() => "");
    ok(`R1.107 S3 ${prefix} (${profile}) fail: a neutral lead has no Share with client and says "Engage the lead to share an assessment"`, (await panel().locator("[data-share-open]").count()) === 0 && line === "Engage the lead to share an assessment", line);
    await p.getByRole("button", { name: "Engage", exact: true }).click();
    await p.getByRole("button", { name: "Engage as Individual" }).click();
    await p.waitForLoadState("networkidle").catch(() => undefined); await p.waitForTimeout(1_000);
    await openLead(L.lid);
    const open = panel().locator(`[data-assessment-card^="${prefix}"] [data-share-open]`);
    await open.waitFor({ timeout: 15_000 }).catch(() => undefined);
    if (!(await open.count())) { ok(`R1.107 S3 ${prefix} (${profile}): after Engage on screen the card offers Share with client`, false, await panel().innerText()); return; }
    await open.click(); await dialog().waitFor();
    await dialog().locator("[data-share-preview]:visible, [data-share-preview-open]:visible, [data-share-preview-word]:visible").first().waitFor({ timeout: 30_000 });
    const confirm = dialog().locator("[data-share-confirm]");
    const heldFirst = await confirm.isDisabled();
    if (await dialog().locator("[data-share-review]").count()) {
      const note = dialog().locator("[data-share-review-form] textarea, [data-share-review-form] input");
      if (await note.count()) await note.first().fill("Sample: answers checked against the client's documents");
      await dialog().locator("[data-share-review]").click(); await dialog().locator("[data-share-reviewed]").waitFor({ timeout: 15_000 });
    }
    emailSeen ||= (await dialog().getByRole("button", { name: /Send by email/i }).count()) + (await dialog().getByRole("link", { name: /Send by email/i }).count()) > 0;
    if (pics) { await axe2("the Share with client dialog, reviewed"); await p.screenshot({ path: join(SHOTS, `S3-${prefix}-dialog.png`), fullPage: true }); }
    await confirm.waitFor({ state: "visible" }); await p.waitForFunction(() => !(document.querySelector("[data-share-confirm]") as HTMLButtonElement | null)?.disabled, null, { timeout: 30_000 }).catch(() => undefined);
    await confirm.click(); await dialog().waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
    const toast = await p.getByText("Client copy stored on", { exact: false }).first().innerText({ timeout: 10_000 }).catch(() => "");
    await openLead(L.lid);
    const docs = await panel().locator("[data-share-document]").count();
    if (pics) await p.screenshot({ path: join(SHOTS, `S3-${prefix}-documents.png`), fullPage: true });
    ok(`R1.107 S3 ${prefix} (${profile}) pass: Engage on screen, Share with client → preview, Mark reviewed (Share held before it), Share → the toast, one copy stored and listed under Documents`,
      heldFirst && /Client copy stored on/.test(toast) && copies(L.pid) === 1 && docs === 1, { heldFirst, toast, copies: copies(L.pid), docs });
  }
  const axe2 = async (where: string) => { const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).include("[role=dialog]").analyze();
    const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical"); ok(`R1.107 axe: no serious or critical finding — ${where}`, bad.length === 0, bad.map((v) => v.id)); };
  for (const { name, file } of streams) {
    const prefix = file.label.split(":")[0];
    const E = lead(`E-${name}-${run}`);
    const ce = await assess(E.lid, prefix, file.profiles.eligible);
    const rules = ce.locator("[data-rule]"), nr = await rules.count();
    ok(`R1.107 S1 ${prefix} (${name}): the eligible answers give Qualifies; every rule Met, each with its official https page and read date; the disclaimer in the card`,
      (await ce.locator("[data-outcome]").getAttribute("data-outcome")) === "LIKELY_ELIGIBLE" && nr > 0
      && (await rules.filter({ hasText: "Not met" }).count()) === 0 && (await ce.locator("[data-rule] a[href^='https://']").count()) === nr
      && /\(read \d{4}-\d{2}-\d{2}\)/.test(await rules.first().innerText()) && (await ce.locator("[data-disclaimer]").count()) === 1,
      { rules: nr, text: (await ce.innerText()).slice(0, 400) });
    if (name === streams[0].name) { await axe(`${prefix}, Qualifies`); await p.screenshot({ path: join(SHOTS, `S1-${name}-eligible.png`), fullPage: true }); }
    await share(E, prefix, "eligible", name === streams[0].name);

    const N = lead(`N-${name}-${run}`);
    const cn = await assess(N.lid, prefix, file.profiles.not);
    const failed = cn.locator(`[data-rule="${file.profiles.not_fails}"]`);
    const ftext = await failed.innerText().catch(() => "");
    ok(`R1.107 S2 ${prefix} (${name}): the "not" answers give Does not qualify, naming its failed rule (${file.profiles.not_fails}) as Not met, with its official page`,
      (await cn.locator("[data-outcome]").getAttribute("data-outcome")) === "NOT_ELIGIBLE" && /Not met/.test(ftext) && (await failed.locator("a[href^='https://']").count()) === 1,
      { failed: ftext.slice(0, 300), card: (await cn.innerText()).slice(0, 400) });
    if (name === streams[0].name) { await axe(`${prefix}, Does not qualify`); await p.screenshot({ path: join(SHOTS, `S2-${name}-not.png`), fullPage: true }); await share(N, prefix, "not", false); }
  }
  console.log(`NOTE  R1.107 S4 (R1.107-later, not scored): the Share dialog ${emailSeen ? "offers" : "does not offer"} "Send by email" (Lead 43, #5494 comment 7462524100)`);
  ok("R1.107: no page error in the browser", errors.length === 0, errors);
} finally { await browser.close(); await db.$disconnect(); }
process.exit(summary() ? 1 : 0);
