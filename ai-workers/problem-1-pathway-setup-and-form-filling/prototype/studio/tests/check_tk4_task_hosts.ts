// PF-29d and CS-T1's hosts (R1.75 part 2; shape screens/tk-tasks/shape-r175.md p2; AG-13-1, AG-13-67, AG-7-88): the real
// task hosts, `fo_person` (context LEAD or PROSPECT, the front office's own view rules) and `case` / `case_client`
// (caseScope), through the task routes; plus #3635's carried fixes: the table's tighter rules (round-6 break m1-m3), the
// due-date edit's zone read before the transaction (round-3 N1) and Take it's two nits. A pass and a fail each (TK4-TK8).
// One scratch database (every migration, PF-3's Sample firms), dropped at the end; the routes in a Nest app as the API
// server builds them (the local stand-in's tokens). Sample people only; no browser, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_tk4_task_hosts.ts
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import pg from "pg";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_tk4_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = URL;   // read by core.ts at import: every app import below comes after it
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED"]) delete process.env[k];

const { NestFactory, APP_GUARD } = await import("@nestjs/core");
const { Module } = await import("@nestjs/common");
const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
type Feat = { controllers?: unknown[]; providers?: unknown[] };
const feature = async (f: string) => (await import(`../api/src/features/${f}.ts`)).default as Feat;

const db = new Db();
const sql = new pg.Pool({ connectionString: URL, max: 2 });   // the owner: sees every firm's rows (the checks' own reads)
const q = async <T = Record<string, unknown>>(text: string, v: unknown[] = []) => (await sql.query(text, v)).rows as T[];
const code = async (text: string, v: unknown[] = []) => { try { await q(text, v); return "ok"; } catch (e) { return (e as { code?: string }).code ?? String(e); } };
let app: { close(): Promise<void> } | undefined;

