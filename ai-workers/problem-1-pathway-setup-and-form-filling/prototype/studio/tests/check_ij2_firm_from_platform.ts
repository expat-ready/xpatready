// IJ-2 (P-841; design/front-door-concept-2026-11-25.md §5, the identity join, part 2; R1.3): the case side reads a firm and
// its people from the platform tables (api/src/firms.ts: platform_firm, platform_staff, platform_staff_credential,
// platform_role_grant, platform_role_permission), never from samples/firms.json, which only the Local seed reads. Each rule
// has a pass and a fail.
//   1. without a server: no case-side file reads samples/firms.json (the checker names a planted read); the simulated case
//      people carry their firm key; the person-id rule of the contract takes a staff id.
//   2. the isolated copy, through the API (local sign-in stand-in):
//      a. a firm made by sign-up: its Owner, before any licence record, is refused in words about the licence (never
//         "not staff of a firm"); after saving their own licence record, opens a case (201), the case is the new firm's,
//         and its team names the Owner as representative of record with the saved licence; a changed licence number is
//         read at once (no copy kept);
//      b. the Sample firm, now from its platform rows: user-O opens a case with user-R as representative (the firm's
//         default), and a deactivated person is neither offered nor accepted as representative;
//      c. another firm's session on the new firm's case: 404.
// No model call, US$0. Run from prototype/ (never :4400; run-suites.sh reads the next line, then stops the copy):
//   zsh studio/tools/isolated.sh rt_ij2 4592 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ij2_firm_from_platform.ts 4592 xr_studio_rt_ij2
// By hand: start with --ttl 60, run tsx with --tsconfig studio/api/tsconfig.json, then isolated.sh rt_ij2 4592 stop.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { RUNTIME_ACTORS } from "../api/src/core.ts";
import { caseIdOfStaff, firmById, firmKeyOfActor, simulatedFirmKey } from "../api/src/firms.ts";
import { withFirm } from "../api/src/platform/firm-scope.ts";
import { openingTeam, representativeCategoryKey, type Firm } from "../engine/runtime/team.ts";
import { NewCase } from "../contracts/runtime.ts";

const [PORT, DB] = process.argv.slice(2);
if (PORT === "4400") { console.log("refused: never the demo on :4400"); process.exit(2); }
let pass = 0, fail = 0;
const ok = (label: string, cond: boolean, info?: unknown) => { if (cond) { pass++; console.log(`PASS  ${label}`); } else { fail++; console.log(`FAIL  ${label}  ${JSON.stringify(info ?? "").slice(0, 400)}`); } };
const STUDIO = join(import.meta.dirname, "..");

