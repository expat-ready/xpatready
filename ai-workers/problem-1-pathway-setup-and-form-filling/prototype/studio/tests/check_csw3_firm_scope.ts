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
//      then trust money and money reports (client-money/trust/service, visibility-adapter, reads/parties, reports/*).
//      then documents (documents/client-link-door, reupload-ask, keep-period, features/case-document-door, case-document-reads).
//      then clients and access (case-clients/*, case-access, case-tasks-host, case-reports; tests/fixtures/csw3/csw3-part4-access-walls.sql),
//      then export and Studio (case-export/exporter, case-count, routes-data, sample-validated, studio; tests/fixtures/csw3/csw3-part4-export-walls.sql).
// Needs Visitor visa released on the copy (it runs tests/runtime/setup_visitor_visa.ts when missing). No model call, US$0.
//   zsh studio/tools/isolated.sh rt_csw3 4496 start PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_csw3_firm_scope.ts 4496 xr_studio_rt_csw3
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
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
const FNS = ["case_firm_id_of_key(text)", "case_firm_of_case(uuid)", "case_firm_of_link(text)", "case_firm_of_link_session(text)", "case_firm_of_client(text)", "case_other_firms_in_workspace(uuid, uuid[])",
  // QA1076-DOOR: the item, filing and review round lookups (20261213010100_shared__qa1076_door_children).
  "case_firm_of_item(uuid, text)", "case_firm_of_filing(uuid, text)", "case_firm_of_review(uuid, text)"];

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
    ok("CS-W3 DW8 pass: xr_case_lookup owns exactly the nine lookup functions (CS-W1's one, part 1's four, the reset's count and QA1076-DOOR's three), all in case_lookup",
      owned === "case_lookup.case_firm_id_of_key(key text),case_lookup.case_firm_of_case(case_id uuid),case_lookup.case_firm_of_client(actor text),case_lookup.case_firm_of_filing(filing_id uuid, actor text),case_lookup.case_firm_of_item(item_id uuid, actor text),case_lookup.case_firm_of_link(token_hash text),case_lookup.case_firm_of_link_session(token_hash text),case_lookup.case_firm_of_review(round_id uuid, actor text),case_lookup.case_other_firms_in_workspace(ws uuid, firms uuid[])", owned);
    const defs = sql(`select string_agg(p.proname || ':' || p.prosecdef || ':' || array_to_string(p.proconfig, ';'), ' | ' order by p.proname) from pg_proc p where p.proowner = '${R}'::regrole`);
    ok("CS-W3 DW8 pass: each is SECURITY DEFINER with search_path pinned, pg_temp last (pg_proc.proconfig)",
      defs.split(" | ").length === 9 && defs.split(" | ").every((d) => d.endsWith(":true:search_path=pg_catalog, public, case_lookup, pg_temp")), defs);
    ok("CS-W3 DW8 pass: it cannot log in, is no superuser, passes no wall and owns no table",
      sql(`select rolcanlogin::text || rolsuper || rolbypassrls || (select count(*) from pg_class where relowner = r.oid) from pg_roles r where rolname = '${R}'`) === "falsefalsefalse0");
    ok("CS-W3 DW8 fail: it holds no INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES or table-wide SELECT anywhere",
      sql(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind in ('r', 'p', 'v') and n.nspname not in ('pg_catalog', 'information_schema')
        and (has_table_privilege('${R}', c.oid, 'INSERT') or has_table_privilege('${R}', c.oid, 'UPDATE') or has_table_privilege('${R}', c.oid, 'DELETE') or has_table_privilege('${R}', c.oid, 'TRUNCATE') or has_table_privilege('${R}', c.oid, 'REFERENCES') or has_table_privilege('${R}', c.oid, 'SELECT'))`) === "0");
    const cols = sql(`select string_agg(table_name || '.' || column_name, ',' order by table_name, column_name) from information_schema.column_privileges where grantee = '${R}' and privilege_type = 'SELECT'`);
    ok("CS-W3 DW8 pass: its only column SELECTs are the ones the lookups read, person_link.id among them",
      cols === "filing.case_id,filing.id,filing_item.case_id,filing_item.id,person_link.case_id,person_link.id,person_link.token_hash,person_link_session.link_id,person_link_session.token_hash,platform_firm.id,platform_firm.key,review_round.case_id,review_round.id,runtime_case.client_actor_id,runtime_case.firm_id,runtime_case.id,runtime_case.workspace_id"
      && sql(`select count(*) from information_schema.column_privileges where grantee = '${R}' and privilege_type <> 'SELECT'`) === "0", cols);
    const pols = sql(`select string_agg(c.relname || ':' || p.polname || ':' || p.polcmd::text || ':' || pg_get_expr(p.polqual, p.polrelid) || ':' || array_to_string(p.polroles::regrole[], '+'), ',' order by c.relname, p.polname) from pg_policy p join pg_class c on c.oid = p.polrelid where c.relname in ('runtime_case', 'person_link', 'person_link_session')`);
    // CS-W4 part 2 walls person_link and person_link_session, and part 3b runtime_case: each also has PF-12's firm policy
    // (the walls' own), never a second role policy.
    ok("CS-W3 DW8 pass: one role-only policy on each table the lookups read, for xr_case_lookup's reads only (beside CS-W4's firm wall on the two link tables, and on runtime_case since part 3b)",
      pols === "person_link:case_lookup_read:r:true:xr_case_lookup,person_link:pf12_firm:*:(firm_id = platform_session_firm()):-,person_link_session:case_lookup_read:r:true:xr_case_lookup,person_link_session:pf12_firm:*:(firm_id = platform_session_firm()):-,runtime_case:case_lookup_read:r:true:xr_case_lookup,runtime_case:pf12_firm:*:(firm_id = platform_session_firm()):-", pols);
    const kids = sql(`select string_agg(c.relname || ':' || p.polcmd::text || ':' || pg_get_expr(p.polqual, p.polrelid) || ':' || array_to_string(p.polroles::regrole[], '+'), ',' order by c.relname) from pg_policy p join pg_class c on c.oid = p.polrelid where c.relname in ('filing', 'filing_item', 'review_round') and p.polroles @> array['xr_case_lookup'::regrole::oid]`);
    ok("QA1076-DOOR DW8 pass: filing, filing_item and review_round each have one role-only read policy for xr_case_lookup (case_lookup_read), and no other policy names it",
      kids === "filing:r:true:xr_case_lookup,filing_item:r:true:xr_case_lookup,review_round:r:true:xr_case_lookup"
      && sql(`select count(*) from pg_policy where polname = 'case_lookup_read' and polrelid in ('filing'::regclass, 'filing_item'::regclass, 'review_round'::regclass)`) === "3", kids);
    ok("CS-W3 DW8 fail: no CREATE on public; PUBLIC holds no EXECUTE on any of the nine; xr_data's members do",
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
  // CS-W4 part 2: the case.demo.inbox lines of the case's firm, counted before the inbox is first read.
  const inboxLines = (firm: string) => Number(sql(`select count(*) from audit_event where action = 'platform.bypass' and detail->>'use' = 'case.demo.inbox' and detail->>'firmId' = '${firm}'`));
  const firmOfK1 = sql(`select firm_id from runtime_case where id = '${k1.id}'`), before1 = inboxLines(firmOfK1);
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

  // CS-W4 part 2 (CS-W4-pl): demo_message is walled, so the case demo inbox reads as its own bypass use, with a line in
  // the trail of each firm whose message it lists; an address with no message touches no firm.
  // (The link's own emails were read above: the token and the code came from them; verifying the code empties the inbox.)
  ok("CS-W4 part 2 pass (demo inbox): the link's emails were listed with demo_message walled (token and code read), and the case's firm got case.demo.inbox lines",
    !!t && verified.status < 300 && inboxLines(firmOfK1) > before1, { t: !!t, before: before1, after: inboxLines(firmOfK1) });
  const all0 = Number(sql(`select count(*) from audit_event where action = 'platform.bypass' and detail->>'use' = 'case.demo.inbox'`));
  const none = await inbox(`nobody.${run}@example.com`);
  ok("CS-W4 part 2 fail (demo inbox): an address with no message lists nothing and writes no firm's line; as xr_app with no firm, demo_message reads nothing",
    none.length === 0 && Number(sql(`select count(*) from audit_event where action = 'platform.bypass' and detail->>'use' = 'case.demo.inbox'`)) === all0
    && sql(`select count(*) from demo_message`, "xr_app") === "0", { none: none.length });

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

// CS-W3 part 4, clients and access (Lead 33, 6 Dec IST; the pattern of #5139 and #5284). Access: case-access (the one
// caseScope rule, called only by request routes and by jobs inside their firm), case-reports (its reads run in the
// reporting door's request; its start-up registration moved to features/case-reports.ts) and case-tasks-host (its hosts
// read when a request reads the tasks; its registration moved to features/case-tasks.ts) move to PROVEN. Clients:
// case-clients/prospect-won (each prospect made a client in its own firm, the list on the poll's bypass use) and
// case-clients/client-link (the link job, run by PlatformJobs in the job's firm) move to PROVEN; case-clients/live (the
// poll: a start-up and a timer entry) moves to SETS_FIRM. Its list of clients waiting for their link ran in no firm, so
// with case_client walled it read nothing and queued no link job: it is now on its own declared use
// (client-link.bypass.ts), with each firm's platform.bypass line. case_task and review_finding are walled here as well.
async function clientsAndAccess(c: Ctx) {
  execFileSync(join(BIN, "psql"), [urlOf(DBNAME), "-X", "-q", "-v", "ON_ERROR_STOP=1", "-f", join(STUDIO, "tests", "fixtures", "csw3", "csw3-part4-access-walls.sql")], { stdio: ["ignore", "ignore", "pipe"] });
  const AW = ["case_task", "review_finding"];
  const tokenOf = async (actorId: string, firmKey: string) => (await call("POST", "/platform/session/local", { firmKey, actorId, secondStep: true }, null)).body?.token as string | undefined;
  const [tA, tB, oA] = [await tokenOf("user-O", "sample-firm"), await tokenOf("user-S", "sample-solo"), await tokenOf("user-R", "sample-firm")];
  const staff = (t: string | undefined, method: string, path: string, body?: unknown) => call(method, path, body, null, t);
  const firmOf = (k: string) => sql(`select firm_id::text from runtime_case where id = '${k}'`), [fA, fB] = [firmOf(c.k1.id), firmOf(c.k2.id)];
  // One open review finding and one after-filing item per firm, written as the owner (a restore), on each case's current stage.
  const seed = (k: string, P: string, who: string) => {
    sql(`insert into review_finding (id, firm_id, workspace_id, case_id, subject_id, severity, source, quote, created_by, stage_id)
      select gen_random_uuid(), c.firm_id, c.workspace_id, c.id, '${P}', 'MINOR', 'manual', 'Sample: CS-W3 part 4 finding', '${who}', s.id from runtime_case c join case_stage s on s.case_id = c.id and s.state = 'CURRENT' where c.id = '${k}'`);
    return sql(`insert into case_task (id, firm_id, workspace_id, case_id, kind, words, created_by, stage_id)
      select gen_random_uuid(), c.firm_id, c.workspace_id, c.id, 'after_filing_change', 'Sample: CS-W3 part 4 after-filing item', '${who}', s.id from runtime_case c join case_stage s on s.case_id = c.id and s.state = 'CURRENT' where c.id = '${k}' returning id::text`);
  };
  const [itA, itB] = [seed(c.k1.id, c.k1.P, "user-O"), seed(c.k2.id, c.k2.P, "user-S")];
  ok("CS-W3 part 4 (setup, clients and access): case_task and review_finding are walled too (2 more tables forced), and as xr_app with no firm set they read nothing while the owner reads each firm's row",
    sql(`select count(*) from pg_class where relname = any('{${AW.join(",")}}') and relrowsecurity and relforcerowsecurity`) === "2"
    && AW.every((t) => sql(`select count(*) from ${t}`, "xr_app") === "0") && !!itA && !!itB && sql(`select count(*) from review_finding where case_id in ('${c.k1.id}', '${c.k2.id}')`) !== "0");

  // case-reports (and case-access's caseScope under it): each firm's owner reads its figures through the one reporting door.
  const want = (f: string) => sql(`select (select count(*) from runtime_case where firm_id = '${f}' and status = 'OPEN') || '|' || (select count(*) from review_finding x join runtime_case c on c.id = x.case_id where c.firm_id = '${f}' and c.status = 'OPEN' and x.state = 'open')`);
  const figures = async (t: string | undefined) => {
    const r = await staff(t, "POST", "/platform/reports/query", { metrics: ["reports.cases.case_load", "reports.cases.open_review_findings"], filters: {} });
    const m = (k: string) => (r.body?.metrics ?? []).find((x: { key: string }) => x.key === k)?.reading;
    const load = (m("reports.cases.case_load")?.rows ?? []).reduce((n: number, x: { cases: number }) => n + Number(x.cases), 0);
    return { status: r.status, got: `${load}|${m("reports.cases.open_review_findings")?.value ?? "none"}` };
  };
  const [rA, rB] = [await figures(oA), await figures(tB)], [wA, wB] = [want(fA), want(fB)];
  ok("CS-W3 part 4 pass (reports): with the walls on, each firm's owner reads its open cases by stage and its open review findings, each equal to the owner's own count of that firm's rows and above zero (case-reports, case-access)",
    rA.status === 200 && rB.status === 200 && rA.got === wA && rB.got === wB && wA.split("|").every((n) => Number(n) > 0) && wB.split("|").every((n) => Number(n) > 0), { rA, wA, rB, wB });
  const both = sql(`select (select count(*) from runtime_case where firm_id in ('${fA}', '${fB}') and status = 'OPEN') || '|' || (select count(*) from review_finding x join runtime_case c on c.id = x.case_id where c.firm_id in ('${fA}', '${fB}') and c.status = 'OPEN' and x.state = 'open')`);
  ok("CS-W3 part 4 fail (reports): neither firm's figures hold the other's (neither equals both firms' counts together)", rA.got !== both && rB.got !== both, { rA: rA.got, rB: rB.got, both });

  // case-tasks-host: the hosts as a request's task reads call them (the badge, a task on a case and on a client, My Tasks).
  const unassigned = await c.open("user-O", "user-P", "p4acc");
  sql(`delete from case_team_member where case_id = '${unassigned.id}' and role = 'OFFICER'`);   // the owner's write (an unassigned case)
  const wantUnassigned = sql(`select count(*) from runtime_case c where c.firm_id = '${fA}' and c.status = 'OPEN' and not exists (select 1 from case_team_member t where t.case_id = c.id and t.ended_at is null and t.role = 'OFFICER')`);
  const [bA, bB] = [await staff(oA, "GET", "/platform/tasks/badge"), await staff(tB, "GET", "/platform/tasks/badge")];
  ok("CS-W3 part 4 pass (task hosts, badge): with the walls on, firm A's owner's badge counts its own unassigned cases, equal to the owner's count of firm A's and above zero (case-tasks-host unassignedCases)",
    unassigned.status === 201 && bA.status === 200 && String(bA.body?.cases) === wantUnassigned && Number(wantUnassigned) > 0, { open: unassigned.status, bA: bA.body, wantUnassigned });
  ok("CS-W3 part 4 fail (task hosts, badge): firm B's owner's badge never counts firm A's unassigned case", bB.status === 200 && typeof bB.body?.cases === "number" && String(bB.body.cases) === sql(`select count(*) from runtime_case c where c.firm_id = '${fB}' and c.status = 'OPEN' and not exists (select 1 from case_team_member t where t.case_id = c.id and t.ended_at is null and t.role = 'OFFICER')`), bB.body);
  const clientOf = (k: string) => sql(`select client_id::text from runtime_case where id = '${k}'`), [clA, clB] = [clientOf(c.k1.id), clientOf(c.k2.id)];
  const label = (k: string) => sql(`select c.case_number || ' · ' || cl.display_name from runtime_case c join case_client cl on cl.id = c.client_id where c.id = '${k}'`);
  const onCase = await staff(oA, "POST", "/platform/tasks", { host: { type: "case", id: c.k1.id }, title: "Sample: CS-W3 part 4 task" });
  const onClient = await staff(oA, "POST", "/platform/tasks", { host: { type: "case_client", id: clA }, title: "Sample: CS-W3 part 4 client task" });
  ok("CS-W3 part 4 pass (task hosts): with the walls on, a task on firm A's own case and on its own client is named from the walled rows (\"<case number> · <client>\", the client's name) and linked to them (case-tasks-host cases, clients)",
    onCase.status === 201 && onCase.body?.host?.label === label(c.k1.id) && onCase.body?.host?.url === `/cases/${c.k1.id}` && onClient.status === 201 && String(onClient.body?.host?.label ?? "").startsWith(sql(`select display_name from case_client where id = '${clA}'`)) && onClient.body?.host?.url === `/clients/${clA}`,
    { onCase: [onCase.status, onCase.body?.host], onClient: [onClient.status, onClient.body?.host], want: label(c.k1.id) });
  const xCase = await staff(oA, "POST", "/platform/tasks", { host: { type: "case", id: c.k2.id }, title: "Sample: must not land" });
  const xClient = await staff(oA, "POST", "/platform/tasks", { host: { type: "case_client", id: clB }, title: "Sample: must not land" });
  ok("CS-W3 part 4 fail (task hosts): a task on firm B's case or client, asked by firm A, is refused (404) and names nothing of B's", xCase.status === 404 && xClient.status === 404 && !JSON.stringify([xCase.body, xClient.body]).includes(label(c.k2.id)), { xCase: xCase.status, xClient: xClient.status });
  const items = async (t: string | undefined) => { const r = await staff(t, "GET", "/platform/tasks/mine"); return { status: r.status, ids: ((r.body?.items ?? []) as { id: string; source?: string }[]).filter((i) => i.source === "case_filing").map((i) => i.id) }; };
  const [mA, mB] = [await items(tA), await items(tB)];
  ok("CS-W3 part 4 pass (task hosts, after-filing items): with the walls on, each firm's case officer's My Tasks lists the after-filing item of its own case (case-tasks-host afterFiling, case_task walled)",
    mA.status === 200 && mB.status === 200 && mA.ids.includes(itA) && mB.ids.includes(itB), { mA, mB, itA, itB });
  ok("CS-W3 part 4 fail (task hosts, after-filing items): neither officer's list holds the other firm's item", !mA.ids.includes(itB) && !mB.ids.includes(itA), { mA, mB });

  // Clients: the poll (case-clients/live) and the catch-up (prospect-won) as the API runs them, in this process as xr_app
  // through the walled pool with unscoped queries walled (deadlines() called wallUnscopedQueries), no request, no firm.
  const { WalledPool, appDatabaseUrl, onBypassAudit } = await import("../api/src/platform/firm-scope.ts");
  const { ProspectWonPoll } = await import("../api/src/case-clients/live.ts");
  const { LINK_JOB, linkFirmClients } = await import("../api/src/case-clients/client-link.ts");
  const { foPersonPort } = await import("../api/src/front-office/people/fo-person-port.ts");
  const { PrismaClient } = await import("@prisma/client"), { PrismaPg } = await import("@prisma/adapter-pg");
  const pool = new WalledPool({ connectionString: appDatabaseUrl(urlOf(DBNAME), {}), max: 2, options: "-c TimeZone=UTC" }), db = new PrismaClient({ adapter: new PrismaPg(pool) });
  const lines = (use: string, f: string) => Number(sql(`select count(*) from audit_event where action = 'platform.bypass' and detail->>'use' = '${use}' and detail->>'firmId' = '${f}'`));
  try {
    const W = sql(`select workspace_id from runtime_case where id = '${c.k1.id}'`);
    // A won prospect in each firm (its outbox event written as the owner, as front-office/prospects writes it).
    const won = (f: string, given: string) => {
      const p = randomUUID(), key = sql(`select key from platform_firm where id = '${f}'`);
      const payload = JSON.stringify({ firm_id: f, firm_key: key, prospect_id: p, lead_id: randomUUID(), won_via: "CONVERTED", retainer_id: null, representative_staff_id: null, representative_actor_id: null, owner_staff_id: null, interested_in: null,
        answers: { "person.given_names": given, "person.family_name": "Sample", "person.email": null, "person.phone_number": null, "person.current_residence_country": null }, consent_ids: [], sealed_retainer_sha256: null, type: "INDIVIDUAL", fromStageKey: "new", retainerSigned: false, subject: { subject: "PERSON", personId: randomUUID() } });
      sql(`insert into module_event (id, firm_id, type, subject_id, payload) values (gen_random_uuid(), '${f}', 'prospect.won', '${p}', '${payload}'::jsonb)`);
      return p;
    };
    const [pA, pB] = [won(fA, "Wren"), won(fB, "Yara")];
    // A client waiting for its link in each firm (a restore's row: triggers off, so only the pending flag stands for it).
    const waitOn = (cl: string) => sql(`set session_replication_role = replica; update case_client set fo_person_id = null, fo_company_id = null, fo_link_pending = true where id = '${cl}'`);
    waitOn(clA); waitOn(clB);
    const queued: { name: string; key: string; firmId: string; ranAs: string | undefined; bypass: string | undefined }[] = [];
    const { currentBypass } = await import("../api/src/platform/firm-scope.ts");
    const jobs = { runner: { started: true }, handle: async () => undefined, enqueue: async (name: string, _p: unknown, o: { key: string; firmId: string }) => { queued.push({ name, key: o.key, firmId: o.firmId, ranAs: currentFirm(), bypass: currentBypass() }); return { queued: true }; } };
    const LW = "case_clients.link_waiting", CU = "cases.prospect-won.catch-up", [lA0, lB0, cA0, cB0] = [lines(LW, fA), lines(LW, fB), lines(CU, fA), lines(CU, fB)];
    ok("CS-W3 part 4 (setup, clients): as the app with no firm, the clients waiting for their link read nothing (so only a bypass use can list them)",
      Number(sql(`select count(*) from case_client where fo_link_pending`)) >= 2 && sql(`select count(*) from case_client where fo_link_pending`, "xr_app") === "0");
    // The front office's port stands in for the catch-up (these Sample prospects have no fo_prospect row): it records the
    // firm each client's person is asked for in; the link job below runs the real port.
    const foIn: { firmId: string; ranAs: string | undefined }[] = [];
    const foStub = { ensureForClient: async (_tx: unknown, a: { firmId: string }) => { foIn.push({ firmId: a.firmId, ranAs: currentFirm() }); return { foPersonId: randomUUID() }; }, ensureCompanyForClient: async () => { throw new Error("Sample: no company here"); } };
    const poll = new ProspectWonPoll(db as never, { id: async () => W } as never, foStub as never, jobs as never);
    // This process's own link_waiting lines (the copy's API runs its own poll, which writes lines of its own to the trail).
    const mine: string[] = [], base = onBypassAudit(null);
    onBypassAudit({ record: async (tx: unknown, e: { firmId?: string; detail?: { use?: string } }) => { if (e.detail?.use === LW) mine.push(String(e.firmId)); return (base as { record: (t: unknown, x: unknown) => Promise<unknown> }).record(tx, e); } } as never);
    const mineOf = (f: string) => mine.filter((x) => x === f).length;
    await poll.tick();
    const madeOf = (p: string) => sql(`select coalesce(string_agg(firm_id::text || '|' || (fo_person_id is not null)::text, ','), 'none') from case_client where prospect_id::text = '${p}'`);
    ok("CS-W3 part 4 pass (clients, catch-up): with the walls on, one poll lists the won prospects on its bypass use and makes each a linked client in its own firm (the person asked for in that firm), with a platform.bypass line in each firm's trail (case-clients/live, prospect-won)",
      madeOf(pA) === `${fA}|true` && madeOf(pB) === `${fB}|true` && lines(CU, fA) > cA0 && lines(CU, fB) > cB0 && (poll.last?.failed ?? []).length === 0
      && foIn.length === 2 && foIn.every((x) => x.ranAs === x.firmId), { a: madeOf(pA), b: madeOf(pB), failed: poll.last?.failed, foIn });
    const keyed = (f: string, cl: string) => queued.find((q) => q.name === LINK_JOB && q.firmId === f && q.key.endsWith(`:${cl}`) && q.key.includes(f.toLowerCase()));
    ok("CS-W3 part 4 pass (clients, link jobs): the same poll lists the waiting clients on case_clients.link_waiting and queues each firm's link job with that firm, keyed on its waiting client, with a platform.bypass line in each firm's trail (case-clients/live)",
      !!keyed(fA, clA) && !!keyed(fB, clB) && mineOf(fA) === 1 && mineOf(fB) === 1 && lines(LW, fA) >= lA0 + 1 && lines(LW, fB) >= lB0 + 1, { queued, mine, lA: lines(LW, fA) - lA0, lB: lines(LW, fB) - lB0 });
    ok("CS-W3 part 4 fail (clients, link jobs): no job is queued on the bypass or in a firm other than its own, and none names the other firm's client",
      queued.every((q) => q.bypass === undefined && q.ranAs === undefined) && !queued.some((q) => (q.firmId === fA && q.key.endsWith(clB)) || (q.firmId === fB && q.key.endsWith(clA))), queued);
    const n = queued.length;
    try { await poll.tick(); } finally { onBypassAudit(base); }
    ok("CS-W3 part 4 fail (clients, link jobs): a second poll within the check's wait lists nothing again (no job, no new line): the list runs at most once each CASE_CLIENT_LINK_CHECK_MS, not every poll",
      queued.length === n && mineOf(fA) === 1 && mineOf(fB) === 1, { more: queued.slice(n), mine });
    // Breaker F1's shape: firm B's line cannot be written, so B is skipped (no job), A is still queued, and the run fails (logged).
    const poll2 = new ProspectWonPoll(db as never, { id: async () => W } as never, foStub as never, jobs as never);
    const was = onBypassAudit({ record: async (tx: unknown, e: { firmId?: string }) => { if (e.firmId === fB) throw new Error("Sample: audit down for firm B"); return (was as { record: (t: unknown, x: unknown) => Promise<unknown> }).record(tx, e); } } as never);
    const m = queued.length, { logPort } = await import("../api/src/platform/observability/log.ts");
    const logged: string[] = [], [wasError, wasWarn] = [logPort.error, logPort.warn];
    logPort.error = (event: string, ...rest: unknown[]) => { logged.push(event); return (wasError as (...a: unknown[]) => void)(event, ...rest); };
    logPort.warn = (event: string, ...rest: unknown[]) => { logged.push(event); return (wasWarn as (...a: unknown[]) => void)(event, ...rest); };
    try { await poll2.tick(); } finally { onBypassAudit(was); logPort.error = wasError; logPort.warn = wasWarn; }
    const more = queued.slice(m);
    // Review r1 N1: the run fails after the skip (live.ts throws; the poll logs won_prospect_poll_failed), and B's skip is logged.
    ok("CS-W3 part 4 fail (clients, link jobs): when firm B's platform.bypass line cannot be written, firm B's link job is not queued, firm A's still is, B's skip is logged and the run fails",
      more.some((q) => q.firmId === fA) && !more.some((q) => q.firmId === fB) && logged.includes("case_clients_link_firm_skipped") && logged.includes("won_prospect_poll_failed"), { more, logged });

    // Review r2 R2-1: the command's own way of running each prospect (commandEach), in this process with the walled pool and
    // this process's audit port, so the copy's API poll cannot answer for it: two prospects in firm A and one in firm B give
    // exactly one catch-up line per firm, and each prospect is made a client in its own firm.
    const { asBypass } = await import("../api/src/platform/firm-scope.ts");
    const { catchUpProspectsWon, commandEach, CATCH_UP_USE } = await import("../api/src/case-clients/prospect-won.ts");
    const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
    const [pA2, pA3, pB2] = [won(fA, "Uma"), won(fA, "Vic"), won(fB, "Xia")], cmdLines: string[] = [], cmdBase = onBypassAudit(null);
    onBypassAudit({ record: async (tx: unknown, e: { firmId?: string; detail?: { use?: string } }) => { if (e.detail?.use === CATCH_UP_USE) cmdLines.push(String(e.firmId)); return (cmdBase as { record: (t: unknown, x: unknown) => Promise<unknown> }).record(tx, e); } } as never);
    foIn.length = 0;
    let cmd: { results: { prospectId: string }[]; failed: unknown[] } = { results: [], failed: [] };
    try { cmd = await asBypass(CATCH_UP_USE, () => catchUpProspectsWon(db as never, { workspaceId: W, foPerson: foStub as never, audit: auditEvent as never }, commandEach(db as never))); } finally { onBypassAudit(cmdBase); }
    const cmdMine = (p: string) => cmd.results.some((x) => x.prospectId === p);
    ok("CS-W3 part 4 pass (clients, the command's each): run as the command runs it, the catch-up writes exactly one catch-up line per firm (firm A's two prospects, one line) and makes each prospect a client in its own firm, the person asked for in that firm (case-clients/prospect-won commandEach, review r2 R2-1)",
      cmdLines.filter((f) => f === fA).length === 1 && cmdLines.filter((f) => f === fB).length === 1 && [pA2, pA3, pB2].every(cmdMine)
      && madeOf(pA2) === `${fA}|true` && madeOf(pA3) === `${fA}|true` && madeOf(pB2) === `${fB}|true` && foIn.length === 3 && foIn.every((x) => x.ranAs === x.firmId), { cmdLines, cmd, foIn });
    const outside: string[] = [], outBase = onBypassAudit(null);
    onBypassAudit({ record: async (tx: unknown, e: { firmId?: string }) => { outside.push(String(e.firmId)); return (outBase as { record: (t: unknown, x: unknown) => Promise<unknown> }).record(tx, e); } } as never);
    let noLine: string | undefined;
    try { noLine = await commandEach(db as never)(fA, async () => currentFirm()); } finally { onBypassAudit(outBase); }
    ok("CS-W3 part 4 fail (clients, the command's each): outside the bypass use it writes no line and still runs the work only as the named firm", noLine === fA && outside.length === 0, { noLine, outside });

    // Review r1 I1: the catch-up's command (tsx api/src/case-clients/prospect-won.ts) as a separate process: its own
    // platform_bypass crossing in its log, and firm A's prospect tried in firm A.
    const pC = won(fA, "Zane"), cA1 = lines(CU, fA), wsKey = sql(`select key from workspace where id = '${W}'`);
    let cli = "";
    try { cli = execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "api", "src", "case-clients", "prospect-won.ts")], { encoding: "utf8", env: { ...process.env, DATABASE_URL: urlOf(DBNAME), STUDIO_WORKSPACE_KEY: wsKey }, stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { cli = String((e as { stdout?: string }).stdout ?? e); }
    // It runs the real FoPersonPort, which finds no fo_prospect row for this Sample event: the prospect is tried in firm A
    // (the port reads firm A's own prospects, firm-scoped) and named as failed in firm A; no client is made anywhere.
    const out = (() => { try { return JSON.parse(cli.trim().split("\n").at(-1) ?? "{}") as { results?: unknown[]; failed?: { prospectId: string; firmId: string; error: string }[] }; } catch { return {}; } })();
    ok("CS-W3 part 4 pass (clients, the catch-up's command): the command lists on its declared use, writes a catch-up line to firm A's trail, and tries firm A's won prospect in firm A (case-clients/prospect-won, review r1 I1)",
      // at least one: the copy's own API poll may also try it meanwhile; the command's own crossing is in its log (platform_bypass)
      lines(CU, fA) >= cA1 + 1 && /"event":"platform_bypass","use":"cases\.prospect-won\.catch-up"/.test(cli) && (out.failed ?? []).some((f) => f.prospectId === pC && f.firmId === fA && /FoPersonNotFound/.test(f.error)) && madeOf(pC) === "none", { lines: lines(CU, fA) - cA1, out, made: madeOf(pC) });

    // The link job (case-clients/client-link) as PlatformJobs runs it: in the job's firm.
    const pending = (cl: string) => sql(`select fo_link_pending::text || '|' || (fo_person_id is not null)::text from case_client where id = '${cl}'`);
    const runA = await withFirm(fA, () => linkFirmClients(db as never, foPersonPort as never, fA));
    ok("CS-W3 part 4 pass (clients, link job): with the walls on, firm A's link job, in firm A, links firm A's waiting client (case-clients/client-link)",
      runA.linked >= 1 && runA.failed.length === 0 && pending(clA) === "false|true", { runA, a: pending(clA) });
    const crossed = await withFirm(fA, () => linkFirmClients(db as never, foPersonPort as never, fB));
    ok("CS-W3 part 4 fail (clients, link job): a job in firm A naming firm B links nothing (the walls hide B's clients), and firm B's client still waits",
      crossed.linked === 0 && crossed.failed.length === 0 && pending(clB) === "true|false", { crossed, b: pending(clB) });
    const runB = await withFirm(fB, () => linkFirmClients(db as never, foPersonPort as never, fB));
    ok("CS-W3 part 4 pass (clients, link job): firm B's own job, in firm B, then links its client", runB.linked >= 1 && pending(clB) === "false|true", { runB, b: pending(clB) });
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
  // CS-W4 part 3c (breaker M1): the mark goes through the database's fill_copy_no_case_firm(copy) (behind the wall, with no
  // firm set); its words and its "only when the case has no firm" are proven on a real database in check_csw4_walls.ts.
  const marked: { sql: string; values: unknown[] }[] = [];
  const stub = { $queryRaw: async (s: TemplateStringsArray, ...values: unknown[]) => { const q = s.join("?"); if (/fill_copy_no_case_firm/.test(q)) { marked.push({ sql: q, values }); return [{ fill_copy_no_case_firm: 1 }]; } return [{ firm }]; } };
  const queue = new CaseForms(stub as never, {} as never, {} as never) as unknown as { run: (id: string) => Promise<void>; runInCaseFirm: (j: { id: string; caseId: string }) => Promise<void> };
  queue.run = async () => { ranAs = currentFirm(); };
  await withFirm(u(904), () => queue.runInCaseFirm({ id: u(901), caseId: u(902) }));
  ok("CS-W3 DW6 pass (the queue's step): a job runs in its case's firm, not in the firm of the request that started the drain", ranAs === u(903) && marked.length === 0, { ranAs, marked });
  firm = null; ranAs = "never";
  await withFirm(u(904), () => queue.runInCaseFirm({ id: u(901), caseId: u(902) }));
  ok("CS-W3 DW6 fail: a job whose case has no firm never runs, and its copy is marked failed (fill_copy_no_case_firm, NO_CASE_FIRM's words; CS-W4 part 3c)",
    ranAs === "never" && marked.length === 1 && marked[0].values[0] === u(901) && !!NO_CASE_FIRM, marked);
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
  // QA-1086: the lookup's answer is every non-Sample case in the workspace, read here by the owner past the walls, so a
  // suite run before this one on the same copy (check_ij2_firm_from_platform.ts's sign-up firms hold cases here too)
  // changes both sides alike; it is at least 1 (the fixture case).
  const othersByOwner = sql(`select count(*) from runtime_case where workspace_id = '${W}' and firm_id <> all(array(${sampleIds}))`);
  const othersByLookup = sql(`select case_lookup.case_other_firms_in_workspace('${W}'::uuid, '{${sql(`select string_agg(id::text, ',') from platform_firm where key in ('sample-firm', 'sample-solo')`)}}'::uuid[])`, "xr_app");
  ok("CS-W3 DW7 fail: the count reads past the walls only as a count: the lookup is the one definer function, and xr_app alone sees no fixture case",
    othersByLookup === othersByOwner && Number(othersByOwner) >= 1 && sql(`select count(*) from runtime_case where id = '${KW}'`) === "1" && sql(`select count(*) from runtime_case where id = '${KW}'`, "xr_app") === "0", { othersByLookup, othersByOwner });
  sql(`set session_replication_role = replica; delete from runtime_case where id = '${KW}';`);
  const before = Number(sql(`select count(*) from runtime_case where firm_id in (${sampleIds})`));
  // CS-W4 part party (review r1 Important 1, breaker r1 M1): a person with no firm in the demo workspace (a party, its
  // profile, a person record and a name answer, as CS-W2 cases 3b or CS-W3-r1's two-firm "left" leave them). With party
  // walled the app role cannot see it; the reset must still delete it, on its named bypass step, and not fail (500).
  const NF = u(709), NFS = u(710), linesBefore = Number(sql(`select count(*) from audit_event where action = 'platform.bypass' and detail->>'step' = 'demo.reset.no-firm-people'`));
  const nfSeed = (() => { try { sql(`set session_replication_role = replica;
    insert into party (id, workspace_id, firm_id) values ('${NF}', '${W}', null);
    insert into party_profile (id, workspace_id, party_id, display_name, firm_id) values (gen_random_uuid(), '${W}', '${NF}', 'Sample No Firm', null);
    insert into answer_subject (id, workspace_id, party_id, subject_kind, label, firm_id) values ('${NFS}', '${W}', '${NF}', 'child', 'Sample No Firm', null);
    insert into client_canonical_answer (id, workspace_id, party_id, subject_id, firm_id, canonical_field_id, canonical_field_key, value_json, status, source_json)
      select gen_random_uuid(), '${W}', '${NF}', '${NFS}', null, f.id, 'person.given_names', '"Sample"', 'DECLARED', '{"channel":"agent_view","actor":"dw7"}' from canonical_field f where f.canonical_field_key = 'person.given_names' and f.workspace_id = '${W}' order by f.version desc limit 1;`); return ""; } catch (e) { return String(e).slice(0, 300); } })();
  const nfAnswers = sql(`select count(*) from client_canonical_answer where subject_id = '${NFS}'`);
  const r = await call("POST", "/demo/reset", { confirm: "RESET" }, "user-A");
  const left = Number(sql(`select count(*) from runtime_case where firm_id in (${sampleIds})`)), partyLeft = Number(sql(`select count(*) from party where firm_id in (${sampleIds})`));
  ok("CS-W3 DW7 pass: with the fixture case removed, the demo reset runs per Sample firm and deletes every Sample case and person", r.status < 300 && before > 0 && left === 0 && partyLeft === 0, { status: r.status, body: JSON.stringify(r.body).slice(0, 300), before, left, partyLeft });
  const nfLeft = Number(sql(`select count(*) from party where id = '${NF}'`)) + Number(sql(`select count(*) from answer_subject where id = '${NFS}'`));
  const linesAfter = Number(sql(`select count(*) from audit_event where action = 'platform.bypass' and detail->>'step' = 'demo.reset.no-firm-people'`));
  ok("CS-W4 part party DW7 pass and fail (review r1 Important 1, breaker r1 M1): a person with no firm (with a name answer) in the demo workspace, which the walled app role cannot see, is deleted by the reset on its named bypass step with a trail line, and the reset does not fail",
    nfSeed === "" && nfAnswers === "1" && r.status < 300 && nfLeft === 0 && linesAfter === linesBefore + 1, { nfSeed, nfAnswers, status: r.status, nfLeft, linesBefore, linesAfter });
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
// CS-W3 part 4, trust money and money reports (Lead 26's order, 5 Dec IST): client-money/trust/service (a trust deposit
// on a case: the case is checked against the caller's visibility and its client's front-office link),
// client-money/visibility-adapter (MoneyVisibilityPort: the cases in scope, and their linked parties through caseLinks),
// client-money/reads/parties (the party search: a client found through their case's link) and client-money/reports/metrics
// (the dashboard figures; a person filter reads the person's cases) run only in staff requests behind the door, so they
// move to PROVEN (metrics' start-up registration moved to features/client-money-metrics.ts); client-money/reports/exports
// runs as a job and sets the job's firm itself (withFirm), so it moves to SETS_FIRM. Their case tables (runtime_case,
// case_client, case_team_member) are walled already. Each pass line reads back a value only a walled read can give.
async function money(c: Ctx) {
  const tokenOf = async (actorId: string, firmKey: string) => (await call("POST", "/platform/session/local", { firmKey, actorId, secondStep: true }, null)).body?.token as string | undefined;
  const [tA, tB] = [await tokenOf("user-R", "sample-firm"), await tokenOf("user-S", "sample-solo")];
  const staff = (t: string | undefined, method: string, path: string, body?: unknown) => call(method, path, body, null, t);
  const R = "set session_replication_role = replica;", run = Date.now().toString(36);
  const firmOf = (k: string) => sql(`select firm_id::text from runtime_case where id = '${k}'`), [fA, fB] = [firmOf(c.k1.id), firmOf(c.k2.id)];
  const staffOf = (actor: string) => sql(`select id::text from platform_staff where actor_id = '${actor}'`);
  // Setup, as the owner: trust answered Yes for both firms; a front-office person per firm (no prospect: found only through
  // the case link), linked to that firm's test case's client, with user-O the file owner of k1's client; one issued invoice
  // on each case on a quiet past day, for the dashboard's person filter.
  sql(`${R} insert into money_payment_settings (firm_id, trust_answer, trust_answered_by, trust_answered_at, updated_by, updated_at) values ('${fA}', 'YES', 'seed', now(), 'seed:CS-W3', now()), ('${fB}', 'YES', 'seed', now(), 'seed:CS-W3', now())
    on conflict (firm_id) do update set trust_answer = 'YES', trust_answered_by = 'seed', trust_answered_at = now()`);
  const names = { A: `Csw3money${run} Alpha`, B: `Csw3money${run} Bravo` };
  const person = (firm: string, given: string) => sql(`${R} insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firm}', '${given}', 'Sample', 'csw3.money.${given.slice(-5).toLowerCase()}.${run}@example.org', 'seed:CS-W3', now()) returning id::text`);
  const [PA, PB] = [person(fA, names.A.split(" ")[0] + "a"), person(fB, names.B.split(" ")[0] + "b")];
  const [nameA, nameB] = [`${names.A.split(" ")[0]}a Sample`, `${names.B.split(" ")[0]}b Sample`];
  const link = (k: string, p: string, owner = "") => sql(`${R} update case_client set fo_person_id = '${p}'${owner ? `, file_owner = '${owner}'` : ""} where id = (select client_id from runtime_case where id = '${k}')`);
  link(c.k1.id, PA, staffOf("user-O")); link(c.k2.id, PB);
  const DAY = "2026-06-15";
  const invoice = (firm: string, p: string, k: string, minor: number) => {
    const id = sql(`${R} insert into money_invoice (firm_id, person_id, case_id, number, currency, due_date, issued_at, issued_by, created_by, updated_at) values ('${firm}', '${p}', '${k}', 'CSW3-${run}-${minor}', 'CAD', '${DAY}', '${DAY}T12:00:00Z', 'seed', 'seed:CS-W3', now()) returning id::text`);
    sql(`${R} insert into money_invoice_line (firm_id, invoice_id, position, kind, description, quantity, unit_amount_minor, amount_minor, tax_rate_ppm, tax_minor, currency) values ('${firm}', '${id}', 1, 'FEE', 'Sample', 1, ${minor}, ${minor}, 0, 0, 'CAD')`);
  };
  invoice(fA, PA, c.k1.id, 123456); invoice(fB, PB, c.k2.id, 77700);
  ok("CS-W3 part 4 (setup, money): both test firms answer trust Yes, and each test case's client is linked to its own firm's front-office person",
    !!tA && !!tB && sql(`select count(*) from case_client cc join runtime_case k on k.client_id = cc.id where (k.id = '${c.k1.id}' and cc.fo_person_id = '${PA}') or (k.id = '${c.k2.id}' and cc.fo_person_id = '${PB}')`) === "2", { tA: !!tA, tB: !!tB });

  // client-money/case-of-client (called by trust/service; it held this read until QA1321-INVOICE-CASE) and client-money/visibility-adapter: a deposit on the firm's own case (the case must be in
  // the caller's visibility, read on runtime_case under the wall, and its client linked to the payer, read on case_client).
  const entries = (k: string) => Number(sql(`select count(*) from money_trust_entry where case_id = '${k}'`));
  const dep = (t: string | undefined, p: string, k: string, key: string) => staff(t, "POST", "/front-office/money/trust/deposits", { personId: p, caseId: k, method: "E_TRANSFER", amountMinor: 25000, currency: "CAD", reference: `CSW3-${key}`, idempotencyKey: `csw3p4-money-${key}-${run}` });
  const [dA, dB] = [await dep(tA, PA, c.k1.id, "a"), await dep(tB, PB, c.k2.id, "b")];
  ok("CS-W3 part 4 pass (trust deposit): with the walls on, each firm's owner records a trust deposit on its own case for that case's client, and the entry carries the case (client-money/trust/service, visibility-adapter)",
    dA.status === 201 && dB.status === 201 && entries(c.k1.id) === 1 && entries(c.k2.id) === 1 && sql(`select firm_id::text from money_trust_entry where id = '${dA.body?.entryId}'`) === fA,
    { dA: dA.status, dB: dB.status, a: dA.body, nA: entries(c.k1.id), nB: entries(c.k2.id) });
  const xs = [await dep(tA, PA, c.k2.id, "xa"), await dep(tB, PB, c.k1.id, "xb")];
  ok("CS-W3 part 4 fail (trust deposit): a deposit naming the other firm's case is 404 both ways and writes nothing",
    xs.every((r) => r.status === 404) && entries(c.k1.id) === 1 && entries(c.k2.id) === 1, xs.map((r) => [r.status, r.body?.detail]));

  // client-money/reads/parties (and caseLinks in the adapter): the person has no prospect, so only the case link finds them.
  const search = (t: string | undefined, q: string) => staff(t, "GET", `/front-office/money/parties?q=${encodeURIComponent(q)}`);
  const ids = (r: Res) => ((r.body?.items ?? []) as { id: string }[]).map((x) => x.id);
  const [sA, sB] = [await search(tA, nameA), await search(tB, nameB)];
  ok("CS-W3 part 4 pass (party search): with the walls on, each firm finds its own case's client by name, found only through the case's link (client-money/reads/parties)",
    sA.status === 200 && sB.status === 200 && ids(sA).includes(PA) && ids(sB).includes(PB), { sA: sA.status, a: ids(sA), sB: sB.status, b: ids(sB) });
  const [xA, xB] = [await search(tA, nameB), await search(tB, nameA)];
  ok("CS-W3 part 4 fail (party search): neither firm finds the other firm's client", xA.status === 200 && xB.status === 200 && !ids(xA).includes(PB) && !ids(xB).includes(PA), { xA: ids(xA), xB: ids(xB) });

  // client-money/reports/metrics: "Fees billed" narrowed to one person reads that person's cases (runtime_case, case_client's
  // file owner, case_team_member) under the walls, in the caller's firm.
  const billed = async (t: string | undefined, actor: string) => {
    const r = await staff(t, "POST", "/platform/reports/query", { metrics: ["reports.money.fees_billed"], filters: { staffId: staffOf(actor), from: DAY, to: DAY } });
    const m = ((r.body?.metrics ?? []) as { key: string; status: string; reading?: { figures?: { currency: string; amount: string }[] } | null }[]).find((x) => x.key === "reports.money.fees_billed");
    return { status: r.status, ok: m?.status, cad: m?.reading?.figures?.find((x) => x.currency === "CAD")?.amount ?? null };
  };
  const [mO, mS] = [await billed(tA, "user-O"), await billed(tB, "user-S")];
  ok("CS-W3 part 4 pass (dashboard): with the walls on, \"Fees billed\" for the day narrowed to the file owner counts the invoice on their case, in each firm (client-money/reports/metrics)",
    mO.status === 200 && mO.ok === "OK" && mO.cad === "1234.56" && mS.status === 200 && mS.ok === "OK" && mS.cad === "777.00", { mO, mS });
  // Breaker Minor 2: each refusal is a read that answered (status OK), not an unavailable or withheld figure.
  const [mT, mXA, mXB] = [await billed(tA, "user-T"), await billed(tA, "user-S"), await billed(tB, "user-O")];
  ok("CS-W3 part 4 fail (dashboard): narrowed to a person with no part in that case the figure answers and holds none of it, and narrowed to the other firm's staff each firm's figure answers and holds nothing of the other firm's",
    [mT, mXA, mXB].every((m) => m.status === 200 && m.ok === "OK") && mT.cad !== "1234.56" && mXA.cad === null && mXB.cad === null, { mT, mXA, mXB });

  // client-money/reports/exports: the trust ledger export, built by the export job in its firm (withFirm), names the case.
  const caseNo = (k: string) => sql(`select case_number from runtime_case where id = '${k}'`), [noA, noB] = [caseNo(c.k1.id), caseNo(c.k2.id)];
  const today = sql("select (now() at time zone 'UTC')::date::text"), yesterday = sql("select ((now() at time zone 'UTC')::date - 1)::text");
  const exportOf = async (t: string | undefined) => {
    const made = await staff(t, "POST", "/front-office/money/exports", { from: yesterday, to: today, kinds: ["TRUST_LEDGER"] });
    const id = made.body?.id as string | undefined;
    let state = "";
    await until(async () => { state = (await staff(t, "GET", `/front-office/money/exports/${id}`)).body?.state ?? ""; return state === "READY" || state === "FAILED"; }, 60_000);
    const file = state === "READY" ? await staff(t, "GET", `/front-office/money/exports/${id}/trust_ledger.csv`) : null;
    return { made: made.status, id, state, csv: typeof file?.body === "string" ? file.body : "" };
  };
  const [eA, eB] = [await exportOf(tA), await exportOf(tB)];
  // Case numbers count per firm (both test cases can be C-2026-00001), so the case number is checked on the deposit's own
  // row, and the other firm's rows by the deposits' references.
  const rowOf = (csv: string, ref: string) => csv.split(/\r?\n/).find((l) => l.includes(ref)) ?? "";
  ok("CS-W3 part 4 pass (export): with the walls on, each firm's trust ledger export is built by the job in its own firm and names its own case's number on the deposit's row (client-money/reports/exports)",
    eA.made === 202 && eA.state === "READY" && !!noA && rowOf(eA.csv, "CSW3-a").includes(noA) && eB.state === "READY" && !!noB && rowOf(eB.csv, "CSW3-b").includes(noB),
    { eA: { ...eA, csv: eA.csv.slice(0, 300) }, eB: { ...eB, csv: eB.csv.slice(0, 300) }, noA, noB });
  ok("CS-W3 part 4 fail (export): neither firm's export holds the other firm's deposit, and the other firm's export id is 404",
    !!eA.csv && !!eB.csv && !eA.csv.includes("CSW3-b") && !eB.csv.includes("CSW3-a") && (await staff(tB, "GET", `/front-office/money/exports/${eA.id}`)).status === 404, { a: rowOf(eA.csv, "CSW3-b"), b: rowOf(eB.csv, "CSW3-a") });
  // What each pass line above would get with no firm set: the case reads they rest on (the case link, a person's cases)
  // read nothing as xr_app, so the deposit would be 404, the party unfound, the figure empty and the export's case blank.
  ok("CS-W3 part 4 fail (money): the same case reads with no firm set find nothing (the case link of firm A's case, and user-O's cases as file owner)",
    sql(`select count(*) from runtime_case k join case_client cc on cc.id = k.client_id and cc.firm_id = k.firm_id where k.firm_id = '${fA}' and cc.fo_person_id = '${PA}'`, "xr_app") === "0"
    && sql(`select count(*) from runtime_case k join case_client cc on cc.id = k.client_id where cc.file_owner = '${staffOf("user-O")}'`, "xr_app") === "0"
    && sql(`select count(*) from runtime_case k join case_client cc on cc.id = k.client_id and cc.firm_id = k.firm_id where k.firm_id = '${fA}' and cc.fo_person_id = '${PA}'`) === "1");
}

