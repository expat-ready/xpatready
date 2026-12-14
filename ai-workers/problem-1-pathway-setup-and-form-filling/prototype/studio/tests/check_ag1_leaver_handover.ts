// AG1-LEAVER (R1.75; AG-1-47..50, AG-4-53..55; AG01-8; P-967): when a person leaves, all their open work moves in one
// screen to an eligible colleague or to Unassigned, and they are never given work again. Through the routes as the API
// server builds them: `GET /api/platform/staff/:id/open-work` and the deactivate request's `work` (plus `POST …/hand-over`
// later). A pass and a fail for each Done when line of the row:
//   L1 2 leads, 3 cases and 3 future bookings to a licensed colleague free at 2 of the 3 times → leads and cases move,
//      2 bookings move, 1 "Needs a new host", none cancelled;
//   L2 a colleague without the case keys is not offered (list check), and a chosen one is refused;
//   L3 an unlicensed colleague: the lead representative goes to the default, else "Needs a lead representative";
//   L4 "skip": each item in Unassigned with "From <name>" (leads, tasks, cases), the booking "Needs a new host";
//   L5 a sole-host type offers no slots until a host is chosen;
//   L6 a round-robin rotation no longer includes the leaver, and one of the leaver alone is never emptied (break F1);
//   L9 the new host's own calendar, read fresh before the transaction (fresh-review I1);
//   L7 a forced failure in one module moves nothing and the person is still deactivated; a refused choice changes nothing.
// One scratch database (every migration, PF-3's Sample firms), dropped at the end; PF-0p's fake clock, jobs, mail and
// arrival for the booking service. Sample people only; no browser, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_ag1_leaver_handover.ts
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import pg from "pg";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_ag1l_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 900)}` : ""}`); };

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
const { Booking, BOOKING_PORTS, BookingPublicController } = await import("../api/src/front-office/booking/public.controller.ts");
const { CaseQueue, CaseQueueController } = await import("../api/src/case-queue.ts");
const { fakeWorkHandover, pendingTransaction, registerWorkHandover, unregisterWorkHandover, workHandovers } = await import("../ports/work-handover.ts");
const { runContract } = await import("../ports/contracts/contract.ts");
const { workHandoverPortContract } = await import("../ports/contracts/work-handover-port.contract.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
const { salesWorkHandover } = await import("../api/src/front-office/sales/work-handover.ts");
const { taskWorkHandover } = await import("../api/src/platform/tasks/handover.ts");
const { caseTeamWorkHandover } = await import("../api/src/team-handover.ts");
const { fakeArrival } = await import("../ports/arrival.ts");
const { fakeAudit } = await import("../ports/audit.ts");
const { FakeClock } = await import("../ports/clock.ts");
const { fakeJobs } = await import("../ports/jobs.ts");
const { fakeMail } = await import("../ports/mail.ts");
type Feat = { controllers?: unknown[]; providers?: unknown[] };
const feature = async (f: string) => (await import(`../api/src/features/${f}.ts`)).default as Feat;

const db = new Db();
const sql = new pg.Pool({ connectionString: URL, max: 2 });   // the owner: sees every firm's rows (the checks' own reads)
const q = async <T = Record<string, unknown>>(text: string, v: unknown[] = []) => (await sql.query(text, v)).rows as T[];
let app: { close(): Promise<void> } | undefined;
type Kind = { kind: string; count: number; first?: string[]; notes: string[] };
type Work = { to: string | null; moved: number; unassigned: number; needs: { kind: string; id: string; label: string; why: string }[]; failed?: string };
type Body = { kinds?: Kind[]; count?: number; receivers?: { id: string; name: string }[]; suggested?: { id: string; why: string } | null; status?: string | number; work?: Work;
  fields?: Record<string, string>; detail?: string; code?: string; items?: { id: string; handedFrom?: string }[] };

const HOUR = 3_600_000;
const now = new Date(Math.ceil((Date.now() + 2 * HOUR) / HOUR) * HOUR);   // the booking service's clock, on the hour
const clock = new FakeClock(now);
// Fresh-review I1: a stand-in calendar (busy blocks per staff id); every read is recorded with its `fresh` flag.
const calBlocks: { staff: string; from: Date; to: Date }[] = [], calReads: { fresh: boolean }[] = [];
const calendar = { d: {} as Record<string, unknown>,
  async busyFor(_db: unknown, _firm: string, ids: string[], from: Date, to: Date, opts: { fresh?: boolean } = {}) {
    calReads.push({ fresh: !!opts.fresh });
    return new Map(ids.map((id) => [id, calBlocks.filter((b) => b.staff === id && b.from < to && b.to > from).map((b) => ({ from: b.from, to: b.to }))]));
  } };
const bookingPorts = { calendar: calendar as never, audit: fakeAudit() as never, clock, jobs: fakeJobs(clock), mail: fakeMail({ clock }), arrival: fakeArrival(), publicBaseUrl: "http://localhost:4431", limits: { bookPerIp: 1000, bookPerFirm: 1000, slotsPerIp: 1000, tokenPerIp: 1000 } };

try {
  await seedSampleFirms(db);
  const FA = (await db.platformFirm.findUniqueOrThrow({ where: { key: "sample-firm" } })).id;
  const OWNER = (await db.platformStaff.findUniqueOrThrow({ where: { actorId: "user-R" } })).id;
  const W = (await q<{ id: string }>("select id from workspace limit 1"))[0]?.id ?? (await q<{ id: string }>("insert into workspace (id, key, label) values (gen_random_uuid(), 'ag1l', 'Sample workspace') returning id"))[0]!.id;
  await q("insert into fo_sales_setup (firm_id) values ($1) on conflict do nothing", [FA]);

  let n = 0;
  const person = async (key: string, role: string, licensed = false) => {
    const [p] = await q<{ id: string }>("insert into platform_staff (id, firm_id, email, display_name, actor_id, status, updated_at) values (gen_random_uuid(), $1, $2, $3, $4, 'ACTIVE', now()) returning id", [FA, `${key}@ag1l.example.com`, `Sample ${key}`, `ag1l-${key}`]);
    await q("insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), $1, $2, $3, 'seed:ag1l')", [FA, p!.id, role]);
    if (licensed) await q("insert into platform_staff_credential (id, firm_id, staff_id, representative_type, licensing_body, licence_number, updated_by, updated_at) values (gen_random_uuid(), $1, $2, 'RCIC', 'CICC', $3, 'seed:ag1l', now())", [FA, p!.id, `R70${(++n).toString().padStart(4, "0")}`]);
    return p!.id;
  };
  const lead = async (owner: string | null) => {
    const [p] = await q<{ id: string }>("insert into fo_person (firm_id, given_names, family_name, language, created_by, updated_at) values ($1, $2, 'Sample', 'en', 'seed:ag1l', now()) returning id", [FA, `Lead${++n}`]);
    return (await q<{ id: string }>("insert into fo_lead (firm_id, person_id, door, source, owner_staff_id, created_by, updated_at) values ($1, $2, 'MANUAL', 'Sample', $3, 'seed:ag1l', now()) returning id", [FA, p!.id, owner]))[0]!.id;
  };
  const caseWith = async (team: [string, "OFFICER" | "LEAD_REPRESENTATIVE"][], firm: { id: string; key: string } = { id: FA, key: "sample-firm" }) => {
    const c = await sql.connect();
    try {
      await c.query("set session_replication_role = replica");
      const k = ++n;
      const [fp] = (await c.query("insert into fo_person (firm_id, given_names, family_name, language, created_by, updated_at) values ($1, $2, 'Sample', 'en', 'seed:ag1l', now()) returning id", [firm.id, `Client${k}`])).rows as { id: string }[];
      const [cl] = (await c.query("insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values (gen_random_uuid(), $1, $6, $2, $3, $4, 'PERSON', $5, 'seed:ag1l') returning id", [W, firm.id, 9000 + k, `Client ${k} Sample`, fp!.id, firm.key])).rows as { id: string }[];
      const [cs] = (await c.query("insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, firm_key, firm_id, client_id) values (gen_random_uuid(), $1, gen_random_uuid(), 'user-P', 'user-O', $2, $5, $3, $4) returning id", [W, `C-2026-9${String(k).padStart(4, "0")}`, firm.id, cl!.id, firm.key])).rows as { id: string }[];
      for (const [who, role] of team) await c.query("insert into case_team_member (id, firm_id, workspace_id, case_id, user_id, role, assigned_by) values (gen_random_uuid(), $1, $2, $3, $4, $5, 'seed:ag1l')", [firm.id, W, cs!.id, who, role]);
      await c.query("set session_replication_role = origin");
      return cs!.id;
    } finally { c.release(); }
  };
  const caseId = async (staffId: string) => (await q<{ a: string }>("select coalesce(actor_id, id::text) as a from platform_staff where id = $1", [staffId]))[0]!.a;
  const team = async (cid: string) => q<{ user_id: string; role: string }>("select user_id, role from case_team_member where case_id = $1 and ended_at is null order by role, user_id", [cid]);
  const type = async (slug: string, hosts: string[]) => (await q<{ id: string }>("insert into fo_consultation_type (id, firm_id, slug, name, modes, host_staff_ids, minutes, updated_at) values (gen_random_uuid(), $1, $2, $3, '{PHONE}', $4::uuid[], 30, now()) returning id", [FA, slug, `Sample ${slug}`, hosts]))[0]!.id;
  const hoursAllWeek = async (staffId: string) => { for (let d = 0; d < 7; d++) await q("insert into fo_availability (id, firm_id, staff_id, weekday, start_minute, end_minute, time_zone) values (gen_random_uuid(), $1, $2, $3, 0, 1440, 'UTC')", [FA, staffId, d]); };
  const booking = async (t: string, host: string, at: Date) => (await q<{ id: string }>("insert into fo_booking (id, firm_id, type_id, staff_id, mode, starts_at, ends_at, visitor_time_zone, updated_at) values (gen_random_uuid(), $1, $2, $3, 'PHONE', $4, $5, 'UTC', now()) returning id", [FA, t, host, at, new Date(at.getTime() + 30 * 60_000)]))[0]!.id;
  const hostsOf = async (ids: string[]) => (await q<{ staff_id: string; status: string }>("select staff_id::text, status::text from fo_booking where id = any($1::uuid[]) order by starts_at", [ids]));
  const ownersOf = async (ids: string[]) => (await q<{ o: string | null }>("select owner_staff_id::text as o from fo_lead where id = any($1::uuid[]) order by id", [ids])).map((r) => r.o);
  const statusOf = async (id: string) => (await q<{ s: string }>("select status::text as s from platform_staff where id = $1", [id]))[0]!.s;
  const task = async (assignee: string, title: string) => (await q<{ id: string }>(`insert into plat_task (firm_id, host_type, title, assignee_staff_id, assigned_by, priority, status, created_by) values ($1, 'firm', $2, $3, $4, 'MEDIUM', 'OPEN', $4) returning id`, [FA, title, assignee, `staff:${OWNER}`]))[0]!.id;

  // ---------------------------------------------------------------- the app, as the API server builds it
  const local = new LocalIdentity("ag1l-check-signing-key-0123456789abcdef", () => Date.now());
  const feats = await Promise.all(["platform-firm-walls", "platform-settings-personal", "platform-notifications", "platform-tasks", "front-office-sales", "work-handover"].map(feature));
  class AppModule {}
  Module({ controllers: [PlatformIdentityController, CaseQueueController, BookingPublicController, ...feats.flatMap((f) => f.controllers ?? [])] as never[], providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, PlatformClock, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, CaseQueue, Booking, { provide: BOOKING_PORTS, useValue: bookingPorts }, ...feats.flatMap((f) => f.providers ?? [])] as never[] })(AppModule);
  const nest = await NestFactory.create(AppModule, { logger: false });
  await nest.listen(0, "127.0.0.1"); app = nest as never;
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as AddressInfo).port}`;
  const call = async (method: string, path: string, who: string, body?: unknown) => {
    const r = await fetch(`${base}${path}`, { method, headers: { authorization: `Bearer ${local.issue(who, { authTimeMs: Date.now() - 60_000, secondStep: true })}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let b: Body; try { b = JSON.parse(t) as Body; } catch { b = { detail: t }; }
    return { status: r.status, body: b };
  };
  const deactivate = (id: string, work?: unknown) => call("POST", `/api/platform/staff/${id}/deactivate`, OWNER, { reason: "Left the firm (Sample)", ...(work !== undefined ? { work } : {}) });

  // ---------------------------------------------------------------- L1 all to a licensed colleague, free at 2 of 3 times
  const L1 = await person("leaver1", "CASE_MANAGER", true), C = await person("colleague", "CASE_MANAGER", true), BF = await person("billing", "BILLING_FINANCE");
  const [l1a, l1b] = [await lead(L1), await lead(L1)];
  const [l1c, cC] = [await caseId(L1), await caseId(C)];
  const cases = [await caseWith([[l1c, "OFFICER"], [l1c, "LEAD_REPRESENTATIVE"], [cC, "OFFICER"]]), await caseWith([[l1c, "OFFICER"], [cC, "OFFICER"]]), await caseWith([[l1c, "OFFICER"]])];
  await hoursAllWeek(C);
  const shared = await type("shared-l1", [L1, C]), alone = await type("alone-l1", [L1]);
  const t1 = new Date(now.getTime() + 49 * HOUR), t2 = new Date(now.getTime() + 52 * HOUR), t3 = new Date(now.getTime() + 55 * HOUR);
  const b1 = [await booking(shared, L1, t1), await booking(shared, L1, t2), await booking(shared, L1, t3)];
  await booking(shared, C, t3);   // the colleague is busy at the third time
  const read1 = await call("GET", `/api/platform/staff/${L1}/open-work`, OWNER);
  const kinds = Object.fromEntries((read1.body.kinds ?? []).map((k) => [k.kind, k]));
  const rcv1 = (read1.body.receivers ?? []).map((r) => r.id);
  ok("L1 read pass (AG-1-48, AG01-8): one read lists 2 leads, 3 cases, 3 future bookings (with the sole-host type named), the colleague offered and suggested (on most of the leaver's cases)",
    read1.status === 200 && kinds.leads?.count === 2 && kinds.cases?.count === 3 && kinds.bookings?.count === 3 && (kinds.bookings?.notes ?? []).some((x) => x.includes("Only host: choose new host"))
      && rcv1.includes(C) && read1.body.suggested?.id === C && /already on 2 of/.test(read1.body.suggested?.why ?? ""), read1.body);
  const d1 = await deactivate(L1, { to: C });
  const w1 = d1.body.work;
  const hosts1 = await hostsOf(b1);
  ok("L1 pass (AG-1-48, AG-4-54): to the licensed colleague → leads and cases move, 2 bookings move to them, 1 stays and reads \"Needs a new host\", none cancelled",
    d1.status === 200 && (await statusOf(L1)) === "DEACTIVATED" && (await ownersOf([l1a, l1b])).every((o) => o === C)
      && (await Promise.all(cases.map(team))).every((t) => t.some((m) => m.user_id === cC && m.role === "OFFICER") && !t.some((m) => m.user_id === l1c))
      && (await team(cases[0]!)).some((m) => m.user_id === cC && m.role === "LEAD_REPRESENTATIVE")
      && hosts1[0]!.staff_id === C && hosts1[1]!.staff_id === C && hosts1[2]!.staff_id === L1 && hosts1.every((h) => h.status === "SCHEDULED" || h.status === "RESCHEDULED")
      && (w1?.needs ?? []).some((x) => x.id === b1[2] && x.why.startsWith("Needs a new host")), { d1: d1.body, hosts1 });
  // Review I2: the read and the answer name no record the reader may not open (leads and cases counted, never named;
  // a booking that stays says why in neutral words, never another booking's label).
  const why1 = (w1?.needs ?? []).find((x) => x.id === b1[2])?.why ?? "";
  ok("L1 privacy (review I2): open-work names no lead or case (counts only); the booking that stays reads \"Needs a new host: they have another booking then\"",
    (kinds.leads?.first ?? ["x"]).length === 0 && (kinds.cases?.first ?? ["x"]).length === 0 && why1 === "Needs a new host: they have another booking then", { leads: kinds.leads?.first, cases: kinds.cases?.first, why1 });
  ok("L1 fail: no case gets the colleague twice as officer, no booking is cancelled, and the sole-host type keeps its (inactive) host",
    (await Promise.all(cases.map(team))).every((t) => t.filter((m) => m.user_id === cC && m.role === "OFFICER").length === 1)
      && (await q("select 1 from fo_booking where id = any($1::uuid[]) and status = 'CANCELLED'", [b1])).length === 0
      && (await q<{ h: string[] }>("select host_staff_ids::text[] as h from fo_consultation_type where id = $1", [alone]))[0]!.h.join() === L1
      && (await q<{ h: string[] }>("select host_staff_ids::text[] as h from fo_consultation_type where id = $1", [shared]))[0]!.h.join() === C, w1);

  // ---------------------------------------------------------------- L2 the list offers only people whose keys cover it all
  // A second licensed Owner: the firm then has no single head, so no default lead representative until one is set (AG1-LICENCE).
  await person("second-owner", "OWNER", true);
  const L2 = await person("leaver2", "CASE_OFFICER"), U = await person("unlicensed", "CASE_OFFICER");
  const [l2c, cU] = [await caseId(L2), await caseId(U)];
  const case2 = await caseWith([[l2c, "OFFICER"], [l2c, "LEAD_REPRESENTATIVE"]]);
  const read2 = await call("GET", `/api/platform/staff/${L2}/open-work`, OWNER);
  const rcv2 = (read2.body.receivers ?? []).map((r) => r.id);
  ok("L2 pass (AG-1-49, list check): a colleague whose keys allow case work is offered", read2.status === 200 && rcv2.includes(U) && rcv2.includes(C), rcv2);
  ok("L2 fail (AG-1-49): a colleague without the case keys (Billing and finance) is not offered, nor the leaver", !rcv2.includes(BF) && !rcv2.includes(L2), rcv2);
  const refused2 = await deactivate(L2, { to: BF });
  ok("L2 fail (AG-1-49): choosing them anyway → 422 on work, nothing changed (still active, case team as before)",
    refused2.status === 422 && !!refused2.body.fields?.work && (await statusOf(L2)) === "ACTIVE" && (await team(case2)).length === 2, refused2.body);

  // ---------------------------------------------------------------- L3 an unlicensed colleague and the lead representative
  const d2 = await deactivate(L2, { to: U });
  const t2now = await team(case2);
  ok("L3 pass (AG-1-48, AG01-8): to an unlicensed colleague with no default lead representative → the officer slot moves, the lead representative stays and reads \"Needs a lead representative\"",
    d2.status === 200 && t2now.some((m) => m.user_id === cU && m.role === "OFFICER") && t2now.some((m) => m.user_id === l2c && m.role === "LEAD_REPRESENTATIVE")
      && (d2.body.work?.needs ?? []).some((x) => x.kind === "cases" && x.why === "Needs a lead representative"), { d2: d2.body, t2now });
  ok("L3 fail: the unlicensed colleague is never made lead representative", !t2now.some((m) => m.user_id === cU && m.role === "LEAD_REPRESENTATIVE"), t2now);
  {
    const { writeSetting, DEFAULT_LEAD_REPRESENTATIVE } = await import("../api/src/platform/settings.ts");
    const { withFirm } = await import("../api/src/platform/firm-scope.ts");
    await withFirm(FA, () => writeSetting(db as never, { firmId: FA, key: DEFAULT_LEAD_REPRESENTATIVE.key, value: C, by: "seed:ag1l", workspaceId: W }));
  }
  const L3 = await person("leaver3", "CASE_OFFICER"), l3c = await caseId(L3);
  const case3 = await caseWith([[l3c, "LEAD_REPRESENTATIVE"]]);
  const d3 = await deactivate(L3, { to: U });
  const t3now = await team(case3);
  ok("L3 pass (AG1-LICENCE default): with the firm's default lead representative set, an unlicensed colleague's hand-over makes the default the lead representative",
    d3.status === 200 && t3now.length === 1 && t3now[0]!.user_id === cC && t3now[0]!.role === "LEAD_REPRESENTATIVE", { d3: d3.body, t3now });

  // ---------------------------------------------------------------- L4 skip: Unassigned with "From <name>"
  const L4 = await person("leaver4", "CASE_OFFICER"), l4c = await caseId(L4);
  const l4lead = await lead(L4), l4task = await task(L4, "Sample follow-up"), case4 = await caseWith([[l4c, "OFFICER"]]);
  const sharedL4 = await type("shared-l4", [L4, C]);
  const b4 = await booking(sharedL4, L4, new Date(now.getTime() + 60 * HOUR));
  const d4 = await deactivate(L4, "skip");
  const [leadsU, tasksU, casesU] = await Promise.all([call("GET", "/api/front-office/leads?view=unassigned", OWNER), call("GET", "/api/platform/tasks/unassigned", OWNER), call("GET", "/api/platform/cases/unassigned", OWNER)]);
  const tag = (b: Body, id: string) => (Array.isArray(b) ? b as { id: string; handedFrom?: string }[] : b.items ?? []).find((i) => i.id === id)?.handedFrom;   // the leads list is an array
  ok("L4 pass (AG-1-50): skip → the lead, the task and the case are in their Unassigned lists, each \"From Sample leaver4\"; the booking stays scheduled and reads \"Needs a new host\"",
    d4.status === 200 && (await ownersOf([l4lead]))[0] === null && tag(leadsU.body, l4lead) === "Sample leaver4" && tag(tasksU.body, l4task) === "Sample leaver4" && tag(casesU.body, case4) === "Sample leaver4"
      && (await hostsOf([b4]))[0]!.status === "SCHEDULED" && (d4.body.work?.needs ?? []).some((x) => x.id === b4 && x.why === "Needs a new host"),
    { d4: d4.body.work, lead: tag(leadsU.body, l4lead), task: tag(tasksU.body, l4task), kase: tag(casesU.body, case4), s: [leadsU.status, tasksU.status, casesU.status] });
  const otherLead = await lead(null);
  const leadsU2 = await call("GET", "/api/front-office/leads?view=unassigned", OWNER);
  ok("L4 fail: an unowned lead no leaver handed over is listed with no \"From\" tag", leadsU2.status === 200 && Array.isArray(leadsU2.body) && (leadsU2.body as unknown as { id: string }[]).some((l) => l.id === otherLead) && tag(leadsU2.body, otherLead) === undefined, leadsU2.status);
  // Break F5: the tag lasts only while the hand-over is the task's latest change: given to someone and put back by hand, no tag.
  const ver = async () => ((await call("GET", `/api/platform/tasks/${l4task}`, OWNER)).body as unknown as { version: number }).version;
  // Break R2-2: an edit that does not change who has it (a priority) keeps the tag.
  const e1 = await call("PATCH", `/api/platform/tasks/${l4task}`, OWNER, { version: await ver(), priority: "HIGH" });
  const tasksU4 = await call("GET", "/api/platform/tasks/unassigned", OWNER);
  ok("L4 pass (break R2-2): a skipped task edited (priority) without a new owner keeps \"From <name>\"", e1.status === 200 && tag(tasksU4.body, l4task) === "Sample leaver4", { e: e1.status, tag: tag(tasksU4.body, l4task) });
  const a1 = await call("POST", `/api/platform/tasks/${l4task}/assign`, OWNER, { version: await ver(), assigneeStaffId: U });
  const a2 = await call("POST", `/api/platform/tasks/${l4task}/assign`, OWNER, { version: await ver(), assigneeStaffId: null });
  const tasksU3 = await call("GET", "/api/platform/tasks/unassigned", OWNER);
  ok("L4 fail (break F5): a skipped task given to someone and put back in Unassigned by hand carries no \"From\" tag", a1.status === 200 && a2.status === 200
    && (tasksU3.body.items ?? []).some((i) => (i as { id: string }).id === l4task) && tag(tasksU3.body, l4task) === undefined, { a: [a1.status, a2.status], tag: tag(tasksU3.body, l4task) });
  // Fresh-review I2: the same through the bulk bar (reassign to someone, then back to Unassigned).
  const L4b = await person("leaver4b", "CASE_OFFICER"), l4btask = await task(L4b, "Bulk leaver task (Sample)");
  const d4b = await deactivate(L4b, "skip");
  const tagged4b = tag((await call("GET", "/api/platform/tasks/unassigned", OWNER)).body, l4btask);
  const bk1 = await call("POST", "/api/platform/tasks/bulk", OWNER, { action: "reassign", ids: [l4btask], assigneeStaffId: U });
  const bk2 = await call("POST", "/api/platform/tasks/bulk", OWNER, { action: "reassign", ids: [l4btask], assigneeStaffId: null });
  const tasksU5 = await call("GET", "/api/platform/tasks/unassigned", OWNER);
  ok("L4 fail (fresh-review I2): a skipped task reassigned through the bulk bar and put back carries no \"From\" tag",
    d4b.status === 200 && tagged4b === "Sample leaver4b" && bk1.status === 200 && bk2.status === 200
      && (tasksU5.body.items ?? []).some((i) => (i as { id: string }).id === l4btask) && tag(tasksU5.body, l4btask) === undefined, { tagged4b, bk: [bk1.status, bk2.status], tag: tag(tasksU5.body, l4btask) });

  // ---------------------------------------------------------------- L5 a sole-host type offers no slots until a host is chosen
  const slots = async () => (await fetch(`${base}/api/public/firms/sample-firm/book/alone-l1/slots?from=${encodeURIComponent(now.toISOString())}&to=${encodeURIComponent(new Date(now.getTime() + 7 * 24 * HOUR).toISOString())}`)).json() as Promise<{ slots?: unknown[] }>;
  await q("update fo_consultation_type set show_on_booking_page = true where id = $1", [alone]);
  const none = await slots().catch((e: unknown) => ({ error: String(e) }));
  ok("L5 pass (AG-4-55): the type its leaver hosted alone offers no slots", Array.isArray((none as { slots?: unknown[] }).slots) && (none as { slots: unknown[] }).slots.length === 0, none);
  await q("update fo_consultation_type set host_staff_ids = array[$2::uuid] where id = $1", [alone, C]);
  const some = await slots().catch((e: unknown) => ({ error: String(e) }));
  ok("L5 fail: once a new host is chosen, it offers slots again", Array.isArray((some as { slots?: unknown[] }).slots) && (some as { slots: unknown[] }).slots.length > 0, some);

  // ---------------------------------------------------------------- L6 a round-robin rotation no longer includes the leaver
  const L6 = await person("leaver6", "CASE_OFFICER");
  await q("insert into fo_assignment_rule (firm_id, criteria_key, strategy, eligible_staff_ids, created_by, updated_by) values ($1, 'ANY:ANY', 'ROUND_ROBIN', array[$2::uuid, $3::uuid], 'seed:ag1l', 'seed:ag1l') on conflict (firm_id, criteria_key) do update set strategy = 'ROUND_ROBIN', eligible_staff_ids = excluded.eligible_staff_ids", [FA, L6, U]);
  const before6 = (await q<{ e: string[] }>("select eligible_staff_ids::text[] as e from fo_assignment_rule where firm_id = $1 and criteria_key = 'ANY:ANY'", [FA]))[0]!.e;
  const d6 = await deactivate(L6, { to: U });
  const after6 = (await q<{ e: string[] }>("select eligible_staff_ids::text[] as e from fo_assignment_rule where firm_id = $1 and criteria_key = 'ANY:ANY'", [FA]))[0]!.e;
  ok("L6 pass (AG-1-47): after the hand-over the rotation is the colleague only", d6.status === 200 && before6.includes(L6) && after6.join() === U, { before6, after6 });
  ok("L6 fail: the rotation's other person stays in it", after6.includes(U), after6);
  // Break F1: a rotation of the leaver alone is never emptied (an empty list reads "every eligible person").
  const solo = async (who: string) => q("insert into fo_assignment_rule (firm_id, criteria_key, door, strategy, eligible_staff_ids, created_by, updated_by) values ($1, 'WEB_FORM:ANY', 'WEB_FORM', 'ROUND_ROBIN', array[$2::uuid], 'seed:ag1l', 'seed:ag1l') on conflict (firm_id, criteria_key) do update set strategy = 'ROUND_ROBIN', eligible_staff_ids = excluded.eligible_staff_ids", [FA, who]);
  const soloNow = async () => (await q<{ e: string[] }>("select eligible_staff_ids::text[] as e from fo_assignment_rule where firm_id = $1 and criteria_key = 'WEB_FORM:ANY'", [FA]))[0]!.e;
  const L6s = await person("leaver6s", "CASE_OFFICER"), L6t = await person("leaver6t", "CASE_OFFICER");
  await solo(L6s); const d6s = await deactivate(L6s, "skip"); const skipped6 = await soloNow();
  await solo(L6t); const d6t = await deactivate(L6t, { to: U }); const handed6 = await soloNow();
  const needs6 = ((d6s.body as { work?: { needs?: { why: string }[] } }).work?.needs ?? []).map((x) => x.why);
  // Review nit 8 / break R2-1: someone who cannot work leads never takes the place; the rotation is named instead.
  const L6u = await person("leaver6u", "CASE_OFFICER");
  await solo(L6u); const d6u = await deactivate(L6u, { to: BF }); const toBilling = await soloNow();
  const needs6u = ((d6u.body as { work?: { needs?: { why: string }[] } }).work?.needs ?? []).map((x) => x.why);
  ok("L6 fail (break R2-1): handed to someone who cannot work leads (Billing and finance), the rotation keeps the inactive leaver and is named",
    d6u.status === 200 && toBilling.join() === L6u && needs6u.some((w) => w.includes("cannot work leads")), { toBilling, needs6u, status: d6u.status });
  ok("L6 pass (break F1): a rotation of the leaver alone gets the new owner in their place", d6t.status === 200 && handed6.join() === U, { handed6 });
  ok("L6 fail (break F1): skipped, it is never emptied (it keeps the inactive leaver, so it places no one) and is named as needing people",
    d6s.status === 200 && skipped6.join() === L6s && needs6.includes("No one left in it: choose its people"), { skipped6, needs6 });

  // ---------------------------------------------------------------- L9 the new host's own calendar (fresh-review I1)
  const L9 = await person("leaver9", "CASE_MANAGER", true), C9 = await person("colleague9", "CASE_MANAGER", true);
  await hoursAllWeek(C9);
  const t9 = await type("shared-l9", [L9, C9]);
  const at9a = new Date(now.getTime() + 70 * HOUR), at9b = new Date(now.getTime() + 73 * HOUR);
  const b9 = [await booking(t9, L9, at9a), await booking(t9, L9, at9b)];
  calBlocks.push({ staff: C9, from: at9a, to: new Date(at9a.getTime() + 30 * 60_000) });   // the colleague's own calendar is busy at the first
  const reads9 = calReads.length;
  const d9 = await deactivate(L9, { to: C9 });
  const hosts9 = await hostsOf(b9), why9 = (d9.body.work?.needs ?? []).find((x) => x.id === b9[0])?.why ?? "";
  const mine9 = calReads.slice(reads9);
  ok("L9 pass (fresh-review I1): a booking at a time the new host's own calendar is busy stays (\"Needs a new host: their calendar is busy then\"); the free one moves",
    d9.status === 200 && hosts9[0]!.staff_id === L9 && hosts9[1]!.staff_id === C9 && why9 === "Needs a new host: their calendar is busy then", { hosts9, why9 });
  ok("L9 fail (fresh-review I1, AG-4-25 rule 1): every calendar read for the hand-over is fresh (no cache); none is made in the transaction (handOverHost takes the read)",
    mine9.length > 0 && mine9.every((r) => r.fresh), { reads: mine9 });

  // ---------------------------------------------------------------- L7 a forced failure in one module moves nothing
  const L7 = await person("leaver7", "CASE_OFFICER"), l7c = await caseId(L7);
  const l7lead = await lead(L7), case7 = await caseWith([[l7c, "OFFICER"]]);
  const broken = fakeWorkHandover("zz-broken", { count: 1, fail: "forced failure (Sample)" });
  registerWorkHandover(broken);
  const d7 = await deactivate(L7, { to: U });
  unregisterWorkHandover("zz-broken");
  ok("L7 pass (never blocking the lock-out): a module failing → the person is deactivated, the answer says nothing was moved",
    d7.status === 200 && (await statusOf(L7)) === "DEACTIVATED" && /Nothing was moved/.test(d7.body.work?.failed ?? "") && broken.applied.length === 1, d7.body);
  ok("L7 fail (a refusal anywhere moves nothing): the lead and the case team are as before",
    (await ownersOf([l7lead]))[0] === L7 && (await team(case7)).some((m) => m.user_id === l7c), { lead: await ownersOf([l7lead]), team: await team(case7) });
  // Break F4: the later hand-over failing in a module answers "Nothing was moved" (200), never a 500, and moves nothing.
  registerWorkHandover(broken);
  const laterBroken = await call("POST", `/api/platform/staff/${L7}/hand-over`, OWNER, { work: { to: U } });
  unregisterWorkHandover("zz-broken");
  ok("L7 fail (break F4): a later hand-over that fails in one module answers 200 \"Nothing was moved\" and moves nothing",
    laterBroken.status === 200 && /Nothing was moved/.test(laterBroken.body.work?.failed ?? "") && (await ownersOf([l7lead]))[0] === L7, { status: laterBroken.status, body: laterBroken.body });
  // Break R2-3: the later hand-over's body is strict.
  const extra7 = await call("POST", `/api/platform/staff/${L7}/hand-over`, OWNER, { work: "skip", reason: "x" });
  ok("L7 fail (break R2-3): a later hand-over with another field is refused 422 on that field, nothing moved",
    extra7.status === 422 && !!extra7.body.fields?.reason && (await ownersOf([l7lead]))[0] === L7, { status: extra7.status, fields: extra7.body.fields });
  const later = await call("POST", `/api/platform/staff/${L7}/hand-over`, OWNER, { work: { to: U } });
  ok("L7 pass (later): POST hand-over moves the deactivated person's work afterwards", later.status === 200 && (await ownersOf([l7lead]))[0] === U && (await team(case7)).some((m) => m.user_id === cU), later.body);
  const L8 = await person("leaver8", "CASE_OFFICER"), l8lead = await lead(L8);
  const early = await call("POST", `/api/platform/staff/${L8}/hand-over`, OWNER, { work: { to: U } });
  ok("L7 fail: an active person's work is not handed over by itself (409), and a refused choice leaves them active with their lead",
    early.status === 409 && (await statusOf(L8)) === "ACTIVE" && (await ownersOf([l8lead]))[0] === L8, early.body);

  // ---------------------------------------------------------------- L10 the firm's wall (CS-W3 census: team-handover.ts)
  // The leaver's case-side id planted on another firm's open case: the read counts only their own firm's case, and the
  // hand-over moves only that one; the other firm's slot is untouched.
  const FB = (await q<{ id: string; key: string }>("select id::text, key from platform_firm where id <> $1 order by key limit 1", [FA]))[0]!;
  const L10 = await person("leaver10", "CASE_MANAGER", true), C10 = await person("colleague10", "CASE_MANAGER", true), l10c = await caseId(L10), c10c = await caseId(C10);
  const own10 = await caseWith([[l10c, "OFFICER"]]), other10 = await caseWith([[l10c, "OFFICER"]], FB);
  const read10 = await call("GET", `/api/platform/staff/${L10}/open-work`, OWNER);
  const d10 = await deactivate(L10, { to: C10 });
  ok("L10 fail (CS-W3, the firm's wall): another firm's case holding the leaver's id is neither counted nor touched; their own firm's case moves",
    read10.body.kinds?.find((x) => x.kind === "cases")?.count === 1 && d10.status === 200
      && (await team(other10)).some((m) => m.user_id === l10c) && !(await team(own10)).some((m) => m.user_id === l10c) && (await team(own10)).some((m) => m.user_id === c10c),
    { read: read10.body.kinds, other: await team(other10), own: await team(own10) });

  // ---------------------------------------------------------------- L11 the sender re-checked under the firm's lock
  // AG1-LEAVER-LOCK (#6764 break m2): the later hand-over takes the firm's lock and reads the sender again, as every staff
  // change (inFirm). An Admin past the guard is deactivated before the transaction (in a module's prepare, which runs
  // after the guard's read and before the lock): refused 401, nothing handed over, no module applied.
  const A11 = await person("admin11", "ADMIN"), L11 = await person("leaver11", "CASE_OFFICER"), l11lead = await lead(L11);
  const d11 = await deactivate(L11);   // no `work`: their lead stays theirs, to hand over later
  const midway = Object.assign(fakeWorkHandover("zz-midway", { count: 1 }), {
    async prepare() { await q("update platform_staff set status = 'DEACTIVATED', updated_at = now() where id = $1", [A11]); return null; } });
  registerWorkHandover(midway);
  const late11 = await call("POST", `/api/platform/staff/${L11}/hand-over`, A11, { work: { to: U } });
  unregisterWorkHandover("zz-midway");
  ok("L11 fail (AG1-LEAVER-LOCK): a sender deactivated between the guard's read and the hand-over is refused (401) and nothing is handed over",
    d11.status === 200 && (await statusOf(A11)) === "DEACTIVATED" && late11.status === 401 && late11.body.code === "SESSION_REVOKED"
      && (await ownersOf([l11lead]))[0] === L11 && midway.applied.length === 0,
    { d11: d11.status, status: late11.status, body: late11.body, lead: await ownersOf([l11lead]), applied: midway.applied.length });
  // Review N1 / break m2: the other refusals of the same check on this path, each moving nothing.
  const midwayCase = async (label: string, change: (who: string) => Promise<unknown>, status: number, code: string) => {
    const who = await person(`admin11-${label}`, "ADMIN");
    let err: unknown = null;   // prepare's errors are swallowed by prepareWork: a change that did not happen fails here, loudly
    const spy = Object.assign(fakeWorkHandover(`zz-${label}`, { count: 1 }), { async prepare() { try { await change(who); } catch (e) { err = e; } return null; } });
    registerWorkHandover(spy);
    const r = await call("POST", `/api/platform/staff/${L11}/hand-over`, who, { work: { to: U } });
    unregisterWorkHandover(`zz-${label}`);
    ok(`L11 fail (AG1-LEAVER-LOCK, ${label}): refused ${status} ${code} and nothing is handed over`,
      err === null && r.status === status && r.body.code === code && (await ownersOf([l11lead]))[0] === L11 && spy.applied.length === 0, { err: String(err), status: r.status, body: r.body, applied: spy.applied.length });
  };
  await midwayCase("demoted", (who) => q("update platform_role_grant set ended_at = now(), ended_by = 'seed:ag1l' where staff_id = $1 and ended_at is null", [who]).then(() => q("insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), $1, $2, 'CASE_OFFICER', 'seed:ag1l')", [FA, who])), 409, "ROLES_CHANGED");
  await midwayCase("signed-out", (who) => q("insert into platform_session_revocation (id, firm_id, staff_id, revoked_at, reason) values (gen_random_uuid(), $1, $2, now(), 'sign-out-everywhere')", [FA, who]), 401, "SESSION_REVOKED");
  const B11 = await person("admin11b", "ADMIN"), ok11 = await call("POST", `/api/platform/staff/${L11}/hand-over`, B11, { work: { to: U } });
  ok("L11 pass: an active Admin's hand-over of the same person then moves their lead", ok11.status === 200 && (await ownersOf([l11lead]))[0] === U, ok11.body);

  // ---------------------------------------------------------------- PF-0c: WorkHandoverPort's contract, every adapter
  // ports/contracts/work-handover-port.contract.ts, run by the fake, by each module's handler (by name) and by every
  // handler the registry holds. Each case seeds a fresh leaver with one item of the kind and a colleague who may take it.
  type Port = import("../ports/work-handover.ts").WorkHandoverPort;
  let k9 = 0;
  const seedOf: Record<string, (leaver: string, to: string) => Promise<void>> = {
    leads: async (leaver) => { await lead(leaver); },
    tasks: async (leaver) => { await task(leaver, "Sample contract task"); },
    cases: async (leaver) => { await caseWith([[await caseId(leaver), "OFFICER"]]); },
    bookings: async (leaver, to) => {
      await hoursAllWeek(to);
      await booking(await type(`contract-${k9}`, [leaver, to]), leaver, new Date(now.getTime() + (300 + 3 * k9) * HOUR));
    },
  };
  const realHarness = (port: Port) => ({
    port, db,
    async seed() {
      const i = ++k9, leaver = await person(`contract-leaver${i}`, "CASE_MANAGER", true), to = await person(`contract-to${i}`, "CASE_MANAGER", true);
      await seedOf[port.kind]!(leaver, to);
      return { firmId: FA, firmKey: "sample-firm", actor: `staff:${OWNER}`, leaverId: leaver, leaverName: `Sample contract-leaver${i}`, to, toName: `Sample contract-to${i}` };
    },
    nobody: () => person(`contract-none${++k9}`, "CASE_OFFICER"),
    inTransaction: <T,>(fn: (tx: unknown) => Promise<T>) => db.$transaction((tx) => fn(tx)),
  });
  const fake = fakeWorkHandover("contract-fake", { count: 2 });
  let f9 = 0;
  await runContract(workHandoverPortContract, "fakeWorkHandover", () => ({ port: fake, db: null,
    seed: async () => ({ firmId: FA, firmKey: "sample-firm", actor: "staff:fake", leaverId: `fake-leaver-${++f9}`, leaverName: "Sample fake leaver", to: "fake-to", toName: "Sample fake colleague" }),
    nobody: async () => { const id = `fake-none-${++f9}`; await pendingTransaction((tx) => fake.apply(tx, { firmId: FA, firmKey: "sample-firm", actor: "staff:fake", leaverId: id, leaverName: "x", to: null, toName: null })); return id; },
    inTransaction: pendingTransaction }), ok);
  const named = (kind: string) => workHandovers().find((h) => h.kind === kind)!;
  ok("PF-0c: the registry holds the four modules' handlers (leads, tasks, cases, bookings) and the named ones are those",
    ["leads", "tasks", "cases", "bookings"].every((x) => !!named(x)) && named("leads") === salesWorkHandover && named("tasks") === taskWorkHandover && named("cases") === caseTeamWorkHandover,
    workHandovers().map((h) => h.kind));
  await withFirm(FA, () => runContract(workHandoverPortContract, "salesWorkHandover", () => realHarness(salesWorkHandover), ok));
  await withFirm(FA, () => runContract(workHandoverPortContract, "taskWorkHandover", () => realHarness(taskWorkHandover), ok));
  await withFirm(FA, () => runContract(workHandoverPortContract, "caseTeamWorkHandover", () => realHarness(caseTeamWorkHandover), ok));
  await withFirm(FA, () => runContract(workHandoverPortContract, "bookingWorkHandover", () => realHarness(named("bookings")), ok));   // built by bookingWorkHandover over the app's booking service
  for (const h of workHandovers()) await withFirm(FA, () => runContract(workHandoverPortContract, "workHandovers", () => realHarness(h), ok));
} catch (e) {
  fail++; console.log(`FAIL  the check itself stopped — ${e instanceof Error ? e.stack : String(e)}`);
} finally {
  await app?.close().catch(() => undefined);
  await db.$disconnect().catch(() => undefined); await sql.end().catch(() => undefined);
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* best effort */ }
}
console.log(`\nAG1-LEAVER hand-over: ${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
