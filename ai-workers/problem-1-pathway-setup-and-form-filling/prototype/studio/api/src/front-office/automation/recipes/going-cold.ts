// FO-12b (R1.36; AG-2-39 rules 1-9): the going-cold mark, worked out when read, never stored (rule 4, §7: "there is no
// going-cold field"). An OPEN lead or a prospect in an ACTIVE stage shows "Going cold" once the firm's number of open
// days (front_office.going_cold_open_days, default 7) has passed since its last activity, to the minute, in the firm's
// time zone (rules 2, 3): open days are the firm's open weekdays not on its closed-days list (working-days.ts isOpenDay,
// AG16-6). A closed lead, a lost or won prospect and a prospect in Nurture never show it (rule 1). It sends no notice
// (rule 6). New activity clears it (rule 9).
// Last activity (rule 5): what main records today. A lead: its arrival (rule 3: `arrivedAt` while nothing touched it),
// a call logged on the lead (`fo_call.started_at`), a booking of the lead's person made since it arrived (its creation,
// and its end once the host marked it Attended). A prospect: its creation (engaged), its stage moves, a call logged on it,
// a booking on it or of its person since it was engaged. Not counted, by rule 5: automatic messages, follow-up steps and
// Message many sends (none of them is a call, a booking or a stage move). Not known yet: a message a person writes by
// hand (AG-10's manual send) and the person's own message.received (AG-10 adds the contract); when they exist they join
// the greatest() below.
import type { Prisma, PrismaClient } from "@prisma/client";
import { isOpenDay, localDate, nextDate, zonedInstant, type FirmCalendar } from "../../../platform/calendar/working-days.ts";
import { readSetting } from "../../../platform/settings.ts";
import { GOING_COLD_DAYS } from "./library.ts";

type Db = PrismaClient | Prisma.TransactionClient;
export type ColdRecord = { kind: "lead" | "prospect"; id: string; personId: string; leadId: string; lastActivityAt: Date };
export type ColdMark = { cold: boolean; since: Date; lastActivityAt: Date; openDays: number; openDaysMore: boolean };

const hhmmIn = (zone: string, at: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at);

/** Rule 3: the instant the mark shows, `n` open days after `last`, at the same wall-clock minute in the firm's zone. A
 *  firm open on no weekday counts calendar days (never a miss, AG16-60). */
export function coldFrom(last: Date, n: number, cal: FirmCalendar): Date {
  const anyOpen = cal.hours.some((h) => h.day !== "SAT" && h.day !== "SUN");
  let d = localDate(cal.zone, last), counted = 0;
  for (let i = 0; i < 7 * (n + 368) + 7 * cal.closedDays.length && counted < n; i++) { d = nextDate(d); if (!anyOpen || isOpenDay(d, cal)) counted++; }
  return zonedInstant(d, hhmmIn(cal.zone, last), cal.zone);
}

/** QA-894: how many open days have passed since `last` by `now` (each counted at the same wall-clock minute, as rule 3),
 *  so a lead idle for 40 days says its own count, not the firm's setting. Counts calendar days when the firm is open on
 *  no weekday (as coldFrom). Bounded (review r1 I1): it walks at most COUNT_CAP_DAYS calendar days and then says the
 *  count is at least what it found (`more`), so a lead idle for years costs the same as one idle for two. */
export const COUNT_CAP_DAYS = 731;
export function openDaysSince(last: Date, now: Date, cal: FirmCalendar): { days: number; more: boolean } {
  const anyOpen = cal.hours.some((h) => h.day !== "SAT" && h.day !== "SUN");
  // A day counts once its wall-clock minute has come: every local date after the last activity's, up to today's, and
  // today's only when the clock has reached the last activity's minute. Dates compared as text (YYYY-MM-DD), no instant
  // per day (review r1 I1: the cost of a long walk).
  const today = localDate(cal.zone, now), reached = hhmmIn(cal.zone, now) >= hhmmIn(cal.zone, last);
  let d = localDate(cal.zone, last), counted = 0;
  for (let i = 0; i < COUNT_CAP_DAYS; i++) {
    d = nextDate(d);
    if (d > today || (d === today && !reached)) return { days: counted, more: false };
    if (!anyOpen || isOpenDay(d, cal)) counted++;
  }
  return { days: counted, more: true };
}

