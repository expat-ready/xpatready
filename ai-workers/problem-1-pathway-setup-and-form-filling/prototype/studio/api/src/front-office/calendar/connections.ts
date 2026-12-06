// FO-3s4 and FO-3s5 (R1.43 two-way calendar sync; AG-4-40, AG-4-41, AG-4-42, AG-4-43, AG-4-56, AG-16-16): a person's own
// calendar connection, as the booking service and My account → Calendar use it. One class, over CalendarPort (the Google
// adapter, FO-3s2, or the fake) and SecretBoxPort (the tokens are opened only for a call and never logged or answered).
//   * Busy (AG-4-41): `busyFor` reads each host's busy blocks over the calendars the person ticked, once a minute per host
//     and range (a 60-second cache); `fresh` skips the cache (the booking write's re-read, AG-4-25 rule 1). A FAILED
//     connection, a deactivated person or no connection reads as no blocks (Expat Ready's hours alone, AG-4-41 rule 4); a
//     read that fails or takes longer than the time limit also reads as none, and marks the connection DEGRADED (no
//     answer) or FAILED (revoked) through healthAfter. Never inside a booking's transaction (AG-4-26 rule 8): the
//     caller reads first and passes the blocks in.
//   * Events Expat Ready wrote itself are ignored: a block with exactly the times of one of the host's bookings that has
//     an fo_calendar_event row (the booking already blocks by its own row; the move of that booking must not be blocked by
//     its own event).
//   * Connect (the callback) seals the tokens, ticks the main calendar and makes it the booking calendar the first time,
//     sets CONNECTED and clears the break notice; a reconnect then writes every future booking's event again (AG-4-43).
//   * Disconnect drops the tokens (the row and its event rows; the events already in the person's calendar stay theirs).
// Every change writes one audit line of ids and facts (no token, no calendar name).
import type { PrismaClient, Prisma } from "@prisma/client";
import type { AuditPort } from "../../../../ports/audit.ts";
import {
  CalendarRefused, healthAfter, tokensFromPlain, tokensToPlain,
  type BusyBlock, type CalendarConn, type CalendarGrant, type CalendarHealth, type CalendarInfo, type CalendarPort, type CalendarProvider,
} from "../../../../ports/calendar.port.ts";
import type { ClockPort } from "../../../../ports/clock.ts";
import type { SecretBoxPort, SecretOwner } from "../../../../ports/secret-box.ts";
import { firmScope } from "../../platform/firm-scope.ts";

type Tx = Prisma.TransactionClient;
type Db = PrismaClient | Tx;
export type Range = { from: Date; to: Date };
export type ConnectionRow = Awaited<ReturnType<PrismaClient["foCalendarConnection"]["findFirstOrThrow"]>>;

const MIN = 60_000, DAY = 24 * 60 * MIN;
/** Sample: how long the slot page waits for a person's calendar before it shows Expat Ready's hours alone. */
export const BUSY_TIME_LIMIT_MS = 3_000;
/** AG-4-41: busy blocks are kept a minute per host and range. */
export const BUSY_CACHE_MS = 60_000;
const CACHE_MAX = 2_000;

export type CalendarDeps = {
  db: PrismaClient;
  calendar: CalendarPort;
  box: SecretBoxPort;
  clock: ClockPort;
  audit: AuditPort<Tx>;
  /** After a (re)connect: queue the writes of every future booking of this host (the booking service's `resyncHost`). */
  resync?: (firmId: string, staffId: string) => Promise<void>;
  warn?: (msg: string) => void;
  busyTimeLimitMs?: number;
};

/** What My account → Calendar shows (never a token, never a scope string). */
export type CalendarStatus = {
  connected: boolean;
  provider: CalendarProvider | null;
  status: "CONNECTED" | "NEEDS_RECONNECTING" | null;
  calendars: CalendarInfo[] | null;
  busyCalendarIds: string[];
  bookingCalendarId: string | null;
  /** True when the calendar list could not be read just now (the connection stays; the page says so). */
  calendarsUnavailable: boolean;
};

export const ownerOf = (firmId: string, staffId: string): SecretOwner => ({ firmId, personId: staffId, purpose: "calendar" });

export class CalendarConnections {
  private readonly cache = new Map<string, { at: number; blocks: Range[] }>();
  private readonly warn: (msg: string) => void;
  constructor(readonly d: CalendarDeps) { this.warn = d.warn ?? ((m) => console.warn(`[calendar] ${m}`)); }

