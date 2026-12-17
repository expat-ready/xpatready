# Break report: CP1-PORTAL-SWITCH-UI (QA-1265; R1.62 Client portal), focus permissions

Commit a5a0406776 on `claude/screens-portal-switch`. Isolated copy `brkswui` on :4449 (`AI_LIVE=off PLATFORM_IDENTITY=local`), stopped afterwards; :4400 not touched.
Data: `seedSampleFirms` plus the `cp1Family` Sample family (Client A's portal set up). Staff: user-R (Owner and Case Manager), user-O (Case Officer), user-T (Case Manager only, not on the case's team), user-S (Owner of sample-solo).
Each step ran in Playwright (Chromium) against the built web, with curl and SQL underneath. Sample data only, US$0.

**Verdict: no Blocker, no Major. 4 Minor in the screen, none in the API.** The server decides in every case tried, and no refusal wrote anything.

## Findings

### m1 (Minor): the case switch's "Follows the firm's default" line goes stale when the default changes while the page is open
Steps: set the default off. Open a new case as the Owner (Details open): it reads "Follows the firm's default (off)." In another tab or through the API, set the firm default on (PUT /api/platform/portal/default {on:true}). Stay on the case page and close and reopen Details.
Expected: the page says the value is now set on this case. The server keeps the old value on every case that followed the default (`setDefault` stores `portal_on=false` on the case).
Actual: until a reload the page still says "Follows the firm's default (off)". The server answers `{portalOn:false, setOnCase:true, firmDefault:true}`. The on/off value shown is still right; only the line saying where the value comes from is wrong. The query client has `refetchOnWindowFocus: false` (web/src/lib/api.ts:68) and nothing re-reads the switch (portal-switch.tsx:44 query key).

### m2 (Minor): when a person loses the key while the page is open, a refusal leaves a working switch, a stale value and a dangling description
Steps: user-T (Case Manager, holds agent/portal:configure-visibility, the case visibility key) opens the case page and sees the switch On. End user-T's role grant in SQL, which has the same effect as an Owner removing the role. Click the switch, then click it again.
Expected: the server's words, and the stored value or no control, because the person can no longer read or change it.
Actual: the server's 403 words show (good) and nothing is saved (good). The re-read is also refused with 403, so `q.isError` turns true while React Query keeps the old `q.data`. The result:
- the switch is still drawn, focusable and clickable, with `aria-checked="true"` (the last value read, not a stored value the server confirmed). Each further click sends another PUT and gets the same 403.
- the words line (`portal-switch-words-<id>`) disappears, but the button's `aria-describedby` still points to it (checked in the browser: the target element does not exist).
- the state attribute reads `error` while the control still shows On.
Code: portal-switch.tsx:66-76. The `isError` branch replaces the words, but line 76 still draws the control whenever `s` exists. Screenshot: scratchpad `s2-keylost.png` (described: red line with the 403 words, toggle still showing On).

### m3 (Minor): Settings › Advanced shows the refusal twice when the policy key is lost while the page is open
Steps: as the Owner, open /platform/advanced. Remove agent/portal:configure-policy (the policy key) from OWNER and ADMIN in SQL. Click "Client portal for new cases".
Expected: the server's words, once.
Actual: two identical `role="alert"` lines, "You need the "Portal: configure policy" permission. Ask your firm's Owner or Admin.": one from the refused PUT (`problem`, line 111) and one from the refused re-read (`q.isError`, line 110). A screen reader announces both. As in m2, the control stays drawn, live, with the last value (line 113). Screenshot: scratchpad `adv-policy-lost.png`.

### m4 (Minor): a 401 during a change removes the switch silently; the server's words never show
Steps: on the Owner's case page, make the PUT return 401 `{code:"SIGNED_IN_ELSEWHERE", detail:"You signed in on another device."}` (a Playwright route; same path as a revoked session). Click the switch.
Expected: the person learns the change was not saved and why, or sees the sign-in card.
Actual: `staffApi` ends the session, `useMe` stops, `may` turns false and the whole section unmounts (portal-switch.tsx:49) before the "Not changed. Try again." line can render. The runtime case page shows no sign-in card. The only hint left is "Notes: Sign in to see notes". Nothing is saved, so the stored state is not at risk. Screenshot: scratchpad `s3-401.png`.

## API (CP1-PORTAL-SWITCH): checked, nothing found
- Roles: Case Officer gets 403 on all four routes. Case Manager (user-T) gets 200 on the case routes (holds the visibility key per platform_role_permission) and 403 on the default. Owner gets 200 on all four. No token gives 401 "not-signed-in"; a forged token gives 401 "token-refused".
- Another firm: sample-solo's Owner gets 404 "No such case." on GET and PUT for a sample-firm case. Its own default stays separate (sample-firm on, sample-solo still off).
- Malformed ids: GET and PUT both return the same 404 "No such case." for: padded, `not-a-uuid`, the all-zero UUID, a 5,000-character id, a SQL quote, and `../../portal/default` (Nest route 404). An upper-case UUID is normalised to the same case: by design.
- Wrong bodies: all refused, nothing saved: `{"on":"true"}`, `1`, `null`, `{}`, an extra field, `__proto__`, `{"On":…}` and an array give 422 with plain words; `null`, `true` and garbage give 400 "not valid JSON"; no body or text/plain gives 422.
- Keys are re-read on every request: ending a grant gives 403 at once and `/platform/me` returns `keys: []`.
- Concurrency: 20 PUTs at once on one case (alternating on and off) plus 10 at once on the default: all 200, no deadlock, 5 switched_on + 5 switched_off audit lines, one `default_kept_on_cases` line, stored values consistent.

## What held (screen)
- Drawn by key: Case Officer and Case Manager see no "Client portal for new cases" on Advanced. The case switch is absent without the visibility key (builder's U2; re-checked with the key removed: absent after reload).
- Refusals show the server's words where the person acted: 403 and 422 (replayed) in the browser. A network abort gives "Not changed. Try again." and the stored value is re-read. A GET 500 gives "Could not read the client portal switch. Reload the page." with no control.
- Double click: one PUT on the default; the builder's check covers the case switch.
- Two tabs: tab B, still showing Off, clicks after tab A turned it On. The absolute `{on:true}` leaves On with no flip back. The toast names the result.
- Client portal after each change: three keyboard (Enter) flips Off, On, Off. Client A's `GET /api/portal/cases/:id` returned `portalOn` false, true, false, and portal Home listed 0, 5, 0 of the case's to-dos.
- Keyboard: Enter and Space flip the switch. Focus stays on the switch after a flip and after a refusal. Toast "Client portal turned off for this case" is in the polite live region.
- Layout: no sideways scroll at 1024 px, at 1024 px with 200 % zoom (512 CSS px) or at 1440 px with 200 % zoom (720 CSS px), on the case page or on Advanced. Control height is 36 px. axe found nothing on the switch section in its error state.
- No page errors in any run.

Out of scope, not checked: uploads, PDFs, 100 programs / 400 combinations, rules and hierarchy (this row adds none of them).
