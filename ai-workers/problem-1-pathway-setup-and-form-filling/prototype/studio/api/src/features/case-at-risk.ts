// PF-121 part 1 (R1.121; AG-16-32, AG-16-29, AG-16-37): the firm's two switches (Escalation, At-risk marks), the list of
// at-risk cases (refused while At-risk marks is off) and the at-risk sweep on PF-14's runner (api/src/case-deadlines/
// at-risk.ts). The switches sit behind PF-4's guard (a staff session): anyone of the firm reads them, Owner and Admin
// change them (agent/firm-capability:manage); the firm is always the session's, never the request's. The sweep needs no
// other port, so it registers when the app starts. The clock is the system's (P-607).
// PF-121 part 2: one case's marks (GET /api/runtime/cases/:id/at-risk), read whatever the switch: a mark made before the
// switch went off stays in the case's history (AG-16-37), so the case page shows it; the case list's filter reads the
// list above, which is refused while the switch is off.
import { Body, Controller, Get, Inject, Injectable, Param, Put, Req, type OnModuleInit } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { systemClock } from "../../../ports/clock.ts";
import type { JobPort } from "../../../ports/jobs.ts";
import { caseScope, caseScopeWhere } from "../case-access.ts";
import { isoDay } from "../case-deadlines/milestones.ts";
import { AtRiskMarks, FIRM_CAPABILITY_KEY, FIRM_SWITCHES, isFirmSwitch, on, requireOn, type FirmSwitch } from "../case-deadlines/at-risk.ts";
import { CaseRead, Db } from "../core.ts";
import type { Feature } from "../features.ts";
import { FIELD_ERROR_STATUS, fieldsOf } from "../platform/http/input.ts";
import { platformAuditWorkspaceId } from "../platform/identity/audit.ts";
import { AnyStaff, forbidden, PermissionKeys, problem, staffOf, type StaffContext } from "../platform/identity/keys.ts";
import { PlatformJobs } from "../platform/jobs/platform-jobs.ts";
import { readSetting, writeSetting } from "../platform/settings.ts";

type R = { platform?: StaffContext };
/** A change: on or off, nothing else (no reason is asked, AG-16-32; a firm is never named). */
const SwitchBody = z.strictObject({ on: z.boolean() });

@Injectable()
export class FirmSwitches {
  constructor(@Inject(Db) private readonly db: PrismaClient) {}

  /** The server read for other modules (AG-11's routing reads `on(firmId, "escalation")`). */
  on(firmId: string, name: FirmSwitch | "at_risk_marks") { return on(this.db, firmId, name); }

  /** GET /api/platform/firm-switches: both switches of the session's firm, each with its plain line. */
  async read(s: StaffContext) {
    const canChange = s.keys.includes(FIRM_CAPABILITY_KEY);
    const out = [];
    for (const [name, d] of Object.entries(FIRM_SWITCHES)) out.push({ name, label: d.label, on: await readSetting<boolean>(this.db, s.firmId, d.setting.key), words: d.words, canChange });
    return { switches: out };
  }

  /** PUT /api/platform/firm-switches/:switchName { on }: Owner or Admin (the key, checked here too); one audit line per
   *  change through PF-3's writeSetting (actor, before and after); the same value again writes nothing. The name is
   *  looked up before the body is read (PF-28: an unknown name is the one 404, then a bad body is 422). */
  async change(s: StaffContext, name: string, body: unknown) {
    if (!s.keys.includes(FIRM_CAPABILITY_KEY)) forbidden("Only an Owner or Admin can change this switch.");
    if (!isFirmSwitch(name)) problem(404, "Not found", "There is no such switch.", { code: "NOT_FOUND" });
    const b = SwitchBody.safeParse(body ?? {});
    if (!b.success) problem(FIELD_ERROR_STATUS, "Not saved", "Send on: true or false, and nothing else.", { code: "INVALID_BODY", fields: fieldsOf(b.error) });
    const d = FIRM_SWITCHES[name];
    const before = await readSetting<boolean>(this.db, s.firmId, d.setting.key);
    if (before !== b.data.on) await writeSetting(this.db, { firmId: s.firmId, key: d.setting.key, value: b.data.on, by: `staff:${s.staffId}`, workspaceId: await platformAuditWorkspaceId(this.db) });
    return { name, label: d.label, on: b.data.on, changed: before !== b.data.on, words: d.words, canChange: true };
  }

