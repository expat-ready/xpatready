// FO-3s5 (R1.43; AG-4-40, AG-4-56, AG-4-59, AG-4-43, AG-16-71): My account → Calendar, the caller's OWN connection only.
// Every staff route declares AnyStaff (no key: everyone's own calendar, every plan, AG-4-59); no route takes another
// person's id, so another person's connection (the Owner's included) is never reached: a body or query naming one is
// refused (422, the strict schema) and a path naming one is the router's 404.
//   GET    /api/front-office/me/calendar                     status, the person's calendars to tick, the booking calendar
//   POST   /api/front-office/me/calendar                     { busyCalendarIds, bookingCalendarId } (the person's choices)
//   POST   /api/front-office/me/calendar/connect/:provider   { url } of the provider's consent page (google; microsoft hidden)
//   DELETE /api/front-office/me/calendar                     disconnect: the tokens are deleted
//   GET    /api/public/calendar/callback?code&state[&error]  where the provider sends the browser back (no staff token
//          travels with it): the adapter's signed state names the firm and person; the grant is stored as that firm
//          (withFirm), then 303 to /account/calendar?calendar=connected|not-connected|failed|partial (partial: a
//          permission unticked on the provider's page, FO-3s6). An abandoned or refused
//          consent stores nothing. Break M1 (round 1): the state is tied to the browser that started the sign-in: connect
//          sets a 10-minute HttpOnly cookie holding a keyed hash of it (path /api/public/calendar, SameSite=Lax), and the callback refuses
//          a state its cookie does not match, so a person who opens someone else's consent link attaches nothing to them.
// Nest's decorators in @ form: api/tsconfig.json compiles them for src/front-office/** (PF-4t).
import { createHmac, timingSafeEqual } from "node:crypto";
import { Body, Controller, Delete, Get, HttpCode, HttpException, Inject, Injectable, Param, Post, Query, Req, Res } from "@nestjs/common";
import { z } from "zod";
import type { CalendarPort, CalendarProvider } from "../../../../ports/calendar.port.ts";
import { CalendarId, CalendarRefused } from "../../../../ports/calendar.port.ts";
import { OpenRead } from "../../core.ts";
import { firmScope, withFirm } from "../../platform/firm-scope.ts";
import { FIELD_ERROR_STATUS, parseInput } from "../../platform/http/input.ts";
import { AnyStaff, staffOf, type StaffContext } from "../../platform/identity/keys.ts";
import type { CalendarConnections, CalendarStatus } from "./connections.ts";

export const CALENDAR_SOURCE = Symbol.for("front-office.CalendarSource");
/** The server's calendar binding: the port, the connections over it, and the providers whose button is shown. */
export type CalendarSource = { port: CalendarPort | null; connections: CalendarConnections | null; providers: CalendarProvider[]; notReady: string | null; signinKey: Buffer | null };

type R = { platform?: StaffContext; headers?: Record<string, string | string[] | undefined>; secure?: boolean };
type Rs = { redirect(status: number, url: string): unknown; setHeader(k: string, v: string | string[]): unknown };
export const SIGNIN_COOKIE = "xr_calendar_signin";
const COOKIE_PATH = "/api/public/calendar", COOKIE_MAX_AGE = 600;
const httpsOf = (r: R) => r.secure === true || String(r.headers?.["x-forwarded-proto"] ?? "").split(",")[0].trim() === "https";
const cookie = (value: string, maxAge: number, https: boolean) => `${SIGNIN_COOKIE}=${encodeURIComponent(value)}; Path=${COOKIE_PATH}; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${https ? "; Secure" : ""}`;
/** The sign-in cookie's value from a Cookie header, or "". */
export function signinCookieOf(header: unknown): string {
  for (const part of String(Array.isArray(header) ? header.join(";") : (header ?? "")).split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === SIGNIN_COOKIE) { try { return decodeURIComponent(part.slice(i + 1).trim()); } catch { return ""; } }
  }
  return "";
}
/** Break r2 N1: the cookie holds a keyed hash of the state, never the state itself, so knowing a state (a consent link
 *  seen, a guessed test state) does not let anyone make the cookie. The key is the binding's (adapter.ts signinKeyOf:
 *  from the key ring, the same in every task; fresh review I2); with none, no mark matches and nothing is stored. */
