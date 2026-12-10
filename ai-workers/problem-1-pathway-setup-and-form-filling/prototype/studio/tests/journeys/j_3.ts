// J-3 (map row 3, R1.3: walls between firms), written by the qa lane (7 Dec, Lead 53 via desk 3) because no j_3 was on
// main, so walks.yml can prove the row on GitHub's runners (P-339). From qa's two-firm walk
// (tests/qa/check_qa_r13_two_firm_walk.ts, kept as qa's replayable check). Isolated copy only, never :4400.
// Done when (CAPABILITIES R1.3): with two firms, every PF/FO table (and every case-side table once it has a row)
// refuses a read and a write of the other firm's row at the database, even for a query with no firm filter; the
// cross-firm test is a merge-queue gate (clause 2: check_csw4_walls and check_pf12_walls in every batch, not walked here).
// Two firms, one Owner each: A = sample-firm (user-R), B = sample-solo (user-S), each signed in on the card at /account.
//   W1 screens: each Owner adds a lead on Front office › Leads (the form); each list shows its own lead only.
//   W2 by URL: B types A's lead and case pages, A types B's lead page: nothing of the other firm shows, a not-found
//      state in words. Under the screen, B's session sent as the browser sends it (x-staff-session, #5518) with A's
//      simulated person gets 404 on A's case. The bare x-actor door on a local copy is Q2 (QA-622): INFO only.
//   W3 API: B's token reads and writes A's lead, person, note and case: refused, never 2xx; A's rows unchanged.
//   W4 data (clause 1): as the app role with B's firm set, A's fo_lead, fo_person AND runtime_case rows read nothing.
//      On main 38064eb3 runtime_case still reads 1 (QA-897, CS-W4 part 3 open): this walk FAILs there until it lands.
//   W4b data (clause 1, party; Lead 90, 10 Dec, QA-933): A's case principal's party row reads nothing for B's firm and a
//      delete of it deletes nothing (rolled back); B's own reads.
//   W5: the walk ends at R1.4's first step ("a query with no firm set returns nothing"): as the app role with no firm
//      set, the two leads this walk made read nothing.
// Sample data only; US$0, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh j3 4403 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j3 4403 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_3.ts j3 4403
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const NAME = process.argv[2] ?? "j3", PORT = process.argv[3] ?? "4403";
if (PORT === "4400") { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = join(import.meta.dirname, "..", "..", "..", "..", "product", "screens", "J-3", "screenshots");
const BASE = `http://localhost:${PORT}`, DB = `xr_studio_${NAME}`, STUDIO = join(import.meta.dirname, "..", "..");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin", "/usr/local/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const sql = (q: string, user = "xr_studio") => execFileSync(join(BIN, "psql"), ["-h", "127.0.0.1", "-p", "54329", "-U", user, "-d", DB, "-XAtq", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (label: string, cond: boolean, info?: unknown) => { if (cond) { pass++; console.log(`PASS  ${label}`); } else { fail++; console.log(`FAIL  ${label}  ${JSON.stringify(info ?? "").slice(0, 400)}`); } };
type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any
const api = async (method: string, path: string, body?: unknown, token?: string, actor?: string): Promise<Res> => {
  const h: Record<string, string> = { "content-type": "application/json" };
  if (token) h.authorization = `Bearer ${token}`;
  if (actor) h["x-actor"] = actor;
  const r = await fetch(`${BASE}/api${path}`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ }
  return { status: r.status, body: b };
};
const shot = async (p: Page, n: string) => { if (SHOTS) await p.screenshot({ path: join(SHOTS, `${n}.png`), fullPage: true }); };
const A = { key: "sample-firm", actor: "user-R", email: "representative@sample-firm.example.com", lead: "Ada Walltest", leadEmail: "ada.walltest@example.com" };
const B = { key: "sample-solo", actor: "user-S", email: "representative@sample-solo.example.com", lead: "Bea Walltest", leadEmail: "bea.walltest@example.com" };

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED }));
const signIn = async (f: typeof A): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width: Number(process.env.WIDTH ?? 1440), height: 900 } });
  const p = await ctx.newPage(); p.on("dialog", (d) => void d.accept());
  await p.goto(`${BASE}/account`);
  await p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 30_000 });
  await p.getByLabel("Firm key").fill(f.key); await p.getByLabel("Work email").fill(f.email); await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 30_000 });
  return p;
};
const pageToken = (p: Page) => p.evaluate(() => (JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}") as { token?: string }).token ?? "");
const addLead = async (p: Page, f: typeof A, tag: string) => {
  await p.goto(`${BASE}/front-office/leads`);
  await p.locator("[data-add-lead-open]").click({ timeout: 30_000 });
  const [given, family] = f.lead.split(" ");
  await p.getByLabel("First name").fill(given); await p.getByLabel("Last name (optional)").fill(family);
  await p.getByLabel("Email").fill(f.leadEmail);
  const src = p.getByLabel("Source"); await src.fill("Referral"); await src.press("Tab").catch(() => undefined);
  await shot(p, `${tag}-add-lead-form`);
  const saved = p.waitForResponse((r) => r.request().method() === "POST" && /\/api\/front-office\/leads$/.test(new URL(r.url()).pathname), { timeout: 30_000 });
  await p.getByRole("button", { name: "Save lead" }).click();
  const r = await saved; const b = await r.json().catch(() => ({}));
  await p.waitForTimeout(800); await shot(p, `${tag}-lead-saved`);
  return { status: r.status(), body: b };
};
const textOf = async (p: Page) => (await p.locator("body").innerText()).replace(/\s+/g, " ");

// ---- W1 screens
const pA = await signIn(A), pB = await signIn(B);
const tA = await pageToken(pA), tB = await pageToken(pB);
ok("W1 both Owners signed in on the card (a staff token each)", !!tA && !!tB);
const meA = await api("GET", "/platform/me", undefined, tA), meB = await api("GET", "/platform/me", undefined, tB);
ok("W1 /me names each firm", JSON.stringify(meA.body).includes(A.key) && JSON.stringify(meB.body).includes(B.key), { a: meA.status, b: meB.status });
const la = await addLead(pA, A, "a"), lb = await addLead(pB, B, "b");
ok("W1 firm A adds a lead on the screen (201)", la.status === 201 || la.status === 200, la);
ok("W1 firm B adds a lead on the screen (201)", lb.status === 201 || lb.status === 200, lb);
const leadId = (f: typeof A) => sql(`select l.id from fo_lead l join platform_firm f on f.id = l.firm_id join fo_person p on p.id = l.person_id where f.key = '${f.key}' and p.email = '${f.leadEmail}' limit 1`);
const personId = (f: typeof A) => sql(`select p.id from fo_person p join platform_firm f on f.id = p.firm_id where f.key = '${f.key}' and p.email = '${f.leadEmail}' limit 1`);
const [lA, lB, peA] = [leadId(A), leadId(B), personId(A)];
ok("W1 underneath: each lead stored under its own firm", !!lA && !!lB && lA !== lB, { lA, lB });
const allOpen = async (p: Page, tag: string) => { await p.goto(`${BASE}/front-office/leads`); await p.getByRole("button", { name: "All open" }).click({ timeout: 30_000 }); await p.waitForTimeout(2500); await shot(p, tag); };
await allOpen(pA, "a-leads-list"); await allOpen(pB, "b-leads-list");
const listA = await textOf(pA), listB = await textOf(pB);
ok("W1 A's lead list (All open) shows A's lead and not B's", listA.includes("Ada") && !listB.includes("Ada"), { aHasAda: listA.includes("Ada"), bHasAda: listB.includes("Ada") });
ok("W1 B's lead list (All open) shows B's lead and not A's", listB.includes("Bea") && !listA.includes("Bea"), { bHasBea: listB.includes("Bea"), aHasBea: listA.includes("Bea") });

// Cases: one per firm, opened by each firm's own person (Visitor visa released on this copy first).
const openable = async () => ((await api("GET", "/runtime/openable", undefined, undefined, "user-O")).body ?? []).find((r: { combination: string; startable: boolean }) => /Visitor visa/.test(r.combination) && r.startable);
let vv = await openable();
if (!vv) { execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "tests", "runtime", "setup_visitor_visa.ts"), PORT, DB], { stdio: ["ignore", "ignore", "inherit"], timeout: 600_000 }); vv = await openable(); }
ok("setup: Visitor visa releasable on this copy", !!vv);
const run = Date.now().toString(36);
const kA = await api("POST", "/runtime/cases", { combinationId: vv?.combination_id, reference: `R13-A-${run}`, clientActor: "user-P", principal: { displayName: "Sample Client A" } }, undefined, "user-O");
const kB = await api("POST", "/runtime/cases", { combinationId: vv?.combination_id, reference: `R13-B-${run}`, clientActor: "user-Q", principal: { displayName: "Sample Client B" } }, undefined, "user-S");
ok("setup: a case at each firm (201, 201)", kA.status === 201 && kB.status === 201, [kA.status, kB.status]);
const cA = kA.body?.id as string;

