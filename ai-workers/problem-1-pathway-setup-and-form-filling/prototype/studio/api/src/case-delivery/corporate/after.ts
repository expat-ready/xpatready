// CS-98d part 2 (R1.98; brief night/briefs/2026-12-19-2.md; BACKLOG CS-98d): an LMIA file after its submission, API only.
// Requirements: AG-17-37@6f0f2a4b (log officer contact, with a response deadline that makes a dated item for the file
// owner: the summary's "Answer the officer"), AG-17-38 (after-checks.ts: the MAJOR when no required channel is posted),
// AG-17-40 (SA1B-D132; the validity clock from the decision date on ESDC's letter, its length and reminder lead times
// from the release's validity table), AG-17-41@0b4e6a0c (Re-apply after a refusal or a withdrawal: a NEW LMIA file on the
// current release, with an optional "Copy from a previous LMIA" of the job details and positions, and a case-to-case link
// REAPPLICATION_OF to the earlier file).
//   * Keys: agent/case:submit for officer contact (US-22 groups it with the submission), agent/case:create for Re-apply
//     (it opens a file), agent/case:show for the read. No new key.
//   * Lead 21's answers on CS-98d (product/screens/CS-98d/answers-pr2.md on lead/2026-12-18-l21b): the refusal's
//     root cause (agent/case:record-decision; one additive column, corp_job.refusal_root_cause_ref), the processing fee
//     read as "not known" (option (c): no release carries its per-position line yet), and ClientMoneyFeeOfferPort with
//     its fake (ports/client-money.ts), unbound here: the file says the fee is not on an invoice.
//   * Validity reminders: keyed JobPort jobs, one per lead time of a CITED validity row (a Sample row arms none), planned
//     after the decision commits; the job tells the file's current officer and lead representative through NotificationPort
//     (kind CASE_MILESTONE_DEADLINE: a government step's due date, the existing kind, so no web label is added), and only
//     while today's state still plans that very key (the file open, the same decision, the same end date: AG-13-14).
//   * Every write locks the case row first (as decision.ts), then reads, writes, one audit line, recomputeStep, commit.
//     Another firm's file is 404 (BR-20); a case the viewer may not see (CS-K3) is 404 too.
// No immigration value is typed here. US$0.
import { HttpException, Inject, Injectable } from "@nestjs/common";
import type { Prisma, PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";
import { z } from "zod";
import { Audit, Db, Workspace } from "../../core.ts";
import { caseScope, caseScopeWhere } from "../../case-access.ts";
import { deadlineDay } from "../../case-stages.ts";
import { REMINDER_TIME } from "../../case-deadlines/plan.ts";
import { localDate, readFirmCalendar, zonedInstant } from "../../platform/calendar/working-days.ts";
import { firmScope, withFirm } from "../../platform/firm-scope.ts";
import { problem, type StaffContext } from "../../platform/identity/keys.ts";
import { logPort } from "../../platform/observability/log.ts";
import type { ClockPort } from "../../../../ports/clock.ts";
import type { JobPort, JobRun } from "../../../../ports/jobs.ts";
import { NOTIFICATION_KIND, type NotificationPort } from "../../../../ports/notifications.ts";
import type { ClientMoneyFeeOfferPort } from "../../../../ports/client-money.ts";
import { refsOf } from "./advertising-clock.ts";
import { validityOf, type ValidityClock } from "./after-checks.ts";
import { CorporateSetup } from "./setup.ts";
import { recomputeStep } from "./step.ts";
import { factsOf } from "./summary.ts";

type Tx = Prisma.TransactionClient;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = (what = "LMIA file"): never => problem(404, "Not found", `No such ${what} in your firm.`, { code: "NOT_FOUND" });
const conflict = (detail: string, code: string): never => problem(409, "Not possible now", detail, { code });
const refuse = (field: string, detail: string, code = "INVALID"): never => problem(422, "Check the details", detail, { code, fields: { [field]: detail } });
const day = (d: Date) => d.toISOString().slice(0, 10);   // utc-day: @db.Date columns arrive as UTC midnight

const badText = (s: string) => [...s].some((ch) => { const n = ch.charCodeAt(0); return (n < 32 && n !== 9 && n !== 10 && n !== 13) || n === 127; });
const plain = (max: number) => z.string().trim().min(1, "Fill this in.").max(max, `At most ${max} characters.`).refine((s) => !badText(s), "Plain text only.");
const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "A real date as YYYY-MM-DD.").refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && day(new Date(`${d}T00:00:00Z`)) === d && d >= "1900-01-01" && d <= "2100-12-31", "A real date as YYYY-MM-DD.");   // break p2 C4: no year 9999

