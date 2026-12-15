# Golden-journey scorecard, 14 Dec 2026 (b): GJ re-walk (R1.GJ; previous `golden-journeys-2026-12-14a.md`, 11/15)

**qa milestone golden journeys, lane "GJ re-walk", next batch** (P-1009: a journey counts only when proven by this lane's walk). This lane replaces the qa lane of the same title from the old account (account switch, 14 Dec). The plan: GJ14 now, on main **4874715276** (SA1B-KEYDATES #6741 merged). Then GJ3 once AG18-CASE (#6661) merges, and GJ10 once CP1-PORTAL-Q (#6805) merges; both PRs are polled. **Batch 5 (GJ3) ran on main f383b08e10, and batch 6 (GJ10) on dfaeb3af8b. Batch 7 re-walked GJ3 on 66f35504f1, after #7107 (QA-1263's fix) merged. Batch 8 fixed the two stale walk lines on bb2090745e, so GJ3 counts: **12/15**; see below.**

The run used a cloud qa copy on main **4874715276** (`cloud-setup.sh`, then `lane.sh setup`). Live AI was off, so the run cost US$0. Nothing in the app was changed. The one test change is qa's own new check, `tests/qa/check_qa_gj14_renewal_screens.ts`. Every walk ran on its own isolated copy (qa_gj14 :4476), never on :4400. All runs were headless, because a cloud copy has no display. Screenshots stay on the qa copy's scratch folder.

## Batch 4: GJ14 walked, **fail** (score stays **11/15**: GJ1, GJ2, GJ4, GJ5, GJ6, GJ8, GJ9, GJ11, GJ12, GJ13, GJ15)

| # | Journey | Result | Evidence on 4874715276 | What holds it |
|---|---|---|---|---|
| GJ14 | **Renewal or extension** | **fail** (every part merged, P-606, so scored) | **check_qa_gj14_renewal_screens 25/27, twice** (same two lines both runs; exit 1). Builder check `check_sa1b_keydates.ts` 28/28 exit 0 (scratch database). | **QA-1210** (Bug · Critical): the status expiry step is refused `409 DECISION_SUPERSEDED` on every decision recorded through the app. **QA-1211** (Gap · Major): no screen records the status expiry. |

**GJ14 by screens** (the Sample firm's Owner at 1440 px; a client the firm won with a clear conflict check, its Visitor visa case opened from the offer and filed through the API: opening and filing are GJ1/GJ5's, not under test):
* **k1 pass.** Case page › Decision and closing › Record a decision… with nothing chosen → "Choose the outcome." in the dialog, nothing written. Approved, the letter's date, a note → the filing reads "Approved · decided 11 Dec 2026"; one DECISION row underneath.
* **k2 FAIL, two ways.**
  * *By screens:* the case page has no control to type the status expiry. Government steps › Record a step lists only the generic steps (no status expiry), and `web/src` calls no `…/milestones/status-expiry`. → **QA-1211**.
  * *Underneath:* the API door itself refuses the case's only decision: `409 DECISION_SUPERSEDED`, "This decision was corrected since", with 1 decision on the filing. The database stamps `recorded_at` with microseconds (`now()`, e.g. 01:50:35.948193); `case-status-expiry.ts:55` compares it with the millisecond Date Prisma read back, so the decision is "later" than itself. With that test row's stamp truncated to milliseconds, the same call gives 201 (line "k2 cause" PASS). The builder's check misses it because its fixture decisions carry whole-second times. → **QA-1210**.
  * To walk the rest, the check records the step through the API after that truncation (test data only, named in the check).
