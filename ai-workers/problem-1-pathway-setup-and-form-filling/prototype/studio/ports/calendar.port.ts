// FO-3s1 (R1.43 two-way calendar sync; AG-4-40, AG-4-41 (busy), AG-4-42 (events), AG-4-43, AG-16-16): CalendarPort, the front office's
// one door to a person's own Google or Microsoft calendar. The Google adapter is FO-3s2 (api/src/front-office/calendar/
// google.adapter.ts), Microsoft's FO-3s3; the fake is ports/fakes/calendar.fake.ts. zod and types only (case-side
// contract v0.1 §1 rule 3): no Prisma, Nest or app import.
//
// What every adapter promises:
//  * `authUrl` starts the provider's consent for one person (firm and staff named in a state the adapter signs);
//    `exchange` refuses a state it did not sign, or a code already used, and stores nothing;
//  * the caller holds tokens only sealed (SecretBoxPort, purpose "calendar", fo_calendar_connection.token_credential) and
//    opens them just for the call: a port value is never logged or put in a response;
//  * `busy` returns times only: no title, place, attendee or description ever crosses this port (AG-4-41 §10: busy
//    blocks carry no titles into ExpatReady);
//  * a token the provider refuses as revoked or expired is CalendarRefused "REVOKED" (the connection goes FAILED); no
//    answer within the adapter's time limit is "TIMEOUT" (DEGRADED, bookings unchanged).
import { z } from "zod";

export const CalendarProvider = z.enum(["GOOGLE", "MICROSOFT"]);
export type CalendarProvider = z.infer<typeof CalendarProvider>;

/** A connection's health, as fo_calendar_connection.status. */
export const CalendarHealth = z.enum(["CONNECTED", "DEGRADED", "FAILED"]);
export type CalendarHealth = z.infer<typeof CalendarHealth>;

const Uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "a uuid").transform((s) => s.toLowerCase());
/** An id or scope a provider gives (the migration's fo_booking_calendar_id_ok): printable ASCII, no white space, 1-1,024. */
export const CalendarId = z.string().regex(/^[!-~]{1,1024}$/, "a provider id: printable characters, no spaces");
const Instant = z.iso.datetime({ offset: true });
/** One line of text, not blank: no control character, so nothing reads as a new line or field. */
const OneLine = z.string().regex(/^[^\p{Cc}\u2028\u2029]*[^\s\p{Cc}\u2028\u2029][^\p{Cc}\u2028\u2029]*$/u, "one line of text");
/** An IANA zone the runtime knows (AG-4-18 rule 3). */
const Zone = z.string().min(1).max(64).regex(/^(?:UTC|[A-Z][A-Za-z_]*(?:\/[A-Z][A-Za-z0-9_+-]*)+)$/, "an IANA zone name").refine((z0) => { try { new Intl.DateTimeFormat("en", { timeZone: z0 }); return true; } catch { return false; } }, "a time zone such as America/Toronto");

/** `busy`'s question (m7): calendars as stored, a real range of at most 62 days, start before end. */
export const BusyQuery = z.strictObject({ calendarIds: z.array(CalendarId).max(100), from: Instant, to: Instant })
  .refine((q) => Date.parse(q.to) > Date.parse(q.from) && Date.parse(q.to) - Date.parse(q.from) <= 62 * 86_400_000, { message: "A range of at most 62 days, start before end.", path: ["to"] });

/** Whose consent: the person connecting their own calendar (one connection per person). */
export const CalendarAuthState = z.strictObject({ firm_id: Uuid, staff_id: Uuid });
export type CalendarAuthState = z.infer<typeof CalendarAuthState>;

/** The provider's tokens, held only sealed at rest. */
export const CalendarTokens = z.strictObject({
  access_token: z.string().min(1).max(4000),
  refresh_token: z.string().min(1).max(3000),
  /** When the access token stops working. */
  expires_at: Instant,
});
export type CalendarTokens = z.infer<typeof CalendarTokens>;

/** What a consent gives back: who it was for (from the signed state, never from the browser), the tokens and the scopes granted. */
export const CalendarGrant = z.strictObject({
  provider: CalendarProvider,
  firm_id: Uuid,
  staff_id: Uuid,
  tokens: CalendarTokens,
  granted_scopes: z.array(CalendarId).max(100).refine((s) => new Set(s).size === s.length, "each scope once"),
});
export type CalendarGrant = z.infer<typeof CalendarGrant>;

/** A connection as the port sees it: the provider and the opened tokens. `onTokens` is called when the adapter refreshes
 *  them, so the caller re-seals and stores the new ones. */
export type CalendarConn = {
  provider: CalendarProvider;
  tokens: CalendarTokens;
  onTokens?: (tokens: CalendarTokens) => void | Promise<void>;
};

/** One of the person's calendars, for the "check for conflicts" ticks and the booking calendar pick. */
export const CalendarInfo = z.strictObject({ id: CalendarId, name: z.string().max(500), primary: z.boolean(), can_write: z.boolean() });
export type CalendarInfo = z.infer<typeof CalendarInfo>;

