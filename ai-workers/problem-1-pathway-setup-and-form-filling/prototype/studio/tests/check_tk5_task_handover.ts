// PF-29e (R1.75 part p3; shape screens/tk-tasks/shape-r175.md p3; concept r2.1 BR-13; AG-13-62, -63, -64, BR-19): a
// leaver's open tasks through the routes — `GET /api/platform/staff/:id/open-tasks` and the deactivate request's `tasks`
// choice, applied in the deactivation's transaction. A pass and a fail for each p3 line: 5 open + 2 done to B (TK5-2);
// "unassign" (TK5-3); a suspended or other-firm target refused (TK5-4); a suspended person's tasks stay (TK5-5); a failure
// midway moves none (TK5-6). One scratch database (every migration, PF-3's Sample firms), dropped at the end; the routes
// in a Nest app as the API server builds them. Sample people only; no browser, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_tk5_task_handover.ts
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import pg from "pg";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_tk5_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;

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
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
type Feat = { controllers?: unknown[]; providers?: unknown[] };
const feature = async (f: string) => (await import(`../api/src/features/${f}.ts`)).default as Feat;

const db = new Db();
const sql = new pg.Pool({ connectionString: URL, max: 2 });   // the owner: sees every firm's rows (the checks' own reads)
const q = async <T = Record<string, unknown>>(text: string, v: unknown[] = []) => (await sql.query(text, v)).rows as T[];
let app: { close(): Promise<void> } | undefined;
type Body = { count?: number; first?: { id: string; title: string }[]; hidden?: number; receivers?: { id: string }[]; tasksMoved?: number; status?: string | number; detail?: string; fields?: Record<string, string>; assignee?: { status: string; name: string } | null };

