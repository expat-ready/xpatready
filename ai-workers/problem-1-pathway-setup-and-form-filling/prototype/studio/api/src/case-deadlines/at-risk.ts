// PF-121 part 1 (R1.121, map row 121; AG-16-32, AG-16-29, AG-16-37, AG-16-57; P-842): the firm's two switches under
// Settings › Advanced, Escalation and At-risk marks, and the at-risk sweep on PF-14's job runner.
//   * The switches are two PF-3 settings (case.escalation, case.at_risk_marks): true or false, on for every firm (the
//     default), changed by Owner and Admin with agent/firm-capability:manage, no reason asked; PF-3's writeSetting writes
//     one audit line per change with the actor and the before and after (AG-16-29). `on(db, firmId, name)` is the one
//     server read; `requireOn` refuses a feature whose switch is off (409 FEATURE_OFF).
//   * Escalation is stored, audited and read here only: who is alerted is AG-11's (deadline reminder recipients, Needs
//     you routing), not on main; AG-16 adds no recipient rule (AG-16-32). At-risk marks do not read it.
//   * At-risk marks: while the switch is on, an open case whose government deadline passes (a case_milestone's due date
//     before the firm's today: CS-DL3's `missed`) gets one mark (case_at_risk) and one event (`case.at_risk_marked` in
//     the outbox), in one transaction, once per deadline (the unique step id). AG-16-37: a change applies only to
//     deadlines missed after it: a deadline is missed at the start of the day after its due date in the firm's zone, and
//     it is marked only if the switch was on at that instant (read from the switch's audit trail, review round 1 I1).
//     Switching off stops new marks and keeps the old ones; switching on never marks a deadline missed while it was off;
//     a deadline missed while on is still marked when the switch went off before the sweep ran.
// Times only from the clock port (P-607), except the switch's change times, the audit trail's own. US$0, no model call.
import type { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import type { ClockPort } from "../../../ports/clock.ts";
import { CaseAtRiskPayload, EVENT } from "../../../ports/events.ts";
import type { JobPort } from "../../../ports/jobs.ts";
import { deadlineDay } from "../case-stages.ts";
import { calendarDate, localDate, nextDate, zonedInstant } from "../platform/calendar/working-days.ts";
import { asBypass, firmScope, touchEachFirm, withFirm } from "../platform/firm-scope.ts";
import { AT_RISK_SWEEP_USE } from "./deadlines.bypass.ts";
import { problem } from "../platform/identity/keys.ts";
import { logPort } from "../platform/observability/log.ts";
import { readSetting, registerSetting } from "../platform/settings.ts";

type Tx = Prisma.TransactionClient;
type DbOrTx = PrismaClient | Tx;

/** The key that changes both switches (PF-3's grants: Owner and Admin). */
export const FIRM_CAPABILITY_KEY = "agent/firm-capability:manage";

export const ESCALATION = registerSetting({
  key: "case.escalation", ownerModule: "cases", changePermission: FIRM_CAPABILITY_KEY,
  description: "Advanced › Escalation (AG-16-32): on for every firm. Who is alerted and when, with it on or off, is AG-11's (deadline reminder recipients, Needs you routing).",
  schema: z.boolean(), default: true as boolean,
});
export const AT_RISK_MARKS = registerSetting({
  key: "case.at_risk_marks", ownerModule: "cases", changePermission: FIRM_CAPABILITY_KEY,
  description: "Advanced › At-risk marks (AG-16-32): on for every firm. A case whose government deadline passes is marked at-risk with one event; a change applies only to deadlines missed after it (AG-16-37).",
  schema: z.boolean(), default: true as boolean,
});

/** The two switches by their API names, each with its setting and its plain line (Settings › Advanced, part 2). */
export const FIRM_SWITCHES = {
  escalation: { setting: ESCALATION, label: "Escalation", words: "Escalation: on or off for your firm. Who is alerted about deadlines and waiting work, with it on or off, follows the firm's alert rules (Sample wording)." },
  "at-risk-marks": { setting: AT_RISK_MARKS, label: "At-risk marks", words: "At-risk marks: a case whose government deadline passes is marked at risk, with an entry in its history." },
} as const;
export type FirmSwitch = keyof typeof FIRM_SWITCHES;
/** The server names `on` also takes (the task's `on(firmId, "escalation")`). */
const NAMES: Record<string, FirmSwitch> = { escalation: "escalation", "at-risk-marks": "at-risk-marks", at_risk_marks: "at-risk-marks" };
export const isFirmSwitch = (name: string): name is FirmSwitch => Object.hasOwn(FIRM_SWITCHES, name);

/** The firm's stored value of a switch, or its default (on). */
export async function on(db: DbOrTx, firmId: string, name: FirmSwitch | "at_risk_marks"): Promise<boolean> {
  const n = Object.hasOwn(NAMES, name) ? NAMES[name] : null;
  if (!n) throw new Error(`on: "${String(name).slice(0, 40)}" is not a firm switch`);
  return readSetting<boolean>(db, firmScope(firmId).firmId, FIRM_SWITCHES[n].setting.key);
}

/** Refuses (409 FEATURE_OFF) a feature whose switch is off, naming the switch and where an Owner or Admin turns it on. */
export async function requireOn(db: DbOrTx, firmId: string, name: FirmSwitch): Promise<void> {
  if (await on(db, firmId, name)) return;
  problem(409, "Switched off", `${FIRM_SWITCHES[name].label} is switched off for your firm. An Owner or Admin can turn it on in Settings › Advanced.`, { code: "FEATURE_OFF", feature: name });
}

// ------------------------------------------------------------------------------------------------------- the sweep
export const AT_RISK_SWEEP_JOB = "case_deadlines.at_risk_sweep";
/** Sample: how often the sweep looks for passed deadlines (UTC, every 10 minutes, as CS-DL1's sweep). */
export const AT_RISK_SWEEP_CRON = "*/10 * * * *";
/** The zone whose day starts first (UTC+14): its today is the latest any firm can have. */
const LATEST_ZONE = "Pacific/Kiritimati";

export type AtRiskPorts = { db: PrismaClient; jobs: JobPort; clock: ClockPort };
type Candidate = { id: string; case_id: string; firm_id: string; firm_key: string; due: string };

export class AtRiskMarks {
  constructor(private readonly p: AtRiskPorts) {}

  /** The handler, and the sweep's schedule when `sweep` (the app; a suite runs `sweep()` itself). */
  async register(o: { sweep: boolean }) {
    await this.p.jobs.handle(AT_RISK_SWEEP_JOB, async () => { await this.sweep(); });
    if (o.sweep) await this.p.jobs.recurring(AT_RISK_SWEEP_JOB, AT_RISK_SWEEP_CRON, "UTC");
  }

  /** One pass over every firm (a platform-wide run): the open cases' open steps whose due date may have passed and that
   *  have no mark yet, each firm's in that firm's scope. Returns the marks made. */
  async sweep(): Promise<number> {
    // The latest today of any zone (UTC+14): no firm's today is later; each firm's own today decides below.
    const limit = localDate(LATEST_ZONE, this.p.clock.now());
    let listError: unknown = null;
    // CS-W3 part 4: every firm's candidates are listed on the sweep's one bypass use (each firm's platform.bypass line
    // written first; a firm whose line failed is skipped); each firm's marks are then made in its own firm (below).
    const rows = await asBypass(AT_RISK_SWEEP_USE, async () => {
      const all = await this.p.db.$queryRaw<Candidate[]>`select m.id::text, m.case_id::text, m.firm_id::text, c.firm_key, m.due_on::text as due
        from case_milestone m join runtime_case c on c.id = m.case_id
        where c.status = 'OPEN' and m.cancelled_at is null and m.due_on is not null and m.due_on < ${limit}::date
          and not exists (select 1 from case_at_risk a where a.milestone_id = m.id)
        order by m.firm_id, m.due_on, m.id`;
      const { failed, error } = await touchEachFirm(this.p.db, all.map((r) => r.firm_id));
      for (const f of failed) logPort.warn("case_at_risk_sweep_firm_skipped", { firmId: f, reason: "bypass_not_recorded" });   // breaker F1: skipped and logged
      listError = error;
      return all.filter((r) => !failed.has(r.firm_id.toLowerCase()));
    });
    const byFirm = new Map<string, Candidate[]>();
    for (const r of rows) byFirm.set(r.firm_id, [...(byFirm.get(r.firm_id) ?? []), r]);
    let made = 0;
    for (const [firmId, list] of byFirm) {
      try { made += await withFirm(firmId, () => this.markFirm(firmId, list)); }
      catch (err) { logPort.error("case_at_risk_sweep_failed", err, { steps: list.length }); }
    }
    if (listError) throw listError;   // the other firms were marked; the run fails so the job runner retries the skipped firm (P-607)
    return made;
  }

  /** One firm's candidates: each step whose due date is before the firm's today and that was missed while the switch was
   *  on (AG-16-37: a change applies only to deadlines missed after it). The switch's value at the missed instant is read
   *  from its own audit trail (PF-3 writes one line per change, with the new value), so a deadline missed while on is
   *  still marked when the switch went off (and on again) before the sweep ran, and one missed while off never is. */
  private async markFirm(firmId: string, list: Candidate[]): Promise<number> {
    const onAt = await this.switchAt(firmId);
    const { cal, today } = await deadlineDay(this.p.db as never, this.p.clock, list[0].firm_key);
    let made = 0;
    for (const s of list) {
      try { calendarDate(s.due); } catch { continue; }
      if (!(s.due < today)) continue;
      if (!onAt(zonedInstant(nextDate(s.due), "00:00", cal.zone))) continue;   // missed at the start of the next day, in the firm's zone
      made += await this.mark(firmId, s);
    }
    return made;
  }

  /** The firm's At-risk marks value at any instant: its default (on) before the first change, then each change's new
   *  value from its time on. A line that does not carry a true or false is skipped (never read as on). */
  private async switchAt(firmId: string): Promise<(at: Date) => boolean> {
    // A boolean's from and to are kept as themselves on the line (settings.ts asDetail), never as JSON pieces.
    const lines = await this.p.db.$queryRaw<{ at: Date; to: unknown }[]>`select e.at, e.detail -> 'to' as to from audit_event e
      where e.firm_id = ${firmId}::uuid and e.action = 'platform.setting.change' and e.entity = 'platform_firm_setting'
        and e.entity_key = ${`${firmId}:${AT_RISK_MARKS.key}`} order by e.seq nulls last, e.at, e.id`;   // commit order: the firm's audit chain (AUD-1c), review round 2 R2-1
    const changes = lines.filter((c): c is { at: Date; to: boolean } => typeof c.to === "boolean");
    return (at) => { let v = AT_RISK_MARKS.default; for (const c of changes) { if (c.at > at) break; v = c.to; } return v; };
  }

  /** The mark and its event in one transaction; a step already marked (another sweep) adds neither. */
  private async mark(firmId: string, s: Candidate): Promise<number> {
    return this.p.db.$transaction(async (tx) => {
      const ins = await tx.$queryRaw<{ id: string }[]>`insert into case_at_risk (id, firm_id, case_id, milestone_id, due_on)
        values (gen_random_uuid(), ${firmId}::uuid, ${s.case_id}::uuid, ${s.id}::uuid, ${s.due}::date)
        on conflict (milestone_id) do nothing returning id::text`;
      if (!ins.length) return 0;
      await tx.moduleEvent.create({ data: { firmId, type: EVENT.CASE_AT_RISK_MARKED, subjectId: s.case_id, payload: CaseAtRiskPayload.parse({ caseId: s.case_id, milestoneId: s.id, markId: ins[0].id }) } });
      return 1;
    });
  }
}
