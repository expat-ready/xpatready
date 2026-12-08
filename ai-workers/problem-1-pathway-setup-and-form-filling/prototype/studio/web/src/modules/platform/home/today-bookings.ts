// PL-18 HOME-TODAY (concept screens/pl-18-home-today r2, approved by Lead 60 on 8 Dec; challenge M3-M5): Home's
// "Bookings today", the rules as pure helpers over the Calendar's own feed (FO-3a part 2b, `Feed` in the calendar's
// contract), so a Node test reads them. No new endpoint and no rule of its own: the window, the filter and the words are
// the Calendar's (calendar-page.tsx), so the count matches the Calendar's Day view of "Mine". No imports but the calendar's
// contract (zod only).
import { addDays, dayOf, hhmm, MODE_WORDS, personOf, type FeedItem } from "../../front-office/booking/calendar/contract.ts";

/** At most this many rows (BR-4); the rest are a click away in the Calendar. */
export const TODAY_SHOWN = 8;

/** BR-2 (M5): the office zone is only in the feed's answer, so ask a day either side in UTC, as the Calendar does, and
 *  keep the bookings whose start is on today's office date (`todayOf`). `date` is today in the browser's zone at first. */
// Breaker F1: to the end of the day after tomorrow, so an office east of the browser (already on tomorrow) has its whole
// evening in the answer, whatever the two zones (at most 26 hours apart).
export const feedWindow = (date: string) => ({ from: `${addDays(date, -1)}T00:00:00Z`, to: `${addDays(date, 3)}T00:00:00Z` });

/** Today's date in the office zone (the Calendar's `today`). */
export const todayOf = (now: number, zone: string) => dayOf(now, zone);

/** BR-2, BR-3, BR-4: today's (office date) bookings, cancelled and expired left out (the Calendar's own filter,
 *  calendar-page.tsx), by start time then id. */
export function todays(items: FeedItem[], zone: string, today: string): FeedItem[] {
  return items.filter((b) => b.status !== "CANCELLED" && b.status !== "EXPIRED" && dayOf(b.startsAt, zone) === today)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt) || a.id.localeCompare(b.id));
}

/** BR-3: a booking that ended before `now` stays, marked "Ended" (words, never colour alone). */
export const ended = (b: FeedItem, now: number) => Date.parse(b.endsAt) <= now;

/** BR-6 (review I2): "Attendance to record" where the feed says the viewer owes the answer (`attendanceDue`), else null. */
export const noteOf = (b: FeedItem): string | null => (b.attendanceDue ? TODAY_COPY.attendance : null);

/** BR-5: "09:30–10:00" in the office zone. */
export const timeWords = (b: FeedItem, zone: string) => `${hhmm(b.startsAt, zone)}–${hhmm(b.endsAt, zone)}`;
/** BR-5: "Amara Okafor · Free consultation · Video call" (the Calendar's "No name" for a booking with no person yet). */
export const rowWords = (b: FeedItem) => [personOf(b), b.type.name, MODE_WORDS[b.mode] ?? b.mode].join(" · ");

/** BR-5 (M4): the Calendar's Day view of today, "Mine", with this booking open (the address the Calendar keeps). */
export const bookingLink = (b: FeedItem, today: string) => `/front-office/bookings/${encodeURIComponent(b.id)}?view=day&whose=mine&date=${today}`;
/** "Open the calendar" (M4): the same Day view, "Mine". */
export const calendarLink = (today: string) => `/front-office/bookings?view=day&whose=mine&date=${today}`;

export const TODAY_COPY = {
  heading: "Bookings today",
  count: (n: number) => (n === 1 ? "1 booking today" : `${n} bookings today`),
  empty: "No bookings today.",
  loading: "Loading today's bookings…",
  loadFailed: "Could not load today's bookings.",
  open: "Open the calendar",
  ended: "Ended",
  attendance: "Attendance to record",
  more: (shown: number, total: number) => `Showing ${shown} of ${total}.`,
} as const;
