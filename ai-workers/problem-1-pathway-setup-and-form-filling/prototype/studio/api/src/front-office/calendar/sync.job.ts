// FO-3s4 (2) (R1.43; AG-4-42, AG04-D12, AG-4-34): a booking's event in its host's own calendar. After each commit the
// booking service queues one keyed JobPort job per host it touched, key `calendar:<booking>:<host>:<sequence>` (a
// reconnect's re-write adds `:r<ms>`, so its key is new): scheduled, rescheduled and host changed write (insert, or patch
// the event already written); cancelled, moved away from this host, or over, delete it. The job:
//   * runs for the booking's current SEQUENCE only: an older job finds a newer SEQUENCE and does nothing, so 20 moves in
//     a row leave one event carrying the last SEQUENCE;
//   * never touches the booking row (a failed write never loses or changes a booking, AG-4-34); its own state is the
//     fo_calendar_event row: PENDING, WRITTEN with the provider's id, FAILED with the attempts counted, and a throw so
//     PF-14's runner retries with its back-off (a revoked token is not retried: the health check tells the person);
//   * writes nothing while the connection is FAILED, the person is deactivated or there is no booking calendar;
//   * writes AG04-D12's text only: "<type> — <booker name>", the times, the booker's zone, the meeting link or office
//     address and the staff-only "Open in Expat Ready" link. Never an answer, phone, email or note (the port's
//     CalendarEventInput has no field for them).
// Under PF-12's walls the job runs as its firm (PlatformJobs: firmId), so it never reads another firm's connection.
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { CalendarRefused, type CalendarEventInput } from "../../../../ports/calendar.port.ts";
import type { ClockPort } from "../../../../ports/clock.ts";
import type { JobPort, JobRun } from "../../../../ports/jobs.ts";
import { firmScope } from "../../platform/firm-scope.ts";
import { DEFAULT_RETRY } from "../../platform/jobs/pgboss-jobs.ts";
import { linkFor } from "../booking/video/service.ts";
import type { CalendarConnections } from "./connections.ts";

export const CALENDAR_SYNC_QUEUE = "front_office.calendar_sync";
const Payload = z.strictObject({ bookingId: z.uuid(), hostStaffId: z.uuid(), sequence: z.number().int().min(0) });
const ACTIVE = ["SCHEDULED", "RESCHEDULED"];

/** What the event says (AG04-D12), from the booking service, which owns the type, the person and the link. */
export type EventText = { title: string; timeZone: string; openUrl: string; location?: string };
export type BookingForEvent = { id: string; firmId: string; staffId: string; status: string; sequence: number; startsAt: Date; endsAt: Date };

export const syncKey = (bookingId: string, hostStaffId: string, sequence: number, resync?: number) => `calendar:${bookingId}:${hostStaffId}:${sequence}${resync !== undefined ? `:r${resync}` : ""}`;

export class CalendarSync {
  /** `linkNeeded` (LIVE-CONNECTIONS-DEMO, review r1 I3): tells the host a Video booking still has no join link (the booking
   *  service sends its one "video link needed" item, AG-4-29 rule 7), when the Meet the booking waits for cannot come. */
  constructor(private readonly d: { db: PrismaClient; jobs: JobPort; clock: ClockPort; connections: CalendarConnections; describe: (b: BookingForEvent) => Promise<EventText>; warn?: (m: string) => void; linkNeeded?: (b: BookingForEvent) => Promise<void> }) {}

  private get port() { return this.d.connections.d.calendar; }

  async register(): Promise<void> { await this.d.jobs.handle(CALENDAR_SYNC_QUEUE, (job) => this.run(job)); }

  /** After a commit: one job per host the change touched (the old host too when it changed). Never throws. */
  async queue(b: BookingForEvent, hosts: string[], resync?: number): Promise<void> {
    for (const host of [...new Set(hosts.filter(Boolean))]) {
      try { await this.d.jobs.enqueue(CALENDAR_SYNC_QUEUE, { bookingId: b.id, hostStaffId: host, sequence: b.sequence }, { firmId: b.firmId, key: syncKey(b.id, host, b.sequence, resync) }); }
      catch (e) { (this.d.warn ?? console.warn)(`calendar job for booking ${b.id} not queued: ${e instanceof Error ? e.name : "error"}`); }
    }
  }