// CS-W3 part 4, documents (Lead 32, 6 Dec IST): documents/client-link-door and features/case-document-door (the person's
// own link uploads through the rail's CLIENT_LINK door; the doors' start-up registration moved to features/case-upload-
// doors.ts), case-document-reads (a document's "Read by" list and file check, staff routes), documents/reupload-ask (run
// by the scan job in the job's firm) and documents/keep-period (the list, a staff route; the weekly run on its declared
// bypass use; each firm's reminder in its own firm, withFirm). With case_document, person_link and person_link_session
// also walled (csw3-part4-documents-walls.sql), each firm's own document answers and the other firm's never does.
async function documents(c: Ctx) {
  execFileSync(join(BIN, "psql"), [urlOf(DBNAME), "-X", "-q", "-v", "ON_ERROR_STOP=1", "-f", join(STUDIO, "tests", "fixtures", "csw3", "csw3-part4-documents-walls.sql")], { stdio: ["ignore", "ignore", "pipe"] });
  ok("CS-W3 part 4 (setup, documents): the document walls are on (3 more tables forced), and as xr_app with no firm set they read nothing",
    sql(`select count(*) from pg_class where relname in ('case_document', 'person_link', 'person_link_session') and relrowsecurity and relforcerowsecurity`) === "3"
    && sql(`select (select count(*) from case_document) + (select count(*) from person_link) + (select count(*) from person_link_session)`, "xr_app") === "0");
  const tokenOf = async (actorId: string, firmKey: string) => (await call("POST", "/platform/session/local", { firmKey, actorId, secondStep: true }, null)).body?.token as string | undefined;
  const [tA, tB] = [await tokenOf("user-R", "sample-firm"), await tokenOf("user-S", "sample-solo")];
  const staff = (t: string | undefined, method: string, path: string, body?: unknown) => call(method, path, body, null, t);
  const firmOf = (k: string) => sql(`select firm_id::text from runtime_case where id = '${k}'`), [fA, fB] = [firmOf(c.k1.id), firmOf(c.k2.id)];
  const run = Date.now().toString(36);
  const tus = async (session: string, method: string, path: string, headers: Record<string, string> = {}, body?: Uint8Array) => {
    const r = await fetch(`${BASE}${path}`, { method, headers: { authorization: `Bearer ${session}`, "tus-resumable": "1.0.0", ...headers }, ...(body ? { body: Buffer.from(body) } : {}) });
    return { status: r.status, headers: r.headers, text: (await r.text()).trim() };
  };
  const b64 = (s: string) => Buffer.from(s).toString("base64");
  const UPLOADS = "/api/link/files/uploads";
  const { textPdf } = await import("../acceptance/lib/fixtures.ts");

  // Setup through the API with the walls on: per firm a new case, its partner, the partner's link opened with its code
  // (person_link and its session written and read as the door's firm), then one upload through the link for an open line.
  const viaLink = async (officer: string, client: string, tag: string) => {
    const k = await c.open(officer, client, tag);
    const S = (await call("POST", `/runtime/cases/${k.id}/people`, { role: "spouse_or_partner", displayName: "Sample Partner" }, officer)).body?.subject_id as string;
    for (const [s, d] of [[k.P, yearsAgo(40)], [S, yearsAgo(38)]]) await call("PUT", `/runtime/cases/${k.id}/answers/${s}/person.date_of_birth`, { value: d, expectedId: null }, officer);
    const address = `partner.docs.${tag}.${run}@example.com`;
    const sent = await call("POST", `/runtime/cases/${k.id}/people/${S}/link`, { address }, client);
    await until(async () => !!tokenIn(await inbox(address)));
    const t = tokenIn(await inbox(address));
    await call("POST", "/link/code/send", { token: t }, null);
    await until(async () => !!codeIn(await inbox(address)));
    const session = (await call("POST", "/link/code", { token: t, code: codeIn(await inbox(address)) }, null)).body?.session as string;
    const consent = session ? await call("POST", "/link/consent", undefined, null, session) : { status: 0 };
    const people = (await call("GET", `/runtime/cases/${k.id}/checklist`, undefined, officer)).body?.people ?? [];
    type Line = { id: string; state: string; set?: unknown; never_waivable?: boolean };
    const lines = ((people.find((p: { subject: string }) => p.subject === S)?.lines ?? []) as Line[]).filter((l) => !l.set && !l.never_waivable && ["not_requested", "requested", "rejected"].includes(l.state));
    const bytes = new Uint8Array(textPdf(["SYNTHETIC SPECIMEN - MADE-UP TEST DOCUMENT - NOT VALID", `CS-W3 part 4 documents ${tag} ${run}`]));
    const meta = Object.entries({ door: "CLIENT_LINK", lineId: lines[0]?.id ?? "", filename: "document.pdf", filetype: "application/pdf" }).map(([key, v]) => `${key} ${b64(v)}`).join(",");
    const made = session ? await tus(session, "POST", UPLOADS, { "upload-length": String(bytes.length), "upload-metadata": meta }) : { status: 0, headers: new Headers(), text: "" };
    const uploadId = (made.headers.get("location") ?? "").split("/").pop() ?? "";
    const done = made.status === 201 ? await tus(session, "PATCH", `${UPLOADS}/${uploadId}`, { "upload-offset": "0", "content-type": "application/offset+octet-stream" }, bytes) : null;
    const doc = lines[0] ? sql(`select coalesce(max(id::text) || '|' || max(storage_key) || '|' || max(firm_id::text), '') from case_document where checklist_line_id = '${lines[0].id}'`).split("|") : [];
    return { k, S, address, session, lineId: lines[0]?.id, sent: sent.status, consent: consent.status, made: made.status, madeText: made.text, done: done?.status, fileId: done?.headers.get("upload-file-id") ?? "", docId: doc[0] ?? "", key: doc[1] ?? "", docFirm: doc[2] ?? "" };
  };
  const [dA, dB] = [await viaLink("user-O", "user-P", "da"), await viaLink("user-S", "user-Q", "db")];
  const shape = (d: typeof dA) => ({ sent: d.sent, consent: d.consent, made: d.made, text: d.madeText, done: d.done, line: !!d.lineId, doc: d.docId, firm: d.docFirm });
  ok("CS-W3 part 4 pass (documents, client link): with the walls on, each firm's person sends, opens and consents to their own link, and uploads a file for their own line through the CLIENT_LINK door: one case_document on the line, in the case's own firm (documents/client-link-door, features/case-document-door)",
    dA.made === 201 && dA.done === 204 && !!dA.docId && dA.docFirm === fA && dB.made === 201 && dB.done === 204 && !!dB.docId && dB.docFirm === fB, { a: shape(dA), b: shape(dB) });
  const mineA = await call("GET", "/link/documents", undefined, null, dA.session), mineB = await call("GET", "/link/documents", undefined, null, dB.session);
  const text = (r: Res) => JSON.stringify(r.body ?? "");
  ok("CS-W3 part 4 pass (documents, client link): each person's link lists their own line with the walls on (GET /api/link/documents, features/case-document-door)",
    mineA.status === 200 && text(mineA).includes(dA.lineId ?? "none") && mineB.status === 200 && text(mineB).includes(dB.lineId ?? "none"), { a: mineA.status, b: mineB.status, body: text(mineA).slice(0, 200) });
  const crossMeta = (lineId: string) => Object.entries({ door: "CLIENT_LINK", lineId, filename: "document.pdf", filetype: "application/pdf" }).map(([key, v]) => `${key} ${b64(v)}`).join(",");
  const docs0 = sql(`select count(*) from case_document`);
  const crossUp = await Promise.all([tus(dA.session, "POST", UPLOADS, { "upload-length": "1000", "upload-metadata": crossMeta(dB.lineId ?? "") }), tus(dB.session, "POST", UPLOADS, { "upload-length": "1000", "upload-metadata": crossMeta(dA.lineId ?? "") })]);
  ok("CS-W3 part 4 fail (documents, client link): neither firm's link lists the other's line, and an upload naming the other firm's line is 404 both ways and stores nothing",
    !text(mineA).includes(dB.lineId ?? "none") && !text(mineB).includes(dA.lineId ?? "none") && crossUp.every((r) => r.status === 404 && !r.headers.get("location")) && sql(`select count(*) from case_document`) === docs0, crossUp.map((r) => [r.status, r.text]));

  // case-document-reads: the "Read by" list and the file check, as each firm's owner.
  // The file check answers 409 "Still being checked" until the virus check is done (breaker run 1): wait for both files.
  const scanned = await until(() => sql(`select count(*) from plat_file where id in ('${dA.fileId || u(0)}', '${dB.fileId || u(0)}') and scan_state = 'SCANNING'`) === "0", 120_000);
  const reads = await Promise.all([staff(tA, "GET", `/runtime/documents/${dA.docId}/reads`), staff(tB, "GET", `/runtime/documents/${dB.docId}/reads`)]);
  const checks = await Promise.all([staff(tA, "POST", `/runtime/documents/${dA.docId}/check-unchanged`), staff(tB, "POST", `/runtime/documents/${dB.docId}/check-unchanged`)]);
  ok("CS-W3 part 4 pass (documents, reads): each firm's owner reads its own document's \"Read by\" list (the document named back) and its file check answers for it with the stored file's sha256 (case-document-reads)",
    reads[0].status === 200 && reads[0].body?.document?.id === dA.docId && reads[1].status === 200 && reads[1].body?.document?.id === dB.docId
      && scanned && checks.every((r, i) => r.status === 200 && r.body?.sha256 === sql(`select sha256 from case_document where id = '${[dA, dB][i].docId}'`)),
    { reads: reads.map((r) => [r.status, text(r).slice(0, 120)]), checks: checks.map((r) => [r.status, text(r).slice(0, 120)]) });
  const xReads = await Promise.all([staff(tA, "GET", `/runtime/documents/${dB.docId}/reads`), staff(tB, "GET", `/runtime/documents/${dA.docId}/reads`), staff(tA, "POST", `/runtime/documents/${dB.docId}/check-unchanged`), staff(tB, "POST", `/runtime/documents/${dA.docId}/check-unchanged`)]);
  ok("CS-W3 part 4 fail (documents, reads): the other firm's document is 404 on both routes, both ways, and never named", xReads.every((r) => r.status === 404) && !text(xReads[0]).includes(dB.docId) && !text(xReads[1]).includes(dA.docId), xReads.map((r) => r.status));

  // documents/reupload-ask, as the scan job runs it: as xr_app through the walled pool, in the job's firm (PlatformJobs
  // runs a firm job withFirm), inside the transaction that quarantines the file.
  const { WalledPool, appDatabaseUrl, asJob } = await import("../api/src/platform/firm-scope.ts");
  const { askAgain } = await import("../api/src/documents/reupload-ask.ts");
  const { KeepPeriodReminders, KEEP_WEEKLY_JOB, isoWeek } = await import("../api/src/documents/keep-period.ts");
  const { KeepPeriods } = await import("../api/src/platform/keep-period/service.ts");
  const { PrismaClient } = await import("@prisma/client"), { PrismaPg } = await import("@prisma/adapter-pg");
  const pool = new WalledPool({ connectionString: appDatabaseUrl(urlOf(DBNAME), {}), max: 2, options: "-c TimeZone=UTC" }), db = new PrismaClient({ adapter: new PrismaPg(pool) });
  try {
    const sent: { firmId: string; to: string; person: string; ranAs: string | undefined }[] = [];
    const msg = { send: async (_tx: unknown, m: { firmId: string; address: string; person: { id: string } }) => { sent.push({ firmId: m.firmId, to: m.address, person: m.person.id, ranAs: currentFirm() }); return { state: "QUEUED" }; } };
    const ask = (firm: string | null, e: { firmId: string; key: string; fileId: string }) => {
      const go = () => db.$transaction((tx) => askAgain(tx as never, e as never, msg as never, async () => "Sample document", async () => true));
      return (firm ? withFirm(firm, go) : go()).catch((x: unknown) => `threw: ${String(x).slice(0, 80)}`);
    };
    const [aA, aB] = [await ask(fA, { firmId: fA, key: dA.key, fileId: dA.fileId }), await ask(fB, { firmId: fB, key: dB.key, fileId: dB.fileId })];
    ok("CS-W3 part 4 pass (documents, re-upload ask): run as xr_app in the scan job's firm, each firm's quarantined document asks its own person again, at their own link's address, in that firm (documents/reupload-ask)",
      aA === "asked" && aB === "asked" && sent.length === 2 && sent[0].firmId === fA && sent[0].to === dA.address && sent[0].person === dA.S && sent[0].ranAs === fA && sent[1].firmId === fB && sent[1].to === dB.address && sent[1].ranAs === fB, { aA, aB, sent });
    const n0 = sent.length;
    const wrong = [await ask(fB, { firmId: fB, key: dA.key, fileId: dA.fileId }), await ask(fB, { firmId: fA, key: dA.key, fileId: dA.fileId }), await ask(null, { firmId: fA, key: dA.key, fileId: dA.fileId })];
    ok("CS-W3 part 4 fail (documents, re-upload ask): firm A's document asked for in firm B's job (either firm named in the event) or with no firm finds no document and asks no one",
      wrong.every((w) => w !== "asked") && sent.length === n0, { wrong, sent: sent.slice(n0) });

    // documents/keep-period: each firm keeps closed client files for 1 year (AUD-5's setting, through the API); the
    // upload cases closed 3 years ago (as the owner, as check_csd6_reads_keep.ts does).
    const setYears = await Promise.all([staff(tA, "PUT", "/platform/keep-periods/closed-client-files", { years: 1, reason: "Sample (CS-W3 part 4 documents)" }), staff(tB, "PUT", "/platform/keep-periods/closed-client-files", { years: 1, reason: "Sample (CS-W3 part 4 documents)" })]);
    sql(`update runtime_case set status = 'CLOSED', close_outcome = 'CLOSED_BY_STAFF', closed_reason = 'Sample (CS-W3 part 4 documents)', closed_at = now() - interval '3 years' where id in ('${dA.k.id}', '${dB.k.id}')`);
    type Past = { case_id: string; document_ids: string[] };
    const listA = await staff(tA, "GET", "/runtime/documents/past-keep-period"), listB = await staff(tB, "GET", "/runtime/documents/past-keep-period");
    const past = (r: Res) => (r.body?.cases ?? []) as Past[], on = (r: Res, k: string) => past(r).find((x) => x.case_id === k);
    ok("CS-W3 part 4 pass (documents, keep period): with the walls on, each firm's owner lists its own closed case past the keep period, holding the uploaded document (documents/keep-period)",
      setYears.every((r) => r.status < 300) && listA.status === 200 && on(listA, dA.k.id)?.document_ids.includes(dA.docId) === true && listB.status === 200 && on(listB, dB.k.id)?.document_ids.includes(dB.docId) === true,
      { set: setYears.map((r) => r.status), a: [listA.status, text(listA).slice(0, 200)], b: [listB.status, text(listB).slice(0, 200)] });
    ok("CS-W3 part 4 fail (documents, keep period): neither firm's list holds the other firm's case or document", !on(listA, dB.k.id) && !on(listB, dA.k.id) && !text(listA).includes(dB.docId) && !text(listB).includes(dA.docId));

    // The weekly run, as PlatformJobs runs it (asJob: its declared use), then each firm's reminder called directly with no
    // job scope, so only remind()'s own withFirm gives it its firm (the walled pool reads nothing outside a scope).
    const queued: { key: string; firmId: string }[] = [], told: { staffId: string; caseId: string; ranAs: string | undefined }[] = [];
    const jobs = { handle: async () => undefined, recurring: async () => undefined, schedule: async (_n: string, _at: Date, _p: unknown, o: { key: string; firmId: string }) => { queued.push(o); return { queued: true }; } };
    const notifications = { notify: async (_tx: unknown, to: { staffId: string }, _kind: string, about: { id: string }) => { told.push({ staffId: to.staffId, caseId: about.id, ranAs: currentFirm() }); } };
    const r = new KeepPeriodReminders({ db, jobs: jobs as never, notifications: notifications as never, clock: { now: () => new Date() } as never, keepPeriods: new KeepPeriods(db as never) });
    const W = "job:case_documents.keep_period_weekly", lines = (f: string) => Number(sql(`select count(*) from audit_event where action = 'platform.bypass' and detail->>'use' = '${W}' and detail->>'firmId' = '${f}'`));
    const [wA0, wB0] = [lines(fA), lines(fB)];
    await asJob(KEEP_WEEKLY_JOB, () => r.weekly());
    const keyOf = (f: string) => queued.find((q) => q.firmId === f && q.key.startsWith(`keep-period:${f}:`));
    ok("CS-W3 part 4 pass (documents, keep period weekly): run as xr_app on its declared use, the weekly run queues each firm's reminder, keyed and carrying that firm, with a platform.bypass line in each firm's trail",
      !!keyOf(fA) && !!keyOf(fB) && lines(fA) > wA0 && lines(fB) > wB0, { queued: queued.slice(0, 4), wA0, wA: lines(fA), wB0, wB: lines(fB) });
    const week = isoWeek(new Date());
    const [nA, nB] = [await r.remind({ payload: { week }, firmId: fA }).catch((e: unknown) => String(e)), await r.remind({ payload: { week }, firmId: fB }).catch((e: unknown) => String(e))];
    const aboutA = told.filter((t) => t.caseId === dA.k.id), aboutB = told.filter((t) => t.caseId === dB.k.id);
    ok("CS-W3 part 4 pass (documents, keep period reminder): called with no job scope, each firm's reminder tells its own owner about its own past case, in its own firm (remind's withFirm)",
      typeof nA === "number" && typeof nB === "number" && aboutA.length > 0 && aboutA.every((t) => t.ranAs === fA) && aboutB.length > 0 && aboutB.every((t) => t.ranAs === fB), { nA, nB, aboutA, aboutB });
    const ownerA = sql(`select id::text from platform_staff where actor_id = 'user-R'`), ownerB = sql(`select id::text from platform_staff where actor_id = 'user-S'`);
    ok("CS-W3 part 4 fail (documents, keep period reminder): no reminder names the other firm's case to a firm's staff, and the closed cases read with no firm read nothing (what remind would get without its firm)",
      !told.some((t) => (t.staffId === ownerA && t.caseId === dB.k.id) || (t.staffId === ownerB && t.caseId === dA.k.id)) && told.every((t) => t.ranAs === fA || t.ranAs === fB)
      && aboutA.some((t) => t.staffId === ownerA) && aboutB.some((t) => t.staffId === ownerB) && sql(`select count(*) from runtime_case where id in ('${dA.k.id}', '${dB.k.id}')`, "xr_app") === "0", { told: told.slice(0, 6), ownerA, ownerB });
  } finally { await db.$disconnect(); await pool.end(); }
}

