// FO-3s2 (R1.43; AG-4-40, AG-4-41, AG-4-42, AG-4-43, AG-4-29, AG-16-16): CalendarPort's Google adapter. OAuth through the
// shared helper (platform/oauth/oauth.ts: PKCE S256, a state sealed for the person, single use); then Google Calendar v3:
//  * the least scopes: free/busy read, calendar list read, event write (GOOGLE_CALENDAR_SCOPES below);
//  * busy: freeBusy over the ticked calendars; Google answers start and end only, and a "transparent" (free) event does
//    not block (Schema$Event.transparency); only start and end are kept (BusyBlock), whatever else a reply holds;
//  * events: insert, patch and delete on the booking calendar; the booking's SEQUENCE is sent each time; a Meet link is
//    asked for (conferenceDataVersion=1, createRequest hangoutsMeet) and returned only when the person chose it;
//  * an access token that is near its end, or that Google refuses (401), is refreshed once; a refresh Google answers
//    "invalid_grant" (revoked or expired) is REVOKED (the connection goes FAILED); no answer in 5 seconds is TIMEOUT
//    (DEGRADED, bookings unchanged); the new tokens go to `conn.onTokens` for the caller to re-seal;
//  * nothing is logged here; no error message holds a token, a code or Google's reply.
// API shapes read in Google's own packages (@googleapis/calendar 20.2.0 build/v3.d.ts and v3.js: freeBusy, users/me/
// calendarList, calendars/{calendarId}/events[/{eventId}], the scopes each method takes; google-auth-library 11.3.4).
import { randomUUID } from "node:crypto";
import {
  BusyBlock, BusyQuery, CalendarAuthState, CalendarEventInput, CalendarEventWritten, CalendarInfo, CalendarRefused,
  type CalendarConn, type CalendarGrant, type CalendarHealth, type CalendarPort, type CalendarProvider, type CalendarTokens,
} from "../../../../ports/calendar.port.ts";
import type { SecretBoxPort } from "../../../../ports/secret-box.ts";
import type { Secret } from "../../platform/config/secret.ts";
import {
  consentUrl, exchangeCode, oauthState, OAuthRefused, pkcePair, refreshTokens, type FetchLike, type OAuthClient, type UsedNonces,
} from "../../platform/oauth/oauth.ts";

/** Free/busy read, calendar list read, event write (each the narrowest scope Google lists for the method we call). */
export const GOOGLE_CALENDAR_SCOPES = Object.freeze([
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  "https://www.googleapis.com/auth/calendar.events",
]);
export const GOOGLE_ENDPOINTS = Object.freeze({
  auth: "https://accounts.google.com/o/oauth2/v2/auth",
  token: "https://oauth2.googleapis.com/token",
  revoke: "https://oauth2.googleapis.com/revoke",
  api: "https://www.googleapis.com",
});

export type GoogleCalendarOptions = {
  clientId: string;
  clientSecret: Secret;
  redirectUri: string;
  box: SecretBoxPort;
  fetch?: FetchLike;
  now?: () => number;
  nonces?: UsedNonces;
  timeoutMs?: number;
  /** Tests and the local replay only: Google's addresses. */
  endpoints?: Partial<typeof GOOGLE_ENDPOINTS>;
};

const REFRESH_EARLY_MS = 60_000;
const enc = encodeURIComponent;

export class GoogleCalendarAdapter implements CalendarPort {
  private readonly client: OAuthClient;
  private readonly state;
  private readonly f: FetchLike;
  private readonly now: () => number;
  private readonly timeoutMs: number;
  private readonly api: string;

  constructor(o: GoogleCalendarOptions) {
    const ep = { ...GOOGLE_ENDPOINTS, ...o.endpoints };
    this.client = { provider: "GOOGLE", authUrl: ep.auth, tokenUrl: ep.token, revokeUrl: ep.revoke, clientId: o.clientId, clientSecret: o.clientSecret, redirectUri: o.redirectUri };
    this.now = o.now ?? Date.now;
    this.state = oauthState(o.box, "calendar", { now: this.now, nonces: o.nonces });
    this.f = o.fetch ?? (fetch as unknown as FetchLike);
    this.timeoutMs = o.timeoutMs ?? 5000;
    this.api = ep.api;
  }

  async authUrl(provider: CalendarProvider, who: CalendarAuthState): Promise<{ url: string }> {
    if (provider !== "GOOGLE") throw new CalendarRefused("PROVIDER_ERROR", "This adapter connects Google calendars only.");
    const s = CalendarAuthState.parse(who), pkce = pkcePair();
    const state = this.state.issue({ provider, firmId: s.firm_id, staffId: s.staff_id, verifier: pkce.verifier });
    return { url: consentUrl(this.client, GOOGLE_CALENDAR_SCOPES, state, pkce.challenge, { access_type: "offline", prompt: "consent" }) };
  }

