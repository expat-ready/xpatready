# FO-3s6 · break report, round 1 · PR #5490 at 5d48b3cc0d36f3afe18b1ca46df664ef75c36737

Breaker, independent of the builder. Scope: the brief's touch list (the Google binding off local, the redirect, sealing, the
`SCOPES_MISSING` → `?calendar=partial` path, the notice and Dismiss focus). Out of scope (not findings): production's
Google client and PF-19gg (shared Google grant on disconnect), FO-3s3 Microsoft, FO-3s45-n.
How: unit scripts with tsx against Postgres 127.0.0.1:54329 (scratch DB, dropped), Google's token replies recorded in
process (no network, US$0); browser on an isolated copy `fo3s6brk` :4447 (stopped after; never :4400). Scripts:
`/tmp/claude-0/s/537480479886/scratchpad/breaker/b1.mts` (binding), `b2.mts` (callback), `b3.mts`/`b4.mts` (page).
The PR's own tests: `check_fo3s6_google_binding.ts` 22/22, `check_fo3s2_google_adapter.ts` 83/83 on this commit.

## Findings

**m1 · Minor · a loopback or odd https STUDIO_PUBLIC_URL still binds Google off local (the "never a localhost redirect" claim is http-only).**
Did: `makeCalendarBinding({ environment: "test", ring, google: pair, publicEnv: { STUDIO_PUBLIC_URL: v } })` for each v (b1.mts).
Expected (brief Done-when 1, adapter.ts:137 comment "never a localhost one"): NOT_BOUND for a localhost address.
Actual: `https://localhost`, `https://127.0.0.1:4400`, `https://[::1]`, `https://0` (→ `https://0.0.0.0`) all bind, with
redirect `https://localhost/api/public/calendar/callback` etc.; `https://*.x` and `https://xn--` bind too; and
`https://staging.x%2F@evil.example` binds with origin `https://evil.example` (userinfo silently dropped by `URL.origin`).
Cause: `httpsOrigin` (adapter.ts:173-175) only checks the `https://` prefix of `publicOrigin()` (links.ts:11-18, unchanged).
Impact: an operator's typo, not an outside attacker (the value is server config); Google refuses an unregistered redirect,
but the break email link (front-office-calendar.ts:50, `calendarBinding().origin`) would carry it. Fix idea: refuse
loopback/unspecified hosts and any userinfo in the raw value off local, plus a test case.

**m2 · Minor · Dismiss can still leave the focus on nothing when the calendar is not available.**
Did: read my-calendar-page.tsx:69-72 with l.84 (`!v.available` renders only the "not available" Notice: no
`[data-calendar-connect]`, no `[data-calendar-reconnect]`, no `#cal-state`).
Expected (the new comment l.67: "never on nothing", WCAG 2.4.3): the focus lands on something.
Actual: both lookups are null, the focused Dismiss button is unmounted, focus falls to `<body>`. Reachable: on a server
where Google is not bound (staging today, B1), `GET /api/public/calendar/callback?...` still answers 303
`?calendar=not-connected` (routes.ts:117), so the notice + Dismiss show over "not available". Fix idea: fall back to the
page's `<h1>` or give the unavailable Notice a focusable target.

**m3 · Minor · a binding left off for a missing piece is silent.**
Did: pair + ring with STUDIO_PUBLIC_URL unset/http (b1.mts "off" rows). Expected (challenge B1 fix: "NOT_BOUND with a
named reason"): something an operator can read saying which piece is missing. Actual: the generic `NOT_BOUND` only
(adapter.ts:182-185); no start-up line names STUDIO_PUBLIC_URL, the ring or the pair. The brief's touch line says
"else NOT_BOUND as now", so this is a gap against the challenge, not the brief. Impact: the founder's staging step (Q1)
has no signal that it worked short of opening the page.

No Blocker, no Major.

## Attempts that held
* **Odd STUDIO_PUBLIC_URL values:** unset, `""`, `http://staging.x`, `https://sta ging.x`, `javascript:…`, `file:///etc`
  → NOT_BOUND. `https://a@b` → origin `https://b` (userinfo dropped, never sent to Google); trailing path/query/hash
  stripped; `HTTPS://STAGING.X` lowercased; IDN `bücher.example` → punycode; surrounding spaces trimmed; `https:staging.x`
  normalised. Redirect is always `<origin>/api/public/calendar/callback`, exactly; the token request carries the same.
* **Missing pieces:** no ring, no client id, empty client id, no secret, no pair, no environment → NOT_BOUND; a pair half
  set cannot start (settings.ts:185). Production with no pair → NOT_BOUND; production with all three binds (stated in
  the PR body l.32: waits on PF-19gg and Google's verification). The fake is never returned off local; local unchanged.
* **Sealing:** stored token is `sb1.v1.…` from the ring (PR test 4 re-run); the bound adapter's `util.inspect` and the
  binding's JSON hold no client secret.
* **Partial path cannot be forged (b2.mts):** partial grant with no cookie or another state's cookie → `failed`, no
  cookie cleared; right cookie → `partial`, cookie cleared, no row; replay of that state → `failed`; forged or random
  state (with its own mark) → `failed`; `error=access_denied` → `not-connected`; an extra `calendar=partial` query field
  → 422 by name; a `scope=` query claiming every scope does not matter (the token reply's scopes are read). Only
  `google.adapter.ts:90` throws `SCOPES_MISSING`; `connections.connect` never does.
* **Nothing stored on partial:** a connected person whose re-sign-in comes back partial keeps the existing row byte for
  byte; no new row.
* **Logs:** every console channel captured across 13 callbacks: nothing logged; no access token, refresh token, code or
  client secret in any line. The isolated copy's API log (2210 lines) holds no `code=`, `state=`, `sb1.`, token or secret.
* **Page query word (b3.mts, 1024 px):** only exact `partial` shows the notice; `PARTIAL`, `partial%20`, `%20partial`,
  `partial%00`, `p%C3%A1rtial`, RTL-override prefix, `__proto__`, `constructor`, `toString`, `hasOwnProperty`, `valueOf`,
  empty, HTML/script text and 5000 characters → no notice, no console error; repeated `calendar=` takes the first.
* **Dismiss focus:** keyboard and mouse on Not connected → Connect Google; on Connected → the `h2#cal-state` heading;
  URL loses `calendar=`; Back after Dismiss does not bring the notice back; reload keeps it while the word is in the URL.
* **Layout and access:** axe-core (WCAG 2.2 A/AA) clean on `?calendar=partial`; 320 and 512 px (200 % of 1024) with the
  partial and failed notices: no sideways scroll, nothing past the edge.
