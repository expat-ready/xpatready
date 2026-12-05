# Journey scorecard: Release 1 walks journeys and qa packs (5 Dec 2026)

Read-only audit for the tech lead. Fixes become backlog rows only after the Lead's review. Read on main `5a8e2fd52` (5 Dec, 02:27 UTC). Live AI off, US$0. Nothing in the app or the tests was changed.

## Answer in four lines

* **Average score 6.6 / 10. 8 of 74 journeys pass** (8 or more, no criterion at 0): j_30, j_31 (alias of j_30), j_35, j_46, j_55, j_64, j_70, j_92. Journeys of rows marked **Works** average 6.7, and only 8 of 64 pass.
* **Worst gap 1: recovery is almost never tested.** 53 of 74 journeys never reload mid-step, go back, double-click, retry after a failed save or restart. A person meets these every day.
* **Worst gap 2: nobody re-walks the journeys.** Only 7 distinct journeys were walked on GitHub since 1 Dec (j_6, j_58, j_64, j_75, j_95, j_111, j_113: all green, j_6 once red then green). The nightly re-runs only the C-row acceptance packs (`works-set.mjs` reads only `C<n>.<n>` ids). A journey walks only when its own file changes or at an item's last merge (item-proof: 2 items proved since 25 Nov, 98 runs skipped). So a Works row's journey can break without anyone seeing it. Also, on a push to main a FAIL step never fails the walk job (walks.yml, ENF-733).
* **Worst gap 3: phone widths and the strict browser gate are missing.** 1 journey tests a phone width (j_30 at 375 px). 46 run only at 1440 px. No journey runs with `JOURNEY_STRICT=1` or measures LCP/CLS, so the skill's speed criterion is tested nowhere. 35 R1 rows have **no journey at all**, 14 of them marked Works.

## How it was scored (and what that does and does not say)

The `journey-test` skill (§6) scores a *walk of the product*. This audit scores what each *journey file proves*, on ten criteria that follow the skill's steps 1–5 and the brief. Each criterion scores 0, ½ or 1, and the total is out of 10. Pass is 8 or more with no 0.

| Code | Criterion | 1 = | ½ = | 0 = |
|---|---|---|---|---|
| Rw | Row named | header names the R1 row and its Done-when clauses | alias of another journey | none |
| Sc | Walks real screens like a person | browser, ≥30 clicks/fills/reads by role or label | browser but thin, or API only because the row has no screen yet | API only where screens exist |
| Ro | Roles and refusals | wrong role refused, on screen or with a 403, ≥8 checks | a few | none |
| Er | Error and validation messages | bad input and the words a person reads, ≥6 | 1–5 | none |
| Rc | Recovery | reload, back, double click, retry, restart or undo, ≥3 | 1–2 | none |
| Da | Data underneath | DB/API read-back and audit line, ≥6 | 1–5 | none |
| Ax | Accessibility | axe WCAG 2.2 A/AA on states **and** keyboard steps | one of them | neither (– = no screen) |
| Sz | Screen sizes | ≥2 widths incl. ≤420 px, with a no-sideways-scroll check | 2 widths or a scroll check | one width, no check (– = no screen) |
| Re | Real path, not fakes | no fakes, ≤2 direct DB writes | some fakes or seeded writes | the main path runs on a fake (≥10 uses) |
| St | Walked green lately | walked on GitHub since 1 Dec, all green | not walked since 1 Dec, or red then green | red |

Screenless rows (j_4, j_9, j_13, j_59, j_65, j_91, j_96, j_106, j_107) score – on Ax and Sz, and their total is scaled over 8 criteria. **Limits:** the scores come from reading the code (pattern counts per file, checked by hand on 15 files: j_9, j_19, j_31, j_32, j_38, j_41, j_48, j_49, j_53, j_61, j_65, j_75, j_76, j_79, j_85, j_98, j_104). Nobody walked the screens in a browser for this audit. Plain words, visual quality and speed (skill §6) cannot be judged from a script. The founder's two human samples did that for R1.10 (8.5) and R1.48 (7.5, a "no"), `qa/human-sample.md`. A count can over- or under-credit one file by ½ on a criterion. Read each row as a direction, not a verdict on the row's Works status. Method scripts and raw counts: `journey-scorecard-2026-12-05-method.md` beside this file.

