// SALES-ROLE (founder P-1049, go 17 Dec 09:18 IST; R1.1; SA-06 v3.20 SA6-D12 "e.g. add 'Sales / Intake'", Appendix C key
// names): the seventh starter role, Sales / Intake. One named case per Done when line, a pass and a fail each:
//   DW1 the role's keys are exactly the 21 of migration 20261217100100, each with its catalogue row, none MONEY or LICENCE;
//       no other role changed (the six keep their counts); the client list's key is held by every role holding agent/case:show
//   DW2 both ways for every key it holds: each keyed route declaring it answers Sales not-403, and 403 once that one key
//       row is taken off the role (the key decides); a sample it does not hold (invoice, payment, settings, case:show) 403
//   DW3 the sweep: every keyed route answers Sales 403 exactly when it declares a key Sales lacks
//   DW4 the client and case LISTS read (200, rows), read only: a client's page, a case's page, its forms, New case and
//       a case write are refused (403); Read only still opens both (the list key change moved nobody else)
//   DW5 Team: the roles read lists Sales / Intake; an Admin may give it at invite (it holds every key); a Case Officer
//       cannot invite (no agent/staff:manage), and Sales itself cannot reach the Team reads
// An isolated copy (tools/isolated.sh: its own database with every migration and the Sample firms, its own port), started
// and stopped by this check. The Sample firm's case officer (user-O) is switched to each role by its one live grant (the
// guard reads grants on every request, as check_pf6r_roles_read.ts). No browser, no model call (US$0).
//   tsx studio/tests/check_sales_role.ts [port 4446] [name sales_role]
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import ts from "typescript";
import { routes, type Route } from "./lib/routes.ts";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";