// And case-export/exporter (CS-X1, R1.34 PF-26 part 4, #4936): one person's case-side export runs in the export job's one
// transaction in the asking firm's scope; it reads case_client and runtime_case with firm_id = that firm, then every case
// table it reads (stages, decisions, milestones, participants, filing changes, filings and their applicants, person records
// and corrections, tasks, family links) with the same firm_id as well as the case ids, and the answer tables (no firm_id)
// through their subject's case participant in that firm; firm B's rows naming firm A's case never reach firm A's package
// (check_csx1_export.ts "CS-W3 census"); asked of the tech lead (Lead 18) on #4936.
// CS-W4 part 3b (Lead 56, QA-897), DW11: search/party-search, the last case-side ALLOW file that reads case tables in a
// request, runs only behind the staff guard (the find door GET /api/platform/find, and the conflict check's
// PartySearchPort, both staff routes: the guard sets the request's firm). With runtime_case, case_client, case_party_index
// and pack_work_pin walled by 20261207223000_shared__csw4_case_walls_4 (every migration is applied to this copy), each
// firm's officer finds its own case by its number through the door, and never the other firm's.
async function partySearch(c: Ctx) {
  const tokenOf = async (actorId: string, firmKey: string) => (await call("POST", "/platform/session/local", { firmKey, actorId, secondStep: true }, null)).body?.token as string | undefined;
  const [tA, tB] = [await tokenOf("user-O", "sample-firm"), await tokenOf("user-S", "sample-solo")];
  const find = (t: string | undefined, q: string) => call("GET", `/platform/find?q=${encodeURIComponent(q)}`, undefined, null, t);
  const walled = sql(`select count(*) from pg_class where relname in ('runtime_case', 'case_client', 'case_party_index', 'pack_work_pin') and relrowsecurity and relforcerowsecurity`);
  const caseNo = (k: string) => sql(`select case_number from runtime_case where id = '${k}'`), [noA, noB] = [caseNo(c.k1.id), caseNo(c.k2.id)];
  const [aOwn, bOwn, aOther, bOther] = [await find(tA, noA), await find(tB, noB), await find(tA, noB), await find(tB, noA)];
  const has = (r: Res, k: string) => JSON.stringify(r.body ?? "").includes(`/cases/${k}`);
  ok("CS-W3 DW11 pass (CS-W4 part 3b, party-search): with the four case tables walled, each firm's officer finds its own case by its number through the find door",
    walled === "4" && !!noA && !!noB && aOwn.status === 200 && bOwn.status === 200 && has(aOwn, c.k1.id) && has(bOwn, c.k2.id),
    { walled, aOwn: aOwn.status, bOwn: bOwn.status, a: JSON.stringify(aOwn.body ?? "").slice(0, 200) });
  ok("CS-W3 DW11 fail (CS-W4 part 3b, party-search): searched by the other firm's case number, neither firm's officer is ever given the other firm's case (numbers are per firm, so the same number may find its own)",
    aOther.status === 200 && bOther.status === 200 && !has(aOther, c.k2.id) && !has(bOther, c.k1.id),
    { aOther: JSON.stringify(aOther.body ?? "").slice(0, 200), bOther: JSON.stringify(bOther.body ?? "").slice(0, 200) });
}

