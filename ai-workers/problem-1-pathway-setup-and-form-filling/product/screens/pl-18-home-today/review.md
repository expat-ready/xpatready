# PL-18 HOME-TODAY: review, round 1 (PR #5909)

**2 Important, 3 Nit, 3 Pre-existing.** Head 86505f96953705242f9a673eab1e8bfd8146c587, branch claude/screens-pl18-home-today.
The reviewer did not build this screen. It read root `REVIEW.md`, the judgement rules, concept r2, challenge.md with Lead 60's answers, the PR body, and
`git diff origin/main...86505f969`, then ran the screen on its own isolated copy `pl18r` on :4441 (live AI off, US$0; stopped after).
Journey score **8.5/10** (pass): `journey-test-reviewer-2026-12-08.md`.

**Verdict: Ship after fixes.** The section, the window, the filter and the seed are sound. Two items are open. (1) A host
without the Bookings menu loses the row link, which BR-5 (each row opens its booking) and the challenge (m3) keep.
(2) The concept names a test for BR-6's words, and that test is missing.

## Checks rerun on the exact head
* `check_pl18_home_today.ts` 17/17 (exit 0); `check_pl18_home_today_browser.ts 4441 xr_studio_pl18r` 17/17 (exit 0).
* Hand walk (Playwright): Owner at 1024 px, keyboard Tab → Enter on the first row → `/front-office/bookings/<id>?view=day&whose=mine&date=<office date>`, Back to Home;
  400 px and 200 % zoom: no sideways scroll. LCP 0.32–0.41 s; CLS 0.27/0.45 (P2).
* `graph.mjs`: G1 0 · G2 0 · G4 0 · G5 0. G3 (415) and G6 (23) are base-wide; none of them names the new files. The new files are imported, and both tests are known to the graph.

## Findings
**I1 Important: concept mismatch, permission gate too wide.** `web/src/modules/platform/home/today-section.tsx:544`
renders the row as plain text when the person lacks `agent/booking:list`. BR-5 gives every row its link. Challenge m3 says the
link to the calendar is the only part to hide ("the row link still works"). The Calendar has a branch built for this person:
`calendar-page.tsx:90-96`, "Your own bookings open from their links", with the attendance question (Q4). Today a
BILLING_FINANCE host sees "Attendance to record" on Home but has no way to reach the booking from there. Fix: always render
the `bookingLink` `<Link>`, gate only `open` (line 528). Add a pass/fail line in the browser check for a host without the
list key (row link present, "Open the calendar" absent).

**I2 Important: the tests do not prove a claimed rule.** BR-6 ("Attendance to record" in words when `attendanceDue`) is
claimed in the PR explainer, and concept §6 names "BR-6 words" for `check_pl18_home_today.ts`. No test reads it. Delete
`today-section.tsx:545` and every check still passes. Fix: move the choice into a helper in `today-bookings.ts`, for example
`flagWords(b)` returning `TODAY_COPY.attendance` or null, use it in the section, and add a pass (attendanceDue true) and a fail (false).

**N1 Nit: duplicated code.** `api/src/demo-bookings.ts:55-61` `hostContext` is a line-for-line copy of
`demo-front-office.ts:36-42` `ownerContext`. This is accepted while #5873 owns that file. After #5873 merges, export one
copy and use it in both places, so a guard change (`identity/service.ts:141` authenticateIn) cannot drift into two versions.

**N2 Nit: one failure stops the rest.** In `api/src/demo-bookings.ts:77-91`, a `staffCreate` refusal (OVERLAP or
CALENDAR_BUSY with a slot someone booked by hand) throws out of the loop. The second booking and both tasks are then never
written, and the reset only logs `demo_bookings_failed`. Fix: catch each item, count it as skipped with its reason, and go on.

**N3 Nit: wording.** `tasks/home-section.tsx:587` reads "Nothing due today or overdue. see all": the link starts in lower
case after a full stop, and it opens all tasks rather than "today". Suggest "Open My Tasks" (rule 99).

