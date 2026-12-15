// PL-18 HOME-TODAY (concept screens/pl-18-home-today r2; Lead 60, 8 Dec, Q1): the demo Home person's day, so Home's
// "Bookings today" and "My Tasks" show real rows on the Sample firm. Data, never code: samples/demo-bookings.json, all
// Sample. Written after IR-2c's leads (demo.ts frontOffice: the demo reset and the configured load), as the firm's Owner,
// the Sample consultation type's only host (challenge M1), inside the firm's own scope (withFirm), through the product's
// own services: bookings by FO-3sa's staff booking (`Booking.staffCreate`, "Book anyway" for the warnings a person
// would confirm: short notice, outside hours, closed day; never an overlap or a busy calendar), tasks by PF-29b's
// `Tasks.create`. No SQL write and no faked state: a booking that would start tomorrow is not written (a staff booking
// cannot start in the past, M3), and "Needs you" is left to its reminder jobs (M2; Lead 60 Q2: an honest empty line).
// Idempotent: a booking once per person per office day (the host's own feed is read first), a task once per firm (its
// requestKey). A failure is logged and never stops a reset or a load (as IR-2c).
import type { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { STUDIO } from "./core.ts";
import { firmScope, withFirm } from "./platform/firm-scope.ts";
import { dutiesOf, FIRM_KEY, type StaffContext } from "./platform/identity/keys.ts";
import { logPort } from "./platform/observability/log.ts";
import { Booking } from "./front-office/booking/public.controller.ts";
import { BookingFeed } from "./front-office/booking/feed.ts";
import { OPEN_STATUSES, Tasks } from "./platform/tasks/service.ts";

export const DEMO_BOOKINGS = join(STUDIO, "samples", "demo-bookings.json");
type BookingIn = { leadRequestId: string; mode: "VIDEO" | "PHONE" | "IN_PERSON"; minutesFromNow: number };
type TaskIn = { requestKey: string; title: string; dueInDays: number; time: string | null; priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT" };
export type DemoBookingsFile = { firmKey: string; hostActorId: string; typeSlug: string; bookings: BookingIn[]; tasks: TaskIn[] };
export type DemoBookingsResult = { bookings: number; tasks: number; skipped: number; why?: string };
type Get = <T>(cls: new (...a: never[]) => T) => T | null;

export const readDemoBookings = (file = DEMO_BOOKINGS): DemoBookingsFile => JSON.parse(readFileSync(file, "utf8")) as DemoBookingsFile;

/** The warnings a staff member confirms with "Book anyway" (FO-3sa, AG-4-63 rule 4); OVERLAP and CALENDAR_BUSY are never
 *  confirmed here, so a seeded booking never sits on another. */
const ACCEPTED = ["CLOSED_DAY", "OUTSIDE_HOURS", "INSIDE_NOTICE", "BEYOND_WINDOW"];
const QUARTER = 15 * 60_000;

/** The date of `t` in `zone` ("2026-12-08"). */
export const dateIn = (t: Date, zone: string) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
/** A booking's start: the next quarter hour after `now`, plus its minutes; null when that is no longer today in `zone`
 *  (M3: never a booking on tomorrow, never one in the past). */
export function startToday(now: Date, minutes: number, zone: string): Date | null {
  const at = new Date(Math.ceil((now.getTime() + 1) / QUARTER) * QUARTER + minutes * 60_000);
  return dateIn(at, zone) === dateIn(now, zone) ? at : null;
}
/** `date` moved by `n` days ("2026-12-08", -1 → "2026-12-07"). */
export const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);   // utc-day: arithmetic on a plain date string, no clock or zone involved

/** The host's staff context, built as the platform guard builds it (platform/identity/service.ts authenticateIn), as
 *  IR-2c's ownerContext does (demo-front-office.ts; not exported, and that file is PL-2's while #5873 is open): the
 *  firm's own staff row, refused for a closed or locked firm or a person not ACTIVE; only grants not ended; firm keys only. */
async function hostContext(db: PrismaClient, firmId: string, actorId: string): Promise<StaffContext | null> {
  const staff = await db.platformStaff.findFirst({ where: firmScope(firmId, { actorId }), include: { firm: { select: { key: true, status: true } }, grants: { where: { endedAt: null }, select: { role: true } } } });
  if (!staff || staff.status !== "ACTIVE" || staff.firm.status === "DELETED" || staff.firm.status === "SECURITY_LOCK" || !staff.grants.length) return null;
  const roles = staff.grants.map((g) => g.role);
  const keys = new Set((await db.platformRolePermission.findMany({ where: { role: { in: roles } }, select: { permissionKey: true } })).map((k) => k.permissionKey).filter((k) => FIRM_KEY.test(k)));
  return { staffId: staff.id, firmId: staff.firmId, firmKey: staff.firm.key, roles, keys: [...keys].sort(), duties: dutiesOf(keys), authTime: Math.floor(Date.now() / 1000), via: "local" };
}

export async function seedDemoBookings(db: PrismaClient, firmId: string, svc: { booking: Booking; feed: BookingFeed; tasks: Tasks }, now = new Date(), file: DemoBookingsFile = readDemoBookings()): Promise<DemoBookingsResult> {
  const out: DemoBookingsResult = { bookings: 0, tasks: 0, skipped: 0 };
  return withFirm(firmId, async () => {
    const ctx = await hostContext(db, firmId, file.hostActorId);
    if (!ctx) return { ...out, why: `${file.hostActorId} of ${file.firmKey} is not an active staff member with a current role, or the firm is closed or locked` };
    const type = await db.foConsultationType.findFirst({ where: firmScope(firmId, { slug: file.typeSlug, active: true, deletedAt: null }), select: { id: true, hostStaffIds: true } });
    if (!type || !type.hostStaffIds.includes(ctx.staffId)) return { ...out, why: `no active consultation type ${file.typeSlug} hosted by ${file.hostActorId}` };

    // The host's own feed of today (a day either side in UTC, as the Calendar asks), for the office zone and what is booked.
    const day = now.toISOString().slice(0, 10);   // utc-day: only the UTC feed window (a day before, three after) covering any office zone; today is dateIn(now, zone) below
    const feed = await svc.feed.list(ctx, { view: "mine", from: `${addDays(day, -1)}T00:00:00Z`, to: `${addDays(day, 3)}T00:00:00Z` }) as { officeTimeZone: string; items: { status: string; startsAt: string; person: { id: string } | null }[] };
    const zone = feed.officeTimeZone, today = dateIn(now, zone);
    const bookedToday = new Set(feed.items.filter((b) => b.status !== "CANCELLED" && b.status !== "EXPIRED" && dateIn(new Date(b.startsAt), zone) === today && b.person).map((b) => b.person!.id));

    for (const b of file.bookings) {
      const receipt = await db.foArrivalReceipt.findFirst({ where: firmScope(firmId, { door: "MANUAL" as const, intakeKey: `manual:${b.leadRequestId}` }), select: { leadId: true } });
      const lead = receipt?.leadId ? await db.foLead.findFirst({ where: firmScope(firmId, { id: receipt.leadId }), select: { personId: true } }) : null;
      const startsAt = startToday(now, b.minutesFromNow, zone);
      if (!lead || !startsAt || bookedToday.has(lead.personId)) { out.skipped++; continue; }
      // Review N2: a refused booking (an overlap, a busy calendar) is logged and skipped; the rest are still written.
      try { await svc.booking.staffCreate(ctx, { typeId: type.id, personId: lead.personId, mode: b.mode, startsAt: startsAt.toISOString(), timeZone: zone, hostStaffId: ctx.staffId, bookAnyway: true, acceptedWarnings: ACCEPTED }); }
      catch (e) { logPort.error("demo_booking_refused", e, { at: "PL-18 seed" }); out.skipped++; continue; }
      bookedToday.add(lead.personId); out.bookings++;
    }

    for (const t of file.tasks) {
      const due = { date: addDays(today, t.dueInDays), ...(t.time ? { time: t.time } : {}), zone };
      const had = await db.platTask.findFirst({ where: firmScope(firmId, { requestKey: t.requestKey }), select: { id: true, status: true, dueAt: true, version: true } });
      if (had) {
        // QA-1312: the golden copy carries no overdue task on the day of the film: a Sample task written on an earlier
        // reset that is still open and now past due moves to its date in the file, through the Tasks service's own edit
        // (its audit line, as a person's change); one that is done, cancelled or not yet due is left as it is.
        if ((OPEN_STATUSES as readonly string[]).includes(had.status) && had.dueAt && had.dueAt.getTime() < now.getTime()) {
          try { await svc.tasks.edit(ctx, had.id, { version: had.version, due }); out.tasks++; continue; }
          catch (e) { logPort.error("demo_task_refused", e, { at: "PL-18 seed" }); }
        }
        out.skipped++; continue;
      }
      try {
        await svc.tasks.create(ctx, { host: { type: "firm" }, title: t.title, priority: t.priority, assigneeStaffId: ctx.staffId, due }, t.requestKey);
      } catch (e) { logPort.error("demo_task_refused", e, { at: "PL-18 seed" }); out.skipped++; continue; }
      out.tasks++;
    }
    return out;
  });
}

/** The same, never throwing (a failure is logged, the error object only, and the reset or load goes on); the services
 *  found by class, as demo.ts finds IR-2c's. */
export async function seedDemoBookingsSafely(db: PrismaClient, firmId: string | null, get: Get, where: string): Promise<DemoBookingsResult | null> {
  const [booking, feed, tasks] = [get(Booking), get(BookingFeed), get(Tasks)];
  if (!firmId || !booking || !feed || !tasks) { console.info(`${where}: demo bookings not written (PL-18): ${!firmId ? "no Sample firm" : "the booking or task services are not loaded"}`); return null; }
  try {
    const r = await seedDemoBookings(db, firmId, { booking, feed, tasks });
    if (r.why) console.info(`${where}: demo bookings not written (PL-18): ${r.why}`);
    return r;
  } catch (e) {
    logPort.error("demo_bookings_failed", e, { at: where });
    return null;
  }
}