## Scorecard (74 journeys)

| Journey | R1 row (plain name) · status | Rw Sc Ro Er Rc Da Ax Sz Re St | Score | Pass | Main gaps | Fix in one line |
|---|---|---|---|---|---|---|
| j_4 | R1.4,R1.5 Each query runs inside its firm · Works | 1 ½ ½ ½ **0** 1 – – 1 ½ | 6 | no | recovery, walks real screens, role refusals | send the same request twice and restart the API mid-step; check one record and a clear refusal |
| j_5 | R1.5,R1.6 Staff sign-in with two-step, passkeys, lock-out  · Partial | 1 1 1 ½ **0** 1 1 **0** 1 ½ | 7 | no | recovery, screen sizes, error messages | add reload mid-step, back, double click and retry after a failed save |
| j_6 | R1.6 Permissions: deny by default, own versus all, mo · Works | 1 1 1 ½ **0** 1 1 ½ 1 ½ | 7.5 | no | recovery, error messages, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_8 | R1.8 Audit trail nobody can edit · Works | 1 ½ 1 **0** **0** 1 ½ ½ 1 ½ | 6 | no | error messages, recovery, walks real screens | add a bad-input step that reads the field message a person sees |
| j_9 | R1.9 Background jobs, schedules, reminders · Works | ½ ½ **0** **0** 1 ½ – – ½ ½ | 4.5 | no | role refusals, error messages, row named | add a wrong-role walk: refused on screen and 403 by URL |
| j_10 | R1.10 Checking every input · Works | 1 ½ 1 1 **0** 1 **0** **0** 1 ½ | 6 | no | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_13 | R1.13 Logs, metrics, error reports, alerts · Works | 1 ½ 1 1 **0** ½ – – ½ ½ | 6 | no | recovery, walks real screens, data underneath | send the same request twice and restart the API mid-step; check one record and a clear refusal |
| j_19 | R1.19 A firm is created once, with plan, trial and own · Works | 1 1 **0** ½ **0** 1 **0** **0** 1 ½ | 5 | no | role refusals, recovery, accessibility | add a wrong-role walk: refused on screen and 403 by URL |
| j_20 | R1.20 One entitlement check; seat and plan limits; dow · Works | 1 1 1 1 **0** 1 1 ½ 1 ½ | 8 | no | recovery, screen sizes, walked green lately | add reload mid-step, back, double click and retry after a failed save |
| j_21 | R1.21 Our own invoices with sales tax · Works | 1 1 ½ ½ **0** 1 ½ ½ 1 ½ | 6.5 | no | recovery, role refusals, error messages | add reload mid-step, back, double click and retry after a failed save |
| j_23 | R1.23 Firm logo, colour, sender name, favicon, banner · Works | 1 1 1 ½ **0** 1 1 ½ 1 ½ | 7.5 | no | recovery, error messages, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_24 | R1.24 Each firm's own web address · Works | 1 ½ 1 1 **0** 1 ½ ½ 1 ½ | 7 | no | recovery, walks real screens, accessibility | add reload mid-step, back, double click and retry after a failed save |
| j_26 | R1.26 Public enquiry form, hardened against abuse · Works | 1 1 ½ ½ **0** 1 ½ **0** 1 ½ | 6 | no | recovery, screen sizes, role refusals | add reload mid-step, back, double click and retry after a failed save |
| j_27 | R1.27,R1.28,R1.30 Every lead carries a source · Works | 1 1 ½ ½ **0** 1 ½ **0** 1 ½ | 6 | no | recovery, screen sizes, role refusals | add reload mid-step, back, double click and retry after a failed save |
| j_28 | R1.28 Consent recorded per purpose · Works | 1 1 1 1 **0** 1 ½ ½ ½ ½ | 7 | no | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_29 | R1.29 One person record; duplicate warning; safe merge · Works | 1 1 1 ½ 1 1 1 **0** 1 ½ | 8 | no | screen sizes, error messages, walked green lately | repeat the main path at 400 and 1024 px with no sideways scroll |
| j_30 | R1.30,R1.31 Lead lists, filters and board · Works | 1 1 1 1 1 1 1 1 1 ½ | 9.5 | yes | walked green lately | walk it nightly on main; today it runs only when its file changes |
| j_31 | R1.30,R1.31 (alias of j_30) Lead lists, filters and board · Works | ½ 1 1 1 1 1 1 1 1 ½ | 9 | yes | row named, walked green lately | name the row and each Done-when clause in the header and step names |
| j_32 | R1.32,R1.33 Assign, take, reassign; Unassigned; assignment r · Works | 1 1 ½ **0** ½ 1 **0** **0** 1 ½ | 5.5 | no | error messages, accessibility, screen sizes | add a bad-input step that reads the field message a person sees |
| j_33 | R1.33 Phone numbers · Works | 1 1 **0** 1 **0** 1 1 **0** 1 ½ | 6.5 | no | role refusals, recovery, screen sizes | add a wrong-role walk: refused on screen and 403 by URL |
| j_35 | R1.35 Contacts import from a spreadsheet · Works | 1 1 1 ½ 1 1 ½ ½ 1 ½ | 8 | yes | error messages, accessibility, screen sizes | add a bad-input step that reads the field message a person sees |
| j_37 | R1.37 Public booking page; no double booking · Works | 1 1 1 **0** 1 1 ½ **0** ½ ½ | 6.5 | no | error messages, screen sizes, accessibility | add a bad-input step that reads the field message a person sees |
| j_38 | R1.38,R1.40 Time zones from booking page to invite · Works | 1 1 **0** ½ **0** 1 ½ **0** ½ ½ | 5 | no | role refusals, recovery, screen sizes | add a wrong-role walk: refused on screen and 403 by URL |
| j_39 | R1.39 Staff calendar screen · Works | 1 1 1 ½ **0** 1 1 ½ ½ ½ | 7 | no | recovery, error messages, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_41 | R1.41 Staff hours and time off · Works | 1 1 **0** **0** **0** ½ **0** **0** ½ ½ | 3.5 | no | role refusals, error messages, recovery | add a wrong-role walk: refused on screen and 403 by URL |
| j_42 | R1.42 Reschedule or cancel by link; outcomes; consult  · Works | 1 1 ½ ½ **0** 1 1 **0** ½ ½ | 6 | no | recovery, screen sizes, role refusals | add reload mid-step, back, double click and retry after a failed save |
| j_45 | R1.45,R1.46 Firm templates, field picker, preview with a rea · Works | 1 1 1 1 **0** 1 ½ ½ 1 ½ | 7.5 | no | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_46 | R1.46 Template text editor (a plain text box) · Works | 1 1 1 1 ½ 1 1 ½ 1 ½ | 8.5 | yes | recovery, screen sizes, walked green lately | add reload mid-step, back, double click and retry after a failed save |
| j_48 | R1.48 Sending, delivery state, bounces, the firm's sen · Works | 1 1 1 1 **0** 1 1 ½ **0** ½ | 7 | no | recovery, real path, no fakes, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_49 | R1.49 Consent gate before every send; unsubscribe · Works | 1 1 ½ ½ **0** 1 ½ ½ **0** ½ | 5.5 | no | recovery, real path, no fakes, role refusals | add reload mid-step, back, double click and retry after a failed save |
| j_50 | R1.50 In-app notifications; personal notification sett · Works | 1 1 ½ ½ ½ 1 1 ½ 1 ½ | 7.5 | no | role refusals, error messages, recovery | add a wrong-role walk: refused on screen and 403 by URL |
| j_53 | R1.53 Retainer with the regulator's 26 items; versione · Works | 1 1 **0** **0** **0** 1 1 **0** 1 ½ | 5.5 | no | role refusals, error messages, recovery | add a wrong-role walk: refused on screen and 403 by URL |
| j_54 | R1.54 E-signature with evidence; send any document for · Partial | 1 1 ½ ½ **0** 1 **0** ½ ½ ½ | 5.5 | no | recovery, accessibility, role refusals | add reload mid-step, back, double click and retry after a failed save |
| j_55 | R1.55 Withdraw, re-issue, decline, signed offline · Works | 1 1 1 1 ½ 1 ½ ½ 1 ½ | 8 | yes | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_56 | R1.56 Client invoices, tax by province, government-fee · Works | 1 ½ 1 1 **0** 1 ½ **0** 1 ½ | 6.5 | no | recovery, screen sizes, walks real screens | add reload mid-step, back, double click and retry after a failed save |
| j_58 | R1.58 Trust or operating on every payment; per-client  · Partial | 1 ½ 1 1 1 1 **0** **0** 1 1 | 7.5 | no | accessibility, screen sizes, walks real screens | run axe on each state and walk the main path by keyboard only |
| j_59 | R1.59 Money arithmetic · Works | 1 ½ 1 1 **0** 1 – – 1 ½ | 7.5 | no | recovery, walks real screens, walked green lately | send the same request twice and restart the API mid-step; check one record and a clear refusal |
| j_60 | R1.60 Deposit request prepared on signature · Partial | 1 ½ 1 1 **0** 1 **0** **0** 1 ½ | 6 | no | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_61 | R1.61 Sign and pay by single-use link · Works | 1 1 1 1 **0** 1 **0** ½ ½ ½ | 6.5 | no | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_64 | R1.64 Upload that resumes after a dropped connection · Works | 1 1 1 ½ ½ 1 1 ½ 1 1 | 8.5 | yes | error messages, recovery, screen sizes | add a bad-input step that reads the field message a person sees |
| j_65 | R1.65 Private storage in Canada: firm-prefixed keys, v · Works | 1 ½ 1 ½ 1 1 – – **0** ½ | 7 | no | real path, no fakes, walks real screens, error messages | replace the fake or seeded step with the real path or label it HELD |
| j_67 | R1.67 File-type check · Works | 1 ½ 1 ½ **0** 1 ½ ½ 1 ½ | 6.5 | no | recovery, walks real screens, error messages | add reload mid-step, back, double click and retry after a failed save |
| j_68 | R1.68 Preview for staff review · Works | 1 1 ½ ½ **0** 1 1 ½ 1 ½ | 7 | no | recovery, role refusals, error messages | add reload mid-step, back, double click and retry after a failed save |
| j_69 | R1.68,R1.69 Preview for staff review · Works | 1 ½ 1 ½ **0** 1 1 ½ ½ ½ | 6.5 | no | recovery, walks real screens, error messages | add reload mid-step, back, double click and retry after a failed save |
| j_70 | R1.70 Expiry, translation and notarisation flags · Works | 1 1 1 1 1 1 1 ½ 1 ½ | 9 | yes | screen sizes, walked green lately | repeat the main path at 400 and 1024 px with no sideways scroll |
| j_72 | R1.72 Case with applicants, representative, pinned rel · Works | 1 ½ ½ ½ ½ 1 1 ½ 1 ½ | 7 | no | walks real screens, role refusals, error messages | walk the row's screens by clicks and reading, API only for the data check |
| j_74 | R1.74 Government deadlines that remind; working days w · Works | 1 1 ½ **0** ½ 1 1 ½ ½ ½ | 6.5 | no | error messages, role refusals, recovery | add a bad-input step that reads the field message a person sees |
| j_75 | R1.75 Tasks: My Tasks, Unassigned, handover · Partial | 1 1 ½ **0** **0** 1 ½ **0** 1 1 | 6 | no | error messages, recovery, screen sizes | add a bad-input step that reads the field message a person sees |
| j_76 | R1.76 Notes; one timeline per record · Works | 1 ½ 1 **0** **0** 1 **0** **0** 1 ½ | 5 | no | error messages, recovery, accessibility | add a bad-input step that reads the field message a person sees |
| j_77 | R1.77 Submission number and UCI; decision, close, reop · Works | 1 1 1 ½ **0** 1 ½ ½ ½ ½ | 6.5 | no | recovery, error messages, accessibility | add reload mid-step, back, double click and retry after a failed save |
| j_79 | R1.79 Firm dashboards and reports · Works | 1 ½ **0** **0** **0** 1 ½ ½ 1 ½ | 5 | no | role refusals, error messages, recovery | add a wrong-role walk: refused on screen and 403 by URL |
| j_85 | R1.85 Data-request register with legal hold · Works | 1 ½ 1 ½ **0** 1 **0** **0** ½ ½ | 5 | no | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_86 | R1.86 Breach register with firm notices · Works | 1 ½ 1 1 **0** 1 ½ ½ 1 ½ | 7 | no | recovery, walks real screens, accessibility | add reload mid-step, back, double click and retry after a failed save |
| j_87 | R1.86,R1.87 Breach register with firm notices · Works | 1 ½ ½ ½ **0** 1 1 ½ 1 ½ | 6.5 | no | recovery, walks real screens, role refusals | add reload mid-step, back, double click and retry after a failed save |
| j_88 | R1.88 The firm reads its own audit log · Works | 1 1 1 ½ **0** 1 1 ½ 1 ½ | 7.5 | no | recovery, error messages, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_89 | R1.89,R1.90 Public pricing page · Works | 1 ½ **0** ½ 1 1 1 ½ 1 ½ | 7 | no | role refusals, walks real screens, error messages | add a wrong-role walk: refused on screen and 403 by URL |
| j_90 | R1.90 Self-serve sign-up, email check, trial with no c · Works | 1 1 1 1 **0** 1 ½ ½ 1 ½ | 7.5 | no | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_91 | R1.91 Plans, change, cancel, invoices, card update, ye · Partial | 1 ½ **0** ½ **0** 1 – – 1 ½ | 5.5 | no | role refusals, recovery, walks real screens | add a wrong-role walk: refused on screen and 403 by URL |
| j_92 | R1.92 Firm profile, offices and time zones, licence-nu · Works | 1 1 1 1 ½ 1 1 ½ 1 ½ | 8.5 | yes | recovery, screen sizes, walked green lately | add reload mid-step, back, double click and retry after a failed save |
| j_93 | R1.87,R1.93 Our access to a firm's data, logged and shown to · Works | 1 ½ 1 ½ **0** 1 **0** **0** 1 ½ | 5.5 | no | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_95 | R1.95 Custom fields and saved views · Works | 1 1 1 1 **0** 1 ½ **0** 1 1 | 7.5 | no | recovery, screen sizes, accessibility | add reload mid-step, back, double click and retry after a failed save |
| j_96 | R1.96 Reversals, refunds, credit notes, payment plans, · Works | 1 ½ 1 1 **0** 1 – – 1 ½ | 7.5 | no | recovery, walks real screens, walked green lately | send the same request twice and restart the API mid-step; check one record and a clear refusal |
| j_98 | R1.98 Corporate clients, employers, LMIA · Partial | 1 1 **0** ½ **0** 1 **0** **0** 1 ½ | 5 | no | role refusals, recovery, accessibility | add a wrong-role walk: refused on screen and 403 by URL |
| j_100 | R1.100 Recorded acceptance of our terms, privacy notice · Works | 1 1 ½ ½ **0** 1 **0** **0** 1 ½ | 5.5 | no | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_102 | R1.102 Find a person or case by name, email or file num · Works | 1 ½ ½ ½ **0** 1 1 ½ 1 ½ | 6.5 | no | recovery, walks real screens, role refusals | add reload mid-step, back, double click and retry after a failed save |
| j_104 | R1.104 Consultation agreement signed before the first c · Works | 1 1 1 ½ **0** 1 ½ **0** **0** ½ | 5.5 | no | recovery, screen sizes, real path, no fakes | add reload mid-step, back, double click and retry after a failed save |
| j_105 | R1.105 Keep periods; a leaving firm is closed, not dele · Partial | 1 ½ 1 1 ½ 1 ½ ½ 1 ½ | 7.5 | no | walks real screens, recovery, accessibility | walk the row's screens by clicks and reading, API only for the data check |
| j_106 | R1.106 Pathway assessment AS-1: Express Entry and FSW s · Partial | 1 ½ ½ ½ **0** 1 – – 1 ½ | 6 | no | recovery, walks real screens, role refusals | send the same request twice and restart the API mid-step; check one record and a clear refusal |
| j_107 | R1.107 Pathway assessment AS-2: five provincial streams · Partial | 1 ½ **0** ½ **0** 1 – – 1 ½ | 5.5 | no | role refusals, recovery, walks real screens | add a wrong-role walk: refused on screen and 403 by URL |
| j_108 | R1.108 Conflict-of-interest check · Works | 1 1 ½ 1 ½ 1 ½ **0** ½ ½ | 6.5 | no | screen sizes, role refusals, recovery | repeat the main path at 400 and 1024 px with no sideways scroll |
| j_109 | R1.109 Complaints record · Works | 1 1 ½ ½ **0** 1 **0** **0** 1 ½ | 5.5 | no | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_110 | R1.110 Client identity check · Works | 1 1 1 ½ **0** 1 **0** **0** 1 ½ | 6 | no | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_111 | R1.111 Client statement and period exports for the acco · Works | 1 1 ½ ½ **0** 1 ½ **0** 1 1 | 6.5 | no | recovery, screen sizes, role refusals | add reload mid-step, back, double click and retry after a failed save |
| j_113 | R1.113 Platform-wide maintenance mode with a bilingual  · Works | 1 ½ 1 ½ 1 1 **0** **0** 1 1 | 7 | no | accessibility, screen sizes, walks real screens | run axe on each state and walk the main path by keyboard only |

