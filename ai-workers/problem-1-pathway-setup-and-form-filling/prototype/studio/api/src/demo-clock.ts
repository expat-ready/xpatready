// CS-98s1a (R1.98, GJ7, QA-1072): the smallest clock fixture, so the LMIA advertising clock's days of waiting can be
// walked by screens on an isolated copy. A copy started with CLOCK_FIXTURE=on gives RECRUITMENT_CLOCK (the recruitment
// record's ClockPort, features/case-corporate.ts) a FakeClock that starts at the moment the server starts and moves only
// when told, and answers the demo-only POST /api/demo/clock {"advanceDays": n}. No database edit: the day the app reads moves.
//   * On only when all three hold: CLOCK_FIXTURE is exactly "on", PLATFORM_ENVIRONMENT is exactly "local" (the same
//     switch the off-local gates read, demo-off.ts and #7491's sign-in gate through GET /api/demo/status), and the port
//     is not :4400 (the shared demo never has a moved day). Otherwise the route answers a bare 404, as DEMO-OFF does.
//   * The app refuses to start with CLOCK_FIXTURE=on when PLATFORM_ENVIRONMENT is anything but local (test is staging,
//     production is production): one log line naming the two settings, never a value of any other (main.ts).
//   * Only the recruitment clock moves (Lead's smallest slice). A copy-wide fixture for every ClockPort is a later row.
//   * FIX-7659 (Lead 13): moving the day is a write, so POST first needs the request's person to hold the case duty
//     (need(actorOf(x-actor), "case"): 401 for no known person, 403 for one without it, such as the configuration
//     author), on top of the switch. It is the Studio's person header, as every /api/demo/* route uses: the core guard
//     refuses a staff bearer token on /api/demo/* as a link session (core.ts ConfigReadGuard), and that guard is left as
//     it is. Without the switch the route still answers a bare 404 first (Lead 11's line 1), thrown, never returned,
//     so nothing on the handler's path writes before the duty check.
import { Body, Controller, Get, Headers, HttpCode, HttpException, Post } from "@nestjs/common";
import { FakeClock, type ClockPort } from "../../ports/clock.ts";
import { actorOf, need } from "./core.ts";
import { ymdToday } from "./case-delivery/corporate/checks.ts";

type Env = Record<string, string | undefined>;
const DEMO_PORT = 4400;
const environmentOf = (env: Env) => (env.PLATFORM_ENVIRONMENT ?? "").trim();
const portOf = (env: Env) => Number(env.STUDIO_PORT ?? DEMO_PORT);

/** The flag as set, before any other rule: only the exact word "on" asks for the fixture. */
export const clockFixtureAsked = (env: Env = process.env) => (env.CLOCK_FIXTURE ?? "").trim() === "on";

/** True only on a local copy, off :4400, with CLOCK_FIXTURE=on. */
export function clockFixtureOn(env: Env = process.env): boolean {
  return clockFixtureAsked(env) && environmentOf(env) === "local" && portOf(env) !== DEMO_PORT;
}

/** The start-up refusal's one line, or null when the app may start. It names the settings, never a value but the
 *  environment's own word (and only when it is one of the three the loader knows). */
export function clockFixtureRefusal(env: Env = process.env): string | null {
  if (!clockFixtureAsked(env)) return null;
  const e = environmentOf(env);
  if (e === "local") return null;
  const said = e === "test" ? "test (staging)" : e === "production" ? "production" : e ? "not recognised" : "unset";
  return `The app cannot start: CLOCK_FIXTURE=on is a demo-only clock for a local copy, and PLATFORM_ENVIRONMENT is ${said}. Remove CLOCK_FIXTURE or run a local copy.`;
}

/** The one moved clock of this process (made on first use, at the moment the server starts its features). */
let fixture: FakeClock | null = null;
export function recruitmentClock(real: ClockPort, env: Env = process.env): ClockPort {
  if (!clockFixtureOn(env)) return real;
  fixture ??= new FakeClock(real.now());
  return fixture;
}

const gone = (): never => { throw new HttpException("", 404); };
/** The recruitment file's own day (CS-98c reads it with the same helper), so the clock's answer and the file agree (LR-138). */
const today = (c: ClockPort) => ymdToday(c.now());

@Controller("api/demo/clock")
export class DemoClockController {
  /** GET /api/demo/clock: the fixture's day, so a person or a journey can see where it stands. */
  @Get() read() {
    if (!clockFixtureOn() || !fixture) return gone();
    return { now: fixture.now().toISOString(), today: today(fixture) };
  }

  /** POST /api/demo/clock {"advanceDays": n}: moves the recruitment clock forward n whole days (1 to 366); never back. */
  @Post() @HttpCode(200)
  async advance(@Headers("x-actor") who: string | undefined, @Body() b: unknown) {
    if (!clockFixtureOn() || !fixture) throw new HttpException("", 404);   // off: the same bare 404 as GET
    need(actorOf(who), "case");   // FIX-7659: case staff only, before the body is read or the day moves
    const n = (b && typeof b === "object" && !Array.isArray(b) ? (b as Record<string, unknown>) : {}).advanceDays;
    const extra = b && typeof b === "object" && !Array.isArray(b) ? Object.keys(b).filter((k) => k !== "advanceDays") : [];
    if (extra.length) throw new HttpException({ title: "Check the details", detail: `Unknown field: ${extra[0].slice(0, 40)}. Send {"advanceDays": n}.`, code: "UNKNOWN_FIELD" }, 400);
    if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 366) throw new HttpException({ title: "Check the details", detail: "advanceDays is a whole number of days from 1 to 366 (the clock never goes back).", code: "INVALID", fields: { advanceDays: "A whole number from 1 to 366." } }, 400);
    const was = today(fixture);
    await fixture.advance({ days: n });
    console.log(JSON.stringify({ level: "info", msg: "demo clock advanced", advanceDays: n, from: was, to: today(fixture) }));
    return { now: fixture.now().toISOString(), today: today(fixture), advancedDays: n };
  }
}
