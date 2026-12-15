// SA1B-KEYDATES (GJ14 "Renewal or extension"; SA-1B-104, SA-1B-157, SA-1B-233): the status expiry staff type from an
// approved decision's letter becomes one government step (case_milestone, key status_expiry) with staff reminders 30, 15,
// 7 and 2 days before (Sample: SA-1B-233 rule 4 and its example; no canada.ca page states reminder timings). K1-K8 each
// with a pass and a fail. A scratch database (every migration, Sample firms), SQL fixture cases and decisions (test data,
// no immigration value), the services in process on fakeJobs and a FakeClock. US$0, no model call.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_sa1b_keydates.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { RequestMethod } from "@nestjs/common";
import { METHOD_METADATA, PATH_METADATA } from "@nestjs/common/constants.js";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { CaseDeadlines } from "../api/src/case-deadlines/reminders.ts";
import { MILESTONE_JOB } from "../api/src/case-deadlines/milestones.ts";
import { CaseMilestones } from "../api/src/features/case-milestones.ts";
import { CaseStatusExpiry, CaseStatusExpiryController } from "../api/src/features/case-status-expiry.ts";
import { PLATFORM_ACCESS } from "../api/src/platform/identity/keys.ts";
import { MILESTONE_KEYS, reminderWords, STATUS_EXPIRY_KEY, STATUS_REMINDER_DAYS } from "../contracts/milestones.ts";
import { FakeClock } from "../ports/clock.ts";
import { fakeJobs } from "../ports/jobs.ts";
import { fakeNotifications } from "../ports/notifications.ts";
import { EVENT } from "../ports/events.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const MIG = join(import.meta.dirname, "..", "prisma", "migrations"), NEW = "20261213150100_cases__sa1b_keydates_decision";
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PGA = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"], SDB = `xr_studio_sa1bkd_${process.pid}`, URL_ = `postgresql://xr_studio@127.0.0.1:54329/${SDB}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL_, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const refusedSql = (q: string, re: RegExp) => { try { sql(q); return false; } catch (e) { return re.test(String((e as { stderr?: string }).stderr ?? e)); } };
/** An HttpException's status and body, or null when the call passed. */
const answer = async (p: Promise<unknown>): Promise<{ status: number; body: Record<string, unknown> } | null> => { try { await p; return null; } catch (e) { const x = e as { getStatus?: () => number; getResponse?: () => unknown }; return x.getStatus ? { status: x.getStatus(), body: x.getResponse!() as Record<string, unknown> } : { status: 500, body: { error: String(e) } }; } };

execFileSync(join(BIN, "dropdb"), [...PGA, "--if-exists", SDB]); execFileSync(join(BIN, "createdb"), [...PGA, SDB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [URL_, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: "ignore" });
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL_, options: "-c TimeZone=UTC" }) });

