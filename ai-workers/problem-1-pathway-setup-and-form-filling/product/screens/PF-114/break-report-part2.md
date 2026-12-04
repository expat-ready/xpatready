# PF-114 part 2: break report (R1.114, the platform banner on screen)

Breaker, 4 Dec. Branch `claude/nifty-lovelace-ido9hz` @ 117583e, isolated copy :4471 (db `xr_studio_pf114b`), Playwright with
chromiumOptions plus curl. Scope: concept-part2 BR-1 to BR-9, §4, §5. Paths below are under `prototype/studio/`.
Note: the lane's own `check_pf114_banner_browser.ts` ran on the same copy during part of this session, so a few runs overlapped.
Every finding below was re-run on its own after that test finished, with the same result.
Left behind: no current or scheduled banner (checked in SQL); sample-solo set back to ACTIVE after the held-firm test.

## Findings

**Major 1: End now (or Cancel it) cannot succeed after someone else edits the banner, and the words say otherwise (BR-5, BR-6).**
Steps: Owner opens End now on the current banner; another session PATCHes it (version 1 → 2); press End now; press it again.
Expected: the stale answer refreshes the version (or closes the dialog with the right words), so the next press ends the banner.
Actual: both presses answer "Changed by someone else since you opened it; the dialog now shows the current banner." The dialog
shows nothing new and keeps sending `expectedVersion: 1`, so it fails every time. The banner stays on every firm page until
the Owner closes the dialog and opens it again. During an outage notice, this is the action that matters.
Where: `web/src/modules/system/banner-page.tsx:171-180`: `send` uses `banner.version` from the `ending` state, which is never
refreshed. Only the list query is invalidated. The stale words come from `refusalOf` (`banner-contract.ts:306`), which was
written for the composer.

**Minor 1: an overlap with a banner the page has not loaded gives no "Show it" and no way to see the banner in the way (BR-6).**
Steps: load /system/banner; publish a scheduled banner from another session (API); in the page, publish a window that overlaps it.
Expected: the overlap words plus "Show it", because the 409 names the other banner (`other.id`, `api/.../service.ts:186`).
Actual: the overlap words only. There is no "Show it" and the list is not reloaded, so "Scheduled" still says "Nothing scheduled."
The page searches its own old list and ignores the answer's `other` (`banner-page.tsx:106`, `banner-contract.ts:344-348`).

**Minor 2: "Show it" throws away what was typed (BR-6 "what was typed is kept in every case").**
Steps: Publish, type both messages and an overlapping window, press Publish (overlap), press "Show it", press "Publish a banner".
Actual: the composer is closed without the guard's confirm, and reopening gives a blank form (the key is bumped).
Where: `banner-page.tsx:210, 213`.

**Minor 3: an empty Start or End box shows the API's format text under a date picker.**
Steps: Publish with the End box empty. Actual: "The end: a date and time with its zone, such as 2026-12-10T14:00:00Z."
An empty Start gives the same kind of text. Expected: plain words such as "Choose the end." The page sends `""` as typed
(`banner-contract.ts:322`), and the server's generic `TIME_WORDS` apply (`api/.../service.ts:49`).

**Minor 4: times are shown only in UTC; the reader's local time and the zone are missing (BR-2, BR-3).**
Steps: open /system/banner with the browser zone set to Asia/Kolkata.
Actual: "4 Dec, 10:42 UTC → 4 Dec, 11:42 UTC", with no local time beside it (BR-2 asks for both). In the dialog, the Start
hint says "Your time" but never names the zone (BR-3 "with its zone"), so the Owner cannot tell which zone the box uses.
Where: `banner-page.tsx:28, 63, 126`. The file header ("the page shows UTC like the console") contradicts BR-2.

**Minor 5: History, keyboard: two Tab stops per row, and focus does not reveal the full text (§4).**
Each message `<p>` has `tabIndex=0`: 27 rows gave 54 stops, and at LIST_MAX (200) it would be 400 Tab presses. A focused
message stays truncated: there is a focus ring, but the full text is only in `title`, which shows on mouse hover only.
§4 asks for "the full text on hover and focus". Where: `banner-page.tsx:65`.

**Nit 1:** after a 409 BANNER_ENDED, the composer stays open as "Publish a banner" (BR-6 says it closes, keeping the words).
Publishing from it then announces "Banner saved." instead of "Banner published.", because `editing.banner` is still set.
Where: `banner-page.tsx:114, 225`.
**Nit 2:** the dialog's submit button (Publish / Save the changes) is 36 px tall at 375 px. UXL-09 asks for 44 px on the
primary button; the page's own "Publish a banner" has `max-sm:min-h-11`. Where: `banner-page.tsx:133`.
**Nit 3:** the counters are `aria-live="polite"`, so a screen reader announces "n / 300" on every keystroke (`banner-page.tsx:121`).
**Nit 4 (concept, for the Lead):** BR-6 says a stale answer reloads the fields, and also says "what was typed is kept in
every case". The build reloads, so typed words are lost (seen: "My edit typed" was replaced). One of the two sentences should change.

## What held
* Hostile text: `<img onerror>`, `<script>` and URLs render as text. No `<a>`, `<img>` or `<script>` appears in the bar, and no
  JS dialog fires. A 240-character unbroken word wraps with no page overflow at 1440, 1024, 375 and 720 px (200 % zoom).
  Arabic text lays out correctly with bidi. A 301-character string with emoji, skin-tone modifiers and surrounding spaces counts
  "301 / 300", the same as the server.
* Roles: a console token on `/api/platform/banner` gets 403 SYSTEM_SESSION_ELSEWHERE; a firm token on `/api/system/banners` gets
  403 FIRM_SESSION_REFUSED. Support's POST gets 403 MISSING_PERMISSION. Support's page shows the not-allowed words, with no
  menu entry and no Publish.
* Races: 5 overlapping publishes in parallel gave one 201 and four 409. Double-clicking Publish sent one POST.
* Composer: overlap words on both window fields, and "Show it" focuses the card. A stale edit shows the stale words and reloads
  the fields from the server. Advanced is closed by default. Focus starts on the first field, and after a 422 moves to the first
  invalid field.
* Firm bar: shown on /home, /front-office/leads, /clients and /cases for staff. Not shown in the /cases client view (Client A),
  even with a firm token in the tab. Shown for a firm on PAYMENT_HOLD (/home, billing, leads).
* Dismiss: the bar goes at once and focus moves to `<main tabindex=-1>`. It stays gone after a reload and in a second context.
  Another user of the same firm still sees it. Made non-dismissible meanwhile: the bar comes back with no button. Network
  failure: the bar comes back with "Could not dismiss just now. Try again." Ended meanwhile: the bar stays hidden.
* Timing (BR-8): a banner reaching its end left an open page about 1 s after its end. When the end was moved later while the
  page was open, the bar stayed past the old end (challenge M3). After End now, the bar was gone after an in-app link.
* Keyboard and zoom: Publish is reachable by Tab, focus stays inside the dialog, Esc returns focus to Publish, Advanced opens
  with Enter. The dialog has no horizontal overflow at 375, 1024 and 200 %, and its submit stays visible.

## Not tested
A 401 or 403 arriving mid-dialog. A second console sign-in does not end the first session here, and revoking a role would have
disturbed the lane's own test on the same copy.