## The 10 weakest journeys, with one concrete improvement each

| # | Journey · row | Score | What is missing (read by hand) | Concrete improvement |
|---|---|---|---|---|
| 1 | j_41 · R1.41 staff hours and time off (Works) | 3.5 | A happy path only: hours set and day off added at 1440 px. No wrong role, no bad hours (end before start, overlapping day off), no reload, no axe, one width. | Add W5–W8: a Case Officer opens a colleague's Availability (refused on screen, 403 by URL); "17:00–09:00" shows the field message and nothing is saved; reload after Save keeps the hours; axe and keyboard on Availability at 400/1024/1440 px. |
| 2 | j_9 · R1.9/R1.13 background jobs (Works) | 4.5 | API and DB only; no row named in its header line; firm, host and type written straight to the DB; the reminder actually sending is "J-37's". | Book through the public booking page (FO-3w is on main now) instead of `fetch`, name R1.9's Done-when clauses, and add a step where a job fails, retries and reaches the alert. |
| 3 | j_19 · R1.19 firm sign-up with plan, trial, owner (Works) | 5 | Done-when says "the same verified email again is refused in words", but there is no error step and no wrong role. One width, no axe. | Add W4: the same email signs up again and the screen names the refusal; an expired or reused confirm link shows plain words; axe on Pricing, Sign up and Check your email at 400 px. |
| 4 | j_38 · R1.38/R1.40 time zones, invite files (Works) | 5 | Booker zone and mail text are checked; no refusal (booking in the past or a day off), no reload, one width. | Add a booker in Asia/Kolkata at 400 px whose slot crosses midnight; a past slot is refused in words; open the .ics and check DTSTART in UTC. |
| 5 | j_76 · R1.76 notes, one timeline per record (Works) | 5 | Written before its parts merged: W1–W4 call `POST /notes` and read the history by API. No note screen is walked, no error (empty or very long note), no axe. | Rewrite W1–W4 on the case page's Notes panel (type, Save, see author and time), add an empty and a 10,000-character note, and walk the walls step (firm B cannot read A1's timeline) on screen as well as by API. |
| 6 | j_79 · R1.79 firm dashboards and reports (Works) | 5 | Good data checks (totals equal the DB). Missing: a Case Officer without money rights must not see Fees billed; no empty state; no reload. | Add W7: the Case Officer opens Reports; money tiles are absent and `/api/reports/money` returns 403; a brand-new firm shows the empty-state words, not zeros or NaN. |
| 7 | j_85 · R1.85 data-request register with legal hold (Works) | 5 | Many steps are "parts missing" (console screens PF-21rs, PF-17); the Owner is created "by SQL, no invite yet"; OVERDUE is shown on a fake clock. | Once PF-21rs is on main, walk Privacy › Requests by screens, then try to delete a held person through the firm's UI and read the refusal. Until then, mark the screen steps HELD, not PASS. |
| 8 | j_98 · R1.98 corporate clients (Partial) | 5 | W1–W3 pass "underneath" (API), not on the prospect's page; no wrong role; no axe. | Walk Engage as Corporate → add contact → Corporate board by clicks; add a duplicate-company warning step and a Case Officer without convert rights. |
| 9 | j_32 · R1.32 assign, take, reassign (Works) | 5.5 | The role refusal is good (W3 403). No error step, no axe, one width. | Add axe and keyboard on Unassigned leads; two Case Managers assign the same lead at once (two tabs) and the second reads "already assigned to …". |
| 10 | j_53 · R1.53 retainer, 26 items, versioned until sent (Works) | 5.5 | Real browser, no fakes. No wrong role (a non-licensed staff member sending), no bad template upload, no reload. | Add: an unlicensed Case Officer's Send is refused in words; uploading a .exe or a template marking 0 of 26 items is refused; reload after Send shows the version locked. |

