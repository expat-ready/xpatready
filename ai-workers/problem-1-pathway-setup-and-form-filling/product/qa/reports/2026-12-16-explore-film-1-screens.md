# qa explore: film-1-screens, the "investor eyes" sweep (16 Dec 2026)

For the tech lead (Lead 2), started by the Founder desk on the founder's go. Item R1.80; this sweep's PASS is line 9 of FILM-1-READY. qa finds and logs; nothing was fixed. US$0: no model call, no paid service.

**FAIL: 1 Blocker and 3 Major left (QA-1360 Blocker; QA-1361, QA-1362, QA-1363 Major).** Minor: 34, in the table below, none logged as a row.

## 1. Run

* **Main walked:** `0d4567bdfb82d2d562669053c9366fe51e8a64cf` (origin/main at the start and at the end of the walk).
* **Copy:** own isolated copy `qa_film1` on :4476 (never :4400), started as the recorder starts its copy (`PLATFORM_IDENTITY=local AI_LIVE=off`), reset with `tools/demo-golden.sh 4476` → **PASS** (5 stages valued, 3 of 4 filings submitted, no copy out of date, each person once on Clients). Recording mode on before the first page. Stopped at the end (database and files removed).
* **Scenes:** the 12 of `design/demo-script-2026-12.md`, in the order and with the clicks of `tests/demo/capture-demo.ts`, then each screen again read-only.
* **Widths and people:** 1440 × 900 and 390 × 844. Owner (Elena Marchetti, signed in to the firm), Staff (Jordan Reyes, case officer, signed in), Client (the simulated client; the client's signing link; the client's own-questions link from the email), and signed out. 249 screens shot, each with its words saved and checked for demo chrome, raw ids, codes, internal words, cut text, overflow, overlap, broken images, page errors and failed calls.
* **The recorder itself did not run here:** it stops with "no video: Playwright's ffmpeg-1013 is not installed" (exit 2) on this cloud machine. Its steps were replayed one for one by a script with the same selectors and waits. QA-1360 and QA-1361 are therefore proven on the recorder's steps, not on its own run.
* **Evidence:** `qa/reports/2026-12-16-explore-film-1-screens/` (git-ignored images, as the bug list says; names below are files in that folder, `-full` is the whole page). Addresses are on the copy; the ids are that copy's.

## 2. Verdict by scene

| # | Scene | Address walked | Verdict | Blocker / Major | Minor |
|---|---|---|---|---|---|
| 0 | Sign-in opening (not a script scene) | `/sign-in`; `/home` signed out | Fail on words, already open | none new | 2 |
| 1 | The problem, the front door | `/`, `/pricing` | PASS | none | 3 |
| 2 | A firm signs up and gets ready | `/sign-up`, `/home` | PASS | none | 3 |
| 3 | A lead becomes a prospect | `/front-office/pipeline`, `/front-office/prospects/47af7574-…` | **FAIL** | QA-1363 Major | 5 |
| 4 | Retainer out | `/front-office/retainers/6b6660d2-…` | **FAIL** | QA-1360 Blocker | 4 |
| 5 | The client signs | `/sign/<token>`; fallback `/front-office/prospects/285fad4a-…` | PASS (fallback as scripted) | none | 2 |
| 6 | The case opens itself | `/cases/57d338cb-…` | **FAIL** | QA-1362 Major | 3 |
| 7 | Asked once | `/cases/57d338cb-…/questionnaire`; `/link#t=<token>` | **FAIL** | QA-1361 Major | 2 |
| 8 | Forms fill themselves | `/cases/57d338cb-…#forms` | PASS | none | 4 |
| 9 | A person decides | the same page, Submission | PASS | none | 2 |
| 10 | Readiness, then submitted | `/cases/57d338cb-…#review`, Submission | PASS | none | 2 |
| 11 | Trust | `/trust`, `/platform/trust` | PASS, with QA-1083 still open | none new | 2 |
| 12 | Next: AI workers | a title card in the recorder, no app screen | PASS | none | 0 |

Every scene was walked on main `0d4567bdfb`. A scene passes when no Blocker or Major is left on it.

## 3. Blocker and Majors