  /** The port's view of a connection: its tokens opened for this call; refreshed tokens are sealed and stored again. */
  conn(row: ConnectionRow): CalendarConn {
    const owner = ownerOf(row.firmId, row.staffId);
    return {
      provider: row.provider,
      tokens: tokensFromPlain(this.d.box.open(owner, row.tokenCredential)),
      onTokens: async (t) => { await this.d.db.foCalendarConnection.updateMany({ where: firmScope(row.firmId, { id: row.id }), data: { tokenCredential: this.d.box.seal(owner, tokensToPlain(t)) } }); },
    };
  }

  /** The person's connection when they are an active member and it is not FAILED (the one a read or write may use). */
  async usable(db: Db, firmId: string, staffId: string): Promise<ConnectionRow | null> {
    const row = await db.foCalendarConnection.findFirst({ where: firmScope(firmId, { staffId, status: { in: ["CONNECTED", "DEGRADED"] as ("CONNECTED" | "DEGRADED")[] }, staff: { status: "ACTIVE" as const } }) });
    return row;
  }

  /** Busy blocks per host (AG-4-41): see the file's head. Never throws. */
  async busyFor(db: Db, firmId: string, staffIds: string[], from: Date, to: Date, opts: { fresh?: boolean; ignoreBookingId?: string } = {}): Promise<Map<string, Range[]>> {
    const out = new Map<string, Range[]>();
    if (!staffIds.length) return out;
    const rows = await db.foCalendarConnection.findMany({ where: firmScope(firmId, { staffId: { in: [...new Set(staffIds)] }, status: { in: ["CONNECTED", "DEGRADED"] as ("CONNECTED" | "DEGRADED")[] }, staff: { status: "ACTIVE" as const } }) });
    if (!rows.length) return out;
    // A read covers the asked range and a day either side (gaps), never more than 62 days (BusyQuery).
    // Break M2 (round 1): snapped out to whole UTC hours, so a page whose range starts "now" reads the same key (the 60 s
    // cache works for the default public page too; a wider read is never wrong).
    const HOUR = 3_600_000, qFromMs = Math.floor((from.getTime() - DAY) / HOUR) * HOUR;
    const qFrom = new Date(qFromMs), qTo = new Date(Math.min(Math.ceil((to.getTime() + DAY) / HOUR) * HOUR, qFromMs + 62 * DAY));
    const own = await this.ownTimes(db, firmId, rows.map((r) => r.staffId), qFrom, qTo, opts.ignoreBookingId);
    await Promise.all(rows.map(async (row) => {
      const blocks = await this.blocksOf(row, qFrom, qTo, !!opts.fresh);
      const mine = own.get(row.staffId) ?? new Set<string>();
      const kept = blocks.filter((b) => !mine.has(`${b.from.getTime()}|${b.to.getTime()}`));
      if (kept.length) out.set(row.staffId, kept);
    }));
    return out;
  }

  /** The times of the hosts' bookings Expat Ready wrote to their calendars (and the booking being moved), "<from ms>|<to ms>". */
  private async ownTimes(db: Db, firmId: string, staffIds: string[], from: Date, to: Date, ignoreBookingId?: string): Promise<Map<string, Set<string>>> {
    const rows = await db.foBooking.findMany({
      where: firmScope(firmId, { startsAt: { lt: to }, endsAt: { gt: from }, OR: [{ staffId: { in: staffIds }, calendarEvents: { some: {} } }, ...(ignoreBookingId ? [{ id: ignoreBookingId }] : [])] }),
      select: { staffId: true, startsAt: true, endsAt: true, calendarEvents: { select: { hostStaffId: true } } },
    });
    const m = new Map<string, Set<string>>();
    for (const r of rows) for (const h of new Set([r.staffId, ...r.calendarEvents.map((e) => e.hostStaffId)])) {
      if (!h) continue;
      (m.get(h) ?? m.set(h, new Set()).get(h)!).add(`${r.startsAt.getTime()}|${r.endsAt.getTime()}`);
    }
    return m;
  }