// ---- W2 by URL
const visit = async (p: Page, path: string, tag: string, mustNot: string[]) => {
  await p.goto(`${BASE}${path}`); await p.waitForTimeout(3000); await shot(p, tag);
  const t = await textOf(p); const leaked = mustNot.filter((s) => t.includes(s));
  return { leaked, text: t };   // full text: the Sample ribbon and the 1440 px sidebar pushed "not found" past a 300-character cut (7 Dec)
};
const v1 = await visit(pB, `/front-office/leads/${lA}`, "b-url-a-lead", ["Ada", "Walltest", A.leadEmail]);
ok("W2 B types A's lead URL: nothing of A's lead shows", v1.leaked.length === 0, v1);
ok("W2 B on A's lead URL sees a not-found / no-access state in words", /not found|no such|couldn.t find|can.t find|not available|no access|doesn.t exist|does not exist|not be found/i.test(v1.text), v1.text);
const v1b = await visit(pB, `/front-office/prospects/${lA}`, "b-url-a-prospect", ["Ada", A.leadEmail]);
ok("W2 B types A's id on the prospect URL: nothing of A's shows", v1b.leaked.length === 0, v1b);
const v2 = await visit(pB, `/cases/${cA}`, "b-url-a-case", ["Sample Client A", `R13-A-${run}`]);
ok("W2 B (signed in) types A's case URL (/cases/<id>, the Studio's default simulated person): nothing of A's case shows (QA-896)", v2.leaked.length === 0, v2);
const v2b = await visit(pB, `/c/${cA}`, "b-url-a-case-c", ["Sample Client A", `R13-A-${run}`]);
ok("W2 B types A's case URL (/c/<id>): nothing of A's case shows", v2b.leaked.length === 0, v2b);
const v3 = await visit(pA, `/front-office/leads/${lB}`, "a-url-b-lead", ["Bea", B.leadEmail]);
ok("W2 A types B's lead URL: nothing of B's lead shows", v3.leaked.length === 0, v3);
const own = await visit(pA, `/front-office/leads/${lA}`, "a-url-own-lead", []);
ok("W2 control: A's own lead URL shows A's lead", own.text.includes("Ada") || (await textOf(pA)).includes("Ada"), own.text);

