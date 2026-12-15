// CS-98c part 2 (R1.80; brief design/briefs/CS-98c.md DW9): reminders on an LMIA file's two recruitment dates, by CS-DL1's
// pattern (case-deadlines/plan.ts, reminders.ts): keyed JobPort jobs counted back over the firm's open days, a handler that
// tells nobody unless today's state still plans that very job (AG-13-14), NotificationPort for the case's current OFFICER
// and LEAD_REPRESENTATIVE (AG-13-15: the job key and the port's one per person and item keep a redelivery from adding any).
//   * The dates are advertising-clock.ts's per requirement: "earliest recruitment complete" (while a run is still counting)
//     and "latest submission" (while the minimum is met and the file is not submitted). AG-17-23, -24.
//   * Only a cited advertising row reminds (P-412 F13 (b)): a Sample row's dates show "(Sample rule)" and arm nothing.
//   * A write that moves a date re-plans: the old plan's waiting jobs are cancelled and the new ones queued (keys name the
//     date, so a moved date is a new key; a missed cancel still tells nobody: the handler re-plans).
//   * Offsets and time of day are CS-DL1's Sample values (plan.ts). No schema: a job carries its own key and payload.
import type { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import type { ClockPort } from "../../../../ports/clock.ts";
import type { JobPort, JobRun } from "../../../../ports/jobs.ts";
import { NOTIFICATION_KIND, type NotificationPort } from "../../../../ports/notifications.ts";
import { deadlineDay } from "../../case-stages.ts";
import { REMINDER_OFFSETS, REMINDER_TIME, stillToCome } from "../../case-deadlines/plan.ts";
import { countBack, zonedInstant, type FirmCalendar } from "../../platform/calendar/working-days.ts";
import { firmScope, withFirm } from "../../platform/firm-scope.ts";
import { logPort } from "../../platform/observability/log.ts";
import { bandOfCombination, fileClockOf, requirementsOf, type ChannelClock } from "./advertising-clock.ts";
import { factsOf } from "./summary.ts";

export const RECRUIT_JOB = "corporate_recruitment.reminder";
export const RECRUIT_KEY_PREFIX = "corp-recruit:";
const RECIPIENT_ROLES = ["OFFICER", "LEAD_REPRESENTATIVE"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const Payload = z.strictObject({ caseId: z.uuid(), item: z.string().max(120), offset: z.number().int(), due: z.string(), day: z.string() });

/** One reminder: `item` is `complete.<requirement>` or `latest.<requirement>`. */
export type RecruitReminder = { item: string; due: string; offset: number; day: string; at: Date; key: string };
export const recruitKey = (caseId: string, item: string, offset: number, due: string, at: Date) => `${RECRUIT_KEY_PREFIX}${caseId}:${item}:${offset}:${due}:${at.toISOString().slice(0, 16)}`;
const kindOf = (item: string) => (item.startsWith("complete.") ? NOTIFICATION_KIND.CORPORATE_RECRUITMENT_DUE : NOTIFICATION_KIND.CORPORATE_SUBMISSION_LATEST);

/** Every reminder the clocks give (pure): cited requirements only, nothing once the file is submitted. */
export function recruitmentRemindersOf(caseId: string, clocks: ChannelClock[], submittedOn: string | null, cal: FirmCalendar): RecruitReminder[] {
  if (submittedOn) return [];
  const out: RecruitReminder[] = [];
  const add = (item: string, due: string) => {
    for (const offset of REMINDER_OFFSETS) {
      const d = countBack(due, offset, cal), at = zonedInstant(d, REMINDER_TIME, cal.zone);
      out.push({ item, due, offset, day: d, at, key: recruitKey(caseId, item, offset, due, at) });
    }
  };
  for (const c of clocks) {
    if (c.sample) continue;
    if (c.state === "RUNNING" && c.earliestComplete) add(`complete.${c.key}`, c.earliestComplete);
    if ((c.state === "MINIMUM_MET" || c.state === "WINDOW_CLOSING") && c.latestSubmission) add(`latest.${c.key}`, c.latestSubmission);
  }
  return out;
}

export type RecruitmentReminderPorts = { db: PrismaClient; jobs: JobPort; notifications: NotificationPort<Prisma.TransactionClient>; clock: ClockPort };

export class RecruitmentReminders {
  constructor(private readonly p: RecruitmentReminderPorts) {}

  async register() { await this.p.jobs.handle(RECRUIT_JOB, async (job) => { await this.run(job); }); }

  /** Today's plan for an open file (empty for a closed or missing one). Runs in the caller's firm. */
  async planOf(caseId: string): Promise<{ plan: RecruitReminder[]; firmId: string | null; cal: FirmCalendar; today: string }> {
    const { cal, today } = await deadlineDay(this.p.db as never, this.p.clock);
    const f = await factsOf(this.p.db as never, caseId, today);
    if (!f || f.case.status !== "OPEN" || !f.case.firmId) return { plan: [], firmId: f?.case.firmId ?? null, cal, today };
    const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);   // utc-day: @db.Date columns
    const clock = fileClockOf(requirementsOf(f.rules, bandOfCombination(f.rules, f.job.stream), today), f.channelRows.map((x) => ({ kind: x.kind, startOn: day(x.startOn)!, endOn: day(x.endOn) })), today, f.submittedOn);
    return { plan: recruitmentRemindersOf(caseId, clock.channels, f.submittedOn, cal), firmId: f.case.firmId, cal, today };
  }

  /** After a write: cancels `before`'s jobs the new plan no longer gives and queues the new plan's still to come.
   *  Returns the keys queued and cancelled. */
  async sync(caseId: string, before: RecruitReminder[]): Promise<{ queued: string[]; cancelled: string[] }> {
    const now = await this.planOf(caseId), keep = new Set(now.plan.map((r) => r.key)), queued: string[] = [], cancelled: string[] = [];
    for (const r of before) if (!keep.has(r.key) && (await this.p.jobs.cancel(r.key))) cancelled.push(r.key);
    if (now.firmId) for (const r of stillToCome(now.plan as never, this.p.clock.now(), now.cal) as unknown as RecruitReminder[]) {
      const q = await this.p.jobs.schedule(RECRUIT_JOB, r.at, { caseId, item: r.item, offset: r.offset, due: r.due, day: r.day }, { key: r.key, firmId: now.firmId });
      if (q.queued) queued.push(r.key);
    }
    return { queued, cancelled };
  }

  /** The job (AG-13-14, -15): how many people were told (0: stale, closed, another firm's). */
  async run(job: Pick<JobRun, "payload" | "firmId" | "key">): Promise<number> {
    const p = Payload.safeParse(job.payload);
    if (!p.success || !job.firmId || !UUID.test(job.firmId)) return 0;
    const firmId = firmScope(job.firmId).firmId;
    return withFirm(firmId, async () => {
      const c = await this.p.db.case.findFirst({ where: { id: p.data.caseId, firmId }, select: { id: true } });
      if (!c) return 0;   // another firm's file is not read
      const now = await this.planOf(c.id), want = now.plan.find((r) => r.key === job.key);
      if (!want || now.today > want.day) return 0;   // stale: the date, plan or run time moved, or the day passed
      const staff = await this.recipients(c.id, firmId);
      await this.p.db.$transaction(async (tx) => {
        for (const id of staff) await this.p.notifications.notify(tx, { staffId: id }, kindOf(want.item), { kind: "case", id: c.id });
      });
      return staff.length;
    });
  }

  /** The file's current officer and lead representative, as the firm's staff ids (CS-DL1's match). */
  private async recipients(caseId: string, firmId: string): Promise<string[]> {
    const team = await this.p.db.caseTeamMember.findMany({ where: { caseId, endedAt: null, role: { in: RECIPIENT_ROLES } }, select: { userId: true } });
    const ids = [...new Set(team.map((t) => t.userId))];
    const staff = await this.p.db.platformStaff.findMany({ where: firmScope(firmId, { OR: [{ actorId: { in: ids } }, { id: { in: ids.filter((i) => UUID.test(i)) } }] }), select: { id: true } });
    return staff.map((x) => x.id);
  }
}

/** The service's view of it: absent until a NotificationPort is bound (PF-18n), so nothing arms. */
export type RecruitmentReminderPort = Pick<RecruitmentReminders, "planOf" | "sync">;
export const logSyncFailure = (caseId: string, err: unknown) => logPort.error("corporate_recruitment_reminders_failed", err, { caseId });