try {
  await seedSampleFirms(db);
  const firm = async (key: string) => (await db.platformFirm.findUniqueOrThrow({ where: { key } })).id, staff = async (actorId: string) => (await db.platformStaff.findUniqueOrThrow({ where: { actorId } })).id;
  const [FA, FB, REP, OFF, SOLO] = [await firm("sample-firm"), await firm("sample-solo"), await staff("user-R"), await staff("user-O"), await staff("user-S")];
  const W = randomUUID(), CMB = randomUUID();
  sql(`set session_replication_role = replica; insert into workspace (id, key, label) values ('${W}', 'sa1bkd-${process.pid}', 'SA1B-KEYDATES check');`);
  // Today is Tue 1 Dec 2026 in Toronto: SA-1B-233's example (expiry Thu 14 Jan 2027) has all four reminders still to come.
  const clock = new FakeClock("2026-12-01T17:00:00.000Z"), jobs = fakeJobs(clock), inner = fakeNotifications({ now: () => clock.now() });
  const calls: { staffId: string; item: { kind: string; id: string }; at: string }[] = [];
  const notifications = { ...inner, async notify(tx: unknown, r: { staffId: string }, k: never, i: { kind: string; id: string }) { calls.push({ staffId: r.staffId, item: i, at: clock.now().toISOString() }); return inner.notify(tx, r, k, i as never); } };
  const dl = new CaseDeadlines({ db, jobs, notifications: notifications as never, clock }), ms = new CaseMilestones(db as never), se = new CaseStatusExpiry(ms);
  await dl.register({ sweep: false }); ms.clock = clock;
  const ctx = (firmId: string, firmKey: string, staffId: string) => ({ staffId, firmId, firmKey, roles: ["OWNER"], keys: [], duties: [], authTime: 0, via: "local" }) as never;
  const A = ctx(FA, "sample-firm", REP), B = ctx(FB, "sample-solo", SOLO);
  let n = 0;
  /** An open case (one current Work permit stage, a Sample route) with one filing; team user-R and user-O (firm A) or user-S (firm B). */
  const newCase = (o: { firmKey?: string; firmId?: string } = {}) => {
    const id = randomUUID(), filing = randomUUID(), fk = o.firmKey ?? "sample-firm", fid = o.firmId ?? FA;
    const team = fk === "sample-firm" ? `('user-R', 'LEAD_REPRESENTATIVE'), ('user-O', 'OFFICER')` : `('user-S', 'LEAD_REPRESENTATIVE')`;
    sql(`set session_replication_role = replica;
      insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, firm_key, firm_id) values ('${id}', '${W}', '${CMB}', 'user-P', 'user-O', 'C-2026-${String(++n).padStart(5, "0")}', '${fk}', '${fid}');
      insert into case_stage (id, workspace_id, case_id, firm_key, firm_id, ord, stage_key, staff_name, client_name, combination_id, state, key_details, spec, route_key, application_subject_id, started_from) values
        (gen_random_uuid(), '${W}', '${id}', '${fk}', '${fid}', 1, 'work', 'Work permit extension', 'Work permit extension', '${CMB}', 'CURRENT', '{}', '{"key_details":[]}', 'test-sample', gen_random_uuid(), 'BEGIN');
      insert into case_team_member (id, workspace_id, case_id, user_id, role, assigned_by) select gen_random_uuid(), '${W}', '${id}', u, r, 'seed:sa1bkd' from (values ${team}) t(u, r)`);
    return { id, filing, fid };
  };
  /** A decision on the case's filing (Sample outcome, the letter's date), recorded at `at`. */
  const decide = (c: { id: string; filing: string; fid: string }, outcome: "APPROVED" | "REFUSED", on = "2026-11-25", at = "2026-11-26T15:00:00Z") => {
    const id = randomUUID();
    sql(`set session_replication_role = replica; insert into case_decision (id, firm_id, case_id, filing_id, kind, outcome, decided_on, recorded_by, recorded_at) values ('${id}', '${c.fid}', '${c.id}', '${c.filing}', 'DECISION', '${outcome}', '${on}', 'staff:${OFF}', '${at}')`);
    return id;
  };
  const rows = (caseId: string) => Number(sql(`select count(*) from case_milestone where case_id = '${caseId}'`));
  const mjobs = (mid: string, status = "waiting") => jobs.jobs.filter((j) => j.name === MILESTONE_JOB && j.payload.milestoneId === mid && j.status === status);
  const walk = async (to: string) => { while (clock.now() < new Date(to)) await clock.set(new Date(Math.min(clock.now().getTime() + 3_600_000, Date.parse(to)))); };
  const expiry = (decisionId: string, expiresOn: string, extra: Record<string, unknown> = {}) => ({ decisionId, expiresOn, ...extra });

  // ---------------------------------------------------------------- K0 the route and the keys
  const h = CaseStatusExpiryController.prototype.record, route = `${Reflect.getMetadata(PATH_METADATA, CaseStatusExpiryController)} ${Reflect.getMetadata(PATH_METADATA, h)}`, method = Reflect.getMetadata(METHOD_METADATA, h);
  const keys = Reflect.getMetadata(PLATFORM_ACCESS, h) as { keys?: string[] } | undefined;
  const routes = Object.getOwnPropertyNames(CaseStatusExpiryController.prototype).filter((k) => k !== "constructor");
  ok("SA1B K0 pass: POST /api/runtime/cases/:id/milestones/status-expiry, behind agent/case:edit; offsets 30, 15, 7, 2 (Sample)",
    route === "api/runtime/cases/:id/milestones/status-expiry /" && method === RequestMethod.POST && keys?.keys?.join() === "agent/case:edit" && routes.join() === "record" && STATUS_REMINDER_DAYS.join() === "30,15,7,2", { route, method, keys, routes });
  const generic = await answer(ms.record(A, newCase().id, { milestoneKey: STATUS_EXPIRY_KEY, occurredOn: "2026-11-25", dueOn: "2027-01-14" }));
  ok("SA1B K0 fail: status_expiry is not on the record list: the generic record route answers 400 at milestoneKey (only a decision makes one)",
    !(MILESTONE_KEYS as readonly string[]).includes(STATUS_EXPIRY_KEY) && generic?.status === 400 && Object.keys(generic.body.fields as object).join() === "milestoneKey", generic);

  // ---------------------------------------------------------------- K1 a date makes one milestone and its reminders
  const c1 = newCase(), d1 = decide(c1, "APPROVED");
  const m1 = await se.record(A, c1.id, expiry(d1, "2027-01-14", { reference: "W-TEST-0001" }));
  await dl.sweep();
  const want1 = [[30, "2026-12-15"], [15, "2026-12-30"], [7, "2027-01-07"], [2, "2027-01-12"]] as const;
  ok("SA1B K1 pass: expiry Thu 14 Jan 2027 on an approved decision makes one step (letter date = the decision's) and four staff reminders at 09:00 Toronto: Tue 15 Dec, Wed 30 Dec, Thu 7 Jan, Tue 12 Jan (SA-1B-233's example)",
    rows(c1.id) === 1 && m1.key === STATUS_EXPIRY_KEY && m1.occurredOn === "2026-11-25" && m1.dueOn === "2027-01-14" && m1.reference === "W-TEST-0001" && /Status expiry/.test(m1.words)
      && m1.reminders.map((r) => `${r.offset}@${r.day}`).join() === want1.map(([o, d]) => `${o}@${d}`).join()
      && mjobs(m1.id).map((j) => `${j.payload.offset}@${j.runAt.toISOString()}|${j.firmId}`).sort().join() === want1.map(([o, d]) => `${o}@${d}T14:00:00.000Z|${FA}`).sort().join(),
    { m1, jobs: mjobs(m1.id).map((j) => [j.payload.offset, j.runAt]) });
  const again = await answer(se.record(A, c1.id, expiry(d1, "2027-02-14")));
  ok("SA1B K1 fail: a second status expiry while one is open is 409 STATUS_EXPIRY_EXISTS; still one step, still four reminders",
    again?.status === 409 && again.body.code === "STATUS_EXPIRY_EXISTS" && rows(c1.id) === 1 && mjobs(m1.id).length === 4, again);

  // ---------------------------------------------------------------- K2 the reminder reaches the case's staff
  await walk("2026-12-15T14:30:00.000Z");
  const told = calls.filter((x) => x.item.kind === "case-milestone" && x.item.id === m1.id);
  ok("SA1B K2 pass: on Tue 15 Dec 2026 at 09:00 Toronto the 30-day reminder tells the case's lead representative and officer, once each",
    told.map((x) => x.staffId).sort().join() === [REP, OFF].sort().join() && told.every((x) => x.at.startsWith("2026-12-15T14:00")), told);
  ok("SA1B K2 fail: no reminder ran before its day: nothing was told before 15 Dec, and three are still waiting",
    calls.filter((x) => x.item.id === m1.id && x.at < "2026-12-15T14:00").length === 0 && mjobs(m1.id).length === 3, mjobs(m1.id).map((j) => j.payload.offset));

  // ---------------------------------------------------------------- K3 a closed day moves earlier, never later
  const c3 = newCase(), d3 = decide(c3, "APPROVED");
  const m3 = await se.record(A, c3.id, expiry(d3, "2027-01-19"));   // 30 days before: Sun 20 Dec 2026
  ok("SA1B K3 pass: a point on a weekend moves to the open day before: expiry Tue 19 Jan 2027 reminds Fri 18 Dec (not Sun 20 Dec), Mon 4 Jan, Tue 12 Jan and Fri 15 Jan (2 days before is Sun 17 Jan)",
    m3.reminders.map((r) => `${r.offset}@${r.day}`).join() === "30@2026-12-18,15@2027-01-04,7@2027-01-12,2@2027-01-15", m3.reminders);
  ok("SA1B K3 fail: no reminder falls after its point or on the expiry day itself", m3.reminders.every((r) => r.day < "2027-01-19") && !m3.reminders.some((r) => r.day === "2026-12-20"), m3.reminders);

  // ---------------------------------------------------------------- K4 a past date is 422
  // 23:30 on Tue 15 Dec 2026 in Toronto is already Wed 16 Dec in UTC: "today" must be the firm's (review N1).
  await walk("2026-12-16T04:30:00.000Z");
  const c4 = newCase(), d4 = decide(c4, "APPROVED");
  const past = await answer(se.record(A, c4.id, expiry(d4, "2026-12-14")));
  ok("SA1B K4 fail: an expiry before today in the firm's zone is 422 DATE_PAST at expiresOn, and nothing is written",
    past?.status === 422 && past.body.code === "DATE_PAST" && Object.keys(past.body.fields as object).join() === "expiresOn" && rows(c4.id) === 0, past);
  const c4b = newCase(), d4b = decide(c4b, "APPROVED", "2026-12-20");
  const beforeDecision = await answer(se.record(A, c4b.id, expiry(d4b, "2026-12-16")));
  const m4 = await se.record(A, c4.id, expiry(d4, "2026-12-15"));
  ok("SA1B K4 pass: today's date in the firm's zone (Tue 15 Dec, while UTC is already 16 Dec) is accepted (no reminder left to come); an expiry before the decision's date is 422 BEFORE_DECISION, nothing written",
    m4.dueOn === "2026-12-15" && m4.reminders.length === 0 && rows(c4.id) === 1 && beforeDecision?.status === 422 && beforeDecision.body.code === "BEFORE_DECISION" && rows(c4b.id) === 0, { m4, beforeDecision });

  const c4c = newCase(), d4c = decide(c4c, "APPROVED");
  const tooFar = await answer(se.record(A, c4c.id, expiry(d4c, "2072-01-14")));
  const edge = await se.record(A, c4c.id, expiry(d4c, "2036-12-15"));
  ok("SA1B K4 fail: a mistyped year (2072 for 2027) is 422 DATE_TOO_FAR at expiresOn (Sample limit: 10 years after today); exactly 10 years is accepted",
    tooFar?.status === 422 && tooFar.body.code === "DATE_TOO_FAR" && Object.keys(tooFar.body.fields as object).join() === "expiresOn" && edge.dueOn === "2036-12-15" && rows(c4c.id) === 1, { tooFar, edge });

  // ---------------------------------------------------------------- K5 a refusal makes none
  const c5 = newCase(), d5 = decide(c5, "REFUSED");
  const refused = await answer(se.record(A, c5.id, expiry(d5, "2027-06-30")));
  ok("SA1B K5 fail: a refused decision makes no step: 409 DECISION_REFUSED, no row, no job",
    refused?.status === 409 && refused.body.code === "DECISION_REFUSED" && rows(c5.id) === 0 && !jobs.jobs.some((j) => j.payload.caseId === c5.id), refused);
  const c5b = newCase(), old = decide(c5b, "APPROVED", "2026-11-25", "2026-11-26T15:00:00Z");
  decide(c5b, "REFUSED", "2026-11-25", "2026-11-27T15:00:00Z");   // corrected to Refused (a new row, CS-C1a)
  const superseded = await answer(se.record(A, c5b.id, expiry(old, "2027-06-30")));
  const c5c = newCase(); decide(c5c, "REFUSED", "2026-11-25", "2026-11-26T15:00:00Z"); const fixed = decide(c5c, "APPROVED", "2026-11-25", "2026-11-27T15:00:00Z");
  const m5 = await se.record(A, c5c.id, expiry(fixed, "2027-06-30"));
  ok("SA1B K5 pass: an approval corrected to Refused since is 409 DECISION_SUPERSEDED (nothing written); a refusal corrected to Approved makes its one step",
    superseded?.status === 409 && superseded.body.code === "DECISION_SUPERSEDED" && rows(c5b.id) === 0 && m5.dueOn === "2027-06-30" && rows(c5c.id) === 1, { superseded, m5 });

  // QA-1210 (GJ14-FIX): a decision stamped as the app stamps it, by now() in microseconds (sub-millisecond part), is its
  // filing's latest: never "corrected since" by itself; a correction recorded within the same millisecond still supersedes it.
  const c5d = newCase(), micro = decide(c5d, "APPROVED", "2026-11-25", "2026-11-26T15:00:00.123456Z");
  const m5d = await se.record(A, c5d.id, expiry(micro, "2027-06-30")).catch((e) => ({ dueOn: null, refused: (e as { getResponse?: () => unknown }).getResponse?.() ?? String(e) }));
  const c5e = newCase(), first = decide(c5e, "APPROVED", "2026-11-25", "2026-11-26T15:00:00.123456Z");
  decide(c5e, "REFUSED", "2026-11-25", "2026-11-26T15:00:00.123789Z");   // corrected 333 microseconds later
  const sameMs = await answer(se.record(A, c5e.id, expiry(first, "2027-06-30")));
  ok("SA1B K5 pass (QA-1210): an approval recorded at a sub-millisecond time (15:00:00.123456, as now() stamps it) is its filing's latest decision: one step, not 409 DECISION_SUPERSEDED",
    m5d.dueOn === "2027-06-30" && rows(c5d.id) === 1 && sql(`select to_char(recorded_at, 'US') from case_decision where id = '${micro}'`) === "123456", m5d);
  ok("SA1B K5 fail (QA-1210): a correction recorded 333 microseconds later, inside the same millisecond, still supersedes it: 409 DECISION_SUPERSEDED, nothing written",
    sameMs?.status === 409 && sameMs.body.code === "DECISION_SUPERSEDED" && rows(c5e.id) === 0, sameMs);

  // ---------------------------------------------------------------- K6 another firm's case is 404
  const otherFirm = await answer(se.record(B, c5c.id, expiry(fixed, "2027-06-30")));
  const cB = newCase({ firmKey: "sample-solo", firmId: FB });
  const otherDecision = await answer(se.record(B, cB.id, expiry(d1, "2027-06-30")));
  ok("SA1B K6 fail: firm B's session on firm A's case is 404 NOT_FOUND; firm B naming firm A's decision on its own case is 404 too; nothing written",
    otherFirm?.status === 404 && otherFirm.body.code === "NOT_FOUND" && otherDecision?.status === 404 && rows(c5c.id) === 1 && rows(cB.id) === 0, { otherFirm, otherDecision });
  const dB = decide(cB, "APPROVED");
  const mB = await se.record(B, cB.id, expiry(dB, "2027-06-30"));
  await dl.sweep();
  ok("SA1B K6 pass: firm B's own decision makes its step; its reminders' jobs carry firm B", mB.dueOn === "2027-06-30" && mjobs(mB.id).length === 4 && mjobs(mB.id).every((j) => j.firmId === FB), mjobs(mB.id).map((j) => j.firmId));

  // ---------------------------------------------------------------- K7 the body, a retry, a closed case
  const bad = await answer(se.record(A, c4b.id, { decisionId: d4b, expiresOn: "2027-02-30" }));
  const extra = await answer(se.record(A, c4b.id, { decisionId: d4b, expiresOn: "2027-06-30", dueOn: "2027-06-30" }));
  const c7 = newCase(), d7 = decide(c7, "APPROVED");
  sql(`set session_replication_role = replica; update runtime_case set status = 'CLOSED', closed_at = now(), close_outcome = 'CLOSED_BY_STAFF', closed_reason = 'test close' where id = '${c7.id}'`);
  const closed = await answer(se.record(A, c7.id, expiry(d7, "2027-06-30")));
  ok("SA1B K7 fail: a date that does not exist is 400 at expiresOn; a field not of the body is 400; a closed case is 409 CASE_CLOSED; nothing written",
    bad?.status === 400 && Object.keys(bad.body.fields as object).join() === "expiresOn" && extra?.status === 400 && closed?.status === 409 && closed.body.code === "CASE_CLOSED" && rows(c4b.id) === 0 && rows(c7.id) === 0, { bad, extra, closed });
  const c7b = newCase(), d7b = decide(c7b, "APPROVED");
  const k1 = await se.record(A, c7b.id, expiry(d7b, "2027-06-30", { idempotencyKey: "kd-retry-1" }));
  const k2 = await se.record(A, c7b.id, expiry(d7b, "2027-06-30", { idempotencyKey: "kd-retry-1" }));
  const k3 = await answer(se.record(A, c7b.id, expiry(d7b, "2027-07-30", { idempotencyKey: "kd-retry-1" })));
  ok("SA1B K7 pass: a retry with the same key returns the first step (replayed), never a second; the key with another date is 409 IDEMPOTENCY_KEY_REUSED",
    k2.id === k1.id && k2.replayed === true && rows(c7b.id) === 1 && k3?.status === 409 && k3.body.code === "IDEMPOTENCY_KEY_REUSED", { k1: k1.id, k2, k3 });

  // ---------------------------------------------------------------- K8 replaced: cancel keeps history, stops reminders
  const cancelled = await ms.cancel(A, c1.id, m1.id, { reason: "Extension approved: new permit letter" });
  await dl.sweep();
  const m8 = await se.record(A, c1.id, expiry(d1, "2028-01-14"));
  await dl.sweep();
  const list = await ms.list(A, c1.id);
  ok("SA1B K8 pass: cancelling the status expiry stops its waiting reminders; the new date makes its own step and reminders; both lines stay (history)",
    !!cancelled.cancelled && mjobs(m1.id).length === 0 && mjobs(m8.id).length === 4 && list.milestones.map((x) => `${x.dueOn}:${x.cancelled ? "cancelled" : "open"}`).join() === "2027-01-14:cancelled,2028-01-14:open", list.milestones.map((x) => [x.dueOn, !!x.cancelled]));
  const audit = sql(`select string_agg(action, ',' order by at, id) from audit_event where entity = 'case' and entity_key = '${c1.id}'`);
  const events = sql(`select string_agg(type, ',' order by seq) from module_event where subject_id = '${c1.id}'`);
  const leak = sql(`select count(*) from audit_event where entity = 'case' and entity_key = '${c1.id}' and (summary like '%W-TEST%' or detail::text like '%W-TEST%')`);
  ok("SA1B K8 fail: each write is one audit line and one event (ids and codes only: the letter's reference is in neither)",
    audit === "case.milestone_recorded,case.milestone_cancelled,case.milestone_recorded" && events === [EVENT.CASE_MILESTONE_RECORDED, EVENT.CASE_MILESTONE_CANCELLED, EVENT.CASE_MILESTONE_RECORDED].join() && leak === "0", { audit, events, leak });

  // ---------------------------------------------------------------- K9 the reminders' unit, as the case's panel words it (review I1)
  const words3 = m3.reminders.map((r) => reminderWords(r.offset, r.day, m3.dueOn, m3.reminderDays));
  ok("SA1B K9 pass: a status expiry's reminders are calendar days: the panel reads \"30 days before, moved to the open day before\" (Sun 20 Dec → Fri 18 Dec), then \"15 days before\", \"7 days before\", \"2 days before, moved…\"",
    m3.reminderDays === "calendar" && words3.join("|") === "30 days before, moved to the open day before|15 days before|7 days before|2 days before, moved to the open day before" && !words3.some((w) => /working/.test(w)), { unit: m3.reminderDays, words3 });
  const c9 = newCase(), g9 = await ms.record(A, c9.id, { milestoneKey: "biometrics", occurredOn: "2026-12-10", dueOn: "2027-03-08" });
  const words9 = g9.reminders.map((r) => reminderWords(r.offset, r.day, g9.dueOn, g9.reminderDays));
  ok("SA1B K9 fail: every other step still counts working days, in CS-DL3's words (\"7 working days before\", \"2 working days before\", \"on the day\")",
    g9.reminderDays === "working" && words9.join("|") === "7 working days before|2 working days before|on the day", { unit: g9.reminderDays, words9 });

  // ---------------------------------------------------------------- K10 a close cancels a status expiry's waiting reminders (review N2)
  const c10 = newCase(), d10 = decide(c10, "APPROVED"), m10 = await se.record(A, c10.id, expiry(d10, "2027-06-30"));
  await dl.sweep();
  const before10 = mjobs(m10.id).length;
  sql(`set session_replication_role = replica; update runtime_case set status = 'CLOSED', closed_at = now(), close_outcome = 'CLOSED_BY_STAFF', closed_reason = 'test close' where id = '${c10.id}'`);
  const cancelled10 = await dl.onCaseClosed({ caseId: c10.id, clientId: null, clientType: null, reason: "DECISION", outcome: "CLOSED_BY_STAFF", closedAt: clock.now().toISOString() });
  ok("SA1B K10 pass: closing the case cancels the status expiry's four waiting reminders (CS-DL3's close rule; watching after close is a later row)",
    before10 === 4 && cancelled10 === 4 && mjobs(m10.id).length === 0, { before10, cancelled10, waiting: mjobs(m10.id).length });
  ok("SA1B K10 fail: none of them is left to fire: no reminder job of that step is waiting or ran", jobs.jobs.filter((j) => j.name === MILESTONE_JOB && j.payload.milestoneId === m10.id && j.status !== "cancelled").length === 0,
    jobs.jobs.filter((j) => j.payload.milestoneId === m10.id).map((j) => j.status));

  // ---------------------------------------------------------------- K11 one status date per person, not per case (fresh review I1)
  const c11 = newCase(), d11a = decide(c11, "APPROVED"), d11b = decide({ ...c11, filing: randomUUID() }, "APPROVED");   // two filings, one per person
  const m11a = await se.record(A, c11.id, expiry(d11a, "2027-06-30")), m11b = await se.record(A, c11.id, expiry(d11b, "2027-09-15"));
  ok("SA1B K11 pass: a family case with two approved filings keeps each person's status expiry: two open steps, each naming its own decision",
    m11a.dueOn === "2027-06-30" && m11b.dueOn === "2027-09-15" && rows(c11.id) === 2
      && sql(`select string_agg(decision_id::text, ',' order by due_on) from case_milestone where case_id = '${c11.id}' and cancelled_at is null`) === [d11a, d11b].join(), { m11a: m11a.id, m11b: m11b.id });
  const d11c = decide(c11, "APPROVED", "2026-11-25", "2026-11-28T15:00:00Z");   // a corrected (re-recorded) approval on the first filing
  const sameFiling = await answer(se.record(A, c11.id, expiry(d11c, "2027-07-31")));
  ok("SA1B K11 fail: a second status expiry on the same filing (even from its newer decision row) is 409 STATUS_EXPIRY_EXISTS; still two steps",
    sameFiling?.status === 409 && sameFiling.body.code === "STATUS_EXPIRY_EXISTS" && rows(c11.id) === 2, sameFiling);

  // ---------------------------------------------------------------- K12 the migration: the database holds the decision too
  const rb = readFileSync(join(MIG, NEW, "rollback.sql"), "utf8");
  const walls = () => sql(`select string_agg(p.proname || ':' || p.prosecdef || ':' || pg_get_userbyid(p.proowner) || ':' || coalesce(array_to_string(p.proconfig, ';'), '-'), '|' order by p.proname) from pg_proc p where p.proname in ('case_milestone_refuse_change', 'case_milestone_check_insert', 'case_milestone_decision_check_insert', 'case_milestone_decision_kept')`);
  const after = walls(), CSDL3 = /^case_milestone_check_insert:true:xr_wall_reader:search_path=pg_catalog, public, pg_temp\|/;
  ok("SA1B K12 pass: the migration is in its own folder (named in its rollback); CS-DL3's two functions and the two new ones are SECURITY DEFINER, owned by xr_wall_reader, search_path pinned (PF-12), unchanged by rollback and migration again",
    existsSync(join(MIG, NEW, "migration.sql")) && /DROP COLUMN IF EXISTS "decision_id"/.test(rb) && !/CREATE OR REPLACE/.test(rb) && rb.includes(NEW)
      && !/case_milestone_(refuse_change|check_insert)\(\)/.test(readFileSync(join(MIG, NEW, "migration.sql"), "utf8"))
      && readdirSync(MIG).filter((x) => /^\d{14}_/.test(x) && x.slice(0, 14) === NEW.slice(0, 14)).length === 1 && readdirSync(MIG).some((x) => x.startsWith("20261213140000_"))   // its own stamp, after HUMAN-REVIEW-1's; a later row may follow
      && CSDL3.test(after) && after.split("|").length === 4 && after.split("|").every((f) => /:true:xr_wall_reader:search_path=pg_catalog, public, pg_temp$/.test(f)),
    after);
  const ins = (key: string, decision: string | null, caseId = c11.id) => `insert into case_milestone (id, firm_id, case_id, milestone_key, occurred_on, due_on, note, recorded_by, decision_id) values (gen_random_uuid(), '${FA}', '${caseId}', '${key}', '2026-11-25', '2027-12-31', 'x', 'x', ${decision ? `'${decision}'` : "null"})`;
  const dRefused = decide(c11, "REFUSED", "2026-11-25", "2026-11-29T15:00:00Z");
  ok("SA1B K12 fail: the database refuses a status expiry with no decision, a decision on another step, a refused or another case's decision, a second open one per decision, and a cancel that changes the decision",
    refusedSql(ins("status_expiry", null), /names the decision whose letter gave it/) && refusedSql(ins("other", d11a), /case_milestone_decision_check/)
      && refusedSql(ins("status_expiry", dRefused), /not an approved decision/) && refusedSql(ins("status_expiry", d1), /not an approved decision/)
      && refusedSql(ins("status_expiry", d11b), /case_milestone_status_expiry_open_key/)
      && refusedSql(`update case_milestone set cancelled_at = now(), cancelled_by = 'x', cancel_reason = 'r', decision_id = '${d11a}' where id = '${m11b.id}'`, /recorded step never changes/));
  sql(rb.replace(/^DELETE FROM "_prisma_migrations".*$/m, ""));   // the scratch database is built by psql: no _prisma_migrations
  const rolled = walls();
  execFileSync(join(BIN, "psql"), [URL_, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, NEW, "migration.sql")], { stdio: "ignore" });
  ok("SA1B K12 pass: with status expiry steps kept, rollback leaves CS-DL3's functions as they were and the migration runs again over the kept rows (breaker M1), giving the same walls",
    rolled === after.split("|").filter((f) => /refuse_change|check_insert:/.test(f) && !/decision/.test(f)).join("|") && walls() === after
      && Number(sql(`select count(*) from case_milestone where milestone_key = 'status_expiry' and decision_id is null`)) > 0, { rolled, again: walls() });
} finally {
  await db.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PGA, "--if-exists", SDB]);
}

process.exit(summary() ? 1 : 0);
