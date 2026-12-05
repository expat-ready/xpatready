Title: screens: R1.34 — PF-26s: "More › Export personal data" on the lead and prospect headers

No migration. No API change (parts 1-2 and the exporters are on main; the screen only reads `/api/front-office/people/:personId/exports`).

## What and why
R1.34 (one person's data as an export, logged; AG-2-93, SA-11-36, SA-11-40; journey j_34 steps 2-5). BACKLOG PF-26s: "Export personal data" on a record, one action in the record's "More" menu, shown only when the server says the person may be exported. Built to `product/screens/PF-26s/concept-addendum.md` choice (a) with §8 (the fresh challenge's 1 Blocker, 3 Major, 9 Minor, all taken in), approved by the tech lead (Lead 22, P-223 (4): an independent challenger, every finding taken in).

## Plan (as built)
* `web/src/modules/front-office/person-export/`:
  * `rules.ts` (pure, read by the test in Node): `offerOf` (§3: 200 → offered; 503 `NOT_AVAILABLE_YET` → shown, opens "Not available yet"; 403, 404, loading, any other answer, a network error → hidden), `lineOf` (§4, §8.9: QUEUED → "Preparing export…", QUEUED past the API's `STALE_MS` 30 min → "Export failed", READY → Download, FAILED, EXPIRED, a READY whose download answered 410 → expired), `polls` (only while preparing and the workspace tab shows), `reasonProblem` (trimmed, "This is required."), `refusalOf` (§8.3: 503 by code; `fields.reason` on the field), `downloadOutcomeOf` (§8.1: 410 → expired, 409 → the API's title, anything else → "Could not download the export. Please try again."), `possibleMatchWords` (§8.11).
  * `api.ts`: `useOffer` (asked once per person, kept), `useLatest` (this user's exports of the person, polled every 5 s only while preparing), `useRequestExport`, `downloadExport` (fetch with the Bearer header and save the blob, the `booking/calendar/agreement.tsx` pattern; never a plain link, §8.1 Blocker).
  * `export-menu.tsx`: `PersonExportScope` (shared state), `ExportMoreMenu` ("More" at the end of the header row, `MenuRoot modal={false}` as `MoveMenu`, aria-label "More actions: <name>, <number>"), `ExportLine` (`role="status"` under the header, §8.4).
  * `export-dialog.tsx`: the platform `Dialog`; Not available yet (the API's own words, Close only, no Why), Ask (the logged sentence, a required Why, `maxLength` 300, Sample hint "For example: the person asked for their data", Send, Cancel), Preparing, Export failed + Try again; focus back on "More" when it closes (§8.5).
* `lead-page.tsx` and `prospect-page.tsx`: the header wrapped in `PersonExportScope`, one `ExportMoreMenu` in the row, one `ExportLine` under it. A prospect with no person shows no "More" (§2).
* The possible-match note (§8.11) shows only when the lead's match is a person the viewer can see (`possibleMatch.personId` set): "Possible match with a person you cannot see" cannot be exported by this user, so "That record is exported from its own lead" would point nowhere. Said here for the Lead.
* Since this concept was written, every module's exporter merged (the runtime lane's exporters PR), so main answers `exports/allowed` 200: the real flow now works end to end, and "Not available yet" is reached only while a module has no exporter. The test covers it with a stubbed 503 and covers the real 200 flow (T6), which the addendum could not.
* P-913 (mail in connected mailboxes in the export) is the file's content, built in the API; the screen's sentence "The file holds every part of the product's data about this one person" stays true. Nothing here changes it.

## Gap named, not built (concept-addendum §5)
Client and past-client records get the same menu when their record screen exists (main has no client record page). j_34 step 1 opens "Client B's record": the journey waits for that screen.
Not complete: R1.34 also needs the client record's menu (no `qa/built/R1.34.md` here), so this PR names no completed item.

## Done when (each a pass and a fail test, `tests/check_pf26s_export_browser.ts`)
* R0 the screen's rules in Node: offer by answer, the line by state (stale QUEUED included), polling, the trimmed required Why, Send refusals by code, Download outcomes, the possible-match words.
* T1 (stubbed allowed 200 and POST, §8.2): Ask; an empty or blank Why → "This is required." and nothing sent; the API's field message on the field; 503 NOT_STARTED → Export failed + Try again; Send → "Preparing export…" in the dialog and on the line (role=status).
* T2 Not available yet (stubbed 503 now that the gate is open on main): the API's words, no Why field, on the lead and the prospect; a 503 on Send lands there; Esc closes, focus back on "More".
* T3 seeded rows (a fresh person each): Preparing; stale QUEUED → Export failed; FAILED; EXPIRED + Request again; READY → "Download (expires …)", a click with no stored file → "Could not download…", a 410 → expired; fail: another user's export is not shown.
* T4 the Case Officer (no key, the API's 403) sees no "More" and no line; fail: the Owner on the same lead does.
* T6 real, end to end: the Owner asks, the line polls from Preparing to "Download (expires …)", the click saves the real JSON file; the audit trail has requested, ready, downloaded; fail: before asking, no export and no file offered.
* T7 break round 1: a QUEUED export crossing 30 min on an open page turns into Export failed without a reload (fail: before the limit, Preparing); Cancel while Send waits keeps the dialog closed (fail: left open, it shows Preparing); a 401 on Download ends the session (fail: a 500 keeps it).
* T5 keyboard only (Enter opens, arrows, Enter picks, Esc closes, focus back), axe-core WCAG 2.2 AA 0 serious with the menu, the dialog and the line, 375/1024/1440 px, no sideways scroll, no page error.
Stop rule: stop after 3 tries on any one failing check, then a "Question for the tech lead".

## Checks and results
* `check_pf26s_export_browser.ts` 60/60 at aedbf83fc on an isolated copy (port 4501, live AI off), exit 0; the reviewer ran it twice more at aedbf83fc, 60/60 both. Through `run-suites.sh --only`: 56/56 at 85ea9dc96 (before T7).
* The suites of every browser check that opens the lead or prospect page, through `run-suites.sh --only` at 4b7c4e663 (the headers' edit unchanged since): check_fo4_sales_browser 47/47, check_fo4p2b_prospect_activity_browser 30/30, check_fo4as_assign_browser 27/27, check_fo13s_identity_browser 36/36, check_pf31_multitab_browser 76/76, check_qa779_person_email_browser 15/15, check_tk7_record_tasks_browser 11/11, check_pf22s_custom_fields_browser 39/39.
* `run-suites.sh --changed` selected about 450 suites because the new files' names (`api.ts`, `rules.ts`) match other suites' usage lines by name alone; per `/next` §4 only the touched pages' suites ran here; the PR's GitHub check runs the rest.
* Mutation: `lineOf` ignoring the 30-minute stale rule and `offerOf` showing "More" on any 5xx fail 3 R0 lines; T7's stale-on-an-open-page check fails on 85ea9dc96 (before the fix).
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0. `count-any.mjs`: 413 = base. `tsc --noEmit` (web): clean.
* `module-cards.py pr`: PASS; `tree`'s one FAIL (`components/MODULE.rows/PF-113.md`) is on the base too.
* Size: about 300 lines of app code (rules 71, api 62, dialog 63, menu 83, two pages 22) and a 282-line browser check; the addendum §8.12 planned 400-450 with the test. One screen part; no split.

Docs read: none (no new library API: Radix DropdownMenu through `MenuRoot`, TanStack Query and Playwright as used on main)
Duplicate check: searched BACKLOG.md (PF-26s only), open PRs (none for PF-26s or "Export personal data"), main's web code (no "Export personal data", no record "More" menu), qa/BUGS.md; none.
Card unchanged: the web card's items for this row are in its row file `web/src/MODULE.rows/PF-26s.md` (P-712).
Explainer: none (one menu item and one dialog on existing pages).

On the demo: open a lead (Leads › any lead) as an Owner or Case Manager: "More" at the end of the header › "Export personal data" › a reason › Send; the line under the header turns to "Download (expires …)" within seconds.
Cost: US$0 (no live AI, no paid service).

## Review
* Round 1 on 4b7c4e663e8b5cf833eb6f0b083b144e596aa461: reviewer **Changes** (I1: the T2 focus check read the focus a tick before it came back, 55/56 on a correct build; nits: the dialog after Send did not follow the line, an old download error stayed, the empty status line was display:none). Fixed in 85ea9dc96. Breaker **Changes** (M1: a QUEUED export crossing 30 min on an open page stayed "Preparing" forever, polling stopped; m1: Cancel while Send waited reopened the dialog; m2: the old download error (same as nit 3); m3: a 401 on Download did not end the session). Fixed in d73a77551 with T7, each written to fail first (M1 shown failing on 85ea9dc96). Permissions held throughout (other user 404, other firm 404, no key 403, no token 401, a token in the address ignored).
* Round 2 (the last, P-916) on aedbf83fcce5b3ec937c7b695656d9c10d50f4c1: reviewer **Approve** (0 Important, 0 Nit; 60/60 twice); breaker **Approve** (no Blocker or Major; M1, m1, m3 hold, also with the tab hidden at the limit, a newer request before the old limit, leaving the page; new m4, m5 below). Files: product/screens/PF-26s/review.md, break-report.md, journey-test-reviewer-2026-12-05.md (journey 9/10). Nothing changed after the Approve.

## Questions for the tech lead (my recommendation in each)
1. Possible-match note only for a match the viewer can see (`possibleMatch.personId` set), where the addendum says "when the lead carries possibleMatch": "That record is exported from its own lead" points nowhere for a person the user cannot see. Recommend keeping it.
2. Breaker m4: a Send that fails after the dialog was closed is not shown (the real NOT_STARTED leaves a FAILED row, so the line shows it; a network error or another 5xx leaves no trace). Recommend a follow-up: a toast for a refusal that lands on a closed dialog.
3. Breaker m5: a 401 on Download ends the session as NOT_SIGNED_IN, not the server's code ("signed in on another device" shows the plain sign-in card). Recommend a one-line follow-up passing the problem's code, as `staffApi` does.
4. No retry when `exports/allowed` fails (the addendum names it as a Minor gap); `challenge.md`'s "Lead response" section is empty: the approval is Lead 22's line in the brief (P-223 (4)).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQUWVcU23mS7Mii9nM