  async exchange(code: string, state: string): Promise<CalendarGrant> {
    let claims;
    try { claims = this.state.take(state); } catch { throw new CalendarRefused("STATE_INVALID", "The sign-in link is not valid or has expired: start again."); }
    if (claims.provider !== "GOOGLE") throw new CalendarRefused("STATE_INVALID", "The sign-in link is not valid or has expired: start again.");
    const t = await exchangeCode(this.client, this.f, code, claims.verifier, this.timeoutMs).catch((e) => { throw this.refusal(e, "CODE_USED"); });
    if (!t.refreshToken) throw new CalendarRefused("PROVIDER_ERROR", "Google gave no lasting access: start again.");
    const missing = GOOGLE_CALENDAR_SCOPES.filter((s) => !t.scopes.includes(s));
    if (missing.length) throw new CalendarRefused("PROVIDER_ERROR", "Calendar access was not fully allowed: start again and tick every box.");
    return {
      provider: "GOOGLE", firm_id: claims.firmId, staff_id: claims.staffId,
      tokens: { access_token: t.accessToken, refresh_token: t.refreshToken, expires_at: new Date(this.now() + t.expiresInS * 1000).toISOString() },
      granted_scopes: t.scopes.filter((s) => /^[!-~]{1,1024}$/.test(s)).slice(0, 100),
    };
  }

  async listCalendars(conn: CalendarConn): Promise<CalendarInfo[]> {
    const out: CalendarInfo[] = [];
    let page: string | undefined;
    for (let i = 0; i < 10; i++) {
      const d = await this.call(conn, "GET", `/calendar/v3/users/me/calendarList?maxResults=250${page ? `&pageToken=${enc(page)}` : ""}`);
      for (const it of (Array.isArray(d.items) ? d.items : []) as Record<string, unknown>[]) {
        const id = typeof it?.id === "string" ? it.id : "";
        if (!/^[!-~]{1,1024}$/.test(id)) continue;
        out.push(CalendarInfo.parse({ id, name: String(it.summaryOverride ?? it.summary ?? id).slice(0, 500), primary: it.primary === true, can_write: it.accessRole === "owner" || it.accessRole === "writer" }));
      }
      page = typeof d.nextPageToken === "string" ? d.nextPageToken : undefined;
      if (!page) break;
    }
    return out;
  }

  async busy(conn: CalendarConn, calendarIds: string[], from: string, to: string): Promise<BusyBlock[]> {
    const q = BusyQuery.safeParse({ calendarIds, from, to });
    if (!q.success) throw new CalendarRefused("PROVIDER_ERROR", "The busy-time question is not valid.");
    if (!calendarIds.length) return [];
    const d = await this.call(conn, "POST", "/calendar/v3/freeBusy", { timeMin: from, timeMax: to, items: calendarIds.map((id) => ({ id })) });
    const cals = d.calendars && typeof d.calendars === "object" ? (d.calendars as Record<string, { busy?: unknown; errors?: unknown }>) : {};
    const out: BusyBlock[] = [];
    for (const id of calendarIds) {
      const c = cals[id];
      if (!c || (Array.isArray(c.errors) && c.errors.length)) throw new CalendarRefused("PROVIDER_ERROR", "Google could not read the busy times of one ticked calendar.");
      for (const b of Array.isArray(c.busy) ? c.busy : []) {
        const p = BusyBlock.safeParse({ start: (b as { start?: unknown })?.start, end: (b as { end?: unknown })?.end });
        if (!p.success) throw new CalendarRefused("PROVIDER_ERROR", "Google's busy times were not readable.");
        out.push(p.data);
      }
    }
    return out;
  }

  async upsertEvent(conn: CalendarConn, calendarId: string, event: CalendarEventInput): Promise<CalendarEventWritten> {
    const e = CalendarEventInput.parse(event);
    const body: Record<string, unknown> = {
      summary: e.title,
      description: `Open in ExpatReady: ${e.open_url}`,
      start: { dateTime: e.start, timeZone: e.time_zone },
      end: { dateTime: e.end, timeZone: e.time_zone },
      sequence: e.sequence,
      ...(e.location ? { location: e.location } : {}),
      ...(e.meet ? { conferenceData: { createRequest: { requestId: randomUUID(), conferenceSolutionKey: { type: "hangoutsMeet" } } } } : {}),
    };
    const base = `/calendar/v3/calendars/${enc(calendarId)}/events`;
    const d = e.external_event_id
      ? await this.call(conn, "PATCH", `${base}/${enc(e.external_event_id)}?conferenceDataVersion=1`, body)
      : await this.call(conn, "POST", `${base}?conferenceDataVersion=1`, body);
    const id = typeof d.id === "string" ? d.id : "";
    const join = e.meet ? meetLink(d) : undefined;
    const w = CalendarEventWritten.safeParse(join ? { external_event_id: id, join_url: join } : { external_event_id: id });
    if (!w.success) throw new CalendarRefused("PROVIDER_ERROR", "Google's answer to the event was not readable.");
    return w.data;
  }

