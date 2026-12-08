// PL-18 HOME-TODAY (concept product/screens/pl-18-home-today r2; Lead 60, 8 Dec): Home's "Bookings today" rules
// (web/src/modules/platform/home/today-bookings.ts) and the demo seed's time rule (api/src/demo-bookings.ts), in Node.
// Each rule has a pass and a fail. No database, no browser, no model call (US$0).
//   BR-2 today is the office date: a booking at 23:30 Toronto on 8 Dec is today in Toronto (pass) and not in Kolkata
//        (fail: there it is 9 Dec); the window asks a day either side.
//   BR-3 SCHEDULED, RESCHEDULED, COMPLETED and NO_SHOW show; CANCELLED and EXPIRED do not (fail); one that ended stays,
//        "Ended".
//   BR-4 order by start time; the count in words ("1 booking today", "3 bookings today"); "Showing 8 of 9".
//   BR-5 words with a person and with none ("No name", the Calendar's); the link is the Day view, Mine, with the booking.
//   BR-6 "Attendance to record" only where the feed says attendanceDue (fail: none otherwise).
//   M3   the seed's start: the next quarter hour plus its minutes, today; null when that falls on tomorrow (fail).
//   tsx studio/tests/check_pl18_home_today.ts
import { bookingLink, calendarLink, ended, noteOf, feedWindow, rowWords, timeWords, TODAY_COPY, todayOf, todays } from "../web/src/modules/platform/home/today-bookings.ts";
import { FeedItem } from "../web/src/modules/front-office/booking/calendar/contract.ts";
import { addDays, dateIn, startToday } from "../api/src/demo-bookings.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`); };

let n = 0;
const item = (startsAt: string, minutes: number, over: Partial<FeedItem> = {}): FeedItem => FeedItem.parse({
  id: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`, status: "SCHEDULED", mode: "VIDEO", startsAt, endsAt: new Date(Date.parse(startsAt) + minutes * 60_000).toISOString(),
  officeTimeZone: "America/Toronto", bookerTimeZone: "America/Toronto", type: { id: "t", name: "Free consultation" }, host: { id: "h", name: "Owner" },
  person: { id: "p", name: "Amara Okafor", email: null }, hangsOn: null, cancelledBy: null, selfServiceLimitHours: 24, insideSelfServiceLimit: false,
  outsideHours: false, attendance: null, hasConsultRecord: false, canAnswerAttendance: true, canEdit: true, attendanceDue: false, ...over,
});

// BR-2
const late = item("2026-12-09T04:30:00Z", 30);   // 23:30 on 8 Dec in Toronto, 10:00 on 9 Dec in Kolkata
ok("BR-2 pass: a 23:30 Toronto booking is today (8 Dec) in Toronto", todays([late], "America/Toronto", "2026-12-08").length === 1);
ok("BR-2 fail: the same booking is not on 8 Dec in Kolkata (it is 9 Dec there)", todays([late], "Asia/Kolkata", "2026-12-08").length === 0);
ok("BR-2 pass: today is the office date (03:00 UTC on 9 Dec is 8 Dec in Toronto)", todayOf(Date.parse("2026-12-09T03:00:00Z"), "America/Toronto") === "2026-12-08");
const w = feedWindow("2026-12-08");
ok("BR-2 pass: the window asks a day either side in UTC", w.from === "2026-12-07T00:00:00Z" && w.to === "2026-12-11T00:00:00Z", w);
// Breaker F1: a browser in Vancouver still on 8 Dec while the Toronto office is on 9 Dec: its 19:30 booking is in the window.
const vanDay = todayOf(Date.parse("2026-12-09T05:30:00Z"), "America/Vancouver"), eve = Date.parse("2026-12-10T00:30:00Z"), fw = feedWindow(vanDay);
ok("BR-2 pass (breaker F1): the office's evening is inside the window asked from a browser west of it", vanDay === "2026-12-08" && eve >= Date.parse(fw.from) && eve < Date.parse(fw.to), fw);

// BR-3
const z = "America/Toronto", d = "2026-12-08";
const shown = ["SCHEDULED", "RESCHEDULED", "COMPLETED", "NO_SHOW"].map((s, i) => item(`2026-12-08T1${4 + i}:00:00Z`, 30, { status: s as FeedItem["status"] }));
ok("BR-3 pass: scheduled, rescheduled, completed and no-show bookings show", todays(shown, z, d).length === 4);
const gone = ["CANCELLED", "EXPIRED"].map((s) => item("2026-12-08T15:00:00Z", 30, { status: s as FeedItem["status"] }));
ok("BR-3 fail: cancelled and expired bookings do not show", todays(gone, z, d).length === 0);
const past = item("2026-12-08T14:00:00Z", 30);
ok("BR-3 pass: a booking that ended stays, marked Ended", ended(past, Date.parse("2026-12-08T15:00:00Z")) && TODAY_COPY.ended === "Ended");
ok("BR-3 fail: a booking still running is not Ended", !ended(past, Date.parse("2026-12-08T14:10:00Z")));

// BR-4
const a = item("2026-12-08T18:00:00Z", 30), b = item("2026-12-08T14:00:00Z", 30), c = item("2026-12-08T16:00:00Z", 30);
ok("BR-4 pass: ordered by start time", todays([a, b, c], z, d).map((x) => x.id).join() === [b, c, a].map((x) => x.id).join());
ok("BR-4 pass: the count in words", TODAY_COPY.count(1) === "1 booking today" && TODAY_COPY.count(3) === "3 bookings today");
ok("BR-4 pass: more than shown says so", TODAY_COPY.more(8, 9) === "Showing 8 of 9.");

// BR-5
ok("BR-5 pass: time, person, type and way to meet", timeWords(b, z) === "09:00–09:30" && rowWords(b) === "Amara Okafor · Free consultation · Video call", [timeWords(b, z), rowWords(b)]);
ok("BR-5 fail: a booking with no person says the Calendar's No name", rowWords(item("2026-12-08T14:00:00Z", 30, { person: null, mode: "PHONE" })) === "No name · Free consultation · Phone call");
ok("BR-5 pass: the row opens the Day view, Mine, with the booking (M4)", bookingLink(b, d) === `/front-office/bookings/${b.id}?view=day&whose=mine&date=2026-12-08` && calendarLink(d) === "/front-office/bookings?view=day&whose=mine&date=2026-12-08");

// BR-6 (review I2)
ok("BR-6 pass: a booking whose attendance the viewer owes says \"Attendance to record\"", noteOf(item("2026-12-08T14:00:00Z", 30, { attendanceDue: true })) === "Attendance to record");
ok("BR-6 fail: a booking with no attendance owed says nothing", noteOf(b) === null);

// M3 (the seed)
const at = startToday(new Date("2026-12-08T15:07:00Z"), 60, "America/Toronto");
ok("M3 pass: the seed's start is the next quarter hour plus its minutes, today", at?.toISOString() === "2026-12-08T16:15:00.000Z", at);
ok("M3 fail: a start that would fall on tomorrow is not written", startToday(new Date("2026-12-09T04:30:00Z"), 60, "America/Toronto") === null && startToday(new Date("2026-12-09T03:30:00Z"), 60, "America/Toronto") !== null);
ok("M3 pass: the seed's dates are the office's", dateIn(new Date("2026-12-09T03:30:00Z"), "America/Toronto") === "2026-12-08" && addDays("2026-12-08", -1) === "2026-12-07");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
