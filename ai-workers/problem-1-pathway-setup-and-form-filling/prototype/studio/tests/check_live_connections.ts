// LIVE-CONNECTIONS-DEMO (R1.80, Demo cut; the Lead's yes on #7539, 17 Dec): a firm's connected Google calendar gives a
// Video booking a Google Meet link. The whole path, as on staging once the demo Google account is connected: the booking
// service and its calendar job over CalendarPort's REAL Google adapter (front-office/calendar/google.adapter.ts), with
// Google's answers as recorded shapes served in process (`google` below: the token endpoint, Calendar v3's calendarList,
// freeBusy and events with Google's conference rules, in the field names of @googleapis/calendar 20.2.0 build/v3.d.ts, as
// check_fo3s2_google_adapter.ts records them). A scratch database with every migration; no network, no Google account,
// no secret (US$0). Cases, each with a pass and a fail:
//   LC1 connect: the consent's code is exchanged and the connection stored; the main calendar is the booking calendar
//   LC2 free/busy: a busy block in the host's Google calendar removes its slots (and only those)
//   LC3 the host's video settings offer Google Meet (CALENDAR) once connected; not before
//   LC4 a Video booking: no link until the event is written ("Your join link will follow."); the calendar job asks Google
//       for a Meet (conferenceDataVersion=1, hangoutsMeet) and the Meet's join link becomes the booking's link (the
//       client's manage page shows it); a reschedule keeps the same Meet
//   LC5 a host who chose My meeting link: no Meet asked of Google, their link kept; a Phone booking: no Meet
//   LC6 (review r1 I1) a cancel, or a reschedule, made while Google is answering wins: the old job saves no link
//   LC7 (review r1 I2) the booking's own link decides on a reschedule: a Meet stays a Meet after the host switches to
//       My meeting link, and a My meeting link stays after the host switches to Meet
//   LC8 (review r1 I3) Google answers no join link: the host gets one "video link needed" item; a Meet that came: none
//   LC9 (review r2 I3) the same item when the connection is revoked, when no booking calendar is left, and when the
//       queue's last try fails (not on an earlier try)
//   LC10 (review r2 finding 6) the host is handed over while Google answers: the old host's Meet is not saved over the
//       new host's own link
// Fails on origin/main 5aebbcb22b (the job sent `meet: false` always and Meet was never a source); mutation: put
// `meet: false` back in calendar/sync.job.ts → LC4 fails.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_live_connections.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fakeArrival } from "../ports/arrival.ts";
import { fakeAudit, type AuditPort } from "../ports/audit.ts";
import { FakeClock } from "../ports/clock.ts";
import { fakeJobs } from "../ports/jobs.ts";
import { fakeMail } from "../ports/mail.ts";
import { fakeNotifications } from "../ports/notifications.ts";
import type { StaffContext } from "../ports/staff.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_lcd_${process.pid}`, DB_URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const TZ = "America/Toronto";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

