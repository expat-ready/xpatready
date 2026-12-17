# qa explore — stray addresses (16 Dec 2026)

For the tech lead (current Lead: `CURRENT-LEAD.md`). Source: the founder, 16 Dec 12:5x IST: "There are a lot of stray URLs, like for example, localhost 4400 cases, and that shows some random screen. Please can you check for all of those such errors." Read-only charter: qa finds and logs, it does not fix. US$0: no model call, no paid service.

**Run.** main 38e482cbeb (app code as on main; checked with `git diff origin/main -- prototype/studio/web prototype/studio/api`: empty) · own isolated copy `qa_stray` on :4471 (never :4400), started with the demo's own sign-in settings from `start.sh` (`PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on PLATFORM_ENVIRONMENT=local`), reset with `tools/demo-golden.sh 4471` → PASS (the finished story: 4 Sample cases) · a real browser (Chromium through Playwright, 1280 × 800), every address typed straight in as a fresh page load, never reached by a click · copy stopped at the end (database and files removed). Recording mode was off.

**659 addresses, each opened three ways (1,977 page loads):**
* **Signed out:** a new browser with nothing stored, a new one for every address.
* **Signed in: Case officer (demo picker):** `/sign-in` › "Sign in as Case officer" (Firm · Simulated), the click a person makes; it landed on `/cases`.
* **Signed in: firm Owner (firm sign-in):** the Sample firm's Owner through the local stand-in the firm's sign-in card uses (the session the card stores). Added because the picker's person is not signed in to the firm (QA-1342), so the firm's pages could not be judged without it.

**Verdict.** Not ready for an outside viewer who types an address. **407 of 659 addresses pass; 252 fail, from 10 causes: 4 Major (QA-1340 to QA-1343), 6 Minor (QA-1344 to QA-1349).** No Blocker, no Critical. No blank page, raw error or stack on any address a person would type (the one blank page is the Local-only `/_throw`, QA-1349); no other firm's data seen (one firm on the copy; see §5). The app's own "Page not found" works everywhere it is reached: every wholly unknown address, every plural or singular near-miss at the top level, and every unknown address under a firm staff area shows it with a way back.

## 1. `/cases`: what it shows and why