// CS-W3 parts 2 and 3 take files off ALLOW (it only shrinks). PROVEN: a file whose case-table queries run only inside a
// request behind the door (no start-up, timer or queue entry: NO_ENTRY below), with its area's journey passing with the
// walls on (section 5; part 2, no edit to the file); or also in a job that another file runs in the job's own firm
// (withFirm: core, clients, documents/reupload-ask, case-export/exporter, case-export/firm-sections); or on a declared bypass use that names the one
// firm it reads (case-count's system console caller, by the firm's key). SETS_FIRM: a file with a run outside a request that now sets its
// case's firm itself (part 3); it must name withFirm.
const PROVEN: Record<string, string> = {
  "portal-questionnaire": "CP1-PORTAL-Q (its one case query, the case's client login, runs only in a request behind @PortalClient, which sets the client's firm, after ClientIdentity.case found the case the client's own; it names that firm too; check_cp1_portal_q.ts Q5: another firm's or client's case is the one 404 on all ten doors, with the walls on)",
  runtime: "DW5 cases, DW1-DW4", "case-links": "RQ-07 (every query names the session's firm: ctx.firmId, or caseScopeWhere's firmId; the request runs as that firm through features/case-firm-door.ts; check_case_rq07_case_links DW2: another firm's case is 404 either way round and nothing written, DW4: a case outside the reader's scope is 404)", "case-import": "DW5 cases (AG7-IMPORTCASE: its one query, writeProposals, and its read of the new case's participants and pin run only inside runtime's createCase transaction, which runs as the opener's own platform firm, withFirm; check_ag7_importcase DW5: another firm's batch is refused, DW1 and DW3: its proposals are read back in the firm)", "case-import-target": "AG18-CASE (the open-cases import target: its queries run in the import engine's dry run, a staff request behind the platform guard in the importer's firm, and in its run job, which PlatformJobs runs in the job's firm, withFirm; every read names the row's firm through firmScope, and the opening is runtime's createImportedCase in the opener's firm; check_ag18_case DW8: another firm's client email is a row error, no case in either firm)", team: "DW5 cases", "case-stages": "DW5 cases", "earlier-facts": "DW5 cases", "employer-link": "DW5 cases", assessments: "DW5 cases",
  "case-changes": "DW5 cases (undo)", "stage-scope": "DW5 (shared case reads of every area)", "case-work": "DW5 review", core: "DW10 (Audit.log's case id in a request; jobs and the demo call it inside their own firm scope: the job's firm, withFirm)", clients: "DW1 (the opening's client), W1; also run by the per-firm case_clients.link job, in that job's firm",
  "case-filings": "DW5 forms", "filing-changes": "DW5 forms", "form-additions": "DW5 forms",
  "review-rounds": "DW5 review", "review-runs": "DW5 review", "review-stamp": "DW5 review", readiness: "DW5 evidence-links (prepare)", "readiness-inputs": "DW5 evidence-links (prepare)",
  findings: "DW5 review", "sign-steps": "DW5 evidence-links (prepare)", submission: "DW5 evidence-links (prepare)", "submission-record": "DW5 review (filing-record)", "filing-record": "DW5 review", "release-update": "DW5 review",
  "case-checklist": "DW5 evidence-links", "case-documents": "DW5 evidence-links", "case-document-flags": "DW5 evidence-links (checklist)", "document-review-counts": "DW5 evidence-links", "case-prepare": "DW5 evidence-links, W1", "person-link": "DW2, DW9, W1",
  "case-queue": "part 4 queue (Unassigned cases, Take it)", "case-notes/service": "part 4 notes", "case-notes/timeline": "part 4 timelines", "case-notes/person-timeline": "part 4 timelines",
  "features/case-milestones": "part 4 deadlines (steps recorded, listed, cancelled)", "case-delivery/corporate/job-offer": "AG17-OFFER (every query names the case's own firm, ctx.firmId checked against the case's; the routes run behind the case door, @CaseRead, as the guard's firm; check_ag17_offer_generate D5: another firm's file is 404 on generate, send and list and nothing is stored; the breaker's rounds ran it as xr_app under the firm wall)", "features/case-at-risk": "part 4 deadlines (the At-risk list; its sweep registration moved to features/case-at-risk-jobs.ts)",
  "client-money/case-of-client": "part 4 money (a trust deposit on the firm's own case; QA1321-INVOICE-CASE moved trust/service's one case read, unchanged, to this file, which invoice drafts call too: firm = ctx.firmId from PF-4's session, the case already in the caller's C5 scope; the same part 4 trust deposit test runs it with the walls on, and check_qa1321_invoice_case.ts C2 and C4 refuse another firm's case on a draft)", "client-money/visibility-adapter": "part 4 money (the cases in scope and their linked parties)",
  "client-money/reads/parties": "part 4 money (the party search through a case's link)", "client-money/reports/metrics": "part 4 money (Fees billed narrowed to a person; its start-up registration moved to features/client-money-metrics.ts)",
  "documents/client-link-door": "part 4 documents (a person's upload through their own link, the CLIENT_LINK door)", "features/case-document-door": "part 4 documents (the link's upload route and its own documents; the doors' start-up registration moved to features/case-upload-doors.ts)",
  "documents/reupload-ask": "part 4 documents (the re-upload ask, run by the scan job in the job's firm: PlatformJobs runs a firm job withFirm)", "case-document-reads": "part 4 documents (a document's Read by list and file check)",
  "case-access": "part 4 access (the one caseScope rule: request routes, and jobs inside their own firm)", "case-reports": "part 4 access (the reporting door's request; its registration is features/case-reports.ts)", "case-tasks-host": "part 4 access (a request's task reads; its registration is features/case-tasks.ts)",
  "case-clients/client-link": "part 4 clients (the per-firm link job, run by PlatformJobs in the job's firm)",
  "document-validity": "SA1B-VALIDITY (a filing's target filing date and the document validity reads: GET|POST /api/runtime/filings/:id/target-filing-date are staff routes behind PF-4's guard (@CaseRead), so the door has set the signed-in firm, and each reaches the filing's case through Runtime.reach before any use; filingsOfCase runs only inside case-prepare's readiness and submission's record, both PROVEN requests; no start-up, timer or queue entry; check_sa1b_validity CS-W3: another firm's staff get the one 404 on both doors and nothing is written)",
  "case-clients/import-client": "AG18-PEOPLE (2) (a people-import client row's case client: called only by the person import target inside the import engine's row transaction, in the dry run (a staff request behind the platform guard in the importer's firm) and in its run and undo jobs, which PlatformJobs runs in the job's firm, withFirm; every query names the row's firm through firmScope; check_ag18_people DW6: the other firm sees none of these clients and cannot find them)",
  "features/case-status-expiry": "SA1B-KEYDATES (a status expiry from an approved decision: a staff route behind PF-4's guard, so the door has set the signed-in firm; every query names the case's firm, read firm-first by CaseMilestones.caseOf (firm_key and platform firm id = the session's); check_sa1b_keydates K6: another firm's case or decision is 404 and nothing written)",
  "case-template-records": "SA5-CASE-FIELDS (the cases a case message template is previewed with: staff requests under /api/platform/templates behind PF-4's guard, so the request runs as the signed-in firm; both case reads and the person read name that firm, firmScope(ctx.firmId), inside the reader's caseScope; check_sa5_case_fields D6: another firm's case is 404 and none is listed)",
  "case-clients/open-for-client": "RQ-03 (New case for an existing client: a staff request behind PF-4's guard, so the door has set the signed-in firm; its client read names that firm's key, and its opening runs inside runtime's createCase, as the opener's own platform firm, withFirm; check_case_rq03_second_case A3: another firm's client is 404)",
  // CS-98b part 1 (R1.98): the LMIA file's set-up, staff requests only (no start-up, timer or queue entry).
  "case-delivery/corporate/setup": "CS-98b (open and set up an LMIA file: staff requests behind PF-4's guard on /api/runtime/*, so the case firm door has set the signed-in firm; every query names ctx.firmId or caseScopeWhere's firm, and the opening runs inside runtime's createCase as the opener's platform firm; check_cs98b_lmia_setup CS-98b 8: another firm's client or file is 404 on every route)",
  "case-delivery/corporate/summary": "CS-98b (the file's facts and summary, read only from setup's requests after their firm check, and from step.ts inside them; check_cs98b_lmia_setup CS-98b 8, DW17)",
  "case-delivery/corporate/step": "CS-98b (the stored step, recomputed only inside setup's request transactions; check_cs98b_lmia_setup DW16)",
  "case-delivery/corporate/employers": "CORP-NAV (the corporate module's reads for the staff menu and the employer page, read only: staff requests behind PF-4's guard on /api/runtime/*, so the case firm door has set the signed-in firm; every query names ctx.firmId (corp_position, corp_case_link, corp_job, case_client, runtime_case) or caseScopeWhere's firm; check_corp_nav_browser CORP-NAV N fail: another firm's staff get 404 for this firm's employer and case, and their own list does not hold it)",
  "case-delivery/corporate/decision": "CS-98d (the LMIA file's submission and decision: staff requests behind PF-4's guard on /api/runtime/*, so the case firm door has set the signed-in firm; locked() locks the case row by id and ctx.firmId, then finds it by caseScopeWhere and ctx.firmId before any use; every other query reads the reached case's rows by its id or names its firm (firmId) in the same transaction; the close hooks run inside case-close.ts's own firm-checked transaction; no start-up, timer or queue entry; check_cs98d_lmia_decision: another firm's staff get 404 on Submit and on the read, and nothing is written)",
  "case-delivery/corporate/recruitment": "CS-98c (the LMIA file's recruitment record and report: staff requests behind PF-4's guard on /api/runtime/*, so the case firm door has set the signed-in firm; reach() finds the file by caseScopeWhere and ctx.firmId before any use and locks it by id and firm; every other query names the file's firm (firmId) or reads its rows by the reached case's ids inside the same request; no start-up, timer or queue entry; check_cs98c_recruitment CS-98c DW7 and its CS-W3 census pair: another firm's staff get 404 on the read, every write and the report, and nothing is written)",
  "case-export/exporter": "part 4 export and Studio (person export; run by PF-26's build job inside withFirm(job.firmId))",
  "case-export/firm-sections": "PF-11x (the case side of the firm's full download; run only by PF-11's build job through PgFirmExport, inside withFirm(firmId) in a read-only transaction; every read names that firm, the four tables with no firm column through their case's firm: check_pf11x_case_firm_export.ts)",
  "case-count": "part 4 export and Studio (case count on its callers' transactions: the case opening's and the plan change's in the firm's scope; the system console's on its declared FIRM_READ use, by the firm's key)", "routes-data": "part 4 export and Studio (opening stages, in the case-opening transaction)",
  "team-handover": "AG1-LEAVER (a leaver's case team slots, read and handed over only in PF-6's deactivation and the later hand-over, staff requests behind PF-4's guard in the signed-in firm; every case read names that firm, and the rows it changes come from that read; check_ag1_leaver_handover L10: another firm's case holding the leaver's id is neither counted nor touched)",
  "case-close": "W1 (withdraw)", "search/party-search": "DW11 (CS-W4 part 3b: the find door's case search, staff routes only, behind the walls)", "finished-story": "no query of its own: it calls the app over HTTP as a simulated person (the door sets the firm); the census matches an API answer's filings",
};
const SETS_FIRM: Record<string, string> = { "case-delivery/corporate/after": "CS-98d part 2 (an LMIA file after its submission: its routes are staff requests behind PF-4's guard, locked() finds the case by caseScopeWhere and ctx.firmId; its validity-reminder job runs in its job's firm, withFirm, reads the file only by id and that firm, and a job carrying another firm's id tells nobody: tests/check_cs98d_lmia_decision.ts)", "case-deadlines/reminders": "part 4 (the reminders sweep: each case armed in its own firm, each event in its case's firm)", "case-delivery/corporate/recruitment-reminders": "CS-98c part 2 (the LMIA recruitment reminders: the job runs in its job's firm, withFirm, and reads the file only by id and that firm, the officer and lead representative by the case and firm, the staff by firmScope; the plan and sync run inside the recruitment request after reach() proved the firm; check_cs98c_reminders: a job whose firm is not the file's tells nobody)", "case-deadlines/at-risk": "part 4 (the at-risk sweep: each firm marked in its own scope)", "case-clients/live": "part 4 clients (the poll: the waiting clients listed on case_clients.link_waiting, each prospect made a client as its own firm)", "case-clients/prospect-won": "part 4 clients (its command, tsx api/src/case-clients/prospect-won.ts: the list on cases.prospect-won.catch-up, each prospect made a client as its own firm, withFirm; review r1 I1)", "client-money/reports/exports": "part 4 money (the export job builds each export in its job's firm)", "documents/keep-period": "part 4 documents (the weekly run on its declared use; each firm's reminder in its own firm, withFirm)", "documents/chase": "AG11-DOCCHASE (the document chase: the outbox sweep handles each request and receipt in its event's firm, withFirm; each chase job runs in its job's firm, withFirm; every query also names the firm, firmScope or firm_id; another firm's id reads nothing, check_ag11_docchase.ts F1)", demo: "DW7 (the reset per Sample firm)", "demo-golden-check": "PL-2 (the golden check counts the family case's recorded filings per Sample firm, withFirm, the firm named in the filter; the walk-residue sweep closes leads and marks prospects lost through the front office's services, also withFirm)", "fill-case": "DW6 (the form-copy queue in its case's firm)", "sample-case": "DW7, W1 (the Sample case as the Sample firm)", studio: "part 4 export and Studio (the activity feed reads the firm's cases in that firm: GET /api/activity is not behind the case door)",
  "sample-validated": "part 4 export and Studio (the finished story's validated file: read in its case's firm, found by case_firm_of_case, since the demo's background run carries no firm; review I1)" };