**QA-1360, Blocker: the recorder stops at scene 4.** The golden copy now carries its own retainer template, "Standard retainer". The recorder looks for one named "Standard retainer (Sample)", does not find it, and uploads a second. Prepare retainer picks a template by itself only when the firm has exactly one (`web/src/modules/front-office/retainers/retainer-card.tsx:25`), so the box stays on "Choose a template", the recorder's click does nothing, and scene 4 times out. Scene 5 then has no signing link. FILM-1-READY line 7 cannot be met. Shots: `s04-film-1440-00-retainer-templates-before.png` (one retainer template before the set-up), `…-after.png` (two), `s04-film-1440-b-prepare-dialog-rep.png` ("Choose a template"). With a template chosen by hand, scenes 4 and 5 run: `s04-film-1440-d-retainer-v2-full.png`, `s04-film-1440-f-retainer-sent.png`, `s05-film-1440-c-agree-step2.png`.

**QA-1361, Major: scene 7 films a staff notice, not the questionnaire, and the recorder would pass it.** Signed in, the case shows no hand-off button (`runtime/hand-off.tsx:52`, words only), so the recorder takes its other path: it sets the simulated client and opens the questionnaire's address. Since the QA-1302 fix a signed-in person stays themselves, so the page says "This is the Client questionnaire. As the case officer, review and change answers on the case page. Next: Client A answers this questionnaire." and nothing else: no question, no "Why we ask", no progress. The recorder waits for "parts done" but swallows the timeout and has no check for it, so the scene is marked PASS. Shot: `s07-film-1440-b-questionnaire.png`. By hand the scene can be filmed: Own links › Send… (Arjun Nair) › the email's link › code › "Your questions", 58 of 58 parts, "Why we ask" on each question, "Saved" (`s07-client-390-link-d-started.png`, `s07-client-390-link-e-part-open-full.png`). The principal applicant's family link has no Send on the page.

**QA-1362, Major: the family whose case is filmed is still an unsigned prospect.** Priya Raman is on the pipeline in "Retainer sent" (CAD 3,800) with "Convert to client" on her page, while Clients lists her as CL-00002 and her family case C-2026-00001 has three applications submitted. Clients says "A client is made when a prospect is won". The film shows the pipeline (scene 3), a signed prospect who is someone else (scene 5, Tomas Novak) and then her case (scene 6). At 1440 the "Retainer sent" column starts off the right edge, so it shows only if the board is scrolled. Shots: `s05-owner-1440-prospect-raman-retainer-sent-full.png`, `s03-owner-1440-pipeline-scrolled-right.png`, `s00-owner-1440-clients-list.png`, `s06-film-1440-a-case.png`.

**QA-1363, Major: the conflict check says on screen that part of it is not connected.** Scene 3 opens the conflict check. Its panel and its dialog both read "Other parties on cases are not searched yet (the case side's party search is not connected)", and before the check the panel reads "(our rule on Code SOR/2022-128 s. 5, 15; Unconfirmed: no counsel)". The script's own rule is not to film a screen that says something is not built. Shots: `s03-film-1440-b2-conflict-panel-before.png`, `s03-film-1440-d-conflict-dialog-no-conflict.png`, `s03-film-1440-f-conflict-and-identity.png`.

## 4. Minor findings, by scene (not logged as rows)

