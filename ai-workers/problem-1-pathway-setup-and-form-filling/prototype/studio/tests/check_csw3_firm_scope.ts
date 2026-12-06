// CS-W3 part 1 (Release 1 row R1.3; brief build-lead-c-briefs/CS-W3-1.md; spec design/cs-w3-spike-2026-11-16.md "Part 1's
// brief lines"; contract v0.1 §8 step 5b; P-575, P-588 (4)): the case side's door. Each named test has a pass and a fail.
//   1. a scratch database with every migration: the four lookups under forced walls with no firm set (DW2, DW3), and
//      xr_case_lookup's rights (DW8).
//   2. the door's decisions without a server (features/case-firm-door.ts passDoor with stand-in lookups): DW1's list
//      refusal, DW3's 409, DW9's "never overwrite another firm" (no route reaches it today: a firm's address serves only
//      public paths, PF-25), the link's session-before-token order.
//   3. the isolated copy this suite runs on, with the spike's walls on every case-side table that has firm_id
//      (tests/fixtures/csw3/csw3-spike-walls.sql, applied by this suite): DW1-DW4, DW9's send, DW10, through the API.
//   4. the census: the case-side files that query a case table (csw3-spike.sh census) are all on the allow-list, which
//      only shrinks (part 2 takes files off it); a planted unscoped file fails it.
//   5. parts 2 and 3 (the ruling "DW5 cases + PROVEN list, no edit to the area files"; contract v0.1 §8 steps 5b and 6):
//      DW5 each area's reads with the walls on; DW6 the form-copy queue in its case's firm; W1 the whole journey for both
//      Sample firms side by side; DW7 the demo reset per Sample firm, never another firm's rows (it runs last: it empties
//      the copy's workspace). The census holds the area files on PROVEN and the part 3 files on SETS_FIRM.
//   6. part 4 (Lead 26 on #5094): the ALLOW files move to PROVEN area by area, each area with its tables also walled
//      (tests/fixtures/csw3/csw3-part4-walls.sql): first the queue and notes (case-queue, case-notes/*), then the deadline reminders (case-deadlines/*, features/case-milestones, features/case-at-risk),
//      then export and Studio (case-export/exporter, case-reports, case-count, routes-data, sample-validated, studio).
// Needs Visitor visa released on the copy (it runs tests/runtime/setup_visitor_visa.ts when missing). No model call, US$0.
//   zsh studio/tools/isolated.sh rt_csw3 4496 start PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_csw3_firm_scope.ts 4496 xr_studio_rt_csw3
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { HttpException } from "@nestjs/common";
import { passDoor, TwoFirms, type DoorLookups } from "../api/src/features/case-firm-door.ts";
import { currentFirm, inRequest, setRequestFirm, withFirm } from "../api/src/platform/firm-scope.ts";

