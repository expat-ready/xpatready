// SA1B-KEYDATES (GJ14 "Renewal or extension"; SA-1B-104 rules 2-4, SA-1B-157, SA-1B-233 rule 4): the status expiry
// staff type from an approved decision's letter becomes one government step (case_milestone, key status_expiry) with
// staff reminders 30, 15, 7 and 2 days before (Sample, contracts/milestones.ts STATUS_REMINDER_DAYS). Typed, never
// computed (P-170). The line, its audit line, its event and its reminders are CS-DL3's (./case-milestones.ts, whose
// helpers this uses; ../case-deadlines/reminders.ts arms on the same event). No new table; the step's decision_id is
// migration 20261213150100_cases__sa1b_keydates_decision.
import { Body, Controller, Inject, Injectable, Param, Post, Req } from "@nestjs/common";
import { createHash } from "node:crypto";
import type { z } from "zod";
import { RecordStatusExpiryBody, STATUS_EXPIRY_KEY, type MilestoneView } from "../../../contracts/milestones.ts";
import { EVENT } from "../../../ports/events.ts";
import { isoDay } from "../case-deadlines/milestones.ts";
import { deadlineDay } from "../case-stages.ts";
import { CaseRead } from "../core.ts";
import type { Feature } from "../features.ts";
import { idParam } from "../platform/http/input.ts";
import { PermissionKeys, problem, staffOf, type StaffContext } from "../platform/identity/keys.ts";
import { CaseMilestones } from "./case-milestones.ts";

const notFound = (what: string): never => problem(404, "Not found", `No such ${what} in your firm.`, { code: "NOT_FOUND" });
const conflict = (detail: string, code: string): never => problem(409, "Not possible now", detail, { code });
/** A body read through its schema: the first failed check answers 400 at its field. */
function parsed<S extends z.ZodType>(schema: S, b: unknown): z.infer<S> {
  const r = schema.safeParse(b && typeof b === "object" && !Array.isArray(b) ? b : {});
  if (r.success) return r.data;
  const i = r.error.issues[0], field = String(i.path[0] ?? "body");
  return problem(400, "Check the details", i.message, { code: "INVALID", fields: { [field]: i.message } });
}

@Injectable()
export class CaseStatusExpiry {
  constructor(@Inject(CaseMilestones) private readonly ms: CaseMilestones) {}