| # | Scene | Finding | Shot | Already open as |
|---|---|---|---|---|
| m1 | 0 | `/sign-in`, where the front door's "Sign in" leads, is the role picker "Who are you today?" with "Configuration author" and "ExpatReady staff" while recording; the firm's real card shows only on `/home` signed out | `s00-out-1440-sign-in.png`, `s00-out-1440-home-signed-out.png` | QA-1300; FILM-1-READY line 5 |
| m2 | 0 | Signed out, a typed case address opens the whole family case | `s00-out-1440-case-signed-out.png` | the stray-address lane (#7382) |
| m3 | 1 | The front door's header reads "ExpatReady" twice (logo, then page name) with an empty bar under it; Pricing and Sign-up drop the Pricing and Sign in links | `s01-film-1440-a-front-door.png`, `s01-out-1440-pricing-full.png` | new |
| m4 | 1 | "Unconfirmed: no counsel" three times and "Legal wording is Sample." on the film's first screen; four more on Pricing with "Plan names and prices are Sample." | `s01-out-1440-front-door-full.png` | Question 1 |
| m5 | 1 | Yearly prices show as "$490 per year" with no saving said; fine, noted only | `s01-film-1440-c-pricing-yearly.png` | none |
| m6 | 2 | "(Sample)" twice on sign-up ("14 days free (Sample)", "Team (Sample), monthly") | `s02-out-1440-sign-up-full.png` | Question 1 |
| m7 | 2 | Home's bookings today are at 04:30 and 06:00, Toronto time | `s02-owner-1440-home-full.png` | new (golden data) |
| m8 | 2 | Two captions for one zone on Home ("Times in America/Toronto." and "Times in Toronto time.") and three date shapes on the walk ("16 Dec, 23:59", "Dec 16, 2026, 8:18 a.m.", "2026-12-16"; also "08:21 a.m.") | `s02-owner-1440-home-full.png`, `s09-film-1440-a-prepared-reviewed-as-filmed.png` | QA-1310, #7005 |
| m9 | 3 | From Home to the pipeline the frame changes: the firm's name, the Owner's name, "?" and the Work menu go; a "Sales" header and another menu come, with no Home. The menu item is "Prospects", the page "Pipeline" | `s02-owner-1440-home-full.png`, `s03-owner-1440-pipeline.png` | new |
| m10 | 3 | The pipeline's white menu column ends at 672 px; grey below it | `s03-owner-1440-pipeline.png` | new |
| m11 | 3 | At 1440 the fourth column is cut at the right edge and the fifth ("Retainer sent") is off screen; the script says four stages, the copy has five with values | `s03-owner-1440-pipeline.png` | new |
| m12 | 3 | Staff sees "A colleague" in place of the owner's name on every card | `s03-staff-1440-pipeline.png` | new |
| m13 | 3 | The prospect's timeline is three "Change" chips in the same minute ("Moved to another stage", "Prospect updated") | `s03-owner-1440-prospect-haddad-full.png` | new |
| m14 | 4 | After the recorder's set-up the firm has two retainer templates with nearly the same name | `s04-film-1440-00-retainer-templates-after.png` | part of QA-1360 |
| m15 | 4 | The recorder picks the first representative, Daniel Osei, not the signed-in Owner; with the client Daniel Haddad the send box reads "After Daniel Haddad signs, Daniel Osei signs for the firm" | `s04-film-1440-e-send-dialog.png` | new |
| m16 | 4 | Ten or more of the 26 regulator items end in "…" in the list the scene shows | `s04-film-1440-d-retainer-v2-full.png` | new |
| m17 | 4 | "Licensing body CICC" and "Date of this version 2026-12-16" | the same | QA-435, QA-1310 |
| m18 | 5 | The client's signing page shows the licence number only from step 2 on | `s05-film-1440-a-sign-link.png`, `s05-film-1440-c-agree-step2.png` | new |
| m19 | 5 | The won prospect's right-hand card is an empty box with one small line | `s05-owner-1440-prospect-novak-signed-full.png` | new |
| m20 | 6 | A gap of about 300 px between the People cards and the tab row on the case's first screen | `s06-film-1440-a-case.png` | new |
| m21 | 6 | "Client A has answered every part" on the first screen | the same | QA-1114 |
| m22 | 6 | Scrolled, the menu column is blank white for the rest of an 18,300 px page (scenes 8 to 10) | `s09-film-1440-a-prepared-reviewed-as-filmed.png` | new |
| m23 | 7 | The client's pages carry "ExpatReady", not the firm; the tab title names the firm | `s07-client-390-link-d-started.png` | QA-1306 |
| m24 | 7 | The simulated client's list is 210 parts for the family (58 for one adult); the words are "answers once" | `s07-client-390-questionnaire.png` | observation |
| m25 | 8 | The script says the viewer sees forms marked out of date; the golden copy has none (its check requires none). The screen says "Moved to Release 7" and "No longer required 3" | `s08-film-1440-a-forms-as-filmed.png` | Question 2 (the script's words, as QA-1083) |
| m26 | 8 | The move's reason reads "(Sample finished story: release 2 files IMM 5257 Online)" at the top of the filmed section | the same | new; release numbers QA-408, QA-1116 |
| m27 | 8 | "how it is signed is not set on the release's line yet" and "("DELHI" is not in the box's option list)" | the same | new |
| m28 | 8 | "Declared or confirmed answers for 105 of 166 form fields", "11 of 42": reads as partly filled beside "forms fill themselves" | the same | observation |
| m29 | 9 | "Our reference SAMPLE-VV-FAMILY-1-1", "Receipt number SAMPLE-RECEIPT-1" (the same number for all three people), "transaction-approved-sample.pdf" | `s09-film-1440-a-prepared-reviewed-as-filmed.png` | QA-1305 for the reference; the rest new |
| m30 | 9 | "uploaded by Case officer" beside names elsewhere ("by Jordan Reyes") | the same | by the script (roles) |
| m31 | 10 | The recorder's scene 10 never shows the readiness figure the words name: it is at the top of the page (scene 6) | `s10-film-1440-a-review-as-filmed.png`, `s10-film-1440-c-readiness-top.png` | new |
| m32 | 10 | "How this is worked out" lists a block (no validated copy) beside the representative's review | `s10-film-1440-d-how-worked-out.png` | #7351 (FILM-1-READY line 2) |
| m33 | 11 | Verify now answers "Sample firm: its changes are on the demo's own chain, which restarts at each reset." with no "verified", and says "demo" while recording | `s11-film-1440-c-platform-trust-verified.png` | QA-1083 |
| m34 | 11 | The firm's Trust page shows our row codes ("Evidence: … (R1.4, Proven); … (R1.3, In progress)") and "Local copy: not hosted"; the public page says "Unconfirmed: no counsel" seven times, "Sample: 5 without an official source", and two as-of dates (7 and 11 December) | `s11-film-1440-c-platform-trust-verified-full.png`, `s11-film-1440-a-trust-public-full.png` | new |

## 5. The checklist, across all screens

* **Menus and labels:** all 20 items of the firm's menu and Home's 7 links open the page they name, as Owner and as Staff (`s00-owner-1440-menu-*.png`, `s02-owner-1440-ready-*.png`). Clicking through builds a tab strip; the Bookings tab is titled "Calendar".
* **Demo chrome while recording:** none of the recorder's eight strings on any of the 249 screens. Sample labels and "Unconfirmed: no counsel" stay (m4, m6, m34).
* **Raw codes and ids:** no database id and no ALL_CAPS state shown to a person. Prospect and lead numbers (P-00004, L-00004) are the product's own. Row codes on Trust (m34), sample references (m29).
* **Dates, money, status:** money agrees (CAD 4,500 on the board, CAD 4,500.00 on the retainer and the signing page). Dates: m8. Status: QA-1362.
* **Layout:** no sideways overflow on any screen at either width, no broken image, no page error. Cut text: m11, m16. At 390 the firm header cuts the firm's name to "Sample im…" and the person to "E" (QA-1331), and the menu is four scrolling rows (QA-1128).
* **Empty states:** plain and useful (Needs you, Emails, Tasks, Signature requests, the Corporate board's "No prospects yet. Engage a lead to start one.").
* **Loading and errors:** calls held 6 s show "Checking who is signed in…" or "Loading the plans…"; a failing server gives Pricing "Something went wrong on our side. Please try again." and gives firm pages the sign-in card with "Not signed in"; no blank page (`*-state-loading-*.png`, `*-state-error-*.png`, `*-state-offline-*.png`).
* **Corporate view:** on main the Individual / Corporate switch shows on the pipeline for the Sample firm, for Owner and Staff; the menu has no Corporate entry. No firm on the golden copy is without it, and main has no per-firm rule yet (#7387 open), so "absent for a firm without it" could not be tested: see Question 3.
* **Client as a visitor to staff pages:** the simulated client sees the sign-in card on `/home` and the pipeline, and no case content on the case address.

## 6. Not tested, and limits

* The recorder's own run and its video (no ffmpeg here). A headed walk: none (no display); every screen was walked headless and read as words and as images.
* Step 3 of the signing page and paying (the script films the fallback). Sign-up was shown and its empty-form messages read; no firm was created.
* No replayable check was added: this lane's Touches are the bug list and this report only. QA-1360 and QA-1361 are checked by the recorder itself once it runs.
* No suite rerun, no coverage, no axe pass (records-only explore).

## 7. Questions for the tech lead

1. Recording mode "may hide" the Sample label (founder, 16 Dec). The film's first three screens show "Sample" five times and "Unconfirmed: no counsel" seven times. Hide them while recording, or keep them? Recommendation: hide the Sample words while recording and keep the film's one spoken line.
2. Scene 8's viewer column still says "forms marked out of date". Change the script's words to what the golden copy shows, as for QA-1083? Recommendation: yes.
3. "The corporate view is absent for a firm without it": which firm is without it today? Every Sample plan includes corporate cases and the switch has no rule on main. Recommendation: test it on #7387's copy when that PR is ready.
4. QA-1362 is rated Major because a status disagrees across filmed screens; it shows only if the board is scrolled. Keep Major, or Minor for the film?

## 8. Suggestions

* The recorder asserts what each scene must show (scene 7: "parts done"; scene 10: the readiness figure), so a wrong screen cannot pass. *Needed for the proof* · *Scaffolding*.
* `demo-golden.sh`'s check also requires that a client with a case is a won prospect. *Needed for the proof* · *Scaffolding*.