const PORT = process.argv[2] ?? "4496", DBNAME = process.argv[3] ?? "xr_studio_rt_csw3", BASE = `http://127.0.0.1:${PORT}`;
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", HOST = "127.0.0.1:54329", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const urlOf = (db: string, user = "xr_studio") => `postgresql://${user}@${HOST}/${db}`;
const sqlIn = (db: string, q: string, user?: string) => execFileSync(join(BIN, "psql"), [urlOf(db, user), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const errIn = (db: string, q: string, user?: string) => { try { sqlIn(db, q, user); return ""; } catch (e) { return String((e as { stderr?: string }).stderr ?? e); } };
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const sha = (x: string) => createHash("sha256").update(x).digest("hex");
const u = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const FNS = ["case_firm_id_of_key(text)", "case_firm_of_case(uuid)", "case_firm_of_link(text)", "case_firm_of_link_session(text)", "case_firm_of_client(text)", "case_other_firms_in_workspace(uuid, uuid[])"];

// ------------------------------------------------------------------------------------------ 1. the scratch database
function scratch() {
  const DB = `xr_studio_csw3_mig_${process.pid}`, sql = (q: string, user?: string) => sqlIn(DB, q, user), err = (q: string, user?: string) => errIn(DB, q, user);
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
  execFileSync(join(BIN, "createdb"), [...PG, DB]);
  try {
    for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-q", "-v", "ON_ERROR_STOP=1", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
    const [W, CMB, F1, F2, K1, K2, K4, L1, S1] = [u(1), u(2), u(3), u(4), u(11), u(12), u(14), u(21), u(31)];
    const H1 = sha("link-token-1"), HS1 = sha("session-token-1");
    // The rows the lookups read, written as a restore would (triggers and keys off); then the walls forced with no policy
    // for the app, so a plain read as xr_app with no firm set sees nothing.
    sql(`set session_replication_role = replica;
      insert into platform_firm (id, key, operating_name, country_code, contact_email, updated_at) values ('${F1}', 'sample-firm', 'Sample Firm', 'CA', 'a@sample-firm.example.com', now()), ('${F2}', 'sample-solo', 'Sample Solo', 'CA', 'a@sample-solo.example.com', now());
      insert into runtime_case (id, workspace_id, combination_id, reference, client_actor_id, created_by, firm_key, case_number, firm_id, client_id) values
        ('${K1}', '${W}', '${CMB}', 'W3-1', 'user-P', 'user-O', 'sample-firm', 'C-2026-00001', '${F1}', '${u(41)}'), ('${K2}', '${W}', '${CMB}', 'W3-2', 'user-Q', 'user-S', 'sample-solo', 'C-2026-00001', '${F2}', '${u(42)}');
      insert into person_link (id, workspace_id, case_id, subject_id, address, address_masked, address_given_by, token_hash, sent_by, expires_at) values ('${L1}', '${W}', '${K1}', '${u(51)}', 'a@example.com', 'a…@example.com', 'user-P', '${H1}', 'user-P', now() + interval '1 day');
      insert into person_link_session (id, link_id, token_hash, expires_at) values ('${S1}', '${L1}', '${HS1}', now() + interval '1 hour');
      alter table runtime_case enable row level security; alter table runtime_case force row level security;
      alter table person_link enable row level security; alter table person_link force row level security;
      alter table person_link_session enable row level security; alter table person_link_session force row level security;`);
    const app = (q: string) => sql(q, "xr_app"), firmOf = (f: string, arg: string) => app(`select coalesce(case_lookup.${f}(${arg})::text, 'none')`);

    // DW2: the link lookups.
    ok("CS-W3 DW2 (setup): as xr_app with no firm set, person_link, person_link_session and runtime_case read nothing (forced walls)",
      app(`select (select count(*) from person_link) + (select count(*) from person_link_session) + (select count(*) from runtime_case)`) === "0");
    ok("CS-W3 DW2 pass: the link token's and the session token's hashes each give the firm of the link's case, with no firm set",
      firmOf("case_firm_of_link", `'${H1}'`) === F1 && firmOf("case_firm_of_link_session", `'${HS1}'`) === F1);
    ok("CS-W3 DW2 fail: an unknown, empty, null, wildcard or injected hash gives nothing, and a link hash is no session hash (and back)",
      ["''", "null", "'%'", `'${sha("nope")}'`, `'${H1}'' or ''1''=''1'`, `upper('${H1}')`].every((h) => firmOf("case_firm_of_link", h) === "none" && firmOf("case_firm_of_link_session", h) === "none")
      && firmOf("case_firm_of_link_session", `'${H1}'`) === "none" && firmOf("case_firm_of_link", `'${HS1}'`) === "none");
    ok("CS-W3 DW2 fail: the app cannot read the tables through the lookup's policy (a SELECT on person_link_session as xr_app is still empty)",
      app(`select count(*) from person_link_session where token_hash = '${HS1}'`) === "0");

    // DW3: the case and client lookups.
    ok("CS-W3 DW3 pass: a case's firm, and a client's firm when their cases are in one firm", firmOf("case_firm_of_case", `'${K1}'`) === F1 && firmOf("case_firm_of_client", "'user-P'") === F1 && firmOf("case_firm_of_client", "'user-Q'") === F2);
    ok("CS-W3 DW3 fail: an unknown case or client gives nothing", firmOf("case_firm_of_case", `'${u(99)}'`) === "none" && firmOf("case_firm_of_client", "'user-Z'") === "none" && firmOf("case_firm_of_client", "'%'") === "none");
    sql(`set session_replication_role = replica; insert into runtime_case (id, workspace_id, combination_id, reference, client_actor_id, created_by, firm_key, case_number, firm_id, client_id) values ('${K4}', '${W}', '${CMB}', 'W3-4', 'user-P', 'user-S', 'sample-solo', 'C-2026-00002', '${F2}', '${u(43)}')`);
    const two = err(`select case_lookup.case_firm_of_client('user-P')`, "xr_app");
    ok("CS-W3 DW3 fail (ruling 1): a client whose cases are in two firms gets cardinality_violation (21000), never one firm or a list",
      /more than one firm/.test(two) && sql(`select 1 from pg_proc where proname = 'case_firm_of_client' and prosrc ~ '21000'`) === "1" && firmOf("case_firm_of_case", `'${K4}'`) === F2, two);

    // DW8: xr_case_lookup's rights.
    const R = "xr_case_lookup";
    const owned = sql(`select string_agg(n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', ',' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where p.proowner = '${R}'::regrole`);
    ok("CS-W3 DW8 pass: xr_case_lookup owns exactly the six lookup functions (CS-W1's one, part 1's four and the reset's count), all in case_lookup",
      owned === "case_lookup.case_firm_id_of_key(key text),case_lookup.case_firm_of_case(case_id uuid),case_lookup.case_firm_of_client(actor text),case_lookup.case_firm_of_link(token_hash text),case_lookup.case_firm_of_link_session(token_hash text),case_lookup.case_other_firms_in_workspace(ws uuid, firms uuid[])", owned);
    const defs = sql(`select string_agg(p.proname || ':' || p.prosecdef || ':' || array_to_string(p.proconfig, ';'), ' | ' order by p.proname) from pg_proc p where p.proowner = '${R}'::regrole`);
    ok("CS-W3 DW8 pass: each is SECURITY DEFINER with search_path pinned, pg_temp last (pg_proc.proconfig)",
      defs.split(" | ").length === 6 && defs.split(" | ").every((d) => d.endsWith(":true:search_path=pg_catalog, public, case_lookup, pg_temp")), defs);
    ok("CS-W3 DW8 pass: it cannot log in, is no superuser, passes no wall and owns no table",
      sql(`select rolcanlogin::text || rolsuper || rolbypassrls || (select count(*) from pg_class where relowner = r.oid) from pg_roles r where rolname = '${R}'`) === "falsefalsefalse0");
    ok("CS-W3 DW8 fail: it holds no INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES or table-wide SELECT anywhere",
      sql(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind in ('r', 'p', 'v') and n.nspname not in ('pg_catalog', 'information_schema')
        and (has_table_privilege('${R}', c.oid, 'INSERT') or has_table_privilege('${R}', c.oid, 'UPDATE') or has_table_privilege('${R}', c.oid, 'DELETE') or has_table_privilege('${R}', c.oid, 'TRUNCATE') or has_table_privilege('${R}', c.oid, 'REFERENCES') or has_table_privilege('${R}', c.oid, 'SELECT'))`) === "0");
    const cols = sql(`select string_agg(table_name || '.' || column_name, ',' order by table_name, column_name) from information_schema.column_privileges where grantee = '${R}' and privilege_type = 'SELECT'`);
    ok("CS-W3 DW8 pass: its only column SELECTs are the ones the lookups read, person_link.id among them",
      cols === "person_link.case_id,person_link.id,person_link.token_hash,person_link_session.link_id,person_link_session.token_hash,platform_firm.id,platform_firm.key,runtime_case.client_actor_id,runtime_case.firm_id,runtime_case.id,runtime_case.workspace_id"
      && sql(`select count(*) from information_schema.column_privileges where grantee = '${R}' and privilege_type <> 'SELECT'`) === "0", cols);
    const pols = sql(`select string_agg(c.relname || ':' || p.polname || ':' || p.polcmd::text || ':' || pg_get_expr(p.polqual, p.polrelid) || ':' || array_to_string(p.polroles::regrole[], '+'), ',' order by c.relname) from pg_policy p join pg_class c on c.oid = p.polrelid where c.relname in ('runtime_case', 'person_link', 'person_link_session')`);
    ok("CS-W3 DW8 pass: one role-only policy on each table the lookups read, for xr_case_lookup's reads only",
      pols === "person_link:case_lookup_read:r:true:xr_case_lookup,person_link_session:case_lookup_read:r:true:xr_case_lookup,runtime_case:case_lookup_read:r:true:xr_case_lookup", pols);
    ok("CS-W3 DW8 fail: no CREATE on public; PUBLIC holds no EXECUTE on any of the six; xr_data's members do",
      sql(`select has_schema_privilege('${R}', 'public', 'CREATE')`) === "f"
      && FNS.every((f) => sql(`select has_function_privilege('public', 'case_lookup.${f}', 'EXECUTE')::text || has_function_privilege('xr_app', 'case_lookup.${f}', 'EXECUTE')`) === "falsetrue"));
    ok("CS-W3 DW8 fail: the app's SET ROLE xr_case_lookup is refused, and signing in as it is refused",
      /permission denied to set role "xr_case_lookup"/.test(err(`set role ${R}`, "xr_app")) && /not permitted to log in/i.test(err("select 1", R)));
  } finally { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); }
}

// --------------------------------------------------------------------------------- 2. the door's decisions, no server
async function decisions() {
  const [A, B] = [u(101), u(102)], calls: string[] = [];
  const look = (o: Partial<DoorLookups> = {}): DoorLookups => ({
    ofActor: async (a) => { calls.push(`actor:${a.id}`); return a.id === "user-O" ? A : a.id === "user-S" ? B : null; },
    ofCase: async (id) => { calls.push(`case:${id}`); return id === u(11) ? A : null; },
    ofClient: async (id) => { calls.push(`client:${id}`); return id === "user-P" ? A : null; },
    ofLink: async (h) => { calls.push(`link:${h.slice(0, 6)}`); return h === sha("t".repeat(43)) ? A : null; },
    ofLinkSession: async (h) => { calls.push(`session:${h.slice(0, 6)}`); return h === sha("s".repeat(43)) ? A : null; },
    ...o,
  });
  const req = (method: string, path: string, headers: Record<string, string> = {}, body?: unknown) => ({ method, path, url: path, headers, body });
  const tag = (r: object) => inRequest(r, () => currentFirm());
  const status = async (r: ReturnType<typeof req>, l = look()) => { try { await passDoor(r, l); return 0; } catch (e) { return e instanceof HttpException ? e.getStatus() : -1; } };

  const staff = req("GET", "/api/runtime/cases", { "x-actor": "user-O" });
  ok("CS-W3 DW1 pass (door): a staff request is tagged with that person's firm", (await status(staff)) === 0 && tag(staff) === A);
  const noFirmList = req("GET", "/api/runtime/cases", { "x-actor": "user-O" }), noFirmCase = req("GET", `/api/runtime/cases/${u(11)}`, { "x-actor": "user-O" });
  const none = look({ ofActor: async () => null });
  ok("CS-W3 DW1 fail (door): a person with the case duty but no firm is refused the case list (403 NO_FIRM), never an empty 200; a case route is left untagged and answers as today (404 once walled)",
    (await status(noFirmList, none)) === 403 && (await status(noFirmCase, none)) === 0 && tag(noFirmCase) === undefined);
  const client = req("GET", `/api/runtime/cases/${u(11)}/people`, { "x-actor": "user-P" }), clientOther = req("GET", "/api/runtime/openable", { "x-actor": "client" });
  ok("CS-W3 DW3 pass (door): a client with a case in the path gets that case's firm; without one, the firm of their cases",
    (await status(client)) === 0 && tag(client) === A && (await status(clientOther)) === 0 && tag(clientOther) === A && calls.includes(`case:${u(11)}`) && calls.includes("client:user-P"));
  const two = look({ ofClient: async () => { throw new TwoFirms(); } });
  ok("CS-W3 DW3 fail (door, ruling 1): a client whose cases are in two firms gets 409 on a route with no case in its path",
    (await status(req("GET", "/api/runtime/openable", { "x-actor": "user-P" }), two)) === 409);
  const before = calls.length, clientList = { ...req("GET", "/api/runtime/cases", { "x-actor": "user-P" }), url: "/api/runtime/cases?client=user-Q" };
  const clientListTwo = req("GET", "/api/runtime/cases", { "x-actor": "user-P" });
  ok("CS-W3 DW3 fail (door, bk3 BR-1): on the case list a client is never looked up, tagged or refused by the door (never 409 or NO_FIRM), even with cases in two firms: the handler's own 403 answers",
    (await status(clientList)) === 0 && tag(clientList) === undefined && calls.length === before && (await status(clientListTwo, two)) === 0 && tag(clientListTwo) === undefined);
  const forged = req("GET", "/api/runtime/cases", { "x-actor": "user-O", "x-firm-id": B }, { firmId: B });
  ok("CS-W3 DW1 fail (door): a firm id the caller typed (a header, a body field) is never read: the tag is the person's own firm", (await status(forged)) === 0 && tag(forged) === A);
  const unknown = req("GET", "/api/runtime/cases", { "x-actor": "nobody" }), outside = req("GET", "/api/combinations", { "x-actor": "user-O" }), demo = req("POST", "/api/demo/reset", { "x-actor": "user-A" });
  ok("CS-W3 door: an unknown person, a configuration route and a demo route are left as they are (no tag, no refusal)",
    (await status(unknown)) === 0 && tag(unknown) === undefined && (await status(outside)) === 0 && tag(outside) === undefined && (await status(demo)) === 0 && tag(demo) === undefined);

  const sess = req("GET", "/api/link/me", { authorization: `Bearer ${"s".repeat(43)}` }, { token: "x".repeat(43) });
  const tok = req("POST", "/api/link/code/send", {}, { token: "t".repeat(43) }), badTok = req("POST", "/api/link/code/send", {}, { token: "short" });
  const tokWithStray = req("POST", "/api/link/open", { authorization: `Bearer ${"z".repeat(43)}` }, { token: "t".repeat(43) });
  ok("CS-W3 DW2 pass (door): a session route is tagged from its session only (a body token is never read there); a token door from the token's own hash",
    (await status(sess)) === 0 && tag(sess) === A && !calls.includes(`link:${sha("x".repeat(43)).slice(0, 6)}`) && (await status(tok)) === 0 && tag(tok) === A);
  ok("CS-W3 DW2 fail (door, breaker m1): on open, code/send and code a stray or unknown session header never picks the firm; the body token does",
    (await status(tokWithStray)) === 0 && tag(tokWithStray) === A && !calls.includes(`session:${sha("z".repeat(43)).slice(0, 6)}`));
  ok("CS-W3 DW2 fail (door): a malformed token is never looked up and leaves the request untagged (the route's own 404 or 401 as today)",
    (await status(badTok)) === 0 && tag(badTok) === undefined && !calls.some((c) => c === `link:${sha("short").slice(0, 6)}`));

  const tagged = req("POST", "/api/link/code/send", {}, { token: "t".repeat(43) });
  setRequestFirm(tagged, B);   // as PF-25's host routing would on firm B's own address
  ok("CS-W3 DW9 fail (door): a request already carrying another firm is refused (404) and keeps its firm, never overwritten", (await status(tagged)) === 404 && tag(tagged) === B);
  const same = req("POST", "/api/link/code/send", {}, { token: "t".repeat(43) });
  setRequestFirm(same, A);
  ok("CS-W3 DW9 pass (door): the same firm already set passes and stays", (await status(same)) === 0 && tag(same) === A);
}

// ------------------------------------------------------------------------------------------ 3. the API, walls on
type Res = { status: number; body: any };
const call = async (method: string, path: string, body?: unknown, actor: string | null = "user-O", auth?: string): Promise<Res> => {
  const h: Record<string, string> = { "content-type": "application/json" };
  if (actor) h["x-actor"] = actor;
  if (auth) h.authorization = `Bearer ${auth}`;
  const r = await fetch(`${BASE}/api${path}`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let b: any = text; try { b = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body: b };
};
const sql = (q: string, user?: string) => sqlIn(DBNAME, q, user);
const yearsAgo = (y: number) => { const d = new Date(); d.setUTCFullYear(d.getUTCFullYear() - y); return d.toISOString().slice(0, 10); };
const inbox = async (address: string) => ((await call("GET", `/demo/inbox?address=${encodeURIComponent(address)}`, undefined, null)).body?.messages ?? []) as { kind: string; link?: string; body?: string }[];
const tokenIn = (m: { kind: string; link?: string }[]) => /#t=([A-Za-z0-9_-]{43})/.exec(m.find((x) => x.kind === "link")?.link ?? "")?.[1] ?? "";
const codeIn = (m: { kind: string; body?: string }[]) => (/code is (\d{3}) (\d{3})/.exec(m.find((x) => x.kind === "code")?.body ?? "") ?? []).slice(1).join("");
const until = async (f: () => Promise<boolean> | boolean, ms = 30_000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await f()) return true; await new Promise((r) => setTimeout(r, 500)); } return false; };

async function api() {
  const openable = async () => ((await call("GET", "/runtime/openable")).body ?? []).find((r: { combination: string; startable: boolean }) => /Visitor visa/.test(r.combination) && r.startable);
  let vv = await openable();
  if (!vv) {
    execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "tests", "runtime", "setup_visitor_visa.ts"), PORT, DBNAME], { stdio: ["ignore", "ignore", "inherit"], timeout: 600_000 });
    vv = await openable();
  }
  if (!vv) { console.error("STOP  Visitor visa could not be released on this copy"); process.exit(2); }
  const run = Date.now().toString(36);
  const open = async (actor: string, client: string, tag: string) => {
    const c = await call("POST", "/runtime/cases", { combinationId: vv.combination_id, reference: `CSW3-${tag}-${run}`, clientActor: client, principal: { displayName: "Sample Client" } }, actor);
    return { status: c.status, id: c.body?.id as string, P: c.body?.people?.find((x: { role: string }) => x.role === "principal")?.subject_id as string };
  };
  // Before the walls: one case of each Sample firm (Client A at the firm, Client B at the solo practice).
  const k1 = await open("user-O", "user-P", "k1"), k2 = await open("user-S", "user-Q", "k2");
  ok("CS-W3 (setup): a case of each Sample firm opens before the walls", k1.status === 201 && k2.status === 201 && sql(`select count(distinct firm_id) from runtime_case where id in ('${k1.id}', '${k2.id}')`) === "2", [k1.status, k2.status]);
  execFileSync(join(BIN, "psql"), [urlOf(DBNAME), "-X", "-q", "-v", "ON_ERROR_STOP=1", "-f", join(STUDIO, "tests", "fixtures", "csw3", "csw3-spike-walls.sql")], { stdio: ["ignore", "ignore", "pipe"] });
  ok("CS-W3 (setup): the walls are on (7 case-side tables forced), and as xr_app with no firm set the cases read nothing",
    sql(`select count(*) from pg_class where relname in ('runtime_case', 'case_stage', 'firm_case_counter', 'case_decision', 'case_party_index', 'filing', 'party') and relrowsecurity and relforcerowsecurity`) === "7"
    && sql(`select count(*) from runtime_case`, "xr_app") === "0");

  // DW1: staff.
  const list = await call("GET", "/runtime/cases"), ids = (list.body?.cases ?? []).map((c: { id: string }) => c.id);
  const own = await call("GET", `/runtime/cases/${k1.id}`), other = await call("GET", `/runtime/cases/${k2.id}`), solo = await call("GET", `/runtime/cases/${k2.id}`, undefined, "user-S");
  ok("CS-W3 DW1 pass: with the walls on, the firm's officer lists and reads the firm's case, and the solo representative theirs",
    list.status === 200 && ids.includes(k1.id) && own.status === 200 && solo.status === 200, { list: list.status, own: own.status, solo: solo.status });
  ok("CS-W3 DW1 fail: the other firm's case is 404 (\"No such case.\") and never in the list", other.status === 404 && /No such case/.test(other.body?.detail ?? "") && !ids.includes(k2.id), other);
  const authorList = await call("GET", "/runtime/cases", undefined, "user-A");
  ok("CS-W3 DW1 fail: a person with no firm gets the door's 403 (NO_FIRM) on the case list, never an empty 200", authorList.status === 403 && authorList.body?.code === "NO_FIRM" && !Array.isArray(authorList.body?.cases), authorList);
  const opened = await open("user-O", "user-P", "walls");
  ok("CS-W3 DW1 pass: with the walls on, the officer opens a case (the first write, party, goes through: the spike's cause 1 is gone)", opened.status === 201 && sql(`select firm_key from runtime_case where id = '${opened.id}'`) === "sample-firm", opened);

  // DW3: the simulated client.
  const pOwn = await call("GET", `/runtime/cases/${k1.id}`, undefined, "user-P"), pOther = await call("GET", `/runtime/cases/${k2.id}`, undefined, "user-P");
  const pNoCase = await call("GET", "/runtime/openable", undefined, "user-P");
  // GET /runtime/openable refuses a client in its handler today (403, no case duty); the door must pass it through for
  // their one firm, so the answer is that handler's 403, never the door's 409 or NO_FIRM (the 409 is asserted below).
  ok("CS-W3 DW3 pass: the client reaches their own case with the walls on, and a route with no case in its path passes the door for their one firm (the handler's own answer, as today)",
    pOwn.status === 200 && pNoCase.status === 403 && !["CLIENT_IN_TWO_FIRMS", "NO_FIRM"].includes(pNoCase.body?.code), { own: pOwn.status, noCase: pNoCase.status, code: pNoCase.body?.code });
  ok("CS-W3 DW3 fail: another person's case is still 404", pOther.status === 404, pOther.status);

  // DW2 and DW9: a link and its session, with the walls on.
  const auditBefore = Number(sql(`select count(*) from audit_event where case_id = '${k1.id}'`));
  const added = await call("POST", `/runtime/cases/${k1.id}/people`, { role: "spouse_or_partner", displayName: "Sample Partner" });
  const auditAfter = Number(sql(`select count(*) from audit_event where case_id = '${k1.id}'`));
  const S = added.body?.subject_id as string;
  for (const [s, d] of [[k1.P, yearsAgo(40)], [S, yearsAgo(38)]]) await call("PUT", `/runtime/cases/${k1.id}/answers/${s}/person.date_of_birth`, { value: d, expectedId: null });
  const A = `partner.w3.${run}@example.com`;
  const sent = await call("POST", `/runtime/cases/${k1.id}/people/${S}/link`, { address: A }, "user-P");
  await until(async () => !!tokenIn(await inbox(A)));
  const t = tokenIn(await inbox(A));
  const codeSent = await call("POST", "/link/code/send", { token: t }, null);
  await until(async () => !!codeIn(await inbox(A)));
  const verified = await call("POST", "/link/code", { token: t, code: codeIn(await inbox(A)) }, null), session = verified.body?.session as string;
  ok("CS-W3 DW9 pass: with the walls on, \"Send to …\" and \"Send me a code\" work for the link's own case (PF-19r reads the case after the door set its firm)",
    sent.status < 300 && !!t && codeSent.status === 200 && verified.status < 300 && !!session, { sent: sent.status, codeSent: codeSent.status, verified: verified.status });
  const me = await call("GET", "/link/me", undefined, null, session), consent = await call("POST", "/link/consent", undefined, null, session);
  const q1 = await call("GET", `/link/cases/${k1.id}/people/${S}/questionnaire`, undefined, null, session), q2 = await call("GET", `/link/cases/${k2.id}/people/${S}/questionnaire`, undefined, null, session);
  ok("CS-W3 DW2 pass: the link session reads its own person's questions with the walls on", me.status === 200 && consent.status < 300 && q1.status === 200, { me: me.status, consent: consent.status, q1: q1.status, body: q1.body });
  ok("CS-W3 DW2 fail: the session never reaches another firm's case (404), an unknown token is 404 and an unknown session 401, as today",
    q2.status === 404 && (await call("POST", "/link/code/send", { token: "A".repeat(43) }, null)).status === 404 && (await call("GET", "/link/me", undefined, null, "B".repeat(43))).status === 401, q2);

  // DW4: two firms' requests interleaved never swap firms.
  const mixed = await Promise.all(Array.from({ length: 100 }, (_, i) => i % 2 ? call("GET", `/runtime/cases/${k2.id}`, undefined, "user-S") : call("GET", `/runtime/cases/${k1.id}`)));
  const swapped = mixed.filter((r, i) => r.status !== 200 || r.body?.id !== (i % 2 ? k2.id : k1.id));
  ok("CS-W3 DW4 pass: 100 interleaved requests of the two firms each read their own firm's case (a swapped firm would read 404 under the walls)", swapped.length === 0, swapped.slice(0, 3).map((r) => r.status));
  const crossed = await Promise.all(Array.from({ length: 40 }, (_, i) => i % 2 ? call("GET", `/runtime/cases/${k1.id}`, undefined, "user-S") : call("GET", `/runtime/cases/${k2.id}`)));
  ok("CS-W3 DW4 fail: interleaved requests for the other firm's case are each 404, never one that slipped through", crossed.every((r) => r.status === 404), crossed.map((r) => r.status).filter((s) => s !== 404));

  // DW10: AUD-1m's case id on a case route's audit line.
  ok("CS-W3 DW10 pass: with the walls on, the audit line of adding a person (a case route) carries its case id (core.ts caseIdOf reads the case as the door's firm)", added.status < 300 && auditAfter > auditBefore, { added: added.status, auditBefore, auditAfter });
  ok("CS-W3 DW10 fail: the same read with no firm set finds no case (what caseIdOf would get without the door, so the line would lose its case id)",
    sql(`select count(*) from runtime_case where id = '${k1.id}'`, "xr_app") === "0");

  // DW3 (ruling 1): Client A with a case at each firm.
  const k3 = await open("user-S", "user-P", "k3");
  const pList = await call("GET", "/runtime/cases", undefined, "user-P"), pNoCase2 = await call("GET", "/runtime/openable", undefined, "user-P"), pOwn2 = await call("GET", `/runtime/cases/${k1.id}`, undefined, "user-P");
  ok("CS-W3 DW3 fail (ruling 1): a client whose cases are in two firms gets 409 on a route with no case in its path, never an empty or mixed 200",
    k3.status === 201 && pNoCase2.status === 409 && pNoCase2.body?.code === "CLIENT_IN_TWO_FIRMS", { k3: k3.status, noCase: pNoCase2.status });
  // bk3 BR-1 (Lead 15, run 44898779984): a client asking the case list for anyone's cases (their own, another client's,
  // or a client with none) is refused 403 "not allowed", never 409, and the answer is the same whatever exists.
  const lOwn = await call("GET", "/runtime/cases?client=user-P", undefined, "user-P"), lOther = await call("GET", "/runtime/cases?client=user-Q", undefined, "user-P");
  const lNobody = await call("GET", "/runtime/cases?client=nobody-at-all", undefined, "user-P");
  const same = (r: Res) => JSON.stringify({ s: r.status, b: r.body });
  ok("CS-W3 DW3 fail (bk3 BR-1): a client with cases in two firms asking the case list for their own, another client's or no one's cases gets 403 each time, never 409, never a list",
    [pList, lOwn, lOther, lNobody].every((r) => r.status === 403 && !Array.isArray(r.body?.cases) && !["CLIENT_IN_TWO_FIRMS", "NO_FIRM"].includes(r.body?.code)), [pList, lOwn, lOther, lNobody].map((r) => r.status));
  ok("CS-W3 DW3 fail (bk3 BR-1): the refusal is word for word the same whether or not the cases asked for exist or are the client's (no hint)",
    same(lOwn) === same(lOther) && same(lOther) === same(lNobody) && same(pList) === same(lOwn), [lOwn, lOther, lNobody].map((r) => r.body));
  ok("CS-W3 DW3 pass (ruling 1): that client still opens each of their cases by its own address", pOwn2.status === 200 && (await call("GET", `/runtime/cases/${k3.id}`, undefined, "user-P")).status === 200);
  return { k1, k2, S, open };
}

// ------------------------------------------------------------------- 5. parts 2 and 3: the areas, background, the reset
// CS-W3 part 2 (the spike's re-size, accepted by the tech lead's ruling: "DW5 cases + PROVEN list, no edit to the ten
// files"): every case-side route runs in the door's firm (part 1), and PF-12's walled pool gives each transaction the
// firm of the scope that opened it, so the area files need no per-site edit. DW5 proves it per area with the walls on:
// each area's reads answer for the firm's own case and 404 for the other firm's; the census (section 4) then holds each
// area file on PROVEN, which only a file with no start-up, timer or queue entry may be on.
// CS-W3 part 3 (contract v0.1 §8 steps 5b and 6): the form-copy queue runs each job in its case's firm (DW6), the Sample
// case opens as the Sample firm (DW7, W1) and the demo reset deletes per Sample firm, never another firm's rows (DW7).
type Ctx = { k1: { id: string; P: string }; k2: { id: string; P: string }; S: string; open: (actor: string, client: string, tag: string) => Promise<{ status: number; id: string; P: string }> };
const AREAS: Record<string, { files: string[]; reads: string[] }> = {
  cases: { files: ["runtime", "case-changes", "team", "case-stages", "earlier-facts", "employer-link", "assessments"], reads: ["", "/questionnaire", "/team", "/stages", "/stages/next", "/earlier-facts", "/employer-cases", "/assessments"] },
  forms: { files: ["fill-case", "case-filings", "filing-changes"], reads: ["/forms", "/filings", "/filing-changes"] },
  review: { files: ["review-rounds", "findings", "filing-record", "release-update"], reads: ["/reviews", "/findings", "/filing-record", "/release-update"] },
  "evidence-links": { files: ["case-checklist", "case-documents", "document-review-counts", "case-prepare", "person-link"], reads: ["/checklist", "/checks", "/proposals", "/document-reviews/counts", "/prepare", "/people/privacy"] },
};
async function areas(c: Ctx) {
  for (const [area, a] of Object.entries(AREAS)) {
    const own = await Promise.all(a.reads.map((r) => call("GET", `/runtime/cases/${c.k1.id}${r}`))), other = await Promise.all(a.reads.map((r) => call("GET", `/runtime/cases/${c.k2.id}${r}`)));
    // The handler's own answer after it read the case (200, or 409 "Not possible now" where the case does not offer it,
    // as the employer link on a visitor case) proves the read ran in the case's firm; a 404 would mean it saw no case.
    const bad = own.map((r, i) => [a.reads[i] || "/", r.status, JSON.stringify(r.body).slice(0, 120)]).filter((x, i) => !(x[1] === 200 || (x[1] === 409 && /not-possible/.test(own[i].body?.type ?? ""))));
    ok(`CS-W3 DW5 pass (${area}): with the walls on, every ${area} read answers for the firm's own case (200, or its own 409) (${a.files.join(", ")})`, bad.length === 0, bad);
    const leak = other.map((r, i) => [a.reads[i] || "/", r.status]).filter((x) => x[1] !== 404);
    ok(`CS-W3 DW5 fail (${area}): the same reads of the other firm's case are each 404, never its rows`, leak.length === 0, leak);
  }
  const undo = await call("POST", `/runtime/cases/${c.k1.id}/changes/undo`, {}), undoOther = await call("POST", `/runtime/cases/${c.k2.id}/changes/undo`, {});
  ok("CS-W3 DW5 pass (cases): an undo on the firm's own case reaches the case with the walls on (its own answer, never 404 or a server error; case-changes)", undo.status !== 404 && undo.status < 500, undo);
  ok("CS-W3 DW5 fail (cases): an undo on the other firm's case is 404", undoOther.status === 404, undoOther.status);
}

// CS-W3 part 4 (Lead 26 on #5094, 5 Dec IST): the ALLOW files move to PROVEN area by area, each with more walls on
// (tests/fixtures/csw3/csw3-part4-walls.sql). Queue and notes: case-queue (PF-4's /api/platform/cases routes, the staff
// session's firm), case-notes/service, case-notes/timeline and case-notes/person-timeline (staff routes under the door,
// the same session's firm). With case_client, case_team_member, case_milestone and case_note also walled, each read and
// write answers for the firm's own case and client, and the other firm's is 404 and writes nothing.
async function queueAndNotes(c: Ctx) {
  execFileSync(join(BIN, "psql"), [urlOf(DBNAME), "-X", "-q", "-v", "ON_ERROR_STOP=1", "-f", join(STUDIO, "tests", "fixtures", "csw3", "csw3-part4-walls.sql")], { stdio: ["ignore", "ignore", "pipe"] });
  const QN = ["case_client", "case_team_member", "case_milestone", "case_note", "case_at_risk"];
  ok("CS-W3 part 4 (setup): the queue, notes and deadline walls are on (5 more tables forced), and as xr_app with no firm set they read nothing",
    sql(`select count(*) from pg_class where relname = any('{${QN.join(",")}}') and relrowsecurity and relforcerowsecurity`) === "5"
    && QN.every((t) => sql(`select count(*) from ${t}`, "xr_app") === "0") && Number(sql("select count(*) from case_client")) > 0);
  const tokenOf = async (actorId: string, firmKey: string) => (await call("POST", "/platform/session/local", { firmKey, actorId, secondStep: true }, null)).body?.token as string | undefined;
  const [tA, tB] = [await tokenOf("user-O", "sample-firm"), await tokenOf("user-S", "sample-solo")];
  const staff = (t: string | undefined, method: string, path: string, body?: unknown) => call(method, path, body, null, t);
  const clientOf = (k: string) => sql(`select client_id::text from runtime_case where id = '${k}'`);
  const [cl1, cl2] = [clientOf(c.k1.id), clientOf(c.k2.id)];
  const notesOf = (k: string) => Number(sql(`select count(*) from case_note where case_id = '${k}'`));

  // Notes (case-notes/service): add, list, people, versions, on a case and on its client.
  const before2 = notesOf(c.k2.id);
  const added = await staff(tA, "POST", `/runtime/cases/${c.k1.id}/notes`, { text: "Sample: CS-W3 part 4 note", idempotencyKey: `csw3p4-${c.k1.id}` });
  const key = added.body?.note?.id as string | undefined;
  const reads = await Promise.all([`/runtime/cases/${c.k1.id}/notes`, `/runtime/cases/${c.k1.id}/notes/people`, `/runtime/cases/${c.k1.id}/notes/${key}/versions`, `/runtime/clients/${cl1}/notes`].map((p) => staff(tA, "GET", p)));
  const cAdd = await staff(tA, "POST", `/runtime/clients/${cl1}/notes`, { text: "Sample: CS-W3 part 4 client note" });
  ok("CS-W3 part 4 pass (notes): with the walls on, the firm's officer adds a note on its own case and client, and reads the notes, the people and the note's versions (case-notes/service)",
    tA && added.status === 201 && !!key && cAdd.status === 201 && reads.every((r) => r.status === 200) && (reads[0].body?.notes ?? []).some((n: { id: string }) => n.id === key),
    { tA: !!tA, added: added.status, cAdd: cAdd.status, reads: reads.map((r) => r.status) });
  const cross = await Promise.all([
    staff(tA, "GET", `/runtime/cases/${c.k2.id}/notes`), staff(tA, "GET", `/runtime/clients/${cl2}/notes`), staff(tB, "GET", `/runtime/cases/${c.k1.id}/notes`),
    staff(tB, "GET", `/runtime/cases/${c.k1.id}/notes/${key}/versions`), staff(tB, "GET", `/runtime/clients/${cl1}/notes`)]);
  const crossAdd = await staff(tA, "POST", `/runtime/cases/${c.k2.id}/notes`, { text: "Sample: must not land" }), crossEdit = await staff(tB, "PUT", `/runtime/cases/${c.k1.id}/notes/${key}/pin`, { pinned: true, version: 1 });
  ok("CS-W3 part 4 fail (notes): the other firm's case and client notes are 404 both ways, and a note added on, or a pin of, the other firm's case is 404 and writes nothing",
    tB && cross.every((r) => r.status === 404) && crossAdd.status === 404 && crossEdit.status === 404 && notesOf(c.k2.id) === before2 && sql(`select count(*) from case_note where note_key = '${key}'`) === "1",
    { cross: cross.map((r) => r.status), crossAdd: crossAdd.status, crossEdit: crossEdit.status });

  // Review r1 N1: the client's own case read (runtime.ts's one hook, clientNotesOf in case-notes/service) reads case_note
  // under its wall in the door's firm: the client sees the CLIENT_VISIBLE note and never the internal one.
  const shown = await staff(tA, "POST", `/runtime/cases/${c.k1.id}/notes`, { text: "Sample: CS-W3 part 4 note for the client", visibility: "CLIENT_VISIBLE" });
  const pCase = await call("GET", `/runtime/cases/${c.k1.id}`, undefined, "user-P"), pNotes = (pCase.body?.notes ?? []) as { id: string }[];
  ok("CS-W3 part 4 pass (notes): with the walls on, the case's client reads its client-visible note on their case (clientNotesOf), and not the internal one",
    shown.status === 201 && pCase.status === 200 && pNotes.some((n) => n.id === shown.body?.note?.id) && !pNotes.some((n) => n.id === key), { shown: shown.status, pCase: pCase.status, notes: pNotes.map((n) => n.id) });

  // Timelines (case-notes/timeline, case-notes/person-timeline).
  const tl = await staff(tA, "GET", `/runtime/cases/${c.k1.id}/timeline`), ptl = await staff(tA, "GET", `/runtime/clients/${cl1}/timeline`);
  // Review r1 I2: person-timeline turns a case's 404 into no page and goes on, so its pass must see the case note through the
  // case part (refId = the note, caseId = the case) as well as the client note, never only a non-empty list.
  const pLines = (ptl.body?.lines ?? []) as { refId?: string; caseId?: string | null }[], cKey = cAdd.body?.note?.id as string | undefined;
  ok("CS-W3 part 4 pass (timelines): with the walls on, the case timeline and the person's timeline read for the firm's own case and client, and show the notes just added: the case note on both (the person's through its case part, with the case id) and the client note on the person's (case-notes/timeline, person-timeline)",
    tl.status === 200 && ptl.status === 200 && JSON.stringify(tl.body?.lines ?? []).includes(key ?? "none")
    && pLines.some((l) => l.refId === key && l.caseId === c.k1.id) && pLines.some((l) => l.refId === cKey && l.caseId === null),
    { tl: tl.status, ptl: ptl.status, key, cKey, lines: pLines.map((l) => [l.refId, l.caseId]).slice(0, 8) });
  const tlx = await Promise.all([staff(tA, "GET", `/runtime/cases/${c.k2.id}/timeline`), staff(tA, "GET", `/runtime/clients/${cl2}/timeline`), staff(tB, "GET", `/runtime/cases/${c.k1.id}/timeline`), staff(tB, "GET", `/runtime/clients/${cl1}/timeline`)]);
  ok("CS-W3 part 4 fail (timelines): the other firm's case timeline and person timeline are 404 both ways", tlx.every((r) => r.status === 404), tlx.map((r) => r.status));

  // The queue (case-queue): Unassigned cases and Take it.
  const q = c.open("user-O", "user-P", "p4q"), qk = await q;
  sql(`delete from case_team_member where case_id = '${qk.id}' and role = 'OFFICER'`);   // the owner's write (replica of an unassigned case)
  // Review r1 I1: a government step due in 30 days, written as the owner, so the queue's deadline is read from the walled
  // case_milestone (and its client from the walled case_client) and both are checked against the owner's own read.
  sql(`insert into case_milestone (id, firm_id, case_id, milestone_key, occurred_on, due_on, recorded_by) select gen_random_uuid(), firm_id, id, 'csw3_part4', current_date, current_date + 30, 'user-O' from runtime_case where id = '${qk.id}'`);
  const [wantClient, wantDue] = [sql(`select cl.display_name from runtime_case c join case_client cl on cl.id = c.client_id where c.id = '${qk.id}'`), sql(`select (current_date + 30)::text`)];
  const qA = await staff(tA, "GET", "/platform/cases/unassigned"), qB = await staff(tB, "GET", "/platform/cases/unassigned");
  const idsA = (qA.body?.items ?? []).map((i: { id: string }) => i.id), idsB = (qB.body?.items ?? []).map((i: { id: string }) => i.id);
  const firmA = sql(`select firm_id::text from runtime_case where id = '${c.k1.id}'`), item = (qA.body?.items ?? []).find((i: { id: string }) => i.id === qk.id) as { client?: string; deadline?: string | null } | undefined;
  const foreign = idsA.length ? sql(`select count(*) from runtime_case where id = any('{${idsA.join(",")}}') and firm_id <> '${firmA}'`) : "0";
  ok("CS-W3 part 4 pass (queue): with the walls on, the firm's Unassigned cases list its own case with no officer, with its client's name and its government step's due date read under the walls, and only its own firm's cases (case-queue)",
    qk.status === 201 && qA.status === 200 && idsA.includes(qk.id) && foreign === "0" && !!wantClient && item?.client === wantClient && item?.deadline === wantDue,
    { qk: qk.status, qA: qA.status, has: idsA.includes(qk.id), foreign, item, wantClient, wantDue });
  const officers = () => sql(`select count(*) from case_team_member where case_id = '${qk.id}' and role = 'OFFICER' and ended_at is null`);
  const takeB = await staff(tB, "POST", `/platform/cases/${qk.id}/take`);
  ok("CS-W3 part 4 fail (queue): the other firm never sees that case in its list, and its Take it on it is 404 and makes no officer",
    qB.status === 200 && !idsB.includes(qk.id) && takeB.status === 404 && officers() === "0", { qB: qB.status, inB: idsB.includes(qk.id), takeB: takeB.status, officers: officers() });
  const takeA = await staff(tA, "POST", `/platform/cases/${qk.id}/take`);
  ok("CS-W3 part 4 pass (queue): Take it by the firm's officer makes them the case officer with the walls on (one team row, in the case's firm)",
    takeA.status === 200 && officers() === "1" && sql(`select count(*) from case_team_member where case_id = '${qk.id}' and firm_id = '${firmA}'`) !== "0", { takeA: takeA.status, body: takeA.body, officers: officers() });
}

// CS-W3 part 4, deadline reminders (Lead 26, 5 Dec IST): features/case-milestones (staff routes under the door) moves to
// PROVEN; features/case-at-risk keeps only its request routes (its start-up registration is features/case-at-risk-jobs.ts)
// and moves to PROVEN; case-deadlines/reminders and case-deadlines/at-risk, the two sweeps (jobs, no request), move to
// SETS_FIRM: each lists every firm's cases on its bypass use (deadlines.bypass.ts) and then works each case or firm in its
// own scope. The sweeps run here in this process as xr_app through PF-12's walled pool, against this copy, walls on, with
// unscoped queries walled (wallUnscopedQueries) each sweep first called directly (its own asBypass), then once through asJob (PlatformJobs's path).
async function deadlines(c: Ctx) {
  const tokenOf = async (actorId: string, firmKey: string) => (await call("POST", "/platform/session/local", { firmKey, actorId, secondStep: true }, null)).body?.token as string | undefined;
  const [tA, tB] = [await tokenOf("user-O", "sample-firm"), await tokenOf("user-S", "sample-solo")];
  const staff = (t: string | undefined, method: string, path: string, body?: unknown) => call(method, path, body, null, t);
  const day = (n: number) => sql(`select (current_date + ${n})::text`);
  const firmOf = (k: string) => sql(`select firm_id::text from runtime_case where id = '${k}'`), [fA, fB] = [firmOf(c.k1.id), firmOf(c.k2.id)];
  const steps = (k: string) => Number(sql(`select count(*) from case_milestone where case_id = '${k}'`));

  // features/case-milestones: record, list and cancel a government step on the firm's own case; the other firm's is 404.
  const body = (n: number, key: string) => ({ milestoneKey: "biometrics", occurredOn: day(0), dueOn: day(n), idempotencyKey: key });
  const before2 = steps(c.k2.id);
  const recA = await staff(tA, "POST", `/runtime/cases/${c.k1.id}/milestones`, body(30, `csw3p4-dl-a-${c.k1.id}`));
  const recB = await staff(tB, "POST", `/runtime/cases/${c.k2.id}/milestones`, body(30, `csw3p4-dl-b-${c.k2.id}`));
  const listA = await staff(tA, "GET", `/runtime/cases/${c.k1.id}/milestones`), midA = recA.body?.milestone?.id ?? recA.body?.id;
  const has = (r: Res, id: string) => (r.body?.milestones ?? []).some((m: { id: string }) => m.id === id);
  ok("CS-W3 part 4 pass (deadlines): with the walls on, each firm's officer records a government step on its own case and the firm reads it back (features/case-milestones)",
    recA.status === 201 && recB.status === 201 && listA.status === 200 && !!midA && has(listA, midA), { recA: recA.status, recB: recB.status, listA: listA.status, body: recA.body });
  const xs = await Promise.all([staff(tA, "GET", `/runtime/cases/${c.k2.id}/milestones`), staff(tB, "GET", `/runtime/cases/${c.k1.id}/milestones`),
    staff(tA, "POST", `/runtime/cases/${c.k2.id}/milestones`, body(20, `csw3p4-dl-x-${c.k2.id}`)), staff(tB, "POST", `/runtime/cases/${c.k1.id}/milestones/${midA}/cancel`, { reason: "Sample: must not land" })]);
  ok("CS-W3 part 4 fail (deadlines): the other firm's steps are 404 both ways, and a step recorded on, or a cancel of, the other firm's case is 404 and writes nothing",
    xs.every((r) => r.status === 404) && steps(c.k2.id) === before2 + 1 && sql(`select count(*) from case_milestone where id = '${midA}' and cancelled_at is null`) === "1", xs.map((r) => r.status));

  // The two sweeps, as the API runs them: as xr_app through the walled pool, with no request and no firm.
  const { CaseDeadlines } = await import("../api/src/case-deadlines/reminders.ts");
  const { AtRiskMarks } = await import("../api/src/case-deadlines/at-risk.ts");
  const { WalledPool, appDatabaseUrl, asJob, onBypassAudit, wallUnscopedQueries } = await import("../api/src/platform/firm-scope.ts");
  // Review r1 I1: a query outside any firm or bypass scope is walled from here on in this process (as in the API), so a
  // sweep that lost its bypass use reads nothing and the pass lines below fail. No later section runs a walled pool here.
  wallUnscopedQueries();
  // One more open step per firm written as the owner, with no outbox event: only the sweep's own list can arm these (the
  // test's recorded steps above are also armed through their events, which would hide a list that read nothing).
  const quiet = (k: string) => sql(`insert into case_milestone (id, firm_id, case_id, milestone_key, occurred_on, due_on, recorded_by) select gen_random_uuid(), firm_id, id, 'adr', current_date, current_date + 40, 'user-O' from runtime_case where id = '${k}' returning id::text`);
  // On a new case of each firm (no step event on it at all: an event would arm every step of its case).
  const [nA, nB] = [await c.open("user-O", "user-P", "p4dl-a"), await c.open("user-S", "user-Q", "p4dl-b")];
  const [qA, qB] = [quiet(nA.id), quiet(nB.id)];
  const bypassLines = (use: string, firm: string) => Number(sql(`select count(*) from audit_event where action = 'platform.bypass' and detail->>'use' = '${use}' and detail->>'firmId' = '${firm}'`));
  const { PrismaClient } = await import("@prisma/client"), { PrismaPg } = await import("@prisma/adapter-pg");
  const pool = new WalledPool({ connectionString: appDatabaseUrl(urlOf(DBNAME), {}), max: 2, options: "-c TimeZone=UTC" }), db = new PrismaClient({ adapter: new PrismaPg(pool) });
  try {
    const armed: { key: string; firmId: string; ranAs: string | undefined }[] = [];
    const jobs = { schedule: async (_n: string, _at: Date, _p: unknown, o: { key: string; firmId: string }) => { armed.push({ key: o.key, firmId: o.firmId, ranAs: currentFirm() }); return { queued: true }; }, cancel: async () => false };
    const clock = { now: () => new Date() };
    const dl = new CaseDeadlines({ db, jobs: jobs as never, notifications: { notify: async () => undefined } as never, clock: clock as never });
    const RS = "case_deadlines.sweep_list", AS = "case_deadlines.at_risk_list", [rA0, rB0] = [bypassLines(RS, fA), bypassLines(RS, fB)];
    // Called directly (no job scope), so only the sweep's own asBypass can cross the walls (mutation-checked); the repeat
    // at-risk sweep below runs through asJob, the path PlatformJobs takes (the same use around it, nested in place).
    await dl.sweep();
    const ofStep = (mid: string) => armed.filter((a) => a.key.includes(mid));
    const midB = recB.body?.milestone?.id ?? recB.body?.id;
    const inOwn = (mid: string, f: string) => ofStep(mid).length > 0 && ofStep(mid).every((a) => a.firmId === f && a.ranAs === f);
    ok("CS-W3 part 4 pass (reminders sweep): run as xr_app with unscoped queries walled, the sweep arms both firms' steps, those reached through its own list included (written with no event), each armed as its own case's firm (case-deadlines/reminders)",
      inOwn(midA, fA) && inOwn(midB, fB) && inOwn(qA, fA) && inOwn(qB, fB), { a: ofStep(midA).slice(0, 1), b: ofStep(midB).slice(0, 1), qa: ofStep(qA).slice(0, 1), qb: ofStep(qB).slice(0, 1), n: armed.length });
    ok("CS-W3 part 4 pass (reminders sweep): the list crossed the walls on its declared use, with one more platform.bypass line in each firm's trail",
      bypassLines(RS, fA) > rA0 && bypassLines(RS, fB) > rB0, { rA0, rA: bypassLines(RS, fA), rB0, rB: bypassLines(RS, fB) });
    // Breaker F1: firm B's platform.bypass line cannot be written. Firm A's cases are still armed, B's are not, and the run
    // fails (so the job runner retries it), never a quiet success.
    const was = onBypassAudit({ record: async (tx: unknown, e: { firmId?: string }) => { if (e.firmId === fB) throw new Error("Sample: audit down for firm B"); return (was as { record: (t: unknown, x: unknown) => Promise<unknown> }).record(tx, e); } } as never);
    const n0 = armed.length; let threw: unknown = null;
    try { await dl.sweep(); } catch (e) { threw = e; } finally { onBypassAudit(was); }
    const later = armed.slice(n0);
    ok("CS-W3 part 4 fail (reminders sweep, breaker F1): when firm B's bypass line cannot be written, firm B is skipped (nothing armed for its cases), firm A still is, and the run fails",
      !!threw && later.some((a) => a.key.includes(qA) && a.firmId === fA) && !later.some((a) => a.firmId === fB), { threw: String(threw).slice(0, 120), n: later.length, b: later.filter((a) => a.firmId === fB).length });
    ok("CS-W3 part 4 fail (reminders sweep): no reminder is ever armed with no firm or in another firm's scope (what main's sweep would do under the walls: its list query as xr_app with no firm reads no case)",
      armed.every((a) => !!a.ranAs && a.ranAs === a.firmId) && sql(`select count(*) from runtime_case c join case_milestone m on m.case_id = c.id where c.status = 'OPEN' and m.due_on is not null`, "xr_app") === "0",
      armed.filter((a) => a.ranAs !== a.firmId).slice(0, 3));

    // The at-risk sweep: a step of each firm past due (written as the owner), marked each in its own firm.
    const late = (k: string) => sql(`insert into case_milestone (id, firm_id, case_id, milestone_key, occurred_on, due_on, recorded_by) select gen_random_uuid(), firm_id, id, 'medical', current_date - 5, current_date - 2, 'user-O' from runtime_case where id = '${k}' returning id::text`);
    const [lA, lB] = [late(c.k1.id), late(c.k2.id)];
    const marks = (mid: string) => sql(`select coalesce(string_agg(firm_id::text, ','), '') from case_at_risk where milestone_id = '${mid}'`);
    const [aA0, aB0] = [bypassLines(AS, fA), bypassLines(AS, fB)];
    const made = await new AtRiskMarks({ db, jobs: jobs as never, clock: clock as never }).sweep();
    ok("CS-W3 part 4 pass (at-risk sweep): run as xr_app with unscoped queries walled, the sweep marks each firm's passed step at risk, in that step's own firm, and writes a platform.bypass line in each firm's trail (case-deadlines/at-risk)",
      made >= 2 && marks(lA) === fA && marks(lB) === fB && bypassLines(AS, fA) > aA0 && bypassLines(AS, fB) > aB0, { made, a: marks(lA), b: marks(lB), aA0, aA: bypassLines(AS, fA), aB0, aB: bypassLines(AS, fB) });
    const atA = await staff(tA, "GET", "/runtime/at-risk"), atB = await staff(tB, "GET", "/runtime/at-risk");
    const text = (r: Res) => JSON.stringify(r.body ?? "");
    ok("CS-W3 part 4 pass (at-risk list): each firm's At-risk list answers with the walls on and shows its own case (features/case-at-risk)",
      atA.status === 200 && atB.status === 200 && text(atA).includes(c.k1.id) && text(atB).includes(c.k2.id), { atA: atA.status, atB: atB.status, a: text(atA).slice(0, 200) });
    ok("CS-W3 part 4 fail (at-risk list): neither firm's list shows the other firm's case", !text(atA).includes(c.k2.id) && !text(atB).includes(c.k1.id));
    // PF-121 part 2 (merged from main): one case's marks, a request route in the same file, so it is on PROVEN too.
    const oneA = await staff(tA, "GET", `/runtime/cases/${c.k1.id}/at-risk`), oneB = await staff(tB, "GET", `/runtime/cases/${c.k2.id}/at-risk`);
    ok("CS-W3 part 4 pass (one case's marks): each firm reads its own case's mark, with the walls on (features/case-at-risk, PF-121 part 2)",
      oneA.status === 200 && oneB.status === 200 && text(oneA).includes(lA) && text(oneB).includes(lB) && (oneA.body as { atRisk?: boolean })?.atRisk === true, { a: oneA.status, b: oneB.status, body: text(oneA).slice(0, 200) });
    const crossA = await staff(tA, "GET", `/runtime/cases/${c.k2.id}/at-risk`), crossB = await staff(tB, "GET", `/runtime/cases/${c.k1.id}/at-risk`);
    ok("CS-W3 part 4 fail (one case's marks): the other firm's case is the one 404 and shows no mark", crossA.status === 404 && crossB.status === 404 && !text(crossA).includes(lB) && !text(crossB).includes(lA), { a: crossA.status, b: crossB.status });
    const again = await asJob("case_deadlines.at_risk_sweep", () => new AtRiskMarks({ db, jobs: jobs as never, clock: clock as never }).sweep());
    ok("CS-W3 part 4 fail (at-risk sweep): a second sweep, run through asJob as PlatformJobs runs it (no use is named after its queue, so only the listing is on the bypass), marks nothing again (one mark per step, never a second firm's)", again === 0 && sql(`select count(*) from case_at_risk where milestone_id in ('${lA}', '${lB}')`) === "2", { again });
  } finally { await db.$disconnect(); await pool.end(); }
}

async function background(c: Ctx) {
  // DW6: a form copy asked for on firm A's case is generated by the in-process queue in that case's firm. Two firms' copies
  // are asked for at once, so the queue's drain starts in one request's scope and runs the other's job too.
  const forms = (await call("GET", `/runtime/cases/${c.k1.id}/forms`)).body;
  const formOf = (b: any) => (b?.forms ?? b ?? []).map((f: any) => f.form ?? f.formNumber ?? f.number).find((x: unknown) => typeof x === "string") as string | undefined;
  const form = formOf(forms);
  const ask = (k: { id: string; P: string }, actor: string) => call("POST", `/runtime/cases/${k.id}/forms/${encodeURIComponent(form ?? "none")}/${k.P}/generate`, { idempotencyKey: `csw3-dw6-${k.id}` }, actor);
  const [a1, a2] = await Promise.all([ask(c.k1, "user-O"), ask(c.k2, "user-S")]);
  const statusOf = (id: string) => sql(`select status from form_instance where id = '${id}'`);
  const done = await until(() => ["GENERATED", "FAILED"].includes(statusOf(a1.body?.id)) && ["GENERATED", "FAILED"].includes(statusOf(a2.body?.id)), 120_000);
  ok("CS-W3 DW6 pass: with the walls on, each firm's form copy, queued side by side, is generated by the in-process queue in its own case's firm",
    !!form && a1.status < 300 && a2.status < 300 && done && statusOf(a1.body?.id) === "GENERATED" && statusOf(a2.body?.id) === "GENERATED",
    { form, a1: [a1.status, a1.body?.id], a2: [a2.status, a2.body?.id], s1: statusOf(a1.body?.id), s2: statusOf(a2.body?.id), err: sql(`select coalesce(string_agg(error, ' | '), '') from form_instance where id in ('${a1.body?.id}', '${a2.body?.id}')`) });
  const plan = await call("POST", `/runtime/cases/${c.k1.id}/review-runs/plan`, { forms: [form], subject: c.k1.P }), planOther = await call("POST", `/runtime/cases/${c.k2.id}/review-runs/plan`, { forms: [form], subject: c.k2.P });
  ok("CS-W3 DW5 pass (review): a review run's plan is read for the firm's own case with the walls on (review-runs)", plan.status < 300, plan);
  ok("CS-W3 DW5 fail (review): the other firm's case has no review plan (404)", planOther.status === 404, planOther);
  // DW6 on the queue's own step, with no server and no timing (review I2, N3): CaseForms.runInCaseFirm with a stand-in
  // database. The lookup's firm is the scope the job runs in, whatever scope started the drain; no firm: the job never
  // runs and its copy is marked failed in words. (A copy cannot outlive its case today, form_instance goes with it, so
  // the no-firm path is a guard for a case gone mid-queue and for CS-W4's walls; this proves it, the API cannot reach it.)
  const { CaseForms, NO_CASE_FIRM } = await import("../api/src/fill-case.ts");
  let firm: string | null = u(903), ranAs: string | undefined = "never";
  const marked: { where: { id: string; status: string }; data: { status: string; error: string } }[] = [];
  const stub = { $queryRaw: async () => [{ firm }], formInstance: { updateMany: async (a: (typeof marked)[number]) => { marked.push(a); return { count: 1 }; } } };
  const queue = new CaseForms(stub as never, {} as never, {} as never) as unknown as { run: (id: string) => Promise<void>; runInCaseFirm: (j: { id: string; caseId: string }) => Promise<void> };
  queue.run = async () => { ranAs = currentFirm(); };
  await withFirm(u(904), () => queue.runInCaseFirm({ id: u(901), caseId: u(902) }));
  ok("CS-W3 DW6 pass (the queue's step): a job runs in its case's firm, not in the firm of the request that started the drain", ranAs === u(903) && marked.length === 0, { ranAs, marked });
  firm = null; ranAs = "never";
  await withFirm(u(904), () => queue.runInCaseFirm({ id: u(901), caseId: u(902) }));
  ok("CS-W3 DW6 fail: a job whose case has no firm never runs, and its copy is marked failed with NO_CASE_FIRM's words",
    ranAs === "never" && marked.length === 1 && marked[0].where.id === u(901) && marked[0].where.status === "QUEUED" && marked[0].data.status === "FAILED" && marked[0].data.error === NO_CASE_FIRM, marked);
  ok("CS-W3 DW6 fail (the real lookup): case_firm_of_case gives no firm for an unknown case and the case's own firm for a known one",
    sql(`select coalesce(case_lookup.case_firm_of_case('${u(999)}'::uuid)::text, 'none')`, "xr_app") === "none" && sql(`select case_lookup.case_firm_of_case('${c.k1.id}'::uuid)::text`, "xr_app") === sql(`select firm_id::text from runtime_case where id = '${c.k1.id}'`));
}

// CS-W3 part 4, export and Studio (Lead 34's "go (a)", 6 Dec IST): six files move off ALLOW. case-export/exporter (one
// person's case-side export, run by PF-26's build job inside withFirm(job.firmId)), case-reports (the dashboard's case
// figures, read only in the reports door's staff requests; its start-up registration moved to features/case-reports.ts),
// case-count (CaseCountPort's adapter, read on its caller's transaction: the case opening, the plan change's downgrade
// check and the system console's firm read), routes-data (a new case's opening stages, in the opening transaction),
// sample-validated (the Sample case's validated copies, read by sample-case and fill-case in their case's firm) and studio
// (the activity feed's "own firm's cases", GET /api/activity). With the tables they read also walled
// (csw3-part4-export-walls.sql), each answers for the firm's own cases and never the other firm's.
async function exportAndStudio(c: Ctx) {
  execFileSync(join(BIN, "psql"), [urlOf(DBNAME), "-X", "-q", "-v", "ON_ERROR_STOP=1", "-f", join(STUDIO, "tests", "fixtures", "csw3", "csw3-part4-export-walls.sql")], { stdio: ["ignore", "ignore", "pipe"] });
  const EW = ["case_participant", "case_task", "party_relationship", "filing_applicant", "filing_change", "filing_person_record", "filing_record_correction", "client_fact_record", "client_group_answer", "client_canonical_answer", "case_document", "review_finding", "form_instance", "pack_work_pin"];
  ok("CS-W3 part 4 (setup, export and Studio): the export and Studio walls are on (14 more tables forced, case_document possibly by the documents part), and as xr_app with no firm set they read nothing",
    sql(`select count(*) from pg_class where relname = any('{${EW.join(",")}}') and relrowsecurity and relforcerowsecurity`) === String(EW.length)
    && EW.every((t) => sql(`select count(*) from ${t}`, "xr_app") === "0") && Number(sql("select count(*) from case_participant")) > 0);
  const tokenOf = async (actorId: string, firmKey: string) => (await call("POST", "/platform/session/local", { firmKey, actorId, secondStep: true }, null)).body?.token as string | undefined;
  const [tA, tB] = [await tokenOf("user-R", "sample-firm"), await tokenOf("user-S", "sample-solo")];
  const staff = (t: string | undefined, method: string, path: string, body?: unknown) => call(method, path, body, null, t);
  const R = "set session_replication_role = replica;", run = Date.now().toString(36);
  const firmOf = (k: string) => sql(`select firm_id::text from runtime_case where id = '${k}'`), [fA, fB] = [firmOf(c.k1.id), firmOf(c.k2.id)];
  const refOf = (k: string) => sql(`select reference from runtime_case where id = '${k}'`), [refA, refB] = [refOf(c.k1.id), refOf(c.k2.id)];

  // case-export/exporter: a front-office person per firm, linked (as the owner) to that firm's test case's client, then one
  // person export each through PF-26's routes; the build job runs the case side's exporter in the job's firm.
  const person = (firm: string, tag: string) => sql(`${R} insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firm}', 'Csw3export${tag}', 'Sample', 'csw3.export.${tag}.${run}@example.org', 'seed:CS-W3', now()) returning id::text`);
  const [PA, PB] = [person(fA, "a"), person(fB, "b")];
  const linkTo = (k: string, p: string) => sql(`${R} update case_client set fo_person_id = '${p}' where id = (select client_id from runtime_case where id = '${k}')`);
  linkTo(c.k1.id, PA); linkTo(c.k2.id, PB);
  const exportOf = async (t: string | undefined, p: string) => {
    const made = await staff(t, "POST", `/front-office/people/${p}/exports`, { reason: "Sample: CS-W3 part 4 export check" });
    const id = made.body?.id as string | undefined;
    let state = "";
    if (id) await until(async () => { state = (await staff(t, "GET", `/front-office/people/${p}/exports/${id}`)).body?.state ?? ""; return state === "READY" || state === "FAILED"; }, 90_000);
    const file = state === "READY" ? await staff(t, "GET", `/front-office/people/${p}/exports/${id}/download`) : null;
    const pkg = typeof file?.body === "object" && file?.body ? file.body : null;
    const caseSide = JSON.stringify(((pkg?.modules ?? []) as { module: string }[]).find((m) => m.module === "case-side") ?? null);
    return { made: made.status, id, state, caseSide, error: state === "FAILED" ? sql(`select coalesce(error, '') from platform_person_export where id = '${id}'`) : "" };
  };
  const [eA, eB] = [await exportOf(tA, PA), await exportOf(tB, PB)];
  ok("CS-W3 part 4 pass (person export): with the walls on, each firm's person export is built by the job in its own firm, and its case-side part holds that person's case (case-export/exporter)",
    eA.state === "READY" && eA.caseSide.includes(refA) && eB.state === "READY" && eB.caseSide.includes(refB),
    { eA: { ...eA, caseSide: eA.caseSide.slice(0, 300) }, eB: { ...eB, caseSide: eB.caseSide.slice(0, 300) } });
  const [xA, xB] = [await staff(tA, "POST", `/front-office/people/${PB}/exports`, { reason: "Sample: must not start" }), await staff(tB, "POST", `/front-office/people/${PA}/exports`, { reason: "Sample: must not start" })];
  ok("CS-W3 part 4 fail (person export): neither package holds the other firm's case, and an export of the other firm's person is 404 both ways",
    !!eA.caseSide && !!eB.caseSide && !eA.caseSide.includes(refB) && !eB.caseSide.includes(refA) && !eA.caseSide.includes(c.k2.id) && !eB.caseSide.includes(c.k1.id) && xA.status === 404 && xB.status === 404,
    { xA: xA.status, xB: xB.status });

  // case-reports: "Open cases by stage" through the reports door, as each firm's owner (view.all), against the firm's open
  // cases counted by the owner of the database.
  const load = async (t: string | undefined) => {
    const r = await staff(t, "POST", "/platform/reports/query", { metrics: ["reports.cases.case_load"] });
    const m = ((r.body?.metrics ?? []) as { key: string; status: string; reading?: { rows?: { stage: string; cases: number }[] } | null }[]).find((x) => x.key === "reports.cases.case_load");
    return { status: r.status, ok: m?.status, total: (m?.reading?.rows ?? []).reduce((n, x) => n + Number(x.cases), 0) };
  };
  const openIn = (f: string) => Number(sql(`select count(*) from runtime_case where firm_id = '${f}' and status = 'OPEN'`));
  const [lA, lB] = [await load(tA), await load(tB)];
  ok("CS-W3 part 4 pass (dashboard): with the walls on, each firm's \"Open cases by stage\" counts every open case of its own firm (case-reports)",
    lA.status === 200 && lA.ok === "OK" && lA.total === openIn(fA) && lA.total > 0 && lB.status === 200 && lB.ok === "OK" && lB.total === openIn(fB) && lB.total > 0, { lA, lB, a: openIn(fA), b: openIn(fB) });
  ok("CS-W3 part 4 fail (dashboard): neither firm's figure holds the other firm's cases, and the same read with no firm set counts nothing",
    lA.total < openIn(fA) + openIn(fB) && lB.total < openIn(fA) + openIn(fB) && sql(`select count(*) from runtime_case c left join case_stage s on s.case_id = c.id and s.state = 'CURRENT' where c.status = 'OPEN'`, "xr_app") === "0", { lA, lB });

  // case-count: CaseCountPort's adapter on its callers' transactions, in process on the app's walled pool (xr_app).
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@prisma/client");
  const { walledPool } = await import("../api/src/platform/firm-scope.ts");
  const { PgCaseCount } = await import("../api/src/case-count.ts");
  const { PlanBookings } = await import("../api/src/platform/entitlements/plan-booking.ts");
  const walled = new PrismaClient({ adapter: new PrismaPg(walledPool(urlOf(DBNAME))) }), owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DBNAME) }) });
  try {
    const sum = (n: { individual: number; corporate: number }) => n.individual + n.corporate;
    const truth = async (key: string) => sum(await new PgCaseCount(owner, key).activeCounts());   // the database's owner: no wall
    const [nA, nB] = [await truth("sample-firm"), await truth("sample-solo")];
    const inFirm = (f: string, key: string) => withFirm(f, () => walled.$transaction(async (tx) => sum(await new PgCaseCount(walled, key).activeCounts(tx))));
    const [wA, wB] = [await inFirm(fA, "sample-firm"), await inFirm(fB, "sample-solo")];
    ok("CS-W3 part 4 pass (case count): with the walls on, the count on a transaction in the firm's scope (the case opening's and the downgrade check's shape) is that firm's whole active count (case-count)",
      nA > 0 && nB > 0 && wA === nA && wB === nB, { nA, nB, wA, wB });
    const [crossA, crossB, none] = [await inFirm(fA, "sample-solo"), await inFirm(fB, "sample-firm"), sum(await new PgCaseCount(walled, "sample-firm").activeCounts())];
    ok("CS-W3 part 4 fail (case count): asked for the other firm's key inside a firm's scope it counts nothing, and with no firm set it counts nothing",
      crossA === 0 && crossB === 0 && none === 0, { crossA, crossB, none });
    // PlanBookings.conflicts (the plan change's preview and booking): a Sample plan with no room for active cases, so the
    // conflict names the used count, read through the case side's count bound to the firm's key.
    const plan = `csw3-${run}`;
    sql(`${R} insert into platform_plan (id, code, name, seats_limit, active) values (gen_random_uuid(), '${plan}', 'Sample CS-W3 plan', 999, true);
      insert into platform_plan_limit (plan_id, metric, limit_value) select id, m::platform_limit_metric, 0 from platform_plan, unnest(array['ACTIVE_INDIVIDUAL_CASES', 'ACTIVE_CORPORATE_CASES']) m where code = '${plan}'`);
    try {
    const bookings = new PlanBookings({ db: walled as never, now: () => Date.now(), files: { usedBytes: async () => 0 }, cases: (key) => new PgCaseCount(walled, key) });
    const used = (f: string, key: string) => withFirm(f, () => walled.$transaction(async (tx) => (await bookings.conflicts(tx as never, f, key, plan)).conflicts
      .filter((x: { metric: string }) => x.metric.startsWith("active_")).reduce((n: number, x: { used: number }) => n + x.used, 0)));
    const [bA, bB, bX] = [await used(fA, "sample-firm"), await used(fB, "sample-solo"), await used(fA, "sample-solo")];
    ok("CS-W3 part 4 pass (case count, plan change): the downgrade check in the firm's scope names the firm's own active cases as used (PlanBookings.conflicts)", bA === nA && bB === nB, { bA, bB, nA, nB });
    ok("CS-W3 part 4 fail (case count, plan change): the same check given the other firm's key in firm A's scope names no case in use", bX === 0, { bX });
    } finally { sql(`${R} update platform_plan set active = false where code = '${plan}'`); }   // offered to no one after this check, even if it throws (review N1)

    // SystemFirms (the system console's firm read, GET /api/system/firms/:id): ExpatReady's own staff read one firm on the
    // declared bypass use FIRM_READ (one platform.bypass line in that firm's trail per read), and the count names only
    // that firm's key (PgCaseCount's firm_key), so each firm's figure is its own active count, never the sum of both.
    const sysT = (await call("POST", "/system/session/local", { email: "ops.sample@expatready.example.com", secondStep: true }, null)).body?.token as string | undefined;
    const bypassOf = (f: string) => Number(sql(`select count(*) from audit_event where action = 'platform.bypass' and detail->>'firmId' = '${f}'`));
    const consoleOf = async (f: string) => {
      const before = bypassOf(f), r = await call("GET", `/system/firms/${f}`, undefined, null, sysT);
      const used = ((r.body?.usage ?? []) as { metric: string; used: number | null }[]).filter((x) => x.metric.startsWith("active_")).reduce((n, x) => n + Number(x.used ?? 0), 0);
      return { status: r.status, used, lines: bypassOf(f) - before };
    };
    const [sA, sB] = [await consoleOf(fA), await consoleOf(fB)];
    ok("CS-W3 part 4 pass (case count, system console): with the walls on, the console's figure for each firm is that firm's own active count, read on the declared FIRM_READ use with a platform.bypass line in that firm's trail (SystemFirms.one)",
      !!sysT && sA.status === 200 && sA.used === nA && sA.lines >= 1 && sB.status === 200 && sB.used === nB && sB.lines >= 1, { sys: !!sysT, sA, sB, nA, nB });
    const firmTokenOnConsole = await call("GET", `/system/firms/${fA}`, undefined, null, tA);
    ok("CS-W3 part 4 fail (case count, system console): neither firm's figure is the two firms' sum, and a firm's own staff session cannot read the console (refused, no figures)",
      sA.used !== nA + nB && sB.used !== nA + nB && firmTokenOnConsole.status >= 400 && firmTokenOnConsole.body?.usage === undefined, { sA, sB, firm: firmTokenOnConsole.status });
    // routes-data: a case opened with the walls on has its opening stage written in its own firm.
    const k = await c.open("user-O", "user-P", "ex-stage");
    const stages = await call("GET", `/runtime/cases/${k.id}/stages`), stagesX = await call("GET", `/runtime/cases/${k.id}/stages`, undefined, "user-S");
    ok("CS-W3 part 4 pass (opening stages): with the walls on, a new case's CURRENT stage is written in its firm and listed for its firm's officer (routes-data writeOpeningStages)",
      k.status === 201 && sql(`select count(*) from case_stage where case_id = '${k.id}' and state = 'CURRENT' and firm_id = '${fA}'`) === "1" && stages.status === 200 && JSON.stringify(stages.body).includes("CURRENT"),
      { k: k.status, stages: stages.status });
    ok("CS-W3 part 4 fail (opening stages): the other firm's representative gets 404 for that case's stages, and with no firm set the stage reads nothing",
      stagesX.status === 404 && sql(`select count(*) from case_stage where case_id = '${k.id}'`, "xr_app") === "0", { stagesX: stagesX.status });

    // sample-validated: copiesWithHash, as sample-case and fill-case call it, in the case's firm on the walled pool (the
    // form copies are the ones DW6 generated for k1 and k2 in background()).
    const { copiesWithHash } = await import("../api/src/sample-validated.ts");
    const copies = (f: string, k2: string) => withFirm(f, () => copiesWithHash(walled as never, k2));
    const genIn = (k2: string) => Number(sql(`select count(*) from form_instance where case_id = '${k2}' and form_number = 'IMM 5257' and status = 'GENERATED'`));
    const [vA, vB] = [await copies(fA, c.k1.id), await copies(fB, c.k2.id)];
    ok("CS-W3 part 4 pass (Sample validated copies): in the case's firm, each case's generated copies are read with their person's name (sample-validated copiesWithHash)",
      genIn(c.k1.id) > 0 && vA.length > 0 && vA.every((x) => x.person !== x.subjectId) && genIn(c.k2.id) > 0 && vB.length > 0, { gA: genIn(c.k1.id), vA: vA.length, gB: genIn(c.k2.id), vB: vB.length, p: vA.map((x) => x.person) });
    const [vX, vN] = [await copies(fB, c.k1.id), await copiesWithHash(walled as never, c.k1.id)];
    ok("CS-W3 part 4 fail (Sample validated copies): the same read in the other firm's scope, or with no firm set, finds no copy", vX.length === 0 && vN.length === 0, { vX: vX.length, vN: vN.length });
    // Review I1: the checkpoint's finished story calls storyValidatedFile from the demo's background run, with no firm set
    // (features/checkpoint/200-finished-story.ts). Called the same way, on the walled pool and no firm, it must still find
    // the case's copy: then it answers about the saved read-back (no such file for a test case), never "has no copy".
    const { storyValidatedFile } = await import("../api/src/sample-validated.ts");
    const who = vA[0]?.person ?? "none";
    const [story, storyGone] = [await storyValidatedFile(walled as never, c.k1.id, who), await storyValidatedFile(walled as never, u(998), who)];
    ok("CS-W3 part 4 pass (finished story's validated file): called as the checkpoint calls it, with no firm set, it reads the case's copy in the case's own firm (sample-validated storyValidatedFile)",
      currentFirm() === undefined && story.kind !== "found" && "words" in story && !/has no copy/.test(story.words), story);
    ok("CS-W3 part 4 fail (finished story's validated file): for a case that does not exist it finds no firm and no copy", storyGone.kind === "none" && "words" in storyGone && /has no copy/.test(storyGone.words), storyGone);
  } finally { await walled.$disconnect(); await owner.$disconnect(); }

  // studio: the activity feed, as each firm's case officer (x-actor, the door's firm): the lines naming the firm's own case.
  const feed = async (actor: string) => { const r = await call("GET", "/activity", undefined, actor); return { status: r.status, text: JSON.stringify(r.body ?? "") }; };
  const [aO, aS] = [await feed("user-O"), await feed("user-S")];
  const [s1, s2] = [c.k1.id.slice(0, 8), c.k2.id.slice(0, 8)];
  ok("CS-W3 part 4 pass (activity feed): with the walls on, each firm's case officer sees the lines of its own firm's case (studio Studio.activity, which reads the firm's cases in that firm)",
    aO.status === 200 && aO.text.includes(s1) && aS.status === 200 && aS.text.includes(s2), { aO: aO.status, aS: aS.status, s1, s2, o: aO.text.slice(0, 200) });
  ok("CS-W3 part 4 fail (activity feed): neither officer sees a line of the other firm's case",
    !aO.text.includes(s2) && !aS.text.includes(s1), { o: aO.text.includes(s2), s: aS.text.includes(s1) });
}