/** POST …/corporate/officer-contacts (AG-17-37). `channel` is how the officer reached the firm, in words (the pack has
 *  no answer list for it yet). */
export const CorpOfficerContactBody = z.strictObject({
  on: ymd,
  by: plain(120),
  channel: plain(60),
  summary: plain(2000),
  respondBy: ymd.optional(),
});

/** PUT …/corporate/refusal-root-cause (AG-17-41; Lead 21's answer 3): a key of the release's REFUSAL_ROOT_CAUSE list, or
 *  null to clear it. The notes are the decision's own note (part 1's `note`). */
export const CorpRefusalCauseBody = z.strictObject({
  code: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/, "A code of the refusal root-cause list.").nullable(),
});

/** POST …/corporate/reapply (AG-17-41). Without `copyFromPrevious` the job comes from `job` (the open panel's fields). */
export const CorpReapplyBody = z.strictObject({
  copyFromPrevious: z.boolean(),
  job: z.record(z.string(), z.unknown()).optional(),
  idempotencyKey: z.string().trim().min(8).max(128).regex(/^[\x21-\x7e]+$/, "8-128 printable characters.").optional(),
});

function parsed<S extends z.ZodType>(schema: S, b: unknown): z.infer<S> {
  const r = schema.safeParse(b && typeof b === "object" && !Array.isArray(b) ? b : {});
  if (r.success) return r.data;
  const i = r.error.issues[0], field = i.path.map(String).join(".") || "body";
  return problem(400, "Check the details", i.message, { code: "INVALID", fields: { [field]: i.message } });
}

// ------------------------------------------------------------------------------------------------ validity reminders
export const VALIDITY_JOB = "corporate_validity.reminder";
export const VALIDITY_KEY_PREFIX = "corp-validity:";
const RECIPIENT_ROLES = ["OFFICER", "LEAD_REPRESENTATIVE"];
const Payload = z.strictObject({ caseId: z.uuid(), decisionId: z.uuid(), daysBefore: z.number().int(), endsOn: z.string(), day: z.string() });
export type ValidityReminder = { decisionId: string; daysBefore: number; endsOn: string; day: string; at: Date; key: string };
export const validityKey = (caseId: string, decisionId: string, daysBefore: number, endsOn: string, at: Date) => `${VALIDITY_KEY_PREFIX}${caseId}:${decisionId}:${daysBefore}:${endsOn}:${at.toISOString().slice(0, 16)}`;

/** The reminders an approved file's clock gives (pure): one per lead time of a cited row, from today on. */
export function validityRemindersOf(caseId: string, decisionId: string, clock: ValidityClock, zone: string, today: string): ValidityReminder[] {
  if (clock.state !== "RUNNING" || !clock.endsOn) return [];
  return clock.reminders.filter((r) => r.on >= today).map((r) => {
    const at = zonedInstant(r.on, REMINDER_TIME, zone);
    return { decisionId, daysBefore: r.daysBefore, endsOn: clock.endsOn!, day: r.on, at, key: validityKey(caseId, decisionId, r.daysBefore, clock.endsOn!, at) };
  });
}

export type ValidityReminderPorts = { db: PrismaClient; jobs: JobPort; notifications: NotificationPort<Prisma.TransactionClient>; clock: ClockPort };
export const VALIDITY_REMINDERS = Symbol("VALIDITY_REMINDERS");

export class ValidityReminders {
  constructor(private readonly p: ValidityReminderPorts) {}

  async register() { await this.p.jobs.handle(VALIDITY_JOB, async (job) => { await this.run(job); }); }