* **k3 pass.** A second record with a past date → 422 `DATE_PAST`, nothing more written. Government steps shows "Status expiry (from the decision letter) · Letter of 11 Dec 2026 · Due Tue 18 Jan 2028 · in 400 days · Ref. SAMPLE-LETTER-GJ14" and "Reminders planned: Fri 17 Dec 2027 (30 days before, moved to the open day before), Mon 3 Jan 2028 (15 days before), Tue 11 Jan 2028 (7 days before), Fri 14 Jan 2028 (2 days before, moved to the open day before)". Underneath: one open `status_expiry` line tied to the decision, due on the typed date. The reminder's delivery to the lead representative and officer on its day is check_sa1b_keydates K2 (fake clock), 28/28.
* **k4 pass.** "New case from this case" on the decided case → the client's page, New case panel, "Linked to C-2026-00002", kind preset **Re-application of**. Open the case (double click) → the new case's page; underneath **one** new case for the same client and **one** ACTIVE `REAPPLICATION_OF` link from it to the earlier case.
* **k5 pass.** New case: "Linked: C-2026-00002 (re-application of)", a link. Earlier case: "Linked: C-2026-00003 (re-applied as)", a link, and its status expiry still open.
* **k6 pass.** axe 0 WCAG 2.2 A/AA violations on the decided case page with its step, the panel and the new case page. No sideways scroll at 400, 1024 and 1440 px. No page error.
* **k7 pass.** The walk ends at the next capability's first step: the new case opens as a working case (Overview, Readiness 0%, its team), with no "could not be opened".

