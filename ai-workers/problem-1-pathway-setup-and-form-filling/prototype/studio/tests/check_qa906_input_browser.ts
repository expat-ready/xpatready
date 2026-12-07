// QA-906 (Lead 43's ruling on #5556), review round 1 Important 3: the check at input, end to end on an isolated copy
// (AS-1c's Express Entry grids, released through the routes; Sample firm, Client A; live AI off, US$0). Each rule a
// fail and a pass:
//   I1 the route (PUT …/assessment/facts): an answer of the wrong kind for a fact a grid types ("abc", 29.5, 200 or "29"
//      as age; "never_married" off the library's marital status list; "yes" as text for yes or no) is refused 400 at
//      its field, in words, and nothing of the request is stored; right answers are stored;
//   D1 the database: score_ruleset_fact_types_ok refuses a fact_types the import would refuse, and takes AS-1c's;
//   B1 the sheet: a stored answer the scoring cannot read is named at its field (never "Answered."), and a Run that
//      leaves it scores the line "—" with the fact still asked for;
//   B2 the sheet: 29.5 as age is refused at the field in words before anything is sent;
//   B3 the sheet: an answer the server refuses is named at its field and focused; nothing is run; axe finds nothing.
//   zsh studio/tools/isolated.sh qa906i 4475 start PLATFORM_IDENTITY=local && tsx studio/tests/check_qa906_input_browser.ts 4475 xr_studio_qa906i
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import { loadExpressEntry } from "./runtime/setup_express_entry.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

// run-suites.sh's form (LR-110): the port, then the copy's database (renamed with the copy when the runner prefixes it).
const PORT = Number(process.argv[2] ?? 4475), DBNAME = process.argv[3] ?? "xr_studio_qa906i", BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const { ok, summary } = recorder();
const { call, sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
/** A statement the database refuses: the constraint's name, or "taken". Run in a rolled-back transaction. */
const tryUpdate = (q: string) => { try { execFileSync("psql", ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio", "-d", DBNAME, "-v", "ON_ERROR_STOP=1", "-qtA", "-c", `begin; ${q}; rollback;`], { stdio: "pipe" }); return "taken"; } catch (e) { return /check constraint "([a-z_]+)"/.exec(String((e as { stderr?: Buffer }).stderr ?? e))?.[1] ?? String(e).slice(0, 200); } };
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
const six = await fetch(`${BASE}/api/demo/reset-to-six`, { method: "POST", headers: { "content-type": "application/json", "x-actor": "user-A" }, body: JSON.stringify({ confirm: "RESET" }) });
await seedSampleFirms(db); await seedSampleFirmsFrontOffice(db);
ok("setup: Reset to the six, the Sample firms", six.status < 300, six.status);
{ const r = await loadExpressEntry(call, rawSql); ok("setup: Express Entry (FSW) loaded and released through the routes", !r.problems.length, r.problems); }
const owner = sql(`select email from platform_staff where actor_id = 'user-R'`);
const token = (await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: owner, secondStep: true }) })).json() as { token: string }).token;
const H = { "content-type": "application/json", authorization: `Bearer ${token}` };
const lead = await (await fetch(`${BASE}/api/front-office/leads`, { method: "POST", headers: H, body: JSON.stringify({ requestId: crypto.randomUUID(), givenNames: "Client", familyName: "A", email: `client.a.qa906.${Date.now()}@example.com`, source: "Phone call (Sample)" }) })).json() as { id: string };
const pid = sql(`select person_id from fo_lead where id = '${lead.id}'`);
ok("setup: the Owner adds a lead (Client A) through the route", !!lead.id && !!pid, lead);
const stored = () => Number(sql(`select count(*) from fo_assessment_fact where person_id = '${pid}'`));
const runs = () => Number(sql(`select count(*) from fo_assessment where person_id = '${pid}'`));
const put = (facts: { role: string; key: string; value: unknown }[]) => fetch(`${BASE}/api/front-office/people/${pid}/assessment/facts`, { method: "PUT", headers: H, body: JSON.stringify({ facts }) })
  .then(async (r) => ({ status: r.status, body: await r.json().catch(() => ({})) as { fields?: Record<string, string> } }));
const AGE = "person.age_years", MS = "person.marital_status";

