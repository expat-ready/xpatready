# PF-26s ("Export personal data" on a record) — not ready: question for the tech lead

Runtime lane, plan-even-108 lane 9, 4 Dec. Checked on origin/main a914b787b before building (`/next` §2: a new screen part
without a place to go is not ready; never deviate silently).

**What the row says.** One action in the record's "More" menu on a lead, prospect, client or past-client record; "one line
in FO-4's record-screen menu file"; new files under `web/src/modules/front-office/person-export/`. Design: shape.md part 6
and journey j_34 (screens/PF-26/shape.md).

**What main has.**
1. **No "More" menu.** `web/src/modules/front-office/sales/lead-page.tsx` and `prospect-page.tsx` have no record menu; the
   only menu is the prospect's "Move to…" (`prospect-actions.tsx`, `MoveMenu`). So there is no "one line" to add: the
   menu itself is new UI on two pages, which no approved concept draws (FO-4's concept r2 has no "More" menu either).
2. **No client or past-client record screen.** `front-office/routes.tsx` routes leads, prospects, retainers, conflict
   checks and bookings; no person or client record page. j_34 step 1 opens "Client B's record (FO-4)", which does not exist.
3. **The API is switched off until whole.** `POST …/people/:personId/exports` answers 503 "Not available yet" until every
   module in `REQUIRED_MODULES` registers (`front-office.services`, `case-side`, `client-money` are not on main; another
   lane builds them). The Done-when journey ("exports and downloads the file") cannot pass on main until they merge. The
   ready, expired and failed states could be tested by seeding `platform_person_export` rows and the file.

**Recommendation (one choice for you).**
* (a) **Recommended:** a small concept addendum first (P-223 (4): your approval after one challenge): a "More" button in
  the header of the lead page and the prospect page (Radix dropdown, the `MoveMenu` pattern, `MenuRoot`), holding only
  "Export personal data" for now, shown when `GET …/exports/allowed` answers 200; the dialog, "Preparing export…",
  "Download (expires <date>)", "Export failed" + "Try again", and "This download has expired" + "Request again" as
  shape.md part 6 says; while the API answers 503, the dialog says "Not available yet" in the API's words. Client and
  past-client records get it when their record screen exists (a named gap in the PR, not built here). Then PF-26s is
  built in one PR (~300 lines, more than the row's 250 because the menu is new), its browser check seeding export rows
  for the states the 503 gate hides, and j_34 waits for the exporters and CS-X1.
* (b) Wait: build PF-26s after the exporters and CS-X1 merge and a person/client record screen exists.

Nothing built; no code changed. Next step after your answer: the runtime lane builds it on this branch.

## Fresh challenge of concept-addendum.md (4 Dec)

Fresh challenger (skill screen-concept §B), did not write the addendum. Read on branch claude/runtime-pf26s against the code on
it: `api/src/platform/person-export/{service,routes,registry}.ts`, the PF-26 migration, `features/platform-person-export.ts`,
`tests/check_pf26_person_export.ts`, the lead and prospect pages, `prospect-actions.tsx`, `menu-root.tsx`, `controls.tsx`,
`step-up.tsx`, `platform/session.ts`, and the menu-to-dialog code already on main (`runtime/filing-changes.tsx`,
`pages/workspace/sources.tsx`). Paths below are under S = `prototype/studio/` unless named. Scope as the Lead set it; no
objection adds scope.

### Verdict
**Build after these changes.** The shape is right and most API claims hold; one claim (the download "link") cannot work
with the staff session, one test cannot reach its state on main as worded, and two states are mis-mapped or silent.

### Objections

**Blocker**
1. **"Download" as a link to `…/exports/:id/download` gets 401, never the file.** *Needed for the proof.* The staff API is
   authorised by a Bearer header that `staffApi` adds (`web/src/modules/platform/session.ts:89`); a plain `<a href>` sends
   no header, so the browser navigates to (or saves) a 401 problem body. Fix: a button that fetches with the token and
   saves the blob, the pattern already on main (`web/src/modules/front-office/booking/calendar/agreement.tsx:89-91`), and
   reads a non-200 as a problem: 410 → "This download has expired" + "Request again" (as §4 says), 409 `NOT_READY` /
   `FAILED` and 500 `FILE_MISMATCH` → the API's own detail (`service.ts:208-212`) with "Request again". Keep the words
   "Download (expires <date>)" on the button.

**Major**
2. **Test 1 cannot get a 200 on main, and the "fake exporters through the module seam" route does not exist.** *Needed for
   the proof.* The registry is filled only in-process at start-up (`features/platform-person-export.ts:29`,
   `features/front-office-person-export.ts:42`; `registry.ts` has no route); the API test reaches 200 only by building
   its own Nest app with stubs (`tests/check_pf26_person_export.ts:86-129`). The browser check runs against the lane's
   started Studio, so `allowed` answers 503 for everyone with the key. Taking "or the 503 path" leaves the Ask state, the
   required Why and "Preparing export…" untested. Fix: in test 1 fulfil `GET …/exports/allowed` (200) and `POST …/exports`
   (201 with a QUEUED view, the shape `service.ts:89`) with `page.route`, as `tests/check_csk1s_clients_browser.ts:234`
   does, and say in the test's line and the PR that these two answers are stubbed (P-33: the real 201 is proven by
   `check_pf26_person_export.ts:134`). Also assert that an empty or spaces-only Why sends no request (route counter = 0).
3. **A 503 on Send is not always "Not available yet".** *Needed for the proof.* `request()` answers 503 for two reasons:
   `NOT_AVAILABLE_YET` (`service.ts:134`) and `NOT_STARTED` "Export failed · The export could not be started. Try again."
   (`service.ts:175`, the queue refused the job). The addendum sends every 503 on Send to "Not available yet", which tells
   a user the feature is off when the right answer is "try again". Fix: branch on `problem.code`: `NOT_AVAILABLE_YET` →
   Not available yet; `NOT_STARTED` → the Export failed state with "Try again"; any other → the API's message in the
   dialog. (The "gate closed between page load and Send" case cannot happen in one process: the registry only grows at
   start-up. Harmless, but drop the claim.)
4. **The status line that carries the result is silent to a screen reader.** *Needed for the proof.* The result arrives
   later, after the dialog may be closed (§4 "Preparing export…" → "Download (expires …)"), on a line under the header.
   Nothing says it is announced; WCAG 4.1.3 needs a status message, and axe-core will not catch its absence. Fix: the
   line is one `role="status"` (polite) element that stays mounted while the page shows and changes its text in place;
   test 5 asserts the role and that the text changes from "Preparing export…" to "Download (expires …)" (seeded row
   moved, or a routed poll answer).

**Minor**
5. **Menu-to-dialog focus and modality.** *Needed for the proof.* A Dialog opened from a menu item has no Radix trigger, so
   on close Radix focuses nothing unless told. Fix: `Dialog returnFocus={() => moreRef.current}` (`controls.tsx` Dialog
   prop) with the heading as fallback (`useReturnFocus`, `prospect-actions.tsx:34-45`); and `MenuRoot modal={false}` as the
   two menus that already open dialogs or act from items do (`runtime/filing-changes.tsx:112`, reason at
   `pages/workspace/sources.tsx:122`), not the `MoveMenu` default. MenuRoot itself (PF-31) is the right root; the Dialog
   already closes with its tab (`controls.tsx` Dialog `open && shown`).
6. **There is no Reception role on main.** *Needed for the proof.* Roles holding `agent/prospect:show` are OWNER, ADMIN,
   CASE_MANAGER, CASE_OFFICER, BILLING_FINANCE, READ_ONLY (pf3 migration); the key is on OWNER, ADMIN, CASE_MANAGER only
   (`prisma/migrations/20261201014200_platform__pf26_person_export/migration.sql:86`). Test 4 as worded cannot seed its
   user. Fix: a Case Officer (the API test's no-key user, `check_pf26_person_export.ts:67`), and say "Reception" maps to
   it in the test line.
7. **Test 4's second half proves nothing about the menu.** *Needed for the proof.* A Case Manager with `view.own` who
   cannot see another's lead gets "Lead not found" from the page itself (`lead-page.tsx:127-135`), and `canSee` uses the
   same own-versus-all rule on the same leads and prospects (`service.ts:113-119`), so no page shows a person whose
   `allowed` is 404. Fix: keep the 404 as one direct API call in the browser check (or drop it; the API test covers it,
   `check_pf26_person_export.ts:141`), and keep the hidden-while-404 rule in the component as a unit of §3's table.
8. **Seeded rows (test 3) need more than rows.** *Needed for the proof.* The table forces RLS (`migration.sql:80`), refuses
   deletes (no-delete trigger) and requires a file key, sha256, size, expiry and records for READY/EXPIRED (`facts` check);
   a READY row whose file is not stored answers 500 `FILE_MISMATCH` on download (`service.ts:211-212`). Fix: seed under the
   firm's scope, a fresh person per run, and either store the file through the files store or assert the state line only
   (no click). Note: list, read and download never call the 503 gate (`service.ts:181-217`), so these states are
   reachable on main, as the addendum says.
9. **"The firm's date format" does not exist.** *Not built.* No date-format setting is on main (settings.ts, web). Fix: the
   sales module's own date label (`web/src/modules/front-office/sales/time.ts:14`), and say so.
10. **A QUEUED export that lost its build shows "Preparing export…" forever.** *Needed for the proof.* The API closes a
    QUEUED row only on the next request after 30 min (`STALE_MS`, `service.ts:83, 163-165`); the view stays QUEUED, and
    the 5 s poll never ends. Fix: past `createdAt + 30 min` the line says the API's failure words with "Try again", and the
    poll stops; poll only while the workspace tab shows (`useTabActive`) and the state is QUEUED. Polling the list (one
    query that also feeds the line) is simpler than `exports/:id`.
11. **The Why check must trim.** *Needed for the proof.* The API trims before `min(1)` (`service.ts:71-72`); a Why of spaces
    passes a plain "empty?" check and comes back "Say why you are exporting this person's data." instead of "This is
    required." Fix: trim before the required check; field errors from the API come as `fields.reason` (`e.field("reason")`).
12. **Possible match: the line gives no way to "export that record too".** *Needed for the proof (AG16-60, shape part 6).*
    `possibleMatch` is `{ personId: string | null; line }` (`sales/contract.ts:31`); there is no person page to open.
    Fix: word it truthfully, "Possible match: <line>. That record is exported from its own lead.", nothing more.
13. **Size: about 400-450 lines, not 300.** *Not built.* The status line (a component on two pages), the fetch-and-save
    download and the code-mapped refusals are not in §7's count, and a 5-test browser check with seeding, routes, axe and
    three widths is nearer 200 than 100 (`tests/check_csk1s_clients_browser.ts` is 293). Fix: state the real estimate in
    the PR; no split needed (one screen part).

### What is sound
* The API order and words: the key guard (403) runs before the handler (`routes.ts:16`); `allowed()` checks the person
  (404; also 409 `LINEAGE_TOO_LONG`, covered by "any other answer → not shown") before the module gate (503)
  (`service.ts:148-151`). So a 503 reaches only someone who would be offered the action. The 503's title and detail are
  quoted exactly (`service.ts:134`).
* Paths: the routes are `/api/front-office/people/:personId/exports[/allowed | /:id | /:id/download]` (`routes.ts:11-28`);
  `staffApi` adds `/api` (`session.ts:92`), so the web calls `/front-office/people/<id>/exports…`, as the lead page already
  does for PATCH people (`lead-page.tsx:60`).
* The list scope is the requester's own exports of this person, newest first, 20 (`service.ts:180-185`); `state` reads
  EXPIRED once the days pass (`service.ts:92`); download is the requester's only and answers 410 when expired
  (`service.ts:208`). Reason rules: 1-300 characters, one line, letters or digits (`service.ts:64-76`).
* The prospect's `person` is its subject person, null for a company (`api/src/front-office/sales/prospects.ts:237`), so
  "no button on `person: null`" is right.
* The place (header "More", not the Actions panel of stage moves), `MenuRoot`, the platform `Dialog`, no flash while
  loading, and the honest gap (no client record, `Completes:` none, j_34 waits) are right and in scope.

### Back-end plan (element → record → API → rule → test)
* "More" shown → none → `GET /front-office/people/:id/exports/allowed` 200 or 503 → key + `canSee` + gate → tests 1 (routed
  200), 2 (real 503), 4 (Case Officer, real 403).
* Ask → `platform_person_export` (QUEUED) → `POST …/exports {reason}` → reason rules, `NOT_AVAILABLE_YET` vs `NOT_STARTED`
  → test 1 (routed 201; no request on empty/spaces Why); API test for the real row.
* Status line → the same rows → `GET …/exports` (own, newest) → QUEUED / READY / FAILED / EXPIRED, stale after 30 min →
  test 3 (seeded rows), test 5 (`role="status"`).
* Download → the row and its file → `GET …/exports/:id/download` with the Bearer header → requester only, 410 expired,
  409, 500 mismatch → test 3 (stored file, or line only; 410 on an expired-by-time READY row).
* No migration, no API change.

### Questions for the founder
None. Every point above is a build detail or a test the Lead can settle.

### Lead response

### Agreement

### Build discoveries
