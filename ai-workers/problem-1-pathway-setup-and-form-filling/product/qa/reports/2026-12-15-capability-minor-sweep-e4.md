# qa capability MINOR-SWEEP-E4 (close by evidence) — 15 Dec 2026

Main 72ddc35cc0 (records merged with later main before push). Scope: every open **Minor** row of `qa/BUGS.md` numbered QA-864..QA-1291 (51 rows; the 13 Major/Critical rows in that range are out of scope). Rows that open PRs #6885, #6897, #6898, #6938 close: none in this range (their BUGS diffs name QA-76..QA-645 only). Each row: fix looked up in git log, then its own check (or a new one in `prototype/studio/tests/qa/minor-sweep-e4/`) run twice on an isolated copy (:4471, :4473, :4475; AI_LIVE=off, US$0). A row closes only when the proof passed both runs; a code read alone only leaves a row open.

**Verdict:** 8 proven fixed on main: 4 closed by this PR (QA-868, QA-881, QA-1113, QA-1146); QA-864, QA-1164, QA-1180, QA-1181 were closed on main first by #7202 (sweep E1 batch 2), and these runs confirm them independently · 42 still open · 1 Question for the tech lead (QA-1161). Per the tech lead (Lead 3): closed rows are deleted from `qa/BUGS.md` and moved word for word, with proof, to `qa/reports/2026-12-15-capability-minor-sweep-e4-closed-rows.md` (not appended to `BUGS-CLOSED.md`); open rows are not edited — their notes and class tags are here and in the PR body only (tags are notes; nothing moves on them).

