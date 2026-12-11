# PL-8 part 1 (public status page, CR-352): break report

Breaker run, 11 Dec 2026, against branch `claude/runtime-pl8-status` at 471c552f8c. Isolated copy `pl8b` on :4710
(`AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`), stopped at the end. US$0, no outside call, no model call.
Platform Owner seeded and signed in the same way as `tests/check_pl8_public_status_browser.ts` (`POST /api/system/session/local`).
Browser: Playwright Chromium from the studio's own `node_modules`, with axe-core.

Note: while this run was going, the branch moved to 5ca680dfa6 ("review round 1"), and someone else had uncommitted edits
in the same checkout. The running copy was started from 471c552. For each finding I say whether 5ca680d changes it (from reading its diff; I did not re-run it).

## Findings

**B1 (Major): once the firm maintenance cover has come up in the tab, it covers `/status` and stays there.**
Steps: maintenance on. Open `/status` fresh: no cover, the banner shows (this works). Click the footer's Pricing link
(an in-app move). Pricing calls `/api/runs`, `/api/session` and others, which answer 503, so the cover comes up (as expected). Now press Back:
the address is `/status`, but the full "ExpatReady is down for maintenance" cover sits over the status page. 65 s later it is still there,
and it stays until maintenance ends or the page is reloaded.
Expected: the public status page is never covered, which the PR's own browser check P2 states. Cause: the gate leaves out only `/system`:
`web/src/components/maintenance-page.tsx:60` `const shown = !!a && !/^\/system(\/|$)/.test(path);`. The check only tries a fresh load,
so it misses this. Unchanged in 5ca680d. Screenshot: taken at run time, not kept (the scratch folder is outside the repository).

**B2 (Major): during maintenance the page says "Every part is working." and lists App as Working.**
Steps: maintenance on, and the email and files check rows are STAND_IN or WORKING (the copy's own checks write them within 5 min).
`/status` shows "Under maintenance" and then "Every part is working." App ("Signing in, cases and the firm's pages") and
Client links show Working. At the same moment `GET /api/platform/me` and every other firm route answer 503 MAINTENANCE_MODE.
Expected: while maintenance is on, App and Client links should not read Working, or at least the summary should not say every part is working.
The public is told two opposite things. Cause: `api/src/platform/status/public-status.ts` readParts never looks at maintenance,
and `public-status-page.tsx:47` builds the summary from the parts alone. Unchanged in 5ca680d: App now also follows the
firm-sign-in row, but not maintenance.

**B3 (Minor): "Checked at Dec 11, 2026, 1:12 p.m.." has two full stops** (en-CA time already ends with "p.m.").
`contract.ts:20` at 471c552. **Fixed in 5ca680d**: it now adds a full stop only when the time does not already end with one.

**B4 (Minor): an answer that passes the shape check but is wrong shows false good news.**
Steps: the browser answers `/api/health/status` with
`{"asOf":"not a date","maintenance":{"on":true,"messageEn":"e","messageFr":"f","estimatedEnd":"garbage"},"parts":[]}`.
The page shows "Expected back: Invalid Date · Retour prévu : Invalid Date", "Every part is working." (`[].every(...)` is true) and "Checked at Invalid Date."
Expected: the "could not be read" notice. The zod schema (`contract.ts` PublicStatus) accepts any string for the dates and
any number of parts, including none. Our own server never sends this, but a proxy or captive portal answering 200 JSON could. Unchanged in 5ca680d.

**B5 (Minor): a read that never answers leaves "Reading the status…" up for good.**
Steps: the browser holds `/api/health/status` open with no answer (a stuck proxy). After 8 s the page still says "Reading the status…".
`readStatus` (`contract.ts:33`) sets no timeout, and react-query will not ask again while that read is still waiting, so the minute refresh never comes.
Expected: after a few seconds, the "could not be read" notice. The server side has its own 5 s limit for each part, so only a network stall shows this. Unchanged.

**B6 (Minor, wording): the cover says "Aucune heure de fin n'a été indiquée."; `/status` says "…n'a été donnée."**
Two French wordings for the same fact during the same maintenance (`contract.ts` STATUS_COPY.noEndFr and the PF-113 cover's copy).

## What held
- **No sign-in needed:** `GET /api/health/status` answers 200 JSON with no sign-in. `HEAD` also answers 200.
  OPTIONS, POST, PUT, PATCH, DELETE and TRACE answer 404.
- **Odd paths:** `/api/health/status/` and `/api/health/STATUS` answer the same JSON. Query strings, including `__proto__=1`, are ignored.
  `//api/health/status` and `/API/Health/Status` return the SPA's HTML. That is how every `/api` path behaves on main, not something new here.
  `/api//health//status`, `%73tatus`, `./status` and `.json` all answer 404 problem+json.
- **Headers:**
  - `x-actor`, `x-staff-session`, `x-system-session`, Basic auth, `Origin` and `X-Forwarded-For` do not change the answer.
  - A Bearer token (junk, a junk JWT, or a real system-staff token) answers 403 "link-only" or "system-session-elsewhere".
    That is the same as `/api/health` and `/api/health/ready` on main, and it leaks nothing.
  - No CORS header is sent.
  - `Cache-Control: no-store` is set.
- **Nothing leaks:** the only keys are asOf, maintenance(on, messageEn, messageFr, estimatedEnd) and parts(id, state).
  There is no firm data, id, email, region, commit or error text. With every check reading NOT_WORKING or missing, nothing extra comes out either (unit S5, 19/19 passed).
- **Load:** a burst of 3000 requests, 150 at a time, all answered 200 in 5.3 s. Database transactions went up by 177 in that time,
  against about 21 a second at rest, so the burst added no visible database load. The 30 s shared reading held: asOf stayed the same within each window.
- **Maintenance on:**
  - The route still answers 200 while firm routes answer 503.
  - Messages up to 500 characters with `<img onerror>`, `<script>`, `"><svg onload>`, Arabic text and one long unbroken word
    show as plain text: no dialog, no injected element.
  - `overflow-wrap:anywhere` holds: no sideways scroll at 1440, 1024 or 375 px, or at 200 % zoom (640 px at 2x).
  - axe-core finds 0 violations at all four sizes.
  - Bidi and control characters are refused when maintenance is turned on (422 "Write it as ordinary text."), so they never reach the page.
- **Banner timing:** with the page open, new messages and an end time showed after 60 s, and turning maintenance off removed the banner after 60 s, both well within 2 min.
  The expected end shows in both English and French.
- **A fresh load of `/status` during maintenance:** the page calls only `/api/health/status`, and no cover appears.
  Going to `/trust` in the tab keeps it clear too.
- **Bad answers:** `{}`, HTML with status 200, an unknown part id, a network failure and a 503 MAINTENANCE_MODE answer each show "The status could not be read just now". The page is never blank.
- **Keyboard:** the Tab order is Trust, then Pricing, Terms, Privacy, Data Processing, Status. Each has a visible focus outline, and there is no trap.

Verdict: the API holds (no leak, no load, open during maintenance). Two Major findings are in the page: B1, the maintenance cover sticking over `/status` after an in-tab Back, and B2, "Every part is working" shown during maintenance.
