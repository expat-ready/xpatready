// AG11-DEACT (R1.75; AG-11-45, AG-11-46; P-967): no task, reminder or notice ever goes to a deactivated or suspended
// person, and a task an automation makes for one is created Unassigned. The two doors every module uses: NotificationPort's
// real adapter (platform/notifications/store.ts: the person's status read in the send's transaction, the skip recorded as
// `notification_skipped` with its reason) and the task create path (platform/tasks/service.ts, `automation`). A pass and a
// fail for each Done when line: D1 deactivated officer's deadline reminder; D2 suspended; D3 automation task Unassigned and
// listed (Unassigned and the badge, through the routes); D4 a role target "Owner" after the Owner changes; D5 an active
// person still gets theirs. One scratch database (every migration, PF-3's Sample firms), dropped at the end. Sample people
// only; no browser, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_ag11_deact.ts
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import pg from "pg";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_ag11d_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;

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
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
const { JsonLog, useLog } = await import("../api/src/platform/observability/log.ts");
const { PrismaNotificationPrefs } = await import("../api/src/platform/settings/notifications/prefs.ts");
const { PrismaNotificationPort, currentHolders } = await import("../api/src/platform/notifications/store.ts");
const { NOTIFICATION_KIND } = await import("../ports/notifications.ts");
type NotificationKind = import("../ports/notifications.ts").NotificationKind;
type Feat = { controllers?: unknown[]; providers?: unknown[] };
const feature = async (f: string) => (await import(`../api/src/features/${f}.ts`)).default as Feat;

const lines: Record<string, unknown>[] = [];
useLog(new JsonLog((l) => { try { lines.push(JSON.parse(l) as Record<string, unknown>); } catch { /* not a JSON line */ } }));
const skips = () => lines.filter((l) => l.event === "notification_skipped");

const db = new Db();
const sql = new pg.Pool({ connectionString: URL, max: 2 });   // the owner: sees every firm's rows (the checks' own reads)
const q = async <T = Record<string, unknown>>(text: string, v: unknown[] = []) => (await sql.query(text, v)).rows as T[];
const rowsOf = async (staffId: string) => (await q<{ n: string }>("select count(*)::text as n from msg_notification where staff_id = $1", [staffId]))[0]!.n;
let app: { close(): Promise<void> } | undefined;
type Body = { items?: { id: string }[]; tasks?: number | null; assignee?: unknown; status?: number; detail?: string };

