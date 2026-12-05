// PF-29c (R1.75 part 2b; shape screens/tk-tasks/shape-r175.md p2; AG-13-5, -6, -62, -67, AG-11-115, BR-3; P-806 (2), (3)):
// the task queues and bulk through the task routes — My Tasks, Unassigned, Home, the badge, bulk — and the windows on a
// fixed clock in America/Toronto. A pass and a fail for each of PF-29c's Done when lines (TK3-1 to TK3-7), then the
// shape's extra lines (TK3-8 to TK3-10). One scratch database (every migration, PF-3's Sample firms), dropped at the end;
// the routes in a Nest app as the API server builds them. Sample people only; no browser, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_tk3_task_queues.ts
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import pg from "pg";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_tk3_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;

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
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { TaskHosts } = await import("../api/src/platform/tasks/hosts.ts");
const { Tasks } = await import("../api/src/platform/tasks/service.ts");
const { TaskQueries } = await import("../api/src/platform/tasks/queries.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
type Feat = { controllers?: unknown[]; providers?: unknown[] };
const feature = async (f: string) => (await import(`../api/src/features/${f}.ts`)).default as Feat;

const db = new Db();
const sql = new pg.Pool({ connectionString: URL, max: 2 });   // the owner: sees every firm's rows (the checks' own reads)
const q = async <T = Record<string, unknown>>(text: string, v: unknown[] = []) => (await sql.query(text, v)).rows as T[];
let app: { close(): Promise<void> } | undefined;
type Item = { id: string; window: string; host: unknown; title: string; priority: string; status: string; assignee: { id: string } | null; dueAt: string | null };
type Body = { items?: Item[]; total?: number; next?: string | null; detail?: string; ids?: string[]; tasks?: number | null; cases?: number | null; changed?: number; changedIds?: string[]; totalCapped?: boolean; host?: unknown };

try {
  await seedSampleFirms(db);
  const firm = async (key: string) => (await db.platformFirm.findUniqueOrThrow({ where: { key } })).id;
  const FA = await firm("sample-firm"), FB = await firm("sample-solo");
  const staffOf = async (actorId: string) => (await db.platformStaff.findUniqueOrThrow({ where: { actorId } })).id;
  const [OWNER, OFF, SOLO] = [await staffOf("user-R"), await staffOf("user-O"), await staffOf("user-S")];
  const person = async (key: string, role: string) => {
    const [p] = await q<{ id: string }>("insert into platform_staff (id, firm_id, email, display_name, actor_id, status, updated_at) values (gen_random_uuid(), $1, $2, $3, $4, 'ACTIVE', now()) returning id", [FA, `${key}@tk3.example.com`, `Sample ${key}`, `tk3-${key}`]);
    await q("insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), $1, $2, $3, 'seed:tk3')", [FA, p!.id, role]);
    return p!.id;
  };
  const OFF2 = await person("officer2", "CASE_OFFICER"), CM = await person("manager", "CASE_MANAGER");
  // Own-only case reading for officers (as check_tk4): a case outside an officer's team is not theirs to see.
  await q("delete from platform_role_permission where role = 'CASE_OFFICER' and permission_key = 'agent/case:view.all'");

  const rep = async (text: string, v: unknown[] = []) => { const c = await sql.connect(); try { await c.query("set session_replication_role = replica"); return (await c.query(text, v)).rows; } finally { await c.query("set session_replication_role = origin"); c.release(); } };
  const W = randomUUID();
  await q("insert into workspace (id, key, label) values ($1, $2, 'TK3 (Sample)')", [W, `tk3-${W.slice(0, 8)}`]);
  let n = 0;
  const kase = async () => {
    const id = randomUUID(), client = randomUUID(); n++;
    await rep("insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values ($1, $2, 'sample-firm', $3, $4, $5, 'PERSON', gen_random_uuid(), 'seed:tk3')", [client, W, FA, 800 + n, `Client ${n} (Sample)`]);
    await rep("insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, firm_key, firm_id, client_id, status) values ($1, $2, gen_random_uuid(), 'user-P', 'user-O', $3, 'sample-firm', $4, $5, 'OPEN')", [id, W, `C-2026-${String(800 + n).padStart(5, "0")}`, FA, client]);
    return id;
  };
  /** A task row as the service writes it (below the routes: fixed due times for the clock checks). */
  const task = async (c: { firm?: string; title?: string; assignee?: string | null; by?: string; due?: string | null; zone?: string; host?: string; hostId?: string | null; ctx?: string | null; ctxId?: string | null; priority?: string; status?: string }) => {
    const assignee = c.assignee === undefined ? null : c.assignee;
    const [r] = await q<{ id: string }>(`insert into plat_task (firm_id, host_type, host_id, context_type, context_id, title, assignee_staff_id, assigned_by, due_at, due_zone, priority, status, completed_at, completed_by, cancel_reason, created_by)
      values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16) returning id`,
    [c.firm ?? FA, c.host ?? "firm", c.hostId ?? null, c.ctx ?? null, c.ctxId ?? null, c.title ?? "Sample task", assignee, assignee ? c.by ?? `staff:${OWNER}` : null, c.due ?? null, c.due ? c.zone ?? "America/Toronto" : null,
      c.priority ?? "MEDIUM", c.status ?? "OPEN", c.status === "COMPLETED" ? new Date() : null, c.status === "COMPLETED" ? `staff:${OWNER}` : null, c.status === "CANCELLED" ? "Not needed" : null, c.by ?? `staff:${OWNER}`]);
    return r!.id;
  };

  // ---------------------------------------------------------------- the app, as the API server builds it (the real hosts)
  const local = new LocalIdentity("tk3-check-signing-key-0123456789abcdef", () => Date.now());
  const feats = await Promise.all(["platform-firm-walls", "platform-settings-personal", "platform-tasks", "front-office-tasks", "case-tasks"].map(feature));
  class AppModule {}
  Module({ controllers: feats.flatMap((f) => f.controllers ?? []) as never[], providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, PlatformClock, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, ...feats.flatMap((f) => f.providers ?? [])] as never[] })(AppModule);
  const nest = await NestFactory.create(AppModule, { logger: false });
  await nest.listen(0, "127.0.0.1"); app = nest as never;
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as AddressInfo).port}`;
  const call = async (method: string, path: string, who: string, body?: unknown) => {
    const r = await fetch(`${base}${path}`, { method, headers: { authorization: `Bearer ${local.issue(who, { authTimeMs: Date.now() - 60_000, secondStep: true })}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let b: Body; try { b = JSON.parse(t) as Body; } catch { b = { detail: t }; }
    return { status: r.status, body: b };
  };
  const ids = (p: { body: Body }) => (p.body.items ?? []).map((i) => i.id);

  // The queues on a fixed clock, in the reader's office zone (America/Toronto), over the app's own hosts.
  const hosts = nest.get(TaskHosts);
  const offices = { zoneFor: async () => "America/Toronto", officeOfStaff: async () => null } as never;
  // Each read runs as the reader's firm (PF-12's wall), as the guard runs a route.
  const at = (iso: string) => {
    const tasks = new Tasks({ db, audit: auditEvent, hosts, offices, now: () => new Date(iso) }), qs = new TaskQueries(tasks, { db, audit: auditEvent, hosts, offices, now: () => new Date(iso) });
    return { mine: (c: never, query: unknown) => withFirm(FA, () => qs.mine(c, query)), home: (c: never) => withFirm(FA, () => qs.home(c)) };
  };
  const ctx = async (staffId: string) => {
    const keys = (await q<{ k: string }>("select distinct p.permission_key as k from platform_role_grant g join platform_role_permission p on p.role = g.role where g.staff_id = $1", [staffId])).map((r) => r.k);
    return { firmId: FA, staffId, keys } as never;
  };
  const offCtx = await ctx(OFF);

  // ---------------------------------------------------------------- TK3-1 today vs overdue at the day's end (BR-3)
  // Friday 20 Nov 2026 (EST, UTC-5): due 23:30 local = 04:30Z on the 21st.
  const late = await task({ title: "Due 23:30 Toronto", assignee: OFF, due: "2026-11-21T04:30:00Z" });
  const at2300 = await at("2026-11-21T04:00:00Z").mine(offCtx, {}), at0001 = await at("2026-11-21T05:01:00Z").mine(offCtx, {});
  const w = (p: { items: { id: string; window: string; windowWord: string }[] }, id: string) => p.items.find((i) => i.id === id);
  ok("TK3-1 pass (BR-3): a task due 23:30 Toronto today is \"Today\" at 23:00, in Toronto time", w(at2300, late)?.window === "TODAY" && w(at2300, late)?.windowWord === "Today" && at2300.zone === "America/Toronto", w(at2300, late));
  ok("TK3-1 fail (BR-3): the same task is not \"Overdue\" at 23:00, and is \"Overdue\" at 00:01 the next day", w(at2300, late)?.window !== "OVERDUE" && w(at0001, late)?.window === "OVERDUE", { at2300: w(at2300, late)?.window, at0001: w(at0001, late)?.window });
  const todayOnly = await at("2026-11-21T04:00:00Z").mine(offCtx, { window: "today" as never }), overdueOnly = await at("2026-11-21T04:00:00Z").mine(offCtx, { window: "OVERDUE" });
  ok("TK3-1 pass and fail (the window filter in the query): at 23:00 the filter Today lists it and Overdue does not",
    todayOnly.items.some((i) => i.id === late) && !overdueOnly.items.some((i) => i.id === late), { today: todayOnly.items.length, overdue: overdueOnly.items.map((i) => i.id) });

  // ---------------------------------------------------------------- TK3-2 the order across the 1 Nov DST change (BR-3)
  // Toronto falls back at 02:00 EDT on Sunday 1 Nov 2026: 01:30 EDT (05:30Z) comes before 01:15 EST (06:15Z).
  const D = { a: await task({ title: "01:30 EDT", assignee: OFF2, due: "2026-11-01T05:30:00Z" }), b: await task({ title: "01:15 EST", assignee: OFF2, due: "2026-11-01T06:15:00Z" }),
    c: await task({ title: "Sunday 23:30 EST", assignee: OFF2, due: "2026-11-02T04:30:00Z" }), d: await task({ title: "Monday 00:30 EST", assignee: OFF2, due: "2026-11-02T05:30:00Z" }) };
  const off2Ctx = await ctx(OFF2);
  const sat = await at("2026-10-31T16:00:00Z").mine(off2Ctx, {}), sun = await at("2026-11-02T04:00:00Z").mine(off2Ctx, {});
  const order = sat.items.map((i) => i.id), win = (p: typeof sat, id: string) => p.items.find((i) => i.id === id)?.window;
  ok("TK3-2 pass (BR-3, DST): on Saturday noon the four tasks are in due order (01:30 EDT, 01:15 EST, Sunday 23:30, Monday 00:30), Sunday's three \"This week\" and Monday's \"Later\"",
    JSON.stringify(order) === JSON.stringify([D.a, D.b, D.c, D.d]) && win(sat, D.c) === "WEEK" && win(sat, D.d) === "LATER", { order: sat.items.map((i) => i.title), c: win(sat, D.c), d: win(sat, D.d) });
  ok("TK3-2 fail (BR-3, the 25-hour day): at 23:00 EST on Sunday, the 23:30 task is still \"Today\" (not past a day counted as 24 hours) and Monday 00:30 is not",
    win(sun, D.c) === "TODAY" && win(sun, D.d) !== "TODAY" && win(sun, D.a) === "OVERDUE", { c: win(sun, D.c), d: win(sun, D.d), a: win(sun, D.a) });

  // ---------------------------------------------------------------- TK3-3 Unassigned's gate (AG-13-62: view.all or :assign)
  const handOut = await task({ title: "Hand me out" }), handOut2 = await task({ title: "Hand me out too" });
  const ownerU = await call("GET", "/api/platform/tasks/unassigned", OWNER), cmU = await call("GET", "/api/platform/tasks/unassigned", CM);
  await q("delete from platform_role_permission where role = 'CASE_MANAGER' and permission_key = 'agent/task:view.all'");
  const cmAssignOnly = await call("GET", "/api/platform/tasks/unassigned", CM);
  // #4470 review I1 / break M1: what Unassigned lists, an :assign-only person can open, take and bulk-assign.
  const cmRead = await call("GET", `/api/platform/tasks/${handOut}`, CM), cmTake = await call("POST", `/api/platform/tasks/${handOut}/take`, CM);
  const cmBulk = await call("POST", "/api/platform/tasks/bulk", CM, { action: "reassign", ids: [handOut2], assigneeStaffId: OFF });
  const cmAfter = await call("GET", `/api/platform/tasks/${late}`, CM);   // an assigned task of someone else's: still not theirs
  const cmLead = await call("GET", `/api/platform/tasks/${await task({ title: "Call the walk-in lead", ctx: "LEAD", ctxId: randomUUID() })}`, CM);
  ok("TK3-3 pass (AG-13-62, review I1): with :assign but no view.all, the Case Manager opens a listed Unassigned task (200), takes it (200) and bulk-assigns another (200, changed 1)",
    ids(cmAssignOnly).includes(handOut) && cmRead.status === 200 && cmTake.status === 200 && cmBulk.status === 200 && cmBulk.body.changed === 1 && cmBulk.body.changedIds?.[0] === handOut2, { listed: ids(cmAssignOnly).includes(handOut), cmRead: cmRead.status, cmTake: cmTake.status, cmBulk: cmBulk.body });
  ok("TK3-3 fail (AG-13-67, break r2 m1): without view.all, a task assigned to someone else, or an unassigned lead's task (not in Unassigned), stays unreadable to them (404)", cmAfter.status === 404 && cmLead.status === 404, { cmAfter: cmAfter.status, cmLead: cmLead.status });
  await q("delete from platform_role_permission where role = 'CASE_MANAGER' and permission_key = 'agent/task:assign'");
  const cmNeither = await call("GET", "/api/platform/tasks/unassigned", CM);
  await q("insert into platform_role_permission (role, permission_key) values ('CASE_MANAGER', 'agent/task:view.all'), ('CASE_MANAGER', 'agent/task:assign') on conflict do nothing");
  ok("TK3-3 pass (AG-13-62): the Owner and a Case Manager open Unassigned (200); with view.all removed the Case Manager still does, by :assign (200)", ownerU.status === 200 && cmU.status === 200 && cmAssignOnly.status === 200, { ownerU: ownerU.status, cmU: cmU.status, cmAssignOnly: cmAssignOnly.status });
  ok("TK3-3 fail (AG-13-62): a Case Manager without view.all and without :assign gets 403 on Unassigned", cmNeither.status === 403, cmNeither);

  // ---------------------------------------------------------------- TK3-4 Restricted in My Tasks (AG-13-67)
  const hidden = await kase(), hiddenTask = await task({ title: "Chase the passport copy", assignee: OFF, host: "case", hostId: hidden });
  const offMine = await call("GET", "/api/platform/tasks/mine", OFF), off2Mine = await call("GET", "/api/platform/tasks/mine", OFF2), off2Get = await call("GET", `/api/platform/tasks/${hiddenTask}`, OFF2);
  const shown = offMine.body.items?.find((i) => i.id === hiddenTask);
  ok("TK3-4 pass (AG-13-67): a task on a case its assignee cannot see is in the assignee's My Tasks as \"Restricted\", title only (no host name)", offMine.status === 200 && shown?.host === "RESTRICTED" && shown.title === "Chase the passport copy", { status: offMine.status, shown });
  const byCase = await call("GET", "/api/platform/tasks/mine?hostType=case", OFF), byFirm = await call("GET", "/api/platform/tasks/mine?hostType=firm", OFF), byId = await call("GET", `/api/platform/tasks/mine?hostId=${hidden}`, OFF);
  ok("TK3-4 fail (AG-13-67 (c), review I2): the record filters never list the Restricted task (case type, firm type or its case id), so they confirm nothing about its record",
    [byCase, byFirm, byId].every((r) => r.status === 200 && !ids(r).includes(hiddenTask)) && byId.body.total === 0, { byCase: ids(byCase).includes(hiddenTask), byFirm: ids(byFirm).includes(hiddenTask), byId: byId.body });
  const forged = (d: string) => Buffer.from(JSON.stringify({ d, i: randomUUID() })).toString("base64url");
  const edge = await call("GET", `/api/platform/tasks/mine?cursor=${forged("2101-01-01T04:59:00Z")}`, OFF);
  ok("TK3-4 pass (break r2 m2): a page link after a task due 31 Dec 2100 23:59 Toronto (2101 in UTC) still pages (200)", edge.status === 200, edge.status);
  const bad = await Promise.all([call("GET", `/api/platform/tasks/mine?cursor=${forged("0000-01-01T00:00:00Z")}`, OFF), call("GET", `/api/platform/tasks/unassigned?cursor=${forged("-000001-01-01T00:00:00Z")}`, OWNER), call("GET", `/api/platform/tasks/mine?cursor=not-a-link`, OFF)]);
  ok("TK3-4 fail (review I3): a forged page link (year 0, a negative year, junk) is 422, never 500", bad.every((r) => r.status === 422), bad.map((r) => r.status));
  ok("TK3-4 fail (AG-13-67): another officer's My Tasks does not list it, and reading it is 404", off2Mine.status === 200 && !ids(off2Mine).includes(hiddenTask) && off2Get.status === 404, { off2: ids(off2Mine).includes(hiddenTask), get: off2Get.status });

  // ---------------------------------------------------------------- TK3-5 bulk is all or nothing, firm-checked (AG-13-6)
  const b1 = await task({ title: "Bulk one", assignee: OFF }), b2 = await task({ title: "Bulk two", assignee: OFF }), other = await task({ firm: FB, title: "Other firm", assignee: SOLO, by: `staff:${SOLO}` });
  const mixed = await call("POST", "/api/platform/tasks/bulk", OWNER, { action: "reprioritise", ids: [b1, b2, other], priority: "URGENT" });
  const after1 = await q<{ priority: string; version: number }>("select priority, version from plat_task where id = any($1::uuid[]) order by id", [[b1, b2, other]]);
  ok("TK3-5 fail (AG-13-6): bulk with one id of another firm is refused whole (404, the other firm's id not named as theirs) and nothing changes",
    mixed.status === 404 && after1.every((r) => r.priority === "MEDIUM" && r.version === 1), { mixed: mixed.body, after1 });
  const good = await call("POST", "/api/platform/tasks/bulk", OWNER, { action: "reprioritise", ids: [b1, b2], priority: "URGENT" });
  const lines = await q("select 1 from audit_event where entity = 'plat_task' and action = 'plat.task.bulk.reprioritise' and entity_key = any($1::text[])", [[b1, b2]]);
  ok("TK3-5 pass (AG-13-6, BR-14): the same bulk on the firm's own two tasks changes both (200, changed 2), one audit line per task", good.status === 200 && good.body.changed === 2 && lines.length === 2, { good: good.body, lines: lines.length });

  // ---------------------------------------------------------------- TK3-6 at most 200 ids
  const many = (k: number) => Array.from({ length: k }, () => randomUUID());
  const ids201 = await call("POST", "/api/platform/tasks/bulk", OWNER, { action: "complete", ids: many(201) }), ids200 = await call("POST", "/api/platform/tasks/bulk", OWNER, { action: "complete", ids: many(200) });
  ok("TK3-6 fail: 201 ids → 400 \"Choose up to 200 tasks at a time.\"", ids201.status === 400 && ids201.body.detail === "Choose up to 200 tasks at a time.", ids201);
  ok("TK3-6 pass: 200 ids are read (here none exists: 404 nothing changed, not 400)", ids200.status === 404, ids200.status);

  // ---------------------------------------------------------------- TK3-7 10,000 tasks: the first page (index, < 300 ms)
  const BIG = await person("busy", "CASE_OFFICER");
  // 10,000 tasks in the firm: 2,500 for the busy officer (over 2,000 open: the record filter's read limit), the rest spread over colleagues and Unassigned; due times at
  // minute precision, as the service writes them (dueInstant), every 70 sharing a minute, so the officer's 6 open tasks in each minute straddle page edges (the cursor's id tie-break).
  const crowd = [OWNER, OFF, OFF2, CM, BIG];
  await q(`insert into plat_task (firm_id, host_type, title, assignee_staff_id, assigned_by, due_at, due_zone, status, completed_at, completed_by, created_by)
    select $1, 'firm', 'Sample task ' || g, a, case when a is null then null else 'staff:' || $3 end, date_trunc('minute', now()) + ((g / 70) || ' minutes')::interval, 'America/Toronto',
      case when g % 7 = 0 then 'COMPLETED' else 'OPEN' end, case when g % 7 = 0 then now() end, case when g % 7 = 0 then 'staff:' || $3 end, 'staff:' || $3
    from generate_series(1, 10000) g, lateral (select case when g % 4 = 0 then $2::uuid when g % 10 = 1 then null else ($4::uuid[])[1 + g % 4] end as a) x`, [FA, BIG, OWNER, crowd.slice(0, 4)]);
  await q("analyze plat_task");
  const OPEN_BIG = Number((await q<{ n: string }>("select count(*) as n from plat_task where assignee_staff_id = $1 and status = 'OPEN'", [BIG]))[0]!.n);
  await call("GET", "/api/platform/tasks/mine", BIG);   // warm
  const times: number[] = []; let first = { status: 0, body: {} as Body };
  for (let i = 0; i < 3; i++) { const t0 = performance.now(); first = await call("GET", "/api/platform/tasks/mine?limit=50", BIG); times.push(performance.now() - t0); }
  const ms = [...times].sort((x, y) => x - y)[1]!;
  const plan = (await q<{ "QUERY PLAN": string }>(`explain select * from plat_task where firm_id = $1 and assignee_staff_id = $2 and archived_at is null and status in ('OPEN', 'IN_PROGRESS') order by due_at asc nulls last, id asc limit 51`, [FA, BIG])).map((r) => r["QUERY PLAN"]).join("\n");
  ok("TK3-7 pass: with 10,000 tasks in the firm (2,500 for one officer, 2,143 of them open), My Tasks' first page answers 200 with 50 items and a next link in under 300 ms (median of 3), and EXPLAIN uses the assignee index",
    first.status === 200 && first.body.items?.length === 50 && !!first.body.next && first.body.total === OPEN_BIG && ms < 300 && plan.includes("plat_task_firm_id_assignee_staff_id_status_due_at_idx"), { ms, total: first.body.total, plan });
  const second = await call("GET", `/api/platform/tasks/mine?limit=50&cursor=${first.body.next}`, BIG);
  const soloMine = await call("GET", "/api/platform/tasks/mine", SOLO);
  ok("TK3-7 fail: the next page shares no task with the first, and another firm's person sees none of the 10,000",
    second.status === 200 && !ids(second).some((i) => ids(first).includes(i)) && second.body.items?.length === 50 && (soloMine.body.items ?? []).every((i) => i.title === "Other firm"), { second: second.status, solo: soloMine.body.total });
  // Every open task of the officer's, read page by page, is read once (the keyset through shared minutes), with and
  // without a record filter (break r2 M1: past 2,000 matches the filtered list must still reach every task).
  const readAll = async (extra: string) => {
    const seen = new Set<string>(); let cur: string | null | undefined = undefined, pages = 0, firstPage: { body: Body } | null = null;
    do { const p = await call("GET", `/api/platform/tasks/mine?limit=100${extra}${cur ? `&cursor=${cur}` : ""}`, BIG); firstPage ??= p; ids(p).forEach((i) => seen.add(i)); cur = p.body.next; pages++; } while (cur && pages < 40);
    return { seen: seen.size, pages, first: firstPage!.body };
  };
  const plainAll = await readAll(""), filteredAll = await readAll("&hostType=firm");
  ok(`TK3-7 pass (keyset): reading all pages gives each of the ${OPEN_BIG} open tasks once, with and without the record filter`, OPEN_BIG > 2000 && plainAll.seen === OPEN_BIG && plainAll.pages === Math.ceil(OPEN_BIG / 100) && filteredAll.seen === OPEN_BIG, { OPEN_BIG, plainAll, filteredAll: { seen: filteredAll.seen, pages: filteredAll.pages } });
  ok("TK3-7 fail (break r2 M1, review r2 nit): past 2,000 matches the filtered total says it is at least 2,000 (totalCapped), never a silent 2,000", filteredAll.first.total === 2000 && filteredAll.first.totalCapped === true, filteredAll.first.total);
  await q("delete from plat_task where title like 'Sample task %'");

  // ---------------------------------------------------------------- TK3-8 Unassigned: lead tasks left out, prospect tasks in (AG-13-62)
  const [fp] = await rep("insert into fo_person (id, firm_id, given_names, family_name, created_by, updated_at) values (gen_random_uuid(), $1, 'Rhea', 'Sample', 'seed:tk3', now()) returning id", [FA]);
  const [st] = await rep("insert into fo_stage (id, firm_id, pipeline, key, label, sort_order, kind) values (gen_random_uuid(), $1, 'INDIVIDUAL', 'TK3_PROPOSAL', 'Proposal sent', 90, 'ACTIVE') returning id", [FA]);
  const [pr] = await rep("insert into fo_prospect (id, firm_id, number, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at) values (gen_random_uuid(), $1, 'P-77001', gen_random_uuid(), 'INDIVIDUAL', $2, $3, $3, $4, 'seed:tk3', now()) returning id", [FA, st.id, fp.id, OWNER]);
  const prospectT = await task({ title: "Send the proposal", host: "fo_person", hostId: fp.id, ctx: "PROSPECT", ctxId: pr.id });
  const leadT = await task({ title: "Call the new lead", ctx: "LEAD", ctxId: randomUUID() }), plain = await task({ title: "Order business cards" });
  const un = await call("GET", "/api/platform/tasks/unassigned?limit=100", OWNER);
  ok("TK3-8 pass (AG-13-62): an unassigned firm task and an unassigned prospect task (named after the person) are in Unassigned",
    ids(un).includes(plain) && un.body.items?.find((i) => i.id === prospectT)?.host !== undefined && String((un.body.items?.find((i) => i.id === prospectT)?.host as { label?: string } | undefined)?.label).startsWith("Rhea Sample"), un.body.items?.map((i) => [i.title, i.host]));
  ok("TK3-8 fail (AG-13-62): an unassigned lead task is not (it belongs to Unassigned leads)", !ids(un).includes(leadT), ids(un));

  // ---------------------------------------------------------------- TK3-9 the badge (P-806 (2), BR-12)
  const noOfficer = await kase();
  const cmBadge = await call("GET", "/api/platform/tasks/badge", CM), offBadge = await call("GET", "/api/platform/tasks/badge", OFF);
  ok("TK3-9 pass (P-806 (2)): a Case Manager's badge names both numbers: unassigned tasks and unassigned cases (cases with no officer)",
    cmBadge.status === 200 && typeof cmBadge.body.tasks === "number" && cmBadge.body.tasks >= 1 && typeof cmBadge.body.cases === "number" && cmBadge.body.cases >= 2, { cmBadge: cmBadge.body, noOfficer });
  ok("TK3-9 fail (P-806 (2)): a Case Officer (no :assign) has no count: both null", offBadge.status === 200 && offBadge.body.tasks === null && offBadge.body.cases === null, offBadge.body);

  // ---------------------------------------------------------------- TK3-10 Home (AG-11-115, BR-11) and bulk's own refusals
  const HOME = await person("home", "CASE_OFFICER"), homeCtx = await ctx(HOME), clock = "2026-11-20T15:00:00Z";   // Friday 10:00 Toronto
  const h = { urgentLater: await task({ assignee: HOME, title: "Urgent at 16:00", priority: "URGENT", due: "2026-11-20T21:00:00Z" }), noon: await task({ assignee: HOME, title: "Noon", due: "2026-11-20T17:00:00Z" }),
    overdue: await task({ assignee: HOME, title: "Yesterday", due: "2026-11-19T17:00:00Z" }), tomorrow: await task({ assignee: HOME, title: "Tomorrow", due: "2026-11-21T17:00:00Z" }), done: await task({ assignee: HOME, title: "Done", due: "2026-11-20T16:00:00Z", status: "COMPLETED" }) };
  const home = await at(clock).home(homeCtx);
  ok("TK3-10 pass (BR-11): Home lists my open tasks due by the end of today: overdue and urgent first (oldest due first), then by due time; total 3",
    JSON.stringify(home.items.map((i) => i.id)) === JSON.stringify([h.overdue, h.urgentLater, h.noon]) && home.total === 3, home.items.map((i) => i.title));
  ok("TK3-10 fail (BR-11): tomorrow's task and a done task are not on Home", !home.items.some((i) => i.id === h.tomorrow || i.id === h.done));
  const offBulk = await call("POST", "/api/platform/tasks/bulk", OFF, { action: "complete", ids: [b1] }), openArchive = await call("POST", "/api/platform/tasks/bulk", OWNER, { action: "archive", ids: [b1] });
  const doneArchive = await call("POST", "/api/platform/tasks/bulk", OWNER, { action: "archive", ids: [h.done] });
  ok("TK3-10 fail (AG-13-6): bulk without agent/task:bulk is 403; archiving an open task is 409, nothing changed", offBulk.status === 403 && openArchive.status === 409, { offBulk: offBulk.status, openArchive: openArchive.body });
  ok("TK3-10 pass (AG-13-6: bulk delete is soft-archive): a done task is archived (200); it leaves every list and stays in the table",
    doneArchive.status === 200 && (await q<{ archived_at: Date | null }>("select archived_at from plat_task where id = $1", [h.done]))[0]!.archived_at !== null, doneArchive.body);
  const resched = await call("POST", "/api/platform/tasks/bulk", OWNER, { action: "reschedule", ids: [b1], due: { date: "2026-12-07", time: "09:00" } });
  const [rb] = await q<{ due_at: Date; due_zone: string }>("select due_at, due_zone from plat_task where id = $1", [b1]);
  const again = await call("POST", "/api/platform/tasks/bulk", OWNER, { action: "reschedule", ids: [b1], due: { date: "2026-12-07", time: "09:00" } });
  ok("TK3-10 fail (break m4): rescheduling to the same due time changes nothing (changed 0, no new audit line)", again.status === 200 && again.body.changed === 0
    && (await q("select 1 from audit_event where entity_key = $1 and action = 'plat.task.bulk.reschedule'", [b1])).length === 1, again.body);
  ok("TK3-10 pass (BR-2): bulk \"Due date…\" sets the date in the task's own zone (09:00 Toronto = 14:00Z)", resched.status === 200 && rb!.due_at.toISOString() === "2026-12-07T14:00:00.000Z" && rb!.due_zone === "America/Toronto", { resched: resched.body, rb });
} catch (e) {
  ok("TK3: the check itself ran to the end", false, String((e as Error)?.stack ?? e));
} finally {
  await app?.close().catch(() => undefined);
  await sql.end().catch(() => undefined);
  await db.$disconnect().catch(() => undefined);
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
