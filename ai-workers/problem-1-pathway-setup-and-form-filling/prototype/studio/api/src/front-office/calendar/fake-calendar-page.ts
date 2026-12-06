// FO-3s5 (R1.43, j_43): the copy's own stand-in for a calendar provider, so a lane copy can connect, see busy times
// block slots and see bookings appear, end to end on CalendarPort's fake (no network, no account, no key). Not a product
// screen: in test and production the consent page and the calendar are the provider's own (FO-3s2, Google).
//   * It exists only when PLATFORM_ENVIRONMENT is `local` and the fake calendar is bound (calendar/adapter.ts). The feature
//     registers it on `local` only; the start fails if it is registered anywhere else (`assertFakeCalendarPageAllowed`);
//     every request checks again (`local` and the fake bound), else the one 404.
//   * Consent (`/api/public/fake-calendar/consent?state=…`): "Allow (test account)" sends the browser to the app's own
//     callback with a fresh code and the same state (the fake's exchange checks both, once); "Cancel" sends it back
//     with error=access_denied, and nothing is stored.
//   * The test calendar (`/api/public/fake-calendar/calendar`): the copy's one test account, shared by every person who
//     connects on this copy. It lists its calendars, the busy times added here and the events the app wrote (title and
//     times only), and lets a tester add or clear a busy time, or make the provider refuse the connection (revoke) and
//     answer again (restore). Every value is Sample.
import { Controller, Get, HttpCode, Inject, Post, Query, Req, Res } from "@nestjs/common";
import { z } from "zod";
import { OpenRead } from "../../core.ts";
import { parseInput } from "../../platform/http/input.ts";
import type { CalendarFake } from "../../../../ports/fakes/calendar.fake.ts";
import { wallToUtc } from "../booking/slots.ts";

export const FAKE_CALENDAR_ROUTE = "api/public/fake-calendar";
export const FAKE_CALENDAR_SOURCE = Symbol.for("front-office.FakeCalendarSource");
export type FakeCalendarSource = () => { environment: string | undefined; fake: CalendarFake | null };

export function assertFakeCalendarPageAllowed(controllers: readonly unknown[], env: string | undefined) {
  if (controllers.includes(FakeCalendarPageController) && env !== "local") throw new Error(`FO-3s5: the copy's test calendar page is registered with PLATFORM_ENVIRONMENT=${env ?? "(unset)"}; it exists only in local`);
}

type Rs = { setHeader(name: string, value: string): unknown; status(code: number): unknown };
type Rq = AsyncIterable<Buffer | string> & { headers?: Record<string, string | string[] | undefined> };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const STATE = /^[A-Za-z0-9_.-]{1,200}$/;
/** PF-28: the stand-in consent page reads only `state` (any other field 422, named). */
const StateQuery = z.strictObject({ state: z.string().max(200).optional() });
const ZONE = "America/Toronto";   // Sample: the test calendar's own zone

function headers(res: Rs) {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
}
function page(title: string, body: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>`
    + `<style>body{font:16px/1.5 system-ui,sans-serif;max-width:44rem;margin:2rem auto;padding:0 1rem;color:#1a1a1a;background:#fff}`
    + `.note{background:#fff4d6;border:1px solid #c99a00;padding:.5rem .75rem;border-radius:4px}form{margin:0 0 .75rem 0}label{display:inline-block;margin:0 .75rem .5rem 0}`
    + `button{font:inherit;padding:.4rem 1.2rem;border-radius:4px;border:1px solid #0b4f8a;background:#0b5fa5;color:#fff;cursor:pointer}button.second{background:#fff;color:#0b4f8a}`
    + `input,select{font:inherit;padding:.25rem}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:.25rem .5rem;text-align:left}</style></head>`
    + `<body><main><h1>${esc(title)}</h1><p class="note">This page stands in for a calendar provider on a test copy. No real account is used.</p>${body}</main></body></html>`;
}
const gone = (res: Rs) => { headers(res); res.status(404); return page("Test calendar", `<p role="alert">This test page does not work on this copy.</p>`); };
const wall = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, dateStyle: "medium", timeStyle: "short" }).format(d);

