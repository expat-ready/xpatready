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
//          (withFirm), then 303 to /account/calendar?calendar=connected|not-connected|failed. An abandoned or refused
//          consent stores nothing.
// Nest's decorators in @ form: api/tsconfig.json compiles them for src/front-office/** (PF-4t).
import { Body, Controller, Delete, Get, HttpCode, HttpException, Inject, Injectable, Param, Post, Query, Req, Res } from "@nestjs/common";
import { z } from "zod";
import type { CalendarPort, CalendarProvider } from "../../../../ports/calendar.port.ts";
import { CalendarId } from "../../../../ports/calendar.port.ts";
import { OpenRead } from "../../core.ts";
import { firmScope, withFirm } from "../../platform/firm-scope.ts";
import { FIELD_ERROR_STATUS, parseInput } from "../../platform/http/input.ts";
import { AnyStaff, staffOf, type StaffContext } from "../../platform/identity/keys.ts";
import type { CalendarConnections, CalendarStatus } from "./connections.ts";

export const CALENDAR_SOURCE = Symbol.for("front-office.CalendarSource");
/** The server's calendar binding: the port, the connections over it, and the providers whose button is shown. */
export type CalendarSource = { port: CalendarPort | null; connections: CalendarConnections | null; providers: CalendarProvider[]; notReady: string | null };

type R = { platform?: StaffContext };
const WHO = "everyone's own calendar connection, no key (AG-4-59 rule 2, AG-4-40: every plan); the service reads and writes only the caller's row";
const problem = (status: number, slug: string, title: string, detail: string, extra: Record<string, unknown> = {}) =>
  new HttpException({ type: `https://expatready.local/problems/${slug}`, title, status, detail, ...extra }, status);
const notHere = () => problem(503, "calendar-not-available", "Not available", "Calendar connection is not available on this server yet.", { code: "CALENDAR_NOT_AVAILABLE" });

export const ChooseBody = z.strictObject({
  busyCalendarIds: z.array(CalendarId).max(100),
  bookingCalendarId: CalendarId.nullable(),
});
const Empty = z.strictObject({});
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

  async connectUrl(ctx: StaffContext, providerWord: string, body: unknown): Promise<{ url: string }> {
    parseInput(Empty, body ?? {});
    const { port, connections, providers } = this.s;
    const provider = PROVIDERS[providerWord];
    if (!port || !connections) throw notHere();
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

  /** The provider's return: never throws; the answer is where the browser goes next. */
  async callback(q: Record<string, unknown>): Promise<string> {
    const back = (w: "connected" | "not-connected" | "failed") => `/account/calendar?calendar=${w}`;
    const { port, connections } = this.s;
    const code = typeof q.code === "string" ? q.code : "", state = typeof q.state === "string" ? q.state : "";
    if (!port || !connections || q.error !== undefined || !code || !state || code.length > 2048 || state.length > 4096) return back("not-connected");
    try {
      const grant = await port.exchange(code, state);
      const firmId = firmScope(grant.firm_id).firmId;
      await withFirm(firmId, () => connections.connect(grant, `staff:${grant.staff_id}`));
      return back("connected");
    } catch {
      return back("failed");   // a forged, used or expired state, or a refused exchange: nothing stored
    }
  }
}

@Controller("api/front-office/me/calendar")
export class MyCalendarController {
  constructor(@Inject(MyCalendar) private readonly c: MyCalendar) {}
  @Get() @AnyStaff(WHO) read(@Req() r: R, @Query() q: Record<string, unknown>) { return this.c.view(staffOf(r), q); }
  @Post() @HttpCode(200) @AnyStaff(WHO) choose(@Req() r: R, @Body() body: unknown) { return this.c.choose(staffOf(r), body); }
  @Post("connect/:provider") @HttpCode(200) @AnyStaff(WHO) connect(@Req() r: R, @Param("provider") p: string, @Body() body: unknown) { return this.c.connectUrl(staffOf(r), p, body); }
  @Delete() @AnyStaff(WHO) disconnect(@Req() r: R, @Query() q: Record<string, unknown>) { return this.c.disconnect(staffOf(r), q); }
}

type Rs = { redirect(status: number, url: string): unknown; setHeader(k: string, v: string): unknown };
@Controller("api/public/calendar")
export class CalendarCallbackController {
  constructor(@Inject(MyCalendar) private readonly c: MyCalendar) {}
  @OpenRead("the calendar provider's return after a person's consent: the adapter's signed state names the person (FO-3s5, AG-4-40)")
  @Get("callback") async callback(@Query() q: Record<string, unknown>, @Res() res: Rs) {
    const to = await this.c.callback(q);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    return res.redirect(303, to);
  }
}