  /** SA1B-KEYDATES (GJ14; SA-1B-104 rules 2-4, SA-1B-157, SA-1B-233 rule 4): POST …/milestones/status-expiry. The status
   *  expiry staff type from an approved decision's letter (never computed, P-170) becomes one government step, key
   *  `status_expiry`, letter date = the decision's date, due = the expiry; its staff reminders (30, 15, 7, 2 days before,
   *  Sample) are armed by the same `case.milestone_recorded` sweep as every step; the step names its decision. Refused:
   *  another firm's case or an unknown decision 404; a closed case, a refusal, a decision corrected since, or a status
   *  expiry already open on the same filing (one person's application) 409
   *  (cancel it first: the earlier line stays as history, SA-1B-104 rule 3); a date before today in the firm's zone or
   *  before the decision 422. Nothing is written on any refusal. */
  async record(ctx: StaffContext, caseId: string, body: unknown): Promise<MilestoneView> {
    const b = parsed(RecordStatusExpiryBody, body), key = b.idempotencyKey ?? null;
    const fingerprint = createHash("sha256").update(JSON.stringify([STATUS_EXPIRY_KEY, b.decisionId, b.expiresOn, b.reference ?? null])).digest("hex");
    const { row, c, replayed } = await this.ms.run(async (tx) => {
      const c = await this.ms.caseOf(tx, ctx, caseId, true);
      if (key) {
        const again = await tx.caseMilestone.findUnique({ where: { caseId_idempotencyKey: { caseId: c.id, idempotencyKey: key } } });
        if (again && again.idempotencyFingerprint !== fingerprint) conflict("This idempotency key was already used for a different step; nothing was recorded. Use a new key.", "IDEMPOTENCY_KEY_REUSED");
        if (again) return { row: again, c, replayed: true };
      }
      if (c.status !== "OPEN") conflict("This case is closed: reopen it to record a status expiry.", "CASE_CLOSED");
      const d = await tx.caseDecision.findFirst({ where: { id: b.decisionId, caseId: c.id, firmId: c.firmId, kind: "DECISION" }, select: { id: true, filingId: true, outcome: true, decidedOn: true, recordedAt: true } });
      if (!d) return notFound("decision on this case");
      // QA-1210 (GJ14-FIX): "a later decision on the same filing" is compared in the database, row against row. recorded_at
      // is stamped by now() in microseconds; the Date Prisma reads back keeps milliseconds, so comparing with it made every
      // decision recorded by the app count as later than itself (409 on the filing's only decision).
      const [{ later }] = await tx.$queryRaw<{ later: number }[]>`
        select count(*)::int as later from case_decision x join case_decision d on d.id = ${d.id}::uuid
         where x.case_id = d.case_id and x.firm_id = d.firm_id and x.filing_id is not distinct from d.filing_id and x.kind = 'DECISION'
           and (x.recorded_at > d.recorded_at or (x.recorded_at = d.recorded_at and x.id > d.id))`;
      if (later) conflict("This decision was corrected since: use the filing's latest decision.", "DECISION_SUPERSEDED");
      if (d.outcome !== "APPROVED") conflict("A refusal gives no status date: nothing was recorded.", "DECISION_REFUSED");
      const decided = isoDay(d.decidedOn), { today } = await deadlineDay(tx as never, this.ms.clock, c.firmKey);
      if (b.expiresOn < today) problem(422, "Date already passed", `The status expiry ${b.expiresOn} is before today (${today}): a status that has already ended gives no reminders. Check the date on the letter.`, { code: "DATE_PAST", fields: { expiresOn: "Before today." } });
      // Breaker m3: a mistyped year (2207 for 2027) would queue reminders for centuries. Sample limit: 10 years after today
      // (SA1B-KEYDATES, not from an official source; a status longer than that is entered when nearer).
      const limit = `${Number(today.slice(0, 4)) + 10}${today.slice(4)}`;
      if (b.expiresOn > limit) problem(422, "Date too far ahead", `The status expiry ${b.expiresOn} is more than 10 years after today (${today}). Check the year on the letter.`, { code: "DATE_TOO_FAR", fields: { expiresOn: "More than 10 years ahead." } });
      if (b.expiresOn < decided) problem(422, "Date before the decision", `The status expiry ${b.expiresOn} is before the decision's date (${decided}). Check the date on the letter.`, { code: "BEFORE_DECISION", fields: { expiresOn: "Before the decision's date." } });
      // One open status expiry per filing (one person's application), never per case: a family case keeps each person's
      // date (fresh review I1). A corrected decision is a new row on the same filing, so it is counted too.
      const ofFiling = (await tx.caseDecision.findMany({ where: { caseId: c.id, firmId: c.firmId, filingId: d.filingId, kind: "DECISION" }, select: { id: true } })).map((x) => x.id);
      const open = await tx.caseMilestone.findFirst({ where: { caseId: c.id, firmId: c.firmId, milestoneKey: STATUS_EXPIRY_KEY, cancelledAt: null, decisionId: { in: ofFiling } }, select: { id: true } });
      if (open) conflict("This filing already has a status expiry. Cancel it with a reason first (it stays in the history), then record the new one.", "STATUS_EXPIRY_EXISTS");
      const row = await tx.caseMilestone.create({ data: {
        firmId: c.firmId, caseId: c.id, milestoneKey: STATUS_EXPIRY_KEY, occurredOn: d.decidedOn, dueOn: new Date(`${b.expiresOn}T00:00:00Z`),
        reference: b.reference ?? null, note: null, decisionId: d.id, recordedBy: `staff:${ctx.staffId}`, idempotencyKey: key, idempotencyFingerprint: key ? fingerprint : null,
      } });
      await this.ms.record_(tx, ctx, c, "case.milestone_recorded", `status expiry recorded from the decision (due ${b.expiresOn})`, row.id, STATUS_EXPIRY_KEY, EVENT.CASE_MILESTONE_RECORDED);
      return { row, c, replayed: false };
    });
    const v = (await this.ms.view([row], c))[0];
    return replayed ? { ...v, replayed: true } : v;
  }
}

type R = { platform?: StaffContext };

@CaseRead()
@Controller("api/runtime/cases/:id/milestones/status-expiry")
export class CaseStatusExpiryController {
  constructor(@Inject(CaseStatusExpiry) private readonly svc: CaseStatusExpiry) {}

  @Post() @PermissionKeys("agent/case:edit")
  record(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.svc.record(staffOf(r), idParam(id, "case"), b); }
}

export default { controllers: [CaseStatusExpiryController], providers: [CaseStatusExpiry] } satisfies Feature;
