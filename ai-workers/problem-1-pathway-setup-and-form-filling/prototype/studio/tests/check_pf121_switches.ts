// PF-121 part 1 (R1.121; AG-16-32, AG-16-29, AG-16-37): the firm's two switches (Escalation, At-risk marks) and the
// at-risk sweep, each line of the row's "Done when" part 1 with a pass and a fail. A scratch database (every migration,
// Sample firms), SQL fixture cases and government steps (test data, no immigration value), the services in process on
// fakeJobs and a FakeClock; the switch's change time is set by SQL where a test needs a deadline missed before or after
// it. US$0, no model call.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf121_switches.ts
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
import { AT_RISK_SWEEP_JOB, AtRiskMarks, on } from "../api/src/case-deadlines/at-risk.ts";
import { CaseAtRiskController, FirmSwitches, FirmSwitchesController } from "../api/src/features/case-at-risk.ts";
import { PLATFORM_ACCESS } from "../api/src/platform/identity/keys.ts";
import { withFirm } from "../api/src/platform/firm-scope.ts";
import { FakeClock } from "../ports/clock.ts";
import { fakeJobs } from "../ports/jobs.ts";
import { EVENT } from "../ports/events.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const MIG = join(import.meta.dirname, "..", "prisma", "migrations"), NEW = "20261203115100_shared__pf121_case_at_risk";
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PGA = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"], SDB = `xr_studio_pf121_${process.pid}`, URL_ = `postgresql://xr_studio@127.0.0.1:54329/${SDB}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL_, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sqlFile = (f: string, single = false) => execFileSync(join(BIN, "psql"), [URL_, "-X", "-v", "ON_ERROR_STOP=1", "-q", ...(single ? ["-1"] : []), "-f", f], { stdio: "ignore" });
const refusedSql = (q: string, re: RegExp) => { try { sql(q); return false; } catch (e) { return re.test(String((e as { stderr?: string }).stderr ?? e)); } };
/** An HttpException's status and body, or null when the call passed. */
const answer = async (p: Promise<unknown>): Promise<{ status: number; body: Record<string, unknown> } | null> => { try { await p; return null; } catch (e) { const x = e as { getStatus?: () => number; getResponse?: () => unknown }; return x.getStatus ? { status: x.getStatus(), body: x.getResponse!() as Record<string, unknown> } : { status: 500, body: { error: String(e) } }; } };

execFileSync(join(BIN, "dropdb"), [...PGA, "--if-exists", SDB]); execFileSync(join(BIN, "createdb"), [...PGA, SDB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) sqlFile(join(MIG, d, "migration.sql"));
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL_, options: "-c TimeZone=UTC" }) });

