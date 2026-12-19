// IR-2b (Lead 44 on #5580, second track; after IR-2a): realistic, clearly made-up names in the demo seed in place of the
// "(Sample)" suffix (the one "Sample data" ribbon of IR-2a says the people are made up). After a demo reset (Demo › Load
// the finished story empties the demo and loads it again), walks screens 3-10 in a real browser at 1440 px as the Sample
// firm's Owner (IR-2a's walk: Home, Plan and billing, Pipeline, Leads, a prospect, its sent retainer, the client's signing
// link, the family case, its questionnaire, its forms and submission) and finds no "(Sample)" suffix on any of them; the
// family case's IMM 5257 copies still match their saved read-backs under the new names (the "Validated copy uploaded
// back" lock and the kept-on-the-Mac words), so the recomputed facts hashes hold and the filled values did not change.
// Sample values; live AI off, US$0, no model call, no vendor call, no live mail (the fake signing adapter, the demo inbox).
//   zsh studio/tools/isolated.sh runtime_ir2b 4583 start PLATFORM_IDENTITY=local && tsx studio/tests/check_ir2b_realistic_names_browser.ts 4583 xr_studio_runtime_ir2b
import "reflect-metadata";
import { createRequire } from "node:module";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { buildDocx } from "../api/src/front-office/retainers/docx.ts";
import { client, recorder } from "./runtime/api.ts";
const launchLib = createRequire(import.meta.url)("../acceptance/lib/launch-options.cjs") as { chromiumOptions: () => Parameters<typeof chromium.launch>[0] };

const PORT = Number(process.argv[2]), DBNAME = process.argv[3] ?? "";
if (!PORT || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql, until } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const SIGN_LINK = /https?:\/\/[^\s)>"]+\/sign\/([0-9a-f]{32}\.[A-Za-z0-9_-]{43})/;
/** The suffix this row takes out of the demo's names (any word, then " (Sample)"). */
const SUFFIX = /\S+ \(Sample\)/g;
/** Left on purpose and named for the Lead in the PR body: not names, and not in the demo seed. "Letter of invitation
 *  (Sample)" is a document kind marked Sample until the immigration expert confirms it (api/src/documents/case-kinds.ts,
 *  a reasoned label like IR-2a's kept milestone pill); "Team (Sample)" is the plan catalogue's name, held by the PF-3
 *  migration in every environment (billing; a migration, not a sample file). */
const LEFT = [/Letter of invitation \(Sample\)/g, /\bTeam \(Sample\)/g];
const suffixes = (text: string) => [...new Set(LEFT.reduce((t, r) => t.replace(r, ""), text).match(SUFFIX) ?? [])];
ok("IR-2b fail: the scan finds a suffixed name when one is there", suffixes("Welcome, Client A (Sample)").length === 1 && suffixes("Owner Representative (Sample) · Team (Sample)").length === 1 && !suffixes("Sample data · made up · Letter of invitation (Sample)").length);