async function journeyW1(c: Ctx) {
  // W1: open a case, add a person, answer, a link answered by the person, readiness read and the case closed (withdrawn),
  // both Sample firms side by side, all with the walls on.
  const tokenOf = async (actorId: string, firmKey: string) => (await call("POST", "/platform/session/local", { firmKey, actorId, secondStep: true }, null)).body?.token as string | undefined;
  const one = async (actor: string, client: string, firmKey: string, tag: string) => {
    const k = await c.open(actor, client, tag);
    const added = await call("POST", `/runtime/cases/${k.id}/people`, { role: "spouse_or_partner", displayName: "Sample Partner W1" }, actor), S = added.body?.subject_id as string;
    const dob = await call("PUT", `/runtime/cases/${k.id}/answers/${k.P}/person.date_of_birth`, { value: yearsAgo(41), expectedId: null }, actor);
    await call("PUT", `/runtime/cases/${k.id}/answers/${S}/person.date_of_birth`, { value: yearsAgo(39), expectedId: null }, actor);
    const A = `w1.${tag}.${Date.now().toString(36)}@example.com`;
    const sent = await call("POST", `/runtime/cases/${k.id}/people/${S}/link`, { address: A }, client);
    await until(async () => !!tokenIn(await inbox(A)));
    const t = tokenIn(await inbox(A));
    await call("POST", "/link/code/send", { token: t }, null);
    await until(async () => !!codeIn(await inbox(A)));
    const session = (await call("POST", "/link/code", { token: t, code: codeIn(await inbox(A)) }, null)).body?.session as string;
    await call("POST", "/link/consent", undefined, null, session);
    // The person answers one of their own questions: the first plain-text one their link's questionnaire offers.
    const qs: { fact: string; type?: string }[] = [], walk = (x: unknown) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === "object") { const o = x as Record<string, unknown>; if (typeof o.fact === "string") qs.push({ fact: o.fact, type: typeof o.type === "string" ? o.type : typeof o.kind === "string" ? o.kind : undefined }); Object.values(o).forEach(walk); } };
    walk((await call("GET", `/link/cases/${k.id}/people/${S}/questionnaire`, undefined, null, session)).body);
    // Only the person's own facts (person.*; a filing-scope question is asked once for the application, an officer's fact
    // is refused 403), plain text first; the first the server takes is the answer (a value it cannot read moves on).
    const text = (x: { type?: string }) => /^(text|string|short_text)$/i.test(x.type ?? "");
    const mine = [...new Map(qs.filter((x) => x.fact.startsWith("person.")).map((x) => [x.fact, x])).values()].sort((x, y) => Number(text(y)) - Number(text(x))).slice(0, 6);
    let answered: Res = { status: 0, body: { tried: mine.map((x) => x.fact) } };
    for (const q of mine) { answered = await call("PUT", `/link/cases/${k.id}/people/${S}/answers/${q.fact}`, { value: "Sample W1", expectedId: null }, null, session); if (answered.status < 300) break; }
    const prepare = await call("GET", `/runtime/cases/${k.id}/prepare`, undefined, actor);
    const token = await tokenOf(actor === "user-O" ? "user-R" : actor, firmKey);
    const closed = await call("POST", `/runtime/cases/${k.id}/withdraw`, { reason: "Sample: the client withdrew (W1)", withdrawnOn: new Date().toISOString().slice(0, 10) }, null, token);
    return { k, linkSaid: answered.status < 300 ? null : answered.body, steps: { open: k.status, person: added.status, answer: dob.status, link: sent.status, session: !!session, linkAnswer: answered.status, prepare: prepare.status, signIn: !!token, close: closed.status },
      closedRow: sql(`select status || '|' || coalesce(close_outcome, '') from runtime_case where id = '${k.id}'`) };
  };
  const [a, b] = await Promise.all([one("user-O", "user-P", "sample-firm", "w1a"), one("user-S", "user-Q", "sample-solo", "w1b")]);
  const good = (r: typeof a) => r.steps.open === 201 && r.steps.person < 300 && r.steps.answer < 300 && r.steps.link < 300 && r.steps.session && r.steps.linkAnswer < 300 && r.steps.prepare === 200 && r.steps.signIn && r.steps.close < 300 && r.closedRow === "CLOSED|WITHDRAWN";
  ok("CS-W3 W1 pass: with the walls on, both Sample firms side by side open a case, add a person, answer, have the person answer by link, read readiness and close it", good(a) && good(b), { a: [a.steps, a.closedRow, a.linkSaid], b: [b.steps, b.closedRow, b.linkSaid] });
  const cross = await call("GET", `/runtime/cases/${b.k.id}/prepare`, undefined, "user-O");
  ok("CS-W3 W1 fail: one firm's officer never reads the other firm's journey case (404)", cross.status === 404, cross.status);
}

