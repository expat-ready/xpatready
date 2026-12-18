# Open bugs by root cause (qa/BUGS.md on origin/main, read 18 Dec 2026)

Source: `product/qa/BUGS.md` at origin/main, rows starting "| QA-": **233 open rows, 9 Major, 224 Minor, 0 Blocker.** 16 rows carry a film-path tag in column 2 (5 Major, 11 Minor).
Built on the Lead's §5 batches in `design/briefs/switch-2026-12-18/lead17-speed-plan-2026-12-18.md`. That file is on branch lead/2026-12-17 (not yet on origin/main). Of today's 233 rows, 204 are in its batches BB-A..HOLD-3, 11 are in BB-B, and 18 are not in any batch: the 7 Majors it lists outside the batches, plus QA-1420..1430 (the basics audit of 18 Dec).
Film 1 column: **T** = has a film-path-tagged row. **S** = names a Film 1 screen (sign-up or sign-in, firm set-up, cases list, case page, client portal, UI shell) but has no tag. **n** = neither.

## 1. Clusters (44, each row in exactly one)

| # | Cluster | Root cause (one sentence) | Rows | One PR fixes all? | Film 1 | Maj/Min | Shared files |
|---|---|---|---|---|---|---|---|
| A | Shell route guard | App.tsx still mounts the old demo frame and the simulated-person picker, with no real session check, so signed-out or wrong-role addresses open firm pages, and signing out lands on an error. | 6: 1340 1341 1342 1345 1330 1351 | Yes. One route-guard change in App.tsx, if the picker's Case officer gets a real firm session in the same PR (1342). | T | 3/3 | web/src/App.tsx, api.ts |
| B | Not-found and failed-read states | There is no shared NotFound or ErrorState component, so each page writes its own red error, dead end or raw server title, with no Try again and no heading. | 6: 1343 1344 1346 1347 393 1423 | Yes for the component. The wiring touches about 15 page files: a large but single-purpose diff. | T | 1/5 | cases.tsx, combination.tsx, library.tsx, proposals.tsx, detail-panel.tsx, templates-page.tsx, public contract.ts, controls.tsx, team page |
| C | Shell frame | frame.tsx sets no page titles, the logo is not a link, there is no skip link, the module is named three ways, and the header and nav do not adapt below 640 px. | 8: 1303 1314 1130 1427 426 1331 1460 1128 | Yes, frame.tsx. 1128 also needs help-page.tsx grouping (Unconfirmed: could be a separate PR). | T | 0/8 | components/frame.tsx, help-page.tsx |
| D | Primary button height | The shared Button's filled size is 32-40 px, under the 44 px rule at phone width. | 2: 1111 1122 | Yes, controls.tsx. | S (sign page, case page) | 0/2 | components/controls.tsx |
| E | Repeat-press guard (browser) | Buttons and links have no pending or once guard, so a double click lands twice or on the next control. | 3: 1291 1160 281 | Yes, if the Button gets a pending state. Otherwise 3 small fixes. | S (Home nav) | 0/3 | controls.tsx, preview.tsx, merge dialog |
| F | Router and workspace state | BrowserRouter has no navigation blocker, and the workspace keeps hidden pages mounted with live listeners and old dialog state. | 3: 1422 874 280 | No. 1422 needs a data-router move; 874 and 280 are separate. | S (firm set-up form) | 0/3 | App.tsx, components/workspace.tsx, programs.tsx |
| G | Date, time and phone formatting | There is no single formatter in the firm's time zone: `toLocaleString()` and local helpers each format their own way. | 8: 407 1365 922 613 1310 311 330 1129 | Yes. A shared formatter, then replace the calls in about 8 files. | T | 0/8 | sales/time.ts, team-page.tsx, acceptances-page.tsx, readiness.ts, out-of-date.ts, review pages |
| H | Wide tables at narrow widths | Tables and tab rows have no responsive pattern below about 400 px (or 1024 px), so the page scrolls sideways or squeezes columns. | 6: 413 505 813 394 282 1115 | No. 6 files, one pattern (stacked rows, or a focusable scroll region). | S (case page, Team) | 0/6 | filing-changes.tsx, team-page.tsx, send-statement.tsx, review-items.tsx, forms-coverage page |
| I | Build notes on screen | Words meant for us reach the screen with no recording or production filter: Sample, stand-in, "Unconfirmed: no counsel", P-codes, "not connected". | 7: 1363 1304 1306 1309 1313 435 1116 | No. The words sit in about 8 files. One shared `buildNote()` filter could close most of them (Unconfirmed). | T | 1/6 | conflict-panel.tsx, copy.ts, firms-page.tsx, setup-strip.tsx, privacy.tsx, documents.tsx, finished-story.ts |
| J | Raw keys and codes shown | Screens and messages print field keys, enum codes or "*" where the library label belongs. | 10: 171 190 260 266 259 442 1143 1367 187 272 | No. One label lookup (fact-name.ts or normalize.ts), but used in engine, API and web. 266 and 272 are multi-item walk rows (Unconfirmed). | S (case Forms) | 0/10 | engine/normalize.ts, fact-name.ts, document-supplies.ts, case.ts, core.ts, proposals.tsx |
| K | Release numbered two ways | The case shows the shared release id ("Release 6"), while the combination's own number is "release 2". | 2: 310 408 | Yes. | S (case header) | 0/2 | cases.tsx, runtime.ts |
| L | Case and person display name | There is no single display-name helper: a case is named by its reference or id, the client by "Client A" or "A person". | 3: 1305 1114 412 | Yes, one helper. | T | 0/3 | cases.tsx, submission.tsx, forms.tsx |
| M | Questionnaire validation | The engine's runtime checks lack end-after-start and not-future rules for periods, map an error to every box, keep refused values, and do not let "No" close a list. | 7: 1142 1366 1144 1320 387 389 406 | No. Two PRs: period rules, then error mapping and the list rule. | S (client portal questionnaire) | 0/7 | engine/runtime/case.ts, questionnaire.tsx, readiness.ts |
| N | Question wording and choice lists from form text | Library fields take questions and part titles straight from IRCC form captions and have no fixed lists (country, province, appoint or cancel). | 10: 443 298 405 444 253 82 1064 1065 432 419 | No. Library data plus client-words, per form. The plan had 1064 and 1065 as records rows; their fix is data. 419 is multi-item (Unconfirmed). | S (client questionnaire) | 0/10 | client-parts.ts, fact-name.ts, client-words, who-fills.js |
| O | Own links and privacy state | privacy.ts and person-link.ts derive the link's state and words from the newest link only, so staff and client read the wrong person's words. | 5: 358 360 357 368 369 | Yes, the privacy and person-link module. 369 needs a ruling first. | n (Unconfirmed: adults' own links may not be filmed) | 0/5 | engine/runtime/privacy.ts, person-link.ts, privacy.tsx |
| Qm | Client link one-offs | The link page and the Agent-view toast do not report state once and in full. | 2: 847 319 | No (2 files). | S (Agent view) | 0/2 | link-page.tsx, questionnaire.tsx |
| P | Library change lifecycle | A withdraw or approve does not cascade to the dependent who-fills, supplies or merge changes, nor update their row state. | 7: 1368 264 220 258 257 236 232 | Yes, the state machine in library-changes.ts. **264 and 1368 look like one defect** (qa to confirm). | n | 0/7 | library-changes.ts, who-fills.ts, document-supplies.ts, library-item-actions.tsx |
| AO | Configurator one-offs | Separate faults in proposals, gates, counts and preview, sharing no single cause. | 11: 217 230 238 213 425 224 185 243 321 335 1163 | No. 213 (answer-key gate) is a correctness fix of its own. | n (beyond the first look in I) | 0/11 | proposals.tsx, pqr-picks.ts, validate.ts, answer-key-gate.ts, forms.tsx, client-words-panel.tsx |
| R | Focus after dialogs and errors | The shared dialog does not return focus to its opener or move it to the field in error, and list parts drop focus. | 4: 437 292 1141 130 | No. The dialog fix (437, 292) is one PR; 1141 and 130 are page fixes. | S (Open a case dialog) | 0/4 | kb.js or the shared dialog, checklist.tsx, questionnaire.tsx, forms.tsx |
| S | Add-person limits and filing rows | People and filings ignores `can_add[].max`, which it already receives, and drops stored reasons and needed fields. | 4: 433 284 248 313 | Yes, filing-changes.tsx (plus cases.tsx for 248). | S (case page) | 0/4 | runtime/filing-changes.tsx, cases.tsx |
| T | Submitted state not read | The cases list, questionnaire, readiness and documents screens do not read the recorded submission, so they still ask or warn. | 5: 431 509 386 1364 428 | No. One rule, used by 5 readers. | S (cases list, case page) | 0/5 | cases.tsx, readiness.ts, sign-steps.tsx, case-checklist.ts |
| U | Case stages | case-stages.ts does not carry earlier-stage facts or deadlines forward, and does not gate the next stage. | 4: 438 371 382 374 | Yes, stages module. | S (case page) | 0/4 | case-stages.ts, stages.tsx |
| V | Readiness and review rounds | Ready to file and the review rounds have separate faults in their wording and next steps. They share files, not one cause. | 11: 1087 346 365 377 378 436 447 422 279 1243 385 | No. 1087 needs a ruling. 447 and 279 are multi-item (Unconfirmed). | S (case page) | 0/11 | readiness.ts(x), review.tsx, review-rounds.ts, findings.ts, representative-review.tsx |
| W | Case documents and checklist | The checklist and documents module has its own gaps (age basis, waiting lines, shared certificate, file sniffing). | 9: 155 333 254 334 353 380 1212 429 521 | No. 521 (an image that does not decode is stored) is a security fix of its own. | S (case page) | 0/9 | case-checklist.ts, case-documents.ts, file-type.ts, providers-panel.tsx, submission.tsx |
| X | Case page one-offs | Separate case page and Forms tab faults (accessible names, button words, the employer block, role words). | 6: 288 320 324 434 411 351 | No. 324 needs a ruling on the portal's name. | S (case page) | 0/6 | forms.tsx, cases.tsx, answer-sheet.tsx, employer.tsx |
| Y | Cross-firm read through activity and releases | `GET /activity` and `GET /releases` are scoped by case-read, not firm, so typed notes and names reach another firm's staff. | 3: 277 273 188 | Yes, case-feed.ts and main.ts. | n | 0/3 | api/src/case-feed.ts, main.ts, lifecycle.ts, document-supplies.ts |
| Z | Server repeat and concurrency | Write routes and jobs are not idempotent under a repeat or race (double audit line, doubled proposals, 500s under load). | 4: 869 615 175 914 | No. 4 modules, one pattern. | n | 0/4 | case-at-risk.ts, drafts.ts, exports.ts, replay |
| AA1 | Person matching at arrival and Find | arrival.ts and find.ts match a person only through a lead or prospect, so imported or repeat people are lost or duplicated. | 4: 804 812 810 1264 | Yes, arrival and find. 804 needs a contacts-view row first. | S (Cases search) | 0/4 | front-office/arrival*.ts, find.ts, routes.tsx |
| AA2 | Booking background jobs | Booking jobs are queued after commit with errors only logged, and read state at run time. | 3: 475 571 915 | Yes, booking/service.ts. | n | 0/3 | front-office/booking/service.ts |
| AB | Front-office words and links | Separate retainer, lead and timeline faults in words, links and merge values. | 10: 541 618 800 845 852 853 854 889 523 796 | No (about 8 files). | n | 0/10 | retainer-page.tsx, declined.tsx, case-notes.tsx, case-decision.tsx, assessment-panel.tsx, retainers service.ts, web-form-settings.ts |
| AP | Signing and pay door pages | The door pages do not name the agreement or confirm the outcome, and they show the vendor's words. | 3: 880 923 1431 | Yes, door page and pay return. | S (client portal) | 0/3 | door.ts, pay-page.tsx, portal signing page |
| AC | Messages and consent | The messages module has separate gaps in alerts, From name, sender refusal, consent storage, unsubscribe headers and counting. | 7: 811 603 695 626 627 1061 759 | No (one module, 7 changes). | n | 0/7 | platform/messages/*, consent-store.ts, unsubscribe.ts, templates.ts |
| AD1 | Sign-in code door | sign-in.ts does not normalise spaces in the code and reports a timeout after five wrong codes. | 2: 832 840 | Yes, sign-in.ts. | S (sign-in) | 0/2 | platform/identity/sign-in.ts |
| AD2 | Sign-up verify page | verify-page.tsx has no "Send a new code" and no Copy beside the firm key. | 2: 1428 1429 | Yes, verify-page.tsx (plus a shared CopyButton). | T | 0/2 | signup/verify-page.tsx |
| AD3 | Identity and permission checks | The server trusts a setting for MFA, makes the bypass audit opt-in, and no live route declares a licence key. | 3: 623 609 512 | No (3 files). | n | 0/3 | cognito.ts, firm-scope.ts, keys.ts |
| AE | Account security basics | There is no staff change-password route, and the portal session ends on a 60-minute timer with no warning. | 2: 1420 1421 | No. 2 separate features. | S (client portal) | 2/0 | client-identity/local.ts, portal/session.ts, staff My account |
| AF | Shared list basics | Lists have no shared table with sort, export and paging, so Leads also stops silently at 500 rows. | 3: 1424 1425 1426 | Yes, if a shared list component is adopted. | S (cases list) | 0/3 | programs.tsx (only aria-sort), leads read |
| AG | Undo on delete | There is no shared toast with Undo for soft deletes. | 1: 1430 | Yes. | n | 0/1 | booking types settings |
| AH | Settings and console one-offs | Separate settings, console and import faults, including a dead link to `/settings/team`. | 6: 744 802 873 1088 1251 1348 | No. | n | 0/6 | pricing-page.tsx, activity-log-page.tsx, banner-page.tsx, import contract.ts, plan-change-panel.tsx |
| AI | Trust and pay-link state | Trust reads sum payments with no reversal netted, and pay-link ownership is read from the audit trail. | 2: 912 913 | No (2 files). | n | 0/2 | client-money/trust/reads.ts, list.ts, card/pay.ts |
| AJ | Tests and tools only | Checks, suites and tools that are flaky, wrong or narrow. No app code. | 14: 420 326 841 1086 1280 1292 625 755 614 607 1290 697 775 1190 | No (each check on its own). | n | 0/14 | run-suites.sh, item-proof.mjs, skeleton.yml, isolated.sh, demo-golden.sh, tests/* |
| AK | Records rulings | A record and the build disagree, or a question needs an answer. No code until it is ruled. | 13: 592 480 500 513 1145 381 1083 1084 656 657 168 1089 696 | Yes, one records PR (the Lead). 656 and 657 may then need a row each. | S (1083, 1084 are Film 1 script scenes) | 0/13 | BACKLOG.md, DECISIONS.md, film script |
| AL | LMIA path (Film 2) | The recruitment evidence, signed offer, worker hand-off and employer summary are not built. | 1: 1072 | No. A feature (CS-98s1a, #7659), not a fix. | n (Film 2) | 1/0 | web/src (no "recruitment" screen), demo-golden.sh |
| AM | Passkey on the staging pool | A staging proof was never run. The code is green on the local stand-in. | 1: 1059 | Yes, one qa staging run, no code. | n | 1/0 | deploy-smoke.sh, check_r15_staging_walk.ts |

## 2. Totals

* Rows: 6+6+8+2+3+3+8+6+7+10+2+3+7+10+5+2+7+11+4+4+5+4+11+9+6+3+4+4+3+10+3+7+2+2+3+2+3+1+6+2+14+13+1+1 = **233**, which matches the file. **No row is in two clusters**, checked by script: 0 duplicates, 0 missing.
* Majors: A 3, B 1, I 1, AE 2, AL 1, AM 1 = **9**. Minors: **224**.
* Film-path-tagged rows: A 3, B 1, C 3, G 1, I 5, L 1, AD2 2 = **16**.
* Rows the one-PR clusters close (the "Yes" rows in §1): A 6, B 6, C 8, D 2, G 8, K 2, L 3, O 5, P 7, S 4, U 4, Y 3, AA1 4, AA2 3, AP 3, AD1 2, AD2 2, AF 3, AG 1, AK 13, AM 1 = **90 rows in 21 PRs or runs**. (E and AF hold only if a shared component is adopted.)

## 3. Proposed R1 bar (rows are labelled, never deleted)

Rule used: "before Film 1" holds the clusters with a film-path tag, every Major, and the untagged Film 1 screen clusters whose fault shows on the filmed walk itself. It does not take every case-page row, because most of those are off the filmed steps (this is a judgement; the Lead may move them).

**Before Film 1 (14 clusters, 65 rows: 9 Major, 56 Minor)**
* A (6): 3 Majors. Signed-out access to firm data would show on film.
* B (6): Major 1343. Wrong addresses show red errors.
* C (8): the shell is in every frame of the film.
* D (2): the sign and case buttons are filmed at phone width.
* G (8): six date styles on one walk (tagged 1310).
* I (7): Major 1363. Build notes on filmed screens.
* K (2): the case header's release number is filmed.
* L (3): the case and client names are filmed (tagged 1305).
* S (4): People and filings is on the filmed case page.
* AD2 (2): sign-up verify is filmed (tagged).
* AE (2): Majors (the rule). 1421 would cut a filmed client off mid-typing.
* AL (1): Major (the rule). In practice it gates Film 2, not Film 1.
* AM (1): Major (the rule). Needed only if a staging sign-in is filmed.
* AK (13): records only. 1083 and 1084 are Film 1 script scenes, so the ruling must come first. The rest can follow on the same records PR.

**Before R1 (23 clusters, 135 rows): a buyer would hit these in a first demo, or they are security or data correctness**
* F (3): losing a typed edit on a menu click.
* H (6): phone-width tables.
* J (10): raw keys in the authoring and case flows.
* M (7): questionnaire validation the client meets.
* N (10): client question wording.
* O (5): wrong words on own links.
* P (7): library state the author sees.
* AO (11): configurator demo; 213 is gate correctness.
* R (4): keyboard focus (accessibility).
* T (5): a submitted case still asks.
* U (4): multi-stage cases.
* V (11): Ready to file.
* W (9): documents; 521 is file safety.
* X (6): case page details.
* Y (3): cross-firm read, a security fix.
* AA1 (4): imported people cannot be found.
* AA2 (3): calendars keep a stale event.
* AB (10): retainer and lead words.
* AP (3): the client signing and pay pages.
* AC (7): message delivery and consent.
* AD1 (2): the sign-in code door.
* AD3 (3): MFA and bypass, a security fix.
* AI (2): money state correctness.

**After R1 (7 clusters, 33 rows): cosmetic, tools or tests only, records only**
* E (3): double-click, cosmetic.
* Qm (2): duplicated status text.
* Z (4): rare races; the data is not wrong, only the audit lines are.
* AF (3): basics ranked Could. **Flag 1426:** Leads silently stops at 500 rows; move it to before R1 if a firm could pass 500 leads.
* AG (1): Undo, ranked Could.
* AH (6): settings and console, off the demo path. **1348 (a dead link) is a one-line fix; worth taking early.**
* AJ (14): tests and tools only. Note: the red checks (1292, 1290, 326) hide regressions, so qa should take them early anyway.

Checks: 65 + 135 + 33 = 233. Majors: 9 before Film 1, 0 elsewhere. Cluster counts: 14 + 23 + 7 = 44.

## 4. Method, and rows placed without confidence

1. I parsed all 233 "| QA-" rows from origin/main: id, severity and tag (column 2), the file names in the row, and the first 330 characters of "What happens". I took the Lead's batch for each row from §5 of the speed plan.
2. I regrouped by the shared cause in the steps, expected and actual, not by the screen: shell, shared components, formatters, engine rules, server patterns, records. Rows with no shared cause stay in area "one-offs" clusters (AO, X, AB, AH), whose shared file is only where they live.
3. A script checked that each id is in exactly one cluster (0 duplicates, 0 missing), and counted the Majors and film tags from column 2.

**Unconfirmed placements:** 266, 272, 279, 419, 447 are multi-item walk rows; I placed each by its first or main item. 1163 has two halves: a refused-words preview (AO) and a browser-locale date (G). 813 has a 400 px balance (H) and mixed dates (G). 1128 is help grouping plus the phone nav (C). 1351's cause (which request gets the 403) is not named in the row. 351 could go in J (count wording) or X. 264 and 1368 may be duplicates. O's Film 1 flag depends on whether adults' own links are filmed. Rows that name no app file (about 40, for example 1342, 1330, 1314, 377, 389, 443) were placed by their words alone.