try {
  await seedSampleFirms(db);
  const FA = (await db.platformFirm.findUniqueOrThrow({ where: { key: "sample-firm" } })).id;
  const staffOf = async (actorId: string) => (await db.platformStaff.findUniqueOrThrow({ where: { actorId } })).id;
  const OWNER = await staffOf("user-R");
  const person = async (key: string, role: string, status = "ACTIVE") => {
    const [p] = await q<{ id: string }>("insert into platform_staff (id, firm_id, email, display_name, actor_id, status, updated_at) values (gen_random_uuid(), $1, $2, $3, $4, $5, now()) returning id", [FA, `${key}@ag11d.example.com`, `Sample ${key}`, `ag11d-${key}`, status]);
    await q("insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), $1, $2, $3, 'seed:ag11d')", [FA, p!.id, role]);
    return p!.id;
  };
  const GONE = await person("deactivated", "CASE_OFFICER", "DEACTIVATED"), SUSP = await person("suspended", "CASE_OFFICER", "SUSPENDED"), LIVE = await person("active", "CASE_OFFICER");
  const port = new PrismaNotificationPort((tx) => new PrismaNotificationPrefs(tx as never));
  const tell = (staffId: string, kind: NotificationKind = NOTIFICATION_KIND.CASE_STAGE_DEADLINE) =>
    withFirm(FA, () => db.$transaction((tx) => port.send(tx, { staffId }, kind, { kind: "case-stage", id: randomUUID() })));

  // ---------------------------------------------------------------- D1 a deadline reminder for a deactivated officer
  // The reminder job (case-deadlines/reminders.ts) hands every case-team recipient to this adapter (pf18n DW6); its own
  // recipient read does not filter by status, so the check is here, at the port.
  const before1 = skips().length;
  const r1 = await tell(GONE);
  const s1 = skips().slice(before1);
  ok("D1 pass (AG-11-45): the notice a deadline reminder sends (CASE_STAGE_DEADLINE, through the port the reminder job calls) for a deactivated officer writes nothing and records \"skipped: deactivated\" (an info line, reason and kind only)",
    (await rowsOf(GONE)) === "0" && r1.sent === false && r1.skipped === "deactivated" && s1.length === 1 && s1[0]!.reason === "deactivated" && s1[0]!.level === "info" && s1[0]!.kind === NOTIFICATION_KIND.CASE_STAGE_DEADLINE, { r1, s1 });
  ok("D1 fail (no id in the record): the skip line names no staff or item id", !JSON.stringify(s1).includes(GONE), s1);

  // ---------------------------------------------------------------- D2 the same for a suspended one
  const before2 = skips().length;
  const r2 = await tell(SUSP, NOTIFICATION_KIND.CASE_MILESTONE_DEADLINE);
  const s2 = skips().slice(before2);
  ok("D2 pass (AG-11-45): the notice a step reminder sends (CASE_MILESTONE_DEADLINE, the same port) for a suspended officer writes nothing and records \"skipped: suspended\"",
    (await rowsOf(SUSP)) === "0" && r2.sent === false && r2.skipped === "suspended" && s2.length === 1 && s2[0]!.reason === "suspended", { r2, s2 });
  // Reinstated (ACTIVE again), the same person gets the next one: the check reads the status at send time, not a list kept earlier.
  await q("update platform_staff set status = 'ACTIVE' where id = $1", [SUSP]);
  const r2b = await tell(SUSP, NOTIFICATION_KIND.CASE_MILESTONE_DEADLINE);
  ok("D2 fail (read when it runs): once reinstated the same person gets the next reminder", r2b.sent === true && (await rowsOf(SUSP)) === "1", r2b);
  await q("update platform_staff set status = 'SUSPENDED' where id = $1", [SUSP]);

  // ---------------------------------------------------------------- D3 an automation task for a suspended assignee
  const local = new LocalIdentity("ag11d-check-signing-key-0123456789abcdef", () => Date.now());
  const feats = await Promise.all(["platform-firm-walls", "platform-settings-personal", "platform-tasks"].map(feature));
  class AppModule {}
  Module({ controllers: feats.flatMap((f) => f.controllers ?? []) as never[], providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, PlatformClock, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, ...feats.flatMap((f) => f.providers ?? [])] as never[] })(AppModule);
  const nest = await NestFactory.create(AppModule, { logger: false });
  await nest.listen(0, "127.0.0.1"); app = nest as never;
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as AddressInfo).port}`;
  const call = async (path: string, who: string) => {
    const r = await fetch(`${base}${path}`, { headers: { authorization: `Bearer ${local.issue(who, { authTimeMs: Date.now() - 60_000, secondStep: true })}` } });
    return { status: r.status, body: (await r.json()) as Body };
  };
  const ctx = async (staffId: string) => {
    const keys = (await q<{ k: string }>("select distinct p.permission_key as k from platform_role_grant g join platform_role_permission p on p.role = g.role where g.staff_id = $1 and g.ended_at is null", [staffId])).map((r) => r.k);
    return { firmId: FA, staffId, keys } as never;
  };
  const tellSpy = new PrismaNotificationPort((tx) => new PrismaNotificationPrefs(tx as never));
  const sentTo: string[] = [];
  const spy = { notify: async (tx: never, r: { staffId: string }, k: never, i: never) => { sentTo.push(r.staffId); await tellSpy.notify(tx, r, k, i); } };
  const tasks = new Tasks({ db, audit: auditEvent, hosts: nest.get(TaskHosts), offices: { zoneFor: async () => "America/Toronto", officeOfStaff: async () => null } as never, notify: spy as never });
  const ownerCtx = await ctx(OWNER);
  const badge0 = (await call("/api/platform/tasks/badge", OWNER)).body.tasks ?? 0;
  const auto = await withFirm(FA, () => tasks.create(ownerCtx, { host: { type: "firm" }, title: "Sample automation task", assigneeStaffId: SUSP }, undefined, { automation: true }));
  const [row] = await q<{ a: string | null; by: string | null }>("select assignee_staff_id::text as a, assigned_by as by from plat_task where id = $1", [auto.id]);
  const un = await call("/api/platform/tasks/unassigned", OWNER), badge1 = (await call("/api/platform/tasks/badge", OWNER)).body.tasks ?? 0;
  ok("D3 pass (AG-11-46): an automation task for a suspended assignee is created Unassigned, listed in Unassigned and counted in the badge, with no notice to anyone",
    row?.a === null && row?.by === null && auto.assignee === null && (un.body.items ?? []).some((i) => i.id === auto.id) && badge1 === badge0 + 1 && sentTo.length === 0, { row, un: un.status, badge0, badge1, sentTo });
  const autoGone = await withFirm(FA, () => tasks.create(ownerCtx, { host: { type: "firm" }, title: "Sample automation task 2", assigneeStaffId: GONE }, undefined, { automation: true }));
  ok("D3 pass (AG-11-46): the same for a deactivated assignee", autoGone.assignee === null, autoGone.assignee);
  let refused = 0;
  try { await withFirm(FA, () => tasks.create(ownerCtx, { host: { type: "firm" }, title: "Sample chosen task", assigneeStaffId: SUSP })); } catch (e) { refused = (e as { getStatus?: () => number }).getStatus?.() ?? -1; }
  ok("D3 fail (BR-19 kept): a person choosing a suspended assignee is still refused 422, not silently unassigned", refused === 422, refused);
  const liveTask = await withFirm(FA, () => tasks.create(ownerCtx, { host: { type: "firm" }, title: "Sample automation task 3", assigneeStaffId: LIVE }, undefined, { automation: true }));
  ok("D3 fail (only the inactive): an automation task for an active person is assigned to them and they are told", (liveTask.assignee as { id: string } | null)?.id === LIVE && sentTo.includes(LIVE), { a: liveTask.assignee, sentTo });

  // ---------------------------------------------------------------- D4 a role target "Owner" after the Owner changes
  const owners0 = await withFirm(FA, () => currentHolders(db, FA, "OWNER"));
  const NEW_OWNER = await person("new-owner", "OWNER");
  await q("update platform_role_grant set ended_at = now(), ended_by = 'seed:ag11d' where staff_id = $1 and role = 'OWNER' and ended_at is null", [OWNER]);
  const owners1 = await withFirm(FA, () => currentHolders(db, FA, "OWNER"));
  const ownerItem = randomUUID();
  await withFirm(FA, () => db.$transaction(async (tx) => { for (const o of owners1) await port.notify(tx, { staffId: o }, NOTIFICATION_KIND.FILES_SCANNER_DOWN, { kind: "firm", id: ownerItem }); }));
  const got = await q<{ s: string }>("select staff_id::text as s from msg_notification where item_id = $1", [ownerItem]);
  ok("D4 pass (AG-11-45): a role target \"Owner\" resolved when it runs reaches the new Owner", owners0.includes(OWNER) && owners1.includes(NEW_OWNER) && got.some((g) => g.s === NEW_OWNER), { owners0, owners1, got });
  ok("D4 fail: the former Owner is no longer a holder and gets nothing", !owners1.includes(OWNER) && !got.some((g) => g.s === OWNER), { owners1, got });
  await q("update platform_staff set status = 'DEACTIVATED' where id = $1", [NEW_OWNER]);
  ok("D4 fail (an inactive holder is no holder): a deactivated Owner is not resolved", !(await withFirm(FA, () => currentHolders(db, FA, "OWNER"))).includes(NEW_OWNER));

  // ---------------------------------------------------------------- D5 an active person still gets theirs
  const before5 = skips().length;
  const r5 = await tell(LIVE);
  ok("D5 pass: an active officer's reminder is written, with no skip recorded", r5.sent === true && (await rowsOf(LIVE)) !== "0" && skips().length === before5, { r5 });
  ok("D5 fail: nothing was written for the deactivated or suspended people across the run", (await rowsOf(GONE)) === "0" && (await rowsOf(SUSP)) === "1", { gone: await rowsOf(GONE), susp: await rowsOf(SUSP) });
} catch (e) {
  fail++; console.log("FAIL  unexpected error —", e);
} finally {
  await app?.close(); await db.$disconnect(); await sql.end();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\nAG11-DEACT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