// ------------------------------------------------------------------------------------------------ the demo reset
// A database seeded before IR-2b: the staff still carry the old seeded names (the seed never changes a staff row). The
// reset gives them the seed's names; a name a person changed is kept.
const staffName = (actor: string) => sql(`select display_name from platform_staff where actor_id = '${actor}'`);
sql(`update platform_staff set display_name = 'Representative (Sample)' where actor_id = 'user-R' returning id`);
sql(`update platform_staff set display_name = 'Case officer (Sample)' where actor_id = 'user-O' returning id`);
sql(`update platform_staff set display_name = 'Dan O. (own name)' where actor_id = 'user-T' returning id`);
// The Sample consultation type (DEMO-LINK) likewise: still named "Free consultation (Sample)" on such a database.
const typeName = () => sql(`select name from fo_consultation_type where slug = 'sample-free-consultation' and deleted_at is null`);
sql(`update fo_consultation_type set name = 'Free consultation (Sample)' where slug = 'sample-free-consultation' returning id`);
const hdr = { "content-type": "application/json", "x-actor": "user-A" };
const reset = await fetch(`${BASE}/api/demo/reset`, { method: "POST", headers: hdr, body: JSON.stringify({ confirm: "RESET" }) });
ok("IR-2b setup: Demo › Reset", reset.status < 300, { status: reset.status });
const started = await fetch(`${BASE}/api/demo/checkpoints/finished-story`, { method: "POST", headers: hdr, body: JSON.stringify({ confirm: "RESET" }) });
let state = "";
await until(async () => { state = ((await (await fetch(`${BASE}/api/demo/status`, { headers: hdr })).json()) as { story?: { state?: string } }).story?.state ?? ""; return state === "done" || state === "failed"; }, 900_000);   // SE-3: the story opens two more cases; demo-golden.sh's own 15 minutes
ok("IR-2b setup: Demo › Load the finished story", started.status === 202 && state === "done", { status: started.status, state });
const caseId = sql(`select coalesce((select id::text from runtime_case where reference = 'SAMPLE-VV-FAMILY-1' limit 1), '')`);
ok("IR-2b setup: the family case SAMPLE-VV-FAMILY-1 exists", !!caseId);
ok("IR-2b pass: the reset renames Sample staff still holding their old seeded name, with an audit line each", staffName("user-R") === "Elena Marchetti" && staffName("user-O") === "Jordan Reyes"
  && Number(sql(`select count(*) from audit_event where action = 'platform.staff.renamed'`)) >= 2, { R: staffName("user-R"), O: staffName("user-O") });
ok("IR-2b fail: a name a person changed is kept by the reset", staffName("user-T") === "Dan O. (own name)", { T: staffName("user-T") });
ok("IR-2b pass: the reset renames the Sample consultation type still holding its old seeded name, with an audit line", typeName() === "Introductory consultation"
  && Number(sql(`select count(*) from audit_event where action = 'booking_type.updated' and actor = 'system:demo-reset'`)) >= 1, { type: typeName() });
sql(`update platform_staff set display_name = 'Daniel Osei' where actor_id = 'user-T' returning id`);
// The finished story's own words: the release 1 copies and the Paper copy still match their saved read-backs.
const storyWords = JSON.stringify(((await (await fetch(`${BASE}/api/demo/status`, { headers: hdr })).json()) as { story?: unknown }).story ?? "");
ok("IR-2b pass: the 4 release 1 IMM 5257 copies still count as validated in Adobe and read back equal under the new names (saved hashes recomputed by familyFactsHash, the filled values unchanged)", /4 validated in Adobe on the Mac and read back equal/.test(storyWords));
ok("IR-2b pass: Kiran Raman's Paper IMM 5257 still matches its saved read-back (validated in Adobe and read back equal)", /Kiran Raman's Paper IMM 5257 was validated in Adobe on the Mac and read back equal/.test(storyWords));
const people = rawSql(`select s.label from case_participant p join answer_subject s on s.id = p.subject_id where p.case_id = '${caseId}' and p.role <> 'case' order by s.label`).trim().split("\n").filter(Boolean);
ok("IR-2b pass: the family case's people have realistic names, none with a \"(Sample)\" suffix", people.length >= 4 && people.every((n) => !/\(Sample\)/.test(n) && /^[A-Z][a-z]+ [A-Z][a-z]+$/.test(n)), people);

// Screens 4-7 (as IR-2a's check): a lead, an engaged prospect with a cleared conflict check, a retainer sent, the link.
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
await db.$disconnect();
const firmA = sql(`select id from platform_firm where key = 'sample-firm'`);
const [ownerId, ownerEmail] = sql(`select id || '|' || email from platform_staff where actor_id = 'user-R'`).split("|");
const session = await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: ownerEmail, secondStep: true }) })).json() as { token?: string };
if (!firmA || !session.token || fo.failed.length) { console.error("STOP  setup: the Sample firms or the local sign-in are missing (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
const tok = session.token;
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other checks
async function staff(method: string, path: string, body?: unknown, form?: FormData): Promise<Ans> {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { authorization: `Bearer ${tok}`, ...(form ? {} : { "content-type": "application/json" }) }, body: form ?? (body === undefined ? undefined : JSON.stringify(body)) });
  const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* not JSON */ } return { status: r.status, body: b, text };
}
const inbox = async (address: string) => ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(address)}`)).json().catch(() => ({}))) as { messages?: { body: string }[] }).messages ?? [];
const email = `ir2b.${run}@example.com`;
const pid = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firmA}', 'Noor${run}', 'Haddad', '${email}', 'test', now()) returning id`);
sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${firmA}', '${pid}', 'MANUAL', 'WEBSITE', '${ownerId}', 'ENGAGED', now(), 'test', 'test', now()) returning id`);
const prId = sql(`insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
  select gen_random_uuid(), '${firmA}', l.id, 'INDIVIDUAL', (select id from fo_stage where firm_id = '${firmA}' and pipeline = 'INDIVIDUAL' and key = 'ENGAGED'), '${pid}', '${pid}', '${ownerId}', 'test', now() from fo_lead l where l.person_id = '${pid}' returning id`);
