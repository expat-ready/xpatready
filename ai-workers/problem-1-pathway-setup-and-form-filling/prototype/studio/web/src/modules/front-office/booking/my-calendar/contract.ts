// FO-3s5 (R1.43; AG-4-40, AG-4-56, AG-4-59, AG-4-43; concept screens/fo-3-booking §5 "My account and Settings", board
// design/settings.html #c1): the shapes and words of My account → Calendar. The server (api/src/front-office/calendar/
// routes.ts) owns every rule; this file only reads its answer and repeats the concept's words, so a test reads it in
// Node. No imports but zod.
import { z } from "zod";

export const PROVIDERS = ["GOOGLE", "MICROSOFT"] as const;
export const CalendarInfo = z.object({ id: z.string(), name: z.string(), primary: z.boolean(), can_write: z.boolean() });
export const MyCalendarView = z.object({
  available: z.boolean(),
  providers: z.array(z.enum(PROVIDERS)),
  connected: z.boolean(),
  provider: z.enum(PROVIDERS).nullable(),
  status: z.enum(["CONNECTED", "NEEDS_RECONNECTING"]).nullable(),
  calendars: z.array(CalendarInfo).nullable(),
  busyCalendarIds: z.array(z.string()),
  bookingCalendarId: z.string().nullable(),
  calendarsUnavailable: z.boolean(),
});
export type MyCalendarView = z.infer<typeof MyCalendarView>;
export const ConnectAnswer = z.object({ url: z.string().url() });

export const PROVIDER_WORDS: Record<(typeof PROVIDERS)[number], string> = { GOOGLE: "Google", MICROSOFT: "Microsoft" };
export const PATH: Record<(typeof PROVIDERS)[number], string> = { GOOGLE: "google", MICROSOFT: "microsoft" };

export const WORDS = {
  title: "Calendar",
  intro: "Connect your own calendar so we never offer a time you are busy.",
  notConnected: "Not connected",
  connect: (p: string) => `Connect ${p}`,
  loading: "Loading your calendars…",
  connected: "Connected",
  needsReconnecting: "Needs reconnecting",
  brokenHint: "We can no longer read or write this calendar. Until you reconnect, your slots use your Expat Ready hours and new bookings are not added.",
  reconnect: "Reconnect",
  busy: "Check for busy times",
  busyHint: "Busy times in the calendars you tick are never offered. Only the times are read, never what the event is.",
  bookingCal: "Add my bookings to",
  noBookingCal: "Do not add my bookings",
  save: "Save",
  saved: "Your calendar choices were saved.",
  disconnect: "Disconnect",
  disconnectHint: "Your slots will use your Expat Ready hours.",
  confirmTitle: (p: string) => `Disconnect ${p}?`,
  confirmBody: "Your slots will use your Expat Ready hours.",
  keep: "Keep",
  disconnected: "Your calendar was disconnected.",
  notAvailable: "Calendar connection is not available on this server yet. Your slots use your Expat Ready hours.",
  listUnavailable: "Your calendars could not be read just now. Your choices are kept; try again in a moment.",
  /** After the provider's page (the callback's ?calendar=…). */
  back: { connected: "Your calendar is connected.", "not-connected": "Not connected: the sign-in was not finished. Nothing was stored.", failed: "Not connected: the sign-in did not work. Please try again.",
    partial: "Not connected: Google was not allowed to do everything we need. Connect again and leave every box ticked on Google's page." } as Record<string, string>,
};
