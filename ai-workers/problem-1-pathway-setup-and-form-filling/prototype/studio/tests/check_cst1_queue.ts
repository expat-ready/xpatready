// CS-T1 (R1.75 part p3; shape screens/tk-tasks/shape-r175.md p3; AG-7-43, AG-7-88, AG-13-62): the Unassigned-cases
// queue and Take it on a case through the routes (`GET /api/platform/cases/unassigned`, `POST …/cases/:id/take`), and the
// case officer hand-over (`POST api/runtime/team/hand-over`, team.ts) with its preview. A pass and a fail for each p3
// line: no officer in the queue, an officer but no reviewer not (CST1-1); the gate (CST1-2); the second Take it names the
// first (CST1-3); Take it for someone else refused (CST1-4); hand-over moves only open cases (CST1-5). One scratch
// database (every migration, PF-3's Sample firms), dropped at the end. Sample people only; no browser, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_cst1_queue.ts
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import pg from "pg";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_cst1_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = URL;   // read by core.ts at import: every app import below comes after it
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED"]) delete process.env[k];

const { NestFactory, APP_GUARD } = await import("@nestjs/core");
const { Module } = await import("@nestjs/common");
const { ConfigReadGuard, Db, Audit, actorOf } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { Team, TeamController } = await import("../api/src/team.ts");
const { Runtime } = await import("../api/src/runtime.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
type Feat = { controllers?: unknown[]; providers?: unknown[] };
const feature = async (f: string) => (await import(`../api/src/features/${f}.ts`)).default as Feat;

const db = new Db();
const sql = new pg.Pool({ connectionString: URL, max: 3 });   // the owner: sees every firm's rows (the checks' own reads)
const q = async <T = Record<string, unknown>>(text: string, v: unknown[] = []) => (await sql.query(text, v)).rows as T[];
let app: { close(): Promise<void> } | undefined;
type Body = { items?: { id: string; deadline: string | null }[]; total?: number; detail?: string; code?: string; officer?: { name: string; id?: string } };

try {
  await seedSampleFirms(db);
  const FA = (await db.platformFirm.findUniqueOrThrow({ where: { key: "sample-firm" } })).id, FB = (await db.platformFirm.findUniqueOrThrow({ where: { key: "sample-solo" } })).id;
  const staffOf = async (actorId: string) => (await db.platformStaff.findUniqueOrThrow({ where: { actorId } })).id;
  const [OWNER, OFF] = [await staffOf("user-R"), await staffOf("user-O")];
  const person = async (key: string, role: string) => {
    const [p] = await q<{ id: string }>("insert into platform_staff (id, firm_id, email, display_name, actor_id, status, updated_at) values (gen_random_uuid(), $1, $2, $3, $4, 'ACTIVE', now()) returning id", [FA, `${key}@cst1.example.com`, `Sample ${key}`, `cst1-${key}`]);
    await q("insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), $1, $2, $3, 'seed:cst1')", [FA, p!.id, role]);
    return p!.id;
  };
  const OFF2 = await person("officer2", "CASE_OFFICER"), RO = await person("reader", "READ_ONLY");
  const rep = async (text: string, v: unknown[] = []) => { const c = await sql.connect(); try { await c.query("set session_replication_role = replica"); return (await c.query(text, v)).rows; } finally { await c.query("set session_replication_role = origin"); c.release(); } };
  const W = randomUUID();
  await q("insert into workspace (id, key, label) values ($1, $2, 'CST1 (Sample)')", [W, `cst1-${W.slice(0, 8)}`]);
  let n = 0;
  const kase = async (c: { status?: string; officer?: string; reviewer?: string; due?: string; createdAt?: string; solo?: boolean } = {}) => {
    const id: string = randomUUID(), client: string = randomUUID(); n++;
    await rep("insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values ($1, $2, $6, $3, $4, $5, 'PERSON', gen_random_uuid(), 'seed:cst1')", [client, W, c.solo ? FB : FA, 900 + n, `Client ${n} (Sample)`, c.solo ? "sample-solo" : "sample-firm"]);
    await rep("insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, firm_key, firm_id, client_id, status, created_at) values ($1, $2, gen_random_uuid(), 'user-P', 'user-O', $3, $8, $4, $5, $6, $7)",
      [id, W, `C-2026-${String(900 + n).padStart(5, "0")}`, c.solo ? FB : FA, client, "OPEN", c.createdAt ?? new Date(Date.UTC(2026, 10, 1, 0, n)).toISOString(), c.solo ? "sample-solo" : "sample-firm"]);
    if (c.status === "CLOSED") await rep("update runtime_case set status = 'CLOSED', closed_at = now(), close_outcome = 'CLOSED_BY_STAFF', closed_reason = 'Closed (Sample)' where id = $1", [id]);
    if (c.officer) await rep("insert into case_team_member (id, firm_id, workspace_id, case_id, user_id, role, assigned_by) values (gen_random_uuid(), $1, $2, $3, $4, 'OFFICER', 'user-R')", [FA, W, id, c.officer]);
    if (c.reviewer) await rep("insert into case_team_member (id, firm_id, workspace_id, case_id, user_id, role, assigned_by) values (gen_random_uuid(), $1, $2, $3, $4, 'LEAD_REPRESENTATIVE', 'user-R')", [FA, W, id, c.reviewer]);
    if (c.due) await rep("insert into case_milestone (id, firm_id, case_id, milestone_key, occurred_on, due_on, recorded_by) values (gen_random_uuid(), $1, $2, 'biometrics_letter', $3, $3, $4)", [FA, id, c.due, `staff:${OWNER}`]);
    return id;
  };
  const officers = async (id: string) => (await q<{ u: string }>("select user_id as u from case_team_member where case_id = $1 and role = 'OFFICER' and ended_at is null order by user_id", [id])).map((r) => r.u);

  // ---------------------------------------------------------------- the app, as the API server builds it
  const local = new LocalIdentity("cst1-check-signing-key-0123456789abcd", () => Date.now());
  // CS-W4 part 2 walls case_team_member: the real case door (CS-W3) is mounted, as main.ts does, so an x-actor hand-over
  // runs in that person's firm (without it the walled team rows read as none).
  const feats = await Promise.all(["platform-firm-walls", "platform-settings-personal", "platform-tasks", "case-tasks", "case-firm-door"].map(feature));
  class AppModule {}
  // The team routes as main.ts registers them (TeamController over Team; the hand-over reads no Runtime method).
  Module({ controllers: [TeamController, ...feats.flatMap((f) => f.controllers ?? [])] as never[], providers: [Team, Audit, { provide: Runtime, useValue: {} }, Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, PlatformClock, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, ...feats.flatMap((f) => f.providers ?? [])] as never[] })(AppModule);
  const nest = await NestFactory.create(AppModule, { logger: false });
  await nest.listen(0, "127.0.0.1"); app = nest as never;
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as AddressInfo).port}`;
  const call = async (method: string, path: string, who: string, body?: unknown) => {
    const r = await fetch(`${base}${path}`, { method, headers: { authorization: `Bearer ${local.issue(who, { authTimeMs: Date.now() - 60_000, secondStep: true })}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let b: Body; try { b = JSON.parse(t) as Body; } catch { b = { detail: t }; }
    return { status: r.status, body: b };
  };

  // ---------------------------------------------------------------- CST1-1 what the queue holds, nearest deadline first
  const later = await kase({ due: "2027-01-10" }), sooner = await kase({ due: "2026-12-20" }), noDate = await kase();
  const staffed = await kase({ officer: "user-O" }), noReviewer = await kase({ officer: "user-T" }), closed = await kase({ status: "CLOSED" }), repOnly = await kase({ reviewer: "user-R" });
  const list = await call("GET", "/api/platform/cases/unassigned", OWNER), got = (list.body.items ?? []).map((i) => i.id);
  ok("CST1-1 pass: open cases with no officer are listed, nearest government deadline first (20 Dec, 10 Jan, then none; a representative alone is no officer)",
    list.status === 200 && JSON.stringify(got.filter((i) => [later, sooner, noDate, repOnly].includes(i))) === JSON.stringify([sooner, later, noDate, repOnly]) && list.body.items?.[0]?.deadline === "2026-12-20" && list.body.total === got.length, list.body);
  ok("CST1-1 fail: a case with an officer (with or without a reviewer) and a closed case are not listed", ![staffed, noReviewer, closed].some((i) => got.includes(i)), got);

  // Review p3-r1 I2: another firm's open case with no officer is never named, counted or taken (the queue's and Take it's
  // own firm filter; the walls alone are not what this checks: the suite's connection reads every firm).
  const other = await kase({ solo: true });
  const again = await call("GET", "/api/platform/cases/unassigned", OWNER), otherTake = await call("POST", `/api/platform/cases/${other}/take`, OWNER);
  ok("CST1-1 fail (another firm): the Sample solo firm's unassigned case is not in the queue nor its total, and Take it on it → 404 with no officer row",
    !(again.body.items ?? []).some((i) => i.id === other) && again.body.total === list.body.total && otherTake.status === 404 && (await officers(other)).length === 0, { total: [again.body.total, list.body.total], take: otherTake.status });

  // ---------------------------------------------------------------- CST1-2 the gate (agent/case:edit or :assign)
  const roList = await call("GET", "/api/platform/cases/unassigned", RO), offList = await call("GET", "/api/platform/cases/unassigned", OFF);
  ok("CST1-2 pass: a Case Officer (agent/case:edit) reads the queue", offList.status === 200 && (offList.body.items ?? []).some((i) => i.id === sooner), offList.status);
  const lacking = await q<{ role: string }>(`select distinct p.role::text as role from platform_role_permission p where p.permission_key in ('agent/case:edit', 'agent/case:assign')
      and not exists (select 1 from platform_role_permission s where s.role = p.role and s.permission_key = 'agent/case:show')`);
  ok("CST1-2 pass (#4745 review): every role holding agent/case:edit or :assign also holds agent/case:show, so the route's key turns none of them away", lacking.length === 0, lacking);
  ok("CST1-2 fail: Read-only (neither key) → 403 on the queue and on Take it", roList.status === 403 && (await call("POST", `/api/platform/cases/${noDate}/take`, RO)).status === 403, roList.status);

  // ---------------------------------------------------------------- CST1-3 Take it: the first wins, the second names them
  // Two people the Sample firm can hold as officers (user-O, user-R; samples/firms.json).
  const [t1, t2] = await Promise.all([call("POST", `/api/platform/cases/${sooner}/take`, OFF), call("POST", `/api/platform/cases/${sooner}/take`, OWNER)]);
  const nameOf = async (id: string) => (await q<{ n: string }>("select display_name as n from platform_staff where id = $1", [id]))[0]!.n;
  const winner = t1.status === 200 ? t1 : t2, loser = t1.status === 200 ? t2 : t1, winnerName = await nameOf(winner === t1 ? OFF : OWNER);
  const after = await call("GET", "/api/platform/cases/unassigned", OWNER);
  ok("CST1-3 pass: two Take it at once → one 200, one officer row, the case leaves the queue, one audit line",
    winner.status === 200 && (await officers(sooner)).length === 1 && !(after.body.items ?? []).some((i) => i.id === sooner)
    && (await q("select 1 from audit_event where action = 'officer_taken' and entity_key = $1", [sooner])).length === 1, { t1: t1.body, t2: t2.body });
  ok("CST1-3 fail: the second reads \"<name> already has this case\" (409 TAKEN), nothing changed; the winner taking again is no conflict",
    loser.status === 409 && loser.body.code === "TAKEN" && loser.body.detail === `${winnerName} already has this case` && (await call("POST", `/api/platform/cases/${sooner}/take`, winner === t1 ? OFF : OWNER)).status === 200, { loser: loser.body, winnerName });

  // ---------------------------------------------------------------- CST1-4 Take it is for oneself only
  // #4745 review: one identity for officers. IJ-2: the case team holds the firm's people as the platform keeps them (firms.ts),
  // by their actor id, else their staff id, so a Case Officer of the firm takes a case even with no actor id (an invited
  // person); a second Case Officer of the firm then finds it taken (409), nothing changed.
  const invited = await person("invited", "CASE_OFFICER");
  await q("update platform_staff set actor_id = null where id = $1", [invited]);
  const [noId, second] = [await call("POST", `/api/platform/cases/${noDate}/take`, invited), await call("POST", `/api/platform/cases/${noDate}/take`, OFF2)];
  ok("CST1-4 pass (IJ-2): a Case Officer with no actor id (invited) takes a case, held on the team by their staff id",
    noId.status === 200 && JSON.stringify(await officers(noDate)) === JSON.stringify([invited.toLowerCase()]), { noId: noId.body, officers: await officers(noDate) });
  ok("CST1-4 fail (IJ-2): another Case Officer of the firm then finds it taken (409 TAKEN), still one officer row",
    second.status === 409 && second.body.code === "TAKEN" && (await officers(noDate)).length === 1, second.body);
  // Take it reads no body (PF-28): a body naming someone else names no one; the caller alone becomes the officer.
  const forOther = await call("POST", `/api/platform/cases/${later}/take`, OWNER, { staffId: OFF });
  ok("CST1-4 pass: Take it makes the caller the officer", forOther.status === 200 && forOther.body.officer?.id === OWNER && (await officers(later)).length === 1, forOther.body);
  ok("CST1-4 fail: Take it cannot be for someone else (a body naming another person makes them nothing), a closed case → 409, another case id → 404",
    !(await officers(later)).includes("user-O") && (await call("POST", `/api/platform/cases/${closed}/take`, OWNER)).status === 409
    && (await call("POST", `/api/platform/cases/${randomUUID()}/take`, OWNER)).status === 404, await officers(later));

  // ---------------------------------------------------------------- CST1-5 the hand-over moves only open cases (AG-7-43)
  const openA = await kase({ officer: "user-O" }), openB = await kase({ officer: "user-O", reviewer: "user-R" }), shut = await kase({ officer: "user-O", status: "CLOSED" });
  const team = new Team(db as never, null as never, new Audit(db as never)), admin = actorOf("user-R");
  // CS-W4 part 2: called directly, the hand-over runs in the Sample firm, as the case door sets it for the route.
  const handOver = (b: Parameters<typeof team.handOver>[1]) => withFirm(FA, () => team.handOver(admin, b));
  // Every open case where user-O is the officer: CST1-3's race may have made them the officer of `sooner` too.
  const mine = [staffed, openA, openB, ...((await officers(sooner)).includes("user-O") ? [sooner] : [])];
  const post = async (who: string, body: unknown) => { const r = await fetch(`${base}/api/runtime/team/hand-over`, { method: "POST", headers: { "x-actor": who, "content-type": "application/json" }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() as Record<string, unknown> }; };
  const viaRoute = await post("user-R", { from: "user-O", to: "user-T", reason: "Leaving (Sample)", preview: true }), notAdmin = await post("user-O", { from: "user-O", to: "user-T", reason: "x", preview: true });
  ok("CST1-5 pass (#4745 review): POST /api/runtime/team/hand-over answers the preview through the route (200, every open case of theirs counted, 1 closed kept)", viaRoute.status === 200 && viaRoute.body.open === mine.length && viaRoute.body.kept === 1, viaRoute);
  ok("CST1-5 fail: through the route, a case officer who is not firm admin → 403; a body with an unknown field → 400", notAdmin.status === 403 && (await post("user-R", { from: "user-O", to: "user-T", reason: "x", extra: 1 })).status === 400, notAdmin);
  const preview = await handOver({ from: "user-O", to: "user-T", reason: "Leaving (Sample)", preview: true }) as { open: number; kept: number };
  const stale = await handOver({ from: "user-O", to: "user-T", reason: "Leaving (Sample)", expected: preview.open + 1 }).then(() => null, (e: { status?: number }) => e.status);
  const moved = await handOver({ from: "user-O", to: "user-T", reason: "Leaving (Sample)", expected: preview.open }) as { moved: number };
  const nowO = await Promise.all(mine.map(officers));
  ok("CST1-5 pass: the preview counts their open cases (1 closed kept); the move with that count moves them all to user-T in one transaction, a line each",
    preview.open === mine.length && preview.kept === 1 && moved.moved === mine.length && nowO.every((o) => JSON.stringify(o) === JSON.stringify(["user-T"]))
    && (await q("select 1 from audit_event where action = 'officer_handed_over' and entity_key = any($1::text[])", [mine])).length === mine.length, { preview, moved, nowO });
  // Review p3-r1 I1: two hand-overs of the same person at once: one moves the case, the other waits on the lock, finds the
  // officer row ended and moves nothing (409); the case has one officer and one hand-over line.
  const race = await kase({ officer: "user-O" });
  const both = await Promise.all(["user-T", "user-R"].map((to) => handOver({ from: "user-O", to, reason: "Leaving (Sample)", expected: 1 }).then((r) => (r as { moved: number }).moved, (e: { status?: number }) => e.status)));
  const raceOfficers = await officers(race), raceLines = (await q("select 1 from audit_event where action = 'officer_handed_over' and entity_key = $1", [race])).length;
  ok("CST1-5 pass (review p3-r1 I1): two hand-overs of the same person at once → one moves the case (1), the other 409; one officer, one line",
    JSON.stringify([...both].sort()) === JSON.stringify([1, 409]) && raceOfficers.length === 1 && raceOfficers[0] !== "user-O" && raceLines === 1, { both, raceOfficers, raceLines });
  const noCount = await handOver({ from: "user-T", to: "user-O", reason: "Back (Sample)" }).then(() => null, (e: { status?: number }) => e.status);
  ok("CST1-5 fail: a move without the preview's count → 422, nothing moved", noCount === 422 && (await officers(race)).length === 1, noCount);
  const officerOnly = await withFirm(FA, () => team.handOver(actorOf("user-O"), { from: "user-T", to: "user-O", reason: "x" })).then(() => null, (e: { status?: number }) => e.status);
  ok("CST1-5 fail: the closed case keeps user-O; a stale preview count (409) and a non-admin (403) move nothing",
    JSON.stringify(await officers(shut)) === JSON.stringify(["user-O"]) && stale === 409 && officerOnly === 403, { shut: await officers(shut), stale, officerOnly });
} catch (e) {
  ok("CST1: the check itself ran to the end", false, String((e as Error)?.stack ?? e));
} finally {
  await app?.close().catch(() => undefined);
  await sql.end().catch(() => undefined);
  await db.$disconnect().catch(() => undefined);
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