  async deleteEvent(conn: CalendarConn, calendarId: string, externalEventId: string): Promise<void> {
    try {
      await this.call(conn, "DELETE", `/calendar/v3/calendars/${enc(calendarId)}/events/${enc(externalEventId)}`);
    } catch (err) {
      if (err instanceof CalendarRefused && err.code === "NOT_FOUND") return; // already gone (404 or 410)
      throw err;
    }
  }

  async health(conn: CalendarConn): Promise<CalendarHealth> {
    try {
      await this.call(conn, "GET", "/calendar/v3/users/me/calendarList?maxResults=1");
      return "CONNECTED";
    } catch (e) {
      return e instanceof CalendarRefused && e.code === "REVOKED" ? "FAILED" : "DEGRADED";
    }
  }

  // ------------------------------------------------------------------------------------------------------- internals
  private refusal(e: unknown, grant: "CODE_USED" | "REVOKED"): CalendarRefused {
    if (e instanceof CalendarRefused) return e;
    if (e instanceof OAuthRefused && e.code === "INVALID_GRANT") return grant === "CODE_USED" ? new CalendarRefused("CODE_USED", "That sign-in was already used or has expired: start again.") : new CalendarRefused("REVOKED", "Google refused the connection: reconnect it.");
    if (e instanceof OAuthRefused && e.code === "TIMEOUT") return new CalendarRefused("TIMEOUT", "Google did not answer in time.");
    return new CalendarRefused("PROVIDER_ERROR", "Google could not be reached as expected.");
  }

  private async refresh(conn: CalendarConn, tokens: CalendarTokens): Promise<CalendarTokens> {
    const t = await refreshTokens(this.client, this.f, tokens.refresh_token, this.timeoutMs).catch((e) => { throw this.refusal(e, "REVOKED"); });
    const next: CalendarTokens = { access_token: t.accessToken, refresh_token: t.refreshToken ?? tokens.refresh_token, expires_at: new Date(this.now() + t.expiresInS * 1000).toISOString() };
    conn.tokens = next;
    await conn.onTokens?.(next);
    return next;
  }

  /** One call to the Calendar API as the person: refreshed first when the token is near its end, and once more on 401. */
  private async call(conn: CalendarConn, method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
    let tokens = conn.tokens;
    if (Date.parse(tokens.expires_at) - this.now() < REFRESH_EARLY_MS) tokens = await this.refresh(conn, tokens);
    let res = await this.send(method, path, tokens.access_token, body);
    if (res.status === 401) { tokens = await this.refresh(conn, tokens); res = await this.send(method, path, tokens.access_token, body); }
    if (res.status === 401) throw new CalendarRefused("REVOKED", "Google refused the connection: reconnect it.");
    if (res.status === 404 || res.status === 410) throw new CalendarRefused("NOT_FOUND", "That calendar or event is no longer there.");
    if (res.status < 200 || res.status >= 300) throw new CalendarRefused("PROVIDER_ERROR", `Google answered ${res.status}.`);
    if (res.status === 204 || method === "DELETE") return {};
    const d: unknown = await res.json().catch(() => null);
    if (!d || typeof d !== "object") throw new CalendarRefused("PROVIDER_ERROR", "Google's answer was not readable.");
    return d as Record<string, unknown>;
  }

  private async send(method: string, path: string, accessToken: string, body?: unknown) {
    try {
      return await this.f(`${this.api}${path}`, {
        method,
        headers: { authorization: `Bearer ${accessToken}`, accept: "application/json", ...(body === undefined ? {} : { "content-type": "application/json" }) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      throw new CalendarRefused("TIMEOUT", "Google did not answer in time.");
    }
  }
}

/** The Meet link of an event Google wrote: hangoutLink, else the conference's video entry point; https only. */
function meetLink(d: Record<string, unknown>): string | undefined {
  const points = (d.conferenceData as { entryPoints?: { entryPointType?: unknown; uri?: unknown }[] } | undefined)?.entryPoints;
  const uri = typeof d.hangoutLink === "string" ? d.hangoutLink : points?.find((p) => p.entryPointType === "video" && typeof p.uri === "string")?.uri;
  return typeof uri === "string" && /^https:\/\//.test(uri) ? uri : undefined;
}