// ---------------------------------------------------------------- I1. the route
for (const [what, f, words] of [
  ["letters as age (\"abc\")", { role: "principal", key: AGE, value: "abc" }, /age in years.*: enter a whole number from 0 to 120\./],
  ["an age that is not whole (29.5)", { role: "principal", key: AGE, value: 29.5 }, /whole number from 0 to 120/],
  ["an age out of range (200)", { role: "principal", key: AGE, value: 200 }, /whole number from 0 to 120/],
  ["the age as text (\"29\")", { role: "principal", key: AGE, value: "29" }, /whole number from 0 to 120/],
  ["a code off the library's marital status list (\"never_married\")", { role: "principal", key: MS, value: "never_married" }, /marital status.*: choose one of the answers listed\./],
  ["\"unknown\" as marital status (review round 2, item 7: a status not known is never scored as one)", { role: "principal", key: MS, value: "unknown" }, /marital status.*: choose one of the answers listed\./],
  ["\"yes\" as text for the spouse's accompanying (yes or no)", { role: "spouse", key: "person.accompanying", value: "yes" }, /: answer yes or no\./],
] as const) {
  const r = await put([f]);
  ok(`I1 fail: ${what} is refused 400 at its field, in words; nothing stored`, r.status === 400 && words.test(r.body.fields?.["facts.0.value"] ?? "") && stored() === 0, { status: r.status, fields: r.body.fields, stored: stored() });
}
{
  const r = await put([{ role: "principal", key: AGE, value: 29 }, { role: "principal", key: MS, value: "unmarried" }]);
  ok("I1 fail: one wrong answer in a request refuses the whole request (the right one is not stored either)", r.status === 400 && !!r.body.fields?.["facts.1.value"] && stored() === 0, { status: r.status, fields: r.body.fields, stored: stored() });
  const good = await put([{ role: "principal", key: AGE, value: 29 }, { role: "principal", key: MS, value: "single" }, { role: "spouse", key: "person.accompanying", value: false }]);
  ok("I1 pass: a whole age in range, a listed code and yes or no are stored", good.status === 200 && stored() === 3 && sql(`select value::text from fo_assessment_fact where person_id = '${pid}' and key = '${AGE}'`) === "29", { status: good.status, stored: stored() });
}

// ---------------------------------------------------------------- D1. the database
{
  const grid = `update score_ruleset set fact_types = $j$X$j$::jsonb where key = 'express_entry.fsw'`;
  for (const [what, v] of [["an unknown kind (text)", { [AGE]: { value_type: "text" } }], ["a choice without its list", { [MS]: { value_type: "single_choice" } }],
    ["min above max", { [AGE]: { value_type: "number", min: 5, max: 1 } }], ["whole on yes or no", { "person.accompanying": { value_type: "yes_no", whole: true } }],
    ["a key the import does not know", { [AGE]: { value_type: "number", extra: 1 } }], ["no fact at all ({})", {}], ["a code that is not a lowercase code", { [MS]: { value_type: "single_choice", allowed_values: ["Single"] } }]] as const)
    ok(`D1 fail: the database refuses ${what}`, tryUpdate(grid.replace("X", JSON.stringify(v))) === "score_ruleset_fact_types_ok", tryUpdate(grid.replace("X", JSON.stringify(v))));
  ok("D1 pass: the database holds AS-1c's fact types and takes them again", sql(`select fact_types->'${AGE}'->>'max' from score_ruleset where key = 'express_entry.fsw'`) === "120" && tryUpdate(`update score_ruleset set fact_types = fact_types where key = 'express_entry.fsw'`) === "taken");
}

