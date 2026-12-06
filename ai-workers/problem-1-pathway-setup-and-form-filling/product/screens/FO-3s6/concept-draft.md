# FO-3s6 (proposed row) · R1.43 two-way calendar sync: Google bound on the servers, and the real return on My account → Calendar · CONCEPT DRAFT for Lead 39

Design only (P-931, Track T, Lead 38's brief; tonight no app code). Written in a cloud builder lane (screens), Opus 5.5 medium, branch `claude/screens-fo3s6-concept` from `origin/main` 2a48711c3, 6 Dec ~16:0x IST. A helper draft (skill screen-concept §A: `concept-draft.md`, never `concept.md`); the challenge is `challenge.md` beside it; the Lead approves (P-223 (4)).

## 0. What is merged, so it is not redone
| Row | State on main 2a48711c3 | Proof |
|---|---|---|
| FO-3s1 tables + `CalendarPort` + fake | merged (`prisma/schema/front-office-calendar.prisma`, migration `20261205060400_shared__fo3s1_calendar`, `ports/calendar.port.ts`, fake, contract) | `tests/check_fo3s1_calendar_schema.ts` |
| FO-3s2 Google adapter + shared OAuth helper | merged #4985, 6 Dec 02:53 UTC (`calendar/google.adapter.ts`, `platform/oauth/oauth.ts`) | recorded replies |
| Part 0 Google client settings | merged (`PLATFORM_GOOGLE_CLIENT_ID`/`_SECRET`, a pair; staging set by CDK, production none yet: `deploy/RUNBOOK-secrets.md` l.23) | settings tests |
| FO-3s4 busy blocks slots, sync job, health job | merged #5322, 6 Dec 05:41 UTC | `check_fo3s4_calendar_sync.ts` 70/70 |
| FO-3s5 My account → Calendar on the fake | merged #5322 | `check_fo3s5_calendar_browser.ts` 23/23, `journeys/j_43.ts` 16/16 |
| FO-3s3 Microsoft | deferred: R1.43-later (P-621, P-916) | — |
| FO-3s45-n two Nits (sync transaction, status guard) | open row, waits on #5322 (now merged) | its own row; not in this concept |
| PF-19gg one Google grant shared by mailbox and calendar | open row (R1.52) | its own row; not in this concept |

**The gap (why R1.43 is still "Not built" for a person, qa/CAPABILITIES.md l.189):** `calendar/adapter.ts` `makeCalendarBinding` binds only the fake, and only on `local`; everywhere else it returns `NOT_BOUND` and the screen says "Calendar connection is not available on this server yet". The file's own header says "In test and production the Google adapter (FO-3s2) is bound here once it is on main" — it is on main since this morning. So on staging no person can connect a real Google calendar, and R1.43's Done when ("a busy event in the connected calendar blocks the slot within minutes; a booking appears there; disconnecting stops both") cannot be walked outside a local copy.

## 1. Job and journey
A staff member (any role, AG-4-40, AG-4-59) connects their own Google calendar on a deployed server, so the public booking page never offers a time they are busy and each booking lands in their calendar. Persona: Case Officer or Owner, on staging first. Activities AG-4-40, -41, -42, -43, -56; journey J-43 (C1 busy blocks, C2 booking written, C3 disconnect stops both).

## 2. Ten layers (STANDARDS §2)
Data: none new (FO-3s1's tables). Rules: none new in booking. Engine: none. Contract: one value added to the callback's outcome set (§6). API: the binding only (`adapter.ts`, `features/front-office-calendar.ts`). UI: one Notice text added on the existing page. AI: none. Governance: tokens sealed by the key ring's AES-GCM box (never the fake box off `local`). Jobs: the health job registers itself once a port is bound (already coded). Deploy: the redirect address registered on Google's client (founder's browser, P-580).

## 3. Business rules
* **BR-1 Bind only when complete.** Off `local`, Google is bound only when the Google client pair AND the secret-box key ring are both set (as `gmailFor`, `features/platform-mailbox.ts` l.18-21); otherwise `NOT_BOUND`, unchanged. Never the fake off `local` (fake-calendar-page's start assert stays). Source: adapter.ts header; FO-3s2 row; PF-24.
* **BR-2 One redirect address, never localhost off `local`.** `publicOrigin()` (`platform/identity/session/links.ts` l.11) + `/api/public/calendar/callback`, not the `?? localhost` fallback of `front-office-calendar.ts` l.26: off `local` with no https `STUDIO_PUBLIC_URL`, `publicOrigin` refuses (503 LINK_HOST_NOT_SET) and the binding stays `NOT_BOUND` (the page's not-available state). Nothing in `deploy/` sets `STUDIO_PUBLIC_URL` today (challenge B1), so staging needs it set (a CDK change the founder merges) before Google binds there. Provider list `["GOOGLE"]` (Microsoft hidden, P-916). Source: routes.ts l.9; FO-3s5 row; challenge B1.
* **BR-3 One Google adapter per server** (made once, as the binding is), the sign-in key unchanged (`signinKeyOf`, HMAC of the ring's current key, same across the 2 production tasks).
* **BR-4 A partial grant is named, not hidden (Not built: R1.43's Done when does not need it; kept as a small UX fix, challenge M2).** Google's consent screen lets a person untick a permission (granular consent). The adapter already refuses it (`google.adapter.ts` l.89-90, "Calendar access was not fully allowed…") but `routes.ts` l.124 maps every refusal to `failed` ("the sign-in did not work"), so the person never learns what to do. The callback gives `calendar=partial` for that refusal only (code `SCOPES_MISSING` on `CalendarRefused`, one new code), nothing stored. Source: Google OAuth granular consent (developers.google.com, "How to handle granular permissions"); EXPERIENCE "one clear next step".
* **BR-5 Health and sync run as on the fake.** No change: once bound, FO-3s4's health job registers (front-office-calendar.ts) and the sync job writes; a refresh Google answers `invalid_grant` → FAILED → one email, one home item.

## 4. Layout (existing page, `my-calendar-page.tsx`; pattern: Workspace section, EXPERIENCE §3)
No new screen, no new element beyond one Notice text. States, all already drawn on the fake: not available · not connected (one "Connect Google" button) · connected (tick list, "Add my bookings to", Save, Disconnect) · needs reconnecting · list unavailable · back-notices. Added: the back-notice for `partial`. Board: `design/states.html` (self-contained, the six states plus the new notice, Sample data).

## 4b. Best in class
Calendly and Cal.com: one "Connect Google Calendar" button, Google's own consent page, back to a list of calendars to check with the primary pre-ticked; when a person unticks a scope Cal.com shows a plain "we need permission to …" line and a Try again button. We match the first (already built) and copy the second (BR-4). Neither stores event titles; we read times only (freeBusy), which beats both on privacy.

## 5. Copy
* `back.partial`: "Not connected: Google was not allowed to do everything we need. Connect again and leave every box ticked on Google's page." (warn tone, Dismiss; Connect Google stays the next action).
* Unchanged: `notAvailable`, `back.connected|not-connected|failed`, `brokenHint`.

## 6. Contract and tests
* `routes.ts` back outcomes: `connected | not-connected | failed | partial` (one value added; `contract.ts` `WORDS.back` gains `partial`).
* `calendar.port.ts` `CalendarRefused` code set gains `SCOPES_MISSING` (append only). `tests/check_fo3s2_google_adapter.ts` l.223 asserts `PROVIDER_ERROR` for the unticked scope today: it changes to `SCOPES_MISSING` in the same PR (challenge M1). The fake needs no change (test 3 runs the Google adapter on recorded replies).
* Tests (each a pass and a fail), `tests/check_fo3s6_google_binding.ts` (unit, no network):
  1. env `test`, client pair + ring + https `STUDIO_PUBLIC_URL` → port is a `GoogleCalendarAdapter`, providers `["GOOGLE"]`, redirect = that origin + callback path; fail: `STUDIO_PUBLIC_URL` unset (or http) off `local` → `NOT_BOUND`, never a localhost redirect; defensive: pair set, ring unset → `NOT_BOUND` (start-up already refuses it, settings.ts l.67).
  2. env `production`, client unset → `NOT_BOUND` and the page's not-available state; fail: the fake is never returned off `local` (asserted by type and by `fake === null`).
  3. Recorded Google token reply missing `calendar.events` → callback 303 to `?calendar=partial`, no row; fail: full scopes → `connected`.
  4. Tokens sealed with the AES-GCM box (ciphertext prefix check), never the fake box, off `local`.
* `tests/check_fo3s5_calendar_browser.ts` gains one step: `?calendar=partial` shows the notice, axe-core clean, Dismiss returns focus.
* Manual, US$0 (FO-3s2's owed sandbox proof): on staging with the founder's Google test user, J-43 C1-C3 walked; screenshots on the lane's copy, one evidence line in the PR.

## 6b. Capability or scaffolding
All capability (P-33): the binding (BR-1..BR-3) is Needed for the proof (J-43 on staging); BR-4's notice is Not built (a small UX fix in the same PR). Nothing scaffolding. The local fake stays as is. Production binds only once its Google pair is set, and PF-19gg (one Google grant shared with the mailbox) should land before that; the PR says so (challenge m2). The staging walk uses a Google account with no mailbox connected (a mailbox disconnect revokes the shared grant, challenge m3).

## 7. Questions (for the tech lead; at most three, recommendation first)
1. **Google's Testing mode ends refresh tokens after 7 days** (Google OAuth docs, "Refresh token expiration": a project in Testing whose consent screen asks for more than basic scopes issues tokens that expire in 7 days). On staging every connection would go FAILED weekly and send "Your calendar needs reconnecting". **Recommendation:** accept on staging (test users only, the email is truthful), and add one line to the R1.43 launch notes that production needs the consent screen "In production" (verification for the sensitive `calendar.events` scope, filed with PF-19mc's Gmail verification per Amendment A) before real firms connect. Alternative: publish the staging client unverified (100-user cap, warning screen).
2. **Staging's public address and Google's return address** (challenge B1). `STUDIO_PUBLIC_URL` is set nowhere in `deploy/`; without it this row keeps staging `NOT_BOUND`. **Recommendation:** one CDK line setting it to staging's https address (pipeline file: the founder merges), and the founder adds `<that address>/api/public/calendar/callback` on staging's Google client (P-580). Unverified: whether Google accepts a load-balancer host name as a redirect. Only the manual proof waits on it, not the merge.
3. **Production's Google client** (RUNBOOK l.23 "production: none yet"). **Recommendation:** set it only after PF-19gg merges and the consent screen is verified (Q1); the code binds wherever the pair is set, so no code waits.

## 8. Definition of ready
Acceptance test named: `tests/check_fo3s6_google_binding.ts` (4 cases) + one step in `check_fo3s5_calendar_browser.ts` + the manual staging J-43 walk. Row text: the brief (`brief.md`). Decisions: P-570, P-621, P-916, P-931; Q1-Q3 above answered by the Lead (none blocks a local build; Q2 blocks only the manual proof). Challenge: `challenge.md`, verdict Build after these changes; B1, M1, M2, m1-m3 applied above.