  private async blocksOf(row: ConnectionRow, from: Date, to: Date, fresh: boolean): Promise<Range[]> {
    const key = `${row.firmId}|${row.staffId}|${row.id}|${from.getTime()}|${to.getTime()}`, now = this.d.clock.now().getTime();
    const hit = this.cache.get(key);
    if (!fresh && hit && now - hit.at < BUSY_CACHE_MS) return hit.blocks;
    const ids = row.busyCalendarIds;
    if (!ids.length) return [];
    let blocks: BusyBlock[];
    try {
      blocks = await withLimit(this.d.calendar.busy(this.conn(row), ids, from.toISOString(), to.toISOString()), this.d.busyTimeLimitMs ?? BUSY_TIME_LIMIT_MS);
    } catch (e) {
      await this.markAfter(row, e);
      return [];   // AG-4-41 rule 4: Expat Ready's hours alone
    }
    const ranges = blocks.map((b) => ({ from: new Date(b.start), to: new Date(b.end) }));
    if (this.cache.size >= CACHE_MAX) for (const [k, v] of this.cache) if (now - v.at >= BUSY_CACHE_MS || this.cache.size >= CACHE_MAX) this.cache.delete(k);
    this.cache.set(key, { at: now, blocks: ranges });
    if (row.status === "DEGRADED") await this.setHealth(row, "CONNECTED");
    return ranges;
  }

  /** The health a failed call means (healthAfter), stored; a new FAILED is left for the health check to tell (once). */
  async markAfter(row: ConnectionRow, e: unknown): Promise<CalendarHealth> {
    const next = healthAfter(e, row.status);
    this.warn(`calendar call failed for a connection (${e instanceof CalendarRefused ? e.code : "error"}): ${next}`);
    if (next !== row.status) await this.setHealth(row, next);
    return next;
  }

  async setHealth(row: ConnectionRow, status: CalendarHealth): Promise<void> {
    // Fresh review I3: only while the row still holds the tokens this call used (a reconnect meanwhile wins).
    await this.d.db.foCalendarConnection.updateMany({ where: firmScope(row.firmId, { id: row.id, tokenCredential: row.tokenCredential }), data: { status, lastCheckedAt: this.d.clock.now() } });
    row.status = status;
    this.forget(row.firmId, row.staffId);
  }

  forget(firmId: string, staffId: string) { const p = `${firmId}|${staffId}|`; for (const k of this.cache.keys()) if (k.startsWith(p)) this.cache.delete(k); }

  // ======================================================================================== My account → Calendar (FO-3s5)
  async status(firmId: string, staffId: string): Promise<CalendarStatus> {
    const row = await this.d.db.foCalendarConnection.findFirst({ where: firmScope(firmId, { staffId }) });
    if (!row) return { connected: false, provider: null, status: null, calendars: null, busyCalendarIds: [], bookingCalendarId: null, calendarsUnavailable: false };
    let calendars: CalendarInfo[] | null = null, unavailable = false;
    if (row.status !== "FAILED") {
      try { calendars = await withLimit(this.d.calendar.listCalendars(this.conn(row)), this.d.busyTimeLimitMs ?? BUSY_TIME_LIMIT_MS); }
      catch (e) { unavailable = true; await this.markAfter(row, e); }
    }
    // Break M4 (round 1): a ticked or booking calendar the account no longer lists is not shown as chosen, so Save never
    // sends an id the person cannot see or untick (the stored row keeps it until they save).
    const listed = calendars ? new Set(calendars.map((c) => c.id)) : null;
    return { connected: true, provider: row.provider, status: row.status === "FAILED" ? "NEEDS_RECONNECTING" : "CONNECTED", calendars: row.status === "FAILED" ? null : calendars,
      busyCalendarIds: listed ? row.busyCalendarIds.filter((c) => listed.has(c)) : row.busyCalendarIds,
      bookingCalendarId: listed && row.bookingCalendarId && !listed.has(row.bookingCalendarId) ? null : row.bookingCalendarId, calendarsUnavailable: unavailable };
  }

