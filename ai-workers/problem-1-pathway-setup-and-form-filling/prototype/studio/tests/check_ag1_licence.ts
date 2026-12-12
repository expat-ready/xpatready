// AG1-LICENCE (R1.92, C6.11; AG-1-32, AG-1-51, AG-1-58, AG-1-68, AG-7-104; P-967): forms and reviews carry the lead
// representative's current licence, never a departed person's, and a firm may set a default lead representative. Each
// rule has a pass and a fail.
//   1. without a server (engine rules): a person who left is refused as representative in words about leaving; their
//      case's IMM 5476 licence part, contact block and firm-record answers are empty; the readiness line says they left,
//      with a key of its own (a pass of "not reviewed" never covers it).
//   2. the isolated copy, through the API (Sample firm, local sign-in stand-in):
//      a. IMM 5476's representative licence is the platform licence record's number; after the number changes, the next
//         read shows the new one;
//      b. the representative deactivated: the block is empty, the CRITICAL line "The representative of record has left
//         the firm: choose a new one." shows on Ready to file, and a review is refused 409 in those words; active again,
//         none of it;
//      c. the firm setting "Default lead representative for new cases": an unlicensed person is refused 422 (nothing
//         saved); a licensed one is saved and a new case opened with no representative named gets them; a person who may
//         not change settings is 403; with no default set, the setting gives nothing (the case opens as before the
//         setting existed: the firm's one licensed head, else "Open a case" asks).
// No model call, US$0. Run from prototype/ (never :4400; run-suites.sh reads the next line, then stops the copy):
//   zsh studio/tools/isolated.sh rt_ag1lic 4593 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ag1_licence.ts 4593 xr_studio_rt_ag1lic
// By hand: start with --ttl 60, run tsx with --tsconfig studio/api/tsconfig.json, then isolated.sh rt_ag1lic 4593 stop.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { filingReadiness, passKeys } from "../engine/runtime/readiness.ts";
import { cannotRepresent, openingTeam, representativeAnswers, representativeContact, representativeFacts, representativeLeft, representativeLicence, REPRESENTATIVE_LEFT, type Firm, type Member } from "../engine/runtime/team.ts";

const [PORT, DB] = process.argv.slice(2);
if (PORT === "4400") { console.log("refused: never the demo on :4400"); process.exit(2); }
let pass = 0, fail = 0;
const ok = (label: string, cond: boolean, info?: unknown) => { if (cond) { pass++; console.log(`PASS  ${label}`); } else { fail++; console.log(`FAIL  ${label}  ${JSON.stringify(info ?? "").slice(0, 400)}`); } };
const STUDIO = join(import.meta.dirname, "..");

// ------------------------------------------------------------------------------- 1. engine rules
const lic = { body: "CICC", category: "rcic", number: "R100001" };
const firm = (left: boolean): Firm => ({ key: "k", name: "Sample Firm", solo: false, office: { city: "Toronto" }, users: [
  { id: "rep", name: "Sample Rep", duties: left ? [] : ["case", "represent"], licence: left ? null : lic, family_name: "Rep", email: "rep@example.com", ...(left ? { left: true as const } : {}) },
  { id: "head", name: "Sample Head", duties: ["case", "represent", "firm_admin"], licence: { ...lic, number: "R100002" } },
] });
const team: Member[] = [{ userId: "rep", role: "LEAD_REPRESENTATIVE", assignedBy: "head", assignedAt: new Date("2026-12-01T00:00:00Z"), endedAt: null, endedBy: null, endReason: null }];
ok("AG1-LICENCE pass (engine): an active licensed representative gives IMM 5476's licence part, contact block and firm-record answers",
  representativeFacts(firm(false), team)?.["representative.membership_id"] === "R100001" && !!representativeContact(firm(false), team, false)?.["person.family_name"]
  && representativeLicence(firm(false), team)?.["representative.membership_id"] === "R100001" && representativeAnswers(firm(false), team, "case-1", false).length > 0 && !representativeLeft(firm(false), team));
