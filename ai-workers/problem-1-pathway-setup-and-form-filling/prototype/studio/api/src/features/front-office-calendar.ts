// FO-3s4, FO-3s5 and FO-3s6 (R1.43 two-way calendar sync): the calendar binding (calendar/adapter.ts: the fake and its
// stand-in pages on `local` only; the Google adapter, FO-3s2, off local when the client pair, ring and https address are
// set), the one CalendarConnections the booking ports use (front-office-booking.ts injects CALENDAR_CONNECTIONS), My account → Calendar's routes and the provider's callback,
// the health check on PF-14's runner, and the calendar-connection home item's labeller. With no adapter bound, the
// connections are null: booking uses Expat Ready's hours only and the screen says the calendar is not available.
import { Inject, Injectable, Optional, type OnModuleInit } from "@nestjs/common";
import type { JobPort } from "../../../ports/jobs.ts";
import type { MailPort } from "../../../ports/mail.ts";
import { systemClock } from "../../../ports/clock.ts";
import type { NotificationPort } from "../../../ports/notifications.ts";
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { makeCalendarBinding, type CalendarBinding } from "../front-office/calendar/adapter.ts";
import { CalendarConnections } from "../front-office/calendar/connections.ts";
import { assertFakeCalendarPageAllowed, FAKE_CALENDAR_SOURCE, FakeCalendarPageController } from "../front-office/calendar/fake-calendar-page.ts";
import { CalendarHealthCheck } from "../front-office/calendar/health.job.ts";
import { CalendarNotificationLabels } from "../front-office/calendar/notification-labels.ts";
import { CALENDAR_SOURCE, CalendarCallbackController, MyCalendar, MyCalendarController } from "../front-office/calendar/routes.ts";
import { auditEvent } from "../platform/audit/audit-event.ts";
import { ConfigRefused, platformConfig } from "../platform/config/settings.ts";
import { PlatformJobs } from "../platform/jobs/platform-jobs.ts";
import { NOTIFICATION_PORT as NOTES } from "../platform/notifications/store.ts";
import { MESSAGES_MAIL } from "./platform-messages.ts";

export const CALENDAR_CONNECTIONS = Symbol.for("front-office.CalendarConnections");
const appUrl = () => process.env.STUDIO_PUBLIC_URL ?? `http://localhost:${process.env.STUDIO_PORT ?? 4400}`;
function loadedEnvironment(): string | undefined {
  try { return platformConfig().environment; }
  catch (e) { if (e instanceof ConfigRefused && e.environment === "unset") return undefined; throw e; }
}
let made: CalendarBinding | null = null;
/** The server's one binding (made once). */
export function calendarBinding(): CalendarBinding {
  if (made) return made;
  let ring: ReturnType<typeof platformConfig>["secretBox"], google: ReturnType<typeof platformConfig>["google"] | null;
  try { ({ secretBox: ring, google } = platformConfig()); } catch { ring = null; google = null; }
  // FO-3s6: Google's client pair is handed over; the binding uses it off local only (with the ring and an https address).
  return (made = makeCalendarBinding({ environment: loadedEnvironment(), ring, appUrl: appUrl(), google }));
}

/** Registers the health check on PF-14's runner, once per runner, when a calendar is bound. */
const registered = new WeakSet<JobPort>();
@Injectable()
export class CalendarHealthJobs implements OnModuleInit {
  constructor(@Inject(Db) private readonly db: Db, @Optional() @Inject(PlatformJobs) private readonly jobs?: JobPort, @Optional() @Inject(CALENDAR_CONNECTIONS) private readonly connections?: CalendarConnections | null,
    @Optional() @Inject(MESSAGES_MAIL) private readonly mail?: MailPort, @Optional() @Inject(NOTES) private readonly notes?: NotificationPort<never>) {}
  async onModuleInit() {
    if (!this.jobs || !this.connections || registered.has(this.jobs)) return;
    registered.add(this.jobs);
    await new CalendarHealthCheck({ db: this.db, connections: this.connections, clock: systemClock, audit: auditEvent, mail: this.mail ?? null, notifications: this.notes ?? null, appUrl: calendarBinding().origin ?? appUrl() }).register(this.jobs);
  }
}

export function calendarFeatureFor(env: string | undefined) {
  const local = env === "local";
  const feature = {
    controllers: [MyCalendarController, CalendarCallbackController, ...(local ? [FakeCalendarPageController] : [])],
    providers: [
      { provide: CALENDAR_CONNECTIONS, useFactory: (db: Db) => {
        const b = calendarBinding();
        return b.port && b.box ? new CalendarConnections({ db, calendar: b.port, box: b.box, clock: systemClock, audit: auditEvent }) : null;
      }, inject: [Db] },
      { provide: CALENDAR_SOURCE, useFactory: (c: CalendarConnections | null) => () => { const b = calendarBinding(); return { port: b.port, connections: c, providers: c ? b.providers : [], notReady: b.notReady, signinKey: b.signinKey }; }, inject: [CALENDAR_CONNECTIONS] },
      { provide: FAKE_CALENDAR_SOURCE, useValue: () => ({ environment: env, fake: calendarBinding().fake }) },
      MyCalendar, CalendarHealthJobs, CalendarNotificationLabels,
    ],
  } satisfies Feature;
  assertFakeCalendarPageAllowed(feature.controllers, env);
  return feature;
}

export default calendarFeatureFor(loadedEnvironment());