// CS-W3 part 4 (review r1 I1 on clients and access): a command-line main block is an entry outside a request too.
const NO_ENTRY = /onModuleInit|onApplicationBootstrap|setInterval\(|asJob\(|registerJob|void this\.\w+\(|process\.argv\[1\]|import\.meta\.url ===/;
// CS-W4 part 3c (Lead 49 on #5606): health left ALLOW; its fill probe asks fill_queue_probe() and reads no case table.
// CS-W4 part 3b (Lead 56): the last three left. search/party-search is PROVEN (DW11 below); form-library and where-used
// count cases through config_case_counts() and query no case table. ALLOW is empty: every case table but party is walled
// (party waits on BACKLOG row CS-W3-r1).
const ALLOW = ``.split(/\s+/).filter(Boolean).map((f) => `api/src/${f}.ts`);
const path = (f: string) => `api/src/${f}.ts`;
const proven = Object.keys(PROVEN).map(path), setsFirm = Object.keys(SETS_FIRM).map(path);
function census() {
  const listed = () => execFileSync("bash", [join(STUDIO, "tests", "fixtures", "csw3", "csw3-spike.sh"), "census"], { encoding: "utf8" }).split("\n").slice(2).filter(Boolean).map((l) => l.split("\t")[0]);
  const known = [...ALLOW, ...proven, ...setsFirm], now = listed(), extra = now.filter((f) => !known.includes(f)), stale = known.filter((f) => !now.includes(f));
  ok("CS-W3 census pass: every case-side file that queries a case table is on ALLOW, PROVEN or SETS_FIRM, and each listed file still queries one (67 files at PF-121 part 1, 69 with CS-D1 part 3's re-upload ask and CS-X1, 70 with PF-11x's firm-sections, 69 since CS-W4 part 3c's health probe, 67 since CS-W4 part 3b's configuration counts: form-library, where-used, 68 with PL-2's golden check, 69 with AG7-IMPORTCASE's case-import, 70 with RQ-07's case-links, 71 with RQ-03's open-for-client, 72 with AG11-DOCCHASE's document chase, 73 with AG1-LEAVER's team-handover, 74 with SA1B-KEYDATES's case-status-expiry, 77 with CS-98b's LMIA set-up: case-delivery/corporate setup, summary and step, 78 with AG18-CASE's case-import-target, 79 with CP1-PORTAL-Q's portal questionnaire, 80 with AG18-PEOPLE's case-clients/import-client, 81 with SA1B-VALIDITY's document-validity, 82 with AG17-OFFER's job-offer, 83 with CS-98c's case-delivery/corporate/recruitment, 84 with CS-98c part 2's recruitment-reminders, 85 with SA5-CASE-FIELDS's case-template-records, 86 with CORP-NAV's case-delivery/corporate/employers, 87 with CS-98d's case-delivery/corporate/decision, 88 with CS-98d part 2's case-delivery/corporate/after)", extra.length === 0 && stale.length === 0 && now.length === 88, { extra, stale, n: now.length });
  ok("CS-W3 census pass (parts 2 to 4): ALLOW only shrinks: 69 at part 1's last count (CS-D1 part 3 and CS-X1 added two on main), 33 after parts 2 and 3, 29 after part 4's queue and notes, 25 after its deadline reminders, 20 after its trust money and money reports, 15 after its documents, 9 after clients and access, 4 after export and Studio (54 PROVEN, 11 SETS_FIRM), 55 PROVEN with PF-11x's firm-sections, 3 after CS-W4 part 3c (health), 0 after CS-W4 part 3b (party-search PROVEN, 56; form-library and where-used read no case table), 12 SETS_FIRM with PL-2's golden check, 57 PROVEN with AG7-IMPORTCASE's case-import, 58 with RQ-07's case-links, 59 with RQ-03's open-for-client, 13 SETS_FIRM with AG11-DOCCHASE's document chase, 60 PROVEN with AG1-LEAVER's team-handover, 61 with SA1B-KEYDATES's case-status-expiry, 64 with CS-98b's three LMIA set-up files, 65 PROVEN with AG18-CASE's case-import-target, 66 with CP1-PORTAL-Q's portal questionnaire, 67 with AG18-PEOPLE's case-clients/import-client, 68 with SA1B-VALIDITY's document-validity, 69 with AG17-OFFER's job-offer, 70 with CS-98c's recruitment, 14 SETS_FIRM with CS-98c part 2's recruitment-reminders, 71 PROVEN with SA5-CASE-FIELDS's case-template-records, 72 with CORP-NAV's employers, 73 with CS-98d's decision, 15 SETS_FIRM with CS-98d part 2's after; no file is on two lists",
    ALLOW.length === 0 && proven.length === 73 && setsFirm.length === 15 && new Set(known).size === known.length, { allow: ALLOW.length, proven: proven.length, setsFirm: setsFirm.length });
  const read = (f: string) => readFileSync(join(STUDIO, f), "utf8");
  const entered = proven.filter((f) => NO_ENTRY.test(read(f))), unset = setsFirm.filter((f) => !/\bwithFirm\(/.test(read(f)));
  ok("CS-W3 census pass (part 2): no PROVEN file has a start-up, timer or queue entry, and every SETS_FIRM file sets its firm (withFirm)", entered.length === 0 && unset.length === 0, { entered, unset });
  ok("CS-W3 census fail (part 2): a start-up entry or a detached run added to a PROVEN file would be caught (the same test on a changed copy of runtime.ts)",
    ["  onModuleInit() { void this.db.case.findMany({}); }", "  private kick() { void this.sweep(); }"].every((line) => NO_ENTRY.test(read(path("runtime")) + "\n" + line)));
  ok("CS-W3 census fail (part 4, review r1 I1): a command-line main block added to a PROVEN file would be caught (the same test on a changed copy of runtime.ts)",
    ["if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { }", "if (import.meta.url === `file://${process.argv[1]}`) { }"].every((line) => NO_ENTRY.test(read(path("runtime")) + "\n" + line)) && !NO_ENTRY.test(read(path("runtime"))));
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
  await money(c);
  await documents(c);
  await clientsAndAccess(c);
  await background(c);
  await exportAndStudio(c);
  await partySearch(c);
  await journeyW1(c);
  await reset(c);
  console.log(`\n${pass}/${pass + fail} passed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
