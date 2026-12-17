Title: runtime: R1.43 CALENDAR-BUSY-FILM — Film 1 gap lane B5: a host's busy block hides the slot, a free-slot booking lands on the host's calendar (fake adapter)

**FO-3s4: built at 121b87eb2643ff55121937b85428c4f5e32fd2bc (merge of https://github.com/expat-ready/xpatready/pull/5322), proven by `tests/check_fo3s4_calendar_sync.ts` (70 passed, 0 failed on main bd69df9f1a).** qa/CAPABILITIES.md has R1.43 Works (walks run 47693542319, j_43 16/16 on 4542b80ca, 7 Dec). This PR adds the Film 1 proof; no app code changes.

**What and why.**
Film 1 gap lane B5, line 25 (CALENDAR-BUSY-FILM): "Google Calendar busy times block slots; the booking lands". FO-3s4 is listed in BACKLOG but is already built, so this lane adds only the film's own proof:
* `studio/tests/check_calendar_busy_film.ts` (new, 13 checks): the three film facts on CalendarPort's fake, each with a pass and a fail:
  1. **A host with a busy block:** the host connects Google through the fake's own consent; the main calendar is ticked and chosen for bookings; a 10:00-11:00 private block reads back as a busy time with no title. Fail case: before the connection, the page offered 10:00 and 10:30.
  2. **The public booking page hides that slot:** `publicSlots` (the answer the page shows) drops exactly 10:00 and 10:30; 9:30, 11:00 and 14:00 stay; no word of the private event reaches the page; a booker who posts 10:00 anyway gets 409 SLOT_TAKEN and nothing is saved.
  3. **A booking on a free slot appears on the host's calendar:** a public booking at 14:00 is saved for the host. Before the sync job runs, nothing is on the calendar. After the job runs there is one event, 14:00-14:30, "Free consultation — Amara Sample film", on the host's booking calendar, written with the host's own token on the host's connection (WRITTEN). Nothing is written with a second connected person's token. The booked 14:00 leaves the page, and the host's own event does not hide any other slot.
* `studio/api/src/front-office/MODULE.rows/FO-3s4.md`: the Tests line also names the new check, so a calendar or booking change runs it (`--modules`).

**Plan.** Find whether FO-3s4 is built (it is: #5322, with later review fixes 1c062a72fe, 84bd819609, 163e7a88e6), then add the Film 1 check on the fake adapter. No live Google, no :4400.

**Checks and results** (each command and its exit code):
* `bash product/tools/run-suites.sh --only "check_calendar_busy_film.ts check_fo3s4_calendar_sync.ts"`: exit 0. check_calendar_busy_film.ts 13 passed, 0 failed (6 s); check_fo3s4_calendar_sync.ts 70 passed, 0 failed (9 s).
* Failing-first: this PR fixes nothing, so no test can fail on main. Instead, two temporary mutations of the app on this branch, each reverted afterwards, turn the new check red:
  * M1: the slot page ignores calendar busy times (`booking/service.ts:860`, `calendarBusy = undefined`). Result: "film fact 2: … hides exactly the busy 10:00 and 10:30 slots" FAIL (`{"hidden":[]}`) and "… refused (409 SLOT_TAKEN)" FAIL; 11 passed, 2 failed, exit 1.
  * M2: the sync job writes nothing (`calendar/sync.job.ts` `run` returns at once). Result: "film fact 3: the booking appears on the host's calendar …" FAIL (`[]`) and "… written with the host's own Google token …" FAIL; 11 passed, 2 failed, exit 1.

**Before and after:** nothing visible (one test, one card line).

**On the demo:** nothing.

**Cost:** US$0 (fake adapter; live AI off; no Google call).

**Risk:** low: only a test and a module card's Tests line change.

**How to revert:** revert this PR.

**Staging: what the camera take needs (goes to the desk; the founder must do it).**
Staging already has the Google OAuth client pair (`deploy/cdk/lib/service.ts` GOOGLE_CLIENT_ID.staging plus the secret, R1.43 part 0). What is missing is a real Google connection on the film host, and only the founder can make it:
1. Sign in on staging as the film firm's host. In My account → Calendar, choose **Connect Google** and use the founder's Google account. Leave "main" ticked for busy times and "Add my bookings to" set to main. The status should read Connected. If Google's consent page refuses the account, the OAuth app's consent screen may be in Testing, and that account needs to be on its test-user list. This is not verified from this lane.
2. In that Google Calendar, add one busy event in the next few days, during the host's Expat Ready hours, for the consultation type the film books (for example 10:00-11:00).
3. Camera: open the firm's public booking page for that day. The busy hour's slots are missing. Book a free slot as the client. Within a minute the event "<type> — <client name>" appears in the founder's Google Calendar. Busy times are cached for 60 s per host, so wait a minute after adding the event in step 2 before filming.
4. After the take, disconnect (or keep it connected if Film 1 reuses it) and delete the test booking.

**Questions**
* Question for the tech lead: should the B5 row's line in the Film 1 gap list (line 25) be marked "proven on fake; camera take waits on the founder's Google connection (desk)"? Recommendation: yes. The lane does not edit that list (P-314).

**Done when:**
* `tests/check_calendar_busy_film.ts` proves the three facts on the fake adapter: 13 passed, 0 failed.
* This body says FO-3s4 is built (121b87eb26, `tests/check_fo3s4_calendar_sync.ts`) and what staging needs for the camera take (above).
* A fresh reviewer, not the builder, posts the verdict line.
Mutation: the slot page's calendar busy subtraction removed (`booking/service.ts:860`) -> tests/check_calendar_busy_film.ts fails (exit 1)
Mutation: the calendar sync job's write removed (`calendar/sync.job.ts` run) -> tests/check_calendar_busy_film.ts fails (exit 1)

Duplicate check: none. `check_fo3s4_calendar_sync.ts` and `check_fo3s5_calendar_browser.ts` cover the same rules row by row. This check is the film's three facts end to end on the public path, with the host's own token proven.

Opus 5.5, effort medium, cloud lane; stop after 3 tries: 1 used per step.
