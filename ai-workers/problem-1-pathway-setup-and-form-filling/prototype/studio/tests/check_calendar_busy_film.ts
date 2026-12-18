// CALENDAR-BUSY-FILM (Film 1 gap lane B5, line 25; FO-3s4, R1.43; AG-4-26, AG-4-41, AG-4-42): the film's three facts on
// CalendarPort's fake (ports/fakes/calendar.fake.ts), never live Google:
//   1  a host whose connected calendar holds a busy block (the film's host, connected through the fake's own consent);
//   2  the public booking page (BookingService.publicSlots, the answer the page renders) hides exactly that slot, and a
//      public booker posting it anyway is refused;
//   3  a public booking on a free slot appears on that host's calendar (the sync job writes one event, with the host's
//      own token, on the host's booking calendar, at the booked time).
// Each fact with a pass and a fail. A scratch database (every migration), PF-0p's fake clock, jobs, mail, audit,
// notifications and SecretBoxPort's fake box. No network, no model call (US$0). Dropped at the end. The data is
// flagged Sample (AGENTS rule 4); the film itself shows a fictional firm (P-1019).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_calendar_busy_film.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fakeArrival } from "../ports/arrival.ts";
import { fakeAudit, type AuditPort } from "../ports/audit.ts";
import type { CalendarPort } from "../ports/calendar.port.ts";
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
const DB = `xr_studio_calfilm_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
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
const { CALENDAR_SYNC_QUEUE } = await import("../api/src/front-office/calendar/sync.job.ts");

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL, options: "-c TimeZone=UTC" }) });
const at = (s: string) => { const [d, t] = s.split(" "); const [y, m, dd] = d.split("-").map(Number); const [h, mi] = t.split(":").map(Number); return wallToUtc(y, m, dd, h * 60 + mi, TZ)!; };
const iso = (s: string) => at(s).toISOString();
const has = (slots: { startsAt: string }[], s: string) => slots.some((x) => x.startsAt === iso(s));
const status = (e: unknown) => (e as { getStatus?: () => number })?.getStatus?.() ?? 0;
const bodyOf = (e: unknown) => (e as { getResponse?: () => Record<string, unknown> })?.getResponse?.() ?? {};

try {
  // ---------------------------------------------------------------------------------------- set-up: the film's firm
  const firm = await db.platformFirm.create({ data: { key: "calfilm", operatingName: "Sample Film Firm", countryCode: "CA", status: "ACTIVE", contactEmail: "calfilm@firm.example" } });
  const staff = async (n: string) => {
    const s = await db.platformStaff.create({ data: { firmId: firm.id, email: `${n}@staff.example`, displayName: `Sample ${n}` } });
    await db.platformRoleGrant.create({ data: { firmId: firm.id, staffId: s.id, role: "OWNER", grantedBy: "seed:calfilm" } });
    return s;
  };
  const [host, other] = [await staff("host"), await staff("other")];
  await copyFirmHoursTo(db, firm.id, [host.id, other.id]);
  const timing = { requireAgreement: false, modes: ["VIDEO", "PHONE"] as ("VIDEO" | "PHONE")[], minutes: 30, gapBeforeMinutes: 0, gapAfterMinutes: 0, minNoticeMinutes: 60, windowDays: 60 };
  await db.foConsultationType.create({ data: { firmId: firm.id, slug: "free", name: "Free consultation", hostStaffIds: [host.id], ...timing } });

  const clock = new FakeClock(at("2026-10-26 08:00"));   // Monday, EDT
  const jobs = fakeJobs(clock), audit = fakeAudit();
  const fake = fakeCalendar({ provider: "GOOGLE" });
  /** Which access token each event write used: the proof the event went to the host's own calendar account. */
  const writes: { used: string; calendarId: string; bookingId: string }[] = [];
  const port: CalendarPort = Object.assign(Object.create(fake) as CalendarPort, {
    async upsertEvent(conn: Parameters<CalendarPort["upsertEvent"]>[0], cal: string, ev: Parameters<CalendarPort["upsertEvent"]>[2]) {
      writes.push({ used: conn.tokens.access_token, calendarId: cal, bookingId: ev.booking_id });
      return fake.upsertEvent(conn, cal, ev);
    },
  });
  const connections = new CalendarConnections({ db, calendar: port, box: fakeSecretBox(), clock, audit: audit as AuditPort<never>, warn: () => undefined, busyTimeLimitMs: 200 });
  const svc = new BookingService(db, { audit: audit as AuditPort<never>, clock, jobs, mail: fakeMail({ clock }), arrival: fakeArrival(), publicBaseUrl: "http://localhost:4431", calendar: connections,
    notifications: fakeNotifications({ now: () => clock.now() }) as never,
    limits: { bookPerIp: 1000, bookPerFirm: 1000, slotsPerIp: 1000, tokenPerIp: 1000, minFillSeconds: 0 }, warn: () => undefined });
  await svc.registerJobs();
  /** The host connects Google through the fake's own consent (authUrl, then exchange), as the callback stores it. */
  const connect = async (s: { id: string }) => {
    const { url } = await fake.authUrl("GOOGLE", { firm_id: firm.id, staff_id: s.id });
    const grant = await fake.exchange(`code-${s.id}`, decodeURIComponent(url.split("state=")[1]));
    await connections.connect(grant, `staff:${s.id}`);
    return grant.tokens.access_token;
  };
  const days = { from: iso("2026-10-27 08:00"), to: iso("2026-10-28 00:00"), tz: TZ };
  const page = () => svc.publicSlots(firm.key, "free", days, "10.0.0.1");
  const publicBook = async (startsAt: string, n: string) => {
    const p = await page();
    return svc.publicBook(firm.key, "free", { givenNames: "Amara", familyName: `Sample ${n}`, email: `${n}@client.example`, mode: "VIDEO", startsAt: iso(startsAt), timeZone: TZ, consent: false, formStamp: p.formStamp }, "10.0.0.2");
  };

  // -------------------------------------------------------- fact 1: a host with a busy block on the connected calendar
  const unconnected = (await page()).slots;
  const hostToken = await connect(host);
  const otherToken = await connect(other);   // a second connected person: the event must not land on this calendar
  fake.setBusy("primary", [{ start: iso("2026-10-27 10:00"), end: iso("2026-10-27 11:00"), title: "Private: school run" }]);
  const conn = await db.foCalendarConnection.findFirstOrThrow({ where: { firmId: firm.id, staffId: host.id } });
  ok("film fact 1: the host is CONNECTED to Google (fake), main calendar ticked for busy times and chosen for bookings", conn.status === "CONNECTED" && conn.provider === "GOOGLE" && conn.busyCalendarIds.join() === "primary" && conn.bookingCalendarId === "primary", conn);
  const busy = (await connections.busyFor(db as never, firm.id, [host.id], at("2026-10-27 08:00"), at("2026-10-28 00:00"), { fresh: true })).get(host.id) ?? [];
  ok("film fact 1: the host's busy times read back as the 10:00-11:00 block, without its title", busy.length === 1 && JSON.stringify(busy).includes(iso("2026-10-27 10:00")) && !JSON.stringify(busy).includes("school"), busy);
  ok("film fact 1 fail: before the host connected, the page offered 10:00 and 10:30 (the block below is what hides them)", has(unconnected, "2026-10-27 10:00") && has(unconnected, "2026-10-27 10:30"));

  // ------------------------------------------------------------ fact 2: the public booking page hides that slot
  const shown = (await page()).slots;
  const hidden = unconnected.filter((s) => !shown.some((x) => x.startsAt === s.startsAt)).map((s) => s.startsAt);
  ok("film fact 2: the public booking page hides exactly the busy 10:00 and 10:30 slots", hidden.join() === [iso("2026-10-27 10:00"), iso("2026-10-27 10:30")].join(), { hidden });
  ok("film fact 2 fail: the free slots beside the block stay on the page (9:30, 11:00, 14:00)", has(shown, "2026-10-27 09:30") && has(shown, "2026-10-27 11:00") && has(shown, "2026-10-27 14:00"));
  ok("film fact 2: no word of the private event reaches the public page", !JSON.stringify(shown).includes("school"));
  let refused: unknown = null; try { await publicBook("2026-10-27 10:00", "busy"); } catch (e) { refused = e; }
  ok("film fact 2: a booker posting the hidden 10:00 anyway is refused (409 SLOT_TAKEN), nothing saved", status(refused) === 409 && bodyOf(refused).code === "SLOT_TAKEN" && (await db.foBooking.count({ where: { firmId: firm.id, startsAt: at("2026-10-27 10:00") } })) === 0, bodyOf(refused));

  // -------------------------------------------- fact 3: a booking on a free slot appears on the host's calendar
  const booked = await publicBook("2026-10-27 14:00", "film");
  const row = await db.foBooking.findFirstOrThrow({ where: { firmId: firm.id, startsAt: at("2026-10-27 14:00") } });
  ok("film fact 3: the public booking on the free 14:00 slot is saved for the host", typeof (booked as { manageToken?: string }).manageToken === "string" && row.staffId === host.id && row.status === "SCHEDULED", row);
  const onCalendar = () => [...fake.events().values()].filter((e) => e.booking_id === row.id);
  ok("film fact 3 fail: before the sync job runs, nothing is on the calendar yet (the job is what writes it)", onCalendar().length === 0 && jobs.jobs.some((j) => j.name === CALENDAR_SYNC_QUEUE));
  await jobs.runDue();
  const ev = onCalendar();
  ok("film fact 3: the booking appears on the host's calendar: one event, 14:00-14:30, \"Free consultation — Amara Sample film\"", ev.length === 1 && ev[0].start === iso("2026-10-27 14:00") && ev[0].end === iso("2026-10-27 14:30") && ev[0].title === "Free consultation — Amara Sample film" && ev[0].calendarId === "primary", ev);
  const w = writes.filter((x) => x.bookingId === row.id);
  const evRow = await db.foCalendarEvent.findFirst({ where: { bookingId: row.id } });
  ok("film fact 3: it was written with the host's own Google token, on the host's connection (WRITTEN)", w.length === 1 && w[0].used === hostToken && evRow?.connectionId === conn.id && evRow.hostStaffId === host.id && evRow.state === "WRITTEN", { w, evRow });
  ok("film fact 3 fail: nothing was written with the other connected person's token", writes.every((x) => x.used !== otherToken), writes);
  // Google now reports the event Expat Ready wrote as a busy time, beside the private block (the fake reports only what
  // setBusy is given, so the written event is added here as Google would answer it).
  fake.setBusy("primary", [{ start: iso("2026-10-27 10:00"), end: iso("2026-10-27 11:00") }, { start: ev[0].start, end: ev[0].end }]);
  connections.forget(firm.id, host.id);
  const after = (await page()).slots;
  ok("film fact 3: the booked 14:00 leaves the public page; 13:30 and 14:30 stay, 10:00 stays hidden", !has(after, "2026-10-27 14:00") && has(after, "2026-10-27 13:30") && has(after, "2026-10-27 14:30") && !has(after, "2026-10-27 10:00"));
  const staffCtx: StaffContext = { staffId: host.id, firmId: firm.id, firmKey: firm.key, roles: ["OWNER"], keys: ["agent/booking:create", "agent/booking:edit", "agent/booking:list"], duties: [], authTime: Date.now(), via: "local" };
  const warnsOf = (startsAt: string) => svc.staffReschedule(staffCtx, row.id, { startsAt: iso(startsAt) }).then(() => [] as string[], (e: unknown) => ((bodyOf(e) as { warnings?: { code: string }[] }).warnings ?? []).map((x) => x.code));
  const ownMove = await warnsOf("2026-10-27 14:15");
  ok("film fact 3: the host's own written event is not read back as busy: moving the booking 15 minutes into its own time gives no CALENDAR_BUSY", !ownMove.includes("CALENDAR_BUSY"), ownMove);
  const intoPrivate = await warnsOf("2026-10-27 10:15");
  ok("film fact 3 fail: moving it into the private block does warn CALENDAR_BUSY", intoPrivate.includes("CALENDAR_BUSY"), intoPrivate);
} catch (e) {
  fail++;
  console.log("FAIL  unexpected error:", e);
} finally {
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* next run drops it */ }
}
console.log(`\nCALENDAR-BUSY-FILM: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
