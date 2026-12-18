# SALES-ROLE: break report (R1.1, the Sales / Intake starter role, founder P-1049)

Branch `claude/eager-volta-1gocp7` at commit 3566e2f80a. I ran an isolated copy on my own port: `tools/isolated.sh brk_sales 4449`
(Local identity, Live AI off, US$0, stopped afterwards). It had the Sample firms, the front office, one won client and its
case opened by the Owner (user-R), and an unconverted prospect. The Sample case officer user-O was switched to `SALES_INTAKE`
by SQL, as tests/check_sales_role.ts does. Case-side calls used `x-actor: user-O` plus `x-staff-session: <token>`. Platform and
front-office calls used `Authorization: Bearer <token>`. I swept every route the code declares (the tests/lib/routes.ts finder):
451 GET, and every POST/PUT/PATCH/DELETE route, in both header modes. Then a headless Chromium look at 1440 px, 1024 px and
720 px (200 % zoom), with the keyboard only. No concept.md exists for SALES-ROLE. Scope is the brief's job list and the PR body.

## Breaks

| # | Severity | Attempt | Expected | Actual | Where |
|---|---|---|---|---|---|
| 1 | **Major** | Sales session: `GET /api/runtime/cases?client=user-P` (any client login; every list row already shows it in `"client"`) | The case list only: number, client, type, status. No case-page detail. | 200. Every row adds `people`: every person on the case, with name and role. Sample family case: `[{"label":"Priya Raman","role":"principal"},{"label":"Arjun Nair","role":"spouse_or_partner"},{"label":"Meera Raman","role":"child"},{"label":"Kiran Raman","role":"child"}]`. With `take=100` and the cursor, this pulls the people on every case of every client. That is the case page's people panel, which Sales may not open (`GET /cases/:id` answers 403). The test DW4 accepts this ("no people list unless one client is asked for"). | api/src/runtime.ts:1249 (the `client ? { people }` branch), opened to Sales by runtime.ts:1224/1255 `listsCasesOnly` |
| 2 | Minor | Sales session: `GET /api/runtime/cases?q=Arjun` (a dependant's name); `?q=<IRCC application number>` | The search covers what the list shows. | 200: it returns C-2026-00001, whose list row shows only the principal "Priya Raman". Sales can confirm whether a named family member, or an IRCC application number, is on file. The client-list search covers names and client codes only. | runtime.ts `searchWhere` (A24-2), reached through `listsCasesOnly` |
| 3 | **Major** | Browser at /cases as Sales; click **Open a case** | A read-only list shows no write action. SA-6-56 rule 7 ("hidden, not greyed"), the rule this PR cites for the plain-text case number. | The blue "Open a case" button shows at 1440 px. It opens the whole New case form (reference, principal's name, client login, case team, representatives). The form then fails with "Could not load the released combinations / Jordan Reyes does not hold the case duty"; behind it, `GET /api/runtime/openable` 403 and `/next-case-number` 403. | web/src/runtime/cases.tsx:247 (button not gated on `agent/case:create`) |
| 4 | Minor | Sales session: open `/cases/<id>` directly (browser), or `GET /api/runtime/cases/<id>` plus `/questionnaire`, `/forms`, `/checklist`, `/filings`, `/reviews`, `/team`, `/still-needed`, `/prepare` | 403, in words that fit a signed-in Sales person | 403 (held), but the words are "Jordan Reyes **(simulated)** works on **configuration**, not on cases." Both claims are false for a signed-in staff member. Sales is the first signed-in role that reaches this text on every case page. The page shows it under "This case could not be opened". | api/src/runtime.ts:167-169 `noCaseDutyWords` |
| 5 | Minor | Browser at /clients as Sales | Words that fit what Sales can do | The subtitle says "open its case from the client's page", but for Sales the names are plain text and the client page is refused. | web/src/runtime/clients.tsx:170 |
| 6 | Minor | Browser: `/clients/<id>` directly as Sales | A no-access notice | "This client could not be loaded. You need the 'Case: show' permission…" with a **Try again** button that can never succeed | web/src/runtime/clients.tsx:221 |
| 7 | Minor | Side menu as Sales (1440 px and 1024 px) | Brief item 2: the side menu gets a decision for the new role; by default, no access unless a key gives it | It shows Reports, Settings, Web form and Unmatched. Each opens a refusal page ("Your roles include no report permission", "Owners and Admins only", "Your role can't file emails"). The Settings hub lists Firm details, Advanced, Help and Trust. The PR body says frame.tsx needs "no change … the staff menus are key-driven", but these four entries are not gated by key. | web/src/modules/platform/nav-config.ts (WORK_MENU shown to every signed-in staff member); PR body line 42 |
| 8 | Minor | Any page as Sales | No failed calls on load | `GET /api/runtime/corporate` answers 403 on every page load: /home, /clients, /cases, the side-menu pages. Nothing visible breaks. | network log, all pages |

## What held

- **Case detail, every subpath:** all 451 GET routes swept with the Sales session and real ids. Every `/api/runtime/cases/:id/*`
  and `/api/runtime/clients/:id*` route answered 403 in both header modes: page, questionnaire, forms, documents, checks,
  reviews, checklist, notes, timeline, filings, filing record, stages, prepare, team, decisions, milestones, links, at-risk,
  corporate, employer cases, still-needed, imported values, the people privacy panel and the client's offer. HEAD on a case
  answers 403. `forRequest` (case-person.ts) never upgrades Sales: it holds no `agent/case:show`.
- **Identity tricks:** sending the Sales session with `x-actor: user-R`, `user-A` or `content-staff` still runs as Sales (403).
  A made-up session with `x-actor: user-O` answers 401, never the simulated officer.
- **Writes:** every case-side write answered 403, or 404 for a made-up id with 403 when called by bearer. That includes
  `POST /api/runtime/cases`, `/clients/:id/cases`, `/clients/:id/open-case`, form copies, filings and checklist lines.
  `/next-case-number` answers 403.
- **Money, settings, team (API):** every invoice, payment, refund, credit note, trust and payment-account route answered 403.
  So did all of `/front-office/money/*` and `POST /platform/billing/stand-in/invoice`. Prospect convert and undo-convert,
  retainer withdraw (the void action), offline-sign and download: 403.
- **Countersign:** `POST /retainers/:id/firm-signing-link` lets in anyone holding `retainer:show`, but the service accepts
  only the retainer's representative. A draft accepts only a licensed representative who holds the case-manager
  permissions (retainers/service.ts:459), so Sales cannot name itself and countersign.
- **Team and invitations:** inviting as OWNER, batch invitations, resend, revoke, staff deactivate or reactivate, set-password
  link and reset two-step: all 403. `GET /platform/roles` and `GET /platform/staff/invitations`: 403. There is no route for
  changing your own role (404).
- **Booking settings:** `PUT /front-office/booking-timings` lets in anyone holding `booking-event-type:list`. A real change
  was refused 403 by the service (it needs `configure-availability`).
- **Global search:** `GET /platform/find?q=C-2026-00003` returns no case group for Sales. The same search as the Owner
  returns the case. Emails on a case: 403 "Your role can't read emails". Custom fields on a case or client: 404.
- **Other roles did not move:** Read only, Billing and finance, Case officer and Case manager each still got 200 on the
  client list, case list, client page, case page and `?client=`. In the database, every role holding `agent/case:show` also
  holds `agent/client:view.own` and `agent/case:view.*`. The new client-list key took nobody's list away and gave nobody a
  new one.
- **Client list:** fields are id, number, name, kind and case count only. An unknown query key (`?q=`, `?foo=`) answers 400
  and names the key.
- **Lists in the browser:** case numbers and client names are plain text for Sales, with no links. No sideways scroll at
  1024 px or at 720 px (200 %). Keyboard order runs top bar, side menu, search, Case type, table.
- **Migration:** applied on the copy's fresh database (21 rows, all GENERAL keys).

## Not tried

Concurrent invitations and two sessions saving the same record: this PR adds no new write path of its own. Hostile uploads,
the 100-program budgets and planted-PDF tests: nothing in this PR reads an upload or a program.

## Round 2 (head c30d5b2c18; fixes 280f78484d, 9e2ea2da99)

Isolated copy `sales_brk2` on :4448 (Local identity, Live AI off), seeded by `ISOLATED_KEEP=1 tests/check_sales_role.ts` (58/58
pass), with user-O switched to `SALES_INTAKE` by SQL. API calls sent `x-actor: user-O` + `x-staff-session`, or a bearer.
Headless Chromium at 1440 px, 1024 px and 512 px at 2x (200 %), keyboard only. `/platform/me` was also delayed 3 s and failed with a 500.

| R1 # | Now | Evidence |
|---|---|---|
| 1 Major | **Fixed** | `?client=user-P`: 2 rows, no `people`. Read only, Billing, Case officer, Case manager, Admin and Owner still get `people` and still open the case (200). |
| 2 Minor | **Fixed** | `?q=Arjun`, `?q=Priya` and `?client=user-P&q=Raman` return 0 rows. `?q=SAMPLE` and `?q=C-2026` still find the case. The other six roles still find "Arjun". |
| 3 Major | **Fixed** | The button is gone from /cases and /cases/clients/user-P at every width. It does not flash while `/platform/me` is slow. When `/platform/me` fails, the frame shows the sign-in card. |
| 4 Minor | **Fixed** | `/cases/<id>`, its 7 calls and the document upload all say "Your role sees the case list but does not open cases…". `/openable` and `/next-case-number` still say "Jordan Reyes does not hold the case duty", but only a direct API call reaches them now. |
| 5, 6 Minor | **Fixed** | Clients subtitle has no "open its case". `/clients/<id>` shows "You cannot open this client" with no Try again. |
| 7 Minor | **Open (question)** | The menu still shows Reports, Unmatched, Settings and Web form (1440 px and 200 %). |
| 8 Minor | **Fixed** | No 4xx on /cases, /clients or /cases/clients/user-P. `/runtime/at-risk` is no longer asked for. |

| # | Severity | Attempt | Expected | Actual | Where |
|---|---|---|---|---|---|
| R2-1 | Minor | Sales on /cases searches "Priya", the name in the Client column of C-2026-00001. | A value the row already shows finds that row. Dependants' names and IRCC numbers stay unsearchable. | "No case matches "Priya"". The m3 fix also dropped the client's name, which every row already carries (`client_name`), so searching it would hide nothing. To answer "does this client have a case?", Sales must scroll. The hint ("Case number or your own reference") is accurate, so nothing misleads. | api/src/runtime.ts:1285; web/src/runtime/cases.tsx:165 |

No Blocker or Major on the diff.

**Held (round 2):**
- **Server split:** `listOnly` (runtime.ts:1228) follows the case duty. Six other roles are unchanged. `?client=user-S` gives 0 rows, and an empty `?client=` answers 400. `?ids=` adds nothing. `q=%` matches as a literal. 80 × "ü" and "李" answer 200.
- **Direct URLs:** `/cases/<id>` shows the new words. `/cases/<id>/forms` shows Page not found. `/clients/<id>` shows "You cannot open this client" (403 `MISSING_PERMISSION`). `/money/invoices/<id>` shows "Invoice: show" needed. `/cases/clients/user-ZZ` shows "No such client".
- **Client's cases page:** case, combination, status and opened. No People column and no phone-card person lines at 200 %. No "No one added yet" and no Open a case for …. No sideways scroll at 1024 px or 200 %. Keyboard order: top bar, menu, Back, crumb, table. No dead row links.
- **Hostile upload:** a PDF with planted instructions, posted to `/cases/<id>/documents` as Sales, gets 403. `case_document` stays at 0.
- **Global search:** `/platform/find` returns nothing for "Arjun" or C-2026-00001. "Priya" returns only the won prospect.

Outside the diff (not a finding): `GET /runtime/firm` (team.ts:163) reads the `x-actor` header, not the session. On a local
copy it answers the firm's people, duties and licence numbers. The client's cases page reads it (cases.tsx:398), while
`/platform/staff` refuses Sales. Not tried: concurrency, duplicates and the budgets (no new write path or program read).