/** A form body (application/x-www-form-urlencoded), at most 4 KB. */
async function formOf(req: Rq): Promise<URLSearchParams> {
  // Express's own urlencoded parser may have read the stream already: its fields, as text only.
  const parsed = (req as { body?: unknown }).body;
  if (parsed && typeof parsed === "object" && !Buffer.isBuffer(parsed)) {
    const out = new URLSearchParams();
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) if (typeof v === "string" && v.length <= 4096) out.set(k, v);
    return out;
  }
  let s = "";
  for await (const c of req) { s += typeof c === "string" ? c : c.toString("utf8"); if (s.length > 4096) return new URLSearchParams(); }
  return new URLSearchParams(s);
}

@Controller("api/public/fake-calendar")   // FAKE_CALENDAR_ROUTE, written out: QA-53 reads the path from the decorator
export class FakeCalendarPageController {
  private readonly blocks = new Map<string, { start: string; end: string }[]>();
  constructor(@Inject(FAKE_CALENDAR_SOURCE) private readonly source: FakeCalendarSource) { assertFakeCalendarPageAllowed([FakeCalendarPageController], source().environment); }

  private fake(): CalendarFake | null { const s = this.source(); return s.environment === "local" && s.fake ? s.fake : null; }

  @OpenRead("the copy's stand-in for a calendar provider's consent page, local only, the fake's state the key; writes nothing (FO-3s5)") @Get("consent") consent(@Query() q: unknown, @Res({ passthrough: true }) res: Rs) {
    const { state } = parseInput(StateQuery, q ?? {});
    if (!this.fake() || typeof state !== "string" || !STATE.test(state)) return gone(res);
    headers(res);
    const s = encodeURIComponent(state);
    return page("Test calendar sign-in", `<p>Expat Ready asks to see when you are busy (times only), list your calendars, and add your bookings to one of them.</p>`
      + `<form method="post" action="/${FAKE_CALENDAR_ROUTE}/consent/allow?state=${s}"><button type="submit">Allow (test account)</button></form>`
      + `<form method="post" action="/${FAKE_CALENDAR_ROUTE}/consent/cancel?state=${s}"><button type="submit" class="second">Cancel</button></form>`);
  }