export const signinMark = (key: Buffer | null, state: string) => (key ? createHmac("sha256", key).update(state).digest("base64url") : "");
const sameText = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && x.length > 0 && timingSafeEqual(x, y); };
const WHO = "everyone's own calendar connection, no key (AG-4-59 rule 2, AG-4-40: every plan); the service reads and writes only the caller's row";
const problem = (status: number, slug: string, title: string, detail: string, extra: Record<string, unknown> = {}) =>
  new HttpException({ type: `https://expatready.local/problems/${slug}`, title, status, detail, ...extra }, status);
const notHere = () => problem(503, "calendar-not-available", "Not available", "Calendar connection is not available on this server yet.", { code: "CALENDAR_NOT_AVAILABLE" });

export const ChooseBody = z.strictObject({
  busyCalendarIds: z.array(CalendarId).max(100),
  bookingCalendarId: CalendarId.nullable(),
});
const Empty = z.strictObject({});
/** PF-28: the provider's return. Its own words (OAuth 2.0 §4.1.2, §4.1.2.1) and the extras Google and Microsoft add;
 *  any other field is refused by name (422), never read. */
const ret = z.string().max(4096).optional();
export const CallbackQuery = z.strictObject({ code: ret, state: ret, error: ret, error_description: ret, error_uri: ret, scope: ret, authuser: ret, prompt: ret, hd: ret, iss: ret, session_state: ret, client_info: ret, error_subcode: ret });
const PROVIDERS: Record<string, CalendarProvider> = { google: "GOOGLE", microsoft: "MICROSOFT" };

export type MyCalendarView = CalendarStatus & { providers: CalendarProvider[]; available: boolean };

@Injectable()
export class MyCalendar {
  constructor(@Inject(CALENDAR_SOURCE) private readonly src: () => CalendarSource) {}
  private get s() { return this.src(); }

  async view(ctx: StaffContext, query: unknown): Promise<MyCalendarView> {
    parseInput(Empty, query ?? {});
    const { connections, providers } = this.s;
    if (!connections) return { connected: false, provider: null, status: null, calendars: null, busyCalendarIds: [], bookingCalendarId: null, calendarsUnavailable: false, providers: [], available: false };
    return { ...(await connections.status(ctx.firmId, ctx.staffId)), providers, available: true };
  }

  async choose(ctx: StaffContext, body: unknown): Promise<MyCalendarView> {
    const b = parseInput(ChooseBody, body);
    const { connections } = this.s;
    if (!connections) throw notHere();
    const r = await connections.choose(ctx.firmId, ctx.staffId, b, `staff:${ctx.staffId}`);
    if (r) throw problem(FIELD_ERROR_STATUS, "calendar-not-saved", "Not saved", `${r.refused} Nothing was saved.`, { code: "INVALID", fields: { [r.field]: r.refused } });
    return this.view(ctx, {});
  }

  /** The sign-in cookie's value for a state ("" with no key). */
  mark(state: string): string { return signinMark(this.s.signinKey, state); }

  async connectUrl(ctx: StaffContext, providerWord: string, body: unknown): Promise<{ url: string }> {
    parseInput(Empty, body ?? {});
    const { port, connections, providers } = this.s;
    const provider = PROVIDERS[providerWord];
    if (!port || !connections || !this.s.signinKey) throw notHere();
    if (!provider || !providers.includes(provider)) throw problem(404, "not-found", "Not found", "This page is not available.");
    return port.authUrl(provider, { firm_id: ctx.firmId, staff_id: ctx.staffId });
  }

  async disconnect(ctx: StaffContext, query: unknown): Promise<MyCalendarView> {
    parseInput(Empty, query ?? {});
    const { connections } = this.s;
    if (!connections) throw notHere();
    await connections.disconnect(connections.d.db, ctx.firmId, ctx.staffId, `staff:${ctx.staffId}`);
    return this.view(ctx, {});
  }