  /** Today's plan for a file: empty unless it is open and its decision is an approval with a cited clock. */
  async planOf(caseId: string, db: Tx | PrismaClient = this.p.db): Promise<{ plan: ValidityReminder[]; firmId: string | null }> {
    const { cal, today } = await deadlineDay(db as never, this.p.clock);
    const f = await factsOf(db as never, caseId, today);
    if (!f || f.case.status !== "OPEN" || !f.case.firmId) return { plan: [], firmId: f?.case.firmId ?? null };
    const d = await db.caseDecision.findFirst({ where: { caseId, kind: "DECISION" }, orderBy: [{ recordedAt: "desc" }, { id: "desc" }], select: { id: true, outcome: true, decidedOn: true } });
    if (!d || d.outcome !== "APPROVED") return { plan: [], firmId: f.case.firmId };
    return { plan: validityRemindersOf(caseId, d.id, validityOf(f.rules, f.job.stream, day(d.decidedOn), today), cal.zone, today), firmId: f.case.firmId };
  }

  /** After the decision commits: queue the plan's jobs (a key already queued is not queued again). */
  async sync(caseId: string): Promise<string[]> {
    const now = await this.planOf(caseId), queued: string[] = [];
    if (now.firmId) for (const r of now.plan) {
      if (r.at.getTime() < this.p.clock.now().getTime()) continue;   // today's run time already passed
      const q = await this.p.jobs.schedule(VALIDITY_JOB, r.at, { caseId, decisionId: r.decisionId, daysBefore: r.daysBefore, endsOn: r.endsOn, day: r.day }, { key: r.key, firmId: now.firmId });
      if (q.queued) queued.push(r.key);
    }
    return queued;
  }

  /** The job: how many people were told (0: stale, closed, another firm's). */
  async run(job: Pick<JobRun, "payload" | "firmId" | "key">): Promise<number> {
    const p = Payload.safeParse(job.payload);
    if (!p.success || !job.firmId || !UUID.test(job.firmId)) return 0;
    const firmId = firmScope(job.firmId).firmId;
    return withFirm(firmId, async () => {
      const c = await this.p.db.case.findFirst({ where: { id: p.data.caseId, firmId }, select: { id: true } });
      if (!c) return 0;
      const { today } = await deadlineDay(this.p.db as never, this.p.clock);
      const want = (await this.planOf(c.id)).plan.find((r) => r.key === job.key);
      if (!want || today > want.day) return 0;   // stale: the decision, the end date or the file moved, or the day passed
      const team = await this.p.db.caseTeamMember.findMany({ where: { caseId: c.id, firmId, endedAt: null, role: { in: RECIPIENT_ROLES } }, select: { userId: true } });
      const ids = [...new Set(team.map((t) => t.userId))];
      const staff = await this.p.db.platformStaff.findMany({ where: firmScope(firmId, { OR: [{ actorId: { in: ids } }, { id: { in: ids.filter((i) => UUID.test(i)) } }] }), select: { id: true } });
      await this.p.db.$transaction(async (tx) => {
        for (const s of staff) await this.p.notifications.notify(tx, { staffId: s.id }, NOTIFICATION_KIND.CASE_MILESTONE_DEADLINE, { kind: "case", id: c.id });
      });
      return staff.length;
    });
  }
}
export type ValidityReminderPort = Pick<ValidityReminders, "planOf" | "sync">;