try {
  await seedSampleFirms(db);
  const firm = async (key: string) => (await db.platformFirm.findUniqueOrThrow({ where: { key } })).id;
  const FA = await firm("sample-firm"), FB = await firm("sample-solo");
  const staff = async (actorId: string) => (await db.platformStaff.findUniqueOrThrow({ where: { actorId } })).id;
  const [OWNER, OFF, SOLO] = [await staff("user-R"), await staff("user-O"), await staff("user-S")];
  const [OFF2] = (await q<{ id: string }>("insert into platform_staff (id, firm_id, email, display_name, actor_id, status, updated_at) values (gen_random_uuid(), $1, 'officer2@tk4.example.com', 'Sample Officer Two', 'tk4-officer2', 'ACTIVE', now()) returning id", [FA])).map((r) => r.id);
  await q("insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), $1, $2, 'CASE_OFFICER', 'seed:tk4')", [FA, OFF2]);
  // Own-only reading: the firm's "everyone sees all" off (leads, prospects) and the case officer's view.all removed (cases).
  await q("insert into platform_firm_setting (firm_id, key, value, changed_by) values ($1, 'platform.everyone_sees_all', 'false'::jsonb, 'seed:tk4') on conflict (firm_id, key) do update set value = 'false'::jsonb", [FA]);
  await q("delete from platform_role_permission where role = 'CASE_OFFICER' and permission_key = 'agent/case:view.all'");

  // ---------------------------------------------------------------- Sample records (below the walls, as the owner)
  const rep = async (text: string, v: unknown[] = []) => { const c = await sql.connect(); try { await c.query("set session_replication_role = replica"); return (await c.query(text, v)).rows; } finally { await c.query("set session_replication_role = origin"); c.release(); } };
  const person = async (given: string, f = FA) => (await rep("insert into fo_person (id, firm_id, given_names, family_name, created_by, updated_at) values (gen_random_uuid(), $1, $2, 'Sample', 'seed:tk4', now()) returning id", [f, given]))[0].id as string;
  const lead = async (p: string, owner: string | null, f = FA) => (await rep("insert into fo_lead (id, firm_id, number, person_id, door, source, owner_staff_id, created_by, updated_at) values (gen_random_uuid(), $1, 'L-' || floor(random() * 90000 + 10000)::text, $2, 'MANUAL', 'Phone call', $3, 'seed:tk4', now()) returning id, number", [f, p, owner]))[0] as { id: string; number: string };
  const [stage] = await rep("insert into fo_stage (id, firm_id, pipeline, key, label, sort_order, kind) values (gen_random_uuid(), $1, 'INDIVIDUAL', 'TK4_PROPOSAL', 'Proposal sent', 90, 'ACTIVE') returning id", [FA]);
  const prospect = async (subject: string, owner: string | null) => (await rep("insert into fo_prospect (id, firm_id, number, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at) values (gen_random_uuid(), $1, 'P-' || floor(random() * 90000 + 10000)::text, gen_random_uuid(), 'INDIVIDUAL', $2, $3, $3, $4, 'seed:tk4', now()) returning id, number", [FA, stage.id, subject, owner]))[0] as { id: string; number: string };
  const W = randomUUID();
  await q("insert into workspace (id, key, label) values ($1, $2, 'TK4 (Sample)')", [W, `tk4-${W.slice(0, 8)}`]);
  let n = 0;
  const kase = async (f = FA, key = "sample-firm") => {
    const id = randomUUID(), client = randomUUID(); n++;
    await rep(`insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values ($1, $2, $3, $4, $5, $6, 'PERSON', gen_random_uuid(), 'seed:tk4')`, [client, W, key, f, 900 + n, `Client ${n} (Sample)`]);
    await rep(`insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, firm_key, firm_id, client_id, status) values ($1, $2, gen_random_uuid(), 'user-P', 'user-O', $3, $4, $5, $6, 'OPEN')`, [id, W, `C-2026-${String(900 + n).padStart(5, "0")}`, key, f, client]);
    return { id, client, number: `C-2026-${String(900 + n).padStart(5, "0")}` };
  };
  const onTeam = (caseId: string, userId: string) => rep("insert into case_team_member (id, workspace_id, case_id, user_id, role, assigned_by) values (gen_random_uuid(), $1, $2, $3, 'OFFICER', 'user-R')", [W, caseId, userId]);

  // ---------------------------------------------------------------- the app, as the API server builds it (the real hosts)
  const local = new LocalIdentity("tk4-check-signing-key-0123456789abcdef", () => Date.now());
  const feats = await Promise.all(["platform-firm-walls", "platform-settings-personal", "platform-tasks", "front-office-tasks", "case-tasks"].map(feature));
  class AppModule {}
  Module({ controllers: feats.flatMap((f) => f.controllers ?? []) as never[], providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, PlatformClock, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, ...feats.flatMap((f) => f.providers ?? [])] as never[] })(AppModule);
  const nest = await NestFactory.create(AppModule, { logger: false });
  await nest.listen(0, "127.0.0.1"); app = nest as never;
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as AddressInfo).port}`;
  const call = async (method: string, path: string, who: string, body?: unknown) => {
    const r = await fetch(`${base}${path}`, { method, headers: { authorization: `Bearer ${local.issue(who, { authTimeMs: Date.now() - 60_000, secondStep: true })}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let b: any = t; try { b = JSON.parse(t); } catch { /* text */ }
    return { status: r.status, body: b };
  };
  const add = (who: string, host: Record<string, unknown>, extra: Record<string, unknown> = {}) => call("POST", "/api/platform/tasks", who, { host, title: "Call about the job offer", ...extra });
  const get = (id: string, who: string) => call("GET", `/api/platform/tasks/${id}`, who);

  // ---------------------------------------------------------------- TK4 fo_person on a lead (PF-29d)
  const P1 = await person("Ana"), L1 = await lead(P1, OFF);
  const onL1 = { type: "fo_person", id: P1, contextType: "LEAD", contextId: L1.id };
  const t1 = await add(OFF, onL1, { assigneeStaffId: OFF, category: "Client request" });
  const byOwn = await get(t1.body.id, OFF), byOther = await get(t1.body.id, OFF2), madeByOther = await add(OFF2, onL1);
  ok("TK4 pass (PF-29d): a task on a lead is visible to the lead's owner (view.own), labelled with the person's name, stage and number, linked to the lead",
    t1.status === 201 && byOwn.status === 200 && byOwn.body.host?.label === `Ana Sample · Lead ${L1.number}` && byOwn.body.host?.url === `/front-office/leads/${L1.id}` && byOwn.body.hostType === "fo_person", { t1: t1.body, byOwn: byOwn.body });
  ok("TK4 fail (PF-29d): another view.own person cannot read it (404) nor add a task on that lead (404)", byOther.status === 404 && madeByOther.status === 404, { byOther: byOther.status, madeByOther: madeByOther.status });
  ok("TK4 pass (PF-29d, rev 15): a \"Client request\" task carries its category, stored and read back", t1.body.category === "Client request" && (await q<{ category: string }>("select category from plat_task where id = $1", [t1.body.id]))[0]!.category === "Client request");
  await rep("update fo_lead set owner_staff_id = $2 where id = $1", [L1.id, OFF2]);   // the lead is handed to Officer Two
  const restricted = await get(t1.body.id, OFF), nowOther = await get(t1.body.id, OFF2);
  ok("TK4 pass (AG-13-67): after the lead moves to Officer Two, its assignee still reads the task as Restricted (no name, page or context) and Officer Two reads it named",
    restricted.status === 200 && restricted.body.host === "RESTRICTED" && restricted.body.context === null && nowOther.status === 200 && nowOther.body.host?.label?.startsWith("Ana Sample"), { restricted: restricted.body, nowOther: nowOther.status });
  const P9 = await person("Other"), wrongPerson = await add(OFF2, { type: "fo_person", id: P9, contextType: "LEAD", contextId: L1.id }), noContext = await add(OFF2, { type: "fo_person", id: P1 });
  ok("TK4 fail: a lead context of another person, or a person with no context, is no record the maker can see (404)", wrongPerson.status === 404 && noContext.status === 404, { wrongPerson: wrongPerson.status, noContext: noContext.status });

  // Review r1 nit 3: a lead whose owner is deactivated counts as Unassigned (seen by view.all or assign holders); an active owner's is theirs.
  const [GONE] = (await q<{ id: string }>("insert into platform_staff (id, firm_id, email, display_name, actor_id, status, updated_at) values (gen_random_uuid(), $1, 'gone@tk4.example.com', 'Sample Gone', 'tk4-gone', 'DEACTIVATED', now()) returning id", [FA])).map((r) => r.id);
  const P3 = await person("Cleo"), L3 = await lead(P3, GONE!), P4 = await person("Dev"), L4 = await lead(P4, OFF);
  const goneLead = await add(OWNER, { type: "fo_person", id: P3, contextType: "LEAD", contextId: L3.id }), activeLead = await add(OWNER, { type: "fo_person", id: P4, contextType: "LEAD", contextId: L4.id });
  ok("TK4 pass and fail (lead rule): a lead whose owner is deactivated is Unassigned, so the Owner (view.all, assign) adds a task on it (201); a lead an active colleague owns is not the Owner's to see (404)",
    goneLead.status === 201 && goneLead.body.host?.label?.startsWith("Cleo Sample") && activeLead.status === 404, { goneLead: goneLead.status, activeLead: activeLead.status });

  // Break r1 M2: after a duplicates merge the lead names the survivor; a task on the merged-away person follows the merge.
  const P5 = await person("Eve"), L5 = await lead(P5, OFF), t5 = await add(OFF, { type: "fo_person", id: P5, contextType: "LEAD", contextId: L5.id });
  const P6 = await person("Evelyn");
  await rep("update fo_person set merged_into_id = $2, merged_at = now() where id = $1", [P5, P6]); await rep("update fo_lead set person_id = $2 where id = $1", [L5.id, P6]);
  const merged = await get(t5.body.id, OFF), mergedOther = await get(t5.body.id, OFF2);
  ok("TK4 pass and fail (break r1 M2): after Eve is merged into Evelyn, the lead's owner still reads the task named after the survivor; another view.own person still gets 404",
    t5.status === 201 && merged.status === 200 && merged.body.host?.label === `Evelyn Sample · Lead ${L5.number}` && mergedOther.status === 404, { merged: merged.body, mergedOther: mergedOther.status });
  // Break r1 m2: a long name of astral characters is cut by characters and still names the record.
  const P7 = await person("\u{20000}".repeat(120)), L7 = await lead(P7, OFF), t7 = await add(OFF, { type: "fo_person", id: P7, contextType: "LEAD", contextId: L7.id });
  ok("TK4 pass (break r1 m2): a 120-character name of astral characters still names the lead (201, label at most 200 characters)", t7.status === 201 && [...t7.body.host.label].length <= 200, { status: t7.status });

  // ---------------------------------------------------------------- TK5 fo_person on a prospect (PF-29d)
  const P2 = await person("Ben"), PR = await prospect(P2, OFF);
  const t2 = await add(OFF, { type: "fo_person", id: P2, contextType: "PROSPECT", contextId: PR.id });
  ok("TK5 pass (PF-29d): a task on my prospect names the person, the stage and the number, typed Individual, linked to the prospect",
    t2.status === 201 && t2.body.host?.label === `Ben Sample · Proposal sent ${PR.number}` && t2.body.host?.typeLabel === "Individual" && t2.body.host?.url === `/front-office/prospects/${PR.id}`, t2.body);
  const prOther = await get(t2.body.id, OFF2), prB = await get(t2.body.id, SOLO);
  ok("TK5 fail (PF-29d): another view.own person (404) and firm B's person (404) do not read it", prOther.status === 404 && prB.status === 404, { prOther: prOther.status, prB: prB.status });

  // ---------------------------------------------------------------- TK6 case and case_client (CS-T1's hosts)
  const X = await kase(), Y = await kase();
  await onTeam(X.id, "user-O");
  const tx1 = await add(OFF, { type: "case", id: X.id, contextType: "CASE", contextId: X.id }, { assigneeStaffId: OFF });
  ok("TK6 pass (CS-T1): a case officer on X's team (view.own) adds a task on X, labelled \"<case number> · <client>\", typed Individual, linked to the case",
    tx1.status === 201 && tx1.body.host?.label === `${X.number} · Client 1 (Sample)` && tx1.body.host?.typeLabel === "Individual" && tx1.body.host?.url === `/cases/${X.id}`, tx1.body);
  const ty = await add(OWNER, { type: "case", id: Y.id }, { assigneeStaffId: OFF });
  const yAsAssignee = await get(ty.body.id, OFF), yAsOther = await get(ty.body.id, OFF2), yMadeByOff = await add(OFF, { type: "case", id: Y.id });
  ok("TK6 pass and fail (CS-T1, AG-13-67): a task on case Y, outside the officer's reach, is Restricted for its assignee and absent for another officer (404); the officer cannot add one on Y (404)",
    ty.status === 201 && yAsAssignee.status === 200 && yAsAssignee.body.host === "RESTRICTED" && yAsAssignee.body.hostType === null && yAsOther.status === 404 && yMadeByOff.status === 404, { ty: ty.status, yAsAssignee: yAsAssignee.body, yAsOther: yAsOther.status, yMadeByOff: yMadeByOff.status });
  const cX = await add(OFF, { type: "case_client", id: X.client }), cY = await add(OFF, { type: "case_client", id: Y.client });
  ok("TK6 pass and fail (CS-T1): the client of a case in reach is a host (\"Client 1 (Sample) (CL-00901)\", /clients/<id>); the client of a case out of reach is not (404)",
    cX.status === 201 && cX.body.host?.label === "Client 1 (Sample) (CL-00901)" && cX.body.host?.url === `/clients/${X.client}` && cY.status === 404, { cX: cX.body, cY: cY.status });
  const wrongCtx = await add(OFF, { type: "case", id: X.id, contextType: "LEAD", contextId: L1.id }), otherCase = await add(OFF, { type: "case", id: X.id, contextType: "CASE", contextId: Y.id });
  const clientOther = await add(OWNER, { type: "case_client", id: X.client, contextType: "CASE", contextId: Y.id }), clientOwn = await add(OFF, { type: "case_client", id: X.client, contextType: "CASE", contextId: X.id });
  ok("TK6 pass and fail (break r1 m1): a case task's context is that case and a client task's one of its cases (201); a lead or another case as context is no host (404)",
    wrongCtx.status === 404 && otherCase.status === 404 && clientOther.status === 404 && clientOwn.status === 201, { wrongCtx: wrongCtx.status, otherCase: otherCase.status, clientOther: clientOther.status, clientOwn: clientOwn.status });
  const Z = await kase(FB, "sample-solo"), zFromA = await add(OWNER, { type: "case", id: Z.id });
  ok("TK6 fail: another firm's case is no host, even for the Owner with view.all (404)", zFromA.status === 404, zFromA.status);

  // ---------------------------------------------------------------- TK7 the table's tighter rules (#3635 round-6 m1-m3)
  const ins = (cols: Record<string, unknown>) => {
    const c = { id: randomUUID(), firm_id: FA, host_type: "firm", title: "Sample task", created_by: "seed:tk4", ...cols };
    return code(`insert into plat_task (${Object.keys(c).join(", ")}) values (${Object.keys(c).map((_, i) => `$${i + 1}`).join(", ")})`, Object.values(c));
  };
  const loose = { padded: await ins({ title: `  ${"x".repeat(200)}  ` }), nbsp: await ins({ title: "  " }), zwsp: await ins({ title: "​" }), padCat: await ins({ category: " Call " }),
    localtime: await ins({ due_at: new Date(), due_zone: "localtime" }), posix: await ins({ due_at: new Date(), due_zone: "EST5EDT" }), completedOpen: await ins({ completed_at: new Date() }),
    assignedByAlone: await ins({ assigned_by: "staff:x" }), assigneeAlone: await ins({ assignee_staff_id: OFF }), blankMaker: await ins({ created_by: " " }), archivedOpen: await ins({ archived_at: new Date() }) };
  const blankCat = await add(OWNER, { type: "firm" }, { category: "\u3164\u2800" }), blankCatRow = await ins({ category: "\u3164" });
  ok("TK7 fail (break p2a m3): a category of Hangul filler or blank braille only is refused by the service (422) and the table (23514)", blankCat.status === 422 && blankCatRow === "23514", { blankCat: blankCat.status, blankCatRow });
  ok("TK7 fail (m3, m2): a padded title or category, a no-break or zero-width title, a POSIX or localtime zone, completion or assignment fields alone, a blank maker and an archived open task are each refused (23514)",
    // QA-841: on a PostgreSQL whose zone files have no "localtime", plat_task_due_check (checked first, by name) raises
    // 22023 "time zone not recognized" before the name rule answers 23514; either way the row is refused.
    Object.entries(loose).every(([k, x]) => x === "23514" || (k === "localtime" && x === "22023")), loose);
  const closed = randomUUID();
  const fine = [await ins({ title: "Call Ana", due_at: new Date(), due_zone: "Asia/Kolkata" }), await ins({ due_at: new Date(), due_zone: "UTC" }), await ins({ id: closed, status: "CANCELLED", cancel_reason: "Not needed" }), await ins({ assignee_staff_id: OFF, assigned_by: "staff:x" })];
  const archive = await code("update plat_task set archived_at = now(), version = version + 1 where id = $1", [closed]);
  const unarchive = await code("update plat_task set archived_at = null, version = version + 1 where id = $1", [closed]);
  ok("TK7 pass and fail (m2): well-formed rows insert (Asia/Kolkata, UTC, a cancelled task, an assignee with who assigned); a closed task is archived once, and the archive is never taken back (23514)",
    fine.every((x) => x === "ok") && archive === "ok" && unarchive === "23514", { fine, archive, unarchive });
  const exec = await q<{ app: boolean; data: boolean; arc: boolean }>("select has_function_privilege('xr_app', 'plat_task_assignee_in_firm()', 'EXECUTE') as app, has_function_privilege('xr_data', 'plat_task_write()', 'EXECUTE') as data, has_function_privilege('xr_app', 'plat_task_archive_once()', 'EXECUTE') as arc");
  ok("TK7 fail (m1): the app's roles cannot call the task trigger functions themselves (EXECUTE taken from PUBLIC); the triggers still fire (TK4-TK6's writes)", exec[0]!.app === false && exec[0]!.data === false && exec[0]!.arc === false, exec);

  // ---------------------------------------------------------------- TK8 carried fixes: N1 and Take it's nits
  const firmTask = await add(OWNER, { type: "firm" }, { due: { date: "2026-12-01", time: "09:00", zone: "America/Toronto" } });
  const edits = await Promise.all(Array.from({ length: 20 }, (_, i) => call("PATCH", `/api/platform/tasks/${firmTask.body.id}`, OWNER, { version: 1, due: { date: "2026-12-02", time: `09:${String(i).padStart(2, "0")}` } })));
  const codes = edits.map((e) => e.status);
  // The reviewer's measure (review-p1-r3.md N1): 20 tasks, each edited at once to a due date with no zone named (the stored zone).
  const many = await Promise.all(Array.from({ length: 20 }, () => add(OWNER, { type: "firm" }, { due: { date: "2026-12-01", time: "09:00", zone: "America/Toronto" } })));
  const t0 = Date.now(), spread = await Promise.all(many.map((m) => call("PATCH", `/api/platform/tasks/${m.body.id}`, OWNER, { version: 1, due: { date: "2026-12-04", time: "11:00" } })));
  ok("TK8 pass (round-3 N1, the reviewer's measure): 20 different tasks' due dates changed at once are all kept (200) in under 4 s, none 500",
    spread.every((e) => e.status === 200) && Date.now() - t0 < 4000, { codes: spread.map((e) => e.status), ms: Date.now() - t0 });
  ok("TK8 pass (round-3 N1): 20 due-date edits at once on one version: one is kept (200) and the other 19 are 409 \"This task changed\", none 500",
    codes.filter((c) => c === 200).length === 1 && codes.filter((c) => c === 409).length === 19, codes);
  // Review r1 I1: a change on a real host asks the host inside its transaction, on that transaction (no second connection).
  const onLead2 = await Promise.all(Array.from({ length: 20 }, () => add(OFF2, onL1))), onCase = await Promise.all(Array.from({ length: 20 }, () => add(OFF, { type: "case", id: X.id })));
  const t1s = Date.now(), hostEdits = await Promise.all([...onLead2.map((m) => call("PATCH", `/api/platform/tasks/${m.body.id}`, OFF2, { version: 1, title: "Call back" })), ...onCase.map((m) => call("PATCH", `/api/platform/tasks/${m.body.id}`, OFF, { version: 1, title: "Call back" }))]);
  ok("TK8 pass (review r1 I1): 20 lead tasks and 20 case tasks edited at once are all kept (200) in under 4 s, none 500",
    onLead2.every((m) => m.status === 201) && onCase.every((m) => m.status === 201) && hostEdits.every((e) => e.status === 200) && Date.now() - t1s < 4000, { codes: hostEdits.map((e) => e.status), ms: Date.now() - t1s });
  const [ro] = (await q<{ id: string }>("insert into platform_staff (id, firm_id, email, display_name, actor_id, status, updated_at) values (gen_random_uuid(), $1, 'reader@tk4.example.com', 'Sample Reader', 'tk4-reader', 'ACTIVE', now()) returning id", [FA])).map((r) => r.id);
  await q("insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), $1, $2, 'READ_ONLY', 'seed:tk4')", [FA, ro]);
  const roEdit = await call("PATCH", `/api/platform/tasks/${firmTask.body.id}`, ro!, { version: 2, due: { date: "2026-12-03", time: "10:00" } });
  ok("TK8 fail (N1, who-may first): Read-only (view.all, no edit) changing the due date is 403 and nothing changes",
    roEdit.status === 403 && (await q<{ version: number }>("select version from plat_task where id = $1", [firmTask.body.id]))[0]!.version === 2, roEdit.status);
  const open = await add(OWNER, { type: "firm" });
  const take1 = await call("POST", `/api/platform/tasks/${open.body.id}/take`, OFF), take2 = await call("POST", `/api/platform/tasks/${open.body.id}/take`, OFF), take3 = await call("POST", `/api/platform/tasks/${open.body.id}/take`, OWNER);
  ok("TK8 pass and fail (round-6 nit 2): taking my own task again is 200 and changes nothing (version 2, one take audit line); someone else's Take it is 409 naming me",
    take1.status === 200 && take2.status === 200 && take2.body.version === 2 && take3.status === 409 && String(take3.body.detail).includes("already has this task")
    && (await q("select 1 from audit_event where entity = 'plat_task' and entity_key = $1 and action = 'plat.task.take'", [open.body.id])).length === 1, { take1: take1.status, take2: take2.body, take3: take3.body });
} catch (e) {
  ok("TK4: the check itself ran to the end", false, String((e as Error)?.stack ?? e));
} finally {
  await app?.close().catch(() => undefined);
  await sql.end().catch(() => undefined);
  await db.$disconnect().catch(() => undefined);
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