try {
  await seedSampleFirms(db);
  const firm = async (key: string) => (await db.platformFirm.findUniqueOrThrow({ where: { key } })).id;
  const FA = await firm("sample-firm"), FB = await firm("sample-solo");
  const staffOf = async (actorId: string) => (await db.platformStaff.findUniqueOrThrow({ where: { actorId } })).id;
  const [OWNER, OFF, SOLO] = [await staffOf("user-R"), await staffOf("user-O"), await staffOf("user-S")];
  const person = async (key: string, role: string, status = "ACTIVE") => {
    const [p] = await q<{ id: string }>("insert into platform_staff (id, firm_id, email, display_name, actor_id, status, updated_at) values (gen_random_uuid(), $1, $2, $3, $4, $5, now()) returning id", [FA, `${key}@tk5.example.com`, `Sample ${key}`, `tk5-${key}`, status]);
    await q("insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), $1, $2, $3, 'seed:tk5')", [FA, p!.id, role]);
    return p!.id;
  };
  const B = await person("receiver", "CASE_MANAGER"), SUSP = await person("suspended", "CASE_OFFICER", "SUSPENDED");
  const task = async (assignee: string, status = "OPEN", title = "Sample task") => {
    const [r] = await q<{ id: string }>(`insert into plat_task (firm_id, host_type, title, assignee_staff_id, assigned_by, priority, status, completed_at, completed_by, cancel_reason, created_by)
      values ($1, 'firm', $2, $3, $4, 'MEDIUM', $5, $6, $7, $8, $4) returning id`,
    [FA, title, assignee, `staff:${OWNER}`, status, status === "COMPLETED" ? new Date() : null, status === "COMPLETED" ? `staff:${OWNER}` : null, status === "CANCELLED" ? "Not needed" : null]);
    return r!.id;
  };
  /** A leaver with 5 open tasks (one In progress) and 2 done (one completed, one cancelled). */
  const leaver = async (key: string, titles: string[] = []) => {
    const id = await person(key, "CASE_OFFICER");
    const open = [];
    for (let i = 0; i < 5; i++) open.push(await task(id, i === 1 ? "IN_PROGRESS" : "OPEN", titles[i] ?? `Open ${i + 1} of ${key}`));
    return { id, open, done: [await task(id, "COMPLETED"), await task(id, "CANCELLED")] };
  };
  const owners = async (ids: string[]) => (await q<{ a: string | null }>("select assignee_staff_id::text as a from plat_task where id = any($1::uuid[]) order by created_at, id", [ids])).map((r) => r.a);
  const statusOf = async (id: string) => (await q<{ s: string }>("select status::text as s from platform_staff where id = $1", [id]))[0]!.s;

  // ---------------------------------------------------------------- the app, as the API server builds it
  const local = new LocalIdentity("tk5-check-signing-key-0123456789abcdef", () => Date.now());
  const feats = await Promise.all(["platform-firm-walls", "platform-settings-personal", "platform-tasks"].map(feature));
  class AppModule {}
  Module({ controllers: [PlatformIdentityController, ...feats.flatMap((f) => f.controllers ?? [])] as never[], providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, PlatformClock, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, ...feats.flatMap((f) => f.providers ?? [])] as never[] })(AppModule);
  const nest = await NestFactory.create(AppModule, { logger: false });
  await nest.listen(0, "127.0.0.1"); app = nest as never;
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as AddressInfo).port}`;
  const call = async (method: string, path: string, who: string, body?: unknown) => {
    const r = await fetch(`${base}${path}`, { method, headers: { authorization: `Bearer ${local.issue(who, { authTimeMs: Date.now() - 60_000, secondStep: true })}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let b: Body; try { b = JSON.parse(t) as Body; } catch { b = { detail: t }; }
    return { status: r.status, body: b };
  };
  const deactivate = (id: string, tasks?: unknown) => call("POST", `/api/platform/staff/${id}/deactivate`, OWNER, { reason: "Left the firm (Sample)", ...(tasks !== undefined ? { tasks } : {}) });

  // ---------------------------------------------------------------- TK5-1 the read first (BR-13)
  const L1 = await leaver("leaver1");
  const read = await call("GET", `/api/platform/staff/${L1.id}/open-tasks`, OWNER);
  const rcv = (read.body.receivers ?? []).map((r) => r.id);
  ok("TK5-1 pass (BR-13): the Owner reads 5 open tasks, the first 5 listed, and B among who may receive them",
    read.status === 200 && read.body.count === 5 && read.body.first?.length === 5 && read.body.hidden === 0 && rcv.includes(B) && rcv.includes(OFF), read.body);
  const offRead = await call("GET", `/api/platform/staff/${L1.id}/open-tasks`, OFF), otherFirm = await call("GET", `/api/platform/staff/${SOLO}/open-tasks`, OWNER);
  ok("TK5-1 fail: the leaver, a suspended person and another firm's person are not offered; a Case Officer (no staff:manage) gets 403; another firm's person is 404",
    !rcv.includes(L1.id) && !rcv.includes(SUSP) && !rcv.includes(SOLO) && offRead.status === 403 && otherFirm.status === 404, { rcv, off: offRead.status, other: otherFirm.status });

  // ---------------------------------------------------------------- TK5-2 5 open + 2 done to B (AG-13-63)
  const d1 = await deactivate(L1.id, { to: B });
  const lines = await q("select 1 from audit_event where action = 'plat.task.handover' and entity_key = any($1::text[])", [L1.open]);
  ok("TK5-2 pass (AG-13-63): \"Reassign and deactivate\" to B → 200, 5 moved, each open task now B's, one audit line per task",
    d1.status === 200 && d1.body.tasksMoved === 5 && (await owners(L1.open)).every((a) => a === B) && lines.length === 5 && (await statusOf(L1.id)) === "DEACTIVATED", { d1: d1.body, lines: lines.length });
  ok("TK5-2 fail: the completed and the cancelled task keep the old owner", (await owners(L1.done)).every((a) => a === L1.id), await owners(L1.done));

  // ---------------------------------------------------------------- TK5-3 unassign, and no choice
  const L2 = await leaver("leaver2");
  const d2 = await deactivate(L2.id, "unassign");
  ok("TK5-3 pass (AG-13-63 Skip): \"unassign\" → 5 Unassigned, the 2 done keep their owner",
    d2.status === 200 && d2.body.tasksMoved === 5 && (await owners(L2.open)).every((a) => a === null) && (await owners(L2.done)).every((a) => a === L2.id), d2.body);
  const L3 = await leaver("leaver3");
  const d3 = await deactivate(L3.id), shown = await call("GET", `/api/platform/tasks/${L3.open[0]}`, OWNER);
  ok("TK5-3 fail: with no choice nothing moves; the task names its owner as deactivated (\"(Inactive) <name>\")",
    d3.status === 200 && d3.body.tasksMoved === 0 && (await owners(L3.open)).every((a) => a === L3.id) && shown.body.assignee?.status === "DEACTIVATED", { d3: d3.body, assignee: shown.body.assignee });

  // ---------------------------------------------------------------- TK5-4 suspended, other-firm, self and malformed targets refused
  const L4 = await leaver("leaver4");
  const toSusp = await deactivate(L4.id, { to: SUSP }), toOther = await deactivate(L4.id, { to: SOLO }), toSelf = await deactivate(L4.id, { to: L4.id }), bad = await deactivate(L4.id, { to: B, also: 1 });
  const still = (await statusOf(L4.id)) === "ACTIVE" && (await owners(L4.open)).every((a) => a === L4.id);
  ok("TK5-4 pass (BR-19): a suspended target → 422 on `tasks`, another firm's → 422, the leaver themself → 422, an unknown field → 422; the person is still active and nothing moved",
    [toSusp, toOther, toSelf, bad].every((r) => r.status === 422 && !!r.body.fields?.tasks) && still, { susp: toSusp.body, other: toOther.body, self: toSelf.status, bad: bad.status });
  const fine = await deactivate(L4.id, { to: OFF });
  ok("TK5-4 fail: the same person to an active colleague goes through (200, 5 moved)", fine.status === 200 && fine.body.tasksMoved === 5 && (await owners(L4.open)).every((a) => a === OFF), fine.body);

  // ---------------------------------------------------------------- TK5-5 a suspended person's tasks stay (AG-13-64)
  const suspOpen = [await task(SUSP), await task(SUSP)];
  const deact = await deactivate(B, { to: OFF });   // someone else leaves meanwhile: the suspended person's tasks are not theirs to move
  const suspView = await call("GET", `/api/platform/tasks/${suspOpen[0]}`, OWNER);
  ok("TK5-5 pass (AG-13-64): a suspended person's open tasks stay with them, shown as Suspended",
    deact.status === 200 && (await owners(suspOpen)).every((a) => a === SUSP) && suspView.body.assignee?.status === "SUSPENDED", { deact: deact.body, assignee: suspView.body.assignee });
  ok("TK5-5 fail: B's own 5 (from TK5-2) did move on B's deactivation", deact.body.tasksMoved === 5 && (await owners(L1.open)).every((a) => a === OFF), deact.body);

  // ---------------------------------------------------------------- TK5-6 a failure midway moves none (one transaction)
  const L5 = await leaver("leaver5", ["One", "Two", "Boom", "Four", "Five"]);
  // The moves are one statement (#4745 review), so the failure is put on the third task's audit line, after every task moved.
  await q(`create function tk5_boom() returns trigger language plpgsql as $$ begin if new.entity_key = '${L5.open[2]}' and new.action = 'plat.task.handover' then raise exception 'tk5: refused midway'; end if; return new; end $$`);
  await q("create trigger tk5_boom before insert on audit_event for each row execute function tk5_boom()");
  const midway = await deactivate(L5.id, { to: OFF });
  const none = (await owners(L5.open)).every((a) => a === L5.id) && (await statusOf(L5.id)) === "ACTIVE"
    && (await q("select 1 from audit_event where action = 'plat.task.handover' and entity_key = any($1::text[])", [L5.open])).length === 0;
  ok("TK5-6 pass (one transaction): the third task's audit line fails (all 5 already moved in the transaction) → an error, no task moved, no hand-over line, the person still active", midway.status >= 500 && none, { status: midway.status, owners: await owners(L5.open) });
  await q("drop trigger tk5_boom on audit_event");
  const retry = await deactivate(L5.id, { to: OFF });
  ok("TK5-6 fail: without the failure the same request moves all 5", retry.status === 200 && retry.body.tasksMoved === 5 && (await owners(L5.open)).every((a) => a === OFF), retry.body);
  void FB;
} catch (e) {
  ok("TK5: the check itself ran to the end", false, String((e as Error)?.stack ?? e));
} finally {
  await app?.close().catch(() => undefined);
  await sql.end().catch(() => undefined);
  await db.$disconnect().catch(() => undefined);
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