const PORT = Number(process.argv[2] ?? 4446), NAME = process.argv[3] ?? "sales_role";
const STUDIO = join(import.meta.dirname, ".."), BASE = `http://127.0.0.1:${PORT}`;
const BIN = "/opt/homebrew/opt/postgresql@18/bin", DB = `xr_studio_${NAME}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const iso = (action: string, ...rest: string[]) => execFileSync("zsh", [join(STUDIO, "tools", "isolated.sh"), NAME, String(PORT), action, ...rest], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
/** The answers this check reads (each optional: a refusal is a problem body). */
type RoleRow = { role: string; keys: unknown[]; moneyKeys: number; licenceKeys: number };
type Body = { roles?: unknown[]; keys?: string[]; clients?: { id: string }[]; cases?: Record<string, unknown>[]; id?: string; token?: string };
type Res = { status: number; body: Body };
async function call(method: string, path: string, o: { token?: string; caseSession?: string; actor?: string; body?: unknown; ms?: number } = {}): Promise<Res> {
  const headers: Record<string, string> = { "content-type": "application/json", connection: "close" };
  if (o.actor) headers["x-actor"] = o.actor;
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  if (o.caseSession) { headers["x-actor"] = "user-O"; headers["x-staff-session"] = o.caseSession; }
  const r = await fetch(`${BASE}${path}`, { method, headers, body: method === "GET" || method === "HEAD" ? undefined : JSON.stringify(o.body ?? {}), signal: AbortSignal.timeout(o.ms ?? 30_000) });
  const text = await r.text(); let body: Body = {}; try { body = JSON.parse(text) as Body; } catch { /* a text answer: no fields */ }
  return { status: r.status, body };
}

/** The 21 keys of migration 20261217100100_platform__sales_intake_keys (SA-06 Appendix C names). */
const SALES_KEYS = [
  "agent/prospect:show", "agent/prospect:view.own", "agent/prospect:view.all", "agent/prospect:create", "agent/prospect:edit", "agent/prospect:log-call",
  "agent/prospect:lose", "agent/prospect:sequence", "agent/conflict:check",
  "agent/booking:list", "agent/booking:create", "agent/booking:edit", "agent/booking-event-type:list",
  "agent/retainer:list", "agent/retainer:show", "agent/retainer:draft", "agent/retainer:send",
  "agent/client:view.own", "agent/client:view.all", "agent/case:view.own", "agent/case:view.all",
].sort();
/** Samples it does not hold (the brief: no case detail, form, invoice, payment, money-report or settings key). */
const NOT_HELD = ["agent/case:show", "agent/case:edit", "agent/case:create", "agent/client:show", "agent/client:create", "agent/invoice:list", "agent/invoice:show",
  "agent/payment:record", "agent/settings:edit", "agent/report:view-financial", "agent/prospect:convert", "agent/retainer:countersign", "agent/staff:manage"];

/** Every keyed route of the API: its declared keys (@PermissionKeys on the handler or its class), from the code itself. */
const argsOf = (ds: readonly ts.Decorator[]) => ds.flatMap((d) => {
  const e = d.expression;
  return ts.isCallExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === "PermissionKeys" ? e.arguments.filter(ts.isStringLiteralLike).map((a) => a.text) : [];
});
const keyed = routes(join(STUDIO, "api", "src")).map((r: Route) => {
  const cls = r.node.parent as ts.ClassDeclaration;
  const keys = [...argsOf(ts.getDecorators(r.node) ?? []), ...argsOf(ts.getDecorators(cls) ?? [])];
  return { ...r, keys };
}).filter((r) => r.keys.length && !["ALL", "OPTIONS", "HEAD"].includes(r.verb));
const fake = (p: string) => p.replace(/:[A-Za-z]+/g, "00000000-0000-4000-8000-000000000000");

try {
  iso("start", "--ttl", "30", "PLATFORM_ENVIRONMENT=local", "PLATFORM_IDENTITY=local", "PROSPECT_WON_POLL_MS=500");
  // Setup (Sample, as check_case_rq03_second_case.ts): the Sample firms and their front office, a released Visitor visa
  // with a service, and one won client with its first case, opened by the Owner (user-R), so both lists have a row.
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DB}`, options: "-c TimeZone=UTC" }) });
  await seedSampleFirms(db); await seedSampleFirmsFrontOffice(db); await db.$disconnect();
  // PRICING-APPLY (P-1044): the Team plan is the "Up to 4 users" band now; the Sample firm seeds 4 people on it, and DW5's
  // invitation was written for its old 5 seats, so on this suite's own database the plan is lent its fifth seat back (as
  // PF-17 and the seat helper do; the database owner may, the app's roles may not). Idempotent.
  sql(`update platform_plan set seats_limit = 5 where code = 'team' and seats_limit < 5`);
  const signIn = async (actorId: string) => { const r = await call("POST", "/api/platform/session/local", { body: { firmKey: "sample-firm", actorId, secondStep: true } }); if (r.status !== 200) throw new Error(JSON.stringify(r.body)); return r.body.token as string; };
  const staffO = sql(`select id from platform_staff where actor_id = 'user-O'`);
  const as = (role: string) => sql(`update platform_role_grant set role = '${role}' where staff_id = '${staffO}' and ended_at is null`);
  const tO = await signIn("user-O"), tR = await signIn("user-R");
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), R = sql(`select id from platform_staff where actor_id = 'user-R'`);
  const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id) limit 1`);
  if (!vv()) await call("POST", "/api/demo/load", { actor: "user-A", body: { sample: "configured" }, ms: 600_000 });
  const VV = vv();
  const service = sql(`select id from fo_service where firm_id = '${A}' and combination_id = '${VV}' limit 1`)
    || sql(`insert into fo_service (firm_id, label, combination_id, sort_order, created_by) values ('${A}', 'Sample service', '${VV}', 900, 'seed:sales-role') returning id`);
  const person = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Sales', 'Sample', 'sales.client.${Date.now()}@example.org', 'seed:sales-role', now()) returning id`);
  const lead = sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, interested_in_service_id, created_by, updated_at) values (gen_random_uuid(), '${A}', '${person}', 'MANUAL', 'Phone call', '${R}', '${service}', 'seed:sales-role', now()) returning id`);
  const prospectId = (await call("POST", `/api/front-office/leads/${lead}/engage`, { token: tR })).body.id;
  const cc = await call("POST", "/api/front-office/conflict-checks", { token: tR, body: { prospectId, requestId: randomUUID(), result: "NO_CONFLICT" } });
  const cv = await call("POST", `/api/front-office/prospects/${prospectId}/convert`, { token: tR, body: {} });
  let won = "";
  for (let i = 0; i < 100 && !won; i++) { won = sql(`select id from case_client where prospect_id = '${prospectId}'`); if (!won) await new Promise((r) => setTimeout(r, 200)); }
  const opened = won ? await call("POST", `/api/runtime/clients/${won}/open-case`, { token: tR, body: { clientActor: "user-P" } }) : null;
  ok("SALES-ROLE setup: a won Sample client and its first case are on the copy (Owner engages, checks, converts, opens)",
    !!VV && cc.status === 201 && cv.status === 200 && !!won && !!opened && opened.status < 300, [VV, cc.status, cv.status, won, opened?.status, opened?.body]);
  const sales = SALES_KEYS.map((k) => `('SALES_INTAKE', '${k}')`).join(", ");

  // -------------------------------------------------------------------------------------------------------------- DW1
  const held = sql(`select string_agg(permission_key, ',' order by permission_key) from platform_role_permission where role = 'SALES_INTAKE'`).split(",");
  ok(`SALES-ROLE DW1 pass: Sales / Intake holds exactly the ${SALES_KEYS.length} keys of its migration`, JSON.stringify(held) === JSON.stringify(SALES_KEYS), held);
  const classes = sql(`select string_agg(distinct coalesce(k.class::text, 'NONE-ROW'), ',') from platform_role_permission rp left join platform_permission_key k on k.key = rp.permission_key where rp.role = 'SALES_INTAKE'`);
  ok("SALES-ROLE DW1 fail: every key has its catalogue row and none is MONEY or LICENCE (only GENERAL)", classes === "GENERAL", classes);
  ok("SALES-ROLE DW1 fail: it holds none of the sampled keys it must not (case detail, forms, invoices, payments, money reports, settings, convert, countersign, staff)",
    NOT_HELD.every((k) => !held.includes(k)), NOT_HELD.filter((k) => held.includes(k)));
  const counts = sql(`select string_agg(role || '=' || n, ',' order by role) from (select role::text as role, count(*) n from platform_role_permission where role <> 'SALES_INTAKE' group by role) x`);
  ok("SALES-ROLE DW1 pass: the six other roles keep their key counts (Owner 237, Admin 219, Case Manager 148, Case Officer 101, Billing 46, Read only 40)",
    counts === "ADMIN=219,BILLING_FINANCE=46,CASE_MANAGER=148,CASE_OFFICER=101,OWNER=237,READ_ONLY=40", counts);
  const showNotList = sql(`select count(*) from platform_role_permission a where a.permission_key = 'agent/case:show' and not exists (select 1 from platform_role_permission b where b.role = a.role and b.permission_key = 'agent/client:view.own')`);
  ok("SALES-ROLE DW1 fail: every role holding agent/case:show also holds agent/client:view.own (the client list's new key takes nobody's list away)", showNotList === "0", showNotList);

  // -------------------------------------------------------------------------------------------------------------- DW2
  as("SALES_INTAKE");
  const me = await call("GET", "/api/platform/me", { token: tO });
  ok("SALES-ROLE DW2 pass: signed in as Sales / Intake, /me answers the role and its keys", me.status === 200 && JSON.stringify(me.body.roles) === '["SALES_INTAKE"]' && SALES_KEYS.every((k) => me.body.keys?.includes(k)), me.body);
  const probe = (r: (typeof keyed)[number]) => call(r.verb, fake(r.path), { token: tO, caseSession: r.path.startsWith("/api/runtime/") ? tO : undefined });
  const noRoute: string[] = [];
  for (const k of SALES_KEYS) {
    const rs = keyed.filter((r) => r.keys.includes(k) && r.keys.every((x) => SALES_KEYS.includes(x)));
    if (!rs.length) { noRoute.push(k); continue; }
    const r = rs.find((x) => x.verb === "GET") ?? rs[0];
    const before = await probe(r);
    sql(`delete from platform_role_permission where role = 'SALES_INTAKE' and permission_key = '${k}'`);
    const without = await probe(r);
    sql(`insert into platform_role_permission (role, permission_key) values ('SALES_INTAKE', '${k}')`);
    ok(`SALES-ROLE DW2 pass: ${k} — ${r.verb} ${r.path} lets Sales in (${before.status})`, before.status !== 403 && before.status !== 401 && before.status < 500, before.body);
    ok(`SALES-ROLE DW2 fail: ${k} — the same call without that one key is 403`, without.status === 403, without.status);
  }
  console.log(`note  keys no route declares (read in their services or pages; checked through DW4 and the sweep): ${noRoute.join(", ") || "none"}`);
  for (const k of ["agent/invoice:list", "agent/payment:record", "agent/settings:edit", "agent/staff:manage", "agent/case:create", "agent/invoice:show"]) {
    const r = keyed.find((x) => x.keys.includes(k));
    if (!r) { ok(`SALES-ROLE DW2 fail: a route declares ${k}`, false); continue; }   // the sample keys are each declared by a route
    const res = await probe(r);
    ok(`SALES-ROLE DW2 fail: ${k} (not held) — ${r.verb} ${r.path} answers Sales 403`, res.status === 403, [res.status, res.body]);
  }

  // -------------------------------------------------------------------------------------------------------------- DW3
  const wrong: string[] = [];
  let refusedN = 0, letN = 0;
  for (const r of keyed) {
    const lacks = r.keys.some((k) => !SALES_KEYS.includes(k));
    const res = await probe(r);
    if (lacks ? res.status !== 403 : res.status === 403) wrong.push(`${r.verb} ${r.path} [${r.keys.join(" ")}] ${res.status}`);
    if (lacks) refusedN++; else letN++;
  }
  ok(`SALES-ROLE DW3 pass/fail: of ${keyed.length} keyed routes, the ${refusedN} needing a key Sales lacks answer 403 and the ${letN} it holds every key of do not`, wrong.length === 0, wrong.slice(0, 12));

  // -------------------------------------------------------------------------------------------------------------- DW4
  as("SALES_INTAKE");
  const clients = await call("GET", "/api/runtime/clients", { token: tO });
  ok("SALES-ROLE DW4 pass: Sales reads the client list (200, the firm's clients)", clients.status === 200 && (clients.body.clients?.length ?? 0) > 0, [clients.status, clients.body]);
  const cases = await call("GET", "/api/runtime/cases", { caseSession: tO });
  ok("SALES-ROLE DW4 pass: Sales reads the case list (200, the firm's cases)", cases.status === 200 && (cases.body.cases?.length ?? 0) > 0, [cases.status, cases.body]);
  const clientId = clients.body.clients?.[0]?.id ?? "00000000-0000-4000-8000-000000000000", caseId = (cases.body.cases?.[0]?.id as string | undefined) ?? "00000000-0000-4000-8000-000000000000";
  const refused: [string, string, Res][] = [
    ["GET", `/api/runtime/clients/${clientId}`, await call("GET", `/api/runtime/clients/${clientId}`, { token: tO })],
    ["GET", `/api/runtime/clients/${clientId}/offer`, await call("GET", `/api/runtime/clients/${clientId}/offer`, { token: tO })],
    ["GET", `/api/runtime/cases/${caseId}`, await call("GET", `/api/runtime/cases/${caseId}`, { caseSession: tO })],
    ["GET", `/api/runtime/cases/${caseId}/questionnaire`, await call("GET", `/api/runtime/cases/${caseId}/questionnaire`, { caseSession: tO })],
    ["GET", `/api/runtime/cases/${caseId}/forms`, await call("GET", `/api/runtime/cases/${caseId}/forms`, { caseSession: tO })],
    ["POST", "/api/runtime/cases", await call("POST", "/api/runtime/cases", { caseSession: tO, body: { combination: "x" } })],
    ["GET", "/api/runtime/next-case-number", await call("GET", "/api/runtime/next-case-number", { caseSession: tO })],
    ["POST", `/api/runtime/clients/${clientId}/cases`, await call("POST", `/api/runtime/clients/${clientId}/cases`, { token: tO, body: {} })],
  ];
  const leaked = refused.filter(([, , r]) => r.status !== 403);
  ok("SALES-ROLE DW4 fail: a client's page, its offer, a case's page, its questionnaire and forms, New case, the next case number and a case write all answer Sales 403",
    leaked.length === 0, leaked.map(([m, p, r]) => `${m} ${p} ${r.status}`));
  const why = refused.find(([, p]) => p === `/api/runtime/cases/${caseId}`)?.[2].body as { message?: string; detail?: string } | undefined;
  ok("SALES-ROLE DW4 fail: a typed case address tells a signed-in Sales person why in plain words, never naming a simulated person",
    /sees the case list but does not open cases/.test(String(why?.message ?? why?.detail ?? "")) && !/simulated/.test(JSON.stringify(why ?? {})), why);
  ok("SALES-ROLE DW4 fail: the case list carries no detail a list-only person may not see (no people list unless one client is asked for)",
    (cases.body.cases ?? []).every((c) => !("people" in c)), cases.body.cases?.[0]);
  // Breaker M1 and m3: one client's cases carry no people for Sales, and a person's name finds nothing (case number and
  // own reference only); Read only, which opens cases, still gets both (the pass halves).
  const login = String(cases.body.cases?.[0]?.client ?? "user-P");
  const name = sql(`select s.label from case_participant p join answer_subject s on s.id = p.subject_id where p.case_id = '${caseId}' and p.role <> 'case' limit 1`);
  const byClient = await call("GET", `/api/runtime/cases?client=${encodeURIComponent(login)}`, { caseSession: tO });
  const byName = await call("GET", `/api/runtime/cases?q=${encodeURIComponent(name)}`, { caseSession: tO });
  const byNumber = await call("GET", `/api/runtime/cases?q=${encodeURIComponent(String(cases.body.cases?.[0]?.case_number ?? ""))}`, { caseSession: tO });
  ok("SALES-ROLE DW4 fail (breaker M1): one client's case list answers Sales its rows with no people on any row",
    byClient.status === 200 && (byClient.body.cases?.length ?? 0) > 0 && byClient.body.cases!.every((c) => !("people" in c)), [byClient.status, byClient.body.cases?.[0]]);
  ok("SALES-ROLE DW4 fail (breaker m3): a person's name finds no case for Sales; the case number still does",
    !!name && byName.status === 200 && byName.body.cases?.length === 0 && (byNumber.body.cases?.length ?? 0) > 0, [name, byName.body.cases?.length, byNumber.body.cases?.length]);
  as("READ_ONLY");
  const roByClient = await call("GET", `/api/runtime/cases?client=${encodeURIComponent(login)}`, { caseSession: tO }), roByName = await call("GET", `/api/runtime/cases?q=${encodeURIComponent(name)}`, { caseSession: tO });
  ok("SALES-ROLE DW4 pass: Read only still gets one client's cases with their people, and finds a case by a person's name",
    (roByClient.body.cases ?? []).some((c) => Array.isArray(c.people)) && (roByName.body.cases?.length ?? 0) > 0, [roByClient.body.cases?.[0], roByName.body.cases?.length]);
  const roClients = await call("GET", "/api/runtime/clients", { token: tO }), roClient = await call("GET", `/api/runtime/clients/${clientId}`, { token: tO });
  const roCases = await call("GET", "/api/runtime/cases", { caseSession: tO }), roCase = await call("GET", `/api/runtime/cases/${caseId}`, { caseSession: tO });
  ok("SALES-ROLE DW4 pass: Read only still reads both lists and opens a client and a case (200 each)", [roClients, roClient, roCases, roCase].every((r) => r.status === 200), [roClients, roClient, roCases, roCase].map((r) => r.status));
  as("BILLING_FINANCE");
  const bfCases = await call("GET", "/api/runtime/cases", { caseSession: tO });
  ok("SALES-ROLE DW4 pass: Billing and finance still reads the case list (200)", bfCases.status === 200, bfCases.status);

  // -------------------------------------------------------------------------------------------------------------- DW5
  const roles = await call("GET", "/api/platform/roles", { token: tR });
  const roleRows = (roles.body.roles ?? []) as RoleRow[], salesRow = roleRows.find((r) => r.role === "SALES_INTAKE");
  ok("SALES-ROLE DW5 pass: Team's roles read lists Sales / Intake last, with its 21 keys and 0 money or licence keys",
    roles.status === 200 && roleRows.at(-1)?.role === "SALES_INTAKE" && salesRow?.keys.length === SALES_KEYS.length && salesRow.moneyKeys === 0 && salesRow.licenceKeys === 0, roleRows.map((r) => r.role));
  as("ADMIN");
  const inv = await call("POST", "/api/platform/staff/invitations", { token: tO, body: { email: "sales.sample@example.com", roles: ["SALES_INTAKE"], reason: "Sample: a new sales person" } });
  ok("SALES-ROLE DW5 pass: an Admin invites a person as Sales / Intake (201)", inv.status === 201, [inv.status, inv.body]);
  as("CASE_OFFICER");
  const inv2 = await call("POST", "/api/platform/staff/invitations", { token: tO, body: { email: "sales.sample2@example.com", roles: ["SALES_INTAKE"] } });
  ok("SALES-ROLE DW5 fail: a Case Officer cannot give it (403: no agent/staff:manage)", inv2.status === 403, [inv2.status, inv2.body]);
  as("SALES_INTAKE");
  const inv3 = await call("POST", "/api/platform/staff/invitations", { token: tO, body: { email: "sales.sample3@example.com", roles: ["SALES_INTAKE"] } });
  const team = await call("GET", "/api/platform/staff", { token: tO });
  ok("SALES-ROLE DW5 fail: Sales / Intake itself neither invites nor reads the team (403 each)", inv3.status === 403 && team.status === 403, [inv3.status, team.status]);
  as("CASE_OFFICER");
  sql(`delete from platform_role_permission where role = 'SALES_INTAKE'`); sql(`insert into platform_role_permission (role, permission_key) values ${sales}`);
} catch (e) {
  ok("SALES-ROLE: the check ran to its end", false, String((e as { stderr?: string }).stderr ?? e));
} finally {
  try { iso("stop"); } catch { /* the copy stops itself by its ttl */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