**What a person sees.** Typed into a browser that is not signed in, `/cases` opens the **case list with the firm's four cases** (C-2026-00001 to 00004, client names, statuses) inside the **old demo frame**: header "ExpatReady | Cases", tabs "Cases · Clients", an "Acting as" drop-down listing ten simulated people (Configuration author, Content reviewer, Approver, Case officer, …, Client A, Client B) with a "Simulated" pill, a link "Content (as Configuration author) →", and a toast "Now: Case officer (simulated). Opens cases and prepares forms." No sign-in was asked. It is not the firm's own frame (firm name, left menu Home · Tasks · Leads …, the person's name, Sign out) that the same address shows to a signed-in firm member, and that every screen around it on the film uses.

**Why (which route catches it).** `web/src/App.tsx:67`, the top route table: `<Route path="/cases/*" element={<KnownPerson><RuntimeApp /></KnownPerson>} />`. `/cases` is a real route, not a stray caught by a catch-all.
1. `KnownPerson` (`App.tsx:72-76`) only turns away a stored person the workspace does not know. A browser with **no** stored person passes: `lib/api.ts:15-21`, "A browser with no stored person acts as the Configuration author … (P-484 (3): the sign-in page is a page, not a gate)".
2. `RuntimeApp` (`runtime/cases.tsx`) draws the firm's frame only while a firm session is in the browser (QA-1302); with none it draws the old demo frame, and because the Configuration author is not a case person it switches the browser to the Case officer and **stores** that (`localStorage xr-actor = user-O`).
3. So one visit to `/cases` signs the browser in as a simulated person: after it, `/` no longer shows the landing page, it opens `/cases` (IR-12 BR-1 (4)).

The same happens at `/cases/<a real case id>` (the whole case: people, answers, filings), `/cases/<id>/eligibility` and `/cases/<id>/review`. `/clients`, the tab beside it, does ask for the firm sign-in. Content's addresses (`/content`, `/review`, `/release`, `/library/…`, `/structure`, `/start`, `/releases`, `/ai`, `/activity`) open the same way, as the Configuration author with the Demo menu (QA-1341). This is P-484 (3) and IR-12 BR-1b working as decided on 11 Nov; it disagrees with what the founder expected on 16 Dec, so the rows are typed **Conflict** and go to the founder through the tech lead (AGENTS rule 2).

## 2. Findings (rows in `qa/BUGS.md`)

| Row | Type · severity | Area | In one line | Addresses failing |
|---|---|---|---|---|
| QA-1340 | Conflict · Major | Cases | Signed out, `/cases` and every case address open the firm's cases in the old demo frame, with no sign-in | 29 |
| QA-1341 | Conflict · Major | Content | Signed out, or signed in as the firm's Owner, every Content address opens the configurator as the simulated Configuration author | 30 |
| QA-1342 | UX · Major | Sign-in | The demo picker's "Case officer (Firm)" is not signed in to the firm: `/clients`, `/home`, `/tasks` and every firm page show the firm sign-in card | 114 |
| QA-1343 | Bug · Major | Cases | A wrong, near-miss or guessed case address (`/cases/client`, `/cases/new`, a mistyped id) shows a red "This case could not be opened … removed by a reset", not Page not found; `/cases/<wrong id>/questionnaire` shows the questionnaire notice for a case that does not exist | 16 |
| QA-1344 | UX · Minor | Content | A wrong id under Content shows one of ten different messages, six naming "the demo" or "a reset", three with no link back | 14 |
| QA-1345 | Bug · Minor | Content | For a case person, an unknown Content address shows "This page is for the configuration people" under the place line "No such page", not Page not found | 53 |
| QA-1346 | UX · Minor | Firm staff pages | Four detail pages treat a wrong id their own way (Offices ignores it; template says its sentence twice; conflict check prints the raw address; booking opens the calendar) | 7 |
| QA-1347 | UX · Minor | A firm's public pages | `/book` and an unknown firm or meeting type show one bare sentence with no logo and no way on; the portal of a firm that does not exist shows a working sign-in form | 16 |
| QA-1348 | Bug · Minor | Firm staff pages | "Open Team" in the plan-change panel links to `/settings/team`, which is Page not found (the page is `/platform/team`) | 1 |
| QA-1349 | Bug · Minor | Scaffolding | `/_throw` (Local-only, IR-12 BR-7) is a blank page for a signed-in firm member, and the error page for anyone signed out, on the copy the film is shot on | 2 |

Counts overlap where one address fails for two causes (QA-1340 with QA-1343; QA-1344 with QA-1345): 282 marks on 252 addresses. QA-1342 is one cause seen on 114 addresses (every firm staff route, with a trailing slash and with a capital letter).

## 3. What passes

* **Wholly unknown addresses** (`/zz-wholly-unknown`, `/login`, `/dashboard`, `/admin`, `/index.html`, `/cases.html`, `//cases`, a check mark, 36 in all): Page not found, signed out → "Go to the home page" and "Sign in"; signed in → "Go to your home".
* **Plural or singular near-misses at the top level** (`/case`, `/client`, `/homes`, `/task`, `/setting`, 57 in all): Page not found. Only inside Cases does a near-miss land on a wrong screen (`/cases/client`, QA-1343).
* **Unknown addresses under a firm staff area** (`/home/zz`, `/platform/zz`, `/money/zz`, `/front-office/zz`, `/account/zz`, `/settings`, `/platform`, `/money`, 109 in all): signed in to the firm → Page not found inside the firm's frame with "Back to Home"; signed out → the firm's sign-in card (ADOPT-03).
* **Missing ids** (`/c`, `/review/change`, `/portal`, `/sign`, `/money/pay`, `/front-office/prospects`): Page not found.
* **Trailing slash and a capital first letter:** the same screen as without (the router ignores both); no address breaks on either.
* **Inside Cases and Clients:** `/cases/<real id>/zz-unknown`, `/cases/x/y/z` and `/clients/x/y/z` show Page not found with "Back to cases" / "Back to clients"; `/clients/<wrong id>` says "No such client … Back to clients".
* **Most firm detail pages with a made-up id** (invoice, payment, money client, trust request, lead, prospect, retainer, bulk send, import, support ticket, complaint): "<Thing> not found" with a link back.
* **Client and public links with a made-up token** (`/sign/x`, `/money/pay/x`, `/portal/<firm>/activate/x`, `/reset/x`, `/book/<firm>/manage`, `/invitation`, `/sign-up/verify`, `/link`): plain words that the link does not work, never a raw error.
* **Signed out on the portal and our console:** every address moves to, or shows, that area's own sign-in.
* **Not web pages:** `/api/zz-unknown` answers the API's own 404 (Problem Details JSON), `/assets/zz.js` a plain 404, `/.well-known/security.txt` the text file: none is a screen of the app. `/api` alone is Page not found.

## 4. The full table

Grouped by area; addresses with the same kind and the same three results share a line. Kinds: **route** (in the router, typed as written) · **real id** (a route with a case id from the copy) · **made-up id / made-up firm** (a route with `zz-not-real-1` or `no-such-firm`) · **missing id** (the route cut before its id) · **near-miss** (last word made plural or singular) · **trailing slash** · **capital letter** (first letter of the first word) · **unknown child** (`/zz-unknown` added) · **stray on a real id** · **old or guessed name** · **wholly unknown or guessed**. "Old demo frame" is the frame with the "Acting as" drop-down of simulated people; "Firm frame" is the firm's own (firm name, left menu, Sign out). "its own page" means the screen the route is for. A verdict is for the address across the three ways it was opened.

### 1. Cases (/cases)

| Address (typed) | Kind | Signed out | Signed in: Case officer (demo picker) | Signed in: firm Owner (firm sign-in) | Verdict |
|---|---|---|---|---|---|
| `/Cases` | capital letter | Old demo frame (simulated person): its own page | Old demo frame (simulated person): its own page | Firm frame: its own page | **FAIL QA-1340** |
| `/cases/zz-not-real-1/representative-review` | made-up id | Old demo frame (simulated person): "Representative's review" | Old demo frame (simulated person): "Representative's review" | Firm frame: "Representative's review" | **FAIL QA-1340, QA-1343** |
| `/cases/clients/zz-not-real-1` `/cases/zz-not-real-1` `/cases/zz-not-real-1/eligibility` `/cases/zz-not-real-1/questionnaire` `/cases/zz-not-real-1/representative-review/1` `/cases/zz-not-real-1/review` `/cases/zz-not-real-1/sheet/zz-not-real-1` | made-up id | Old demo frame (simulated person): a notice only, no heading | Old demo frame (simulated person): a notice only, no heading | Firm frame: a notice only, no heading | **FAIL QA-1340, QA-1343** |
| `/cases/client` | near-miss | Old demo frame (simulated person): a notice only, no heading | Old demo frame (simulated person): a notice only, no heading | Firm frame: a notice only, no heading | **FAIL QA-1340, QA-1343** |
| `/cases/new` | old or guessed name | Old demo frame (simulated person): a notice only, no heading | Old demo frame (simulated person): a notice only, no heading | Firm frame: a notice only, no heading | **FAIL QA-1340, QA-1343** |
| `/cases/zz-not-real-1/documents` `/cases/zz-not-real-1/forms` | old or guessed name | Page not found → "Back to cases" | Page not found → "Back to cases" | Page not found → "Back to cases" | PASS |
| `/cases/2208d433-2471-49d9-af1b-8f4f709fc6be/questionnaire` | real id | Old demo frame (simulated person): a notice only, no heading | Old demo frame (simulated person): a notice only, no heading | Firm frame: a notice only, no heading | **FAIL QA-1340** |
| `/cases/2208d433-2471-49d9-af1b-8f4f709fc6be` `/cases/2208d433-2471-49d9-af1b-8f4f709fc6be/eligibility` `/cases/2208d433-2471-49d9-af1b-8f4f709fc6be/review` | real id | Old demo frame (simulated person): its own page | Old demo frame (simulated person): its own page | Firm frame: its own page | **FAIL QA-1340** |
| `/cases` | route | Old demo frame (simulated person): its own page | Old demo frame (simulated person): its own page | Firm frame: its own page | **FAIL QA-1340** |
| `/cases/clients` | route | Old demo frame (simulated person): its own page (moved) | Old demo frame (simulated person): its own page (moved) | Firm frame: its own page (moved) | **FAIL QA-1340** |
| `/cases/2208d433-2471-49d9-af1b-8f4f709fc6be/` | stray on a real id | Old demo frame (simulated person): "Sofia Lindqvist · Visitor visa" | Old demo frame (simulated person): "Sofia Lindqvist · Visitor visa" | Firm frame: "Sofia Lindqvist · Visitor visa" | **FAIL QA-1340** |
| `/cases/2208d433-2471-49d9-af1b-8f4f709fc6bes` | stray on a real id | Old demo frame (simulated person): a notice only, no heading | Old demo frame (simulated person): a notice only, no heading | Firm frame: a notice only, no heading | **FAIL QA-1340, QA-1343** |
| `/cases/2208d433-2471-49d9-af1b-8f4f709fc6be/zz-unknown` | stray on a real id | Page not found → "Back to cases" | Page not found → "Back to cases" | Page not found → "Back to cases" | PASS |
| `/cases/` | trailing slash | Old demo frame (simulated person): its own page | Old demo frame (simulated person): its own page | Firm frame: its own page | **FAIL QA-1340** |
| `/cases/clients/` | trailing slash | Old demo frame (simulated person): its own page (moved) | Old demo frame (simulated person): its own page (moved) | Firm frame: its own page (moved) | **FAIL QA-1340** |
| `/cases/clients/zz-unknown` `/cases/zz-unknown` | unknown child | Old demo frame (simulated person): a notice only, no heading | Old demo frame (simulated person): a notice only, no heading | Firm frame: a notice only, no heading | **FAIL QA-1340, QA-1343** |
| `/cases/zz-unknown/deeper/still` | unknown child | Page not found → "Back to cases" | Page not found → "Back to cases" | Page not found → "Back to cases" | PASS |
| `/cases?x=1` `/cases//` `/cases#zz` | wholly unknown or guessed | Old demo frame (simulated person): "Cases" | Old demo frame (simulated person): "Cases" | Firm frame: "Cases" | **FAIL QA-1340** |
| `/cases/..%2Fclients` `/cases/%20` `/cases/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa…(300 letters)` | wholly unknown or guessed | Old demo frame (simulated person): a notice only, no heading | Old demo frame (simulated person): a notice only, no heading | Firm frame: a notice only, no heading | **FAIL QA-1340, QA-1343** |
| `//cases` | wholly unknown or guessed | Page not found → "Go to the home page" | Page not found → "Go to your home" | Page not found → "Go to your home" | PASS |

### 2. Clients (/clients)

| Address (typed) | Kind | Signed out | Signed in: Case officer (demo picker) | Signed in: firm Owner (firm sign-in) | Verdict |
|---|---|---|---|---|---|
| `/Clients` | capital letter | Firm sign-in card | Firm sign-in card | Firm frame: its own page | **FAIL QA-1342** |
| `/clients/zz-not-real-1` | made-up id | Firm sign-in card | Firm sign-in card | Firm frame: "No such client" | PASS |
| `/clients/new` | old or guessed name | Firm sign-in card | Firm sign-in card | Firm frame: "No such client" | PASS |
| `/clients` | route | Firm sign-in card | Firm sign-in card | Firm frame: its own page | **FAIL QA-1342** |
| `/clients/` | trailing slash | Firm sign-in card | Firm sign-in card | Firm frame: its own page | **FAIL QA-1342** |
| `/clients/zz-unknown` | unknown child | Firm sign-in card | Firm sign-in card | Firm frame: "No such client" | PASS |
| `/clients/zz-unknown/deeper/still` | unknown child | Firm sign-in card | Firm sign-in card | Page not found → "Back to clients" | PASS |

### 3. Content, the Pathway Configurator (/content, /c, /library, /review, /release, /releases, /ai, /activity, /start, /structure)

| Address (typed) | Kind | Signed out | Signed in: Case officer (demo picker) | Signed in: firm Owner (firm sign-in) | Verdict |
|---|---|---|---|---|---|
| `/Activity` `/Ai` `/C` `/Content` `/Library` `/Release` `/Releases` `/Review` `/Start` `/Structure` | capital letter | Page not found → "Go to the home page" | Page not found → "Go to your home" | Page not found → "Go to your home" | PASS |
| `/review/merge/zz-not-real-1` | made-up id | Old demo frame (simulated person): "To review" | Old demo frame (simulated person): a notice only, no heading | Old demo frame (simulated person): "To review" | **FAIL QA-1344, QA-1345** |
| `/ai/zz-not-real-1` `/c/zz-not-real-1` `/c/zz-not-real-1/forms` `/c/zz-not-real-1/jobs/zz-not-real-1` `/library/fields/zz-not-real-1` `/review/batch/zz-not-real-1` `/review/change/zz-not-real-1` `/review/edition/zz-not-real-1` `/review/form-fields/zz-not-real-1` `/review/held/zz-not-real-1` | made-up id | Old demo frame (simulated person): a notice only, no heading | Old demo frame (simulated person): a notice only, no heading | Old demo frame (simulated person): a notice only, no heading | **FAIL QA-1344, QA-1345** |
| `/c` `/review/batch` `/review/change` `/review/edition` `/review/form-fields` `/review/held` `/review/merge` | missing id | Page not found → "Back to Immigration programs" | Old demo frame (simulated person): a notice only, no heading | Page not found → "Back to Immigration programs" | **FAIL QA-1345** |
| `/library/check` `/library/document` `/library/field` `/library/form` `/library/rule` `/library/section` `/review/proposal` | near-miss | Page not found → "Back to Immigration programs" | Old demo frame (simulated person): a notice only, no heading | Page not found → "Back to Immigration programs" | **FAIL QA-1345** |
| `/c/zz-not-real-1/zz-tab` | old or guessed name | Old demo frame (simulated person): a notice only, no heading (moved) | Old demo frame (simulated person): a notice only, no heading (moved) | Old demo frame (simulated person): a notice only, no heading (moved) | **FAIL QA-1344, QA-1345** |
| `/c/zz-not-real-1/forms/extra` `/library` | old or guessed name | Page not found → "Back to Immigration programs" | Old demo frame (simulated person): a notice only, no heading | Page not found → "Back to Immigration programs" | **FAIL QA-1345** |
| `/activity` `/ai` `/content` `/library/checks` `/library/documents` `/library/fields` `/library/forms` `/library/rules` `/library/sections` `/release` `/releases` `/review` `/start` `/structure` | route | Old demo frame (simulated person): its own page | Old demo frame (simulated person): a notice only, no heading | Old demo frame (simulated person): its own page | **FAIL QA-1341** |
| `/review/proposals` | route | Old demo frame (simulated person): its own page (moved) | Old demo frame (simulated person): a notice only, no heading | Old demo frame (simulated person): its own page (moved) | **FAIL QA-1341** |
| `/activity/` `/ai/` `/content/` `/library/checks/` `/library/documents/` `/library/fields/` `/library/forms/` `/library/rules/` `/library/sections/` `/release/` `/releases/` `/review/` `/start/` `/structure/` | trailing slash | Old demo frame (simulated person): its own page | Old demo frame (simulated person): a notice only, no heading | Old demo frame (simulated person): its own page | **FAIL QA-1341** |
| `/review/proposals/` | trailing slash | Old demo frame (simulated person): its own page (moved) | Old demo frame (simulated person): a notice only, no heading | Old demo frame (simulated person): its own page (moved) | **FAIL QA-1341** |
| `/ai/zz-unknown` `/library/fields/zz-unknown` | unknown child | Old demo frame (simulated person): a notice only, no heading | Old demo frame (simulated person): a notice only, no heading | Old demo frame (simulated person): a notice only, no heading | **FAIL QA-1344, QA-1345** |
| `/activity/zz-unknown` `/activity/zz-unknown/deeper/still` `/ai/zz-unknown/deeper/still` `/c/zz-unknown/deeper/still` `/content/zz-unknown` `/content/zz-unknown/deeper/still` `/library/checks/zz-unknown` `/library/documents/zz-unknown` `/library/forms/zz-unknown` `/library/rules/zz-unknown` `/library/sections/zz-unknown` `/library/zz-unknown/deeper/still` `/release/zz-unknown` `/release/zz-unknown/deeper/still` `/releases/zz-unknown` `/releases/zz-unknown/deeper/still` `/review/proposals/zz-unknown` `/review/zz-unknown` `/review/zz-unknown/deeper/still` `/start/zz-unknown` `/start/zz-unknown/deeper/still` `/structure/zz-unknown` `/structure/zz-unknown/deeper/still` | unknown child | Page not found → "Back to Immigration programs" | Old demo frame (simulated person): a notice only, no heading | Page not found → "Back to Immigration programs" | **FAIL QA-1345** |

### 4. Firm staff pages (/home, /tasks, /platform, /front-office, /money, /account, /settings)

| Address (typed) | Kind | Signed out | Signed in: Case officer (demo picker) | Signed in: firm Owner (firm sign-in) | Verdict |
|---|---|---|---|---|---|
| `/Account` `/Home` `/Tasks` | capital letter | Firm sign-in card | Firm sign-in card | Firm frame: its own page | **FAIL QA-1342** |
| `/Front-office` `/Money` `/Platform` `/Settings` | capital letter | Firm sign-in card | Firm sign-in card | Page not found → "Back to Home" | **FAIL QA-1342** |
| `/front-office/bookings/zz-not-real-1` | made-up id | Firm sign-in card | Firm sign-in card | Firm frame: "Bookings" | **FAIL QA-1346** |
| `/front-office/conflict-checks/zz-not-real-1` | made-up id | Firm sign-in card | Firm sign-in card | Firm frame: "Confirm a conflict check" | **FAIL QA-1346** |
| `/front-office/leads/zz-not-real-1` | made-up id | Firm sign-in card | Firm sign-in card | Firm frame: "Lead not found" | PASS |
| `/platform/import/zz-not-real-1` | made-up id | Firm sign-in card | Firm sign-in card | Firm frame: "No such import" | PASS |
| `/platform/offices/zz-not-real-1` | made-up id | Firm sign-in card | Firm sign-in card | Firm frame: "Offices" | **FAIL QA-1346** |
| `/front-office/prospects/zz-not-real-1` | made-up id | Firm sign-in card | Firm sign-in card | Firm frame: "Prospect not found" | PASS |
| `/front-office/retainers/zz-not-real-1` | made-up id | Firm sign-in card | Firm sign-in card | Firm frame: "Retainer not found" | PASS |
| `/front-office/message-many/zz-not-real-1` | made-up id | Firm sign-in card | Firm sign-in card | Firm frame: "Send not found" | PASS |
| `/platform/templates/zz-not-real-1` | made-up id | Firm sign-in card | Firm sign-in card | Firm frame: a notice only, no heading | **FAIL QA-1346** |
| `/money/invoices/zz-not-real-1` `/money/parties/client/zz-not-real-1` `/money/payments/zz-not-real-1` `/money/trust/requests/zz-not-real-1` `/platform/support/zz-not-real-1` | made-up id | Firm sign-in card | Firm sign-in card | Firm frame: a notice only, no heading | PASS |
| `/platform/complaints/zz-not-real-1` | made-up id | Firm sign-in card | Firm sign-in card | Page not found → "Back to Complaints" | PASS |
| `/front-office/conflict-checks` `/front-office/prospects` `/front-office/retainers` `/money/trust/requests` | missing id | Firm sign-in card | Firm sign-in card | Page not found → "Back to Home" | PASS |
| `/platform/import/news` | near-miss | Firm sign-in card | Firm sign-in card | Firm frame: "No such import" | PASS |
| `/account/availabilities` `/account/calendars` `/account/emails` `/account/licences` `/account/notification` `/account/notifications/alls` `/account/videos` `/front-office/booking` `/front-office/duplicate` `/front-office/lead` `/front-office/message-manies` `/front-office/pipelines` `/front-office/settings/assignments` `/front-office/settings/booking-type` `/front-office/settings/retainer-template` `/front-office/settings/timing` `/front-office/settings/web-forms` `/money/export` `/money/invoice` `/money/monthly-checks` `/money/payment` `/money/settings/getting-paids` `/money/to-moves` `/money/trusts` `/platform/activity-logs` `/platform/advanced/timing` `/platform/advanceds` `/platform/automatic-message` `/platform/brandings` `/platform/complaint` `/platform/connection` `/platform/custom-field` `/platform/firm-profiles` `/platform/imports` `/platform/licence` `/platform/office` `/platform/report` `/platform/securities` `/platform/setting` `/platform/supports` `/platform/teams` `/platform/template` `/platform/term` `/platform/trusts` `/platform/unmatcheds` `/platform/your-data/exports` `/platform/your-datas` `/settings/billings` | near-miss | Firm sign-in card | Firm sign-in card | Page not found → "Back to Home" | PASS |
| `/settings/team` | old or guessed name | Firm sign-in card | Firm sign-in card | Page not found → "Back to Home" | **FAIL QA-1348** |
| `/account/settings` `/front-office` `/front-office/settings` `/money` `/money/settings` `/platform` `/settings` | old or guessed name | Firm sign-in card | Firm sign-in card | Page not found → "Back to Home" | PASS |
| `/money/monthly-check` `/money/to-move` `/money/trust` | route | Firm sign-in card | Firm sign-in card | Firm frame: "Money" | **FAIL QA-1342** |
| `/account` `/account/availability` `/account/calendar` `/account/email` `/account/licence` `/account/notifications` `/account/notifications/all` `/account/video` `/front-office/bookings` `/front-office/duplicates` `/front-office/leads` `/front-office/message-many` `/front-office/pipeline` `/front-office/settings/assignment` `/front-office/settings/booking-types` `/front-office/settings/retainer-templates` `/front-office/settings/timings` `/front-office/settings/web-form` `/home` `/money/exports` `/money/invoices` `/money/payments` `/money/settings/getting-paid` `/platform/activity-log` `/platform/advanced` `/platform/advanced/timings` `/platform/automatic-messages` `/platform/branding` `/platform/complaints` `/platform/connections` `/platform/custom-fields` `/platform/firm-profile` `/platform/import` `/platform/import/new` `/platform/licences` `/platform/offices` `/platform/reports` `/platform/security` `/platform/settings` `/platform/support` `/platform/team` `/platform/templates` `/platform/terms` `/platform/trust` `/platform/unmatched` `/platform/your-data` `/platform/your-data/export` `/settings/billing` `/tasks` | route | Firm sign-in card | Firm sign-in card | Firm frame: its own page | **FAIL QA-1342** |
| `/money/monthly-check/` `/money/to-move/` `/money/trust/` | trailing slash | Firm sign-in card | Firm sign-in card | Firm frame: "Money" | **FAIL QA-1342** |
| `/account/` `/account/availability/` `/account/calendar/` `/account/email/` `/account/licence/` `/account/notifications/` `/account/notifications/all/` `/account/video/` `/front-office/bookings/` `/front-office/duplicates/` `/front-office/leads/` `/front-office/message-many/` `/front-office/pipeline/` `/front-office/settings/assignment/` `/front-office/settings/booking-types/` `/front-office/settings/retainer-templates/` `/front-office/settings/timings/` `/front-office/settings/web-form/` `/home/` `/money/exports/` `/money/invoices/` `/money/payments/` `/money/settings/getting-paid/` `/platform/activity-log/` `/platform/advanced/` `/platform/advanced/timings/` `/platform/automatic-messages/` `/platform/branding/` `/platform/complaints/` `/platform/connections/` `/platform/custom-fields/` `/platform/firm-profile/` `/platform/import/` `/platform/import/new/` `/platform/licences/` `/platform/offices/` `/platform/reports/` `/platform/security/` `/platform/settings/` `/platform/support/` `/platform/team/` `/platform/templates/` `/platform/terms/` `/platform/trust/` `/platform/unmatched/` `/platform/your-data/` `/platform/your-data/export/` `/settings/billing/` `/tasks/` | trailing slash | Firm sign-in card | Firm sign-in card | Firm frame: its own page | **FAIL QA-1342** |
| `/front-office/bookings/zz-unknown` | unknown child | Firm sign-in card | Firm sign-in card | Firm frame: "Bookings" | **FAIL QA-1346** |
| `/front-office/leads/zz-unknown` | unknown child | Firm sign-in card | Firm sign-in card | Firm frame: "Lead not found" | PASS |
| `/platform/import/zz-unknown` | unknown child | Firm sign-in card | Firm sign-in card | Firm frame: "No such import" | PASS |
| `/platform/offices/zz-unknown` | unknown child | Firm sign-in card | Firm sign-in card | Firm frame: "Offices" | **FAIL QA-1346** |
| `/front-office/message-many/zz-unknown` | unknown child | Firm sign-in card | Firm sign-in card | Firm frame: "Send not found" | PASS |
| `/platform/templates/zz-unknown` | unknown child | Firm sign-in card | Firm sign-in card | Firm frame: a notice only, no heading | **FAIL QA-1346** |
| `/money/invoices/zz-unknown` `/money/payments/zz-unknown` `/platform/support/zz-unknown` | unknown child | Firm sign-in card | Firm sign-in card | Firm frame: a notice only, no heading | PASS |
| `/platform/complaints/zz-unknown` | unknown child | Firm sign-in card | Firm sign-in card | Page not found → "Back to Complaints" | PASS |
| `/account/availability/zz-unknown` `/account/calendar/zz-unknown` `/account/email/zz-unknown` `/account/licence/zz-unknown` `/account/notifications/all/zz-unknown` `/account/notifications/zz-unknown` `/account/video/zz-unknown` `/account/zz-unknown` `/account/zz-unknown/deeper/still` `/front-office/duplicates/zz-unknown` `/front-office/pipeline/zz-unknown` `/front-office/settings/assignment/zz-unknown` `/front-office/settings/booking-types/zz-unknown` `/front-office/settings/retainer-templates/zz-unknown` `/front-office/settings/timings/zz-unknown` `/front-office/settings/web-form/zz-unknown` `/front-office/zz-unknown/deeper/still` `/home/zz-unknown` `/home/zz-unknown/deeper/still` `/money/exports/zz-unknown` `/money/monthly-check/zz-unknown` `/money/settings/getting-paid/zz-unknown` `/money/to-move/zz-unknown` `/money/trust/zz-unknown` `/money/zz-unknown/deeper/still` `/platform/activity-log/zz-unknown` `/platform/advanced/timings/zz-unknown` `/platform/advanced/zz-unknown` `/platform/automatic-messages/zz-unknown` `/platform/branding/zz-unknown` `/platform/connections/zz-unknown` `/platform/custom-fields/zz-unknown` `/platform/firm-profile/zz-unknown` `/platform/import/new/zz-unknown` `/platform/licences/zz-unknown` `/platform/reports/zz-unknown` `/platform/security/zz-unknown` `/platform/settings/zz-unknown` `/platform/team/zz-unknown` `/platform/terms/zz-unknown` `/platform/trust/zz-unknown` `/platform/unmatched/zz-unknown` `/platform/your-data/export/zz-unknown` `/platform/your-data/zz-unknown` `/platform/zz-unknown/deeper/still` `/settings/billing/zz-unknown` `/settings/zz-unknown/deeper/still` `/tasks/zz-unknown` `/tasks/zz-unknown/deeper/still` | unknown child | Firm sign-in card | Firm sign-in card | Page not found → "Back to Home" | PASS |

### 5. A firm's public and client pages (/book, /sign, /money/pay, /front-office/web-form, /portal)

| Address (typed) | Kind | Signed out | Signed in: Case officer (demo picker) | Signed in: firm Owner (firm sign-in) | Verdict |
|---|---|---|---|---|---|
| `/Book` | capital letter | "This page is not available." | "This page is not available." | "This page is not available." | **FAIL QA-1347** |
| `/Portal` `/Sign` | capital letter | Page not found → "Go to the home page" | Page not found → "Go to your home" | Page not found → "Go to your home" | PASS |
| `/portal/no-such-firm/forgot-password` | made-up firm | "Forgot your password?" | "Forgot your password?" | "Forgot your password?" | **FAIL QA-1347** |
| `/portal/no-such-firm/sign-in` | made-up firm | "Sign in to your portal" | "Sign in to your portal" | "Sign in to your portal" | **FAIL QA-1347** |
| `/portal/no-such-firm` `/portal/no-such-firm/account` `/portal/no-such-firm/cases/zz-not-real-1` `/portal/no-such-firm/cases/zz-not-real-1/questions` | made-up firm | "Sign in to your portal" (moved) | "Sign in to your portal" (moved) | "Sign in to your portal" (moved) | **FAIL QA-1347** |
| `/book/no-such-firm/manage` | made-up firm | "This link is no longer valid. Please use the lin" | "This link is no longer valid. Please use the lin" | "This link is no longer valid. Please use the lin" | PASS |
| `/portal/no-such-firm/activate/zz-not-real-1` `/portal/no-such-firm/reset/zz-not-real-1` | made-up firm | "This link no longer works" | "This link no longer works" | "This link no longer works" | **FAIL QA-1347** |
| `/book/no-such-firm` `/book/no-such-firm/zz-not-real-1` | made-up firm | "This page is not available." | "This page is not available." | "This page is not available." | **FAIL QA-1347** |
| `/book/sample-firm` | made-up id | "Book a meeting with Sample immigration firm" | "Book a meeting with Sample immigration firm" | "Book a meeting with Sample immigration firm" | PASS |
| `/front-office/web-form/zz-not-real-1` | made-up id | "Enquiry form" | "Enquiry form" | "Enquiry form" | PASS |
| `/portal/sample-firm/forgot-password` | made-up id | "Forgot your password?" | "Forgot your password?" | "Forgot your password?" | PASS |
| `/portal/sample-firm/sign-in` | made-up id | "Sign in to your portal" | "Sign in to your portal" | "Sign in to your portal" | PASS |
| `/portal/sample-firm` `/portal/sample-firm/account` `/portal/sample-firm/cases/zz-not-real-1` `/portal/sample-firm/cases/zz-not-real-1/questions` | made-up id | "Sign in to your portal" (moved) | "Sign in to your portal" (moved) | "Sign in to your portal" (moved) | PASS |
| `/sign/zz-not-real-1` | made-up id | "This link does not work." | "This link does not work." | "This link does not work." | PASS |
| `/book/sample-firm/manage` | made-up id | "This link is no longer valid. Please use the lin" | "This link is no longer valid. Please use the lin" | "This link is no longer valid. Please use the lin" | PASS |
| `/portal/sample-firm/activate/zz-not-real-1` `/portal/sample-firm/reset/zz-not-real-1` | made-up id | "This link no longer works" | "This link no longer works" | "This link no longer works" | PASS |
| `/book/sample-firm/zz-not-real-1` | made-up id | "This page is not available." | "This page is not available." | "This page is not available." | **FAIL QA-1347** |
| `/money/pay/zz-not-real-1` `/money/pay/zz-not-real-1/done` | made-up id | "This payment link is no longer valid. Please con" | "This payment link is no longer valid. Please con" | "This payment link is no longer valid. Please con" | PASS |
| `/front-office/web-form` `/money/pay` `/portal` `/sign` | missing id | Page not found → "Go to the home page" | Page not found → "Go to your home" | Page not found → "Go to your home" | PASS |
| `/book` | route | "This page is not available." | "This page is not available." | "This page is not available." | **FAIL QA-1347** |
| `/book/` | trailing slash | "This page is not available." | "This page is not available." | "This page is not available." | **FAIL QA-1347** |
| `/portal/zz-unknown/deeper/still` | unknown child | "Sign in to your portal" (moved) | "Sign in to your portal" (moved) | "Sign in to your portal" (moved) | **FAIL QA-1347** |
| `/book/zz-unknown` | unknown child | "This page is not available." | "This page is not available." | "This page is not available." | **FAIL QA-1347** |
| `/book/zz-unknown/deeper/still` `/sign/zz-unknown/deeper/still` | unknown child | Page not found → "Go to the home page" | Page not found → "Go to your home" | Page not found → "Go to your home" | PASS |

### 6. Our own console (/system)

| Address (typed) | Kind | Signed out | Signed in: Case officer (demo picker) | Signed in: firm Owner (firm sign-in) | Verdict |
|---|---|---|---|---|---|
| `/System` | capital letter | its own page (moved) | its own page (moved) | its own page (moved) | PASS |
| `/system/privacy/breaches/zz-not-real-1` `/system/privacy/requests/zz-not-real-1` `/system/templates/zz-not-real-1` | made-up id | "Sign in to ExpatReady · Console" | "Sign in to ExpatReady · Console" | "Sign in to ExpatReady · Console" | PASS |
| `/system/accept-invites` `/system/analytic` `/system/banners` `/system/country` `/system/firm` `/system/integration` `/system/maintenances` `/system/privacy/breache` `/system/privacy/hold` `/system/privacy/request` `/system/securities` `/system/staffs` `/system/supports` `/system/template` | near-miss | Page not found → "Go to the home page" | Page not found → "Go to your home" | Page not found → "Go to your home" | PASS |
| `/system/privacy` | old or guessed name | Page not found → "Go to the home page" | Page not found → "Go to your home" | Page not found → "Go to your home" | PASS |
| `/system/accept-invite` | route | "Set up your staff account" | "Set up your staff account" | "Set up your staff account" | PASS |
| `/system/analytics` `/system/banner` `/system/countries` `/system/firms` `/system/integrations` `/system/maintenance` `/system/privacy/breaches` `/system/privacy/holds` `/system/privacy/requests` `/system/security` `/system/staff` `/system/support` `/system/templates` | route | its own page | its own page | its own page | PASS |
| `/system` | route | its own page (moved) | its own page (moved) | its own page (moved) | PASS |
| `/system/accept-invite/` | trailing slash | "Set up your staff account" | "Set up your staff account" | "Set up your staff account" | PASS |
| `/system/analytics/` `/system/banner/` `/system/countries/` `/system/firms/` `/system/integrations/` `/system/maintenance/` `/system/privacy/breaches/` `/system/privacy/holds/` `/system/privacy/requests/` `/system/security/` `/system/staff/` `/system/support/` `/system/templates/` | trailing slash | its own page | its own page | its own page | PASS |
| `/system/` | trailing slash | its own page (moved) | its own page (moved) | its own page (moved) | PASS |
| `/system/privacy/breaches/zz-unknown` `/system/privacy/requests/zz-unknown` `/system/templates/zz-unknown` | unknown child | "Sign in to ExpatReady · Console" | "Sign in to ExpatReady · Console" | "Sign in to ExpatReady · Console" | PASS |
| `/system/accept-invite/zz-unknown` `/system/analytics/zz-unknown` `/system/banner/zz-unknown` `/system/countries/zz-unknown` `/system/firms/zz-unknown` `/system/integrations/zz-unknown` `/system/maintenance/zz-unknown` `/system/privacy/holds/zz-unknown` `/system/security/zz-unknown` `/system/staff/zz-unknown` `/system/support/zz-unknown` `/system/zz-unknown` `/system/zz-unknown/deeper/still` | unknown child | Page not found → "Go to the home page" | Page not found → "Go to your home" | Page not found → "Go to your home" | PASS |

### 7. Sign-in and sign-up (/sign-in, /sign-up, /invitation)

| Address (typed) | Kind | Signed out | Signed in: Case officer (demo picker) | Signed in: firm Owner (firm sign-in) | Verdict |
|---|---|---|---|---|---|
| `/Invitation` | capital letter | "Join your firm on ExpatReady" | "Join your firm on ExpatReady" | "Join your firm on ExpatReady" | PASS |
| `/Sign-in` | capital letter | Demo picker page "Who are you today?" | Demo picker page "Who are you today?" | Demo picker page "Who are you today?" | PASS |
| `/Sign-up` | capital letter | its own page | its own page | its own page | PASS |
| `/sign-in/callbacks` `/sign-up/inviteds` `/sign-up/verifies` | near-miss | Page not found → "Go to the home page" | Page not found → "Go to your home" | Page not found → "Go to your home" | PASS |
| `/sign-up/verify` | route | "Confirm your email" | "Confirm your email" | "Confirm your email" | PASS |
| `/invitation` | route | "Join your firm on ExpatReady" | "Join your firm on ExpatReady" | "Join your firm on ExpatReady" | PASS |
| `/sign-in/callback` | route | "Not signed in" + firm sign-in card | "Not signed in" + firm sign-in card | Firm frame: its own page (moved) | PASS |
| `/sign-in` | route | Demo picker page "Who are you today?" | Demo picker page "Who are you today?" | Demo picker page "Who are you today?" | PASS |
| `/sign-up` `/sign-up/invited` | route | its own page | its own page | its own page | PASS |
| `/sign-up/verify/` | trailing slash | "Confirm your email" | "Confirm your email" | "Confirm your email" | PASS |
| `/invitation/` | trailing slash | "Join your firm on ExpatReady" | "Join your firm on ExpatReady" | "Join your firm on ExpatReady" | PASS |
| `/sign-in/callback/` | trailing slash | "Not signed in" + firm sign-in card | "Not signed in" + firm sign-in card | Firm frame: its own page (moved) | PASS |
| `/sign-in/` | trailing slash | Demo picker page "Who are you today?" | Demo picker page "Who are you today?" | Demo picker page "Who are you today?" | PASS |
| `/sign-up/` `/sign-up/invited/` | trailing slash | its own page | its own page | its own page | PASS |
| `/invitation/zz-unknown` `/invitation/zz-unknown/deeper/still` `/sign-in/callback/zz-unknown` `/sign-in/zz-unknown` `/sign-in/zz-unknown/deeper/still` `/sign-up/invited/zz-unknown` `/sign-up/verify/zz-unknown` `/sign-up/zz-unknown` `/sign-up/zz-unknown/deeper/still` | unknown child | Page not found → "Go to the home page" | Page not found → "Go to your home" | Page not found → "Go to your home" | PASS |

### 8. Public site and stand-ins (/, /pricing, /trust, /status, /accessibility, /legal, /terms, /privacy, /help, /coverage, /link, /inbox)

| Address (typed) | Kind | Signed out | Signed in: Case officer (demo picker) | Signed in: firm Owner (firm sign-in) | Verdict |
|---|---|---|---|---|---|
| `/Legal` | capital letter | Page not found → "Go to the home page" | Page not found → "Go to your home" | Page not found → "Go to your home" | PASS |
| `/Link` | capital letter | a notice only, no heading | a notice only, no heading | a notice only, no heading | PASS |
| `/Accessibility` `/Coverage` `/Help` `/Inbox` `/Pricing` `/Status` `/Trust` | capital letter | its own page | its own page | its own page | PASS |
| `/Privacy` `/Terms` | capital letter | its own page (moved) | its own page (moved) | its own page (moved) | PASS |
| `/legal/data-processings` `/legal/privacies` `/legal/term` `/trust/securities` | near-miss | Page not found → "Go to the home page" | Page not found → "Go to your home" | Page not found → "Go to your home" | PASS |
| `/legal` | old or guessed name | Page not found → "Go to the home page" | Page not found → "Go to your home" | Page not found → "Go to your home" | PASS |
| `/link` | route | a notice only, no heading | a notice only, no heading | a notice only, no heading | PASS |
| `/` | route | its own page | Old demo frame (simulated person): its own page (moved) | Firm frame: its own page (moved) | PASS |
| `/accessibility` `/coverage` `/help` `/inbox` `/legal/data-processing` `/legal/privacy` `/legal/terms` `/pricing` `/status` `/trust` `/trust/security` | route | its own page | its own page | its own page | PASS |
| `/privacy` `/terms` | route | its own page (moved) | its own page (moved) | its own page (moved) | PASS |
| `/link/` | trailing slash | a notice only, no heading | a notice only, no heading | a notice only, no heading | PASS |
| `/accessibility/` `/coverage/` `/help/` `/inbox/` `/legal/data-processing/` `/legal/privacy/` `/legal/terms/` `/pricing/` `/status/` `/trust/` `/trust/security/` | trailing slash | its own page | its own page | its own page | PASS |
| `/privacy/` `/terms/` | trailing slash | its own page (moved) | its own page (moved) | its own page (moved) | PASS |
| `/accessibility/zz-unknown` `/accessibility/zz-unknown/deeper/still` `/coverage/zz-unknown` `/coverage/zz-unknown/deeper/still` `/help/zz-unknown` `/help/zz-unknown/deeper/still` `/inbox/zz-unknown` `/inbox/zz-unknown/deeper/still` `/legal/data-processing/zz-unknown` `/legal/privacy/zz-unknown` `/legal/terms/zz-unknown` `/legal/zz-unknown/deeper/still` `/link/zz-unknown` `/link/zz-unknown/deeper/still` `/pricing/zz-unknown` `/pricing/zz-unknown/deeper/still` `/privacy/zz-unknown` `/privacy/zz-unknown/deeper/still` `/status/zz-unknown` `/status/zz-unknown/deeper/still` `/terms/zz-unknown` `/terms/zz-unknown/deeper/still` `/trust/security/zz-unknown` `/trust/zz-unknown` `/trust/zz-unknown/deeper/still` | unknown child | Page not found → "Go to the home page" | Page not found → "Go to your home" | Page not found → "Go to your home" | PASS |

### 9. Addresses no area knows

| Address (typed) | Kind | Signed out | Signed in: Case officer (demo picker) | Signed in: firm Owner (firm sign-in) | Verdict |
|---|---|---|---|---|---|
| `/_throws` `/accessibilities` `/accounts` `/activities` `/ais` `/books` `/case` `/client` `/contents` `/coverages` `/cs` `/front-offices` `/helps` `/homes` `/inboxs` `/invitations` `/legals` `/libraries` `/links` `/moneies` `/platforms` `/portals` `/pricings` `/privacies` `/reviews` `/setting` `/sign-ins` `/sign-ups` `/signs` `/starts` `/statu` `/structures` `/systems` `/task` `/term` `/trusts` | near-miss | Page not found → "Go to the home page" | Page not found → "Go to your home" | Page not found → "Go to your home" | PASS |
| `/_throw` | route | Error page "This page could not be shown" | Page not found → "Go to your home" | blank page | **FAIL QA-1349** |
| `/_throw/` | trailing slash | Error page "This page could not be shown" | Page not found → "Go to your home" | Error page "This page could not be shown" | **FAIL QA-1349** |
| `/_throw/zz-unknown` `/_throw/zz-unknown/deeper/still` | unknown child | Page not found → "Go to the home page" | Page not found → "Go to your home" | Page not found → "Go to your home" | PASS |
| `/_example/pf-1` `/%E2%9C%93` `/admin` `/api` `/app` `/billing` `/bookings` `/calendar` `/cases.html` `/configurator` `/dashboard` `/demo` `/documents` `/favicon.ico` `/forms` `/index.html` `/invoices` `/leads` `/login` `/logout` `/pathways` `/pipeline` `/profile` `/programs` `/reports` `/robots.txt` `/sign-out` `/signin` `/signup` `/studio` `/team` `/users` `/workspace` `/zz-wholly-unknown` `/zz/wholly/unknown/deep` | wholly unknown or guessed | Page not found → "Go to the home page" | Page not found → "Go to your home" | Page not found → "Go to your home" | PASS |
| `/api/zz-unknown` | wholly unknown or guessed | a file, not a page (application/problem+json, 404) | a file, not a page (application/problem+json, 404) | a file, not a page (application/problem+json, 404) | PASS |
| `/.well-known/security.txt` | wholly unknown or guessed | a file, not a page (text/plain, 200) | a file, not a page (text/plain, 200) | a file, not a page (text/plain, 200) | PASS |
| `/assets/zz.js` | wholly unknown or guessed | a file, not a page (text/plain, 404) | a file, not a page (text/plain, 404) | a file, not a page (text/plain, 404) | PASS |

## 5. What could not be tested, and how to replay

* **Another firm's or person's data by address:** the copy holds one firm with cases; a second firm's case id typed by the first was not tried here (the nightly `tests/check_all_screens_sweep_browser.ts` and the wall checks own that). No address in this run showed a person something of another firm.
* **Real ids beyond cases:** only `/cases/<id>` and its pages were opened with a real id. The Case officer's Clients and Content screens gave the script no link to read an id from (Clients asks for the firm sign-in, QA-1342; Content refuses a case person), and time ran out to read them as the Owner. Real-id pages are what the nightly sweep opens.
* **Recording mode (IR-1)** was off. The film is shot with it on; it hides demo words but, as far as the code reads (`KnownPerson`, `RuntimeApp`), not the routing above. Not proven by screen.
* **Phone widths, dark mode, keyboard only:** not in this charter.
* **Addresses in the product documents:** `DEMO.md` names none; `design/demo-script-2026-12.md` names `/home`, `/trust`, `/pricing`, `/sign-up`, `/platform/trust`, `/link`, `/front-office/pipeline`, `/front-office/prospects/:id`, `/front-office/retainers/:id`, `/cases/:id` (with `#forms`, `#review`): all are router routes and are in the table. Other documents' `localhost:4400/…` addresses (`/account`, `/system`, `/coverage`, `/status`, `/book/sample-firm`, `/portal/sample-firm`, `/money/exports`, …) are routes too. The one address linked in the app that is not a route is `/settings/team` (QA-1348).
* **Replay.** The route list is read from the code as the nightly sweep reads it: every `<Route path>` of `web/src/App.tsx`, every `path:` of `web/src/modules/**/routes.tsx` (the `_example` fixture left out), and the nested routes of `runtime/cases.tsx` and `runtime/clients.tsx`: 161 routes, 108 without an id. Each stray kind is made from that list by the rule in §4. For each address: open it as a new page, wait until the text stops changing, read the address it ended on, the tab title, the first headings, whether the not-found body (`[data-not-found]`), the error page, the firm sign-in card or the picker is on screen, and the calls that answered 4xx. **No check file is committed with this PR** (this lane's scope was the report and the rows only): see the first question.

## 6. Questions for the tech lead

1. Should the sweep script behind this report be committed as a replayable check (`prototype/studio/tests/qa/check_stray_addresses_1216.cjs`, failing today on the ten rows) in a follow-up qa PR? Skill qa §3 asks for one per bug; this lane's "Touches" line named records only.
2. QA-1340 and QA-1341 are P-484 (3) and IR-12 BR-1b working as decided. Is the founder's 16 Dec message a change of that decision (the case area and Content ask for sign-in when no one is signed in), or only for the film copy? It is the founder's to rule (AGENTS rule 2); qa recommends the gate, because it is also what removes "some random screen".
3. For the film on Thu 17 Dec: QA-1340, QA-1342 and QA-1343 are the ones a viewer can meet by typing or by a slip of the hand. If none can be fixed in time, the safe path is to sign in at `/home` (the firm's card) before recording and never type `/cases` in a signed-out browser.

## 7. Suggestions

* One not-found body for a wrong id as well as a wrong address (QA-1343, QA-1344, QA-1346): the existing `NotFoundBody` with the area's own way back — *Needed for the proof* · *Capability*.
* The demo picker's firm people start a firm session (or the picker leaves the film copy), so one sign-in opens Cases, Clients and Home (QA-1342, and QA-1302's remainder) — *Needed for the proof* · *Capability*.
* `tests/check_all_screens_sweep_browser.ts` could add the stray kinds of §4 to its nightly list, so a new stray is caught the night it appears — *Later* · *Scaffolding*.
* A check that every `to="/…"` and `href="/…"` written in `web/src` matches a router route (it would have caught `/settings/team`, QA-1348) — *Later* · *Scaffolding*.
