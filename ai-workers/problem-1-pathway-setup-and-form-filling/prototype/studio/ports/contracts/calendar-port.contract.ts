// FO-3s2 (P-606 (8)): CalendarPort's contract (ports/calendar.port.ts), run by the fake (ports/fakes/calendar.fake.ts,
// tests/check_fo3s1_calendar_schema.ts) and by the Google adapter against recorded Google answers
// (api/src/front-office/calendar/google.adapter.ts, tests/check_fo3s2_google_adapter.ts). The port file's promises: a
// state the adapter did not give and a code used twice are refused; busy over the ticked calendars gives times only, and
// a free event does not block; an event is written, patched and deleted on the calendar named, with its SEQUENCE; a
// join link only when a meeting was chosen; revoked → REVOKED and health FAILED; no answer → TIMEOUT and DEGRADED.
import { defineContract, expect, expectRefused } from "./contract.ts";
import { CalendarRefused, type CalendarConn, type CalendarEventInput, type CalendarPort } from "../calendar.port.ts";

/** What the contract drives: the port, and the provider's side as a test sets it. */
export type CalendarHarness = {
  port: CalendarPort;
  /** The provider's consent step: the code it would send back with the state in `url`. */
  consent(url: string): Promise<{ code: string; state: string }>;
  /** Blocks the provider holds on a calendar; a block marked free is a "show me as available" event. */
  setBusy(calendarId: string, blocks: { start: string; end: string; title?: string; free?: boolean }[]): void;
  /** The events the provider holds now, by calendar. */
  held(): { calendarId: string; id: string; sequence: number; title: string }[];
  revoke(): void;
  stall(): void;
  restore(): void;
};
export type CalendarHarnessMaker = () => Promise<CalendarHarness> | CalendarHarness;

const FIRM = "0c0c0c0c-0000-4000-8000-00000000f3a1", STAFF = "0c0c0c0c-0000-4000-8000-00000000f3b2";
const code = (c: string) => (e: unknown) => e instanceof CalendarRefused && e.code === c;
const event = (over: Partial<CalendarEventInput> = {}): CalendarEventInput => ({
  booking_id: "0c0c0c0c-0000-4000-8000-00000000f3c3", title: "Free consultation — Client B (Sample)", start: "2027-01-05T15:00:00.000Z", end: "2027-01-05T15:30:00.000Z",
  time_zone: "America/Toronto", sequence: 0, open_url: "https://app.example/front-office/bookings/sample", meet: false, ...over,
});
async function connect(h: CalendarHarness): Promise<CalendarConn> {
  const { url } = await h.port.authUrl("GOOGLE", { firm_id: FIRM, staff_id: STAFF });
  const c = await h.consent(url);
  const grant = await h.port.exchange(c.code, c.state);
  expect(grant.firm_id === FIRM && grant.staff_id === STAFF, "the grant names the person the state named", grant.staff_id);
  return { provider: grant.provider, tokens: grant.tokens };
}