  /** GET /api/runtime/at-risk: the open cases the person may see that carry an at-risk mark on a step still standing,
   *  newest mark first; refused while At-risk marks is off (409 FEATURE_OFF: the case list's filter is not offered). A
   *  mark is never deleted (the case's history keeps it), but a step cancelled as a wrong due date (CS-DL3) no longer puts
   *  its case on this list, and neither does a closed case (Code Review f-0868852b). */
  async atRisk(s: StaffContext) {
    await requireOn(this.db, s.firmId, "at-risk-marks");
    const scope = await caseScope(this.db, { firmId: s.firmId, staffId: s.staffId, keys: s.keys });
    const visible = await this.db.case.findMany({ where: { AND: [caseScopeWhere(scope), { status: "OPEN" }] }, select: { id: true, caseNumber: true } });
    const numbers = new Map(visible.map((c) => [c.id, c.caseNumber]));
    const standing = numbers.size ? await this.db.caseMilestone.findMany({ where: { firmId: s.firmId, caseId: { in: [...numbers.keys()] }, cancelledAt: null }, select: { id: true } }) : [];
    const marks = standing.length ? await this.db.caseAtRisk.findMany({ where: { firmId: s.firmId, caseId: { in: [...numbers.keys()] }, milestoneId: { in: standing.map((m) => m.id) } }, orderBy: [{ markedAt: "desc" }, { id: "asc" }] }) : [];
    const cases = new Map<string, { caseId: string; caseNumber: string | null; marks: { milestoneId: string; dueOn: string; markedAt: string }[] }>();
    for (const m of marks) {
      const c = cases.get(m.caseId) ?? { caseId: m.caseId, caseNumber: numbers.get(m.caseId) ?? null, marks: [] };
      c.marks.push({ milestoneId: m.milestoneId, dueOn: isoDay(m.dueOn), markedAt: m.markedAt.toISOString() });
      cases.set(m.caseId, c);
    }
    return { cases: [...cases.values()] };
  }

  /** GET /api/runtime/cases/:id/at-risk: one case's at-risk marks, oldest first, whatever the switch (history is kept,
   *  AG-16-37), each with whether its step still stands (a step cancelled as a wrong due date no longer puts the case at
   *  risk), and whether the case is at risk now (an open case with a mark on a standing step). A case the person may not
   *  see, or another firm's, is the one 404. `marking` says whether new marks are made now (the switch). */
  async ofCase(s: StaffContext, id: string) {
    if (typeof id !== "string" || !UUID.test(id)) problem(404, "Not found", "No such case in your firm.", { code: "NOT_FOUND" });
    const scope = await caseScope(this.db, { firmId: s.firmId, staffId: s.staffId, keys: s.keys });
    const c = await this.db.case.findFirst({ where: { AND: [caseScopeWhere(scope), { id }] }, select: { id: true, status: true } });
    if (!c) problem(404, "Not found", "No such case in your firm.", { code: "NOT_FOUND" });
    const marks = await this.db.caseAtRisk.findMany({ where: { firmId: s.firmId, caseId: id }, orderBy: [{ markedAt: "asc" }, { id: "asc" }] });
    const standing = new Set(marks.length ? (await this.db.caseMilestone.findMany({ where: { firmId: s.firmId, caseId: id, id: { in: marks.map((m) => m.milestoneId) }, cancelledAt: null }, select: { id: true } })).map((m) => m.id) : []);
    const out = marks.map((m) => ({ milestoneId: m.milestoneId, dueOn: isoDay(m.dueOn), markedAt: m.markedAt.toISOString(), standing: standing.has(m.milestoneId) }));
    return { caseId: id, atRisk: c!.status === "OPEN" && out.some((m) => m.standing), marking: await on(this.db, s.firmId, "at-risk-marks"), marks: out };
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Controller("api/platform/firm-switches")
export class FirmSwitchesController {
  constructor(@Inject(FirmSwitches) private readonly sw: FirmSwitches) {}
  @Get() @AnyStaff("the firm's Escalation and At-risk marks switches (read-only for most staff)")
  read(@Req() r: R) { return this.sw.read(staffOf(r)); }
  @Put(":switchName") @PermissionKeys(FIRM_CAPABILITY_KEY)
  change(@Req() r: R, @Param("switchName") name: string, @Body() b: unknown) { return this.sw.change(staffOf(r), name, b); }
}

@CaseRead()
@Controller("api/runtime/at-risk")
export class CaseAtRiskController {
  constructor(@Inject(FirmSwitches) private readonly sw: FirmSwitches) {}
  @Get() @PermissionKeys("agent/case:show")
  list(@Req() r: R) { return this.sw.atRisk(staffOf(r)); }
}

@CaseRead()
@Controller("api/runtime/cases/:id/at-risk")
export class OneCaseAtRiskController {
  constructor(@Inject(FirmSwitches) private readonly sw: FirmSwitches) {}
  @Get() @PermissionKeys("agent/case:show")
  read(@Req() r: R, @Param("id") id: string) { return this.sw.ofCase(staffOf(r), id); }
}

const registered = new WeakSet<JobPort>();

@Injectable()
export class AtRiskJobs implements OnModuleInit {
  constructor(@Inject(Db) private readonly db: PrismaClient, @Inject(PlatformJobs) private readonly jobs: JobPort) {}
  async onModuleInit() {
    if (registered.has(this.jobs)) return;
    registered.add(this.jobs);
    try { await new AtRiskMarks({ db: this.db, jobs: this.jobs, clock: systemClock }).register({ sweep: true }); }
    catch (e) { registered.delete(this.jobs); throw e; }
  }
}

export default { controllers: [FirmSwitchesController, CaseAtRiskController, OneCaseAtRiskController], providers: [FirmSwitches, AtRiskJobs] } satisfies Feature;