**P1 Pre-existing: console error.** Home, signed in as the Owner, calls `GET /api/demo/status` and gets 403, a console error under
JOURNEY_STRICT. It comes from the demo chrome, not this diff.
**P2 Pre-existing: layout shift.** Home's CLS is 0.27 at 1440 and 0.45 at 1024. Sources: the frame's `main` (0.115),
then Firm ready / Needs you pushing the sections down (0.145). The new section moves with them but does not cause the shift.
Fix: reserve space for those sections (frame and IR-4 owners).
**P3 Pre-existing: no skip link.** The frame has no "Skip to content" link: it took 50 Tab presses to reach Home's first
row (`frame.tsx`, IR-1's while #5863 is open).

## Points judged sound
* Window and filter: `feedWindow` uses [date−1, date+2) in UTC, the same as the Calendar's Day view and its query key
  (`calendar-page.tsx:37,66`), so the cache and the counts are shared. `todays` keeps the office date only, leaves out
  CANCELLED and EXPIRED, and orders by start then id. Rows are capped at 8 with "Showing 8 of N.", and the empty line shows "Open the calendar" only to people with the list key (BR-8).
* Hold (402) draws nothing, and the load-failure notice has "Try again", as in My Tasks. Calendar mutations invalidate `["fo","bookings"]`, which refreshes Home.
* Seed: it runs as the Owner, inside `withFirm`, through `Booking.staffCreate` (warnings a person would confirm; never an
  overlap) and `Tasks.create`. It is idempotent: a person is booked once per office day (read from the feed) and a task is created once per firm (requestKey).
  Nothing is faked: no booking that would fall tomorrow, and no notice written by hand. It books only leads at CONSULT and PROPOSAL, so IR-2c's board
  does not move. `demo.ts` changes by one line, as Lead 60 allowed.
* TK6-2: the fail half now checks for no task row plus the empty line, and waits on a selector instead of `waitForTimeout(800)`. This is stricter, and it is the change Lead 60's Q2 asked for.
* Mutation: removing the CANCELLED/EXPIRED filter fails the Node test (as the PR says). It also fails browser D2's fail line.

## D1–D20 (1–5)
D1 4: the BRs are met except I1 · D2 5: idempotent seed; staffCreate refuses past starts · D3 5: reuses the Calendar's `Feed`, `personOf`, `MODE_WORDS`, `dayOf` ·
D4 N/A · D5 4: reset and story load repeat safely; one booking error stops the rest of the seed (N2) · D6 N/A · D7 N/A (no AI) · D8 4: h2s in order ·
D9 4: one click from a row to its booking, except I1 · D10 5: plain words, zone named · D11 4: loading, empty, error · D12 5: same card and tokens ·
D13 4: axe clean, keyboard, 200 %; no skip link (P3) · D14 5 · D15 4: one feed request, no request per row; CLS (P2) ·
D16 3: BR-2/3/4/5 and M3 tested pass and fail; BR-6 untested (I2), no test for a host without the list key (I1) · D17 simulated only ·
D18 4: Sample labelled, times' zone shown · D19 4: Home → Calendar step works · D20 simulated only.

## BIC scorecard (EXPERIENCE §6; Home is a staff screen, so only the "Always" checks apply)
| Check | Result | Evidence |
|---|---|---|
| BIC-01–10, 12, 13, 15–17 | N/A | The page asks no questions, holds no forms, takes no input |
| BIC-11 one primary action | Met | No filled buttons; one link per row (1024 screenshot) |
| BIC-14 help in place | Met | No chips or icon-only buttons; words for Ended and Attendance |
| BIC-18 states drawn | Met | Loading line; "No bookings today. Open the calendar"; the D4 empty screenshot |
| BIC-19 low cognitive load | Met | One h2 per card; counts say what they count ("2 bookings today") |
| BIC-20 accessible | Partly | Keyboard path, 200 % and 1024 px work; 50 Tab presses to reach content (P3) |

## Questions (left-out work, for the Lead's register)
* On the long-running demo, every daily reset adds two new bookings (reset keeps `fo_booking`), so past ones build up as
  "Attendance to record" in the Calendar. The tasks are created once and never refresh, so the "due today" task is overdue from day 2.
  Is that intended (Q2), or does PL-2's reset clear these?
* On the demo itself, Needs you stays empty until a reminder job runs (no reminder is faked, M2). The Done-when list is proved only in the check.

## Not checked
A real screen reader; an intended user's walk (D17, D20); "Ended" and "Attendance to record" in a live browser; a held firm live;
I1 live (my hand-made host booking returned 500 on my copy, so I1 rests on reading the code); IR-2c's 16/16 not rerun.

Reviewer: Changes 86505f96953705242f9a673eab1e8bfd8146c587

---

# Round 2 (diff only, REVIEW.md §6, P-277)

**0 Important, 0 Nit, 0 Pre-existing.** Head af64da1f3b095f036dbf7801c38a1edf2dd0095b. Read only `git diff 86505f969..af64da1f3`
(7 code files, plus the records). Nothing outside that diff is raised. Not a risky PR (§5): no money, schema, migration, CI or
merge rules. The row link is a display gate; the server still decides who may open a booking.
Journey score **9/10** (pass), up from 8.5: see the Round 2 section of `journey-test-reviewer-2026-12-08.md`.

## Checks rerun on the exact head (own isolated copy `pl18r2` on :4442, `AI_LIVE=off PLATFORM_IDENTITY=local`, stopped and dropped after)
* `tsx --tsconfig api/tsconfig.json tests/check_pl18_home_today.ts`: **20/20**, exit 0.
* `check_pl18_home_today_browser.ts 4442 xr_studio_pl18r2`: **18/18**, exit 0. D3b: `{"links":1,"n":1}`; no page errors.
* Hand walk J7 (Playwright, 1024 px, `/api/platform/me` answered without `agent/booking:list`). Home shows "1 booking today",
  1 row link and no "Open the calendar". Keyboard Enter on the row opens `/front-office/bookings/<id>?view=day&whose=mine&date=<office date>`.
  The Calendar's keyless branch shows "Your booking." with the booking panel open. Back returns to Home. No page errors.
* Typecheck not rerun: CI enforces it (§2). The builder reports no new errors.

## Round-1 findings
| # | Status | Evidence | Root cause or symptom |
|---|---|---|---|
| I1 | **Fixed** | `web/src/modules/platform/home/today-section.tsx:46`: every row renders its `bookingLink`. Only `open` (line 30) keeps the `lists` gate. Proved by browser D3b (`tests/check_pl18_home_today_browser.ts:150-157`). That test fails on the round-1 code (0 links where 1 is expected). It also proves its own intercept: if the key were not removed, "Open the calendar" would still show, and the fail half would catch it. | Root cause |
| I2 | **Fixed** | `noteOf` (`today-bookings.ts`) drives the render (`today-section.tsx:47`). Pass and fail lines are at `tests/check_pl18_home_today.ts:61-62`. The test checks the helper, not the span, which is the fix round 1 asked for. | Root cause |
| N1 | Kept, accepted | It waits for #5873, as round 1 allowed. It is a follow-up for the tech lead. | — |
| N2 | Fixed | `api/src/demo-bookings.ts:78-79, 85-88`: each item is caught, logged (`demo_booking_refused` / `demo_task_refused`) and counted as skipped. `withFirm` uses AsyncLocalStorage, not a database transaction (`platform/firm-scope.ts:82-85`), so the items after a failure still run on a sound connection. No test covers it, which is acceptable for a Nit. | Root cause |
| N3 | Fixed | `tasks/contract.ts:95` `homeOpen: "Open My Tasks"`, used at `tasks/home-section.tsx:24`. | — |

## Breaker items in this diff
* **F1 (window to date+3).** The new end is correct for any two zones. The office date is at most one day either side of the
  browser's date, and an office day spans UTC from −14 h to +12 h around its midnight. So [date−1, date+3) in UTC holds the whole
  office day in every case. The new line `check_pl18_home_today.ts:37` (Vancouver browser, Toronto office, 19:30 booking at
  00:30Z on 10 Dec) fails on the old `+2` end. The seed and the browser check moved the same way.
  One side effect, which is not a finding: Home's query key no longer matches the Calendar Day view's (`calendar-page.tsx` still uses +2).
  Round 1's "the cache is shared" no longer holds, so opening the Calendar makes one more request. Calendar changes still invalidate
  the `["fo","bookings"]` prefix, so Home still refreshes.
* **F2 (minute tick).** `today-section.tsx:20-21`: the hooks come before the hold's early return, and the interval is
  cleared on unmount. The window changes only when the browser's date changes, so the tick causes no refetch storm.
  No test covers the tick, so it rests on reading the code.
* F4, F5, F6 and the 8-row cap go to the tech lead as follow-ups, per the builder's note. They are not in this diff.

## Points judged sound (diff)
* D3b uses `page.route` on `/api/platform/me`, which is the source of `usePlatformStaff().keys` (`frame.tsx:71` ← `useMe`, `session.ts:275`).
  So it exercises the real client branch without making a new role.
* `noteOf` is called twice per row. This is harmless (a pure function) and not worth a Nit.

## D1–D20 changes from round 1
D1 4→5 (I1 closed) · D5 4→5 (N2) · D9 4→5 (every row opens its booking; J7 walked) · D16 3→4 (BR-6, keyless host and F1 now
tested pass and fail; F2 and the seed's catch are not tested). The rest are unchanged.

## Not checked (round 2)
A real keyless role on the server: D3b and J7 strip the key in the browser only, and no Sample role lacks it. Also not
checked: F2's tick live across midnight; a mutation run of the D3b line against a rebuilt round-1 web (reasoned, not run).

**Verdict: Approve.** No Important is open.

Reviewer: Approve af64da1f3b095f036dbf7801c38a1edf2dd0095b

---

# Round 3 (fresh reviewer, diff only: af64da1f3..2f852fe50)

**0 Important, 0 Nit, 0 Pre-existing.** HEAD is `2f852fe50846599f94596fa1cbbef75125e986df` (checked).

Scope: the diff holds two code files and the records. F1 (the window to date+3), F2 (the minute tick) and F3/N2 (the per-item
catch) are **not** in this diff: they were already in af64da1f3 and approved in round 2. The builder's list mixes them in, but
no `today-bookings.ts` or `today-section.tsx` line changed after af64da1f3.

## Code changes checked
* `api/src/demo-bookings.ts:45` and `:67`: these two lines change only by an added `// utc-day:` comment; the behaviour is unchanged.
  Both reasons are true. `addDays` does calendar arithmetic on a plain `YYYY-MM-DD` string, with no clock and no zone. On `:67`,
  the UTC `day` only builds the feed window [day−1, day+3) UTC, which covers the office day in any zone from UTC−12 to UTC+14.
  The firm's "today" still comes from the office zone: `today = dateIn(now, zone)` on `:69`, with `zone = feed.officeTimeZone`,
  and `startToday` compares `dateIn(…, zone)`. LR-138 (the firm's "today" is never the UTC day): `utc-day-check.py --self-test`
  gives 18/18, and the check over `merge-base(origin/main)..HEAD` is ok.
* `tests/check_pl18_home_today_browser.ts:81-82`: `let story` becomes `const story` plus `let loaded`. `story` is never
  reassigned, so this is the same behaviour. eslint exits 0 on both files.
* `:84`: the comment gives the reason for the 3 s pause, and it is true. The pause only spaces out the polls of the job's
  status. The loop ends when the job is done, failed or 15 minutes have passed, and the outcome is asserted at `:89`.
* `:189`: `process.exitCode = summary() ? 1 : 0`. `recorder().summary` returns the count of failures (`tests/runtime/api.ts:31`),
  so any failed check now exits 1 (suite-exit B160). It sits after the `finally` closes the browser and the database, so no
  cleanup is skipped. Other checks use the same pattern (for example `check_c75_review_runs_api.ts:174`).
* No file outside the row's touch list. The records changed are `pr-body.md`, `pr-comments.md`, the journey report and this review.

## Run
`tsx --tsconfig api/tsconfig.json tests/check_pl18_home_today.ts`: 20 passed, 0 failed. I did not run the browser check
(the builder ran it 18/18; CI runs it). Nothing ran on :4400, and nothing was spent.

## Journey score
9/10, unchanged from round 2. No user-facing code changed in this diff, so the round-2 journey report stands.

**Verdict: Approve.** No Important is open.
