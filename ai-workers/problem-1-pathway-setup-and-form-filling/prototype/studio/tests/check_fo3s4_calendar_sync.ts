// FO-3s4 (R1.43 two-way calendar sync; AG-4-26, AG-4-27, AG-4-41, AG-4-42, AG-4-43, AG-16-16, AG04-D12): busy times
// block slots, bookings are written to the host's calendar, a broken connection falls back. Each line of the row's
// "Done when" with a passing and a failing case, on CalendarPort's fake (ports/fakes/calendar.fake.ts) over a scratch
// database (every migration): the booking service with PF-0p's fake clock, jobs, mail, audit, notifications and the
// ArrivalPort fake, SecretBoxPort's fake box (the tokens are sealed as on a real server). No network, no model call
// (US$0). Dropped at the end.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo3s4_calendar_sync.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fakeArrival } from "../ports/arrival.ts";
import { fakeAudit, type AuditPort } from "../ports/audit.ts";
import { CalendarRefused, type CalendarPort } from "../ports/calendar.port.ts";
import { FakeClock } from "../ports/clock.ts";
import { fakeCalendar } from "../ports/fakes/calendar.fake.ts";
import { fakeJobs } from "../ports/jobs.ts";
import { fakeMail } from "../ports/mail.ts";
import { fakeNotifications } from "../ports/notifications.ts";
import { fakeSecretBox } from "../ports/secret-box.ts";
import type { StaffContext } from "../ports/staff.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_fo3s4_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const TZ = "America/Toronto";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = URL;

const { BookingService } = await import("../api/src/front-office/booking/service.ts");
const { wallToUtc } = await import("../api/src/front-office/booking/slots.ts");
const { copyFirmHoursTo } = await import("../api/src/front-office/booking-seed.ts");
const { CalendarConnections } = await import("../api/src/front-office/calendar/connections.ts");
const { CalendarHealthCheck, BROKEN_MAIL } = await import("../api/src/front-office/calendar/health.job.ts");
const { CALENDAR_SYNC_QUEUE } = await import("../api/src/front-office/calendar/sync.job.ts");

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL, options: "-c TimeZone=UTC" }) });
const at = (s: string) => { const [d, t] = s.split(" "); const [y, m, dd] = d.split("-").map(Number); const [h, mi] = t.split(":").map(Number); return wallToUtc(y, m, dd, h * 60 + mi, TZ)!; };
const iso = (s: string) => at(s).toISOString();
const has = (slots: { startsAt: string }[], s: string) => slots.some((x) => x.startsAt === iso(s));
const status = (e: unknown) => (e as { getStatus?: () => number })?.getStatus?.() ?? 0;
const bodyOf = (e: unknown) => (e as { getResponse?: () => Record<string, unknown> })?.getResponse?.() ?? {};