ok("AG1-LICENCE fail (engine): a representative who left gives nothing: licence part, contact block, licence and answers are empty (never their old facts)",
  representativeFacts(firm(true), team) === null && representativeContact(firm(true), team, false) === null && representativeLicence(firm(true), team) === null
  && representativeAnswers(firm(true), team, "case-1", false).length === 0 && representativeLeft(firm(true), team));
ok("AG1-LICENCE fail (engine): a person no longer in the firm at all counts as left; a case with no representative does not",
  representativeLeft({ ...firm(false), users: firm(false).users.filter((u) => u.id !== "rep") }, team) && !representativeLeft(firm(false), []));
ok("AG1-LICENCE fail (engine): a person who left is refused as representative in words about leaving, even named on a new case",
  /has left the firm/.test(cannotRepresent(firm(true), "rep") ?? "") && JSON.stringify(openingTeam(firm(true), { representative: "rep" })).includes("has left the firm"));
ok("AG1-LICENCE pass (engine): an active licensed person may represent (no words)", cannotRepresent(firm(false), "rep") === null);
const base = { filing: "f1", forms: [], reviewed: true, factsKey: "abc", today: "2026-12-12" };
const leftLine = filingReadiness({ ...base, representativeLeft: true }).warns.find((w) => w.code === "representative_review");
ok("AG1-LICENCE pass (engine): the representative left → a CRITICAL readiness line in the row's words, even with a review recorded; not ready",
  leftLine?.severity === "critical" && leftLine.words.endsWith(REPRESENTATIVE_LEFT) && REPRESENTATIVE_LEFT === "The representative of record has left the firm: choose a new one." && !filingReadiness({ ...base, representativeLeft: true }).ready, leftLine);
ok("AG1-LICENCE fail (engine): with the representative active and the review recorded, no such line",
  !filingReadiness(base).warns.some((w) => w.words.endsWith(REPRESENTATIVE_LEFT)));
const notReviewed = filingReadiness({ ...base, reviewed: false });
const oldPass = { code: "representative_review" as const, keys: passKeys(notReviewed, "representative_review"), reason: "Passed before the person left", by: "head", at: "2026-12-11T00:00:00Z" };
ok("AG1-LICENCE fail (engine): a pass written for \"not reviewed\" does not cover the left line (its key is its own)",
  filingReadiness({ ...base, reviewed: false, representativeLeft: true, passes: [oldPass] }).warns.some((w) => w.words.endsWith(REPRESENTATIVE_LEFT)) && filingReadiness({ ...base, reviewed: false, passes: [oldPass] }).warns.every((w) => w.code !== "representative_review"), oldPass.keys);

