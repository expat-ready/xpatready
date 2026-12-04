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