sql(`insert into fo_stage_move (firm_id, prospect_id, to_stage_id, cause, by_actor) select firm_id, id, stage_id, 'PERSON', 'test' from fo_prospect where id = '${prId}' returning id`);
sql(`insert into fo_conflict_check (id, firm_id, party_kind, person_id, prospect_id, searched_name, searched_email, matches, result, checked_by) values (gen_random_uuid(), '${firmA}', 'PERSON', '${pid}', '${prId}', 'Noor${run} Haddad', '${email}', '[]', 'NO_CONFLICT', '${ownerId}') returning id`);
const form = new FormData();
form.set("name", `IR-2b retainer ${run}`);
form.set("file", new Blob([new Uint8Array(buildDocx(["Client {client.name}", "{#fees}", "{label}: {amount}", "{/fees}"])).buffer as ArrayBuffer], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), "ir2b.docx");
sql(`update fo_retainer_template set active = false where firm_id = '${firmA}'`);
const tpl = await staff("POST", "/front-office/retainer-templates", undefined, form);
const draft = await staff("POST", `/front-office/prospects/${prId}/retainers`, { templateId: tpl.body?.id, fees: [{ label: "Deposit on signing", amountMinor: 150000, when: "ON_SIGNING" }] });
const send = draft.body?.id ? await staff("POST", `/front-office/retainers/${draft.body.id}/send`, { expectedVersion: 1 }) : draft;
let token = "";
await until(async () => { token = (await inbox(email)).map((m) => m.body.match(SIGN_LINK)?.[1]).find(Boolean) ?? ""; return !!token; }, 15_000);
ok("IR-2b setup: a prospect, its retainer sent and the client's signing link (FO-5, FO-6)", !!draft.body?.id && send.status < 300 && !!token, { tpl: tpl.status, draft: draft.text.slice(0, 160), send: send.status });