/** A busy time, and nothing else (AG-4-41 §10): the type has no title, place or attendee field (tests/check_fo3s1_calendar_schema.ts). */
export const BusyBlock = z.strictObject({ start: Instant, end: Instant })
  .refine((b) => Date.parse(b.end) > Date.parse(b.start), { message: "The end must be after the start.", path: ["end"] });
export type BusyBlock = z.infer<typeof BusyBlock>;

/** A booking's event as written to the host's booking calendar (AG-4-42 rules 1-2, AG04-D12): the title, the
 *  times, the meeting link or address and "Open in ExpatReady", nothing else. No attendee field: the booker is never
 *  added (ExpatReady sends its own invite); no description: intake answers, phone and notes never leave this way.
 *  `external_event_id` set → patch that event. */
export const CalendarEventInput = z.strictObject({
  booking_id: Uuid,
  external_event_id: CalendarId.optional(),
  /** "<type> — <booker name>" (AG-4-42 rule 1): one line, not blank. */
  title: OneLine.max(300),
  start: Instant,
  end: Instant,
  /** The booker's IANA zone (AG-4-18 rule 3). */
  time_zone: Zone,
  /** The booking's SEQUENCE (AG-4-32): the provider's copy follows each change. */
  sequence: z.number().int().min(0).max(2_147_483_647),
  /** The staff-only "Open in ExpatReady" link. */
  open_url: z.url({ protocol: /^https?$/ }).max(2048).refine((u) => { try { const x = new URL(u); return !x.username && !x.password; } catch { return false; } }, "no user or password in the link"),
  /** A saved video link (Zoom, My meeting link) or an in-person address, shown as the event's place. */
  location: OneLine.max(2048).optional(),
  /** True only when the host's video choice is the calendar's own meeting (AG-4-29): a join link is made and returned. */
  meet: z.boolean(),
}).refine((e) => Date.parse(e.end) > Date.parse(e.start), { message: "The end must be after the start.", path: ["end"] });
export type CalendarEventInput = z.infer<typeof CalendarEventInput>;

export const CalendarEventWritten = z.strictObject({ external_event_id: CalendarId, join_url: z.url({ protocol: /^https$/ }).optional() });
export type CalendarEventWritten = z.infer<typeof CalendarEventWritten>;

export type CalendarRefusedCode = "STATE_INVALID" | "CODE_USED" | "REVOKED" | "TIMEOUT" | "NOT_FOUND" | "PROVIDER_ERROR"
  /** FO-3s6 (appended): the person unticked a permission on the provider's consent page; nothing is stored. */
  | "SCOPES_MISSING";
/** A call the provider (or the adapter) refused. The message never holds a token, a code or a provider's raw reply. */
export class CalendarRefused extends Error {
  /** CONNECT-PARTIAL-GRANT: with SCOPES_MISSING, the short words of the permissions left unticked (the adapter's own list). */
  constructor(readonly code: CalendarRefusedCode, message: string, readonly missing: readonly string[] = []) { super(message); this.name = "CalendarRefused"; }
}

/** The health a refusal means (AG-4-43): revoked → FAILED; no answer in time → DEGRADED; anything else leaves it as it was. */
export function healthAfter(e: unknown, before: CalendarHealth): CalendarHealth {
  if (e instanceof CalendarRefused && e.code === "REVOKED") return "FAILED";
  if (e instanceof CalendarRefused && e.code === "TIMEOUT") return "DEGRADED";
  return before;
}

export interface CalendarPort {
  /** The provider's consent page for this person; the adapter signs `state` into it. */
  authUrl(provider: CalendarProvider, state: CalendarAuthState): Promise<{ url: string }>;
  /** Trades the code the consent page returned (with the signed state it came back with) for tokens. Refuses a forged or
   *  expired state (STATE_INVALID) and a code already used (CODE_USED). */
  exchange(code: string, state: string): Promise<CalendarGrant>;
  listCalendars(conn: CalendarConn): Promise<CalendarInfo[]>;
  /** Busy times over the given calendars between `from` and `to` (BusyQuery: a refused question throws, it never reads
   *  as free); free and cancelled events do not block. */
  busy(conn: CalendarConn, calendarIds: string[], from: string, to: string): Promise<BusyBlock[]>;
  upsertEvent(conn: CalendarConn, calendarId: string, event: CalendarEventInput): Promise<CalendarEventWritten>;
  /** Deletes the event; one already gone is not an error. */
  deleteEvent(conn: CalendarConn, calendarId: string, externalEventId: string): Promise<void>;
  /** One cheap call: CONNECTED, DEGRADED (no answer in time) or FAILED (revoked). Never throws. */
  health(conn: CalendarConn): Promise<CalendarHealth>;
}

/** The tokens as the one string SecretBoxPort seals (and back, validated). */
export const tokensToPlain = (t: CalendarTokens): string => JSON.stringify(CalendarTokens.parse(t));
export function tokensFromPlain(s: string): CalendarTokens {
  let v: unknown;
  try { v = JSON.parse(s); } catch { throw new CalendarRefused("PROVIDER_ERROR", "The stored calendar tokens are not readable: reconnect."); }
  const r = CalendarTokens.safeParse(v);
  if (!r.success) throw new CalendarRefused("PROVIDER_ERROR", "The stored calendar tokens are not readable: reconnect.");
  return r.data;
}