Close behind (5–5.5): j_49 R1.49 (consent; runs on `fakeConsent`/`FakeClock`), j_54, j_91 (Stripe wiring only, part 1), j_93.

## R1 rows with no journey at all (35)

A journey is counted if `j_<n>.ts` exists or a journey header names `R1.<n>`.

* **Works, no journey (14):** R1.2 Database · R1.11 Server framework · R1.12 Screen framework, one UI kit · R1.14 Backups with a tested restore · R1.16 Automated testing · R1.47 One email layout · R1.63 Per-person checklist with status words, reject with reason · R1.73 Stages moved by events · R1.80 IRCC forms per applicant from one set of answers · R1.82 Readiness check, staff approval per form · R1.83 Conditional questions and fields · R1.84 Pathway set-up (hierarchy, versioned releases, cited rules) · R1.99 AI on top of the guardrails · R1.101 Client answers and uploads through a secure link. *Rows 80–84, 99 and 101 are judged on their C rows' acceptance packs (CAPABILITIES "Case side"). Those packs are protected nightly, but none is a person's walk in a browser. Rows 63, 101 and 80–84 are the client- and agent-facing heart of the product.*
* **Partial, no journey (8):** R1.1 Hosting in Canada · R1.3 Walls between firms · R1.15 Secrets · R1.34 One person's data export · R1.36 Simple automation, consented bulk messages · R1.66 Virus scan · R1.97 Tamper-evident audit chain · R1.115 Platform settings registry.
* **Not built, no journey (13):** R1.22, R1.43, R1.52, R1.57, R1.62, R1.112, R1.114, R1.116–R1.121.