try {
  // ---------------------------------------------------------------------------------------------------------- set-up
  const firm = (key: string) => db.platformFirm.create({ data: { key, operatingName: `Sample ${key}`, countryCode: "CA", status: "ACTIVE", contactEmail: `${key}@firm.example` } });
  const [A, B] = [await firm("fo3s4-a"), await firm("fo3s4-b")];
  const staff = async (firmId: string, n: string) => {
    const s = await db.platformStaff.create({ data: { firmId, email: `${n}@staff.example`, displayName: `Sample ${n}` } });
    await db.platformRoleGrant.create({ data: { firmId, staffId: s.id, role: "OWNER", grantedBy: "seed:fo3s4" } });
    return s;
  };
  const [H, H2, BH] = [await staff(A.id, "host"), await staff(A.id, "host2"), await staff(B.id, "b-host")];
  await copyFirmHoursTo(db, A.id, [H.id, H2.id]);
  await copyFirmHoursTo(db, B.id, [BH.id]);
  const timing = { requireAgreement: false, modes: ["VIDEO", "PHONE"] as ("VIDEO" | "PHONE")[], minutes: 30, gapBeforeMinutes: 0, gapAfterMinutes: 0, minNoticeMinutes: 60, windowDays: 60 };
  const T = await db.foConsultationType.create({ data: { firmId: A.id, slug: "free", name: "Free consultation", hostStaffIds: [H.id], ...timing } });
  const T2 = await db.foConsultationType.create({ data: { firmId: A.id, slug: "two", name: "Second host consultation", hostStaffIds: [H2.id], ...timing } });
  const TB = await db.foConsultationType.create({ data: { firmId: B.id, slug: "free", name: "Firm B consultation", hostStaffIds: [BH.id], ...timing } });

  const clock = new FakeClock(at("2026-10-26 08:00"));   // Monday, EDT
  const arrival = fakeArrival(), jobs = fakeJobs(clock), audit = fakeAudit(), mail = fakeMail({ clock }), notes = fakeNotifications({ now: () => clock.now() });
  const fake = fakeCalendar({ provider: "GOOGLE" }), box = fakeSecretBox();
  const warns: string[] = [];
  const port: CalendarPort & { throwOnUpsert?: boolean; throwOnBusy?: boolean; throwOnHealth?: boolean; afterDelete?: () => Promise<unknown>; beforeUpsert?: () => Promise<unknown>; duringHealth?: () => Promise<unknown>; duringBusy?: () => Promise<unknown> } = Object.assign(Object.create(fake) as CalendarPort, {
    // Review r2 I1: runs once, right after the next delete (a job that runs while choose() takes the events off)
    async deleteEvent(...a: Parameters<CalendarPort["deleteEvent"]>) { await fake.deleteEvent(...a); const f = port.afterDelete; port.afterDelete = undefined; if (f) await f(); },
    // Review N1/N2 (round 1): a call that throws an error that is not the calendar's refusal (a network blip)
    async busy(...a: Parameters<CalendarPort["busy"]>) {
      if (port.throwOnBusy) throw new Error("socket hang up");
      const f = port.duringBusy; port.duringBusy = undefined;   // fresh review I3: a reconnect while this call is out, then a refusal
      if (f) { await f(); throw new CalendarRefused("REVOKED", "The calendar refused the connection: reconnect it."); }
      return fake.busy(...a);
    },
    async health(...a: Parameters<CalendarPort["health"]>) {
      if (port.throwOnHealth) throw new Error("socket hang up");
      const f = port.duringHealth; port.duringHealth = undefined;   // fresh review I3: a reconnect while this check is out
      if (f) { await f(); return "FAILED" as const; }
      return fake.health(...a);
    },
    async upsertEvent(this: { throwOnUpsert?: boolean }, conn: Parameters<CalendarPort["upsertEvent"]>[0], cal: string, ev: Parameters<CalendarPort["upsertEvent"]>[2]) {
      if (port.throwOnUpsert) throw new CalendarRefused("PROVIDER_ERROR", "The calendar refused the write.");
      const f = port.beforeUpsert; port.beforeUpsert = undefined;   // fresh review I1: the booking calendar changes while this job is out
      if (f) await f();
      return fake.upsertEvent(conn, cal, ev);
    },
  });
  const connections = new CalendarConnections({ db, calendar: port, box, clock, audit: audit as AuditPort<never>, warn: (m) => warns.push(m), busyTimeLimitMs: 200 });
  const svc = new BookingService(db, { audit: audit as AuditPort<never>, clock, jobs, mail, arrival, publicBaseUrl: "http://localhost:4431", calendar: connections, notifications: notes as never,
    limits: { bookPerIp: 1000, bookPerFirm: 1000, slotsPerIp: 1000, tokenPerIp: 1000, minFillSeconds: 0 }, warn: (m) => warns.push(m) });
  await svc.registerJobs();
  const health = new CalendarHealthCheck({ db, connections, clock, audit: audit as AuditPort<never>, mail, notifications: notes as never, appUrl: "http://localhost:4431" });
  const ctx = (s: { id: string }, f = A): StaffContext => ({ staffId: s.id, firmId: f.id, firmKey: f.key, roles: ["OWNER"], keys: ["agent/booking:create", "agent/booking:edit", "agent/booking:list"], duties: [], authTime: Date.now(), via: "local" });
  /** Connect a person through the fake's own consent (authUrl, then exchange): the grant the callback would store. */
  const connect = async (s: { id: string }, f = A) => {
    const { url } = await fake.authUrl("GOOGLE", { firm_id: f.id, staff_id: s.id });
    const state = decodeURIComponent(url.split("state=")[1]);
    await connections.connect(await fake.exchange(`code-${Math.random()}`, state), `staff:${s.id}`);
  };
  const days = { from: iso("2026-10-27 08:00"), to: iso("2026-10-28 00:00"), tz: TZ };
  const slots = async () => (await svc.publicSlots(A.key, "free", days, "10.0.0.1")).slots;
  const person = (n: string) => arrival.addPerson(A.id, { givenNames: "Amara", familyName: `Sample ${n}`, email: `${n}@client.example`, phone: "+14165550123" });
  const staffBook = (startsAt: string, n: string, extra: Record<string, unknown> = {}, type = T, host = H) => svc.staffCreate(ctx(host), { typeId: type.id, personId: person(n), mode: "VIDEO", startsAt: iso(startsAt), timeZone: TZ, ...extra });
  const publicBook = async (startsAt: string, n: string) => {
    const page = await svc.publicSlots(A.key, "free", days, "10.0.0.2");
    return svc.publicBook(A.key, "free", { givenNames: "Amara", familyName: `Sample ${n}`, email: `${n}@client.example`, mode: "VIDEO", startsAt: iso(startsAt), timeZone: TZ, consent: false, formStamp: page.formStamp }, "10.0.0.2");
  };
  const syncRuns = () => jobs.jobs.filter((j) => j.name === CALENDAR_SYNC_QUEUE);
  const eventsOf = (bookingId: string) => [...fake.events().values()].filter((e) => e.booking_id === bookingId);

  // --------------------------------------------------------------------------- (1) a busy block removes exactly its slots
  const before = await slots();
  await connect(H);
  const conn = await db.foCalendarConnection.findFirstOrThrow({ where: { firmId: A.id, staffId: H.id } });
  ok("FO-3s4 set-up: the connection is stored sealed (fake1.…, never the token), main ticked and the booking calendar", /^fake1\.v1\./.test(conn.tokenCredential) && !conn.tokenCredential.includes("fake-access") && conn.busyCalendarIds.join() === "primary" && conn.bookingCalendarId === "primary" && conn.status === "CONNECTED", conn);
  fake.setBusy("primary", [{ start: iso("2026-10-27 10:00"), end: iso("2026-10-27 10:45"), title: "Dentist (private)" }]);
  fake.setBusy("family", [{ start: iso("2026-10-27 14:00"), end: iso("2026-10-27 15:00") }]);   // not ticked
  const withBusy = await slots();
  const gone = before.filter((s) => !withBusy.some((w) => w.startsAt === s.startsAt)).map((s) => s.startsAt);
  ok("FO-3s4 (1): a busy block 10:00-10:45 removes exactly the 10:00 and 10:30 slots (9:30 and 11:00 stay)", gone.join() === [iso("2026-10-27 10:00"), iso("2026-10-27 10:30")].join() && has(withBusy, "2026-10-27 09:30") && has(withBusy, "2026-10-27 11:00"), { gone });
  ok("FO-3s4 (1) fail: a busy block on a calendar the person did not tick blocks nothing (14:00 still offered)", has(withBusy, "2026-10-27 14:00") && has(before, "2026-10-27 14:00"));
  ok("FO-3s4 (1): no title crossed the port into the slots answer", !JSON.stringify(withBusy).includes("Dentist"));

  // ------------------------------------------- (1) busy appearing between the slot read and the booking (fresh re-read)
  const shown = await slots();   // read (and cached) before the block appears
  fake.setBusy("primary", [{ start: iso("2026-10-27 10:00"), end: iso("2026-10-27 10:45") }, { start: iso("2026-10-27 11:00"), end: iso("2026-10-27 11:30") }]);
  const cached = await slots();
  ok("FO-3s4 (1): the slot page keeps a host's busy blocks for 60 s (11:00 still shown from the cache)", has(shown, "2026-10-27 11:00") && has(cached, "2026-10-27 11:00"));
  let pub: unknown = null; try { await publicBook("2026-10-27 11:00", "late"); } catch (e) { pub = e; }
  ok("FO-3s4 (1): a public booking at a time that became busy is refused (409 SLOT_TAKEN, the one answer, fresh times without 11:00)", status(pub) === 409 && bodyOf(pub).code === "SLOT_TAKEN" && !has((bodyOf(pub).slots as { startsAt: string }[]) ?? [], "2026-10-27 11:00"), bodyOf(pub));
  ok("FO-3s4 (1): nothing was saved for that public booking", (await db.foBooking.count({ where: { firmId: A.id, startsAt: at("2026-10-27 11:00") } })) === 0);
  const okPub = await publicBook("2026-10-27 11:30", "fine").catch((e) => e);
  ok("FO-3s4 (1) pass: a public booking at a free time beside it is saved", typeof (okPub as { manageToken?: string }).manageToken === "string", bodyOf(okPub));
  let warned: unknown = null; try { await staffBook("2026-10-27 11:00", "staffwarn"); } catch (e) { warned = e; }
  const wb = bodyOf(warned) as { code?: string; warnings?: { code: string; label: string }[] };
  ok("FO-3s4 (1): a staff booking at that busy time is warned (409 WARNINGS with CALENDAR_BUSY, \"Busy on Sample host's own calendar\"), nothing saved", status(warned) === 409 && wb.code === "WARNINGS" && !!wb.warnings?.some((w) => w.code === "CALENDAR_BUSY" && w.label === "Busy on Sample host's own calendar"), wb);
  const over = await staffBook("2026-10-27 11:00", "staffwarn", { bookAnyway: true, acceptedWarnings: ["CALENDAR_BUSY"] });
  const line = audit.entries.find((e) => e.entityKey === over.id && e.action === "booking.scheduled");
  ok("FO-3s4 (1): staff may override: saved, and the override is recorded on the booking's audit line (bookedAnyway, CALENDAR_BUSY)", !!over.id && line?.detail?.bookedAnyway === true && (line?.detail?.warnings as string[] | undefined)?.includes("CALENDAR_BUSY"), line?.detail);
  ok("FO-3s4 (1): a calendar busy override does not exempt the booking from the no-overlap rule (overlapConfirmedByUserId stays empty)", (await db.foBooking.findUniqueOrThrow({ where: { id: over.id } })).overlapConfirmedByUserId === null);

  // ----------------------------------------------------------------------------- (1) a fake that throws on busy falls back
  fake.setBusy("primary", []);
  const free = await (async () => { connections.forget(A.id, H.id); return slots(); })();
  fake.stall();
  connections.forget(A.id, H.id);
  const stalled = await slots();
  ok("FO-3s4 (1): a calendar that does not answer still offers Expat Ready's slots (the same as with no block)", stalled.length > 0 && stalled.map((s) => s.startsAt).join() === free.map((s) => s.startsAt).join(), { stalled: stalled.length, free: free.length });
  ok("FO-3s4 (1): the connection is marked DEGRADED (bookings unchanged)", (await db.foCalendarConnection.findFirstOrThrow({ where: { id: conn.id } })).status === "DEGRADED");
  fake.restore();
  fake.setBusy("primary", [{ start: iso("2026-10-27 15:00"), end: iso("2026-10-27 15:30") }]);
  connections.forget(A.id, H.id);
  const back = await slots();
  ok("FO-3s4 (1) fail: once the calendar answers again its busy block blocks (15:00 gone) and the connection is CONNECTED", !has(back, "2026-10-27 15:00") && (await db.foCalendarConnection.findFirstOrThrow({ where: { id: conn.id } })).status === "CONNECTED");
  port.throwOnBusy = true;
  connections.forget(A.id, H.id);
  const thrown = await slots();
  port.throwOnBusy = false;
  ok("FO-3s4 (1) review N1: a calendar that throws on busy still offers Expat Ready's slots (15:00 offered again, the same as with no block); the status is kept",
    has(thrown, "2026-10-27 15:00") && thrown.map((s) => s.startsAt).join() === free.map((s) => s.startsAt).join() && (await db.foCalendarConnection.findFirstOrThrow({ where: { id: conn.id } })).status === "CONNECTED");
  fake.setBusy("primary", []);
  connections.forget(A.id, H.id);

  // -------------------------------------------------------------------------------- (2) the events: 20 moves, one event
  await jobs.runDue();
  const b1 = await staffBook("2026-10-28 09:00", "moves");
  await jobs.runDue();
  ok("FO-3s4 (2): a new booking is written to the host's booking calendar (one event, WRITTEN, SEQUENCE 0)", eventsOf(b1.id).length === 1 && eventsOf(b1.id)[0].calendarId === "primary" && (await db.foCalendarEvent.findFirst({ where: { bookingId: b1.id } }))?.state === "WRITTEN", eventsOf(b1.id));
  const times = Array.from({ length: 20 }, (_, i) => `2026-10-${29 + Math.floor(i / 8)} ${String(9 + (i % 8)).padStart(2, "0")}:00`);
  for (const t of times) await svc.staffReschedule(ctx(H), b1.id, { startsAt: iso(t), bookAnyway: true, acceptedWarnings: ["CLOSED_DAY", "OUTSIDE_HOURS", "INSIDE_NOTICE", "BEYOND_WINDOW", "OVERLAP", "CALENDAR_BUSY"] });
  await jobs.runDue();
  const after20 = await db.foBooking.findUniqueOrThrow({ where: { id: b1.id } });
  const evs = eventsOf(b1.id), row1 = await db.foCalendarEvent.findMany({ where: { bookingId: b1.id } });
  ok("FO-3s4 (2): 20 reschedules in a row leave ONE external event, with the last SEQUENCE and the last time", evs.length === 1 && evs[0].sequence === after20.sequence && evs[0].start === after20.startsAt.toISOString() && row1.length === 1 && row1[0].sequence === after20.sequence, { evs, seq: after20.sequence });
  ok("FO-3s4 (2) fail: the older moves' jobs wrote nothing (one insert, later writes are patches of that event)", fake.calls.filter((c) => c.method === "upsertEvent" && c.args?.booking_id === b1.id && c.args?.patch === false).length === 1);
  ok("FO-3s4 (2): only the current SEQUENCE's job calls the calendar: two writes in all for 20 moves (the insert, then one patch)", fake.calls.filter((c) => c.method === "upsertEvent" && c.args?.booking_id === b1.id).length === 2, fake.calls.filter((c) => c.method === "upsertEvent" && c.args?.booking_id === b1.id).length);
  await svc.staffCancel(ctx(H), b1.id);
  await jobs.runDue();
  ok("FO-3s4 (2): a cancel deletes the event (and its row)", eventsOf(b1.id).length === 0 && (await db.foCalendarEvent.count({ where: { bookingId: b1.id } })) === 0);
  const b0 = await staffBook("2026-10-28 10:00", "keep");
  await jobs.runDue();
  ok("FO-3s4 (2) fail: a booking left alone keeps its event", eventsOf(b0.id).length === 1);
  // (1) Events Expat Ready wrote itself are ignored: the provider reports b0's own event as busy; moving b0 by 15 minutes
  // into its own old time is not "busy on the calendar", while the same block for another booking is.
  fake.setBusy("primary", [{ start: iso("2026-10-28 10:00"), end: iso("2026-10-28 10:30") }]);
  connections.forget(A.id, H.id);
  const ownMove = await svc.staffReschedule(ctx(H), b0.id, { startsAt: iso("2026-10-28 10:15") }).then(() => null, (e: unknown) => bodyOf(e) as { warnings?: { code: string }[] });
  ok("FO-3s4 (1): the host's own written event is not a busy time: moving that booking 15 minutes into its own old time gives no CALENDAR_BUSY", !(ownMove?.warnings ?? []).some((w) => w.code === "CALENDAR_BUSY"), ownMove);
  await svc.staffReschedule(ctx(H), b0.id, { startsAt: iso("2026-10-28 10:00") }).catch(() => undefined);
  fake.setBusy("primary", [{ start: iso("2026-10-28 10:45"), end: iso("2026-10-28 11:15") }]);
  connections.forget(A.id, H.id);
  const foreign = await staffBook("2026-10-28 10:45", "foreign").then(() => null, (e: unknown) => bodyOf(e) as { warnings?: { code: string }[] });
  ok("FO-3s4 (1) fail: a block that is not one of Expat Ready's own events warns CALENDAR_BUSY", (foreign?.warnings ?? []).some((w) => w.code === "CALENDAR_BUSY"), foreign);
  fake.setBusy("primary", []);
  connections.forget(A.id, H.id);
  await jobs.runDue();

  // ------------------------------------------------------------- (2) a throwing upsertEvent never loses the booking
  port.throwOnUpsert = true;
  const b2 = await staffBook("2026-10-28 11:00", "throws");
  await jobs.runDue();
  const e2 = await db.foCalendarEvent.findFirst({ where: { bookingId: b2.id } });
  const failedJob = syncRuns().find((j) => (j.payload as { bookingId?: string }).bookingId === b2.id);
  ok("FO-3s4 (2): a throwing upsertEvent leaves the booking saved and the event FAILED (attempt 1), the job failed for the runner to retry", (await db.foBooking.findUniqueOrThrow({ where: { id: b2.id } })).status === "SCHEDULED" && e2?.state === "FAILED" && e2.attempts === 1 && failedJob?.status === "failed", { e2, job: failedJob?.status });
  const sync = (svc as unknown as { sync: { run: (j: unknown) => Promise<void> } }).sync;
  const retry = (attempt: number) => sync.run({ ...failedJob!, attempt }).then(() => "ok", (e: unknown) => (e instanceof CalendarRefused ? e.code : "error"));
  ok("FO-3s4 (2): the runner's retries keep failing while the calendar refuses: FAILED, attempts counted (2, 3)", (await retry(2)) === "PROVIDER_ERROR" && (await retry(3)) === "PROVIDER_ERROR" && (await db.foCalendarEvent.findFirstOrThrow({ where: { bookingId: b2.id } })).attempts === 3);
  port.throwOnUpsert = false;
  ok("FO-3s4 (2) fail: once the calendar takes it, the retry writes it (WRITTEN) and the booking row was never changed", (await retry(4)) === "ok" && (await db.foCalendarEvent.findFirstOrThrow({ where: { bookingId: b2.id } })).state === "WRITTEN" && (await db.foBooking.findUniqueOrThrow({ where: { id: b2.id } })).sequence === b2.sequence);

  // --------------------------------------------- AG04-D12: no answer, phone, email or note in any event body
  const phoneB = await svc.staffCreate(ctx(H), { typeId: T.id, personId: person("phoneperson"), mode: "PHONE", startsAt: iso("2026-10-28 13:00"), timeZone: TZ });
  await jobs.runDue();
  const bodies = JSON.stringify([...fake.events().values()]);
  const leaks = ["+14165550123", "4165550123", "@client.example", "phoneperson@"].filter((x) => bodies.includes(x));
  const ev3 = eventsOf(phoneB.id)[0];
  ok("FO-3s4 (2): no phone, email, answer or note in any event; the title is \"<type> — <booker name>\" and the link is the staff page", leaks.length === 0 && ev3?.title === "Free consultation — Amara Sample phoneperson" && ev3.open_url === `http://localhost:4431/front-office/bookings/${phoneB.id}` && !("description" in ev3), { leaks, ev3 });
  const planted = JSON.stringify([{ ...ev3, title: "Call +14165550123" }]);
  ok("FO-3s4 (2) fail: the same scan finds a phone number planted in an event", ["+14165550123"].some((x) => planted.includes(x)));

  // ----------------------------------------------- (3) a revoked token: one email, one home item, no writes, reconnect
  const pastB = await staffBook("2026-10-27 09:00", "past");
  const fut = [await staffBook("2026-10-29 09:00", "f1", {}, T), await staffBook("2026-10-29 10:00", "f2", {}, T), await staffBook("2026-10-29 11:00", "f3", {}, T)];
  const goneB = await staffBook("2026-10-29 14:00", "gone", {}, T);
  await jobs.runDue();
  fake.revoke();
  const mails0 = mail.sent.length;
  const r1 = await health.run();
  const brokeMails = () => mail.sent.filter((m) => m.subject === BROKEN_MAIL.subject);
  const items = () => notes.sent().filter((n) => n.kind === "calendar-disconnected");
  ok("FO-3s4 (3): a revoked token → FAILED, one email to the host (with the reconnect page) and one home item (calendar-connection)", r1.checked >= 1 && brokeMails().length === 1 && brokeMails()[0].to === "host@staff.example" && brokeMails()[0].text.includes("/account/calendar") && items().length === 1 && items()[0].staffId === H.id && items()[0].item.kind === "calendar-connection", { mails: mail.sent.length - mails0, items: items() });
  await health.run();
  ok("FO-3s4 (3) fail: the next check sends no second email and makes no second item", brokeMails().length === 1 && items().length === 1);
  const callsBefore = fake.calls.length;
  await svc.staffReschedule(ctx(H), fut[0].id, { startsAt: iso("2026-10-29 13:00") });
  await svc.staffCancel(ctx(H), goneB.id);   // review I1: cancelled while nothing can be written
  connections.forget(A.id, H.id);
  await slots();
  await jobs.runDue();
  ok("FO-3s4 (3): no reads or writes while FAILED (no busy, upsert or delete call after the break)", fake.calls.slice(callsBefore).filter((c) => ["busy", "upsertEvent", "deleteEvent"].includes(c.method)).length === 0, fake.calls.slice(callsBefore).map((c) => c.method));
  await clock.set(at("2026-10-27 12:00"));   // the "past" booking (09:00) is over
  fake.restore();
  const callsRe = fake.calls.length;
  await connect(H);
  await jobs.runDue();
  const written = new Set(fake.calls.slice(callsRe).filter((c) => c.method === "upsertEvent").map((c) => c.args?.booking_id as string));
  ok("FO-3s4 (3): on reconnect the 3 future bookings are written again (and status CONNECTED, the break mark cleared)", fut.every((b) => written.has(b.id)) && (await db.foCalendarConnection.findFirstOrThrow({ where: { firmId: A.id, staffId: H.id } })).brokenNotifiedAt === null, [...written]);
  ok("FO-3s4 (3) fail: the past booking is not written again", !written.has(pastB.id));
  ok("FO-3s4 (3): the moved booking's event now carries its new time", eventsOf(fut[0].id).length === 1 && eventsOf(fut[0].id)[0].start === iso("2026-10-29 13:00"));
  ok("FO-3s4 (3) review I1: a booking cancelled during the break has its event deleted on reconnect (and its row)", eventsOf(goneB.id).length === 0 && (await db.foCalendarEvent.count({ where: { bookingId: goneB.id } })) === 0, eventsOf(goneB.id));
  ok("FO-3s4 (3) review I1 fail: a booking left alone keeps its one event", eventsOf(fut[1].id).length === 1);
  const tick = () => clock.set(new Date(clock.now().getTime() + 60_000));

  // ------------------------------------------- review I2 (round 1): a recovery without reconnect, then a new break
  // (one home item per connection: a repeat marks it unread again with the new time, PF-18n's contract)
  const m0 = brokeMails().length, item0 = items()[0].item;
  const itemNow = () => items().find((n) => n.staffId === H.id && n.item.id === item0.id);
  await tick(); fake.revoke(); await health.run();
  notes.markRead(H.id, item0);
  const syncBefore = syncRuns().length;
  await tick(); fake.restore(); await health.run();
  const recovered = await db.foCalendarConnection.findFirstOrThrow({ where: { firmId: A.id, staffId: H.id } });
  ok("FO-3s4 (3) break m3: a recovery found by the check (no reconnect) queues the host's future bookings to be written again", syncRuns().length > syncBefore, { before: syncBefore, after: syncRuns().length });
  await tick(); fake.revoke(); await health.run();
  ok("FO-3s4 (3) review I2: a break, a recovery found by the check (CONNECTED, the break mark cleared), then a new break → a new email and the home item unread again (AG-16-16 rule 3)",
    recovered.status === "CONNECTED" && recovered.brokenNotifiedAt === null && brokeMails().length === m0 + 2 && itemNow()?.read === false && itemNow()?.at.getTime() === clock.now().getTime(), { mails: brokeMails().length - m0, item: itemNow(), recovered: recovered.status });
  notes.markRead(H.id, item0);
  await tick(); await health.run();
  ok("FO-3s4 (3) review I2 fail: the same break checked again sends nothing more and leaves the item read", brokeMails().length === m0 + 2 && itemNow()?.read === true);
  await tick(); fake.restore(); await health.run();
  const syncAgain = syncRuns().length;
  await tick(); await health.run();
  ok("FO-3s4 (3) break m3 fail: a check of a connection already CONNECTED queues nothing", syncRuns().length === syncAgain);
  await tick(); port.throwOnHealth = true; await health.run(); port.throwOnHealth = false;
  ok("FO-3s4 (3) review N2: a health check that throws a network error keeps CONNECTED and sends no email", (await db.foCalendarConnection.findFirstOrThrow({ where: { firmId: A.id, staffId: H.id } })).status === "CONNECTED" && brokeMails().length === m0 + 2);

  // ----------------------------- review I3 (round 1): a new booking calendar moves the events, never two copies
  fake.setCalendars([{ id: "primary", name: "Sample calendar", primary: true, can_write: true }, { id: "family", name: "Family", primary: false, can_write: true }]);
  const before3 = eventsOf(fut[1].id);
  await tick();
  const r3 = await connections.choose(A.id, H.id, { busyCalendarIds: ["primary"], bookingCalendarId: "family" }, `staff:${H.id}`);
  await jobs.runDue();
  const ev31 = eventsOf(fut[1].id);
  ok("FO-3s4 (2) review I3: a new booking calendar moves each future booking's event: one event, in Family, none left in the main calendar",
    r3 === null && before3.length === 1 && before3[0].calendarId === "primary" && ev31.length === 1 && ev31[0].calendarId === "family" && fut.every((b) => eventsOf(b.id).every((e) => e.calendarId === "family")), { before3, ev31 });
  const callsI3 = fake.calls.length;
  await tick();
  await connections.choose(A.id, H.id, { busyCalendarIds: ["primary", "family"], bookingCalendarId: "family" }, `staff:${H.id}`);
  await jobs.runDue();
  ok("FO-3s4 (2) review I3 fail: changing only the busy ticks deletes and re-writes nothing", fake.calls.slice(callsI3).filter((c) => ["deleteEvent", "upsertEvent"].includes(c.method)).length === 0, fake.calls.slice(callsI3).map((c) => c.method));
  await tick();
  await connections.choose(A.id, H.id, { busyCalendarIds: ["primary"], bookingCalendarId: null }, `staff:${H.id}`);
  await jobs.runDue();
  ok("FO-3s4 (2) review I3: \"Do not add my bookings\" takes every event out of the calendar", fut.every((b) => eventsOf(b.id).length === 0), fut.map((b) => eventsOf(b.id).length));
  await tick();
  await connections.choose(A.id, H.id, { busyCalendarIds: ["primary"], bookingCalendarId: "primary" }, `staff:${H.id}`);
  await jobs.runDue();
  ok("FO-3s4 (2) review I3: back to the main calendar, each future booking is written there once", fut.every((b) => eventsOf(b.id).length === 1 && eventsOf(b.id)[0].calendarId === "primary"));

  // ---------------- review round 2 I1: a job that runs while choose() is taking the events off the old calendar
  await tick();
  await svc.staffReschedule(ctx(H), fut[2].id, { startsAt: iso("2026-10-29 16:00") });   // its job waits
  port.afterDelete = () => jobs.runDue();
  await connections.choose(A.id, H.id, { busyCalendarIds: ["primary"], bookingCalendarId: "family" }, `staff:${H.id}`);
  await jobs.runDue();
  const inWindow = fut.map((b) => eventsOf(b.id).map((e) => e.calendarId));
  ok("FO-3s4 (2) review r2 I1: a write that runs while the events leave the old calendar still leaves one event per booking, in the new one", inWindow.every((c) => c.length === 1 && c[0] === "family"), inWindow);
  const cw = await staffBook("2026-10-29 15:00", "cancelwin");
  await jobs.runDue();
  await tick();
  await svc.staffCancel(ctx(H), cw.id);   // its delete job waits
  port.afterDelete = () => jobs.runDue();
  await connections.choose(A.id, H.id, { busyCalendarIds: ["primary"], bookingCalendarId: "primary" }, `staff:${H.id}`);
  await jobs.runDue();
  ok("FO-3s4 (2) review r2 I1: a cancel that runs while the events leave the old calendar leaves no event in either calendar, and no row", eventsOf(cw.id).length === 0 && (await db.foCalendarEvent.count({ where: { bookingId: cw.id } })) === 0, eventsOf(cw.id));
  ok("FO-3s4 (2) review r2 I1 fail: the bookings left alone are each written once, back in the main calendar", fut.every((b) => eventsOf(b.id).length === 1 && eventsOf(b.id)[0].calendarId === "primary"), fut.map((b) => eventsOf(b.id).map((e) => e.calendarId)));

  // ------- fresh review I1: a job that read the old booking calendar writes it after the change committed
  await tick();
  await svc.staffReschedule(ctx(H), fut[1].id, { startsAt: iso("2026-10-29 14:00") });   // its job will write the main calendar…
  port.beforeUpsert = () => connections.choose(A.id, H.id, { busyCalendarIds: ["primary"], bookingCalendarId: "family" }, `staff:${H.id}`);   // …after the change to Family committed
  await jobs.runDue();
  await jobs.runDue();
  const late = fut.map((b) => eventsOf(b.id).map((e) => e.calendarId));
  ok("FO-3s4 (2) fresh review I1: a write that read the old booking calendar before the change is taken off it again; each booking has one event, in Family", late.every((c) => c.length === 1 && c[0] === "family"), late);
  await tick();
  await connections.choose(A.id, H.id, { busyCalendarIds: ["primary"], bookingCalendarId: "primary" }, `staff:${H.id}`);
  await jobs.runDue();
  ok("FO-3s4 (2) fresh review I1 fail: back to the main calendar, one event each", fut.every((b) => eventsOf(b.id).length === 1 && eventsOf(b.id)[0].calendarId === "primary"), fut.map((b) => eventsOf(b.id).map((e) => e.calendarId)));

  // ------- fresh review I3: a check that started before a reconnect never overwrites the fresh connection
  const mailsI3 = brokeMails().length;
  await tick();
  fake.revoke();
  port.duringHealth = async () => { fake.restore(); await connect(H); };
  await health.run();
  const afterHealth = await db.foCalendarConnection.findFirstOrThrow({ where: { firmId: A.id, staffId: H.id } });
  ok("FO-3s4 (3) fresh review I3: a health check that read the old tokens and answers FAILED after a reconnect leaves the new connection CONNECTED and sends nothing", afterHealth.status === "CONNECTED" && afterHealth.brokenNotifiedAt === null && brokeMails().length === mailsI3, { status: afterHealth.status, mails: brokeMails().length - mailsI3 });
  await tick();
  port.duringBusy = () => connect(H);
  connections.forget(A.id, H.id);
  await connections.busyFor(db, A.id, [H.id], at("2026-10-29 08:00"), at("2026-10-29 18:00"));
  ok("FO-3s4 (1) fresh review I3: a busy read that read the old tokens and is refused after a reconnect leaves the new connection CONNECTED", (await db.foCalendarConnection.findFirstOrThrow({ where: { firmId: A.id, staffId: H.id } })).status === "CONNECTED");
  await tick();
  port.duringBusy = async () => undefined;
  connections.forget(A.id, H.id);
  await connections.busyFor(db, A.id, [H.id], at("2026-10-29 08:00"), at("2026-10-29 18:00"));
  ok("FO-3s4 (1) fresh review I3 fail: the same refusal with no reconnect marks the connection FAILED", (await db.foCalendarConnection.findFirstOrThrow({ where: { firmId: A.id, staffId: H.id } })).status === "FAILED");
  await tick(); await connect(H); await jobs.runDue();

  // ------------------------------------------- break M2 (round 1): a range that starts "now" still hits the 60 s cache
  const busyCalls = () => fake.calls.filter((c) => c.method === "busy").length;
  connections.forget(A.id, H.id);
  const c0 = busyCalls(), t0 = clock.now().getTime(), WEEK = 7 * 86_400_000;
  await connections.busyFor(db, A.id, [H.id], new Date(t0), new Date(t0 + WEEK));
  await clock.set(new Date(t0 + 30_000));
  await connections.busyFor(db, A.id, [H.id], new Date(t0 + 30_000), new Date(t0 + 30_000 + WEEK));
  ok("FO-3s4 (1) break M2: two reads 30 s apart, each starting \"now\", make one calendar call (the cached answer)", busyCalls() === c0 + 1, busyCalls() - c0);
  await clock.set(new Date(t0 + 91_000));
  await connections.busyFor(db, A.id, [H.id], new Date(t0 + 91_000), new Date(t0 + 91_000 + WEEK));
  ok("FO-3s4 (1) break M2 fail: after 60 s the calendar is read again", busyCalls() === c0 + 2, busyCalls() - c0);

  // ------------------------- break M4 and m4 (round 1): a calendar the account no longer lists, or can no longer write
  await tick();
  await connections.choose(A.id, H.id, { busyCalendarIds: ["primary", "family"], bookingCalendarId: "primary" }, `staff:${H.id}`);
  fake.setCalendars([{ id: "primary", name: "Sample calendar", primary: true, can_write: true }]);
  const st4 = await connections.status(A.id, H.id);
  const save4 = await connections.choose(A.id, H.id, { busyCalendarIds: st4.busyCalendarIds, bookingCalendarId: st4.bookingCalendarId }, `staff:${H.id}`);
  ok("FO-3s4 break M4: a ticked calendar the account no longer lists is not shown as ticked, so Save goes through", st4.busyCalendarIds.join() === "primary" && save4 === null, { st4: st4.busyCalendarIds, save4 });
  ok("FO-3s4 break M4 fail: a listed tick stays shown", (await connections.status(A.id, H.id)).busyCalendarIds.includes("primary"));
  fake.setCalendars([{ id: "primary", name: "Sample calendar", primary: true, can_write: true }, { id: "family", name: "Family", primary: false, can_write: true }]);
  await tick();
  await connections.choose(A.id, H.id, { busyCalendarIds: ["primary"], bookingCalendarId: "family" }, `staff:${H.id}`);
  fake.setCalendars([{ id: "primary", name: "Sample calendar", primary: true, can_write: true }, { id: "family", name: "Family", primary: false, can_write: false }]);
  await tick(); await connect(H); await jobs.runDue();
  ok("FO-3s4 break m4: a reconnect keeps the booking calendar only while it is writable (Family became read only → the main calendar)", (await db.foCalendarConnection.findFirstOrThrow({ where: { firmId: A.id, staffId: H.id } })).bookingCalendarId === "primary");
  fake.setCalendars([{ id: "primary", name: "Sample calendar", primary: true, can_write: true }, { id: "family", name: "Family", primary: false, can_write: true }]);
  await tick();
  await connections.choose(A.id, H.id, { busyCalendarIds: ["primary"], bookingCalendarId: "family" }, `staff:${H.id}`);
  await tick(); await connect(H); await jobs.runDue();
  ok("FO-3s4 break m4 fail: a writable booking calendar is kept on reconnect", (await db.foCalendarConnection.findFirstOrThrow({ where: { firmId: A.id, staffId: H.id } })).bookingCalendarId === "family");
  await tick();
  await connections.choose(A.id, H.id, { busyCalendarIds: ["primary"], bookingCalendarId: "primary" }, `staff:${H.id}`);
  await jobs.runDue();
  fake.setCalendars([{ id: "primary", name: "Sample calendar", primary: true, can_write: true }]);

  // -------------------------------------------------------------------------- PF-12: firm A's job never reads firm B's
  await connect(BH, B);
  const bB = await svc.staffCreate(ctx(BH, B), { typeId: TB.id, personId: arrival.addPerson(B.id, { givenNames: "Bo", familyName: "Sample", email: "bo@client.example" }), mode: "VIDEO", startsAt: iso("2026-10-29 09:00"), timeZone: TZ });
  await jobs.runDue();
  const callsX = fake.calls.length;
  await sync.run({ name: CALENDAR_SYNC_QUEUE, key: "x", firmId: A.id, runAt: clock.now(), attempt: 1, payload: { bookingId: bB.id, hostStaffId: BH.id, sequence: bB.sequence } });
  ok("FO-3s4 PF-12: a job of firm A naming firm B's booking and host reads no connection and writes nothing", fake.calls.length === callsX);
  await sync.run({ name: CALENDAR_SYNC_QUEUE, key: "y", firmId: B.id, runAt: clock.now(), attempt: 1, payload: { bookingId: bB.id, hostStaffId: BH.id, sequence: bB.sequence } });
  ok("FO-3s4 PF-12 pass: the same job as firm B patches firm B's event", fake.calls.length === callsX + 1 && fake.calls.at(-1)?.method === "upsertEvent");
  const bBusy = await connections.busyFor(db, A.id, [BH.id], at("2026-10-29 08:00"), at("2026-10-29 18:00"));
  ok("FO-3s4 PF-12: firm A's busy read for firm B's person finds no connection", bBusy.size === 0);

  // ----------------------------------------------------- the second host: a new host's event, the old host's deleted
  await connect(H2);
  const bm = await staffBook("2026-10-30 09:00", "hostmove");
  await jobs.runDue();
  ok("FO-3s4 (2) set-up: the booking's event is in its host's calendar", eventsOf(bm.id).length === 1);
  await db.foConsultationType.update({ where: { id: T.id }, data: { hostStaffIds: [H.id, H2.id] } });
  fake.setBusy("primary", [{ start: iso("2026-10-30 10:30"), end: iso("2026-10-30 11:00") }]);   // both hosts' fake calendars are one: only H's ticks it…
  await db.foCalendarConnection.updateMany({ where: { staffId: H2.id }, data: { busyCalendarIds: [] } });   // …H2 checks none
  await svc.staffReschedule(ctx(H), bm.id, { startsAt: iso("2026-10-30 10:30") });
  await jobs.runDue();
  const moved = await db.foBooking.findUniqueOrThrow({ where: { id: bm.id } });
  const rowsM = await db.foCalendarEvent.findMany({ where: { bookingId: bm.id } });
  ok("FO-3s4 (2) host changed: busy on the first host's calendar gives the move to the second host; the old host's event row is deleted and the new host's written",
    moved.staffId === H2.id && rowsM.length === 1 && rowsM[0].hostStaffId === H2.id && rowsM[0].state === "WRITTEN" && fake.calls.some((c) => c.method === "deleteEvent"), { staff: moved.staffId, rowsM });
  fake.setBusy("primary", []);

  // ---------------------------------------------------------------------- (4) a deactivated person's connection drops
  await db.platformStaff.update({ where: { id: H2.id }, data: { status: "DEACTIVATED" } });
  await health.run();
  ok("FO-3s4 (4): a deactivated person's connection is dropped (row and its tokens deleted), audited", (await db.foCalendarConnection.count({ where: { staffId: H2.id } })) === 0 && audit.entries.some((e) => e.action === "calendar.dropped_deactivated" && e.entityKey === H2.id));
  ok("FO-3s4 (4) fail: an active person's connection stays", (await db.foCalendarConnection.count({ where: { staffId: H.id } })) === 1);

  // ------------------------------------------------------------------------------------------------------- disconnect
  fake.setBusy("primary", [{ start: iso("2026-10-30 14:00"), end: iso("2026-10-30 14:30") }]);
  const dd = { from: iso("2026-10-30 08:00"), to: iso("2026-10-31 00:00"), tz: TZ };
  connections.forget(A.id, H.id);
  const blocked = (await svc.publicSlots(A.key, "free", dd, "10.0.0.3")).slots;
  await connections.disconnect(db, A.id, H.id, `staff:${H.id}`);
  const freed = (await svc.publicSlots(A.key, "free", dd, "10.0.0.3")).slots;
  const callsD = fake.calls.length;
  const bd = await staffBook("2026-10-30 15:00", "afterdisc");
  await jobs.runDue();
  ok("FO-3s4 disconnect: the busy block blocks while connected; after disconnect the slot returns, no event is written and the tokens are gone",
    !has(blocked, "2026-10-30 14:00") && has(freed, "2026-10-30 14:00") && eventsOf(bd.id).length === 0 && fake.calls.slice(callsD).every((c) => c.method !== "upsertEvent") && (await db.foCalendarConnection.count({ where: { staffId: H.id } })) === 0);
  ok("FO-3s4: no token or sealed value in any warning or audit line", ![...warns, JSON.stringify(audit.entries)].some((w) => /fake-access|fake-refresh|fake1\.v/.test(w)));
  void T2;

  // ------- fresh review I2: the sign-in cookie's key is the same in every task of a server (2 tasks, unpinned)
  const { signinKeyOf } = await import("../api/src/front-office/calendar/adapter.ts");
  const { signinMark } = await import("../api/src/front-office/calendar/routes.ts");
  const { Secret } = await import("../api/src/platform/config/secret.ts");
  const ringOf = (b64: string) => ({ current: 1, keys: new Map([[1, new Secret("PLATFORM_SECRET_BOX_KEYS v1", b64)]]) });
  const kA = Buffer.alloc(32, 7).toString("base64"), kB = Buffer.alloc(32, 9).toString("base64");
  const task1 = signinKeyOf(ringOf(kA), "production"), task2 = signinKeyOf(ringOf(kA), "production"), other = signinKeyOf(ringOf(kB), "production");
  ok("FO-3s5 fresh review I2: two tasks with the same key ring make the same sign-in mark for a state (a restart too), never the ring's key itself",
    !!task1 && signinMark(task1, "s-1") === signinMark(task2, "s-1") && signinMark(task1, "s-1") !== "" && !task1.equals(Buffer.from(kA, "base64")));
  ok("FO-3s5 fresh review I2 fail: another key ring, or another state, makes another mark; with no ring a deployed server has no key (no sign-in) and a local copy a random one",
    signinMark(other, "s-1") !== signinMark(task1, "s-1") && signinMark(task1, "s-2") !== signinMark(task1, "s-1") && signinKeyOf(null, "production") === null && signinKeyOf(null, "local") !== null && signinMark(null, "s-1") === "");
} catch (e) {
  fail++;
  console.log("FAIL  unexpected error:", e);
} finally {
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* next run drops it */ }
}
console.log(`\nFO-3s4 calendar sync: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
