// FO-3s1: CalendarPort's fake, for the front office's tests before (and beside) the Google and Microsoft adapters. No
// network, no token is real. A test sets busy blocks per calendar, flips the forced-revoke switch (every later call is
// refused REVOKED and health reads FAILED) or the no-answer switch (TIMEOUT, DEGRADED), and reads the call log. The log
// holds the method and its non-secret arguments only: never a token or a code. Imports only the port.
import {
  BusyBlock, BusyQuery, CalendarAuthState, CalendarEventInput, CalendarRefused,
  type CalendarConn, type CalendarEventWritten, type CalendarGrant, type CalendarHealth, type CalendarInfo, type CalendarPort, type CalendarProvider,
} from "../calendar.port.ts";

export type CalendarFakeCall = { method: keyof CalendarPort; provider?: CalendarProvider; calendarId?: string; args?: Record<string, unknown> };

export type CalendarFake = CalendarPort & {
  readonly calls: CalendarFakeCall[];
  /** The busy blocks a calendar answers with (titles are dropped, as an adapter drops them). */
  setBusy(calendarId: string, blocks: { start: string; end: string; title?: string; free?: boolean }[]): void;
  setCalendars(calendars: CalendarInfo[]): void;
  /** Forced revoke: from now on every call is refused REVOKED and health reads FAILED (until `restore`). */
  revoke(): void;
  /** No answer: from now on every call is refused TIMEOUT and health reads DEGRADED (until `restore`). */
  stall(): void;
  restore(): void;
  /** The events written, by calendar and id. */
  events(): Map<string, CalendarEventInput & { calendarId: string; external_event_id: string }>;
};

/** A fake whose tokens look like `fake-access-<n>`; `exchange` accepts only a state `authUrl` gave, and each code once. */
export function fakeCalendar(opts: { provider?: CalendarProvider } = {}): CalendarFake {
  const calls: CalendarFakeCall[] = [];
  const busyBy = new Map<string, BusyBlock[]>();
  const events = new Map<string, CalendarEventInput & { calendarId: string; external_event_id: string }>();
  const states = new Map<string, CalendarAuthState & { provider: CalendarProvider }>();
  const usedCodes = new Set<string>();
  let calendars: CalendarInfo[] = [{ id: "primary", name: "Sample calendar", primary: true, can_write: true }];
  let mode: "ok" | "revoked" | "stalled" = "ok", n = 0;
  const gate = () => {
    if (mode === "revoked") throw new CalendarRefused("REVOKED", "The calendar refused the connection: reconnect it.");
    if (mode === "stalled") throw new CalendarRefused("TIMEOUT", "The calendar did not answer in time.");
  };
  const log = (c: CalendarFakeCall) => { calls.push(c); };
  const key = (cal: string, id: string) => `${cal}\u0000${id}`;

  return {
    calls,
    setBusy(calendarId, blocks) { busyBy.set(calendarId, blocks.filter((b) => !b.free).map((b) => BusyBlock.parse({ start: b.start, end: b.end }))); },
    setCalendars(list) { calendars = list.map((c) => ({ ...c })); },
    revoke() { mode = "revoked"; },
    stall() { mode = "stalled"; },
    restore() { mode = "ok"; },
    events: () => events,

    async authUrl(provider, state) {
      const s = CalendarAuthState.parse(state);
      log({ method: "authUrl", provider });
      const token = `fake-state-${++n}`;
      states.set(token, { ...s, provider });
      return { url: `https://calendar.invalid/consent?state=${encodeURIComponent(token)}` };
    },
    async exchange(code, state): Promise<CalendarGrant> {
      log({ method: "exchange" });
      const s = states.get(state);
      if (!s) throw new CalendarRefused("STATE_INVALID", "The sign-in link is not valid: start again.");
      if (usedCodes.has(code)) throw new CalendarRefused("CODE_USED", "That sign-in was already used: start again.");
      usedCodes.add(code);
      states.delete(state);
      gate();
      const id = ++n;
      return {
        provider: opts.provider ?? s.provider, firm_id: s.firm_id, staff_id: s.staff_id,
        tokens: { access_token: `fake-access-${id}`, refresh_token: `fake-refresh-${id}`, expires_at: new Date(Date.UTC(2030, 0, 1)).toISOString() },
        granted_scopes: ["fake.calendar.freebusy", "fake.calendar.list", "fake.calendar.events"],
      };
    },
    async listCalendars(conn: CalendarConn) {
      log({ method: "listCalendars", provider: conn.provider });
      gate();
      return calendars.map((c) => ({ ...c }));
    },
    async busy(conn, calendarIds, from, to) {
      log({ method: "busy", provider: conn.provider, args: { calendarIds: [...calendarIds], from, to } });
      BusyQuery.parse({ calendarIds, from, to });
      gate();
      const f = Date.parse(from), t = Date.parse(to);
      return calendarIds.flatMap((c) => busyBy.get(c) ?? []).filter((b) => Date.parse(b.end) > f && Date.parse(b.start) < t).map((b) => ({ start: b.start, end: b.end }));
    },
    async upsertEvent(conn, calendarId, event): Promise<CalendarEventWritten> {
      const e = CalendarEventInput.parse(event);
      log({ method: "upsertEvent", provider: conn.provider, calendarId, args: { booking_id: e.booking_id, sequence: e.sequence, patch: !!e.external_event_id } });
      gate();
      if (e.external_event_id && !events.has(key(calendarId, e.external_event_id))) throw new CalendarRefused("NOT_FOUND", "That event is no longer in the calendar.");
      const id = e.external_event_id ?? `fake-event-${++n}`;
      events.set(key(calendarId, id), { ...e, calendarId, external_event_id: id });
      return e.meet ? { external_event_id: id, join_url: `https://meet.invalid/${id}` } : { external_event_id: id };
    },
    async deleteEvent(conn, calendarId, externalEventId) {
      log({ method: "deleteEvent", provider: conn.provider, calendarId, args: { externalEventId } });
      gate();
      events.delete(key(calendarId, externalEventId));
    },
    async health(conn): Promise<CalendarHealth> {
      log({ method: "health", provider: conn.provider });
      return mode === "revoked" ? "FAILED" : mode === "stalled" ? "DEGRADED" : "CONNECTED";
    },
  };
}