## The qa packs (Works set) against the same bar

| Pack | What it does well | Gap against the journey-test bar |
|---|---|---|
| `studio/tools/works-set.mjs` (merge queue + nightly) | Every C-row Works pack re-runs on each batch and nightly. A red is retried once, holds need a reason, and data is per row. | It reads only `C<n>.<n>` ids: **no R1 row and no journey is in the protected set.** Packs are API/acceptance checks, not walks by screens. A "fixture only" pack counts as run (listed NOT TESTED with a warning). |
| `qa/CAPABILITIES.md` R1 table | Every row has a Done-when, and status is set by qa only. | R1 Done-when clauses are not machine-linked to journey steps. Coverage per clause is unknown. 14 Works rows have no journey. |
| `qa/REGRESSION-DATA.md` | 4 rows pinned to the configured checkpoint, with reasons and runs. | Holds pin pack data only. Journeys pick their own seed (often direct DB writes), so the six/checkpoint rule does not reach them. |
| walks.yml / item-proof.yml | Isolated copy, video, trace and a screenshot per step. A missing journey is FAIL at item-proof. | Walks run only on change or at last merge. On push a FAIL step never fails the job. Since 1 Dec only 11 walks ran (7 journeys). |

## Plan: one human-like QA pack across Release 1

Goal: one pack that walks Release 1 the way a firm uses it, every night, with a recording, so "Works" means a person could do it today.