  @Post("consent/allow") @HttpCode(303)
  allow(@Query() q: unknown, @Res({ passthrough: true }) res: Rs) {
    const { state } = parseInput(StateQuery, q ?? {});
    if (!this.fake() || typeof state !== "string" || !STATE.test(state)) return gone(res);
    const code = `fake-code-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    res.setHeader("Location", `/api/public/calendar/callback?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`);
    headers(res);
    return page("Test calendar sign-in", `<p role="status">Done.</p>`);
  }

  @Post("consent/cancel") @HttpCode(303)
  cancel(@Query() q: unknown, @Res({ passthrough: true }) res: Rs) {
    const { state } = parseInput(StateQuery, q ?? {});
    if (!this.fake() || typeof state !== "string" || !STATE.test(state)) return gone(res);
    res.setHeader("Location", `/api/public/calendar/callback?error=access_denied&state=${encodeURIComponent(state)}`);
    headers(res);
    return page("Test calendar sign-in", `<p role="status">Cancelled.</p>`);
  }

  @OpenRead("the copy's test calendar: its calendars, the busy times added on it and the events the app wrote, local only; writes nothing (FO-3s5)") @Get("calendar") async calendar(@Res({ passthrough: true }) res: Rs) {
    const f = this.fake();
    if (!f) return gone(res);
    headers(res);
    const cals = await f.listCalendars({ provider: "GOOGLE", tokens: { access_token: "page", refresh_token: "page", expires_at: new Date(Date.UTC(2030, 0, 1)).toISOString() } }).catch(() => []);
    const busy = [...this.blocks].flatMap(([cal, bs]) => bs.map((b) => `<tr data-busy><td>${esc(cals.find((c) => c.id === cal)?.name ?? cal)}</td><td>${esc(wall(new Date(b.start)))}</td><td>${esc(wall(new Date(b.end)))}</td></tr>`));
    const events = [...f.events().values()].sort((a, b) => a.start.localeCompare(b.start)).map((e) => `<tr data-event><td>${esc(e.title)}</td><td>${esc(wall(new Date(e.start)))}</td><td>${esc(wall(new Date(e.end)))}</td><td>${esc(cals.find((c) => c.id === e.calendarId)?.name ?? e.calendarId)}</td></tr>`);
    const opts = cals.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("");
    return page("Test calendar", `<p>Times in ${ZONE.replace("_", " ")}.</p>`
      + `<h2>Busy times</h2>${busy.length ? `<table><thead><tr><th>Calendar</th><th>From</th><th>To</th></tr></thead><tbody>${busy.join("")}</tbody></table>` : `<p data-no-busy>No busy times.</p>`}`
      + `<form method="post" action="/${FAKE_CALENDAR_ROUTE}/calendar/busy"><label>Calendar <select name="calendar">${opts}</select></label><label>Date <input name="date" type="date" required></label>`
      + `<label>From <input name="from" type="time" required></label><label>To <input name="to" type="time" required></label><button type="submit">Add busy time</button></form>`
      + `<form method="post" action="/${FAKE_CALENDAR_ROUTE}/calendar/clear"><button type="submit" class="second">Clear busy times</button></form>`
      + `<h2>Events added by Expat Ready</h2>${events.length ? `<table><thead><tr><th>Title</th><th>From</th><th>To</th><th>Calendar</th></tr></thead><tbody>${events.join("")}</tbody></table>` : `<p data-no-events>No events.</p>`}`
      + `<h2>Connection</h2><form method="post" action="/${FAKE_CALENDAR_ROUTE}/calendar/revoke"><button type="submit" class="second">Refuse the connection (test)</button></form>`
      + `<form method="post" action="/${FAKE_CALENDAR_ROUTE}/calendar/restore"><button type="submit" class="second">Answer again (test)</button></form>`);
  }

  @Post("calendar/busy") @HttpCode(303)
  async addBusy(@Req() req: Rq, @Res({ passthrough: true }) res: Rs) {
    const f = this.fake();
    if (!f) return gone(res);
    const q = await formOf(req), cal = q.get("calendar") ?? "", d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(q.get("date") ?? ""), t1 = /^(\d{2}):(\d{2})$/.exec(q.get("from") ?? ""), t2 = /^(\d{2}):(\d{2})$/.exec(q.get("to") ?? "");
    // Break m6 (round 1): a real date and a real time only (no 31 February, no 25:00).
    const realDay = !!d && +d[1] >= 2000 && new Date(Date.UTC(+d[1], +d[2] - 1, +d[3])).getUTCDate() === +d[3] && +d[2] >= 1 && +d[2] <= 12;
    const at = (t: RegExpExecArray) => (d && realDay && +t[1] < 24 && +t[2] < 60 ? wallToUtc(+d[1], +d[2], +d[3], +t[1] * 60 + +t[2], ZONE) : null);
    const s = t1 ? at(t1) : null, e = t2 ? at(t2) : null;
    if (!/^[!-~]{1,200}$/.test(cal) || !s || !e || e <= s) { headers(res); res.status(422); return page("Test calendar", `<p role="alert">Give a calendar, a date and a time range (end after start). <a href="/${FAKE_CALENDAR_ROUTE}/calendar">Back</a></p>`); }
    const list = [...(this.blocks.get(cal) ?? []), { start: s.toISOString(), end: e.toISOString() }];
    this.blocks.set(cal, list);
    f.setBusy(cal, list);
    res.setHeader("Location", `/${FAKE_CALENDAR_ROUTE}/calendar`);
    headers(res);
    return page("Test calendar", `<p role="status">Added.</p>`);
  }

  @Post("calendar/clear") @HttpCode(303)
  clear(@Res({ passthrough: true }) res: Rs) { return this.act(res, (f) => { for (const c of this.blocks.keys()) f.setBusy(c, []); this.blocks.clear(); }); }
  @Post("calendar/revoke") @HttpCode(303)
  revoke(@Res({ passthrough: true }) res: Rs) { return this.act(res, (f) => f.revoke()); }
  @Post("calendar/restore") @HttpCode(303)
  restore(@Res({ passthrough: true }) res: Rs) { return this.act(res, (f) => f.restore()); }

  private act(res: Rs, fn: (f: CalendarFake) => void) {
    const f = this.fake();
    if (!f) return gone(res);
    fn(f);
    res.setHeader("Location", `/${FAKE_CALENDAR_ROUTE}/calendar`);
    headers(res);
    return page("Test calendar", `<p role="status">Done.</p>`);
  }
}