async function reset(c: Ctx) {
  // DW7: a fixture firm with a case on the real Visitor visa combination and a person in this workspace, and a case in
  // another workspace, written as a restore would; the walls keep them from the app. (1) The reset counts the other
  // firm's case first and refuses 409, deleting nothing (breaker round 1 Important: before Lead 19's (A) it deleted the
  // Sample cases, then failed part way on the combination the fixture case pins). (2) With that case removed, it runs as
  // the Sample firms and deletes only their rows.
  const [F3, KW, KX, PW, W2] = [u(701), u(702), u(703), u(704), u(705)];
  const W = sql(`select workspace_id from runtime_case where id = '${c.k1.id}'`), VV = sql(`select combination_id from runtime_case where id = '${c.k1.id}'`);
  const sampleIds = `select id from platform_firm where key in ('sample-firm', 'sample-solo')`;
  sql(`set session_replication_role = replica;
    insert into platform_firm (id, key, operating_name, country_code, contact_email, updated_at) values ('${F3}', 'csw3-fixture', 'Sample fixture firm', 'CA', 'a@csw3-fixture.example.com', now()) on conflict do nothing;
    insert into runtime_case (id, workspace_id, combination_id, reference, client_actor_id, created_by, firm_key, case_number, firm_id, client_id) values
      ('${KW}', '${W}', '${VV}', 'DW7-same', 'user-P', 'user-O', 'csw3-fixture', 'C-2026-00901', '${F3}', '${u(707)}'), ('${KX}', '${W2}', '${u(706)}', 'DW7-other', 'user-P', 'user-O', 'csw3-fixture', 'C-2026-00902', '${F3}', '${u(708)}') on conflict do nothing;
    insert into party (id, workspace_id, firm_id) values ('${PW}', '${W}', '${F3}') on conflict do nothing;`);
  const deletedWithNoFirm = sql(`begin; with d as (delete from runtime_case where workspace_id = '${W}' returning 1) select count(*) from d; rollback;`, "xr_app");
  ok("CS-W3 DW7 fail (why part 3): the reset's old way, one transaction with no firm, deletes no case at all with the walls on (it would leave every case)", deletedWithNoFirm === "0", deletedWithNoFirm);
  const counts = () => sql(`select (select count(*) from runtime_case where workspace_id = '${W}') || '|' || (select count(*) from runtime_case where firm_id in (${sampleIds})) || '|' || (select count(*) from config_release where workspace_id = '${W}') || '|' || (select count(*) from party where workspace_id = '${W}') || '|' || (select count(*) from combination where workspace_id = '${W}')`);
  const held = counts();
  ok("CS-W3 DW7 pass (setup): the fixture firm's case is on the demo's real Visitor visa combination", VV !== "" && sql(`select count(*) from combination where id = '${VV}' and workspace_id = '${W}'`) === "1", VV);
  const refused = await call("POST", "/demo/reset", { confirm: "RESET" }, "user-A"), after = counts();
  ok("CS-W3 DW7 fail (Lead 19's (A)): with another firm's case in the demo workspace, the reset answers 409 in plain words and every case, person, release and combination is still there",
    refused.status === 409 && /not a Sample firm/.test(JSON.stringify(refused.body)) && after === held && Number(held.split("|")[1]) > 0 && Number(held.split("|")[2]) > 0, { status: refused.status, body: JSON.stringify(refused.body).slice(0, 300), held, after });
  ok("CS-W3 DW7 fail: the count reads past the walls only as a count: the lookup is the one definer function, and xr_app alone sees no fixture case",
    sql(`select case_lookup.case_other_firms_in_workspace('${W}'::uuid, '{${sql(`select string_agg(id::text, ',') from platform_firm where key in ('sample-firm', 'sample-solo')`)}}'::uuid[])`, "xr_app") === "1" && sql(`select count(*) from runtime_case where id = '${KW}'`, "xr_app") === "0");
  sql(`set session_replication_role = replica; delete from runtime_case where id = '${KW}';`);
  const before = Number(sql(`select count(*) from runtime_case where firm_id in (${sampleIds})`));
  const r = await call("POST", "/demo/reset", { confirm: "RESET" }, "user-A");
  const left = Number(sql(`select count(*) from runtime_case where firm_id in (${sampleIds})`)), partyLeft = Number(sql(`select count(*) from party where firm_id in (${sampleIds})`));
  ok("CS-W3 DW7 pass: with the fixture case removed, the demo reset runs per Sample firm and deletes every Sample case and person", r.status < 300 && before > 0 && left === 0 && partyLeft === 0, { status: r.status, body: JSON.stringify(r.body).slice(0, 300), before, left, partyLeft });
  ok("CS-W3 DW7 fail: the fixture firm's person in the same workspace, and its case in another workspace, are still there",
    sql(`select count(*) from runtime_case where id = '${KX}'`) === "1" && sql(`select count(*) from party where id = '${PW}'`) === "1");
  sql(`set session_replication_role = replica; delete from party where id = '${PW}'; delete from runtime_case where id in ('${KW}', '${KX}'); delete from platform_firm where id = '${F3}';`);
}