// ------------------------------------------------------------------------------- 1. without a server
/** The Local seed and the one Sample-key list allowed to read the file (each with its reason). */
const ALLOWED: Record<string, string> = {
  "api/src/platform/seed-sample-firms.ts": "the Local seed: writes the Sample firms' platform rows",
  "api/src/platform/web-address/firm-created.ts": "a one-off backfill command: finds the Sample firms by key behind the walls (no case-side read)",
};
/** Files under the given folders whose code (not comments) reads samples/firms.json. */
export function firmsJsonReaders(files: { path: string; text: string }[]): string[] {
  const code = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map((l) => l.replace(/(^|[^:"'`])\/\/.*$/, "$1")).join("\n");
  return files.filter((f) => /["'`][^"'`\n]*firms\.json["'`]|"samples",\s*"firms\.json"/.test(code(f.text))).map((f) => f.path);
}
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? (n === "node_modules" ? [] : walk(p)) : /\.(ts|tsx|mts)$/.test(n) ? [p] : []; });
const sources = ["api/src", "engine", "ports"].flatMap((d) => walk(join(STUDIO, d))).map((p) => ({ path: relative(STUDIO, p), text: readFileSync(p, "utf8") }));
const readers = firmsJsonReaders(sources);
ok("IJ-2 pass (static): no case-side file reads samples/firms.json; only the Local seed and the Sample-key backfill do", readers.every((r) => r in ALLOWED) && readers.includes("api/src/platform/seed-sample-firms.ts"), readers);
const firmsTs = sources.find((s) => s.path === "api/src/firms.ts")!.text;
ok("IJ-2 pass (static): firms.ts reads the platform tables (platform firm, staff, role permissions) and no file", /platformFirm\.findUnique/.test(firmsTs) && /platformStaff\.findMany/.test(firmsTs) && /platformRolePermission/.test(firmsTs) && !/readFileSync|firms\.json"/.test(firmsTs.replace(/^\/\/.*$/gm, "")));
ok("IJ-2 fail (static): a planted read of the file, in code, is named; one in a comment is not",
  JSON.stringify(firmsJsonReaders([{ path: "x.ts", text: `const f = readFileSync(join(STUDIO, "samples", "firms.json"), "utf8");` }, { path: "y.ts", text: `// read samples/firms.json once\nconst a = 1;` }, { path: "z.ts", text: `const p = "../samples/firms.json";` }])) === JSON.stringify(["x.ts", "z.ts"]));
const callers = sources.filter((s) => /from "(\.\.?\/)+firms\.ts"/.test(s.text));
ok("IJ-2 pass (static): of firms.ts's callers, only the demo reset and its golden check use the Local seed's Sample firm list",
  callers.length >= 10 && callers.filter((s) => /sampleFirmKeys|readSampleFirms/.test(s.text)).map((s) => s.path).sort().join() === "api/src/demo-golden-check.ts,api/src/demo.ts",
  callers.filter((s) => /sampleFirmKeys|readSampleFirms/.test(s.text)).map((s) => s.path));
const sample = JSON.parse(readFileSync(join(STUDIO, "samples", "firms.json"), "utf8")) as { firms: { key: string; users: { id: string }[] }[] };
ok("IJ-2 pass (simulated people): each simulated case person carries the firm the Local seed puts them in",
  sample.firms.every((f) => f.users.every((u) => simulatedFirmKey({ id: u.id }) === f.key)));
ok("IJ-2 fail (simulated people): a client and a configuration person are in no firm", simulatedFirmKey({ id: "user-P" }) === null && simulatedFirmKey({ id: "user-A" }) === null && firmKeyOfActor(RUNTIME_ACTORS.find((a) => a.id === "user-P")!) === null);
ok("IJ-2 pass (ids): an invited person's case-side id is their staff id in lower case; a seeded one keeps their actor id",
  caseIdOfStaff({ id: "0A0A0A0A-0000-4000-8000-000000000001", actorId: null }) === "0a0a0a0a-0000-4000-8000-000000000001" && caseIdOfStaff({ id: "x", actorId: "user-R" }) === "user-R");
// Review I1: IMM 5476's category is the library's option key, whether the record holds the seed's key or the screen's label.
ok("IJ-2 pass (I1): the Licences screen's \"College member (CICC)\" and the seed's \"rcic\" both give the library's key rcic",
  representativeCategoryKey("College member (CICC)") === "rcic" && representativeCategoryKey("rcic") === "rcic" && representativeCategoryKey(" RCIC ") === "rcic");
ok("IJ-2 fail (I1, breaker r2 m1): a type the library's key is not known for (a lawyer, a paralegal, a notary, free text near the College label) gives none, so the form asks",
  ["Lawyer (law society)", "Paralegal (law society)", "Notary (Chambre des notaires du Québec)", "Sample type", "", "Paralegal (CICC)", "Not a College member (CICC)", "college member, struck off", "College member"].every((t) => representativeCategoryKey(t) === null));
// Breaker M1: left out, the case officers are one (the first who is not a representative, as the dialog shows), never all.
const people = (n: number): Firm => ({ key: "k", name: "F", solo: false, users: [{ id: "user-R", name: "R", duties: ["case", "represent", "firm_admin"], licence: { body: "CICC", category: "rcic", number: "R1" } },
  ...Array.from({ length: n }, (_, i) => ({ id: `user-O${i}`, name: `O${i}`, duties: ["case" as const], licence: null }))] });
const many = openingTeam(people(40), {}), none = openingTeam(people(0), {});
ok("IJ-2 pass (M1): a firm with 40 case officers opens with one officer by default (the first), the representative as named",
  !("field" in many) && JSON.stringify(many.officers) === JSON.stringify(["user-O0"]) && many.representative === "user-R", many);
ok("IJ-2 fail (M1): with no case officer, the representative is also the case officer (a solo firm, as before)", !("field" in none) && JSON.stringify(none.officers) === JSON.stringify(["user-R"]), none);
// Review N2: firmById inside another firm's scope reads nothing (a database that throws on any read proves it).
const throwing = new Proxy({}, { get: () => new Proxy({}, { get: () => () => { throw new Error("read"); } }) }) as never;
const other = await withFirm("00000000-0000-4000-8000-000000000002", () => firmById(throwing, "00000000-0000-4000-8000-000000000001").then((f) => f, (e) => String(e)));
ok("IJ-2 fail (N2): inside another firm's scope, a firm's people are not read (null, no query)", other === null, other);
const own = await withFirm("00000000-0000-4000-8000-000000000001", () => firmById(throwing, "00000000-0000-4000-8000-000000000001").then((f) => f, (e) => String(e)));
ok("IJ-2 pass (N2): in its own firm's scope, the firm is read (the query runs)", own === "Error: read", own);
const base = { combinationId: crypto.randomUUID(), reference: "IJ2-REF", clientActor: "user-P", principal: { displayName: "Sample Client" } };
ok("IJ-2 pass (contract): a staff id can be named as the representative of record and as a case officer",
  NewCase.safeParse({ ...base, representative: "0a0a0a0a-0000-4000-8000-000000000001", caseOfficers: ["user-O", "0a0a0a0a-0000-4000-8000-000000000002"] }).success);
ok("IJ-2 fail (contract): anything else (an e-mail, an upper-case id, a typed name) is refused as before",
  ["owner@firm.example.com", "0A0A0A0A-0000-4000-8000-000000000001", "Elena", "user-"].every((r) => !NewCase.safeParse({ ...base, representative: r }).success));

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
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const signIn = async (firmKey: string, who: { actorId?: string; email?: string }) => { const r = await api("POST", "/platform/session/local", {}, { firmKey, ...who, secondStep: true }); if (r.status !== 200) throw new Error(`sign-in ${firmKey}: ${r.status} ${JSON.stringify(r.body)}`); return r.body.token as string; };
  const run = Date.now().toString(36);

  // A firm made by sign-up (PF-5's public door; the code comes by the demo inbox).
  const email = `owner.ij2.${run}@example.com`, firmName = `Sample IJ2 Firm ${run}`;
  const pub = await api("GET", "/public/plans", {}); await wait(3300);
  await api("POST", "/public/signup", {}, { email, password: "Correct-horse-9!", firmName, countryCode: "CA", planCode: "team", acceptedTerms: (pub.body.terms ?? []).map((t: { id: string }) => t.id), formStamp: pub.body.formStamp });
  let mail: { subject: string; body: string } | undefined;
  for (let i = 0; i < 75 && !mail; i++) { await wait(200); mail = ((await api("GET", `/demo/platform-inbox?address=${encodeURIComponent(email)}`, {})).body.messages ?? []).find((m: { subject: string }) => m.subject === "Your Expat Ready verification code"); }
  const m = mail?.body.match(/sign-up\/verify#token=([A-Za-z0-9_-]{43})&code=(\d{6})/);
  const made = m ? await api("POST", "/public/signup/verify", {}, { token: m[1], code: m[2] }) : { status: 0, body: {} };
  const key: string = made.body?.firmKey ?? "";
  ok("setup: a firm is made by sign-up (not a Sample firm: not in samples/firms.json)", !!key && !sample.firms.some((f) => f.key === key), made);
  if (!key) return;
  const tN = await signIn(key, { email });
  const me = await api("GET", "/platform/me", { authorization: `Bearer ${tN}` });
  const ownerId = String(me.body?.staffId ?? "").toLowerCase();
  ok("setup: its Owner signs in (local stand-in)", !!tN && !!ownerId, me.status);

  const openable = async () => ((await api("GET", "/runtime/openable", { "x-actor": "user-O" })).body ?? []).find((r: { combination: string; startable: boolean }) => /Visitor visa/.test(r.combination) && r.startable);
  let vv = await openable();
  if (!vv) { execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "tests", "runtime", "setup_visitor_visa.ts"), PORT, DB], { stdio: ["ignore", "ignore", "inherit"], timeout: 600_000 }); vv = await openable(); }
  ok("setup: Visitor visa releasable on this copy", !!vv);
  const open = (h: Record<string, string>, ref: string, extra: Record<string, unknown> = {}) => api("POST", "/runtime/cases", h, { combinationId: vv?.combination_id, reference: ref, clientActor: "user-Q", principal: { displayName: `Sample Client ${ref}` }, ...extra });

  // a. the new firm: its people are its platform rows
  const firmRead = await api("GET", "/runtime/firm", { "x-staff-session": tN });
  ok("IJ-2 pass (a): the new firm's \"Open a case\" read answers 200 with its own name, its Owner listed by staff id, one person (solo)",
    firmRead.status === 200 && firmRead.body?.key === key && firmRead.body?.name === firmName && firmRead.body?.solo === true && firmRead.body?.users?.length === 1 && firmRead.body.users[0].id === ownerId && firmRead.body?.you?.id === ownerId, firmRead.body);
  const before = await open({ "x-staff-session": tN }, `IJ2-N0-${run}`);
  ok("IJ-2 fail (a): before any licence record, opening a case is refused in words about the licence (400, on the representative field), never \"not staff of a firm\"; nothing written",
    before.status === 400 && /no licensed representative/.test(JSON.stringify(before.body)) && !/not staff of a firm/.test(JSON.stringify(before.body)) && sql(`select count(*) from runtime_case where reference = 'IJ2-N0-${run}'`) === "0", before);
  const lic = await api("PUT", `/platform/staff/${ownerId}/credential`, { authorization: `Bearer ${tN}` }, { representativeType: "College member (CICC)", licensingBody: "CICC", licenceNumber: "R700001" });
  ok("setup (a): the Owner saves their own licence record as the Licences screen sends it (Sample)", lic.status < 300, lic);
  const opened = await open({ "x-staff-session": tN }, `IJ2-N1-${run}`);
  const cN = opened.body?.id as string;
  ok("IJ-2 pass (a): a firm made by sign-up opens a case (201)", opened.status === 201 && !!cN, opened);
  ok("IJ-2 pass (a): the case is the new firm's (its key and its platform firm id)", !!cN && sql(`select c.firm_key = '${key}' and c.firm_id = f.id from runtime_case c join platform_firm f on f.key = '${key}' where c.id = '${cN}'`) === "t");
  const team = cN ? await api("GET", `/runtime/cases/${cN}/team`, { "x-staff-session": tN }) : { status: 0, body: null };
  ok("IJ-2 pass (a): its team names the Owner as representative of record, with the saved licence; IMM 5476's category is the library's key (rcic), never the screen's label (review I1)",
    team.status === 200 && team.body?.representative?.id === ownerId && team.body?.representative?.licence?.number === "R700001" && team.body?.firm?.key === key && team.body?.imm5476?.facts?.["representative.representative_category"] === "rcic", team.body);
  await api("PUT", `/platform/staff/${ownerId}/credential`, { authorization: `Bearer ${tN}` }, { representativeType: "Lawyer (law society)", licensingBody: "Law Society of Ontario", licenceNumber: "R700002" });
  const team2 = cN ? await api("GET", `/runtime/cases/${cN}/team`, { "x-staff-session": tN }) : { status: 0, body: null };
  ok("IJ-2 pass (a): a changed licence number is read at once (the platform record, no copy kept)", team2.body?.representative?.licence?.number === "R700002", team2.body?.representative);
  ok("IJ-2 fail (a, I1): a type with no known library key (a lawyer) puts no category on IMM 5476 (asked), never the label", team2.body?.imm5476?.facts?.["representative.representative_category"] == null && team2.body?.imm5476?.facts?.["representative.membership_id"] === "R700002", team2.body?.imm5476);
  // Breaker M1 through the API: two Case officers in the firm; left out, the case gets one officer.
  const nFirm = sql(`select id from platform_firm where key = '${key}'`);
  for (const n of [1, 2]) {
    const sid = sql(`insert into platform_staff (id, firm_id, email, display_name, status, updated_at) values (gen_random_uuid(), '${nFirm}', 'off${n}.ij2.${run}@example.com', 'Sample Officer ${n}', 'ACTIVE', now()) returning id`);
    sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${nFirm}', '${sid}', 'CASE_OFFICER', 'check:ij2')`);
  }
  const two = await open({ "x-staff-session": tN }, `IJ2-N2-${run}`);
  ok("IJ-2 pass (M1): with two Case officers in the firm and none named, the case opens with exactly one officer", two.status === 201 && (two.body?.team?.officers ?? []).length === 1, two.body?.team ?? two.body);

  // b. the Sample firm, from its platform rows
  const sOpen = await open({ "x-actor": "user-O" }, `IJ2-S1-${run}`);
  ok("IJ-2 pass (b): user-O opens a Sample firm case; the representative is the firm's default (user-R) and user-O the officer",
    sOpen.status === 201 && sOpen.body?.team?.representative?.id === "user-R" && (sOpen.body?.team?.officers ?? []).some((o: { id: string }) => o.id === "user-O"), sOpen.body?.team ?? sOpen.body);
  const tId = sql(`select id from platform_staff where actor_id = 'user-T'`);
  sql(`update platform_staff set status = 'DEACTIVATED' where id = '${tId}'`);
  try {
    const sFirm = await api("GET", "/runtime/firm", { "x-actor": "user-R" });
    const tRow = (sFirm.body?.users ?? []).find((u: { id: string }) => u.id === "user-T");
    ok("IJ-2 fail (b): a deactivated person (user-T) is not offered on \"Open a case\" (neither representative nor officer), but keeps their name (breaker m4)",
      sFirm.status === 200 && !!tRow && tRow.left === true && tRow.may_represent === false && tRow.may_be_officer === false && tRow.name && (sFirm.body?.users ?? []).some((u: { id: string; may_represent: boolean }) => u.id === "user-R" && u.may_represent), tRow);
    const asRep = await open({ "x-actor": "user-R" }, `IJ2-S2-${run}`, { representative: "user-T" });
    // AG1-LICENCE (AG-1-51): the refusal now reads the person's status first, so it says they left (tests/check_ag1_licence.ts).
    ok("IJ-2 fail (b): a deactivated person is refused as representative of record (400, in words: they left the firm), nothing written",
      asRep.status === 400 && /has left the firm, so cannot be the representative of record/.test(JSON.stringify(asRep.body)) && sql(`select count(*) from runtime_case where reference = 'IJ2-S2-${run}'`) === "0", asRep);
  } finally { sql(`update platform_staff set status = 'ACTIVE' where id = '${tId}'`); }
  const back = await open({ "x-actor": "user-R" }, `IJ2-S3-${run}`, { representative: "user-T" });
  ok("IJ-2 pass (b): active again, user-T is accepted as representative of record (201)", back.status === 201 && back.body?.team?.representative?.id === "user-T", back.body?.team ?? back.body);

  // c. another firm
  const tR = await signIn("sample-firm", { actorId: "user-R" });
  const cross = cN ? await api("GET", `/runtime/cases/${cN}`, { "x-staff-session": tR }) : { status: 0, body: null };
  ok("IJ-2 fail (c): the Sample firm's Owner on the new firm's case is 404", cross.status === 404, cross.status);
}

if (PORT && DB) await throughApi(); else console.log("INFO  part 2 skipped: no <port> <db> given");
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