  /** The callback's grant, for the person the signed state named. A reconnect keeps the person's ticks and booking
   *  calendar; the first connect ticks the main calendar and makes it the booking calendar (AG-4-40 rule 2). */
  async connect(grant: CalendarGrant, actor: string): Promise<void> {
    const firmId = firmScope(grant.firm_id).firmId, staffId = grant.staff_id;
    const sealed = this.d.box.seal(ownerOf(firmId, staffId), tokensToPlain(grant.tokens));
    const staff = await this.d.db.platformStaff.findFirst({ where: firmScope(firmId, { id: staffId, status: "ACTIVE" as const }), select: { id: true } });
    if (!staff) throw new CalendarRefused("STATE_INVALID", "This sign-in is not for an active member of the firm.");
    let calendars: CalendarInfo[] = [];
    try { calendars = await this.d.calendar.listCalendars({ provider: grant.provider, tokens: grant.tokens }); } catch { calendars = []; }
    const main = calendars.find((c) => c.primary) ?? calendars[0];
    const now = this.d.clock.now();
    await this.d.db.$transaction(async (tx) => {
      const before = await tx.foCalendarConnection.findFirst({ where: firmScope(firmId, { staffId }) });
      const keep = before && before.provider === grant.provider;
      const ids = new Set(calendars.map((c) => c.id));
      const busy = keep ? before.busyCalendarIds.filter((c) => ids.size === 0 || ids.has(c)) : main ? [main.id] : [];
      // Break m4 (round 1): a kept booking calendar must still be listed and writable.
      const booking = keep && before.bookingCalendarId && (ids.size === 0 || calendars.some((c) => c.id === before.bookingCalendarId && c.can_write)) ? before.bookingCalendarId : main && main.can_write ? main.id : (calendars.find((c) => c.can_write)?.id ?? null);
      const data = { provider: grant.provider, tokenCredential: sealed, grantedScopes: grant.granted_scopes, busyCalendarIds: busy, bookingCalendarId: booking, status: "CONNECTED" as const, lastCheckedAt: now, brokenNotifiedAt: null, connectedAt: now };
      if (before && !keep) await tx.foCalendarEvent.deleteMany({ where: firmScope(firmId, { connectionId: before.id }) });   // another provider: the old events are not in this calendar
      if (before) await tx.foCalendarConnection.updateMany({ where: firmScope(firmId, { id: before.id }), data });
      else await tx.foCalendarConnection.create({ data: { firmId, staffId, ...data } });
      await this.d.audit.record(tx, { firmId, actor, action: before ? "calendar.reconnected" : "calendar.connected", entity: "fo_calendar_connection", entityKey: staffId,
        summary: before ? "A calendar connection was connected again." : "A calendar was connected.", detail: { staffId, provider: grant.provider, busyCalendars: busy.length, bookingCalendarSet: booking !== null },
        before: before ? { status: before.status, provider: before.provider } : null, after: { status: "CONNECTED", provider: grant.provider } });
    });
    this.forget(firmId, staffId);
    if (this.d.resync) { try { await this.d.resync(firmId, staffId); } catch (e) { this.warn(`resync after connect failed: ${e instanceof Error ? e.name : "error"}`); } }
  }

  /** The person's ticks and booking calendar (AG-4-40 rule 2): only calendars their account lists; the booking calendar
   *  must be one they can write to. Returns null when there is no usable connection. */
  async choose(firmId: string, staffId: string, pick: { busyCalendarIds: string[]; bookingCalendarId: string | null }, actor: string): Promise<{ refused: string; field: string } | null> {
    const row = await this.d.db.foCalendarConnection.findFirst({ where: firmScope(firmId, { staffId }) });
    if (!row || row.status === "FAILED") return { refused: "Your calendar needs reconnecting before you can change this.", field: "busyCalendarIds" };
    let calendars: CalendarInfo[];
    try { calendars = await withLimit(this.d.calendar.listCalendars(this.conn(row)), this.d.busyTimeLimitMs ?? BUSY_TIME_LIMIT_MS); }
    catch (e) { await this.markAfter(row, e); return { refused: "Your calendars could not be read just now. Please try again.", field: "busyCalendarIds" }; }
    const byId = new Map(calendars.map((c) => [c.id, c]));
    const busy = [...new Set(pick.busyCalendarIds)];
    if (busy.some((c) => !byId.has(c))) return { refused: "Choose calendars from your list.", field: "busyCalendarIds" };
    if (pick.bookingCalendarId !== null && !byId.get(pick.bookingCalendarId)?.can_write) return { refused: "Choose a calendar you can add events to.", field: "bookingCalendarId" };
    const moving = pick.bookingCalendarId !== row.bookingCalendarId && !!row.bookingCalendarId;
    // Review r2 I1: the events written to the old booking calendar are read in the same transaction as the change, so
    // any later write (a job running meanwhile) is one to the new calendar and is never taken off by mistake.
    const written = await this.d.db.$transaction(async (tx) => {
      await tx.foCalendarConnection.updateMany({ where: firmScope(firmId, { id: row.id }), data: { busyCalendarIds: busy, bookingCalendarId: pick.bookingCalendarId } });
      const evs = moving ? await tx.foCalendarEvent.findMany({ where: firmScope(firmId, { connectionId: row.id, externalEventId: { not: null } }), select: { id: true, externalEventId: true } }) : [];
      await this.d.audit.record(tx, { firmId, actor, action: "calendar.choices_changed", entity: "fo_calendar_connection", entityKey: staffId, summary: "The calendars checked for busy times or the booking calendar changed.",
        detail: { staffId, busyCalendars: busy.length, bookingCalendarChanged: pick.bookingCalendarId !== row.bookingCalendarId },
        before: { busyCalendars: row.busyCalendarIds.length, bookingCalendarSet: row.bookingCalendarId !== null }, after: { busyCalendars: busy.length, bookingCalendarSet: pick.bookingCalendarId !== null } });
      return evs.map((e) => ({ id: e.id, externalEventId: e.externalEventId! }));
    });
    this.forget(firmId, staffId);
    // Review I3 (round 1): the events already written leave the old booking calendar before the re-write, so a booking
    // is never in two calendars (the event row does not name its calendar; it was always the booking calendar).
    if (moving) await this.takeEventsOff(row, row.bookingCalendarId!, written);
    if (pick.bookingCalendarId !== row.bookingCalendarId && this.d.resync) { try { await this.d.resync(firmId, staffId); } catch (e) { this.warn(`resync after choose failed: ${e instanceof Error ? e.name : "error"}`); } }
    return null;
  }