// ------------------------------------------------------------------------------------------------- 4. the census
// The 42 files of the spike's re-census (cs-w3-spike-2026-11-16.md, revision 3), plus seven merged on main after the
// spike: case-clients/prospect-won (FO-8), case-clients/client-link and case-clients/live (CS-K1 part 2; live.ts already
// sets its firm per client), case-deadlines/reminders and features/case-milestones (CS-DL3 part 1), and search/party-search (CS-S1 part 2: the case party search reads runtime_case firm-first, c.firm_id = the caller's firm; ruled by Lead 5 on #2913), and case-notes/service (CS-NT1 part 1; its staff routes take their firm from PF-4's session; Option A, Lead 5 on #2999), and client-money/visibility-adapter (CS-MV1: case ids through case-access.ts caseScope and caseScopeWhere, firm = ctx.firmId; the tech lead's ruling on #3073), and case-document-flags (CS-D7: GET|POST /api/runtime/documents/:id/flags, a staff route under the door, so the request carries the staff member's firm; it reaches the document by id and its case through Runtime.reach (another firm's: 404 "No such document."), the same lookup as case-documents.ts's file route; Lead 9 on #3180; check_csd5_flags.ts shows a firm-B document refused), and client-money/reads/parties (FO-7q part 3: the invoice labels and the won-party search read runtime_case and case_client with firm = ctx.firmId from the session on every set, and C5-scoped by the same PgMoneyVisibility scope as the invoice reads; Lead 13's ruling on #3306)., and case-document-reads (CS-D6 part 1: its staff routes take their firm from PF-4's session; the document's case is read firm-first, firm_key = the session's and firm_id through caseScopeWhere, else 404; firm B's refusal is in check_csd6_reads_keep.ts DW2 and DW3; Lead 11 on #3203), and case-reports (R1.79 part 1, CS-R1: the case dashboard numbers on PF-R1's door read runtime_case, case_stage and review_finding firm-first, c.firm_id = the caller's firm from PF-4's session, bounded by case-access.ts caseScope; firm B's figures never reach firm A, check_csr1_reports.ts DW3; the tech lead's ruling asked on #3642), and client-money/reports/metrics (R1.79 part 3, PF-R2cm: the money figures' person filter reads runtime_case through case-access.ts caseVisibleSql, c.firm_id = the caller's firm from PF-4's session; firm B's money never reaches firm A, check_pfr2cm_metrics.ts DW6; asked of the tech lead on #3812). Paths relative to api/src. Only shrinks: part 2 and part 3 take files off as their areas run
// with the walls on. And client-money/trust/service (FO-7t part 1, #3033): a trust request's or deposit's case must be the
// named client's, read firm-scoped from runtime_case and case_client (r.firm_id = the session's firm, one plain query, no
// case-side import); Lead 5's Option A precedent, accepted for part 1 by Lead 10 on 23 Nov, with a port method to follow
// (row FO-7t part 1p). And documents/keep-period (CS-D6 part 2, #3497): the keep list reads runtime_case firm-first
// (c.firm_id = the session's firm, through caseScope); each firm's reminder job runs in its own firm scope; the weekly run
// reads only which firms have a closed case and a set number, on its declared bypass use (job:case_documents.keep_period_weekly).
// And case-notes/timeline (CS-NT1 part 3, #3649): every read follows CaseNotes.subjectFor (the session's firm's case, 404
// otherwise); its note source filters n.firm_id = that firm, and its audit source reads the case's own lines (case_id, or
// case-feed.ts's rule within the case's workspace, never a line carrying another firm's id).
// And case-access (CS-NT1 part 4, #3822): staffWhoMaySee reads one runtime_case joined on c.firm_id = the staff's firm,
// within firmScope(firmId), the caseScope rule's own file (CS-S1 part 2).
// And case-notes/person-timeline (CS-NT1t, #3829): the person's cases are read by client id only after
// CaseNotes.subjectFor has found the client in the session's firm (404 otherwise), and each case is then read through
// CaseTimeline.pageAfter, the case timeline's own firm and caseScope gate.
// And client-money/reports/exports (FO-7r part 3, #3887): the period exports' client and case columns (AG-6-31 rule 2) read
// runtime_case and case_client joined on firm_id = the job's firm (the request's session firm, kept in the job), names
// only, no case-side import; firm B's rows never reach firm A (check_fo7r3_exports.ts E6); asked of the tech lead on #3887.
// And case-tasks-host (CS-T1's task hosts, R1.75 part 2a, #4421): the case and case_client hosts read runtime_case only
// through caseScopeWhere (firm_id = the reader's firm, the caseScope rule) and case_client within firmScope(reader's firm),
// on the caller's transaction in its firm scope; another firm's case or client is never named (check_tk4_task_hosts.ts TK6).
// And documents/client-link-door and features/case-document-door (CS-D1 part 2, R1.64, #4484): the CLIENT_LINK upload
// door and its route read person_link and runtime_case only by ids the server holds for the signed-in link session
// (PersonLinks.signed on every request; the rail keeps the link id as the uploader, never a request field). The case's
// firm is read from that case (runtime_case.firm_key, firmIdByKey) to set the rail's firm; case-firm-door.ts has
// already scoped /api/link/* to the session's firm. Every line read then goes through CaseChecklists.line, which takes
// only the link's own case and person (404 otherwise; check_csd1_doors.ts CL4, CL5).
// And case-queue (CS-T1 part p3, R1.75, #4745): the Unassigned-cases queue reads runtime_case, case_client, case_milestone
// and case_team_member only where runtime_case.firm_id = the reader's caseScope firm and caseVisibleSql (the caseScope
// rule); Take it reads the case by id with the same firm and visibility under its row lock (404 otherwise; another
// firm's or a hidden case is never named: check_cst1_queue.ts CST1-1 "another firm", CST1-4).
// And case-deadlines/at-risk and features/case-at-risk (PF-121 part 1, R1.121, #4743): the at-risk sweep reads the open
// cases' open steps across firms on its recurring job (asJob, no declared bypass use: the case side is unwalled until
// CS-W4, as CS-DL1's case-deadlines/reminders sweep), then marks each firm's steps inside withFirm(firmId); the at-risk
// list reads runtime_case through case-access.ts caseScope and caseScopeWhere (firm = the session's firm) and its steps
// and marks with firm_id = that firm; firm B's list holds none of firm A's marks (check_pf121_switches.ts S5); asked of the tech
// lead on #4743.
// And case-export/exporter (CS-X1, R1.34 PF-26 part 4, #4936): one person's case-side export runs in the export job's one
// transaction in the asking firm's scope; it reads case_client and runtime_case with firm_id = that firm, then every case
// table it reads (stages, decisions, milestones, participants, filing changes, filings and their applicants, person records
// and corrections, tasks, family links) with the same firm_id as well as the case ids, and the answer tables (no firm_id)
// through their subject's case participant in that firm; firm B's rows naming firm A's case never reach firm A's package
// (check_csx1_export.ts "CS-W3 census"); asked of the tech lead (Lead 18) on #4936.
// CS-W3 parts 2 and 3 take files off ALLOW (it only shrinks). PROVEN: a file whose case-table queries run only inside a
// request behind the door, a job's or a request's own firm scope (withFirm), or a declared bypass use that names the one
// firm it reads (case-count's system console caller, by the firm's key) (no start-up, timer or queue entry: NO_ENTRY below), with its area's journey passing with the
// walls on (section 5; part 2, no edit to the file). SETS_FIRM: a file with a run outside a request that now sets its
// case's firm itself (part 3); it must name withFirm.
const PROVEN: Record<string, string> = {
  runtime: "DW5 cases, DW1-DW4", team: "DW5 cases", "case-stages": "DW5 cases", "earlier-facts": "DW5 cases", "employer-link": "DW5 cases", assessments: "DW5 cases",
  "case-changes": "DW5 cases (undo)", "stage-scope": "DW5 (shared case reads of every area)", "case-work": "DW5 review", core: "DW10 (Audit.log's case id in a request; jobs and the demo call it inside their own firm scope: the job's firm, withFirm)", clients: "DW1 (the opening's client), W1; also run by the per-firm case_clients.link job, in that job's firm",
  "case-filings": "DW5 forms", "filing-changes": "DW5 forms", "form-additions": "DW5 forms",
  "review-rounds": "DW5 review", "review-runs": "DW5 review", "review-stamp": "DW5 review", readiness: "DW5 evidence-links (prepare)", "readiness-inputs": "DW5 evidence-links (prepare)",
  findings: "DW5 review", "sign-steps": "DW5 evidence-links (prepare)", submission: "DW5 evidence-links (prepare)", "submission-record": "DW5 review (filing-record)", "filing-record": "DW5 review", "release-update": "DW5 review",
  "case-checklist": "DW5 evidence-links", "case-documents": "DW5 evidence-links", "case-document-flags": "DW5 evidence-links (checklist)", "document-review-counts": "DW5 evidence-links", "case-prepare": "DW5 evidence-links, W1", "person-link": "DW2, DW9, W1",
  "case-queue": "part 4 queue (Unassigned cases, Take it)", "case-notes/service": "part 4 notes", "case-notes/timeline": "part 4 timelines", "case-notes/person-timeline": "part 4 timelines",
  "features/case-milestones": "part 4 deadlines (steps recorded, listed, cancelled)", "features/case-at-risk": "part 4 deadlines (the At-risk list; its sweep registration moved to features/case-at-risk-jobs.ts)",
  "case-export/exporter": "part 4 export and Studio (person export; run by PF-26's build job inside withFirm(job.firmId))", "case-reports": "part 4 export and Studio (dashboard; its start-up registration moved to features/case-reports.ts)",
  "case-count": "part 4 export and Studio (case count on its callers' transactions: the case opening's and the plan change's in the firm's scope; the system console's on its declared FIRM_READ use, by the firm's key)", "routes-data": "part 4 export and Studio (opening stages, in the case-opening transaction)",
  "case-close": "W1 (withdraw)", "finished-story": "no query of its own: it calls the app over HTTP as a simulated person (the door sets the firm); the census matches an API answer's filings",
};
const SETS_FIRM: Record<string, string> = { "case-deadlines/reminders": "part 4 (the reminders sweep: each case armed in its own firm, each event in its case's firm)", "case-deadlines/at-risk": "part 4 (the at-risk sweep: each firm marked in its own scope)", demo: "DW7 (the reset per Sample firm)", "fill-case": "DW6 (the form-copy queue in its case's firm)", "sample-case": "DW7, W1 (the Sample case as the Sample firm)", studio: "part 4 export and Studio (the activity feed reads the firm's cases in that firm: GET /api/activity is not behind the case door)",
  "sample-validated": "part 4 export and Studio (the finished story's validated file: read in its case's firm, found by case_firm_of_case, since the demo's background run carries no firm; review I1)" };