// ------------------------------------------------------------------------------------------------ the service
@Injectable()
export class CorporateAfter {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Workspace) private readonly ws: Workspace, @Inject(CorporateSetup) private readonly setup: CorporateSetup) {}
  /** Set by the feature when a NotificationPort and the job runner are bound; unbound, nothing arms. */
  reminders: ValidityReminderPort | null = null;
  /** CS-98d part 2 (Lead 21's answer 2): FO-7b's adapter, once it exists. Unbound (today), the file says the fee is not on
   *  an invoice; with no amount known nothing is offered either way. */
  feeOffers: ClientMoneyFeeOfferPort | null = null;

  protected async beforeCommit(tx: Tx): Promise<void> { void tx; }

  private async run<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    try { return await this.db.$transaction(async (tx) => { const r = await fn(tx); await this.beforeCommit(tx); return r; }, { timeout: 15_000, maxWait: 10_000 }); }
    catch (e) {
      if (e instanceof HttpException) throw e;
      if (/P2034|could not serialize|deadlock/i.test(String((e as Error)?.message ?? e))) conflict("This file changed at the same time. Open it again.", "CHANGED");
      throw e;
    }
  }

  private async locked(tx: Tx, ctx: StaffContext, id: string, lock = true) {
    if (typeof id !== "string" || !UUID.test(id)) return notFound();
    if (lock) await tx.$queryRaw`select id from runtime_case where id = ${id}::uuid and firm_id = ${ctx.firmId}::uuid for update`;
    const scope = await caseScope(tx, ctx);
    const c = await tx.case.findFirst({ where: { AND: [caseScopeWhere(scope), { id, firmId: ctx.firmId }] }, select: { id: true, workspaceId: true, caseNumber: true, status: true, combinationId: true, firmId: true, clientId: true, clientActorId: true } });
    if (!c) return notFound();
    const today = localDate((await readFirmCalendar(tx as never, c.firmId)).zone, new Date());
    const f = await factsOf(tx, id, today);
    if (!f) return notFound();
    return { c, f, today };
  }

  private async audit(tx: Tx, ctx: StaffContext, c: { id: string; workspaceId: string; caseNumber: string }, action: string, summary: string, detail: Record<string, unknown>) {
    await new Audit(tx as never).log(c.workspaceId, `staff:${ctx.staffId}`, action, "case", c.id, `${c.caseNumber}: ${summary}`.slice(0, 600), { ...detail, firmId: ctx.firmId } as Prisma.InputJsonValue);
  }

  /** GET …/corporate/after: the officer contacts, the validity clock, the after-submission warnings and Re-apply. */
  async view(ctx: StaffContext, caseId: string) {
    return this.run(async (tx) => {
      const { c, f, today } = await this.locked(tx, ctx, caseId, false);
      const contacts = await tx.corpOfficerContact.findMany({ where: { caseId: c.id }, orderBy: [{ at: "asc" }, { createdAt: "asc" }] });
      const d = await tx.caseDecision.findFirst({ where: { caseId: c.id, kind: "DECISION" }, orderBy: [{ recordedAt: "desc" }, { id: "desc" }], select: { outcome: true, decidedOn: true } });
      const why = await this.reapplyReason(tx, c.id, c.status);
      const links = await tx.corpCaseLink.findMany({ where: { kind: "REAPPLICATION_OF", OR: [{ fromCaseId: c.id }, { toCaseId: c.id }] }, select: { fromCaseId: true, toCaseId: true, createdAt: true } });
      return {
        caseId: c.id,
        contacts: contacts.map((x) => ({ id: x.id, on: day(x.at), by: x.by, channel: x.channel, summary: x.summary, respondBy: x.respondBy ? day(x.respondBy) : null, recordedBy: x.createdBy })),
        warnings: f.warnings.filter((w) => w.code === "NO_CHANNEL_ACTIVE"),
        validity: validityOf(f.rules, f.job.stream, d?.outcome === "APPROVED" ? day(d.decidedOn) : null, today),
        reapply: { can: why === null, why,
          reapplicationOf: links.filter((l) => l.fromCaseId === c.id).map((l) => l.toCaseId), reappliedAs: links.filter((l) => l.toCaseId === c.id).map((l) => l.fromCaseId) },
        refusal: { rootCause: f.job.refusalRootCauseRef ? { code: f.job.refusalRootCauseRef, label: refsOf(f.rules, "REFUSAL_ROOT_CAUSE", today).get(f.job.refusalRootCauseRef)?.label ?? null } : null,
          choices: [...refsOf(f.rules, "REFUSAL_ROOT_CAUSE", today).values()].map((r) => ({ code: r.code, label: r.label, sample: r.source_ref === "Sample" || r.source_ref === undefined })) },
        fee: this.feeOf(f.job.positionsRequested),
        can: { logContact: c.status === "OPEN" && f.submitted && !f.decided, recordRootCause: c.status === "OPEN" && d?.outcome === "REFUSED" && refsOf(f.rules, "REFUSAL_ROOT_CAUSE", today).size > 0 },
      };
    });
  }

  /** AG-17-42 (Lead 21's answer 1, option (c)): the processing fee is a per-position government fee line of the release's
   *  own fee table (SA-1B-52). No release carries that line for an LMIA stream yet, so the amount is "not known" and no
   *  amount is typed here; nothing is offered to client money until it is known. */
  private feeOf(positions: number) {
    return { basis: "per_position" as const, positions, unitMinor: null, amountMinor: null, currency: null,
      words: "Processing fee: not known. The release carries no per-position government fee line for this stream yet.",
      invoice: { onInvoice: false, words: this.feeOffers ? "Not offered: the amount is not known." : "Not on an invoice: client money cannot take this government fee line yet." } };
  }

  /** PUT …/corporate/refusal-root-cause (AG-17-41): optional; only on an open file whose decision is a refusal. */
  async recordRootCause(ctx: StaffContext, caseId: string, body: unknown) {
    const b = parsed(CorpRefusalCauseBody, body);
    return this.run(async (tx) => {
      const { c, f, today } = await this.locked(tx, ctx, caseId);
      if (f.case.status !== "OPEN") conflict("This file is closed. Reopen it first.", "CASE_CLOSED");
      const d = await tx.caseDecision.findFirst({ where: { caseId: c.id, kind: "DECISION" }, orderBy: [{ recordedAt: "desc" }, { id: "desc" }], select: { outcome: true } });
      if (d?.outcome !== "REFUSED") conflict("A root cause is recorded only on a refused file.", "NOT_REFUSED");
      const list = refsOf(f.rules, "REFUSAL_ROOT_CAUSE", today);
      if (b.code !== null && !list.has(b.code)) refuse("code", list.size ? "Choose one of the release's refusal root causes." : "The release carries no refusal root-cause list.", "UNKNOWN_ROOT_CAUSE");
      const was = f.job.refusalRootCauseRef;
      if (was === b.code) return { rootCause: b.code ? { code: b.code, label: list.get(b.code)?.label ?? null } : null, step: await recomputeStep(tx, c.id), unchanged: true };   // breaker R3-m2: nothing changed, no audit line
      await tx.corpJob.update({ where: { caseId: c.id }, data: { refusalRootCauseRef: b.code } });
      await this.audit(tx, ctx, c, "lmia_file.refusal_root_cause.recorded", b.code ? `Refusal root cause recorded (${b.code})` : "Refusal root cause cleared", { from: was, to: b.code });
      const step = await recomputeStep(tx, c.id);
      return { rootCause: b.code ? { code: b.code, label: list.get(b.code)?.label ?? null } : null, step };
    });
  }

  /** POST …/corporate/officer-contacts (AG-17-37). 201 with the contact. */
  async addContact(ctx: StaffContext, caseId: string, body: unknown) {
    const b = parsed(CorpOfficerContactBody, body);
    return this.run(async (tx) => {
      const { c, f, today } = await this.locked(tx, ctx, caseId);
      if (f.case.status !== "OPEN") conflict("This file is closed. Reopen it first.", "CASE_CLOSED");
      if (!f.submitted) conflict("Record the submission first: an officer contacts the firm after it.", "NOT_SUBMITTED");
      if (f.decided) conflict("This file's decision is recorded: officer contact is logged before it.", "ALREADY_DECIDED");
      if (b.on > today) refuse("on", "The contact date cannot be after today.", "CONTACT_IN_FUTURE");
      if (f.submittedOn && b.on < f.submittedOn) refuse("on", "The contact date cannot be before the submission date.", "CONTACT_BEFORE_SUBMISSION");
      if (b.respondBy && b.respondBy < b.on) refuse("respondBy", "The response deadline cannot be before the contact date.", "RESPOND_BY_BEFORE_CONTACT");
      const row = await tx.corpOfficerContact.create({ data: { firmId: c.firmId, caseId: c.id, at: new Date(`${b.on}T00:00:00Z`), by: b.by, channel: b.channel, summary: b.summary,
        respondBy: b.respondBy ? new Date(`${b.respondBy}T00:00:00Z`) : null, createdBy: `staff:${ctx.staffId}` } });
      // The summary's words stay on the row, not in the audit line (they may hold the officer's questions).
      await this.audit(tx, ctx, c, "lmia_file.officer_contact.logged", `Officer contact logged (${b.channel})${b.respondBy ? `, answer by ${b.respondBy}` : ""}`, { contactId: row.id, on: b.on, respondBy: b.respondBy ?? null });
      const step = await recomputeStep(tx, c.id);
      return { contact: { id: row.id, on: b.on, by: b.by, channel: b.channel, summary: b.summary, respondBy: b.respondBy ?? null }, step };
    });
  }

  /** Why this file cannot be re-applied from (null: it can). AG-17-41: after a refusal or a withdrawal. */
  private async reapplyReason(tx: Tx, caseId: string, status: string): Promise<string | null> {
    const d = await tx.caseDecision.findFirst({ where: { caseId }, orderBy: [{ recordedAt: "desc" }, { id: "desc" }], select: { kind: true, outcome: true, recordedAt: true } });
    if (!d || !(d.kind === "WITHDRAWAL" || (d.kind === "DECISION" && d.outcome === "REFUSED"))) return "Re-apply follows a refusal or a withdrawal, and this file has none.";
    // Break p2 S2, fresh I2: a file reopened after its refusal or withdrawal is live work again while it stays open, so no
    // second live file is opened from it; once closed again it may be re-applied from.
    const reopened = status === "OPEN" && (await tx.moduleEvent.count({ where: { type: "case.reopened", subjectId: caseId, occurredAt: { gt: d.recordedAt } } })) > 0;
    if (reopened) return "This file was reopened after its refusal or withdrawal, so it is live again: carry on in it, or withdraw it first.";
    return null;
  }

  /** POST …/corporate/reapply (AG-17-41): a new LMIA file for the same employer, on the current release, linked to this
   *  one. The opening is CorporateSetup.openFile's (its checks, conflict gate and case.opened); the link is written after
   *  it. Without a key, a re-application of this file that is still open is answered (a retry after a lost answer, a
   *  second click); otherwise the key defaults to the earlier file and its count of closed re-applications, so a crash
   *  before the link replays the same opening and the link is written once, and a later Re-apply opens another file. Copied: the job details
   *  and the number of positions; not yet the questionnaire answers and employer documents AG-17-41 also names
   *  (questions-pr2.md, Question 4). 201 with the new file. */
  async reapply(ctx: StaffContext, caseId: string, body: unknown) {
    const b = parsed(CorpReapplyBody, body);
    const old = await this.run(async (tx) => {
      const { c, f } = await this.locked(tx, ctx, caseId, false);
      const why = await this.reapplyReason(tx, c.id, c.status);
      if (why) conflict(why, "NOT_REAPPLICABLE");
      if (!b.copyFromPrevious && !b.job) refuse("job", "Give the new file's job details, or copy them from this file.", "JOB_REQUIRED");
      // Review p2 N2: the stream is looked up only when it is copied.
      const combo = b.copyFromPrevious ? await tx.combination.findFirst({ where: { combinationKey: f.job.stream, workspaceId: await this.ws.id(), retiredAt: null }, select: { id: true } }) : null;   // break p2 C2
      if (b.copyFromPrevious && !combo) conflict("This file's stream is no longer released, so it cannot be copied. Open a new LMIA file instead.", "STREAM_NOT_RELEASED");
      // Review p2 N1, r2 I1, fresh I1: one live re-application per file. While one is open it is the answer (a retry after
      // a lost answer, a second click), whatever the key; once every one is closed, the default key counts them, so a later
      // Re-apply opens another file, and a crash before the link replays the same opening.
      const linked = (await tx.corpCaseLink.findMany({ where: { toCaseId: c.id, kind: "REAPPLICATION_OF" }, select: { fromCaseId: true } })).map((l) => l.fromCaseId);
      const live = linked.length ? await tx.case.findFirst({ where: { id: { in: linked }, firmId: ctx.firmId, status: "OPEN" }, orderBy: { createdAt: "asc" }, select: { id: true } }) : null;
      return { c, f, combinationId: combo?.id ?? null, closed: linked.length - (live ? 1 : 0), live: live?.id ?? null };
    });
    const j = old.f.job;
    const copied = { locationId: j.locationId, occupationRef: j.occupationRef, hourlyWageMinor: j.hourlyWageMinor, wageCurrency: j.wageCurrency, hoursPerWeek: Number(j.hoursPerWeek), overtimeRule: j.overtimeRule, duties: j.duties,
      positionsRequested: j.positionsRequested, expectedStart: day(j.expectedStart), durationMonths: j.durationMonths, ...(old.combinationId ? { combinationId: old.combinationId } : {}),
      ...(j.streamReason ? { streamReason: j.streamReason } : {}), ...(j.prevailingWageSource ? { prevailingWageMinor: j.prevailingWageMinor ?? undefined, prevailingWageSource: j.prevailingWageSource } : {}),
      ...(j.workforceTotal !== null && j.workforceLowWage !== null ? { workforce: { total: j.workforceTotal, lowWage: j.workforceLowWage } } : {}) };
    // Recruitment (channels, candidates) is never copied: a new file starts its advertising clock at "not started" (BR-8).
    // Fresh I1: a caller's key is scoped to this earlier file (hashed to fit the opening's key), so it never replays a
    // file opened from another one.
    const key = b.idempotencyKey ? `reapply:${old.c.id}:${createHash("sha256").update(b.idempotencyKey).digest("hex").slice(0, 40)}` : `reapply:${old.c.id}:${old.closed + 1}`;
    const open = { ...(b.copyFromPrevious ? copied : {}), ...(b.job ?? {}), clientActor: old.c.clientActorId, idempotencyKey: key };
    const want = open as Record<string, unknown>;
    // Break p2 S3: an answer that is an existing file with other job details is refused, never given silently.
    const differs = (got: Record<string, unknown>) => ["locationId", "occupationRef", "hourlyWageMinor", "wageCurrency", "hoursPerWeek", "overtimeRule", "positionsRequested", "duties", "expectedStart", "durationMonths", "combinationId"]
      .some((k) => k in want && k in got && String(want[k]) !== String(got[k]));
    if (old.live) {
      const live = await this.setup.file(ctx, old.live);
      if (differs(live.job as Record<string, unknown>)) conflict(`A re-application of this file is open (${live.case.caseNumber}) with other job details; nothing new was opened. Change that file, or withdraw it first.`, "REAPPLICATION_OPEN");
      return { ...live, created: false, reapplicationOf: { caseId: old.c.id, caseNumber: old.c.caseNumber }, copied: b.copyFromPrevious };
    }
    const opened = await this.setup.openFile(ctx, old.c.clientId, open);
    const newId = opened.case.id;
    if (!opened.created && differs(opened.job as Record<string, unknown>)) conflict("This idempotency key already opened a re-application with other job details; nothing new was opened. Use a new key.", "IDEMPOTENCY_KEY_REUSED");
    await this.run(async (tx) => {
      await tx.$queryRaw`select id from runtime_case where id = ${newId}::uuid and firm_id = ${ctx.firmId}::uuid for update`;
      const had = await tx.corpCaseLink.findFirst({ where: { fromCaseId: newId, toCaseId: old.c.id, kind: "REAPPLICATION_OF" }, select: { id: true } });
      if (had) return;
      await tx.corpCaseLink.create({ data: { firmId: ctx.firmId, fromCaseId: newId, toCaseId: old.c.id, kind: "REAPPLICATION_OF", createdBy: `staff:${ctx.staffId}` } });
      const n = await tx.case.findUnique({ where: { id: newId }, select: { id: true, workspaceId: true, caseNumber: true } });
      await this.audit(tx, ctx, n!, "lmia_file.reapplied", `Re-application of ${old.c.caseNumber}${b.copyFromPrevious ? ", copied from it" : ""}`, { reapplicationOf: old.c.id, copied: b.copyFromPrevious });
    });
    return { ...opened, reapplicationOf: { caseId: old.c.id, caseNumber: old.c.caseNumber }, copied: b.copyFromPrevious };
  }

  /** After an approval commits: arm the validity reminders (a failure is logged; the decision stands). */
  async afterDecision(caseId: string) {
    if (!this.reminders) return;
    try { await this.reminders.sync(caseId); } catch (e) { logPort.error("corporate_validity_reminders_failed", e, { caseId }); }
  }
}
