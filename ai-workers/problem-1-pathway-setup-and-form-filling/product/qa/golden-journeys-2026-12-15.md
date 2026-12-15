# Golden-journey scorecard, 15 Dec 2026: GJ14 re-walked after GJ14-FIX (R1.GJ; previous `golden-journeys-2026-12-14b.md`, 11/15, then 12/15 with GJ3 in #7219)

**qa capability GJ14-RETEST** on origin/main **15b954ed2e** (after #7074 GJ14-FIX and #7184 PL-22b). Cloud qa copy, isolated copies only (never :4400), `PLATFORM_IDENTITY=local`, live AI off, US$0. No app code changed. Report: `reports/2026-12-15-capability-gj14-retest.md`.

## GJ14 Renewal or extension: **pass** (score **13/15**: GJ1, GJ2, GJ3, GJ4, GJ5, GJ6, GJ8, GJ9, GJ11, GJ12, GJ13, GJ14, GJ15)

| Journey | Verdict | Evidence | Bugs |
|---|---|---|---|
| GJ14 | **pass** (every part merged, P-606) | `check_qa1211_gj14_expiry_by_screens.ts` (by screens only, the status expiry included) **29/29 twice**: run 1 headed (xvfb, slowMo 200) on qa_gj14w :4478, run 2 headless on qa_gj14w2 :4479, exit 0 both. After the reviewer's Minor on 351cdc6dbc, the past-date line was tightened: the words must sit in the date field's own note (`aria-describedby`) and the field must be marked invalid. It then passed **29/29 twice more** (run 3 headed on qa_gj14w3 :4478, run 4 headless on qa_gj14w4 :4479), exit 0. The 14 Dec check `check_qa_gj14_renewal_screens.ts` **26/26 twice** (qa_gj14 :4476, qa_gj14b :4477), exit 0, with no test-only truncation (its "k2 cause" line runs only on a 409 and did not run). #7074's `check_gj14fix_status_expiry_browser.ts` 23/23. | QA-1210 and QA-1211 **closed**; 0 new |

**GJ14 by screens** (the Sample firm's Owner at 1440 px; the client and its submitted Visitor visa filing set up through the API, as on 14 Dec: opening and filing are GJ1/GJ5's):

* **k1 pass.** Decision and closing › Record a decision… with nothing chosen → "Choose the outcome." in the dialog, nothing written; Approved + the letter's date → "Approved · decided 12 Dec 2026", one DECISION row.
* **k2 pass (was the fail).** Government steps shows "Approved for Client GJ14 Sample, decided 12 Dec 2026. Type the status end date from the decision letter to plan its reminders." with "Add status expiry…", opened by keyboard. Empty → "Give the status end date from the letter." at the date, focused. Yesterday → "This date has already passed. A status that has ended gives no reminders: check the date on the letter." at the date, nothing written. The letter's date (400 days on) and reference, sent by double click → one status expiry step on the decision (no 409: QA-1210 fixed), the offer gone, still one after reload.
* **k3 pass.** "Status expiry (from the decision letter) · Letter of 12 Dec 2026 · Due Wed 19 Jan 2028 · in 400 days · Ref. SAMPLE-LETTER-GJ14", four reminders planned (20 Dec 2027, 4 Jan, 12 Jan, 17 Jan 2028); the Overview's Deadline shows the same date. Underneath: one open status_expiry line on the decision, an audit line.
* **k4, k5 pass.** New case from this case → the client's New case panel, "Re-application of" preset; Open (double click) → one new case, one ACTIVE re-application link; both headers name each other as links; the earlier case's status expiry stays open.
* **k6 pass.** axe 0 (WCAG 2.2 A/AA) on the three pages; no sideways scroll at 400, 1024 and 1440 px; no page error.
* **k7 pass.** The walk ends at the next capability's first step: the new case's page opens as a working case with its team.

Screenshots (decision, dialog, past date refused, the step, the panel, the new case, 400 px) were taken in the session's scratch folder; the replayable record is the check, run headed with `HEADED=1 xvfb-run -a`.

**Left as before:** GJ7 (days of waiting, not a fail), GJ10 parts missing (#6838 CP1-PORTAL-PAY; `reports/2026-12-15-gj10-rewalk-qa1265.md`).