try {
  await seedSampleFirms(db);
  const firm = async (key: string) => (await db.platformFirm.findUniqueOrThrow({ where: { key } })).id, staff = async (actorId: string) => (await db.platformStaff.findUniqueOrThrow({ where: { actorId } })).id;
  const [FA, FB, REP, OFF, SECOND, SOLO] = [await firm("sample-firm"), await firm("sample-solo"), await staff("user-R"), await staff("user-O"), await staff("user-T"), await staff("user-S")];
  const keysOf = (role: string) => sql(`select string_agg(permission_key, ',') from platform_role_permission where role = '${role}'`).split(",");
  const ctx = (firmId: string, firmKey: string, staffId: string, role: string) => ({ staffId, firmId, firmKey, roles: [role], keys: keysOf(role), duties: [], authTime: 0, via: "local" }) as never;
  const OWNER_A = ctx(FA, "sample-firm", REP, "OWNER"), ADMIN_A = ctx(FA, "sample-firm", SECOND, "ADMIN"), OFFICER_A = ctx(FA, "sample-firm", OFF, "CASE_OFFICER"), OWNER_B = ctx(FB, "sample-solo", SOLO, "OWNER");
  const sw = new FirmSwitches(db);
  const asA = <T>(fn: () => Promise<T>) => withFirm(FA, fn), asB = <T>(fn: () => Promise<T>) => withFirm(FB, fn);
  const lines = (firmId: string, key: string) => sql(`select count(*) from audit_event where action = 'platform.setting.change' and entity_key = '${firmId}:${key}'`);
  const lastLine = (firmId: string, key: string) => JSON.parse(sql(`select json_build_object('actor', actor, 'detail', detail) from audit_event where action = 'platform.setting.change' and entity_key = '${firmId}:${key}' order by at desc limit 1`) || "null");
  /** A change of At-risk marks at a chosen time, as PF-3's audit trail holds it (a copy of the firm's last real line of
   *  the switch with that time and new value), and the stored value to match: the sweep reads the switch's value at a
   *  deadline's missed instant from these lines, so a test can place a change before or after it. */
  const changeAt = (firmId: string, to: boolean, at: string) => {
    sql(`insert into audit_event (id, workspace_id, at, actor, action, entity, entity_key, summary, detail, firm_id)
      select gen_random_uuid(), workspace_id, '${at}', actor, action, entity, entity_key, summary, jsonb_set(jsonb_set(detail, '{from}', '${!to}'), '{to}', '${to}'), firm_id
      from audit_event where action = 'platform.setting.change' and entity_key = '${firmId}:case.at_risk_marks' order by at desc limit 1`);
    sql(`update platform_firm_setting set value = '${to}' where firm_id = '${firmId}' and key = 'case.at_risk_marks'`);
  };

  // ---------------------------------------------------------------- the migration (M)
  ok("PF-121 M pass: the migration applies: case_at_risk with its unique step, its rollback file, and insert-only triggers",
    existsSync(join(MIG, NEW, "rollback.sql")) && readdirSync(MIG).includes(NEW)
      && sql(`select string_agg(tgname, ',' order by tgname) from pg_trigger where tgrelid = 'case_at_risk'::regclass and not tgisinternal`) === "0_pf12_firm_first,case_at_risk_insert,case_at_risk_no_delete,case_at_risk_no_truncate,case_at_risk_no_update"   /* CS-W4 part 1: walled, the first gate */
      && sql(`select count(*) from pg_indexes where tablename = 'case_at_risk' and indexname = 'case_at_risk_milestone_id_key'`) === "1");

  // ---------------------------------------------------------------- S1: both on for a new firm; on() reads the stored value
  ok("PF-121 S1 pass: both switches read on for a new firm (no stored value: the default), through the API read and on()",
    sql(`select count(*) from platform_firm_setting where key in ('case.escalation', 'case.at_risk_marks')`) === "0"
      && JSON.stringify((await asA(() => sw.read(OWNER_A))).switches.map((s) => [s.name, s.on])) === '[["escalation",true],["at-risk-marks",true]]'
      && (await on(db, FB, "escalation")) && (await sw.on(FB, "at_risk_marks")));
  ok("PF-121 S1 fail: on() refuses a name that is not a switch, never a silent true", (await answer(on(db, FA, "ai" as never))) !== null);

  // ---------------------------------------------------------------- S2: Owner and Admin toggle, one audit line each; Case Officer 403
  const put = Reflect.getMetadata(PLATFORM_ACCESS, FirmSwitchesController.prototype.change), get = Reflect.getMetadata(PLATFORM_ACCESS, FirmSwitchesController.prototype.read);
  ok("PF-121 S2 routes: PUT /api/platform/firm-switches/:switchName needs agent/firm-capability:manage; GET is any staff; the at-risk list needs agent/case:show",
    Reflect.getMetadata(PATH_METADATA, FirmSwitchesController) === "api/platform/firm-switches" && Reflect.getMetadata(METHOD_METADATA, FirmSwitchesController.prototype.change) === RequestMethod.PUT
      && put?.kind === "keys" && put.keys.join() === "agent/firm-capability:manage" && get?.kind === "any-staff"
      && Reflect.getMetadata(PLATFORM_ACCESS, CaseAtRiskController.prototype.list)?.keys?.join() === "agent/case:show");
  ok("PF-121 S2 keys: Owner and Admin hold agent/firm-capability:manage, a Case Officer does not (PF-3's grants)",
    keysOf("OWNER").includes("agent/firm-capability:manage") && keysOf("ADMIN").includes("agent/firm-capability:manage") && !keysOf("CASE_OFFICER").includes("agent/firm-capability:manage"));
  const off1 = await asA(() => sw.change(OWNER_A, "at-risk-marks", { on: false }));
  const l1 = lastLine(FA, "case.at_risk_marks");
  ok("PF-121 S2 pass: an Owner turns At-risk marks off: one audit line with the actor and before (true) and after (false), no reason asked",
    off1.on === false && off1.changed && lines(FA, "case.at_risk_marks") === "1" && l1.actor === `staff:${REP}` && l1.detail.from === true && l1.detail.to === false && !("reason" in l1.detail) && !(await on(db, FA, "at-risk-marks")), l1);
  await asA(() => sw.change(OWNER_A, "at-risk-marks", { on: true }));
  ok("PF-121 S2 pass: the Owner turns it on again: a second line, false to true", lines(FA, "case.at_risk_marks") === "2" && lastLine(FA, "case.at_risk_marks").detail.from === false && (await on(db, FA, "at-risk-marks")));
  await asA(() => sw.change(ADMIN_A, "escalation", { on: false })); const e1 = lastLine(FA, "case.escalation");
  await asA(() => sw.change(ADMIN_A, "escalation", { on: true })); const e2 = lastLine(FA, "case.escalation");
  ok("PF-121 S2 pass: an Admin turns Escalation off and on: two lines, each with the Admin as actor and its before and after",
    lines(FA, "case.escalation") === "2" && e1.actor === `staff:${SECOND}` && e1.detail.from === true && e1.detail.to === false && e2.detail.from === false && e2.detail.to === true && (await on(db, FA, "escalation")));
  const same = await asA(() => sw.change(OWNER_A, "escalation", { on: true }));
  ok("PF-121 S2 fail: saving the value it already has is no change: no line", same.changed === false && lines(FA, "case.escalation") === "2");
  const co = await answer(asA(() => sw.change(OFFICER_A, "at-risk-marks", { on: false })));
  ok("PF-121 S2 fail: a Case Officer gets 403 and no line is written; the switch stays on", co?.status === 403 && lines(FA, "case.at_risk_marks") === "2" && (await on(db, FA, "at-risk-marks")), co);
  const coRead = await asA(() => sw.read(OFFICER_A));
  ok("PF-121 S2 pass: a Case Officer still reads both switches, marked as not changeable", coRead.switches.length === 2 && coRead.switches.every((s) => s.canChange === false && s.on === true));
  const bad = await answer(asA(() => sw.change(OWNER_A, "at-risk-marks", { on: false, reason: "x" }))), notBool = await answer(asA(() => sw.change(OWNER_A, "at-risk-marks", { on: "no" }))), unknown = await answer(asA(() => sw.change(OWNER_A, "ai", { on: false })));
  ok("PF-121 S2 fail: a body with anything but on (a reason), a non-boolean, or an unknown switch is refused and writes nothing",
    bad?.status === 422 && notBool?.status === 422 && unknown?.status === 404 && lines(FA, "case.at_risk_marks") === "2", { bad, notBool, unknown });

  const [ar0, es0] = [Number(lines(FA, "case.at_risk_marks")), Number(lines(FA, "case.escalation"))];
  await asA(() => sw.change(ADMIN_A, "at-risk-marks", { on: false })); const a1 = lastLine(FA, "case.at_risk_marks");
  await asA(() => sw.change(ADMIN_A, "at-risk-marks", { on: true })); const a2 = lastLine(FA, "case.at_risk_marks");
  await asA(() => sw.change(OWNER_A, "escalation", { on: false })); const o1 = lastLine(FA, "case.escalation");
  await asA(() => sw.change(OWNER_A, "escalation", { on: true })); const o2 = lastLine(FA, "case.escalation");
  ok("PF-121 S2 pass: the other two pairs: an Admin turns At-risk marks and an Owner Escalation off and on, one line per change with that actor (review round 1 N2)",
    Number(lines(FA, "case.at_risk_marks")) === ar0 + 2 && Number(lines(FA, "case.escalation")) === es0 + 2 && a1.actor === `staff:${SECOND}` && a1.detail.to === false && a2.detail.to === true
      && o1.actor === `staff:${REP}` && o1.detail.to === false && o2.detail.to === true && (await on(db, FA, "at-risk-marks")) && (await on(db, FA, "escalation")));

  // ---------------------------------------------------------------- S3: firm B isolated
  const firmIdInBody = await answer(asA(() => sw.change(OWNER_A, "escalation", { on: false, firmId: FB })));
  await asA(() => sw.change(OWNER_A, "at-risk-marks", { on: false }));
  ok("PF-121 S3 pass: firm A's change leaves firm B's switches on and writes no line for firm B", (await on(db, FB, "at-risk-marks")) && (await on(db, FB, "escalation")) && lines(FB, "case.at_risk_marks") === "0" && lines(FB, "case.escalation") === "0"
    && (await asB(() => sw.read(OWNER_B))).switches.every((s) => s.on === true));
  ok("PF-121 S3 fail: firm A cannot name firm B (a firmId in the body is refused 422; the firm is always the session's)", firmIdInBody?.status === 422 && (await on(db, FB, "escalation")) && (await on(db, FA, "escalation")), firmIdInBody);
  await asA(() => sw.change(OWNER_A, "at-risk-marks", { on: true }));

  // ---------------------------------------------------------------- the sweep's fixtures
  const clock = new FakeClock("2027-02-20T12:00:00.000Z"), jobs = fakeJobs(clock), marks = new AtRiskMarks({ db, jobs, clock });
  await marks.register({ sweep: true });   // the sweep on the runner: each clock step runs its 10-minute schedule
  const W = randomUUID(), CMB = randomUUID();
  sql(`set session_replication_role = replica; insert into workspace (id, key, label) values ('${W}', 'pf121-${process.pid}', 'PF-121 check')`);
  let n = 0;
  const newCase = (fk = "sample-firm", fid = FA) => {
    const id = randomUUID();
    sql(`set session_replication_role = replica; insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, firm_key, firm_id) values ('${id}', '${W}', '${CMB}', 'user-P', 'user-O', 'C-2027-${String(++n).padStart(5, "0")}', '${fk}', '${fid}')`);
    return id;
  };
  const step = (caseId: string, due: string, fid = FA) => sql(`insert into case_milestone (id, firm_id, case_id, milestone_key, occurred_on, due_on, recorded_by) values (gen_random_uuid(), '${fid}', '${caseId}', 'biometrics', '2027-01-01', '${due}', 'staff:${REP}') returning id`).split("\n")[0];
  const markCount = (mid: string) => Number(sql(`select count(*) from case_at_risk where milestone_id = '${mid}'`));
  const eventCount = (mid: string) => Number(sql(`select count(*) from module_event where type = '${EVENT.CASE_AT_RISK_MARKED}' and payload->>'milestoneId' = '${mid}'`));
  // Every change above was made now (Dec 2026), before every deadline below, and left the switch on.

  // ---------------------------------------------------------------- S4: marks on
  const c1 = newCase(), m1 = step(c1, "2027-02-18"), mToday = step(c1, "2027-02-20"), mLater = step(c1, "2027-03-01");
  const made1 = await marks.sweep();
  ok("PF-121 S4 pass: marks on: a passed government deadline gives one mark and one case.at_risk_marked event on its case",
    made1 === 1 && markCount(m1) === 1 && eventCount(m1) === 1 && sql(`select subject_id from module_event where type = '${EVENT.CASE_AT_RISK_MARKED}' and payload->>'milestoneId' = '${m1}'`) === c1, made1);
  ok("PF-121 S4 fail: a deadline due today or later is not passed: no mark, no event", markCount(mToday) === 0 && markCount(mLater) === 0 && eventCount(mToday) === 0);
  const made2 = await marks.sweep();
  ok("PF-121 S4 fail: a second sweep adds no mark and no event", made2 === 0 && markCount(m1) === 1 && eventCount(m1) === 1, made2);
  await clock.set(new Date("2027-02-21T12:00:00.000Z"));
  ok("PF-121 S4 pass: the next day, today's deadline has passed and the runner's scheduled sweep gives it its one mark",
    jobs.jobs.some((j) => j.name === AT_RISK_SWEEP_JOB && j.status === "done") && markCount(mToday) === 1 && eventCount(mToday) === 1 && markCount(m1) === 1);
  const cClosed = newCase(), mClosed = step(cClosed, "2027-02-10"); sql(`set session_replication_role = replica; update runtime_case set status = 'CLOSED', closed_at = now(), close_outcome = 'CLOSED_BY_STAFF', closed_reason = 'test' where id = '${cClosed}'`);
  const cCancel = newCase(), mCancel = step(cCancel, "2027-02-10"); sql(`update case_milestone set cancelled_at = now(), cancelled_by = 'staff:${REP}', cancel_reason = 'wrong date' where id = '${mCancel}'`);
  await marks.sweep();
  ok("PF-121 S4 fail: a closed case's or a cancelled step's passed deadline is not marked", markCount(mClosed) === 0 && markCount(mCancel) === 0);
  ok("PF-121 S4 fail: the database keeps a mark (update and delete refused) and refuses a mark naming another firm",
    refusedSql(`update case_at_risk set due_on = '2027-01-01' where milestone_id = '${m1}'`, /an at-risk mark is kept/) && refusedSql(`delete from case_at_risk where milestone_id = '${m1}'`, /an at-risk mark is kept/)
      && refusedSql(`insert into case_at_risk (id, firm_id, case_id, milestone_id, due_on) values (gen_random_uuid(), '${FB}', '${c1}', '${mLater}', '2027-03-01')`, /is not the firm of case/));

  // ---------------------------------------------------------------- S5: marks off; off keeps old marks; on never back-marks
  await asA(() => sw.change(OWNER_A, "at-risk-marks", { on: false }));   // a real change now: off before every deadline below
  await clock.set(new Date("2027-02-22T12:00:00.000Z"));
  const c2 = newCase(), mOff = step(c2, "2027-02-21");   // missed at the start of 22 Feb (Toronto), while off
  await marks.sweep();
  ok("PF-121 S5 fail: marks off: a deadline missed while off makes no mark and no event", markCount(mOff) === 0 && eventCount(mOff) === 0);
  ok("PF-121 S5 pass: switching off keeps the marks made before (case history keeps them)", markCount(m1) === 1 && markCount(mToday) === 1 && eventCount(m1) === 1);
  const offList = await answer(asA(() => sw.atRisk(OWNER_A)));
  ok("PF-121 S5 fail: the API refuses the at-risk list while At-risk marks is off (409 FEATURE_OFF, naming Settings › Advanced)", offList?.status === 409 && offList.body.code === "FEATURE_OFF" && /Settings › Advanced/.test(String(offList.body.detail)), offList);
  changeAt(FA, true, "2027-02-22T14:00:00Z");   // switched on at 14:00Z on 22 Feb, after mOff was missed (05:00Z, Toronto midnight)
  await marks.sweep();
  ok("PF-121 S5 fail: switching on does not mark a deadline missed while off", markCount(mOff) === 0 && eventCount(mOff) === 0);
  await clock.set(new Date("2027-02-24T12:00:00.000Z"));
  const mAfterOn = step(c2, "2027-02-23");   // missed at the start of 24 Feb, after the switch went on
  await marks.sweep();
  ok("PF-121 S5 pass: a deadline missed after switching on is marked", markCount(mAfterOn) === 1 && eventCount(mAfterOn) === 1 && markCount(mOff) === 0);
  // A Case Officer of a firm where each person sees their own cases (no view.all): none of these, then c1 once on its team.
  const ownOnly = { ...(OFFICER_A as object), keys: keysOf("CASE_OFFICER").filter((k) => k !== "agent/case:view.all") } as never;
  const onList = await asA(() => sw.atRisk(OWNER_A)), officerNone = await asA(() => sw.atRisk(ownOnly));
  sql(`set session_replication_role = replica; insert into case_team_member (id, workspace_id, case_id, user_id, role, assigned_by) values (gen_random_uuid(), '${W}', '${c1}', 'user-O', 'OFFICER', 'seed:pf121')`);
  const officerOne = await asA(() => sw.atRisk(ownOnly));
  ok("PF-121 S5 fail: a person who sees only their own cases gets none of these, then only the case they are on (review round 1 N3)",
    officerNone.cases.length === 0 && officerOne.cases.map((c) => c.caseId).join() === c1, { officerNone, officerOne });
  ok("PF-121 S5 pass: with marks on, the API lists the at-risk cases the person may see (the Owner: both; firm B's list holds none of them)",
    onList.cases.map((c) => c.caseId).sort().join() === [c1, c2].sort().join() && onList.cases.find((c) => c.caseId === c1)!.marks.length === 2
      && (await asB(() => sw.atRisk(OWNER_B))).cases.length === 0, onList);

  // ---------------------------------------------------------------- S5b: the switch's value at the missed instant (review round 1 I1)
  const cR = newCase(), mR = step(cR, "2027-02-24"), mW = step(cR, "2027-02-25"), mZ = step(cR, "2027-02-26");
  changeAt(FA, false, "2027-02-25T05:03:00Z"); changeAt(FA, true, "2027-02-25T05:20:00Z");   // mR missed at 05:00Z on 25 Feb, while on
  changeAt(FA, false, "2027-02-26T04:55:00Z"); changeAt(FA, true, "2027-02-26T05:20:00Z");   // mW missed at 05:00Z on 26 Feb, while off
  changeAt(FA, false, "2027-02-26T12:00:00Z"); changeAt(FA, true, "2027-02-27T03:00:00Z");   // mZ missed at 05:00Z on 27 Feb (Toronto), after 03:00Z on
  await clock.set(new Date("2027-02-28T12:00:00.000Z"));
  ok("PF-121 S5b pass: a deadline missed while on is marked even when the switch went off and on again before the sweep ran", markCount(mR) === 1 && eventCount(mR) === 1);
  ok("PF-121 S5b fail: a deadline missed in the minutes the switch was off is not marked, though it is on again at the sweep", markCount(mW) === 0 && eventCount(mW) === 0);
  ok("PF-121 S5b pass: a deadline is missed at midnight in the firm's zone, not UTC's: on at 03:00Z, missed at 05:00Z, marked (review round 1 N4)", markCount(mZ) === 1 && eventCount(mZ) === 1);
  // Code Review f-0868852b: the list leaves out a cancelled step's mark and a closed case; the marks themselves stay.
  const before = await asA(() => sw.atRisk(OWNER_A));
  sql(`update case_milestone set cancelled_at = now(), cancelled_by = 'staff:${REP}', cancel_reason = 'wrong due date' where id = '${m1}'`);
  sql(`set session_replication_role = replica; update runtime_case set status = 'CLOSED', closed_at = now(), close_outcome = 'CLOSED_BY_STAFF', closed_reason = 'test' where id = '${cR}'`);
  const after = await asA(() => sw.atRisk(OWNER_A)), c1After = after.cases.find((c) => c.caseId === c1);
  ok("PF-121 S5c pass: before a cancel and a close, the list holds the case's two marks and the case with the two newest marks",
    before.cases.find((c) => c.caseId === c1)?.marks.length === 2 && before.cases.some((c) => c.caseId === cR), before);
  ok("PF-121 S5c fail: a step cancelled as a wrong due date no longer lists its mark, and a closed case is not listed; both marks stay in the table",
    c1After?.marks.map((m) => m.milestoneId).join() === mToday && !after.cases.some((c) => c.caseId === cR) && markCount(m1) === 1 && markCount(mR) === 1, after);

  // ---------------------------------------------------------------- S6: marks do not depend on Escalation; firm B's own switch
  await asA(() => sw.change(OWNER_A, "escalation", { on: false }));
  const c3 = newCase(), mEsc = step(c3, "2027-02-23");
  await marks.sweep();
  ok("PF-121 S6 pass: marks are made the same with Escalation off", !(await on(db, FA, "escalation")) && markCount(mEsc) === 1 && eventCount(mEsc) === 1);
  await asA(() => sw.change(OWNER_A, "escalation", { on: true }));
  await asB(() => sw.change(OWNER_B, "at-risk-marks", { on: false }));   // a real change now: firm B off before its deadline
  const cB = newCase("sample-solo", FB), mB = step(cB, "2027-02-23", FB), cA = newCase(), mA = step(cA, "2027-02-23");
  await marks.sweep();
  ok("PF-121 S6 fail: firm B's switch off stops firm B's marks only; firm A's same-day deadline is marked", markCount(mB) === 0 && markCount(mA) === 1 && (await on(db, FA, "at-risk-marks")));

  // ---------------------------------------------------------------- M: rollback, then apply again
  sqlFile(join(MIG, NEW, "rollback.sql"), true);
  const gone = sql(`select to_regclass('public.case_at_risk') is null and to_regprocedure('case_at_risk_check_insert()') is null and to_regprocedure('case_at_risk_refuse_change()') is null`);
  sqlFile(join(MIG, NEW, "rollback.sql"), true);   // a second run changes nothing
  ok("PF-121 M pass: the rollback drops the table and both functions (twice is safe); the switches' settings rows stay", gone === "t" && sql(`select count(*) from platform_firm_setting where key = 'case.at_risk_marks'`) === "2");
  sqlFile(join(MIG, NEW, "migration.sql"), true);
  ok("PF-121 M fail: after the rollback the migration applies again cleanly (an empty table, its triggers back)",
    sql(`select count(*) from case_at_risk`) === "0" && sql(`select count(*) from pg_trigger where tgrelid = 'case_at_risk'::regclass and not tgisinternal`) === "4"
      && /DROP TABLE IF EXISTS "case_at_risk"/.test(readFileSync(join(MIG, NEW, "rollback.sql"), "utf8")));
} finally {
  await db.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PGA, "--if-exists", SDB]);
}

process.exit(summary() ? 1 : 0);
