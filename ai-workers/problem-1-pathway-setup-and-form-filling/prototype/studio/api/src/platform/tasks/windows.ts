// PF-29c (R1.75 part 2b; concept r2.1 BR-2; P-806 (3); AG-11-115, AG-13-5, BR-3): a task's due window — Overdue · Today ·
// This week (to the end of Sunday) · Later · No due date — worked out at `now` in the reader's own office zone, one
// function for My Tasks and Home. Day ends come from the zone's own calendar (TZDate), so a 23- or 25-hour day across a
// DST change keeps its real end. The windows follow due time, so "due ascending, no date last" is also window order.
import { TZDate } from "@date-fns/tz";

export const WINDOWS = ["OVERDUE", "TODAY", "WEEK", "LATER", "NONE"] as const;
export type Window = (typeof WINDOWS)[number];
export const WINDOW_WORDS: Record<Window, string> = { OVERDUE: "Overdue", TODAY: "Today", WEEK: "This week", LATER: "Later", NONE: "No due date" };

/** The window edges at `now` in `zone`: due before `now` is Overdue; up to the end of today Today; up to the end of
 *  Sunday This week; after it Later. Each edge is the first instant after its window (exclusive). */
export type Edges = { now: Date; endOfToday: Date; endOfWeek: Date };
export function edgesAt(now: Date, zone: string): Edges {
  const local = new TZDate(now.getTime(), zone);
  const y = local.getFullYear(), m = local.getMonth(), d = local.getDate();
  const daysToMonday = ((8 - local.getDay()) % 7) || 7;   // Sunday → 1, Monday → 7
  // The next local midnight, built from the calendar date (never now + 24 h: a DST day is 23 or 25 hours long).
  return { now, endOfToday: new Date(new TZDate(y, m, d + 1, 0, 0, 0, zone).getTime()), endOfWeek: new Date(new TZDate(y, m, d + daysToMonday, 0, 0, 0, zone).getTime()) };
}

export function windowOf(dueAt: Date | null, e: Edges): Window {
  if (dueAt === null) return "NONE";
  if (dueAt < e.now) return "OVERDUE";
  if (dueAt < e.endOfToday) return "TODAY";
  if (dueAt < e.endOfWeek) return "WEEK";
  return "LATER";
}

/** One window as a due-time range for the query: `{ lt }`, `{ gte, lt }` or `null` (no due date). */
export function rangeOf(w: Window, e: Edges): { gte?: Date; lt?: Date } | null {
  switch (w) {
    case "OVERDUE": return { lt: e.now };
    case "TODAY": return { gte: e.now, lt: e.endOfToday };
    case "WEEK": return { gte: e.endOfToday, lt: e.endOfWeek };
    case "LATER": return { gte: e.endOfWeek };
    case "NONE": return null;
  }
}