1. **Put journeys in the nightly (biggest win, small):** add a nightly matrix that walks every `j_<n>.ts` whose row is Works (walk-plan from CAPABILITIES' R1 status), 20 at a time, and lets a FAIL step fail the nightly job (not the push job). It reports red rows to qa. Same runners, US$0.
2. **One shared walk kit** in `tests/journeys/lib/` (`person.ts`): `signInAs(role)`, `axeEach(page,state)`, `atWidths([400,1024,1440], fn)` with a scrollWidth check, `reloadAndCheck`, `wrongRoleByUrl(url)`, `readAudit(entity)`, and `JOURNEY_STRICT` console/LCP/CLS capture (`acceptance/lib/browser.ts`). Every existing journey adopts it by import. This lifts Ax, Sz, Rc and Ro on all 74 at once.
3. **Ten persona end-to-end journeys** across the boundaries one row cannot see. Each ends at the next row's first step (P-348):
   E1 visitor → lead → booking → retainer → won (R1.32–R1.53); E2 Owner sign-up → staff invite → two-step → roles (R1.19, R1.5, R1.6); E3 agent sets up a pathway → release → case (R1.84, R1.73); E4 client secure link → answers → uploads → checklist → reject with reason (R1.101, R1.63, R1.66); E5 forms per applicant → readiness → staff approval → filing (R1.80–R1.83); E6 invoice → payment → refund → statement (R1.57–R1.96); E7 privacy request → legal hold → export (R1.34, R1.85); E8 tasks and handover on deactivation (R1.75); E9 a second firm attacks firm A by URL on every screen (R1.3, R1.4); E10 our platform console (R1.114–R1.121, as built).
4. **Fill the 14 Works rows with no journey** first with E3–E5 (they cover 63, 80–84, 101), then thin journeys for 47 (email layout across 3 mail clients' widths) and 14 (restore drill walked on a copy).
5. **Clause-to-step link:** every Done-when clause gets a step id (`R1.63/c2`). A small check fails CI when a Works row's clause has no step, so coverage is counted, not assumed.
6. **Break-it pass per persona** (skill §5): two tabs on one record, very long and non-English names, hostile upload, reload mid-save, back after submit. Findings go to `qa/BUGS.md` with severity.
7. **Human sample stays:** the founder's 2 rows a week (P-782) become a pick from the nightly's lowest-scoring Works rows, not a random pick.
8. **Re-score this card weekly** with the same method. Target: average ≥ 8 and no 0 on Works rows by the Release 1 gate.

Order: 1 → 2 → 3 (E4, E5, E3 first) → 4 → 5 → 6. Steps 1–2 are each one small PR. Step 3 is about one PR per persona.

## What this audit could not check

No browser walk was made (read-only and no delivery slowdown). So plain words, visual quality, speed and next-step clarity are not scored. There was no screen reader. Walk run history on GitHub covers only 1–5 Dec. 20 earlier walk jobs show only the unexpanded matrix name, and their verdicts were not read.