const NO_ENTRY = /onModuleInit|onApplicationBootstrap|setInterval\(|asJob\(|registerJob|void this\.\w+\(/;
const ALLOW = `documents/client-link-door documents/reupload-ask features/case-document-door case-access case-tasks-host client-money/reports/metrics client-money/reports/exports case-document-reads documents/keep-period search/party-search client-money/visibility-adapter client-money/reads/parties client-money/trust/service case-clients/prospect-won case-clients/client-link case-clients/live 
 form-library health where-used`.split(/\s+/).map((f) => `api/src/${f}.ts`);
const path = (f: string) => `api/src/${f}.ts`;
const proven = Object.keys(PROVEN).map(path), setsFirm = Object.keys(SETS_FIRM).map(path);
function census() {
  const listed = () => execFileSync("bash", [join(STUDIO, "tests", "fixtures", "csw3", "csw3-spike.sh"), "census"], { encoding: "utf8" }).split("\n").slice(2).filter(Boolean).map((l) => l.split("\t")[0]);
  const known = [...ALLOW, ...proven, ...setsFirm], now = listed(), extra = now.filter((f) => !known.includes(f)), stale = known.filter((f) => !now.includes(f));
  ok("CS-W3 census pass: every case-side file that queries a case table is on ALLOW, PROVEN or SETS_FIRM, and each listed file still queries one (67 files at PF-121 part 1, 69 with CS-D1 part 3's re-upload ask and CS-X1)", extra.length === 0 && stale.length === 0 && now.length === 69, { extra, stale, n: now.length });
  ok("CS-W3 census pass (parts 2 to 4): ALLOW only shrinks: 69 at part 1's last count (CS-D1 part 3 and CS-X1 added two on main), 33 after parts 2 and 3, 29 after part 4's queue and notes, 25 after its deadline reminders, 19 after its export and Studio files (43 PROVEN, 7 SETS_FIRM); no file is on two lists",
    ALLOW.length === 19 && proven.length === 43 && setsFirm.length === 7 && new Set(known).size === known.length, { allow: ALLOW.length, proven: proven.length, setsFirm: setsFirm.length });
  const read = (f: string) => readFileSync(join(STUDIO, f), "utf8");
  const entered = proven.filter((f) => NO_ENTRY.test(read(f))), unset = setsFirm.filter((f) => !/\bwithFirm\(/.test(read(f)));
  ok("CS-W3 census pass (part 2): no PROVEN file has a start-up, timer or queue entry, and every SETS_FIRM file sets its firm (withFirm)", entered.length === 0 && unset.length === 0, { entered, unset });
  ok("CS-W3 census fail (part 2): a start-up entry or a detached run added to a PROVEN file would be caught (the same test on a changed copy of runtime.ts)",
    ["  onModuleInit() { void this.db.case.findMany({}); }", "  private kick() { void this.sweep(); }"].every((line) => NO_ENTRY.test(read(path("runtime")) + "\n" + line)));
  const planted = join(STUDIO, "api", "src", `zz-csw3-planted-${process.pid}.ts`);
  writeFileSync(planted, "// a throwaway file the census must catch\nexport const x = (db: any) => db.case.findMany({});\n");
  try {
    execFileSync("git", ["-C", STUDIO, "add", "-N", planted]);   // git grep sees tracked files only: intent-to-add, undone below
    const caught = listed().filter((f) => !known.includes(f));
    ok("CS-W3 census fail: a new case-side file with an unscoped case query, not on the list, fails the census", caught.length === 1 && caught[0].endsWith(`zz-csw3-planted-${process.pid}.ts`), caught);
  } finally { try { execFileSync("git", ["-C", STUDIO, "rm", "-q", "--cached", "-f", planted]); } catch { /* not added */ } rmSync(planted, { force: true }); }
}

(async () => {
  scratch();
  await decisions();
  census();
  const c = await api();
  await areas(c);
  await queueAndNotes(c);
  await deadlines(c);
  await background(c);
  await exportAndStudio(c);
  await journeyW1(c);
  await reset(c);
  console.log(`\n${pass}/${pass + fail} passed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
