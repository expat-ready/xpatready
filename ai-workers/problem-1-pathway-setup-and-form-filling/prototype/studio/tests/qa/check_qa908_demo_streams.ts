// QA-908 (R1.107 clause 1, P-782 (1); lane Q-107): on the copy given, a person signed in as the Sample firm's Owner opens a
// lead, presses Assess, and the panel offers each of the five provincial streams (samples/provincial-streams/*.json) as
// "Assessment only". The founder's 7 Dec sample found only "Visitor visa · release 2" on the demo (:4400).
// On the demo it only signs in (as a person does: a staff session), then opens a lead and the Assess panel and makes no
// other write.
// `--setup` (refused on :4400) prepares a fresh isolated copy as the demo is: Demo › Reset to the six, the Sample firms, the
// demo's streams step (tools/demo-provincial-streams.ts, as start.sh runs it) and one Sample lead.
//   tsx --tsconfig api/tsconfig.json tests/qa/check_qa908_demo_streams.ts <port> <database> [--setup]
// Fails today on the demo (none of the five offered); passes once start.sh's streams step has run there. US$0, no model call.
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium } from "playwright";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "../runtime/api.ts";
import { streamFiles } from "../runtime/setup_provincial_streams.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2] ?? 4400), DBNAME = process.argv[3] ?? "xr_studio_demo", SETUP = process.argv.includes("--setup");
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..", "..");
if (SETUP && (PORT === 4400 || DBNAME === "xr_studio_demo")) { console.log("refused: --setup writes; never on the demo (:4400)"); process.exit(2); }
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const firm = () => sql(`select id from platform_firm where key = 'sample-firm'`);

if (SETUP) {
  const six = await fetch(`${BASE}/api/demo/reset-to-six`, { method: "POST", headers: { "content-type": "application/json", "x-actor": "user-A" }, body: JSON.stringify({ confirm: "RESET" }) });
  ok("setup: Demo › Reset to the six", six.status < 300, six.status);
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
  await seedSampleFirms(db); await seedSampleFirmsFrontOffice(db); await db.$disconnect();
  let out: string, code = 0;
  try { out = execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", "api/tsconfig.json", "tools/demo-provincial-streams.ts", String(PORT), DBNAME], { cwd: STUDIO, encoding: "utf8" }); }
  catch (e) { code = 1; out = String((e as { stdout?: string }).stdout ?? e); }
  ok("setup: the demo's streams step (tools/demo-provincial-streams.ts) loads all five", code === 0 && /all loaded/.test(out), out.trim().split("\n").slice(-1)[0]);
  const owner = sql(`select id from platform_staff where actor_id = 'user-R'`);
  const pid = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firm()}', 'Client QA908', 'Sample', 'qa908-${Date.now().toString(36)}@example.com', 'qa', now()) returning id`);
  sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, created_by, updated_at) values (gen_random_uuid(), '${firm()}', '${pid}', 'MANUAL', 'WEBSITE', '${owner}', 'qa', now()) returning id`);
}

// No write from here but the sign-in: the Owner of the Sample firm, the newest lead the Owner owns (any firm lead if none).
const [, ownerEmail] = sql(`select id || '|' || email from platform_staff where actor_id = 'user-R'`).split("|");
const lid = sql(`select l.id from fo_lead l join platform_staff s on s.actor_id = 'user-R' where l.firm_id = '${firm()}' order by (l.owner_staff_id = s.id) desc, l.created_at desc limit 1`);
if (!ownerEmail || !lid) { ok("a lead of the Sample firm and its Owner exist on the copy", false, { ownerEmail: !!ownerEmail, lead: !!lid }); process.exit(summary() ? 1 : 0); }
const signed = await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: ownerEmail, secondStep: true }) })).json() as { token?: string };
if (!signed.token) { console.error("STOP  local sign-in refused (the copy needs PLATFORM_IDENTITY=local)"); process.exit(2); }
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [], writes: string[] = [];
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript((x) => { try { sessionStorage?.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })); } catch { /* no storage in a blob frame */ } }, signed.token);
const p = await ctx.newPage();
p.on("pageerror", (e) => errors.push(String(e)));
p.on("request", (r) => { if (new URL(r.url()).pathname.startsWith("/api/") && !["GET", "HEAD"].includes(r.method())) writes.push(`${r.method()} ${new URL(r.url()).pathname}`); });
const panel = p.locator("[data-assessment-panel]"), sheet = p.getByRole("dialog", { name: "Assess" });
await p.goto(`${BASE}/front-office/leads/${lid}`);
await panel.waitFor({ timeout: 30_000 });
await panel.locator("[data-loading]").waitFor({ state: "detached", timeout: 15_000 }).catch(() => undefined);
await panel.getByRole("button", { name: "Assess", exact: true }).click();
await sheet.waitFor();
await sheet.locator("[data-program], [data-no-programs]").first().waitFor({ timeout: 15_000 });
const offered = await sheet.locator("label:has([data-program])").allInnerTexts();
ok("QA-908: Assess offers the programs released for assessment", offered.length > 0, offered);
for (const { name, file } of streamFiles()) {
  const line = offered.find((t) => t.startsWith(file.label));
  ok(`QA-908 ${name}: Assess offers "${file.label}" as Assessment only`, !!line && /Assessment only/.test(line), line ?? "not offered");
}
ok("read-only: the page made no write after sign-in", writes.length === 0, writes);
ok("no script error on the page", errors.length === 0, errors.slice(0, 2));
await browser.close();
process.exit(summary() ? 1 : 0);