export const calendarPortContract = defineContract("CalendarPort", (make: CalendarHarnessMaker) => [
  {
    name: "a state the adapter did not give is refused STATE_INVALID; its own state connects the person it named",
    async run() {
      const h = await make();
      const { url } = await h.port.authUrl("GOOGLE", { firm_id: FIRM, staff_id: STAFF });
      const c = await h.consent(url);
      await expectRefused(() => h.port.exchange(c.code, `${c.state}x`), "an edited state", code("STATE_INVALID"));
      await expectRefused(() => h.port.exchange(c.code, "forged"), "a forged state", code("STATE_INVALID"));
      await connect(h);
    },
  },
  {
    name: "a code (and its state) used once is refused",
    async run() {
      const h = await make();
      const { url } = await h.port.authUrl("GOOGLE", { firm_id: FIRM, staff_id: STAFF });
      const c = await h.consent(url);
      await h.port.exchange(c.code, c.state);
      await expectRefused(() => h.port.exchange(c.code, c.state), "the same code and state again", (e) => code("CODE_USED")(e) || code("STATE_INVALID")(e));
      const { url: url2 } = await h.port.authUrl("GOOGLE", { firm_id: FIRM, staff_id: STAFF });
      const c2 = await h.consent(url2);
      await expectRefused(() => h.port.exchange(c.code, c2.state), "the used code with a fresh state", code("CODE_USED"));
    },
  },
  {
    name: "busy over two ticked calendars returns both blocks, start and end only; a free event does not block",
    async run() {
      const h = await make(), conn = await connect(h);
      h.setBusy("primary", [{ start: "2027-01-05T14:00:00Z", end: "2027-01-05T15:00:00Z", title: "Sample private title" }, { start: "2027-01-05T00:00:00Z", end: "2027-01-06T00:00:00Z", title: "All day, free", free: true }]);
      h.setBusy("team@group.calendar.example", [{ start: "2027-01-05T18:00:00Z", end: "2027-01-05T19:00:00Z", title: "Another title" }]);
      const b = await h.port.busy(conn, ["primary", "team@group.calendar.example"], "2027-01-05T00:00:00Z", "2027-01-06T00:00:00Z");
      expect(b.length === 2, "two blocks (the free one does not block)", b);
      expect(b.every((x) => Object.keys(x).sort().join() === "end,start"), "start and end only", b);
      expect(!JSON.stringify(b).includes("title") && !JSON.stringify(b).includes("Sample private"), "no title", b);
    },
  },
  {
    name: "insert, patch and delete hit the calendar named with the SEQUENCE kept; a second delete is not an error",
    async run() {
      const h = await make(), conn = await connect(h);
      const w = await h.port.upsertEvent(conn, "bookings@group.calendar.example", event());
      const held = h.held();
      expect(held.length === 1 && held[0]!.calendarId === "bookings@group.calendar.example" && held[0]!.id === w.external_event_id && held[0]!.sequence === 0, "inserted on the booking calendar", held);
      const p = await h.port.upsertEvent(conn, "bookings@group.calendar.example", event({ external_event_id: w.external_event_id, sequence: 1, start: "2027-01-05T16:00:00.000Z", end: "2027-01-05T16:30:00.000Z" }));
      const after = h.held();
      expect(p.external_event_id === w.external_event_id && after.length === 1 && after[0]!.sequence === 1, "patched in place, SEQUENCE 1", after);
      await h.port.deleteEvent(conn, "bookings@group.calendar.example", w.external_event_id);
      expect(h.held().length === 0, "deleted", h.held());
      await h.port.deleteEvent(conn, "bookings@group.calendar.example", w.external_event_id);
    },
  },
  {
    name: "a join link is returned only when a meeting was chosen",
    async run() {
      const h = await make(), conn = await connect(h);
      const without = await h.port.upsertEvent(conn, "primary", event());
      const withMeet = await h.port.upsertEvent(conn, "primary", event({ booking_id: "0c0c0c0c-0000-4000-8000-00000000f3c4", meet: true }));
      expect(without.join_url === undefined, "no link when not chosen", without);
      expect(typeof withMeet.join_url === "string" && withMeet.join_url.startsWith("https://"), "an https link when chosen", withMeet);
    },
  },
  {
    name: "revoked: every call is refused REVOKED and health reads FAILED",
    async run() {
      const h = await make(), conn = await connect(h);
      h.revoke();
      await expectRefused(() => h.port.busy(conn, ["primary"], "2027-01-05T00:00:00Z", "2027-01-06T00:00:00Z"), "busy", code("REVOKED"));
      await expectRefused(() => h.port.upsertEvent(conn, "primary", event()), "an event", code("REVOKED"));
      expect((await h.port.health(conn)) === "FAILED", "health FAILED");
    },
  },
  {
    name: "no answer: TIMEOUT and health reads DEGRADED; back to CONNECTED once it answers",
    async run() {
      const h = await make(), conn = await connect(h);
      h.stall();
      await expectRefused(() => h.port.listCalendars(conn), "the calendar list", code("TIMEOUT"));
      expect((await h.port.health(conn)) === "DEGRADED", "health DEGRADED");
      h.restore();
      expect((await h.port.health(conn)) === "CONNECTED", "health CONNECTED again");
    },
  },
]);