// ------------------------------------------------------------------------------------- Google, as recorded shapes
const CLIENT_ID = "123456789012-samplelivedemo.apps.googleusercontent.com";
/** A plainly fake client secret (not real): the stand-in only compares it; no Google account or real secret is used. */
const FAKE_CLIENT_VALUE = "test-client-secret-not-real";
const REDIRECT = "https://staging.example/api/public/calendar/callback";
type Held = { calendarId: string; id: string; sequence: number; title: string; meet?: string; meetRequest?: string };
type Req = { method: string; url: string; body?: string };
function google() {
  const codes = new Map<string, { challenge: string; scope: string; used: boolean }>(), access = new Set<string>();
  const busyBy = new Map<string, { start: string; end: string }[]>(), events = new Map<string, Held>(), requests: Req[] = [];
  let n = 0, meetOff = false, revoked = false, down = false, onEventWrite: (() => Promise<unknown>) | null = null;
  const reply = (status: number, data?: unknown) => ({ status, json: async () => data, text: async () => JSON.stringify(data ?? "") });
  async function fetchLike(url: string, init: { method: string; headers: Record<string, string>; body?: string }) {
    requests.push({ method: init.method, url, body: init.body });
    const u = new URL(url);
    if (u.host === "oauth2.googleapis.com" && u.pathname === "/token") {
      const f = new URLSearchParams(init.body ?? "");
      if (f.get("client_id") !== CLIENT_ID || f.get("client_secret") !== FAKE_CLIENT_VALUE) return reply(401, { error: "invalid_client" });
      if (f.get("grant_type") === "authorization_code") {
        const c = codes.get(f.get("code") ?? "");
        if (!c || c.used || f.get("redirect_uri") !== REDIRECT || createHash("sha256").update(f.get("code_verifier") ?? "").digest("base64url") !== c.challenge) return reply(400, { error: "invalid_grant" });
        c.used = true;
        const t = `ya29.sample-${++n}-${randomBytes(6).toString("hex")}`; access.add(t);
        return reply(200, { access_token: t, expires_in: 3599, refresh_token: `1//sample-refresh-${n}`, scope: c.scope, token_type: "Bearer" });
      }
      if (f.get("grant_type") === "refresh_token") return revoked ? reply(400, { error: "invalid_grant", error_description: "Token has been expired or revoked." }) : reply(400, { error: "unsupported_grant_type" });
      return reply(400, { error: "unsupported_grant_type" });
    }
    if (u.host !== "www.googleapis.com") return reply(404, {});
    if (revoked || !access.has(/^Bearer (.+)$/.exec(init.headers.authorization ?? "")?.[1] ?? "")) return reply(401, { error: { code: 401, message: "Request had invalid authentication credentials." } });
    const body = init.body ? JSON.parse(init.body) as Record<string, any> : {}; // eslint-disable-line @typescript-eslint/no-explicit-any -- the request as Google reads it
    if (init.method === "GET" && u.pathname === "/calendar/v3/users/me/calendarList")
      return reply(200, { kind: "calendar#calendarList", items: [{ kind: "calendar#calendarListEntry", id: "owner@mapleharbour.example", summary: "Owner (Sample)", primary: true, accessRole: "owner" }] });
    if (init.method === "POST" && u.pathname === "/calendar/v3/freeBusy") {
      const from = Date.parse(body.timeMin), to = Date.parse(body.timeMax), calendars: Record<string, unknown> = {};
      for (const { id } of body.items as { id: string }[]) calendars[id] = { busy: (busyBy.get(id) ?? []).filter((b) => Date.parse(b.end) > from && Date.parse(b.start) < to) };
      return reply(200, { kind: "calendar#freeBusy", timeMin: body.timeMin, timeMax: body.timeMax, calendars });
    }
    const ev = /^\/calendar\/v3\/calendars\/([^/]+)\/events(?:\/([^/]+))?$/.exec(u.pathname);
    if (ev) {
      // A change the firm makes while Google is answering (runs once, before the answer).
      const hook = onEventWrite; onEventWrite = null; if (hook) await hook();
      if (down) return reply(503, { error: { code: 503, message: "The service is currently unavailable." } });
      const cal = decodeURIComponent(ev[1]!), id = ev[2] ? decodeURIComponent(ev[2]) : undefined;
      // Google's conference rules (CreateConferenceRequest.requestId, conferenceDataVersion): a createRequest with a new
      // requestId makes a Meet; conferenceData null removes it; a patch without conferenceData keeps it.
      const v1 = u.searchParams.get("conferenceDataVersion") === "1", cr = body.conferenceData?.createRequest;
      const applyMeet = (h: Held) => {
        if (!v1) return;
        if (body.conferenceData === null) { delete h.meet; return; }
        if (!meetOff && cr?.conferenceSolutionKey?.type === "hangoutsMeet" && cr.requestId !== h.meetRequest) { h.meetRequest = cr.requestId; h.meet = `https://meet.google.com/smp-${randomBytes(2).toString("hex")}-${++n}`; }
      };
      const shape = (h: Held) => ({ kind: "calendar#event", id: h.id, status: "confirmed", summary: h.title, sequence: h.sequence, ...(h.meet ? { hangoutLink: h.meet, conferenceData: { entryPoints: [{ entryPointType: "video", uri: h.meet }] } } : {}) });
      if (init.method === "POST" && !id) { const h: Held = { calendarId: cal, id: `sample${++n}ev`, sequence: body.sequence ?? 0, title: body.summary }; events.set(h.id, h); applyMeet(h); return reply(200, shape(h)); }
      const h = id ? events.get(id) : undefined;
      if (init.method === "PATCH" && h) { Object.assign(h, { sequence: body.sequence ?? h.sequence, title: body.summary ?? h.title }); applyMeet(h); return reply(200, shape(h)); }
      if (init.method === "DELETE" && h) { events.delete(h.id); return reply(204); }
      return reply(404, { error: { code: 404, message: "Not Found" } });
    }
    return reply(404, { error: { code: 404, message: "Not Found" } });
  }
  return {
    fetch: fetchLike, requests, events,
    consent(url: string) {
      const q = new URL(url).searchParams, code = `4/0sample-${++n}`;
      if (q.get("client_id") !== CLIENT_ID || q.get("redirect_uri") !== REDIRECT || q.get("code_challenge_method") !== "S256") throw new Error("consent: not a request Google takes");
      codes.set(code, { challenge: q.get("code_challenge")!, scope: q.get("scope")!, used: false });
      return { code, state: q.get("state")! };
    },
    setBusy(id: string, b: { start: string; end: string }[]) { busyBy.set(id, b); },
    /** Meet off for the account (Google Workspace setting): the event is written with no conference. */
    meetOff(on: boolean) { meetOff = on; },
    /** The person removed the app's access in their Google account: every call 401, the refresh invalid_grant. */
    revoke(on: boolean) { revoked = on; },
    /** Google not serving events (5xx) on every try. */
    down(on: boolean) { down = on; },
    beforeNextEventAnswer(f: () => Promise<unknown>) { onEventWrite = f; },
  };
}

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [DB_URL, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = DB_URL;

const { BookingService } = await import("../api/src/front-office/booking/service.ts");
const { VideoService } = await import("../api/src/front-office/booking/video/service.ts");
const { wallToUtc } = await import("../api/src/front-office/booking/slots.ts");
const { copyFirmHoursTo } = await import("../api/src/front-office/booking-seed.ts");
const { CalendarConnections } = await import("../api/src/front-office/calendar/connections.ts");
const { GoogleCalendarAdapter } = await import("../api/src/front-office/calendar/google.adapter.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { loadPlatformConfig } = await import("../api/src/platform/config/settings.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: DB_URL, options: "-c TimeZone=UTC" }) });
const at = (s: string) => { const [d, t] = s.split(" "); const [y, m, dd] = d.split("-").map(Number); const [h, mi] = t.split(":").map(Number); return wallToUtc(y, m, dd, h * 60 + mi, TZ)!; };
const iso = (s: string) => at(s).toISOString();
const has = (slots: { startsAt: string }[], s: string) => slots.some((x) => x.startsAt === iso(s));