// ---------------------------------------------------------------- B. the sheet
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
const panel = (p: Page) => p.locator("[data-assessment-panel]");
const card = (p: Page) => panel(p).locator("[data-assessment-card]").first();
const field = (p: Page, key: string) => p.getByRole("dialog", { name: "Assess" }).locator(`[data-facts-role="principal"] [data-fact="${key}"]`);
async function openSheet(p: Page) {
  await panel(p).getByRole("button", { name: "Assess", exact: true }).click();
  const sheet = p.getByRole("dialog", { name: "Assess" }); await sheet.waitFor();
  const fsw = sheet.locator(`[data-program="Federal Skilled Worker Program"]`); if (!(await fsw.isChecked())) await fsw.check();
  await sheet.locator(`[data-facts-role="principal"]`).waitFor({ timeout: 15_000 });
  return sheet;
}
async function run(p: Page) { const sheet = p.getByRole("dialog", { name: "Assess" }); const why = sheet.locator("[data-assess-reason]"); if (await why.count()) await why.fill("QA-906 check (Sample)."); await sheet.locator("[data-assess-run]").click(); }
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }), p = await ctx.newPage();
  await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), token);
  p.on("pageerror", (e) => errors.push(String(e)));
  // B1: an answer stored before the check ("abc" as age, written underneath as main could store it).
  sql(`update fo_assessment_fact set value = '"abc"'::jsonb where person_id = '${pid}' and key = '${AGE}' returning 1`);
  await p.goto(`${BASE}/front-office/leads/${lead.id}`); await panel(p).waitFor({ timeout: 30_000 });
  let sheet = await openSheet(p);
  const note = await field(p, AGE).locator("[data-fact-unreadable]").innerText().catch(() => "");
  const msNote = await field(p, MS).innerText();
  ok("B1 fail: a stored age the scoring cannot read is named at its field, never \"Answered.\"", /“abc” cannot be read: answer again/.test(note) && (await field(p, AGE).locator("input").getAttribute("aria-invalid")) === "true" && !/Answered\./.test(await field(p, AGE).innerText()), { note });
  ok("B1 pass: a stored answer it can read still says \"Answered.\" (marital status \"single\")", /Answered\./.test(msNote) && !(await field(p, MS).locator("[data-fact-error]").count()), msNote);
  const before = runs();
  await run(p); await sheet.waitFor({ state: "detached", timeout: 20_000 }); await card(p).waitFor({ timeout: 20_000 });
  const age = await card(p).locator(`[data-score-line="fsw.age"] td`).nth(1).innerText().catch(() => "?");
  const asks = (await card(p).locator("[data-missing] li").allInnerTexts()).some((m) => /age in years/i.test(m));
  ok("B1 fail: a Run that leaves it scores the age line \"—\" (never an earned 0) and still asks for the age", runs() === before + 1 && age === "—" && asks, { age, asks });
  // B2: 29.5 typed is refused at the field before anything is sent.
  sheet = await openSheet(p);
  await field(p, AGE).locator("input").fill("29.5");
  const sent = { n: 0 }; await p.route("**/assessment/facts", (r) => { sent.n++; return r.continue(); });
  await run(p);
  const words2 = await field(p, AGE).locator("[data-fact-error]").innerText().catch(() => "");
  ok("B2 fail: 29.5 as age is refused at the field in words, nothing sent, nothing run", words2 === "Enter a whole number from 0 to 120, or leave it empty." && sent.n === 0 && runs() === before + 1 && await sheet.isVisible()
    && (await field(p, AGE).locator("input").evaluate((e) => e === document.activeElement)), { words2, sent: sent.n });
  await p.unroute("**/assessment/facts");
  // B3: an answer the server refuses (the request rewritten on its way, as a stale or crafted form could send it).
  await field(p, AGE).locator("input").fill("31");
  await field(p, MS).locator("select").selectOption("married");
  await p.route("**/assessment/facts", (r) => r.continue({ postData: (r.request().postData() ?? "").replace('"married"', '"never_married"') }));
  await run(p);
  const err3 = field(p, MS).locator("[data-fact-error][role=alert]");
  await err3.waitFor({ timeout: 10_000 }).catch(() => undefined);
  const words3 = await err3.innerText().catch(() => "");
  ok("B3 fail: an answer the server refuses is named at its field and focused; nothing stored or run", /choose one of the answers listed/.test(words3) && runs() === before + 1 && await sheet.isVisible()
    && (await field(p, MS).locator("select").evaluate((e) => e === document.activeElement)) && (await field(p, MS).locator("select").getAttribute("aria-invalid")) === "true"
    && sql(`select value::text from fo_assessment_fact where person_id = '${pid}' and key = '${AGE}'`) === '"abc"', { words3 });
  const axe = await new AxeBuilder({ page: p }).include("[role=dialog]").analyze();
  ok("B3 pass: axe finds nothing on the sheet with its errors", axe.violations.length === 0, axe.violations.map((v) => `${v.id}: ${v.nodes.length}`));
  await p.unroute("**/assessment/facts");
  await run(p); await sheet.waitFor({ state: "detached", timeout: 20_000 });
  ok("B3 pass: the same answers sent unchanged are stored and run", runs() === before + 2 && sql(`select value::text from fo_assessment_fact where person_id = '${pid}' and key = '${AGE}'`) === "31" && sql(`select value::text from fo_assessment_fact where person_id = '${pid}' and key = '${MS}'`) === '"married"');
  ok("no page error", errors.length === 0, errors.slice(0, 3));
} finally { await browser.close(); await db.$disconnect(); }
process.exit(summary() ? 1 : 0);