  /** The provider's return: a field outside CallbackQuery is refused 422 by name (PF-28; nothing stored, the cookie kept);
   *  otherwise it never throws, and the answer is where the browser goes next. `bound` is the state the sign-in
   *  cookie holds (the browser that started it). */
  async callback(query: unknown, bound = ""): Promise<string> {
    const q = parseInput(CallbackQuery, query ?? {});
    const back = (w: "connected" | "not-connected" | "failed" | "partial" | "no-permission", missing: readonly string[] = []) =>
      `/account/calendar?calendar=${w}${missing.length ? `&missing=${missing.join(",")}` : ""}`;
    const { port, connections } = this.s;
    const code = typeof q.code === "string" ? q.code : "", state = typeof q.state === "string" ? q.state : "";
    // CONNECT-PARTIAL-GRANT: Google's granular consent with no box ticked, and its Cancel, both answer access_denied:
    // the page says to tick every box, with Try again (nothing stored either way).
    if (port && connections && q.error === "access_denied") return back("no-permission");
    if (!port || !connections || q.error !== undefined || !code || !state || code.length > 2048 || state.length > 4096) return back("not-connected");
    if (!sameText(signinMark(this.s.signinKey, state), bound)) return back("failed");   // not the browser that started this sign-in: nothing stored
    try {
      const grant = await port.exchange(code, state);
      const firmId = firmScope(grant.firm_id).firmId;
      await withFirm(firmId, () => connections.connect(grant, `staff:${grant.staff_id}`));
      return back("connected");
    } catch (e) {
      // FO-3s6 BR-4: a permission unticked on the provider's page is named (connect again, every permission allowed); nothing stored.
      if (e instanceof CalendarRefused && e.code === "SCOPES_MISSING") return back("partial", e.missing.filter((w) => /^[a-z]{1,20}$/.test(w)));
      return back("failed");   // a forged, used or expired state, or a refused exchange: nothing stored
    }
  }
}

@Controller("api/front-office/me/calendar")
export class MyCalendarController {
  constructor(@Inject(MyCalendar) private readonly c: MyCalendar) {}
  @Get() @AnyStaff(WHO) read(@Req() r: R, @Query() q: Record<string, unknown>) { return this.c.view(staffOf(r), q); }
  @Post() @HttpCode(200) @AnyStaff(WHO) choose(@Req() r: R, @Body() body: unknown) { return this.c.choose(staffOf(r), body); }
  @Post("connect/:provider") @HttpCode(200) @AnyStaff(WHO) async connect(@Req() r: R, @Param("provider") p: string, @Body() body: unknown, @Res({ passthrough: true }) res: Rs) {
    const out = await this.c.connectUrl(staffOf(r), p, body);
    let state: string;
    try { state = new URL(out.url).searchParams.get("state") ?? ""; } catch { state = ""; }
    if (state) res.setHeader("Set-Cookie", cookie(this.c.mark(state), COOKIE_MAX_AGE, httpsOf(r)));
    return out;
  }
  @Delete() @AnyStaff(WHO) disconnect(@Req() r: R, @Query() q: Record<string, unknown>) { return this.c.disconnect(staffOf(r), q); }
}

@Controller("api/public/calendar")
export class CalendarCallbackController {
  constructor(@Inject(MyCalendar) private readonly c: MyCalendar) {}
  @OpenRead("the calendar provider's return after a person's consent: the adapter's signed state names the person (FO-3s5, AG-4-40)") @Get("callback") async callback(@Req() r: R, @Query() q: Record<string, unknown>, @Res() res: Rs) {
    const bound = signinCookieOf(r.headers?.cookie);
    const to = await this.c.callback(q, bound);
    // One use, but only by its own return (review r2 N1): a refused return (another tab's, a replay) leaves the
    // cookie, so the sign-in that set it can still finish.
    if (typeof q.state === "string" && sameText(this.c.mark(q.state), bound)) res.setHeader("Set-Cookie", cookie("", 0, httpsOf(r)));
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    return res.redirect(303, to);
  }
}