// ------------------------------------------------------------------------------------------------ the walk
const browser = await chromium.launch(launchLib.chromiumOptions());
const errors: string[] = [];
const newPage = async (staffSession: boolean): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  if (staffSession) await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), tok);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  return p;
};
const firm = await newPage(true), client_ = await newPage(false);
const SCREENS: { n: string; page: Page; path: string; ready: RegExp }[] = [
  { n: "3 Home", page: firm, path: "/home", ready: /./ },
  { n: "3 Plan and billing", page: firm, path: "/settings/billing", ready: /plus tax\./ },   // copy batch C-2, row 41: the lead line's words
  { n: "4 Pipeline", page: firm, path: "/front-office/pipeline", ready: new RegExp(`Noor${run}`) },
  { n: "4 Leads", page: firm, path: "/front-office/leads", ready: /./ },
  { n: "5 Prospect", page: firm, path: `/front-office/prospects/${prId}`, ready: new RegExp(`Noor${run}`) },
  { n: "6 Retainer, sent", page: firm, path: `/front-office/retainers/${draft.body?.id}`, ready: /./ },
  { n: "7 Client signs by one link", page: client_, path: `/sign/${token}`, ready: /./ },
  // UI-9: the case page is tabs, each its own address; the scenes' parts are read on the tab that holds them.
  { n: "8 Case, overview", page: firm, path: `/cases/${caseId}`, ready: /SAMPLE-VV-FAMILY-1/ },
  { n: "8 Case, people and filings", page: firm, path: `/cases/${caseId}/people`, ready: /SAMPLE-VV-FAMILY-1/ },
  { n: "8 Case, documents", page: firm, path: `/cases/${caseId}/documents`, ready: /SAMPLE-VV-FAMILY-1/ },
  { n: "8 and 10 Case, forms", page: firm, path: `/cases/${caseId}/forms`, ready: /SAMPLE-VV-FAMILY-1/ },
  { n: "8 Case, review", page: firm, path: `/cases/${caseId}/findings`, ready: /SAMPLE-VV-FAMILY-1/ },
  { n: "10 Case, submission", page: firm, path: `/cases/${caseId}/submission`, ready: /SAMPLE-VV-FAMILY-1/ },
  { n: "8 Case, notes", page: firm, path: `/cases/${caseId}/notes`, ready: /SAMPLE-VV-FAMILY-1/ },
  { n: "9 Questionnaire", page: firm, path: `/cases/${caseId}/questionnaire`, ready: /./ },
];
for (const s of SCREENS) {
  await s.page.goto(`${BASE}${s.path}`);
  await s.page.waitForLoadState("networkidle");
  const ready = await s.page.waitForFunction((src) => new RegExp(src).test(document.body.innerText) && document.body.innerText.length > 300, s.ready.source, { timeout: 20_000 }).then(() => true, () => false);
  ok(`IR-2b setup, screen ${s.n}: the page loaded`, ready, { url: s.page.url() });
  const left = suffixes(await s.page.evaluate(() => document.body.innerText));
  ok(`IR-2b pass, screen ${s.n} (${s.path.replace(/[0-9a-f]{32}\.[\w-]{43}/, "<token>")}): no "(Sample)" suffix after a reset`, ready && left.length === 0, left);
}

// The case's form copies keep the "Validated copy uploaded back" lock (forms.tsx).
await firm.goto(`${BASE}/cases/${caseId}/forms`); await firm.waitForLoadState("networkidle"); // UI-9: the form copies are on the Forms tab
const lock = firm.getByRole("button", { name: "Validated copy uploaded back" });
await lock.first().waitFor({ timeout: 20_000 }).catch(() => undefined);
ok("IR-2b pass: on the family case, \"Validated copy uploaded back\" still shows", await lock.count() > 0 && await lock.first().isVisible(), { count: await lock.count() });
ok("IR-2b pass: no page error on the walk", errors.length === 0, errors.slice(0, 5));
await browser.close();
// Last, as a second reset empties the story the walk read: a type name a person changed is kept by the reset.
sql(`update fo_consultation_type set name = 'First call (own name)' where slug = 'sample-free-consultation' returning id`);
const reset2 = await fetch(`${BASE}/api/demo/reset`, { method: "POST", headers: hdr, body: JSON.stringify({ confirm: "RESET" }) });
ok("IR-2b fail: a consultation type name a person changed is kept by the reset", reset2.status < 300 && typeName() === "First call (own name)", { status: reset2.status, type: typeName() });
sql(`update fo_consultation_type set name = 'Introductory consultation' where slug = 'sample-free-consultation' returning id`);
process.exit(summary() ? 1 : 0);