## Proven fixed (8; QA-868, 881, 1113, 1146 closed here, proof in the closed-rows file; the other 4 closed on main by #7202)
| Row | Fixed by | Proof (twice) |
|---|---|---|
| QA-864 | 696e9f48ee "screens: QA-929 — the Views keyboard check waits on the focus state" (merged in PR #6759, a2c0cc7ce9) | fresh copy each run, `tsx studio/tests/check_pf22s_views_browser.ts 4473 xr_studio_qa_e4b`: run 1 50/50 passed exit 0 (keyboard step PASS {"opened":true,"closed":true,"back":true}, QA-929 late-focus fail step PASS); run 2 50/50 passed exit 0, same lines |
| QA-868 | commit 5f4f8d8995 ("Merge pull request #6586", single-parent; first to add `all.filter((f) => !f.submitted)` in engine/runtime/readiness-figure.ts lowestOf, 12  | new probe `tests/qa/minor-sweep-e4/check_qa868_submitted_pill.ts 4471 xr_studio_qa_e4a` (configured checkpoint, SAMPLE-VV-FAMILY-1; one filing then all filings set SUBMITTED in SQL; /prepare + case page at 1440 px) — run 1 (fresh copy): 5 passed, 0 failed, exi |
| QA-881 | PR #7012 (merge dc93892351; commits 4df9d34d72, 819c9fe2aa "QA881-FIRM-DAY-MONEY") | `npx tsx --tsconfig api/tsconfig.json tests/check_fo7r3_exports.ts` (self-contained, own throwaway db, dropped at end) — run 1 "55 passed, 0 failed", exit 0; run 2 "55 passed, 0 failed", exit 0; E15 lines (QA-881: Toronto invoices at 02:00 UTC 6 Dec show on 5  |
| QA-1113 | commit 5b04b5a55d (PL22-K5-PLAIN), merged by PR #6833 (merge 0b26ae072e): web/src/runtime/release-update.tsx:56 is size-6 | new check S/tests/qa/minor-sweep-e4/check_qa1113_help.cjs 4475, run 1: PASS at 1440 "24 x 24 px", PASS at 375 "24 x 24 px", 0 failing; run 2: same, 0 failing (also e4c_probe.cjs, two earlier runs: 24 x 24 at 1440 and 375) |
| QA-1146 | r1c: 3c21b28a87 "R1c browser checks find the application's parts after the principal's" (PR #6758, f52a4a8d44, after e57e8e959); r1a: no test change since e57e8 | fresh copy + setup_visitor_visa.ts each time. r1a: `tsx studio/tests/runtime/check_runtime_r1a.ts 4473 xr_studio_qa_e4b` run 1 99/99 exit 0, run 2 99/99 exit 0. r1c alone: `node studio/tests/runtime/check_runtime_r1c.cjs 4473` run 1 144/144, run 2 144/144 exit |
| QA-1164 | PR #7003 (merge 54f6776515; commit 34dc62f94d, S6 line E: a staff address no route matches has no area in its trail) | check_qa1160_qa1164_m3_ui.cjs run 1: PASS "QA-1164: the not-found crumb under /platform/ does not say \"My account\""; run 2: same PASS (the same check FAILED on e57e8e959 per the row) |
| QA-1180 | PR #7003 (merge 54f6776515; commit 34dc62f94d, MINOR-BATCH-S6) | check_all_screens_sweep_browser.ts with SWEEP_ONLY on the two routes, run 1: 9/9 passed, "observed: 10 visits · page 2 · sign-in 6 · not-allowed 2 · … silent refusal 0", 0 findings (the finding access:no-not-allowed-state:/platform/automatic-messages:officer i |
| QA-1181 | PR #7003 (merge 54f6776515; commit 34dc62f94d) | same sweep runs as QA-1180 (run 1 and run 2 each 9/9 passed, not-allowed 2, silent refusal 0, 0 findings for /platform/advanced/timings:officer) |

QA-868 caveat: the probe marks filings submitted in SQL (`filing.status`), not through the Record-submission flow; it was not seen failing (no pre-fix build), its fail path is the old `lowestOf` counting submitted filings.

## Checked, left open (class tag · one-line note; rows in `qa/BUGS.md` unchanged)
| Row | Class | Note on main |
|---|---|---|
| QA-869 | REAL | FirmSwitches.change still reads `before` (line ~49) and writes via writeSetting outside one transaction/lock, so two simultaneous identical PUTs can both answer changed:true. |
| QA-870 | REAL | api/src/platform/settings.ts:178 summary still "Firm <key>: setting <key> changed"; firm-read render.ts changesOf/plainChange keeps a dotted key ("case.at_risk_marks") as is and values as true/false (FIELD_WORDS only maps lastSignInAt). |
| QA-872 | REAL | web/src/modules/client-money/monthly-check/page.tsx:139 Saved checks still hides Expected (sm), Note (md) and Saved by (lg) columns with no stacked/tap alternative below those widths. |
| QA-873 | COSMETIC-OFF-JOURNEY | History still collapses a cancelled scheduled banner's window to its start and shows it as Ended, with no "cancelled before it started" words (banner-page.tsx History). |
| QA-874 | REAL | web/src/pages/programs.tsx:148-151 still adds a window keydown Ctrl/Cmd+K listener with preventDefault and no useTabActive() guard (only a type-size change touched the file since sweep D). |
| QA-880 | REAL | api/src/front-office/signing/door.ts ended(): s.signedAt alone still returns "This agreement has been signed." after only the client signed; vendor thank-you/advert parts not walked (need BoldSign). |
| QA-889 | COSMETIC-OFF-JOURNEY | web/src/modules/front-office/assessment/assessment-panel.tsx:203 still renders `History ({runs.length}{more ? "+" : ""} runs)` — "History (1 runs)". |
| QA-890 | COSMETIC-OFF-JOURNEY | business-page.tsx:104 still `<code>{u.feature}</code>`; api/src/platform/analytics/routes.ts:93 CSV still writes u.feature (raw codes). |
| QA-912 | REAL | api/src/client-money/trust/reads.ts:39 and trust/list.ts:62 still sum money_payment amounts gross (no reversal netting); web trust/requests/contract.ts:48 mayCancel still needs paidMinor === 0. |
| QA-913 | REAL | api/src/client-money/card/pay.ts:316-324 lastLinkLine/keptAtBind/staffLink still derive pay-link ownership from the newest audit_event line ("no column"). |
| QA-914 | REAL | api/src/client-money/reports/exports.ts:157-160 still records money_export.created in its own transaction before writing done.json; a retry in between records it twice (no dedupe on export id). |
| QA-915 | REAL | api/src/front-office/booking/service.ts:~724 still queues booking.mail with bookingId/sequence/kind/to only; the booker is read when the job runs. |
| QA-922 | COSMETIC-OFF-JOURNEY | web/src/modules/platform/terms/acceptances-page.tsx:35 still `new Date(a.acceptedAt).toLocaleString()` (no locale, no firm zone). |
| QA-923 | REAL | markStarted is still called only in web/src/modules/client-money/pay/pay-page.tsx:90; the signing page's Pay does not, so the return page shows the neutral LINK_CLOSED words. Named check not run. |
| QA-1061 | REAL | messages-panel.tsx still reads only GET /platform/messages under "Every email to this person, from any of their leads." and shows "No messages yet." when the firm-mailbox emails sit in the Emails card. |
| QA-1064 | REAL | clientQuestion("person.bg_violent_org_membership") still returns the statement "Member of or associated with a group that engaged in or advocated violence…" for you and they; the fact is not in engine/runtime/client-words.ts |
| QA-1065 | REAL | relationship.child_relationship_type still says "the subject" to the client; not in client-words.ts |
| QA-1083 | COSMETIC-OFF-JOURNEY | script viewer column still promises "verified", Verify now does not say it |
| QA-1084 | REAL | script still asks to answer a group on a golden copy that is complete (not re-walked; script text unchanged) |
| QA-1086 | REAL | DW7 still fails after ij2 on a shared copy (total now 166) |
| QA-1111 | REAL | Button sizes in web/src/components/ui/controls.tsx:29 still h-9/h-8/h-10 (36/32/40), no 44 px primary at 375 (PL-22b not merged); sign page not re-measured |
| QA-1114 | REAL | web/src/runtime/cases.tsx:448 still passes `client?.name ?? clientName`, so the persona name wins; client Personal details (CLIENTA) not re-measured |
| QA-1115 | REAL | web/src/pages/combination.tsx:124 tablist is still `flex flex-wrap` |
| QA-1116 | COSMETIC-OFF-JOURNEY (demo chrome) | codes still in the finished-story stage titles and results on 72ddc35cc0 |
| QA-1119 | COSMETIC-OFF-JOURNEY | web/src/pages/programs.tsx:295-296 shows the count and the "need you" badge, whose words are sr-only; sighted readers still see two bare numbers (the tooltip explains them) |
| QA-1122 | DUP QA-1111 | same Button sizes as QA-1111 ("Invite people", "Save placement as draft" not re-measured) |
| QA-1128 | REAL | web/src/modules/platform/help/help-page.tsx:28 still one flat list (staff nav not re-measured) |
| QA-1129 | REAL | the Sample firm's office phone (samples/firms.json) is printed unformatted |
| QA-1130 | REAL | modules/platform/trust/public-trust-page.tsx passes no `home`, so frame.tsx:129 renders the brand as a span |
| QA-1141 | REAL | focus still drops to the page after Add an entry and after Remove (questionnaire.tsx addRow/confirm move no focus; confirm puts Remove before Keep) |
| QA-1142 | REAL | no problem raised for an end-before-start period outside the visit |
| QA-1143 | REAL | province options still read AB, BC, MB … |
| QA-1144 | REAL | -500 still answered with "the money … is 0" |
| QA-1145 | REAL | records question for the tech lead still undecided: reword C6.10 to P-242 |
| QA-1160 | REAL | a double-click on Next in the merge dialog still closes the dialog |
| QA-1161 | QUESTION · REAL (if the row's expectation stands) | Question for the tech lead: S6 kept h1 "Money" and "Invoice: show" (adding the reason) under AG-6-59's no-trust-word rule, while the row asks for the page's name in the heading; is S6's reading the accepted fix (close) or must the heading name the page in a neutral word? |
| QA-1162 | REAL | the feature-off state now has a link (the way on is fixed), but the heading is still "Money", not the page's own neutral name the row asks for |
| QA-1163 | REAL | the preview line and the browser-locale date are unchanged in code on 72ddc35cc0; the QA-1163 lines of the check need to set an accepted wording first to measure it |
| QA-1190 | COSMETIC-OFF-JOURNEY | api/src/demo-golden-check.ts:143 still maps p.stage.key; tools/demo-golden.sh:20 still `curl -sS` with no 2>/dev/null |
| QA-1251 | REAL | open-cases import Preview still says "Import 1 person" and the people merge note |
| QA-1264 | REAL | Cases › Search cases still does not match the old system number |
| QA-1290 | COSMETIC-OFF-JOURNEY | unchanged from 66f35504f1; screenshots a4-findbox-*.png in the e4b folder |
| QA-1291 | REAL | a double click on Home's Leads still opens Tasks |

Class counts (open + question, 43): REAL 33 (incl. QA-1161 if its expectation stands) · COSMETIC-OFF-JOURNEY 9 · DUP 1 (QA-1122 → QA-1111) · GONE 0.

## Questions for the tech lead
* **QA-1161:** PR #7003 kept the heading "Money" and "Invoice: show", added "This page reads your clients' invoices…" and leaves out the word trust (AG-6-59). The row asks for the page's name in the heading. Is #7003's version the accepted fix, or must the heading name the page in a neutral word? Row left open.
* **QA-929 (Major, outside this Minor sweep):** passed by the same two `check_pf22s_views_browser.ts` runs that close QA-864 (50/50 twice, its late-focus step PASS). Close it in a Majors retest?
* **QA-1146 leftover:** `check_runtime_r1c.cjs` run right after `check_runtime_r1a.ts` on one copy stops at 19/20 (TimeoutError, twice), and neither check runs in any CI job. New row wanted?
* **QA-1145:** records only — C6.10 in `CAPABILITIES.md` and `completion-register.md` still state P-78; a Lead records change.

## Suggestions
* *Later · Scaffolding:* `check_qa1160_qa1164_m3_ui.cjs`'s QA-1163 lines pass while the code still builds "The client reads:" from the live box (`client-words-panel.tsx:45`): the line likely draws nothing without an accepted wording; set one first so it can fail.
* *Later · Scaffolding:* the 13 Dec `check_qa_client_link_explore_1213.ts` step for QA-1141 no longer reaches the list (times out); `minor-sweep-e4/check_qa1141_list_focus.ts` replaces it (fails today: focus drops to the page after "Add an entry" and "Remove").

## New checks (`prototype/studio/tests/qa/minor-sweep-e4/`)
* `check_qa868_submitted_pill.ts <port> <db>` — QA-868 (passes on main). * `check_qa1113_help.cjs <port>` — QA-1113 (passes). * `check_qa1141_list_focus.ts <port> <db>` — QA-1141 (fails while open).

## Hand-over (15 Dec, for the tech lead, Lead 3)
* Done: all 51 Minors QA-864..QA-1291 checked; 8 proven fixed (4 closed here, moved to the closed-rows file; 4 already closed on main by #7202), 42 open untouched with notes and tags above, QA-1161 a question. Per the tech lead, closed rows no longer go to `BUGS-CLOSED.md` (that ends the repeat conflicts); `qa/BUGS.md` is main's minus QA-868, 881, 1113, 1146.
* Not started: no next batch — no Minor rows remain in this range; a range above QA-1291 needs the tech lead's word.
* Next step: the PR merges by itself on green ci, pr-rules, pr-suites and Claude Approvals; if `qa/BUGS.md` conflicts again, merge main, keep main's rows, delete only QA-868, 881, 1113, 1146.
* Nothing running: isolated copies qa_e4a/b/c (:4471, :4473, :4475) were each stopped in the command that started them; US$0.

## Closed rows
Word for word, with proof: `qa/reports/2026-12-15-capability-minor-sweep-e4-closed-rows.md`.