  /** After a (re)connect or a new booking calendar: every future active booking of the host is written again, and
   *  (review I1, round 1) every event of the host whose booking was cancelled or moved to another host while nothing
   *  could be written (a FAILED connection) is deleted now, so a change made during the break is not lost. */
  async resyncHost(firmId: string, staffId: string): Promise<number> {
    const now = this.d.clock.now(), sel = { id: true, firmId: true, staffId: true, status: true, sequence: true, startsAt: true, endsAt: true } as const;
    const rows = await this.d.db.foBooking.findMany({ where: firmScope(firmId, { staffId, status: { in: ["SCHEDULED", "RESCHEDULED"] as ("SCHEDULED" | "RESCHEDULED")[] }, endsAt: { gt: now } }), select: sel });
    const left = await this.d.db.foBooking.findMany({ where: firmScope(firmId, { calendarEvents: { some: { hostStaffId: staffId } }, OR: [{ status: "CANCELLED" as const }, { staffId: { not: staffId } }] }), select: sel });
    for (const b of [...rows, ...left]) await this.queue(b, [staffId], now.getTime());
    return rows.length + left.length;
  }

  async run(job: JobRun): Promise<void> {
    const p = Payload.parse(job.payload);
    if (!job.firmId) return;
    const firmId = firmScope(job.firmId).firmId, db = this.d.db;
    const b = await db.foBooking.findFirst({ where: firmScope(firmId, { id: p.bookingId }), select: { id: true, firmId: true, staffId: true, status: true, sequence: true, startsAt: true, endsAt: true, mode: true } });
    if (!b || b.sequence !== p.sequence) return;   // gone, or a newer change has its own job
    const want = ACTIVE.includes(b.status) && b.staffId === p.hostStaffId && b.endsAt.getTime() > this.d.clock.now().getTime();
    // LIVE-CONNECTIONS-DEMO (R1.80): Google Meet. The booking's own link decides first (review r1 I2): a Meet already saved
    // keeps being asked for (a patch keeps it), another link (my link) means none; only a Video booking with no link yet
    // asks the host's video source now (video/service.ts linkFor: CALENDAR = Meet, which setVideo left for this job).
    const video = b.mode === "VIDEO" && want ? await db.foBookingVideo.findFirst({ where: firmScope(firmId, { bookingId: b.id, voidedAt: null }), select: { provider: true } }) : null;
    const meet = b.mode === "VIDEO" && want && (video ? video.provider === "GOOGLE_MEET" : (await linkFor(db, firmId, b.staffId))?.source === "CALENDAR");
    // Review r1 I3: a Video booking with no link whose host has a calendar connection (so it waits for a Meet) and whose
    // Meet cannot come (the connection unusable or revoked, no booking calendar, no join link in Google's answer) tells
    // the host, once per booking (the notification port keeps one per person, item and kind). Never throws.
    const linkNeeded = async () => {
      if (!(b.mode === "VIDEO" && want && !video && this.d.linkNeeded)) return;
      if (!(await db.foCalendarConnection.count({ where: firmScope(firmId, { staffId: p.hostStaffId }) }))) return;   // no calendar: the booking already told the host (setVideo)
      await this.d.linkNeeded(b).catch((e) => (this.d.warn ?? console.warn)(`video link notice for booking ${b.id} not sent: ${e instanceof Error ? e.name : "error"}`));
    };
    const conn = await this.d.connections.usable(db, firmId, p.hostStaffId);
    if (!conn) { await linkNeeded(); return; }   // no connection, FAILED, or the person is deactivated: no write (AG-4-43)
    const ev = await db.foCalendarEvent.findFirst({ where: firmScope(firmId, { bookingId: b.id, hostStaffId: p.hostStaffId }) });
    const calendarId = conn.bookingCalendarId;
    const failed = async (e: unknown, id: string) => {
      await this.d.connections.markAfter(conn, e);
      await db.foCalendarEvent.updateMany({ where: firmScope(firmId, { id }), data: { state: "FAILED", attempts: { increment: 1 } } });
      if (e instanceof CalendarRefused && e.code === "REVOKED") { await linkNeeded(); return; }   // not retried: the health check tells the person once
      // Review r2 I3: the queue's last try (DEFAULT_RETRY: the first run and its retries) failed too: the Meet will not come.
      if (job.attempt >= 1 + DEFAULT_RETRY.retryLimit) await linkNeeded();
      throw e instanceof CalendarRefused ? e : new Error("calendar write failed");
    };
    if (!want) {
      if (!ev) return;
      if (ev.externalEventId && calendarId && ev.connectionId === conn.id) {
        try { await this.port.deleteEvent(this.d.connections.conn(conn), calendarId, ev.externalEventId); }
        catch (e) { if (!(e instanceof CalendarRefused && e.code === "NOT_FOUND")) return failed(e, ev.id); }   // already gone: done
      }
      await db.foCalendarEvent.deleteMany({ where: firmScope(firmId, { id: ev.id }) });
      return;
    }
    if (!calendarId) { await linkNeeded(); return; }   // no booking calendar picked: nothing to write to
    const row = ev && ev.connectionId === conn.id ? ev
      : ev ? (await db.foCalendarEvent.updateMany({ where: firmScope(firmId, { id: ev.id }), data: { connectionId: conn.id, externalEventId: null, state: "PENDING" } }), { ...ev, connectionId: conn.id, externalEventId: null })
      : await db.foCalendarEvent.create({ data: { firmId, bookingId: b.id, hostStaffId: p.hostStaffId, connectionId: conn.id, sequence: b.sequence, state: "PENDING" } });
    const text = await this.d.describe(b);
    const input = (id?: string | null): CalendarEventInput => ({
      booking_id: b.id, ...(id ? { external_event_id: id } : {}), title: text.title, start: b.startsAt.toISOString(), end: b.endsAt.toISOString(),
      time_zone: text.timeZone, sequence: b.sequence, open_url: text.openUrl, ...(text.location ? { location: text.location } : {}), meet,
    });
    try {
      let written;
      try { written = await this.port.upsertEvent(this.d.connections.conn(conn), calendarId, input(row.externalEventId)); }
      catch (e) {
        // The person deleted the event (or changed their booking calendar): write it afresh, once.
        if (!(e instanceof CalendarRefused && e.code === "NOT_FOUND" && row.externalEventId)) throw e;
        written = await this.port.upsertEvent(this.d.connections.conn(conn), calendarId, input(null));
      }
      // Fresh review I1: the booking calendar changed while this write was out (it read the old one): the event just
      // written is taken off that calendar again and the row is left to the re-write the change queued.
      const now = await db.foCalendarConnection.findFirst({ where: firmScope(firmId, { id: conn.id }), select: { bookingCalendarId: true } });
      if (now?.bookingCalendarId !== calendarId) {
        try { await this.port.deleteEvent(this.d.connections.conn(conn), calendarId, written.external_event_id); }
        catch (e) { if (!(e instanceof CalendarRefused && e.code === "NOT_FOUND")) (this.d.warn ?? console.warn)(`calendar event not removed after a booking-calendar change: ${e instanceof Error ? e.name : "error"}`); }
        return;
      }
      await db.foCalendarEvent.updateMany({ where: firmScope(firmId, { id: row.id }), data: { state: "WRITTEN", externalEventId: written.external_event_id, sequence: b.sequence, attempts: { increment: 1 } } });
      // The Meet's join link becomes the booking's video link (fo_booking_video: the one read for the emails, the .ics,
      // the reminders and the client's manage page). Review r1 I1: only while the booking is still this job's (same
      // SEQUENCE, active, this host), read under the booking's row lock as every booking change takes it (booking/
      // service.ts lock), so a cancel or a host change made while Google answered wins and this link is not saved (the
      // newer change's own job writes the event again). No join link in Google's answer (Meet off for the account): none
      // saved, "Your join link will follow." stays, and the host is told (I3).
      if (meet && written.join_url) {
        const url = written.join_url, eventId = written.external_event_id;
        await db.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT id FROM fo_booking WHERE firm_id = ${firmId}::uuid AND id = ${b.id}::uuid FOR UPDATE`;
          const cur = await tx.foBooking.findFirst({ where: firmScope(firmId, { id: b.id }), select: { sequence: true, status: true, staffId: true } });
          if (!cur || cur.sequence !== b.sequence || !ACTIVE.includes(cur.status) || cur.staffId !== p.hostStaffId) return;
          const at = { firmId, bookingId: b.id }, v = { meetingLink: url, provider: "GOOGLE_MEET" as const, externalMeetingId: eventId, voidedAt: null };
          await tx.foBookingVideo.upsert({ where: { firmId_bookingId: at }, create: { ...at, ...v }, update: v });
        });
      } else if (meet && !video) await linkNeeded();
    } catch (e) { return failed(e, row.id); }
  }
}