try {
  // --------------------------------------------------------------------------------------------------------- set-up
  const F = await db.platformFirm.create({ data: { key: "maple-harbour-lcd", operatingName: "Maple & Harbour Immigration (Sample)", countryCode: "CA", status: "ACTIVE", contactEmail: "office@mapleharbour.example" } });
  const staff = async (n: string) => {
    const s = await db.platformStaff.create({ data: { firmId: F.id, email: `${n}@mapleharbour.example`, displayName: `Sample ${n}` } });
    await db.platformRoleGrant.create({ data: { firmId: F.id, staffId: s.id, role: "OWNER", grantedBy: "seed:lcd" } });
    return s;
  };
  const [H, H2] = [await staff("owner"), await staff("officer")];
  await copyFirmHoursTo(db, F.id, [H.id, H2.id]);
  const timing = { requireAgreement: false, modes: ["VIDEO", "PHONE"] as ("VIDEO" | "PHONE")[], minutes: 30, gapBeforeMinutes: 0, gapAfterMinutes: 0, minNoticeMinutes: 60, windowDays: 60 };
  const T = await db.foConsultationType.create({ data: { firmId: F.id, slug: "free", name: "Free consultation", hostStaffIds: [H.id], ...timing } });
  const T2 = await db.foConsultationType.create({ data: { firmId: F.id, slug: "two", name: "Officer consultation", hostStaffIds: [H2.id], ...timing } });

  const clock = new FakeClock(at("2026-10-26 08:00"));   // Monday, EDT
  const arrival = fakeArrival(), jobs = fakeJobs(clock), audit = fakeAudit(), mail = fakeMail({ clock }), notes = fakeNotifications({ now: () => clock.now() });
  const box = aesGcmSecretBox(loadPlatformConfig({ PLATFORM_ENVIRONMENT: "local", PLATFORM_SECRET_BOX_KEYS: `1:${randomBytes(32).toString("base64")}`, PLATFORM_SECRET_BOX_KEY_VERSION: "1" }).secretBox!);
  const g = google();
  const port = new GoogleCalendarAdapter({ clientId: CLIENT_ID, clientSecret: new Secret("PLATFORM_GOOGLE_CLIENT_SECRET", FAKE_CLIENT_VALUE), redirectUri: REDIRECT, box, fetch: g.fetch, timeoutMs: 2000 });
  const connections = new CalendarConnections({ db, calendar: port, box, clock, audit: audit as AuditPort<never>, warn: () => undefined, busyTimeLimitMs: 2000 });
  const svc = new BookingService(db, { audit: audit as AuditPort<never>, clock, jobs, mail, arrival, publicBaseUrl: "https://staging.example", calendar: connections, notifications: notes as never,
    limits: { bookPerIp: 1000, bookPerFirm: 1000, slotsPerIp: 1000, tokenPerIp: 1000, minFillSeconds: 0 }, warn: () => undefined });
  await svc.registerJobs();
  const video = new VideoService(db, { audit: audit as AuditPort<never> });
  const ctx = (s: { id: string }): StaffContext => ({ staffId: s.id, firmId: F.id, firmKey: F.key, roles: ["OWNER"], keys: ["agent/booking:create", "agent/booking:edit", "agent/booking:list"], duties: [], authTime: Date.now(), via: "local" });
  const connect = async (s: { id: string }) => {
    const { url } = await port.authUrl("GOOGLE", { firm_id: F.id, staff_id: s.id });
    const c = g.consent(url);
    await connections.connect(await port.exchange(c.code, c.state), `staff:${s.id}`);
  };
  const days = { from: iso("2026-10-27 08:00"), to: iso("2026-10-28 00:00"), tz: TZ };
  const slots = async () => (await svc.publicSlots(F.key, "free", days, "10.0.0.1")).slots;
  const person = (n: string) => arrival.addPerson(F.id, { givenNames: "Amara", familyName: `Sample ${n}`, email: `${n}@client.example`, phone: "+14165550123" });
  const publicBook = async (startsAt: string, n: string, mode: "VIDEO" | "PHONE" = "VIDEO") => {
    const page = await svc.publicSlots(F.key, "free", days, "10.0.0.2");
    return svc.publicBook(F.key, "free", { givenNames: "Amara", familyName: `Sample ${n}`, email: `${n}@client.example`, ...(mode === "PHONE" ? { phone: "+14165550123" } : {}), mode, startsAt: iso(startsAt), timeZone: TZ, consent: false, formStamp: page.formStamp }, "10.0.0.2");
  };
  const eventCalls = () => g.requests.filter((r) => /\/calendar\/v3\/calendars\/[^/]+\/events/.test(r.url));
  const lastEventBody = () => JSON.parse(eventCalls().at(-1)?.body ?? "{}") as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- the request as Google reads it
  const videoRow = (bookingId: string) => db.foBookingVideo.findFirst({ where: { firmId: F.id, bookingId } });
  /** The public answer carries no id: the booking is found by its start. */
  const bookingAt = async (s: string) => (await db.foBooking.findFirstOrThrow({ where: { firmId: F.id, startsAt: at(s) }, select: { id: true } })).id;

  // ---------------------------------------------------------------------------------- LC3 fail: before any connection
  const before = await video.get(ctx(H));
  ok("LC3 fail: before a calendar is connected, the host's video settings offer no Google Meet (calendarAvailable false)", !before.sources.includes("CALENDAR") && before.calendarAvailable === false, before);

  // ------------------------------------------------------------------------------------------------------- LC1 connect
  const free = await slots();
  await connect(H);
  const conn = await db.foCalendarConnection.findFirst({ where: { firmId: F.id, staffId: H.id } });
  ok("LC1 pass: the consent's code is exchanged at Google's token endpoint and the connection stored sealed (never the token), the main calendar ticked and the booking calendar",
    conn?.status === "CONNECTED" && conn.provider === "GOOGLE" && conn.bookingCalendarId === "owner@mapleharbour.example" && conn.busyCalendarIds.join() === "owner@mapleharbour.example" && !conn.tokenCredential.includes("ya29."), conn && { ...conn, tokenCredential: "…" });
  let reused: unknown = null;
  try { const { url } = await port.authUrl("GOOGLE", { firm_id: F.id, staff_id: H.id }); const c = g.consent(url); await port.exchange(c.code, c.state); await port.exchange(c.code, c.state); } catch (e) { reused = e; }
  ok("LC1 fail: the same consent code used twice is refused by Google and by the adapter", reused instanceof Error, String(reused));

  // ---------------------------------------------------------------------------------------------------- LC2 free/busy
  g.setBusy("owner@mapleharbour.example", [{ start: iso("2026-10-27 10:00"), end: iso("2026-10-27 10:45") }]);
  connections.forget(F.id, H.id);
  const busy = await slots();
  const gone = free.filter((s) => !busy.some((b) => b.startsAt === s.startsAt)).map((s) => s.startsAt);
  ok("LC2 pass: a busy block 10:00-10:45 in the host's Google calendar removes exactly the 10:00 and 10:30 slots", gone.join() === [iso("2026-10-27 10:00"), iso("2026-10-27 10:30")].join(), { gone });
  ok("LC2 fail: the free times beside it stay offered (9:30 and 11:00), and Google's freeBusy was asked", has(busy, "2026-10-27 09:30") && has(busy, "2026-10-27 11:00") && g.requests.some((r) => r.url.endsWith("/calendar/v3/freeBusy")));

  // ------------------------------------------------------------------------------------------------ LC3 pass: Meet offered
  const after = await video.get(ctx(H));
  ok("LC3 pass: once connected, the host's video settings offer Google Meet first (sources [CALENDAR], calendarAvailable true)", after.sources[0] === "CALENDAR" && after.calendarAvailable === true, after);

  // ------------------------------------------------------------------------------------------------- LC4 Video booking
  const booked = { ...await publicBook("2026-10-27 11:30", "video") as { joinLink: string | null; manageToken: string }, id: await bookingAt("2026-10-27 11:30") };
  const pending = await svc.manageView(booked.manageToken, "10.0.0.3");
  ok("LC4 pass: at booking time there is no link yet (the client is told the join link will follow), and no wrong link is saved",
    booked.joinLink === null && pending.joinLink === null && !(await videoRow(booked.id)), { joinLink: booked.joinLink });
  await jobs.runDue();
  ok("LC4 pass: the confirmation email says \"Your join link will follow.\"", mail.sent.some((m) => m.to === "video@client.example" && m.text.includes("Your join link will follow.")), mail.sent.map((m) => `${m.to}: ${m.subject}`));
  const post = eventCalls().find((r) => r.method === "POST");
  const pb = JSON.parse(post?.body ?? "{}");
  ok("LC4 pass: the calendar job writes the event to the host's Google calendar and asks for a Meet (conferenceDataVersion=1, hangoutsMeet, a request id)",
    !!post && post.url.includes("conferenceDataVersion=1") && post.url.includes(encodeURIComponent("owner@mapleharbour.example")) && pb.conferenceData?.createRequest?.conferenceSolutionKey?.type === "hangoutsMeet" && typeof pb.conferenceData?.createRequest?.requestId === "string", pb);
  const held = [...g.events.values()][0];
  const row = await videoRow(booked.id);
  ok("LC4 pass: Google's Meet join link is saved as the booking's video link (provider GOOGLE_MEET, the event's id kept)",
    !!held?.meet && row?.meetingLink === held.meet && row.provider === "GOOGLE_MEET" && row.externalMeetingId === held.id && row.voidedAt === null, { held, row });
  const shown = await svc.manageView(booked.manageToken, "10.0.0.3");
  ok("LC4 pass: the client's manage page now shows the Meet link", typeof shown.joinLink === "string" && shown.joinLink === held?.meet, shown.joinLink);
  const ev = await db.foCalendarEvent.findFirst({ where: { firmId: F.id, bookingId: booked.id } });
  ok("LC4 pass: the event row is WRITTEN with Google's event id", ev?.state === "WRITTEN" && ev.externalEventId === held?.id, ev);

  // A reschedule: the event is patched and keeps the same Meet (no new Meet asked).
  const moved = await svc.selfReschedule(booked.manageToken, { startsAt: iso("2026-10-27 13:00"), timeZone: TZ }, "10.0.0.3").catch((e: unknown) => e);
  if (moved && !(moved instanceof Error) && (moved as { status?: string }).status === "RESCHEDULED") {
    await jobs.runDue();
    const patch = eventCalls().at(-1)!;
    const kept = await videoRow(booked.id);
    ok("LC4 pass: a reschedule patches the event and keeps the same Meet link (no new Meet asked of Google)",
      patch.method === "PATCH" && lastEventBody().conferenceData === undefined && kept?.meetingLink === held?.meet && [...g.events.values()][0]?.meet === held?.meet, { patch: patch.method, kept: kept?.meetingLink });
  } else ok("LC4: the reschedule ran (selfReschedule)", false, moved instanceof Error ? moved.message : JSON.stringify((moved as { getResponse?: () => unknown })?.getResponse?.() ?? moved));

  // ------------------------------------------------------------------- LC6 (review r1 I1): a change while Google answers
  const liveRows = async (id: string) => db.foBookingVideo.count({ where: { firmId: F.id, bookingId: id, voidedAt: null } });
  {
    const tok = (await publicBook("2026-10-28 09:00", "race-cancel") as { manageToken: string }).manageToken, id = await bookingAt("2026-10-28 09:00");
    g.beforeNextEventAnswer(() => svc.selfCancel(tok, "10.0.0.4"));
    await jobs.runDue(); await jobs.runDue();
    const b = await db.foBooking.findFirstOrThrow({ where: { id } });
    ok("LC6 pass: a cancel made while Google writes the event wins: the booking is CANCELLED with no live video link (FO-3v rule 9)", b.status === "CANCELLED" && (await liveRows(id)) === 0, { status: b.status, live: await liveRows(id) });
  }
  {
    const tok = (await publicBook("2026-10-28 10:00", "race-move") as { manageToken: string }).manageToken, id = await bookingAt("2026-10-28 10:00");
    g.beforeNextEventAnswer(() => svc.selfReschedule(tok, { startsAt: iso("2026-10-28 11:00"), timeZone: TZ }, "10.0.0.4"));
    await jobs.runDue(); await jobs.runDue();
    const row = await videoRow(id), ev = await db.foCalendarEvent.findFirst({ where: { firmId: F.id, bookingId: id } });
    const held = ev?.externalEventId ? g.events.get(ev.externalEventId) : undefined;
    ok("LC6 pass (the newer job still saves a link; the guard itself is proven by LC10): a reschedule made while Google answers ends with the Meet of the event in the calendar",
      !!held?.meet && row?.meetingLink === held.meet && row.externalMeetingId === held.id && ev?.state === "WRITTEN", { row, held });
  }

  // ----------------------------------------------------- LC7 (review r1 I2): the booking's own link decides on a reschedule
  {
    const meetLink = (await videoRow(booked.id))?.meetingLink;
    await video.put(ctx(H), { myMeetingLink: "https://video.example/owner-room", sourceChoice: "MY_LINK" });
    await svc.selfReschedule((moved as { manageToken?: string }).manageToken ?? booked.manageToken, { startsAt: iso("2026-10-27 13:30"), timeZone: TZ }, "10.0.0.3");
    await jobs.runDue();
    const patch = eventCalls().at(-1)!, row = await videoRow(booked.id), held = [...g.events.values()].find((h) => h.id === row?.externalMeetingId);
    ok("LC7 pass: a host who switched to My meeting link keeps the booked client's Meet on a reschedule (the event keeps its Meet, the link is unchanged)",
      patch.method === "PATCH" && JSON.parse(patch.body ?? "{}").conferenceData !== null && row?.provider === "GOOGLE_MEET" && row.meetingLink === meetLink && held?.meet === meetLink, { body: JSON.parse(patch.body ?? "{}").conferenceData, row });
    await video.put(ctx(H), { sourceChoice: "CALENDAR" });
  }

  // ------------------------------------------------------- LC8 (review r1 I3): Google gives no join link → the host is told
  {
    g.meetOff(true);
    await publicBook("2026-10-28 13:00", "no-meet");
    const id = await bookingAt("2026-10-28 13:00");
    await jobs.runDue();
    g.meetOff(false);
    const told = notes.sent().filter((x) => x.staffId === H.id && x.kind === "video-link-needed" && x.item.id === id);
    ok("LC8 pass: a Meet booking whose event came back with no Meet leaves no link and gives the host one \"video link needed\" item", told.length === 1 && !(await videoRow(id)), { told, all: notes.sent().map((x) => x.kind) });
    const none = notes.sent().filter((x) => x.kind === "video-link-needed" && x.item.id === booked.id);
    ok("LC8 fail: a Meet booking that got its link gives the host no such item", none.length === 0, none);
  }

  // ------------------------------------------------------------------------------- LC5: no Meet asked where none is wanted
  await publicBook("2026-10-27 14:00", "phone", "PHONE");
  const phone = { id: await bookingAt("2026-10-27 14:00") };
  await jobs.runDue();
  const phoneCall = eventCalls().at(-1)!;
  ok("LC5 pass: a Phone booking's event asks Google for no Meet and gets no video link", phoneCall.method === "POST" && !JSON.parse(phoneCall.body ?? "{}").conferenceData && !(await videoRow(phone.id)), JSON.parse(phoneCall.body ?? "{}"));

  await connect(H2);
  await video.put(ctx(H2), { myMeetingLink: "https://video.example/officer-room", sourceChoice: "MY_LINK" });
  const mine = await svc.staffCreate(ctx(H2), { typeId: T2.id, personId: person("mylink"), mode: "VIDEO", startsAt: iso("2026-10-27 15:00"), timeZone: TZ }) as { id: string };
  await jobs.runDue();
  const myCall = eventCalls().at(-1)!;
  const myRow = await videoRow(mine.id);
  ok("LC5 pass: a host who chose My meeting link gets no Meet from Google (no conferenceData asked), and their own link stays the booking's link",
    myCall.method === "POST" && !JSON.parse(myCall.body ?? "{}").conferenceData && myRow?.meetingLink === "https://video.example/officer-room" && myRow.provider === "MY_LINK", { body: JSON.parse(myCall.body ?? "{}"), myRow });
  // LC7, the other direction: the host switches to Meet; the client's My meeting link stays on a reschedule.
  await video.put(ctx(H2), { sourceChoice: "CALENDAR" });
  await svc.staffReschedule(ctx(H2), mine.id, { startsAt: iso("2026-10-27 15:30"), timeZone: TZ });
  await jobs.runDue();
  const myPatch = eventCalls().at(-1)!, myAfter = await videoRow(mine.id);
  ok("LC7 pass: a host who switched to Meet keeps the booked client's My meeting link on a reschedule (no Meet asked, the link unchanged)",
    myPatch.method === "PATCH" && !JSON.parse(myPatch.body ?? "{}").conferenceData?.createRequest && myAfter?.provider === "MY_LINK" && myAfter.meetingLink === "https://video.example/officer-room", { body: JSON.parse(myPatch.body ?? "{}"), myAfter });

  // ------------------------------------------------- LC10 (review r2 finding 6): a host hand-over while Google answers
  {
    const H3 = await staff("handover");
    await copyFirmHoursTo(db, F.id, [H3.id]);
    await video.put(ctx(H3), { myMeetingLink: "https://video.example/handover-room", sourceChoice: "MY_LINK" });
    const b = await svc.staffCreate(ctx(H), { typeId: T.id, personId: person("handover"), mode: "VIDEO", startsAt: iso("2026-10-29 10:00"), timeZone: TZ }) as { id: string };
    g.beforeNextEventAnswer(async () => {
      await db.foConsultationType.update({ where: { id: T.id }, data: { hostStaffIds: [H.id, H3.id] } });
      const read = await svc.handOverBusy(F.id, H.id, H3.id);
      const out = await db.$transaction((tx) => svc.handOverHost(tx, F.id, b.id, H3.id, "system:lcd", read));
      if (out.moved) await out.after(); else throw new Error(`hand-over refused: ${out.why}`);
    });
    await jobs.runDue(); await jobs.runDue();
    await db.foConsultationType.update({ where: { id: T.id }, data: { hostStaffIds: [H.id] } });
    const row = await videoRow(b.id), now = await db.foBooking.findFirstOrThrow({ where: { id: b.id } });
    ok("LC10 pass: a booking handed to a new host while Google wrote the old host's event keeps the new host's own link, never the old host's Meet",
      now.staffId === H3.id && row?.provider === "MY_LINK" && row.meetingLink === "https://video.example/handover-room", { staffId: now.staffId === H3.id, row });
  }

  // ------------------------------------ LC9 (review r2 I3): the Meet cannot come → the host is told (one item per booking)
  {
    const H4 = await staff("meet-host");
    await copyFirmHoursTo(db, F.id, [H4.id]);
    const T4 = await db.foConsultationType.create({ data: { firmId: F.id, slug: "four", name: "Meet host consultation", hostStaffIds: [H4.id], ...timing } });
    await connect(H4);
    const told = (id: string) => notes.sent().filter((x) => x.staffId === H4.id && x.kind === "video-link-needed" && x.item.id === id).length;
    const book = async (when: string, n: string) => (await svc.staffCreate(ctx(H4), { typeId: T4.id, personId: person(n), mode: "VIDEO", startsAt: iso(when), timeZone: TZ }) as { id: string }).id;
    const sync = (svc as unknown as { sync: { run(j: { name: string; payload: Record<string, unknown>; key: string; firmId: string | null; runAt: Date; attempt: number }): Promise<void> } }).sync;

    // The last try: Google fails on every try; the first tries tell no one, the last one does.
    g.down(true);
    const late = await book("2026-10-30 09:00", "google-down");
    await jobs.runDue();
    const early = told(late);
    const seq = (await db.foBooking.findFirstOrThrow({ where: { id: late } })).sequence;
    const run = (attempt: number) => sync.run({ name: "front_office.calendar_sync", payload: { bookingId: late, hostStaffId: H4.id, sequence: seq }, key: `calendar:${late}:${H4.id}:${seq}`, firmId: F.id, runAt: clock.now(), attempt }).catch(() => "threw");
    const third = await run(3);
    const afterThird = told(late);
    const fourth = await run(4);
    g.down(false);
    ok("LC9 pass: Google failing on every try tells the host only on the queue's last try (attempt 4), with no link saved", early === 0 && third === "threw" && afterThird === 0 && fourth === "threw" && told(late) === 1 && !(await videoRow(late)), { early, third, afterThird, fourth, told: told(late) });

    // No booking calendar left: the host unticks it after the booking was made.
    const nocal = await book("2026-10-30 10:00", "no-calendar");
    ok("LC9 fail: right after a Meet booking, the host has no \"video link needed\" item (the Meet is on its way)", told(nocal) === 0);
    const busyIds = (await db.foCalendarConnection.findFirstOrThrow({ where: { firmId: F.id, staffId: H4.id } })).busyCalendarIds;
    await db.foCalendarConnection.updateMany({ where: { firmId: F.id, staffId: H4.id }, data: { bookingCalendarId: null, busyCalendarIds: busyIds } });
    await jobs.runDue();
    ok("LC9 pass: the host's booking calendar was removed before the event could be written: one \"video link needed\" item, no link", told(nocal) === 1 && !(await videoRow(nocal)), { told: told(nocal) });
    await db.foCalendarConnection.updateMany({ where: { firmId: F.id, staffId: H4.id }, data: { bookingCalendarId: "owner@mapleharbour.example" } });

    // Revoked: the person removed the app's access in Google after the booking.
    const rev = await book("2026-10-30 11:00", "revoked");
    g.revoke(true);
    await jobs.runDue();
    g.revoke(false);
    ok("LC9 pass: a connection Google revoked before the event was written: one \"video link needed\" item, no link", told(rev) === 1 && !(await videoRow(rev)), { told: told(rev), conn: (await db.foCalendarConnection.findFirst({ where: { firmId: F.id, staffId: H4.id } }))?.status });
  }
  void T;
} catch (e) {
  ok("LIVE-CONNECTIONS-DEMO: the check ran to its end", false, e instanceof Error ? `${e.name}: ${e.message}\n${e.stack?.split("\n").slice(1, 4).join(" ")}` : String(e));
} finally {
  await db.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