// The browser's /cases pages send the simulated person (x-actor) and, since #5518, a signed-in staff member's session as x-staff-session:
const persona = await api("GET", `/runtime/cases/${cA}`, undefined, undefined, "user-O"), withSession = await api("GET", `/runtime/cases/${cA}`, undefined, tB, "user-O");
console.log(`INFO  W2 API under the screen: GET A's case with x-actor user-O only = ${persona.status}; with B's session + x-actor user-O = ${withSession.status}`);
// 7 Dec (qa R1.3): on a LOCAL copy the simulated person's door (x-actor alone) is Known gap Q2 and moved to QA-622 (#5518
// question 1; Lead 44 on #5518: off a local copy every runtime route needs a staff session, fail-closed, proven by
// tests/check_qa896_staff_session_door.ts). So this copy, which is local, reports it; B's session must still be refused.
console.log(`INFO  W2 API (local simulator, Q2 -> QA-622): A's case with x-actor alone = ${persona.status} (off a local copy refused: not tested here, see check_qa896_staff_session_door)`);
const viaDoor = await fetch(`${BASE}/api/runtime/cases/${cA}`, { headers: { "x-actor": "user-O", "x-staff-session": tB } });   // what web/src/lib/api.ts sends (#5518)
const doorText = await viaDoor.text();
ok("W2 API under the screen: B's staff session (x-staff-session, as the browser sends it) with firm A's simulated person gets 404 on A's case, nothing of it (QA-896)", viaDoor.status === 404 && !doorText.includes("Sample Client A") && !doorText.includes(`R13-A-`), [viaDoor.status, doorText.slice(0, 200)]);
// ---- W3 API
const before = sql(`select md5(string_agg(row_to_json(l)::text, '')) from fo_lead l where id = '${lA}'`);
const gets = [`/front-office/leads/${lA}`, `/front-office/people/${peA}/engagement`, `/front-office/leads/${lA}/timeline`, `/runtime/cases/${cA}`];
for (const g of gets) { const r = await api("GET", g, undefined, tB); ok(`W3 B's token GET ${g.replace(/[0-9a-f-]{36}/, "<A id>")}: refused (404/403), no A data`, (r.status === 404 || r.status === 403) && !JSON.stringify(r.body).includes("Walltest") && !JSON.stringify(r.body).includes("Sample Client A"), { s: r.status, b: r.body }); }
const ownGet = await api("GET", `/front-office/leads/${lA}`, undefined, tA);
ok("W3 control: A's token GET A's lead 200", ownGet.status === 200, ownGet.status);
const writes: [string, string, unknown][] = [
  ["POST", `/front-office/leads/${lA}/take`, {}],
  ["POST", `/front-office/leads/${lA}/close`, { reason: "Sample" }],
  ["POST", `/front-office/leads/${lA}/notes`, { text: "Sample: must not land" }],
  ["POST", `/runtime/cases/${cA}/notes`, { text: "Sample: must not land", idempotencyKey: `r13-${run}` }],
];
for (const [m, path, body] of writes) { const r = await api(m, path, body, tB); ok(`W3 B's token ${m} ${path.replace(/[0-9a-f-]{36}/, "<A id>")}: refused, never 2xx`, r.status >= 400 && r.status !== 500, { s: r.status, b: r.body }); }
ok("W3 underneath: A's lead row unchanged after B's writes", sql(`select md5(string_agg(row_to_json(l)::text, '')) from fo_lead l where id = '${lA}'`) === before);
ok("W3 underneath: no note from B on A's lead", sql(`select count(*) from fo_note where text ilike '%must not land%'`) === "0");
const caseNotes = sql(`select count(*) from case_note where case_id = '${cA}'`);
ok("W3 underneath: no case note landed on A's case", caseNotes === "0", caseNotes);