How the check got to 25/27 (fixes to the check's own setup only, nothing in the product): the first runs waited on the decision dialog's body for a footer button; used a client with no conflict check, which RQ-03's door rightly refuses ("Record a conflict-of-interest check for this client first"); and read the earlier case's steps before they loaded. The last two runs: 25/27 each, the same two k2 lines.

## Batch 5: GJ3 walked, **part** (score stays **11/15**)

The run used main **f383b08e10** (it holds AG18-CASE, #6661, merged 14 Dec 12:58 UTC as 851e8cbc4d), with a fresh `lane.sh setup` and the isolated copy qa_gj3 :4477, never :4400. Live AI was off (US$0). qa's one new check is `tests/qa/check_qa_gj3_import_cases_screens.ts`.

| # | Journey | Result | Evidence on f383b08e10 | What holds it |
|---|---|---|---|---|
| GJ3 | **Firm ready to work** | **part** (AG18-CASE works; the journey's "clients, then cases" order does not) | **check_qa_gj3_import_cases_screens 17/19, twice** (the same two lines failed both runs; exit 1). Builder checks on the same copy: `check_ag18_case.ts` 35/35 exit 0, `check_pf10s_import_browser.ts` 21/21. The journey's other steps (j_92, j_23, j_5, j_35, j_87, j_57 keyed, check_ag7_importcase) were proven on 13 Dec (`golden-journeys-2026-12-13.md`); they were not re-run here. | **QA-1263** (Gap · Major): people imported in Settings › Import are not clients, so the open-cases import refuses their rows. **QA-1264** (UX · Minor): Cases › Search cases does not find a case by its old system number. |

**GJ3 by screens** (the Sample firm's Owner, 1440 px; Settings › Import, the one engine):
* **g1 pass.** New import offers **People** and **Open cases**. People, one client row → "Done: 1 created, 0 merged, 0 skipped, 0 not imported." Underneath: a firm person, and **no client** for that person.
* **g2, with Open cases chosen (four rows), the columns matched by their names.**
  * Next: programs lists "PR" and "Citizenship". "PR" was mapped to the pack's Visitor visa program and "Citizenship" to "Not a case", both confirmed.
  * In the preview, r1 (a client the firm won through the front office, submitted 12 Oct 2026) is **CREATE "Starts at: Submitted; No owner: the case is unassigned"**, pass. r3 (an unknown email) is an error in words: "Client's email: no client of your firm has this email (a case import never creates a client)", pass. r4 is "No program or service: not imported as a case", pass.
  * **r2 FAIL.** r2 is the client imported in g1, and it gives the same error: "no client of your firm has this email". A firm moving in imports its clients and then their open cases (GJ3's order), and the case import cannot use the clients it has just imported. Making those people clients is in AG18-PEOPLE (2), "a client row also gets a client number", which is not built. → **QA-1263**.
  * Underneath, the preview wrote no case.
* **g3 pass.** Import → "Done: 1 created, 0 merged, 1 skipped, 2 not imported." Underneath: one case for the won client, imported (batch set), Open, its own case number (C-2026-0000n), old number "OF-…-1" kept. Nothing was made for r3 or r4.
* **g4, finding the case by its old number:**
  * The firm's find box finds it. The hit reads "C-2026-00004 · Client GJ3 Won Sample · Case · Matched: File number" and opens that case's page, pass.
  * **FAIL:** Cases › Search cases with the same number says **"No case matches "OF-…-1""**. Its help text lists the case number, your own reference, a person's name or an IRCC application number, and no old number. AG-18-102 says the old number is searchable, and the Cases list is where staff search cases. → **QA-1264**.
* **g5 pass.** axe 0 WCAG 2.2 A/AA violations on Programs, Preview and the result. No sideways scroll at 400 px on Settings › Import. No page error.

Fixes to the check's own driving only: the find box's opener button is shown only on narrow screens, so at 1440 the check types into the box directly.

## Batch 6: GJ10 walked, **parts missing** (score stays **11/15**)

The run used main **dfaeb3af8b** (it holds CP1-PORTAL-Q, #6805, merged 14 Dec 16:10 UTC as c863e3b016), on the isolated copy qa_gj10 :4478 (never :4400), live AI off, US$0. qa's one new check is `tests/qa/check_qa_gj10_portal_screens.ts`.

| # | Journey | Result | Evidence on dfaeb3af8b | What holds it |
|---|---|---|---|---|
| GJ10 | **Client portal** | **parts missing** (P-606: CP1-PORTAL-SIGN is #6838, open; CP1-PORTAL-PAY has no PR; #6805's body: "R1.62 stays open until CP1-PORTAL-SIGN and CP1-PORTAL-PAY"). Not scored. | **check_qa_gj10_portal_screens 23/24, twice** (the same line failed both runs; exit 1). Builder check `check_cp1_portal_q_browser.ts` 18/18 on the same copy. | **QA-1265** (Gap · Major): no screen lets the firm turn the client portal on, for a case or as the firm's default, so by screens a client's portal never shows a to-do. Then the two doors above. |

**GJ10 by screens** (a client of the Sample firm at 1440 and 375 px, and the firm's Owner for the switch). Setup used CP1-STILLNEEDED's Sample family: a case with three people and requested items, and the client invited with a password set through the API.
* **c1 pass.** Sign in: a wrong password gives "That didn't work. If you're sure of your password, wait 15 minutes and try again."; the email is kept and the password cleared. The right password opens Home.
* **c2 FAIL by screens.** With the case's portal off (the firm default, Sample: off), Home lists no to-do. The firm's Owner looks for the switch:
  * The staff case page has no portal switch.
  * Settings (Firm, People, Messages, Data, Billing, Help; "Advanced" holds two other switches) has no portal entry.
  * `web/src` never calls `…/portal-switch` or `…/portal/default`.
  * → **QA-1265**. To walk the rest, the check turns it on through the API (`PUT /api/platform/cases/:id/portal-switch`, 200).
* **c3 pass.** After a normal refresh, Home lists 5 to-dos. "National identity document: Do you hold a national identity document?" opens that part of the questionnaire, headed by its title. "No" and "Save and continue" move on, and the case's Still needed no longer asks it.
* **c4 pass.** A document to-do ("Fee payment receipt") opens the case's page. Its Still needed says "Answer and upload these on your secure link; each leaves this list once it is done." No dead link.
* **c5 pass.** On Account, a wrong current password gives "That isn't your current password." on its field. The right one gives "Your password was changed. You've been signed out on your other devices."; the session from before is ended (401). The old password no longer signs in; the new one does.
* **c6 pass.** Forgot password gives the same answer for an unknown email as for a known one ("If an account uses that email, we've sent it a link… 30 minutes…").
* **c7 pass.** axe found 0 WCAG 2.2 A/AA violations and no sideways scroll on Home with to-dos, the questionnaire part, the case page and Account, each at 375 and 1440 px. No page error. The portal pages called only `/api/portal/*` and `/api/public/*`, never `x-actor`.
* **c8 not walked.** Agreement and payment to-dos have no door on main (CP1-PORTAL-SIGN #6838, CP1-PORTAL-PAY).

## Batch 7: GJ3 re-walked after #7107, **part** (QA-1263 closed; score stays **11/15**)

Records branch `claude/qa-golden-journeys-gj3-rewalk`, from origin/main, per the tech lead's answer: P-611 refused the old lane branch once all its PRs had merged. This batch ran on main **66f35504f1**, which holds #7107 (AG18-PEOPLE (2), merged 14 Dec 20:15 UTC as 29d5da58ed). The tech lead asked for it (Lead 2, via the Desk). The lane branch had main merged in (not restarted), then `lane.sh setup` ran. The copies were fresh: qa_gj3b :4479 for the qa check and the builder checks, and each walk's own copy (walk.mjs). Nothing ran on :4400. Live AI was off, so the run cost US$0.

| # | Journey | Result | Evidence on 66f35504f1 | What holds it |
|---|---|---|---|---|
| GJ3 | **Firm ready to work** | **part**: every step works by screens, and two of the repository's walks are stale (their own lines; the app is right) | **check_qa_gj3_import_cases_screens 21/22, twice** (the one FAIL is QA-1264, both runs). j_92 24/0. j_5 41/0. j_87 13/0. **j_23 14/1** (three runs, the same W1 line). **j_35 20/1** (W1). j_57 keyed: success in walks-stripe run 49382649324, on 29d5da58ed (#7107's merge). Builder checks on qa_gj3b: check_ag7_importcase 23/23, check_ag18_case 35/35, check_ag18_people 26/26, check_pf10s_import_browser 21/21, each exit 0. | **QA-1266** (Test · Minor): j_23 W1 looks for Branding in My account; ADOPT-13 moved it to Settings. **QA-1267** (Test · Minor): j_35 W1 expects the People template's old six columns; #7107 added three. **QA-1264** (UX · Minor, open): Cases › Search cases ignores the old number. |

**GJ3 by screens** (the Sample firm's Owner, 1440 px):
* **g1 pass.** Settings › Import › New import › People, with a file of the firm's clients: "Email, First name, Last name, Client, Old system number" and one row, "yes". The columns step matches Client and Old system number by name. The preview reads CREATE, "Becomes a client: a client number from your firm's counter; No file owner: the client has none until you choose one", and the run says "Done: 1 created". Underneath, the person exists with a `case_client` linked to it. **QA-1263 closed by evidence.**
* **g2 pass.** The open-cases import's r2, the client just imported, is now CREATE, "Starts at: First delivery stage; No owner: the case is unassigned". r1 (a won client) is "Starts at: Submitted". r3 is still an error in words, and r4 is still not a case.
* **g3 pass.** The run reports "Done: 2 created, 0 merged, 1 skipped, 1 not imported.". r2's case exists for that client, imported (batch id), with its own case number and the old number kept. Nothing was made for r3 or r4.
* **g4.** The find box finds the case by its old number and opens it (pass). Cases › Search cases does not (QA-1264, Minor, unchanged).
* **g5 pass.** axe 0 on Programs, Preview and the result. No sideways scroll at 400 px. No page error.
* **A People file without a Client column** still makes persons only. That is by design: the firm says which rows are its clients, the column's help says so, and the template carries it.

**The two stale walks**, probed by hand on a fresh copy (qa_j23 :4479):
* **j_23 W1.** After sign-in, /account shows Profile, and My account's group no longer lists Branding. Settings (left nav) › /platform/settings lists Branding, and it opens the form (`[data-branding-form]`). j_23's other 14 lines (setting all five, the refusals, the booking page and email drawing the brand, a case officer refused, 400 px) pass.
* **j_35 W1.** Import is found and the empty state shows, but the template's header now has nine columns, so the walk's six-column comparison fails. Its other 20 lines pass.

Why **part** and not pass: P-1009 counts a journey by its walk, and two of GJ3's walks are red on main. This follows GJ2's precedent on 13 Dec, which stayed part while j_20 was red for the walk's own reason (QA-1085). Each fix is one line of a walk and changes nothing in the app. This is question 4 below.

## Batch 8: two stale walk lines fixed, GJ3 **pass** (score **12/15**: GJ1, GJ2, GJ3, GJ4, GJ5, GJ6, GJ8, GJ9, GJ11, GJ12, GJ13, GJ15)

The tech lead answered question 4 (Lead 2, via the Desk): fix j_23 and j_35, but only where the walk line is stale against words a merged, approved PR changed, with the PR named and the old and new lines quoted. A line that fails because the app is wrong stays failed. Re-run both twice on current main in a fresh copy, and have a diff-only reviewer approve. QA-1264 is Minor and does not hold GJ3. This batch ran on main **bb2090745e** (branch `claude/qa-golden-journeys-gj3-rewalk`), after a fresh `lane.sh setup`. Each walk used walk.mjs's own copy, the check used fresh copies qa_gj3c1 and qa_gj3c2 on :4479, and nothing ran on :4400. Live AI was off, so the run cost US$0.

**j_23 W1 (QA-1266): stale against ADOPT-13, #6813** (merged 13 Dec 17:27 UTC, "one settings hub at /platform/settings: six groups, the hub's menu beside each section, one Settings entry"). ADOPT-13 moved the firm entries, Branding among them, from the side menu's My account group into the hub. It updated j_35's entry the same way (`tests/lib/settings-hub.ts`), but not j_23's.
* Old: `const entry = p.locator('a[href="/platform/branding"]'), hasEntry = await seen(entry);` with the words "J-23 W1: the Owner signs in on the sign-in card and finds Branding in My account's menu (no address typed)".
* New: `await openHub(p); const entry = hubItem(p, "/platform/branding"), hasEntry = await seen(entry, 20_000);` with the words "J-23 W1: the Owner signs in on the sign-in card and finds Branding in the settings hub (Settings in the side menu; no address typed)". The header comment says the same.
* The app is right: Settings in the side menu opens the hub, which lists Branding, and Branding opens the form (probed by hand in batch 7).

**j_35 W1 (QA-1267): stale against #7107** (AG18-PEOPLE (2), merged 14 Dec 20:15 UTC, "a people-import client row becomes a case client"). #7107 added the People target's client fields, Client, Old system number and File owner's email (`CLIENT_FIELDS`, person.ts). The template carries every field, so the header grew from six columns to nine. Its words (ADOPT-13) also still said "My account's menu", while the walk already reached Import through the hub.
* Old: `tpl.split("\r\n")[0] === "Given names,Family name,Email,Phone,Language,Email marketing consent"`, with the words "J-35 W1: the Owner finds Import in My account's menu, … saves the People template (Given names, Family name, Email, Phone, Language, Email marketing consent)".
* New: `tpl.split("\r\n")[0] === "Given names,Family name,Email,Phone,Language,Email marketing consent,Client,Old system number,File owner's email"`, with the words "J-35 W1: the Owner finds Import in the settings hub, … saves the People template (…, Email marketing consent, and the client columns #7107 added: Client, Old system number, File owner's email; QA-1267)". The header comment's W1 also reads "settings hub (ADOPT-13, #6813)".
* The app is right: the template is the target's fields in order, and #7107's review approved them.

No other line changed. Nothing in the app changed.

| # | Journey | Result | Evidence on bb2090745e | Open, not holding |
|---|---|---|---|---|
| GJ3 | **Firm ready to work** | **pass** (every step passes by screens) | **j_23 15/0, twice. j_35 21/0, twice. check_qa_gj3_import_cases_screens 22/23, twice**: the one FAIL both runs is g4 "Cases › Search cases", which is QA-1264. On 66f35504f1 in batch 7: j_92 24/0, j_5 41/0, j_87 13/0, and j_57 keyed success (walks-stripe 49382649324). Builder checks: ag7_importcase 23/23, ag18_case 35/35, ag18_people 26/26, pf10s_import_browser 21/21. | **QA-1264** (UX · Minor): Cases › Search cases does not find the old number; the find box does. |

The check's added lines (on this branch): g1's Client and Old system number columns, matched by name, with the preview saying "Becomes a client"; the imported person is a client (`case_client`); and r2's case exists for that client. Each passed in both runs.

Diff-only review: a fresh reviewer agent read only the diff of the two walks and the check (see `qa/reviews/claude-qa-golden-journeys-gj3-rewalk.pr-comments.md`).

## Batch 9: GJ3 confirmed on main after #7152 merged, **pass** (score **12/15**: GJ1, GJ2, GJ3, GJ4, GJ5, GJ6, GJ8, GJ9, GJ11, GJ12, GJ13, GJ15)

The tech lead asked for this check: once #7152 merged, re-run j_23 and j_35 twice each on current main, each time in a fresh isolated copy.

- Main: 7199656611 (#7152 merged at 04:23 UTC, 15 Dec); `lane.sh setup` rebuilt the web app.
- Each `walk.mjs` run started and stopped its own isolated copy (j23 :4423, j35 its own port); none ran on :4400.

| Walk | Run 1 | Run 2 |
|---|---|---|
| j_23 (Branding, found in the settings hub) | 15/15 pass | 15/15 pass |
| j_35 (Import, nine-column People template) | 21/21 pass | 21/21 pass |

GJ3 counts: every GJ3 step passes on main. QA-1264 (UX · Minor, the Cases search) stays open and does not hold GJ3, per the tech lead's answer to question 2.

## The tech lead's answer on GJ14 (#7051, 14 Dec 07:03 UTC)

GJ14 must pass by screens (P-1009), so it stays a fail at 11/15. A new lane, **GJ14-FIX** (runtime + screens; R1.80), fixes QA-1210 (the compare done in SQL or by id, plus a sub-millisecond fixture in check_sa1b_keydates) and QA-1211 (an "Add status expiry" act in the case page's Government steps). It is done when `check_qa_gj14_renewal_screens.ts` passes 27/27 twice without the test-only truncation. qa then re-walks GJ14 with the same check. That answers Question 1 below.

## Still to prove in this lane (polled with gh)

| # | Waits on | State |
|---|---|---|
| GJ3 | done: **pass** in batch 8 (12/15); QA-1264 (Minor) open, not holding | — |
| GJ10 | QA-1265 (a staff portal switch on screen), CP1-PORTAL-SIGN #6838 (open), CP1-PORTAL-PAY (no PR) | re-walk with `check_qa_gj10_portal_screens.ts` once all three are on main |
| GJ14 | GJ14-FIX (QA-1210, QA-1211) | re-walk with `check_qa_gj14_renewal_screens.ts` |

## Bugs

* **New: QA-1210** (Bug · Critical, runtime) and **QA-1211** (Gap · Major, screens). Both rows are in `qa/BUGS.md`. One replayable check, `tests/qa/check_qa_gj14_renewal_screens.ts`, has two k2 lines that fail today and pass once fixed. The lane GJ14-FIX takes both.
* **New: QA-1263** (Gap · Major, runtime + screens: imported people are not clients, so their cases cannot be imported) and **QA-1264** (UX · Minor, screens: Cases › Search cases does not find the old number). Both rows are in `qa/BUGS.md`. One replayable check, `tests/qa/check_qa_gj3_import_cases_screens.ts`, has the g2 r2 line and the g4 Cases-search line, which fail today and pass once fixed.
* **New: QA-1265** (Gap · Major, screens: the firm cannot turn the client portal on by screens). Its row is in `qa/BUGS.md`. One replayable check, `tests/qa/check_qa_gj10_portal_screens.ts`, has the c2 by-screens line, which fails today and passes once fixed.
* **Batch 7: QA-1263 closed by evidence** (main 66f35504f1). **New: QA-1266** and **QA-1267** (Test · Minor: walks j_23 and j_35 are stale after ADOPT-13 and #7107; nothing in the app). Their rows are in `qa/BUGS.md`; QA-1263's row moved to `qa/BUGS-CLOSED.md`. The walk's check adds three lines: g1 "Client" and "Old system number" columns, the imported person being a client, and r2's case. They ship in the same records PR as batch 8.
* **QA-1069** (open cases cannot be imported): AG18-CASE now imports open cases for the firm's existing clients by screens (g2 r1, g3). I leave it for the tech lead to close or narrow it to QA-1263.

## Questions for the tech lead

1. QA-1211: SA1B-KEYDATES' row says "runtime + screens", and #6741 merged API only. Does GJ14 need the screen to pass (my reading: yes, a journey is walked by screens, P-1009), and which lane takes a SA1B-KEYDATES-UI row? I recommend the case-page Government steps section: an "Add status expiry" act shown on an approved decision. **Answered** (07:03 UTC on #7051): yes; the GJ14-FIX lane takes it.
2. QA-1263: GJ3 reads "import clients and open cases". Today the people import makes persons and not clients, and the case import finds only clients. Should AG18-PEOPLE's part (2) (a client row gets a client number) move ahead of its other parts, so that GJ3 can pass? Or should the case import accept a firm person with no client yet, making the client as conversion does? I recommend AG18-PEOPLE (2): one client row in the people import, and the case import unchanged. **Answered** by #7107 (AG18-PEOPLE (2), merged 14 Dec 20:15 UTC); proven in batch 7.

## Questions for the tech lead (added with batch 6)

3. QA-1265: CP1-PORTAL-SWITCH (#6649) was a runtime row ("a staff toggle on the case"), and it merged with the API only. With the Sample firm default off, no client sees a to-do unless someone calls the API. Which lane takes the screen? I recommend one row, "screens", with two parts: a "Client portal: on/off" switch in the staff case page's header (key `agent/portal:configure-visibility`), and the firm default in Settings › Firm (key `agent/portal:configure-policy`).

## Questions for the tech lead (added with batch 7)

4. GJ3 now works end to end by screens, but walks j_23 and j_35 fail on one line each because the app moved on (ADOPT-13 put Branding in Settings; #7107 added three template columns). Should qa fix the two lines in its next PR (QA-1266, QA-1267) and re-run them, so that GJ3 counts (12/15)? Or should they go to their lanes (screens for j_23, runtime for j_35)? I recommend that qa fixes both: each is one walk line, nothing in the app changes, and the evidence for the change is above. **Answered** (Lead 2, via the Desk): yes, on the stale-against-a-merged-PR condition; done in batch 8.

## Not tested, and why

* **Headed walk:** not possible, because a cloud lane has no display. These are scripted person walks, headless.
* **Shared demo (:4400) and staging:** not walked, because the demo is not served on this cloud copy and a cloud lane cannot reach staging.
* **The reminder arriving on its day** in a browser: it is 30 days away on a live copy; proven with a fake clock in check_sa1b_keydates K2.
* **GJ3's other steps** were not re-run on f383b08e10 (batch 5). They were re-run in batch 7 on 66f35504f1. j_57 is keyed (Stripe) and runs only in CI, so the walks-stripe run on #7107's merge is its evidence.
* **GJ10's document upload in the portal:** the portal sends the client to their secure (family) link to upload, by design (case-page.tsx "no door from here yet"). The upload itself is CP1-UPLOAD-STATE, which was proven on 13 Dec and not re-run here.
* **GJ10's sign-in lock-out after repeated failures, and the reset link's use:** these are check_cp1_password and check_cp1_password_browser (55/0, 27/0 on 13 Dec), not re-run here.
* **The case-import edge cases** (no dates, a status with no date, owners, crash resume, another firm, country, date format) are the builder's check_ag18_case, 35/35 on this copy. They were not walked by screens.

## Hand-over

Hand-over: done GJ14 fail (GJ14-FIX lane fixing); GJ3 PASS, confirmed in batch 9 on main 7199656611 after #7152 merged (j_23 15/15 and j_35 21/21, twice each, fresh isolated copies); QA-1264 Minor open; GJ10 parts missing (CP1-PORTAL-SIGN #6838, CP1-PORTAL-PAY), QA-1265 Major; **12/15** / next the tech lead labels this records PR; GJ10 after QA-1265 + SIGN + PAY, GJ14 after GJ14-FIX / head: the commit that adds this line / restart no