/** The mark (rules 1-3). `count` (review r1 I1): the real number of open days since the last activity, worked out only
 *  when asked, by the one-record read the Follow-ups section shows (QA-894); the 5-minute scan over every open lead
 *  needs only `cold` and `since`, and reads `openDays` as the firm's setting. */
export function markOf(last: Date, n: number, cal: FirmCalendar, now: Date, count = false): ColdMark {
  const since = coldFrom(last, n, cal), cold = now.getTime() >= since.getTime();
  if (!cold || !count) return { cold, since, lastActivityAt: last, openDays: n, openDaysMore: false };
  const c = openDaysSince(last, now, cal);
  return { cold, since, lastActivityAt: last, openDays: Math.max(n, c.days), openDaysMore: c.more };
}

export const goingColdDays = (db: Db, firmId: string) => readSetting<number>(db, firmId, GOING_COLD_DAYS.key);

/** The open leads and active prospects of a firm (or the ones named), each with its last activity (see the file's head). */
export async function coldRecords(db: Db, firmId: string, only?: { leadIds?: string[]; prospectIds?: string[] }): Promise<ColdRecord[]> {
  const leadIds = only ? only.leadIds ?? [] : null, prospectIds = only ? only.prospectIds ?? [] : null;
  const leads = leadIds && !leadIds.length ? [] : await db.$queryRaw<{ id: string; person_id: string; last: Date }[]>`
    SELECT l.id::text, l.person_id::text, GREATEST(l.arrived_at,
             (SELECT max(c.started_at) FROM fo_call c WHERE c.firm_id = l.firm_id AND c.lead_id = l.id),
             (SELECT max(GREATEST(b.created_at, CASE WHEN b.status = 'COMPLETED' THEN b.ends_at END)) FROM fo_booking b WHERE b.firm_id = l.firm_id AND b.person_id = l.person_id AND b.created_at >= l.arrived_at)) AS last
      FROM fo_lead l WHERE l.firm_id = ${firmId}::uuid AND l.state = 'OPEN' AND (${leadIds === null} OR l.id = ANY(${leadIds ?? []}::uuid[]))`;
  const prospects = prospectIds && !prospectIds.length ? [] : await db.$queryRaw<{ id: string; lead_id: string; person_id: string; last: Date }[]>`
    SELECT p.id::text, p.lead_id::text, COALESCE(p.subject_person_id, p.primary_contact_person_id)::text AS person_id, GREATEST(p.created_at,
             (SELECT max(m.at) FROM fo_stage_move m WHERE m.firm_id = p.firm_id AND m.prospect_id = p.id),
             (SELECT max(c.started_at) FROM fo_call c WHERE c.firm_id = p.firm_id AND c.prospect_id = p.id),
             (SELECT max(GREATEST(b.created_at, CASE WHEN b.status = 'COMPLETED' THEN b.ends_at END)) FROM fo_booking b WHERE b.firm_id = p.firm_id
               AND (b.prospect_id = p.id OR (b.person_id = COALESCE(p.subject_person_id, p.primary_contact_person_id) AND b.created_at >= p.created_at)))) AS last
      FROM fo_prospect p JOIN fo_stage s ON s.firm_id = p.firm_id AND s.id = p.stage_id
     WHERE p.firm_id = ${firmId}::uuid AND s.kind = 'ACTIVE' AND (${prospectIds === null} OR p.id = ANY(${prospectIds ?? []}::uuid[]))`;
  return [
    ...leads.map((l) => ({ kind: "lead" as const, id: l.id, personId: l.person_id, leadId: l.id, lastActivityAt: l.last })),
    ...prospects.map((p) => ({ kind: "prospect" as const, id: p.id, personId: p.person_id, leadId: p.lead_id, lastActivityAt: p.last })),
  ];
}