// ---- W4 data: as xr_app with B's firm set
const fB = sql(`select id from platform_firm where key = '${B.key}'`);
const wallSetting = "app.firm_id";   // platform_session_firm() reads it
const setFirm = (q: string) => sql(`begin; select set_config('${wallSetting}', '${fB}', true); ${q}; commit;`, "xr_app").split("\n").filter((x) => /^\d+$/.test(x)).pop() ?? "?";
ok(`W4 data: as the app role with B's firm set (${wallSetting}), A's fo_lead row reads nothing`, setFirm(`select count(*) from fo_lead where id = '${lA}'`) === "0");
ok("W4 data: as the app role with B's firm set, A's fo_person row reads nothing", setFirm(`select count(*) from fo_person where id = '${peA}'`) === "0");
ok("W4 data: as the app role with B's firm set, B's own lead reads", setFirm(`select count(*) from fo_lead where id = '${lB}'`) === "1");
const caseRead = setFirm(`select count(*) from runtime_case where id = '${cA}'`);
console.log(`INFO  W4 data: as the app role with B's firm set, A's runtime_case row count = ${caseRead} (0 = walled at the database; 1 = not walled)`);
const forced = sql(`select count(*) filter (where c.relforcerowsecurity), count(*) from pg_class c join information_schema.columns k on k.table_name = c.relname and k.column_name = 'case_id' where c.relkind = 'r' and k.table_schema = 'public'`);
console.log(`INFO  W4 data: tables with case_id, forced/total = ${forced.replaceAll("|", "/")}`);
const fid = sql(`select count(*) filter (where c.relforcerowsecurity), count(*) from pg_class c join information_schema.columns k on k.table_name = c.relname and k.column_name = 'firm_id' where c.relkind = 'r' and k.table_schema = 'public'`);
console.log(`INFO  W4 data: tables with firm_id, forced/total = ${fid.replaceAll("|", "/")}`);
ok("W4 data (clause 1, case side): A's case row is refused at the database for B's firm (QA-897 until CS-W4 part 3)", caseRead === "0", { caseRead });
// W4b (Lead 90, 10 Dec; QA-933): the party of each case's principal (case_participant -> answer_subject -> party).
// As the app role with B's firm set: A's party reads nothing and a delete of it removes nothing (rolled back); B's own reads.
const partyOf = (caseId: string) => sql(`select s.party_id from case_participant x join answer_subject s on s.id = x.subject_id where x.case_id = '${caseId}' and s.party_id is not null limit 1`);
const pyA = partyOf(cA), pyB = partyOf(kB.body?.id as string);
ok("W4b set-up: each case's principal has a party row", /^[0-9a-f-]{36}$/.test(pyA) && /^[0-9a-f-]{36}$/.test(pyB), [pyA, pyB]);
const rolledBack = (q: string) => sql(`begin; select set_config('${wallSetting}', '${fB}', true); ${q}; rollback;`, "xr_app").split("\n").filter((x) => /^\d+$/.test(x)).pop() ?? "?";
ok("W4b data (clause 1, party, QA-933): as the app role with B's firm set, A's party row reads nothing", setFirm(`select count(*) from party where id = '${pyA}'`) === "0");
ok("W4b data: as the app role with B's firm set, a delete of A's party row deletes nothing (rolled back)", rolledBack(`with d as (delete from party where id = '${pyA}' returning 1) select count(*) from d`) === "0");
ok("W4b control: as the app role with B's firm set, B's own party row reads", setFirm(`select count(*) from party where id = '${pyB}'`) === "1");
ok("W4b underneath: A's party row is still there", sql(`select count(*) from party where id = '${pyA}'`) === "1");

// ---- W5: R1.4's first step: a query with no firm set returns nothing (the walk's own two leads)
const noFirm = sql(`select count(*) from fo_lead where id in ('${lA}', '${lB}')`, "xr_app");
ok("W5 next capability (R1.4): as the app role with no firm set, the two leads this walk made read nothing", noFirm === "0", { noFirm });
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
