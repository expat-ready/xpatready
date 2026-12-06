# FO-3s4 / FO-3s5 break report, round 2: calendar busy times, event sync, My account > Calendar

Branch `claude/runtime-fo3s45` at `4bd345b3c902d842817501f6613bda5c43b4a179`. Fixes read from `git diff 8d2f996..4bd345b`.
My own copy: `isolated.sh brk2 4437` (PLATFORM_IDENTITY=local, live AI off, US$0). It was stopped afterwards, and its database and files are gone. No code or git state was changed.
How I tested: the API through curl with local sign-in tokens, the screen through Playwright (Chromium) at 1440, 1024, 720x450 at 2x and 512x384 at 2x (200 % zoom). Paths below are under `prototype/studio/api/src/front-office/calendar/`.
People: user-R (host), user-T (second representative), user-O (Owner).

## Round 1 findings, re-tested

| # | Re-test | Result |
|---|---|---|
| M1 | R starts, then the callback is finished with no cookie, then with another state's cookie. | **Fixed.** Both give `calendar=failed` and store nothing. The same callback with R's own cookie connects, and the cookie is cleared (Max-Age=0). |
| M2 | Default slots URL, then a 9:00-12:00 busy time added on Dec 8, then the default URL again 3 times within a second. | **Fixed.** It stays at 160 slots and 16 on Dec 8, so the cache hits. A fixed range with a new hour reads fresh (154 and 10). Each new hour of `from` is still a new key, but the per-IP slots limit (120) caps that. |
| M3 | Two bookings written to My calendar. Then booking calendar changed to Family, then "Do not add", then My calendar. A cancel while on "Do not add", then a switch to Family. Then 4 rounds of 8 parallel Saves mixing primary, family and null. | **Fixed.** Each booking is in exactly one calendar after every step. "Do not add" removes both events (rows go back to PENDING). A cancel made during "Do not add" is never written back. The parallel rounds always end with one event per booking, or none when null won. A cancel queued behind about 60 resync jobs took about 1-2 minutes to leave the calendar. That is the local job runner's 2-second pace, not a defect. |
| M4 | SQL sets `busy={primary,gone-cal}` and `booking=gone-cal`. Then GET, the screen, and Save. | **Fixed.** GET returns `["primary"]` and null. The screen ticks only My calendar, and Save sends `{"busyCalendarIds":["primary"],"bookingCalendarId":null}`, which returns 200. |
| m1 | `?calendar=` set to `__proto__`, `constructor`, `toString`, `hasOwnProperty` and `connected`. | **Fixed.** The section shows with no banner and no page error. `connected` still shows its banner. |
| m2 | Banner after browser Back. | Left as minor, as agreed. Not re-scored. |
| m3 | Live, on the 10-minute check. Refuse at 01:00, then a public booking. At 01:10: FAILED, 1 email, 1 home item. Answer again; at 01:20: CONNECTED, `broken_notified_at` cleared, and the missed booking (Dec 11, "Delta") written. Refuse again; at 01:30: new email (outbox 13 to 14), home item raised again. | **Fixed.** |
| m4 | SQL sets the booking calendar to read-only `holidays`, then a full reconnect. | **Fixed.** Busy ticks are kept and the booking calendar falls back to `primary`. |
| m5 | Staff booking into a busy time. Disconnect dialog at every width. | **Fixed.** The label is "Busy on Representative (Sample)'s own calendar". The dialog has only a header and the buttons, with no empty band (screenshots at 1440 and 720x450 at 2x). |
| m6 | Busy form fed 02-31, 2026-02-29, 13-01, 00-10, 12-00, 25:00/99:99, 09:60, 23:00-24:00, and the daylight-saving gap 2026-03-08 02:30. | **Fixed.** All give 422, and 2028-02-29 is accepted. One edge remains: see N3. |

## New findings (the cookie binding)

**N1 — Minor. The cookie holds the state itself, so it adds no secret beyond the URL.**
Steps:
1. As user-T, `POST …/connect/google` returns `state=fake-state-4`. Leave it unfinished.
2. With no session, guess the state, Allow it, and call the callback with a hand-made `Cookie: xr_calendar_signin=fake-state-4`.

Result: user-T's row became CONNECTED with no action by T (`routes.ts:105`, `routes.ts:126`). A person cannot set a cookie in someone else's browser, so the round-1 case is closed: someone who opens another person's consent link by mistake attaches nothing. But anyone who holds the state value can set their own cookie to it.
On the stand-in the states are a counter (`ports/fakes/calendar.fake.ts:54`, local only). With a real provider this needs the victim's consent link.
Stronger form (not done here): put a random value in the cookie and only its hash in the state, or tie the state to the staff session.

**N2 — Minor. Two tabs: both sign-ins fail, and any visit to the callback ends a sign-in in progress.**
Steps (Chromium, one user-T session, tab B opened from tab A):
1. Tab A: Connect Google (`fake-state-8`).
2. Tab B: Connect Google (`fake-state-9`). The cookie is now state-9.
3. Allow in tab A: "the sign-in did not work", as expected.
4. Allow in tab B, whose state matches what the cookie held: it also fails.

Cause: the callback clears the cookie on every call, even when the state did not match (`routes.ts:138`). For the same reason, a link to `/api/public/calendar/callback?code=x&state=y` (a top-level GET, so the Lax cookie is sent) silently ends someone's sign-in in progress. Retrying in one tab works.
Fix direction: clear the cookie only when the state matched.

**N3 — Minor (stand-in page only, local).** `date=0000-01-01` is accepted and stored as Jan 1, 1900. `Date.UTC` maps years 0-99 to 1900-1999 (`fake-calendar-page.ts:123`). Also, a busy time cannot end at 24:00, so 23:59 is the latest end.

## Cookie binding: what held
* **Cookie but no state.** `?code=x` alone, and `state=` empty with an empty cookie, both give `not-connected` and store nothing. `sameText` refuses empty values (`routes.ts:105`).
* **A cookie for another state.** Gives `failed` and stores nothing. The code is not used up, so the right browser can still finish.
* **Odd cookie values.** A doubled cookie name uses the first value, and a mismatch gives `failed`. Bad percent-encoding gives `failed` with no 500. A repeated `state` parameter gives `not-connected`.
* **Secure flag on http.** Plain http sets no Secure, and the cookie works in Chromium. A forged `X-Forwarded-Proto: https` from the client adds Secure, and `http, https` drops it. Either only changes the caller's own cookie.
* **Cookie attributes.** HttpOnly, SameSite=Lax, `Path=/api/public/calendar`, Max-Age=600. No cookie is set on a 401 (no token), a 404 (microsoft) or a 422 (extra body field).

## Other checks that held
* **Logs.** 3,815 log lines: no 5xx, and no state, code or cookie value in `api.log`. The only warning is the expected REVOKED.
* **Keyboard.** Esc on the Disconnect dialog returns focus to Disconnect.
* **Layout.** No horizontal overflow at 1024, 720x450 at 2x or 512x384 at 2x, and the dialog fits.
* **Who can call what.** No token gives 401. Microsoft is still 404.

Verdict: Approve 4bd345b3c902d842817501f6613bda5c43b4a179