  /** After the booking calendar changed: each event that was in the old one when the change committed (`written`) is
   *  deleted there (an event already gone is fine), and its row goes back to PENDING with no provider id only while it
   *  still holds that id (review r2 I1: a job that wrote the new calendar meanwhile keeps its own). Outside any
   *  transaction; a failed delete is warned and the row is still reset (the person can remove that one event). */
  private async takeEventsOff(row: ConnectionRow, oldCalendarId: string, written: { id: string; externalEventId: string }[]): Promise<void> {
    const db = this.d.db, firmId = row.firmId;
    for (const ev of written) {
      try { await this.d.calendar.deleteEvent(this.conn(row), oldCalendarId, ev.externalEventId); }
      catch (e) { if (!(e instanceof CalendarRefused && e.code === "NOT_FOUND")) { await this.markAfter(row, e); this.warn(`calendar event not removed from the old booking calendar: ${e instanceof Error ? e.name : "error"}`); } }
      await db.foCalendarEvent.updateMany({ where: firmScope(firmId, { id: ev.id, externalEventId: ev.externalEventId }), data: { externalEventId: null, state: "PENDING" } });
    }
  }

  /** Drops the person's tokens: the connection and its event rows (AG-4-40 rule 4; FO-3s4 (4) for a deactivated person).
   *  True when there was one. */
  async disconnect(db: PrismaClient, firmId: string, staffId: string, actor: string, why: "disconnected" | "deactivated" = "disconnected"): Promise<boolean> {
    const done = await db.$transaction(async (tx) => {
      const row = await tx.foCalendarConnection.findFirst({ where: firmScope(firmId, { staffId }) });
      if (!row) return false;
      await tx.foCalendarEvent.deleteMany({ where: firmScope(firmId, { connectionId: row.id }) });
      await tx.foCalendarConnection.deleteMany({ where: firmScope(firmId, { id: row.id }) });
      await this.d.audit.record(tx, { firmId, actor, action: why === "deactivated" ? "calendar.dropped_deactivated" : "calendar.disconnected", entity: "fo_calendar_connection", entityKey: staffId,
        summary: why === "deactivated" ? "A deactivated person's calendar connection was dropped; its tokens were deleted." : "A calendar was disconnected; its tokens were deleted.",
        detail: { staffId, provider: row.provider }, before: { status: row.status, provider: row.provider }, after: null });
      return true;
    });
    this.forget(firmId, staffId);
    return done;
  }
}

/** The call, or CalendarRefused TIMEOUT after `ms` (the call itself is left to finish; its answer is not used). */
export function withLimit<T>(p: Promise<T>, ms: number): Promise<T> {
  let t: NodeJS.Timeout | undefined;
  return Promise.race([p, new Promise<never>((_, rej) => { t = setTimeout(() => rej(new CalendarRefused("TIMEOUT", "The calendar did not answer in time.")), ms); })]).finally(() => clearTimeout(t));
}
