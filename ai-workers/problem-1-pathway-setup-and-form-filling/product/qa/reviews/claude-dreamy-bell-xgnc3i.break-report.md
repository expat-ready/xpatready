# Break report: QA-896 (R1.3 Walls between firms) staff-session door, branch claude/dreamy-bell-xgnc3i @ 6e6763eb1b

Breaker: claude (permissions break), 6 Dec. Copy: `isolated.sh brk896 4731 start --ttl 60 PLATFORM_IDENTITY=local`, stopped after
(database and files removed). Live AI off, US$0. Code read and run: `studio/api/src/features/case-firm-door.ts` (lines 104-136),
`studio/web/src/lib/api.ts:45`. Firms: A = sample-firm (user-O officer, user-P client), B = sample-solo (user-S, user-Q client).
The author's check `tests/check_qa896_staff_session_door.ts 4731 xr_studio_brk896`: 20 passed, 0 failed on this copy.

Scope: the fix claims to narrow, not close: with no header the Studio's simulated-person door is as before (Known gap Q2,
QA-622) and is not a finding. Below, "B session" = a valid local staff session of sample-solo sent as `x-staff-session`.

## Findings

**m1 Minor: existence oracle for another firm's case ids (new with this change).** With a simulated *client* persona plus a B
session, `GET /api/runtime/cases/<id>` answers two different problem `type`s:
* A's real case (`user-Q` or `user-P` + B session): 404, `type …/problems/not-found` (the door's `notInFirm("case")`, case-firm-door.ts:122).
* a made-up uuid, or B's own case that is not this client's: 404, `type …/problems/404` (the route's own answer).
So a caller can tell "this uuid is a case in another firm" from "no such case". Without the header both read `…/404` (tag A,
route 404). Low impact: ids are random v4 uuids and Q2 lets the same caller read A's case anyway; it still breaks "the same
answer as another firm's lead" for anyone who compares bodies. Staff personas give `not-found` for every id (decided on the
person's firm alone), so no oracle there. Repro: `curl -H 'x-actor: user-Q' -H "x-staff-session: $tB" /api/runtime/cases/<A id>`
vs `<random uuid>`; compare `.type`.

**m2 Minor: after signing in, A's case reference stays on screen (cache not dropped).** `setStaffToken` drops only the `["fo"]`
and `["pf"]` queries (`web/src/modules/platform/session.ts:27,36`); the `["runtime", …]` answers are neither dropped nor keyed by
the session. Walk (1440 px, Chromium): no sign-in, person Case officer, open `/cases/<A>` (A's case shows, Q2) → client-side to
`/account` → local sign-in sample-solo → client-side back to `/cases/<A>`: the error box says "This case could not be opened ·
No such case.", but the breadcrumb still reads "Cases › Q896-A-mxc7fgzl" (A's reference), unchanged after back/forward and 8 s
(screenshot `w2-later.png`, scratch). Client name and forms are gone. A reload clears it.

**m3 Minor: the case list shows the wrong words for the new refusal.** B session + person Case officer (A's) on `/cases`:
the server answers 403 `SIMULATED_PERSON_OTHER_FIRM` ("Choose a person of your own firm"), but `web/src/runtime/cases.tsx:180`
maps every 403 to "Cases are for the case officer · Clients open their questionnaire from the link their officer sends", which
is false for a case officer and does not say to pick a person of their own firm. `/cases/new` and `/cases/<A>` show the
server's words correctly.

**m4 Minor (by design; record for QA-896's closure, not this PR's to fix): the narrowing is per tab and per valid session.**
* A new tab (typed URL, `window.open(…, "noopener")`, i.e. a middle-click or Ctrl-click) has no sessionStorage token, so
  `/cases/<A>` shows A's reference and Client A in full while the first tab is still signed in as B. A tab opened *with* an
  opener keeps the token and shows "No such case".
* A session ended by another sign-in (SIGNED_IN_ELSEWHERE), revocation, deactivation, a firm lock or Cognito's
  KEYS_UNAVAILABLE is a 401 from `authenticate`, read as "no session" (case-firm-door.ts:132): measured, old B token +
  `user-O` on A's case → 200 with A's case; new B token → 404. The browser keeps sending the ended token until a staff panel
  ends it, so in that window the QA-896 symptom returns. Both are Q2/QA-622 (an attacker can always drop the header); worth one
  line in QA-896's closing note so qa's walk does not read "closed" for the new-tab path.

No Blocker or Major found.

## What held

* The claimed walk: local sign-in at `/account` as sample-solo, default person (no stored person, Configuration author) and
  Case officer: `/cases/<A>` shows "This case could not be opened · No such case.", nothing of A (screenshot `w1-userO.png`).
  Every `/api/runtime/*` call from that tab carried `x-staff-session` (10/10 captured).
* B session + A's person on non-case routes: `items/<A item>`, `items/<id>/answer-sheet`, `filings/<A filing>/addable-forms`,
  `form-copies/<id>`, `openable`, `next-case-number`, `firm`, `POST cases` (with a full valid body): all 403
  SIMULATED_PERSON_OTHER_FIRM, decided on the person, so a made-up item id gets the same 403 (no oracle).
* B session + B's own person (`user-S`) on A's ids through those routes (QA-897 question): 404 "No such item/copy/case", nothing
  of A. Same answers with no header, so pre-existing and held by the handlers' own firm filters, not by this change.
* Path tricks: trailing slash → 404; `%2D` inside the uuid and `<id>%2Fprepare` skip `CASE_IN_PATH` but fall to the person's
  firm → 403 (staff) or the B-tagged handler → 404 (client); `;x=1`, `//`, `/./`, `%72untime` → Express 404; upper-case
  `/API/RUNTIME/…` → the web app's HTML, never the API.
* Header forms: `X-STAFF-SESSION` works (Node lower-cases); duplicate headers are joined by Node into one invalid value → read
  as none (same as omitting, no widening); `Bearer <token>` → none; over 8 KB never looked up; a B token in `Authorization` →
  403 link-only (ConfigReadGuard), unchanged. Duplicate `x-actor` → 401.
* Identity port: the local port refuses every malformed token as 401 (no 500 found); a real DB failure would surface as 500
  (fails closed). The token never appeared in the copy's api.log.
* Cost: 41 ms/req without the header vs 41-44 ms/req with it (40 sequential); 20 parallel all 200.
* Link routes (`/api/link/me` with the header) ignore it (401 as before).

Verdict: Pass (four Minors, none blocks the fix as scoped).