// ------------------------------------------------------------------------------- 2. the isolated copy
async function throughApi() {
  const BASE = `http://localhost:${PORT}`;
  const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin", "/usr/lib/postgresql/16/bin", "/usr/local/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
  const sql = (q: string) => execFileSync(join(BIN, "psql"), ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio", "-d", DB, "-XAtq", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();
  type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any
  const api = async (method: string, path: string, h: Record<string, string>, body?: unknown): Promise<Res> => {
    const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...h }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ }
    return { status: r.status, body: b };
  };
  const signIn = async (actorId: string) => { const r = await api("POST", "/platform/session/local", {}, { firmKey: "sample-firm", actorId, secondStep: true }); if (r.status !== 200) throw new Error(`sign-in ${actorId}: ${r.status} ${JSON.stringify(r.body)}`); return r.body.token as string; };
  const run = Date.now().toString(36);
  const openable = async () => ((await api("GET", "/runtime/openable", { "x-actor": "user-O" })).body ?? []).find((r: { combination: string; startable: boolean }) => /Visitor visa/.test(r.combination) && r.startable);
  let vv = await openable();
  if (!vv) { execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "tests", "runtime", "setup_visitor_visa.ts"), PORT, DB], { stdio: ["ignore", "ignore", "inherit"], timeout: 600_000 }); vv = await openable(); }
  ok("setup: Visitor visa releasable on this copy", !!vv);
  const open = (ref: string, extra: Record<string, unknown> = {}) => api("POST", "/runtime/cases", { "x-actor": "user-O" }, { combinationId: vv?.combination_id, reference: ref, clientActor: "user-Q", principal: { displayName: `Sample Client ${ref}` }, ...extra });
  const tId = sql(`select id from platform_staff where actor_id = 'user-T'`), oId = sql(`select id from platform_staff where actor_id = 'user-O'`);
  const number0 = sql(`select licence_number from platform_staff_credential where staff_id = '${tId}'`);
  ok("setup: user-T (Sample) is a licensed person with a licence record; user-O has none", !!tId && !!number0 && sql(`select count(*) from platform_staff_credential where staff_id = '${oId}'`) === "0");

  // a. the licence is the platform record's, read at each render
  const opened = await open(`AG1L-A-${run}`, { representative: "user-T" });
  const cId = opened.body?.id as string;
  ok("setup (a): a case opens with user-T as representative of record", opened.status === 201 && opened.body?.team?.representative?.id === "user-T", opened.body?.team ?? opened.body);
  const teamOf = async () => (await api("GET", `/runtime/cases/${cId}/team`, { "x-actor": "user-O" })).body;
  const t1 = await teamOf();
  ok("AG1-LICENCE pass (a): IMM 5476's representative licence (the case team's IMM 5476 block) is the platform licence record's number",
    t1?.imm5476?.facts?.["representative.membership_id"] === number0, t1?.imm5476);
  const number1 = `R9${run.slice(-5)}`;
  sql(`update platform_staff_credential set licence_number = '${number1}' where staff_id = '${tId}'`);
  try {
    const t2 = await teamOf();
    ok("AG1-LICENCE pass (a): after the record's number changes, the next render shows the new number", t2?.imm5476?.facts?.["representative.membership_id"] === number1 && t2?.representative?.licence?.number === number1, t2?.imm5476?.facts);
    ok("AG1-LICENCE fail (a): the old number is shown nowhere any more (no copy kept)", !JSON.stringify(t2).includes(number0));
  } finally { sql(`update platform_staff_credential set licence_number = '${number0}' where staff_id = '${tId}'`); }

  // b. the representative leaves
  const leftLines = async () => (((await api("GET", `/runtime/cases/${cId}/prepare`, { "x-actor": "user-O" })).body?.readiness ?? []) as { filing: string; warns: { code: string; severity: string; words: string }[] }[])
    .flatMap((r) => r.warns).filter((w) => w.words.endsWith(REPRESENTATIVE_LEFT));
  const before = await leftLines();   // the prepare view makes the case's filings on its first read
  const filingId = sql(`select id from filing where case_id = '${cId}' and active order by created_at limit 1`);
  ok("setup (b): the case has a filing (made by the prepare view's first read), and no left line while user-T is active", !!filingId && before.length === 0, before);
  const review = () => api("POST", `/runtime/filings/${filingId}/review`, { "x-actor": "user-O" }, { facts_hash: "0".repeat(64) });
  sql(`update platform_staff set status = 'DEACTIVATED' where id = '${tId}'`);
  try {
    const t3 = await teamOf(), lines = await leftLines(), r3 = await review();
    ok("AG1-LICENCE pass (b): the representative deactivated → IMM 5476's representative block is empty (no licence part, the number nowhere)",
      t3?.imm5476?.facts === null && !JSON.stringify(t3).includes(number0), t3);
    ok("AG1-LICENCE pass (b): Ready to file shows the CRITICAL line \"The representative of record has left the firm: choose a new one.\"", lines.length > 0 && lines.every((w) => w.severity === "critical"), lines);
    ok("AG1-LICENCE pass (b): a review is refused 409 in those words, nothing recorded",
      r3.status === 409 && JSON.stringify(r3.body).includes(REPRESENTATIVE_LEFT) && sql(`select count(*) from filing_review where filing_id = '${filingId}'`) === "0", r3);
  } finally { sql(`update platform_staff set status = 'ACTIVE' where id = '${tId}'`); }
  const t4 = await teamOf(), lines4 = await leftLines(), r4 = await review();
  ok("AG1-LICENCE fail (b): active again, the block is filled, no left line, and a review is not refused for leaving",
    t4?.imm5476?.facts?.["representative.membership_id"] === number0 && lines4.length === 0 && !JSON.stringify(r4.body).includes(REPRESENTATIVE_LEFT), { status: r4.status, body: r4.body });

  // c. the default lead representative
  const tR = await signIn("user-R"), tO = await signIn("user-O");
  const put = (token: string, staffId: string | null) => api("PUT", "/platform/settings/default-lead-representative", { authorization: `Bearer ${token}` }, { staffId });
  const stored = () => sql(`select coalesce((select value::text from platform_firm_setting s join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.key = 'case_team.default_lead_representative'), 'none')`);
  try {
    await put(tR, null);
    const unlicensed = await put(tR, oId);
    ok("AG1-LICENCE fail (c): the default setting refuses an unlicensed person (422 on staffId), nothing saved",
      unlicensed.status === 422 && unlicensed.body?.code === "NOT_LICENSED" && !!unlicensed.body?.fields?.staffId && ["none", "null"].includes(stored()), unlicensed);
    const notAllowed = await put(tO, tId);
    ok("AG1-LICENCE fail (c): a person without agent/settings:edit cannot change it (403), nothing saved", notAllowed.status === 403 && ["none", "null"].includes(stored()), notAllowed.status);
    const read = await api("GET", "/platform/settings/default-lead-representative", { authorization: `Bearer ${tO}` });
    ok("AG1-LICENCE pass (c): anyone of the firm reads it: none by default, with the licensed people as choices (user-T in, user-O out)",
      read.status === 200 && read.body?.staffId === null && read.body.choices.some((c: { staffId: string }) => c.staffId === tId) && !read.body.choices.some((c: { staffId: string }) => c.staffId === oId) && read.body.canChange === false, read.body);
    const noDefault = await open(`AG1L-C0-${run}`);
    ok("AG1-LICENCE fail (c): with no default set, the setting gives nothing: the case opens as before it existed (the Sample firm's one licensed head, user-R), never user-T",
      noDefault.status === 201 && noDefault.body?.team?.representative?.id === "user-R", noDefault.body?.team ?? noDefault.body);
    const set = await put(tR, tId);
    ok("AG1-LICENCE pass (c): a licensed person is saved as the default (200, stored, named)", set.status === 200 && set.body?.staffId === tId && set.body?.name && stored().includes(tId), set);
    const withDefault = await open(`AG1L-C1-${run}`);
    ok("AG1-LICENCE pass (c): a new case opened with no representative named gets the default as lead representative",
      withDefault.status === 201 && withDefault.body?.team?.representative?.id === "user-T", withDefault.body?.team ?? withDefault.body);
    const named = await open(`AG1L-C2-${run}`, { representative: "user-R" });
    ok("AG1-LICENCE pass (c): a representative named when opening still wins over the default (pre-filled, never forced)", named.status === 201 && named.body?.team?.representative?.id === "user-R", named.body?.team ?? named.body);
    sql(`update platform_staff set status = 'DEACTIVATED' where id = '${tId}'`);
    try {
      const gone = await open(`AG1L-C3-${run}`);
      ok("AG1-LICENCE fail (c): a default who has since left is passed over (the case opens with the firm's head, never the departed person)",
        gone.status === 201 && gone.body?.team?.representative?.id === "user-R", gone.body?.team ?? gone.body);
    } finally { sql(`update platform_staff set status = 'ACTIVE' where id = '${tId}'`); }
  } finally { await put(tR, null); }
  ok("cleanup: the default is none again", ["none", "null"].includes(stored()), stored());
}

if (PORT && DB) await throughApi(); else console.log("INFO  part 2 skipped: no <port> <db> given");
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
