# Journey scorecard: Release 1 walks journeys and qa packs (5 Dec 2026)

Read-only audit for the tech lead. Fixes become backlog rows only after the Lead's review. Read on main `5a8e2fd52` (5 Dec, 02:27 UTC). Live AI off, US$0. Nothing in the app or the tests was changed. **Revision 2** (5 Dec, Founder desk's ask). It adds §A depth as a real firm's tester would judge it, §B a comparison with established practice and the target shape, and §C automated change impact. It also corrects revision 1, which missed width lists such as `[400, 1024, 1440]` and so undercounted phone widths. Scores below are recomputed.

## Answer in brief

* **Average 6.7 / 10. 10 of 74 journeys pass** (8 or more, no criterion at 0): j_30, j_31 (alias of j_30), j_35, j_46, j_50, j_55, j_64, j_70, j_92, j_105. Journeys of rows marked **Works** average 6.8, and 9 of 64 pass.
* **Worst gap 1: the unhappy day is not tested.** 53 of 74 journeys never reload, go back, double-click, retry or restart. Only 5 drop the network, 4 expire a session and 4 retry after a failure. 34 skip the sign-in screen by putting a session token straight into the browser.
* **Worst gap 2: nobody re-walks the journeys.** Only 7 journeys were walked on GitHub since 1 Dec (all green; j_6 red once, then green). The nightly re-runs only C-row acceptance packs (`works-set.mjs` reads `C<n>.<n>` ids only). A journey walks only when its file changes or at an item's last merge, and on a push a FAIL step never fails the job. A Works row's journey can break silently.
* **Worst gap 3: no traceability from "Done when" to tests, and so no automated change impact.** `qa/clauses.tsv` holds 302 clauses (232 confirmed), but each points to a qa report, not to a journey step or a test. No file maps app code to R1 rows. 35 R1 rows have no journey (14 of them Works). Only 9 journeys follow a firm's day across two or more staff roles and the client.
* Also: 24 journeys check a phone width, 31 run only at 1440 px. None runs with `JOURNEY_STRICT=1` or measures LCP/CLS. There is no visual-regression check anywhere in the app's tests.

**Top 3 changes, ranked by effect** (detail in §B and §C):
1. **A nightly walk of every Works row's journey**, red reaching qa as a bug. It closes the silent-break gap for all 64 Works journeys at once, with one small workflow change, US$0.
2. **A traceability map with a CI gate.** Each Done-when clause maps to the journey steps and suites that prove it (`clauses.tsv` gains a `proved_by` column), and each app path maps to its rows (`row-paths.tsv`). A PR touching a row's code then walks that row's journey, or says why not. This makes every future change self-checking.
3. **One shared "person" walk kit adopted by every journey:** real sign-in, unhappy-path helpers (offline, expired session, retry, reload, double click, two tabs), axe and 400/1024/1440 widths, strict console/LCP. Plus 10 cross-role persona journeys. This lifts recovery, accessibility, size and role scores on all 74 at once and tests the joins between rows.

## How it was scored (and what that does and does not say)

The `journey-test` skill (§6) scores a *walk of the product*. This audit scores what each *journey file proves*, on ten criteria that follow the skill's steps 1–5 and the brief. Each criterion scores 0, ½ or 1, and the total is out of 10. Pass is 8 or more with no 0.

| Code | Criterion | 1 = | ½ = | 0 = |
|---|---|---|---|---|
| Rw | Row named | header names the R1 row and its Done-when clauses | alias of another journey | none |
| Sc | Walks real screens like a person | browser, ≥30 clicks/fills/reads by role or label | browser but thin, or API only because the row has no screen yet | API only where screens exist |
| Ro | Roles and refusals | wrong role refused on screen or with a 403, ≥8 checks | a few | none |
| Er | Error and validation messages | bad input and the words a person reads, ≥6 | 1–5 | none |
| Rc | Recovery | reload, back, double click, retry, restart or undo, ≥3 | 1–2 | none |
| Da | Data underneath | DB/API read-back and audit line, ≥6 | 1–5 | none |
| Ax | Accessibility | axe WCAG 2.2 A/AA on states **and** keyboard steps | one of them | neither (– = no screen) |
| Sz | Screen sizes | ≥2 widths incl. ≤420 px, with a no-sideways-scroll check | 2 widths or a scroll check | one width, no check (– = no screen) |
| Re | Real path, not fakes | no fakes, ≤2 direct DB writes | some fakes or seeded writes | the main path runs on a fake (≥10 uses) |
| St | Walked green lately | walked on GitHub since 1 Dec, all green | not walked since 1 Dec, or red then green | red |

Screenless rows (j_4, j_9, j_13, j_59, j_65, j_91, j_96, j_106, j_107) score – on Ax and Sz, and their total is scaled over 8 criteria. **Limits:** scores come from reading the code: pattern counts per file, checked by hand on 19 files (j_9, j_19, j_31, j_32, j_37, j_38, j_41, j_48, j_49, j_53, j_61, j_64, j_65, j_75, j_76, j_79, j_85, j_98, j_104). Nobody walked the screens in a browser for this audit. Plain words, visual quality and speed (skill §6) cannot be judged from a script. The founder's human samples did that for R1.10 (8.5) and R1.48 (7.5, a "no"), `qa/human-sample.md`. A count can over- or under-credit one file by ½ on a criterion. **This card scores journeys only.** Many rows also have feature browser checks below them: 222 `tests/check_*browser*` files, 228 test files running axe, 58 looping over widths. For example, R1.41's `check_fo3st2_availability_browser.ts` covers end-before-start, a 403, keyboard, axe and widths, which j_41 itself lacks. So a low journey score means the *person's end-to-end walk* is thin, not that the row is untested. Method scripts and raw counts: `journey-scorecard-2026-12-05-method.md` beside this file.

## Scorecard (74 journeys)

| Journey | R1 row (plain name) · status | Rw Sc Ro Er Rc Da Ax Sz Re St | Score | Pass | Main gaps | Fix in one line |
|---|---|---|---|---|---|---|
| j_4 | R1.4,R1.5 Each query runs inside its firm · Works | 1 ½ ½ ½ **0** 1 – – 1 ½ | 6 | no | recovery, walks real screens, role refusals | send the same request twice and restart the API mid-step; check one record and a clear refusal |
| j_5 | R1.5,R1.6 Staff sign-in with two-step, passkeys, lock-out  · Partial | 1 1 1 ½ **0** 1 1 **0** 1 ½ | 7 | no | recovery, screen sizes, error messages | add reload mid-step, back, double click and retry after a failed save |
| j_6 | R1.6 Permissions: deny by default, own versus all, mo · Works | 1 1 1 ½ **0** 1 1 1 1 ½ | 8 | no | recovery, error messages, walked green lately | add reload mid-step, back, double click and retry after a failed save |
| j_8 | R1.8 Audit trail nobody can edit · Works | 1 ½ 1 **0** **0** 1 ½ ½ 1 ½ | 6 | no | error messages, recovery, walks real screens | add a bad-input step that reads the field message a person sees |
| j_9 | R1.9 Background jobs, schedules, reminders · Works | ½ ½ **0** **0** 1 ½ – – ½ ½ | 4.5 | no | role refusals, error messages, row named | add a wrong-role walk: refused on screen and 403 by URL |
| j_10 | R1.10 Checking every input · Works | 1 ½ 1 1 **0** 1 **0** **0** 1 ½ | 6 | no | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_13 | R1.13 Logs, metrics, error reports, alerts · Works | 1 ½ 1 1 **0** ½ – – ½ ½ | 6 | no | recovery, walks real screens, data underneath | send the same request twice and restart the API mid-step; check one record and a clear refusal |
| j_19 | R1.19 A firm is created once, with plan, trial and own · Works | 1 1 **0** ½ **0** 1 **0** **0** 1 ½ | 5 | no | role refusals, recovery, accessibility | add a wrong-role walk: refused on screen and 403 by URL |
| j_20 | R1.20 One entitlement check; seat and plan limits; dow · Works | 1 1 1 1 **0** 1 1 1 1 ½ | 8.5 | no | recovery, walked green lately | add reload mid-step, back, double click and retry after a failed save |
| j_21 | R1.21 Our own invoices with sales tax · Works | 1 1 ½ ½ **0** 1 ½ 1 1 ½ | 7 | no | recovery, role refusals, error messages | add reload mid-step, back, double click and retry after a failed save |
| j_23 | R1.23 Firm logo, colour, sender name, favicon, banner · Works | 1 1 1 ½ **0** 1 1 1 1 ½ | 8 | no | recovery, error messages, walked green lately | add reload mid-step, back, double click and retry after a failed save |
| j_24 | R1.24 Each firm's own web address · Works | 1 ½ 1 1 **0** 1 ½ 1 1 ½ | 7.5 | no | recovery, walks real screens, accessibility | add reload mid-step, back, double click and retry after a failed save |
| j_26 | R1.26 Public enquiry form, hardened against abuse · Works | 1 1 ½ ½ **0** 1 ½ **0** 1 ½ | 6 | no | recovery, screen sizes, role refusals | add reload mid-step, back, double click and retry after a failed save |
| j_27 | R1.27,R1.28,R1.30 Every lead carries a source · Works | 1 1 ½ ½ **0** 1 ½ **0** 1 ½ | 6 | no | recovery, screen sizes, role refusals | add reload mid-step, back, double click and retry after a failed save |
| j_28 | R1.28 Consent recorded per purpose · Works | 1 1 1 1 **0** 1 ½ ½ ½ ½ | 7 | no | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_29 | R1.29 One person record; duplicate warning; safe merge · Works | 1 1 1 ½ 1 1 1 **0** 1 ½ | 8 | no | screen sizes, error messages, walked green lately | repeat the main path at 400 and 1024 px with no sideways scroll |
| j_30 | R1.30,R1.31 Lead lists, filters and board · Works | 1 1 1 1 1 1 1 1 1 ½ | 9.5 | yes | walked green lately | walk it nightly on main; today it runs only when its file changes |
| j_31 | R1.30,R1.31 (alias of j_30) Lead lists, filters and board · Works | ½ 1 1 1 1 1 1 1 1 ½ | 9 | yes | row named, walked green lately | name the row and each Done-when clause in the header and step names |
| j_32 | R1.32,R1.33 Assign, take, reassign; Unassigned; assignment r · Works | 1 1 ½ **0** ½ 1 **0** **0** 1 ½ | 5.5 | no | error messages, accessibility, screen sizes | add a bad-input step that reads the field message a person sees |
| j_33 | R1.33 Phone numbers · Works | 1 1 **0** 1 **0** 1 1 **0** 1 ½ | 6.5 | no | role refusals, recovery, screen sizes | add a wrong-role walk: refused on screen and 403 by URL |
| j_35 | R1.35 Contacts import from a spreadsheet · Works | 1 1 1 ½ 1 1 ½ 1 1 ½ | 8.5 | yes | error messages, accessibility, walked green lately | add a bad-input step that reads the field message a person sees |
| j_37 | R1.37 Public booking page; no double booking · Works | 1 1 1 **0** 1 1 ½ **0** ½ ½ | 6.5 | no | error messages, screen sizes, accessibility | add a bad-input step that reads the field message a person sees |
| j_38 | R1.38,R1.40 Time zones from booking page to invite · Works | 1 1 **0** ½ **0** 1 ½ **0** ½ ½ | 5 | no | role refusals, recovery, screen sizes | add a wrong-role walk: refused on screen and 403 by URL |
| j_39 | R1.39 Staff calendar screen · Works | 1 1 1 ½ **0** 1 1 1 ½ ½ | 7.5 | no | recovery, error messages, real path, no fakes | add reload mid-step, back, double click and retry after a failed save |
| j_41 | R1.41 Staff hours and time off · Works | 1 1 **0** **0** **0** ½ **0** **0** ½ ½ | 3.5 | no | role refusals, error messages, recovery | add a wrong-role walk: refused on screen and 403 by URL |
| j_42 | R1.42 Reschedule or cancel by link; outcomes; consult  · Works | 1 1 ½ ½ **0** 1 1 **0** ½ ½ | 6 | no | recovery, screen sizes, role refusals | add reload mid-step, back, double click and retry after a failed save |
| j_45 | R1.45,R1.46 Firm templates, field picker, preview with a rea · Works | 1 1 1 1 **0** 1 ½ ½ 1 ½ | 7.5 | no | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_46 | R1.46 Template text editor (a plain text box) · Works | 1 1 1 1 ½ 1 1 1 1 ½ | 9 | yes | recovery, walked green lately | add reload mid-step, back, double click and retry after a failed save |
| j_48 | R1.48 Sending, delivery state, bounces, the firm's sen · Works | 1 1 1 1 **0** 1 1 ½ **0** ½ | 7 | no | recovery, real path, no fakes, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_49 | R1.49 Consent gate before every send; unsubscribe · Works | 1 1 ½ ½ **0** 1 ½ ½ **0** ½ | 5.5 | no | recovery, real path, no fakes, role refusals | add reload mid-step, back, double click and retry after a failed save |
| j_50 | R1.50 In-app notifications; personal notification sett · Works | 1 1 ½ ½ ½ 1 1 1 1 ½ | 8 | yes | role refusals, error messages, recovery | add a wrong-role walk: refused on screen and 403 by URL |
| j_53 | R1.53 Retainer with the regulator's 26 items; versione · Works | 1 1 **0** **0** **0** 1 1 **0** 1 ½ | 5.5 | no | role refusals, error messages, recovery | add a wrong-role walk: refused on screen and 403 by URL |
| j_54 | R1.54 E-signature with evidence; send any document for · Partial | 1 1 ½ ½ **0** 1 **0** ½ ½ ½ | 5.5 | no | recovery, accessibility, role refusals | add reload mid-step, back, double click and retry after a failed save |
| j_55 | R1.55 Withdraw, re-issue, decline, signed offline · Works | 1 1 1 1 ½ 1 ½ 1 1 ½ | 8.5 | yes | recovery, accessibility, walked green lately | add reload mid-step, back, double click and retry after a failed save |
| j_56 | R1.56 Client invoices, tax by province, government-fee · Works | 1 ½ 1 1 **0** 1 ½ **0** 1 ½ | 6.5 | no | recovery, screen sizes, walks real screens | add reload mid-step, back, double click and retry after a failed save |
| j_58 | R1.58 Trust or operating on every payment; per-client  · Partial | 1 ½ 1 1 1 1 **0** **0** 1 1 | 7.5 | no | accessibility, screen sizes, walks real screens | run axe on each state and walk the main path by keyboard only |
| j_59 | R1.59 Money arithmetic · Works | 1 ½ 1 1 **0** 1 – – 1 ½ | 7.5 | no | recovery, walks real screens, walked green lately | send the same request twice and restart the API mid-step; check one record and a clear refusal |
| j_60 | R1.60 Deposit request prepared on signature · Partial | 1 ½ 1 1 **0** 1 **0** **0** 1 ½ | 6 | no | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_61 | R1.61 Sign and pay by single-use link · Works | 1 1 1 1 **0** 1 **0** ½ ½ ½ | 6.5 | no | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_64 | R1.64 Upload that resumes after a dropped connection · Works | 1 1 1 ½ ½ 1 1 ½ 1 1 | 8.5 | yes | error messages, recovery, screen sizes | add a bad-input step that reads the field message a person sees |
| j_65 | R1.65 Private storage in Canada: firm-prefixed keys, v · Works | 1 ½ 1 ½ 1 1 – – **0** ½ | 7 | no | real path, no fakes, walks real screens, error messages | replace the fake or seeded step with the real path or label it HELD |
| j_67 | R1.67 File-type check · Works | 1 ½ 1 ½ **0** 1 ½ ½ 1 ½ | 6.5 | no | recovery, walks real screens, error messages | add reload mid-step, back, double click and retry after a failed save |
| j_68 | R1.68 Preview for staff review · Works | 1 1 ½ ½ **0** 1 1 1 1 ½ | 7.5 | no | recovery, role refusals, error messages | add reload mid-step, back, double click and retry after a failed save |
| j_69 | R1.68,R1.69 Preview for staff review · Works | 1 ½ 1 ½ **0** 1 1 1 ½ ½ | 7 | no | recovery, walks real screens, error messages | add reload mid-step, back, double click and retry after a failed save |
| j_70 | R1.70 Expiry, translation and notarisation flags · Works | 1 1 1 1 1 1 1 1 1 ½ | 9.5 | yes | walked green lately | walk it nightly on main; today it runs only when its file changes |
| j_72 | R1.72 Case with applicants, representative, pinned rel · Works | 1 ½ ½ ½ ½ 1 1 ½ 1 ½ | 7 | no | walks real screens, role refusals, error messages | walk the row's screens by clicks and reading, API only for the data check |
| j_74 | R1.74 Government deadlines that remind; working days w · Works | 1 1 ½ **0** ½ 1 1 ½ ½ ½ | 6.5 | no | error messages, role refusals, recovery | add a bad-input step that reads the field message a person sees |
| j_75 | R1.75 Tasks: My Tasks, Unassigned, handover · Partial | 1 1 ½ **0** **0** 1 ½ **0** 1 1 | 6 | no | error messages, recovery, screen sizes | add a bad-input step that reads the field message a person sees |
| j_76 | R1.76 Notes; one timeline per record · Works | 1 ½ 1 **0** **0** 1 **0** **0** 1 ½ | 5 | no | error messages, recovery, accessibility | add a bad-input step that reads the field message a person sees |
| j_77 | R1.77 Submission number and UCI; decision, close, reop · Works | 1 1 1 ½ **0** 1 ½ ½ ½ ½ | 6.5 | no | recovery, error messages, accessibility | add reload mid-step, back, double click and retry after a failed save |
| j_79 | R1.79 Firm dashboards and reports · Works | 1 ½ **0** **0** **0** 1 ½ 1 1 ½ | 5.5 | no | role refusals, error messages, recovery | add a wrong-role walk: refused on screen and 403 by URL |
| j_85 | R1.85 Data-request register with legal hold · Works | 1 ½ 1 ½ **0** 1 **0** **0** ½ ½ | 5 | no | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_86 | R1.86 Breach register with firm notices · Works | 1 ½ 1 1 **0** 1 ½ 1 1 ½ | 7.5 | no | recovery, walks real screens, accessibility | add reload mid-step, back, double click and retry after a failed save |
| j_87 | R1.86,R1.87 Breach register with firm notices · Works | 1 ½ ½ ½ **0** 1 1 1 1 ½ | 7 | no | recovery, walks real screens, role refusals | add reload mid-step, back, double click and retry after a failed save |
| j_88 | R1.88 The firm reads its own audit log · Works | 1 1 1 ½ **0** 1 1 1 1 ½ | 8 | no | recovery, error messages, walked green lately | add reload mid-step, back, double click and retry after a failed save |
| j_89 | R1.89,R1.90 Public pricing page · Works | 1 ½ **0** ½ 1 1 1 1 1 ½ | 7.5 | no | role refusals, walks real screens, error messages | add a wrong-role walk: refused on screen and 403 by URL |
| j_90 | R1.90 Self-serve sign-up, email check, trial with no c · Works | 1 1 1 1 **0** 1 ½ 1 1 ½ | 8 | no | recovery, accessibility, walked green lately | add reload mid-step, back, double click and retry after a failed save |
| j_91 | R1.91 Plans, change, cancel, invoices, card update, ye · Partial | 1 ½ **0** ½ **0** 1 – – 1 ½ | 5.5 | no | role refusals, recovery, walks real screens | add a wrong-role walk: refused on screen and 403 by URL |
| j_92 | R1.92 Firm profile, offices and time zones, licence-nu · Works | 1 1 1 1 ½ 1 1 1 1 ½ | 9 | yes | recovery, walked green lately | add reload mid-step, back, double click and retry after a failed save |
| j_93 | R1.87,R1.93 Our access to a firm's data, logged and shown to · Works | 1 ½ 1 ½ **0** 1 **0** **0** 1 ½ | 5.5 | no | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_95 | R1.95 Custom fields and saved views · Works | 1 1 1 1 **0** 1 ½ **0** 1 1 | 7.5 | no | recovery, screen sizes, accessibility | add reload mid-step, back, double click and retry after a failed save |
| j_96 | R1.96 Reversals, refunds, credit notes, payment plans, · Works | 1 ½ 1 1 **0** 1 – – 1 ½ | 7.5 | no | recovery, walks real screens, walked green lately | send the same request twice and restart the API mid-step; check one record and a clear refusal |
| j_98 | R1.98 Corporate clients, employers, LMIA · Partial | 1 1 **0** ½ **0** 1 **0** **0** 1 ½ | 5 | no | role refusals, recovery, accessibility | add a wrong-role walk: refused on screen and 403 by URL |
| j_100 | R1.100 Recorded acceptance of our terms, privacy notice · Works | 1 1 ½ ½ **0** 1 **0** **0** 1 ½ | 5.5 | no | recovery, accessibility, screen sizes | add reload mid-step, back, double click and retry after a failed save |
| j_102 | R1.102 Find a person or case by name, email or file num · Works | 1 ½ ½ ½ **0** 1 1 1 1 ½ | 7 | no | recovery, walks real screens, role refusals | add reload mid-step, back, double click and retry after a failed save |
| j_104 | R1.104 Consultation agreement signed before the first c · Works | 1 1 1 ½ **0** 1 ½ **0** **0** ½ | 5.5 | no | recovery, screen sizes, real path, no fakes | add reload mid-step, back, double click and retry after a failed save |
| j_105 | R1.105 Keep periods; a leaving firm is closed, not dele · Partial | 1 ½ 1 1 ½ 1 ½ 1 1 ½ | 8 | yes | walks real screens, recovery, accessibility | walk the row's screens by clicks and reading, API only for the data check |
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
| 1 | j_41 · R1.41 staff hours and time off (Works) | 3.5 | A happy path only: hours set and day off added at 1440 px. No wrong role, no bad hours, no reload, no axe, one width. The feature check `check_fo3st2_availability_browser.ts` covers several of these one level down, but the person's walk does not. | Add W5–W8: a Case Officer opens a colleague's Availability (refused on screen, 403 by URL); "17:00–09:00" shows the field message and nothing is saved; reload after Save keeps the hours; axe and keyboard on Availability at 400/1024/1440 px. |
| 2 | j_9 · R1.9/R1.13 background jobs (Works) | 4.5 | API and DB only; no row named in its header line; firm, host and type written straight to the DB; the reminder actually sending is "J-37's". | Book through the public booking page (FO-3w is on main now) instead of `fetch`, name R1.9's Done-when clauses, and add a step where a job fails, retries and reaches the alert. |
| 3 | j_19 · R1.19 firm sign-up with plan, trial, owner (Works) | 5 | Done-when says "the same verified email again is refused in words", but there is no error step and no wrong role. One width, no axe. | Add W4: the same email signs up again and the screen names the refusal; an expired or reused confirm link shows plain words; axe on Pricing, Sign up and Check your email at 400 px. |
| 4 | j_38 · R1.38/R1.40 time zones, invite files (Works) | 5 | Booker zone and mail text are checked; no refusal (booking in the past or a day off), no reload, one width. | Add a booker in Asia/Kolkata at 400 px whose slot crosses midnight; a past slot is refused in words; open the .ics and check DTSTART in UTC. |
| 5 | j_76 · R1.76 notes, one timeline per record (Works) | 5 | Written before its parts merged: W1–W4 call `POST /notes` and read the history by API. No note screen is walked, no error (empty or very long note), no axe. | Rewrite W1–W4 on the case page's Notes panel (type, Save, see author and time), add an empty and a 10,000-character note, and check firm B's Owner cannot open A1's timeline by URL. |
| 6 | j_79 · R1.79 firm dashboards and reports (Works) | 5.5 | Good data checks (totals equal the DB). Missing: a Case Officer without money rights must not see Fees billed; no empty state; no reload. | Add W7: the Case Officer opens Reports; money tiles are absent and `/api/reports/money` returns 403; a brand-new firm shows the empty-state words, not zeros or NaN. |
| 7 | j_85 · R1.85 data-request register with legal hold (Works) | 5 | Many steps are "parts missing" (console screens PF-21rs, PF-17); the Owner is created "by SQL, no invite yet"; OVERDUE is shown on a fake clock. | Once PF-21rs is on main, walk Privacy › Requests by screens, then try to delete a held person through the firm's UI and read the refusal. Until then, mark the screen steps HELD, not PASS. |
| 8 | j_98 · R1.98 corporate clients (Partial) | 5 | W1–W3 pass "underneath" (API), not on the prospect's page; no wrong role; no axe. | Walk Engage as Corporate → add contact → Corporate board by clicks; add a duplicate-company warning step and a Case Officer without convert rights. |
| 9 | j_32 · R1.32 assign, take, reassign (Works) | 5.5 | The role refusal is good (W3 403). No error step, no axe, one width. | Add axe and keyboard on Unassigned leads; two Case Managers assign the same lead at once (two tabs) and the second reads "already assigned to …". |
| 10 | j_53 · R1.53 retainer, 26 items, versioned until sent (Works) | 5.5 | Real browser, no fakes. No wrong role (a non-licensed staff member sending), no bad template upload, no reload. | Add: an unlicensed Case Officer's Send is refused in words; uploading a .exe or a template marking 0 of 26 items is refused; reload after Send shows the version locked. |

Close behind (5.5): j_49 R1.49 (consent; runs on `fakeConsent`/`FakeClock`), j_54, j_91 (Stripe wiring only, part 1), j_93.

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
| walks.yml / item-proof.yml | Isolated copy, video, trace and a screenshot per step. A missing journey is FAIL at item-proof. | Walks run only on change or at last merge. On push a FAIL step never fails the job. Since 1 Dec only 11 walks ran (7 journeys). item-proof: 2 items proved since 25 Nov (98 runs skipped: no Completes line). |


## §A Depth: each journey as a real firm's tester would judge it

What an experienced tester walks that a scripted happy path does not: the **firm's day across roles** (Owner sets up, Admin or Case Manager assigns, Case Officer works the case, Billing invoices, the client answers and pays), and the **unhappy day**. The unhappy day is wrong input, no permission, a dropped network, an expired session, a retry after a failure, Back or reload, a double click or two tabs, and long or non-English text. It also checks the record and audit line underneath, and the screen at phone and desktop widths with an accessibility check.

**Across the set (74 journeys):**

| Check | Journeys that do it | Read |
|---|---|---|
| Two or more staff roles **and** the client in one walk (a firm's day) | 9 (j_20, j_24, j_39, j_54, j_55, j_61, j_75, j_104, j_110) | Most journeys are one row seen by one or two roles. The joins between rows (lead → booking → retainer → case → forms → invoice) are walked by nobody end to end. |
| Client persona walked at all | 21 | The client portal (R1.62) is not built. The secure link (R1.101) has no journey. |
| Signs in through the sign-in screen | 31 (34 put a session token straight into the browser; 9 have no screen) | Injecting the token skips two-step, lock-out and the "where was I" return a person meets every morning. |
| Wrong input with the message read | 56 | Mostly API status codes (400/422). Fewer read the words beside the field. |
| No permission (refused on screen or 403 by URL) | 63 (11 none) | Good. The strongest part of the set. |
| Network drop / server error mid-step | 5 | j_64 is the model (offline mid-upload → "Upload paused: reconnecting"). |
| Session expired mid-task | 4 | j_5 (sign out everywhere). No journey expires a session in the middle of a form. |
| Retry after a failure | 4 | |
| Reload or Back | 12 | |
| Double click or two tabs on one record | 13 | |
| Long or non-English text (accents, 10,000 characters) | 18 | Canadian firms work in French and with names from every script. |
| Audit line read underneath | 56 | Good. |
| Phone width (≤420 px) **and** axe | 24 of 65 with screens | 25 run axe at desktop only, 16 run neither. |

**Per journey.** "Unhappy paths covered" counts the 8 kinds above that the file exercises. The last column is written by hand for each row: the first thing an experienced tester of that feature would try that this journey does not. It is not an exhaustive list, and a feature check below the journey may already cover part of it.

| Journey · row | Roles walked | Signs in by screen? | Unhappy paths covered (of 8) | Audit read | Phone · axe | What an experienced human tester would catch that this journey misses |
|---|---|---|---|---|---|---|
| j_4 · R1.4,R1.5 Each query runs inside its firm | Owner, public visitor, second firm | no screen (API) | 2: wrong input, no permission | yes | – | A staff member of firm B pastes firm A's case id into every list, search and export URL, and a background job (reminder, export) runs for one firm while another firm's data is in the same batch. |
| j_5 · R1.5,R1.6 Staff sign-in with two-step, passkeys, l | Owner, Admin, Case Officer/agent | yes | 4: wrong input, session expiry, retry after failure, no permission | yes | phone ✗ · axe ✓ | A lost phone with two-step on (recovery path), a passkey added on a second laptop, and a leaver's open browser tab still working after the Owner deactivates them. |
| j_6 · R1.6 Permissions: deny by default, own versus | Owner, Case Manager, Case Officer/agent, Billing, public visitor, second firm | no: session injected | 2: wrong input, no permission | yes | phone ✓ · axe ✓ | A Case Officer's bookmarked 'all cases' link after their role is narrowed, and buttons that show but fail with 403 instead of being hidden. |
| j_8 · R1.8 Audit trail nobody can edit | Owner, second firm | yes | 1: no permission | yes | phone ✗ · axe ✓ | The Owner's own edits appearing in the log, and a time shown in the firm's zone versus UTC on the export. |
| j_9 · R1.9 Background jobs, schedules, reminders | public visitor | no screen (API) | 0: — | no | – | A reminder due during a deploy or restart actually reaching the client's inbox once, not twice, and a failed job visible to someone. |
| j_10 · R1.10 Checking every input | Owner, public visitor, platform staff | yes | 3: wrong input, long / non-English text, no permission | yes | phone ✗ · axe ✗ | Pasting a name with an emoji, a 5,000-character note and a French address into real forms, and the message pointing at the right field. |
| j_13 · R1.13 Logs, metrics, error reports, alerts | Case Officer/agent, public visitor | no screen (API) | 2: wrong input, no permission | no | – | An error a firm user actually sees (500 page) having the request id staff can quote to support, and no personal value in the alert. |
| j_19 · R1.19 A firm is created once, with plan, trial | Owner, second firm | yes | 2: wrong input, long / non-English text | yes | phone ✗ · axe ✗ | The same email signing up twice, an expired confirm link, and the trial end date shown to the Owner matching what billing charges. |
| j_20 · R1.20 One entitlement check; seat and plan lim | Owner, Case Manager, Case Officer/agent, client, second firm | yes | 3: wrong input, double submit / two tabs, no permission | yes | phone ✓ · axe ✓ | The seat limit hit while inviting the 6th staff member, the message naming the plan, and an upgrade unlocking it without reload. |
| j_21 · R1.21 Our own invoices with sales tax | Owner, client | yes | 3: wrong input, long / non-English text, no permission | yes | phone ✓ · axe ✓ | A firm in Quebec (GST+QST) and one in Ontario (HST) on the same day, and an invoice PDF a firm's accountant can read. |
| j_23 · R1.23 Firm logo, colour, sender name, favicon, | Owner, Admin, Case Officer/agent, public visitor | yes | 3: wrong input, long / non-English text, no permission | yes | phone ✓ · axe ✓ | A 4 MB logo, a transparent PNG on a dark header, and the firm's colour failing contrast on buttons. |
| j_24 · R1.24 Each firm's own web address | Owner, Admin, client, public visitor, platform staff | yes | 2: wrong input, no permission | yes | phone ✓ · axe ✓ | A firm changing its web address while clients hold old links, and a look-alike address refused. |
| j_26 · R1.26 Public enquiry form, hardened against ab | Owner, public visitor | yes | 2: wrong input, no permission | yes | phone ✗ · axe ✓ | The form submitted by a fast bot, twice by a person on slow mobile data, and in French. |
| j_27 · R1.27,R1.28,R1.30 Every lead carries a source | Owner, public visitor | no: session injected | 2: wrong input, no permission | yes | phone ✗ · axe ✓ | A lead with no source (typed by staff) and a source that later changes; reports splitting by source correctly. |
| j_28 · R1.28 Consent recorded per purpose | public visitor | yes | 3: wrong input, double submit / two tabs, no permission | yes | phone ✗ · axe ✓ | Consent withdrawn for marketing but kept for case updates, and the next bulk email skipping only the right people. |
| j_29 · R1.29 One person record; duplicate warning; sa | Owner, Case Officer/agent, public visitor | no: session injected | 1: no permission | yes | phone ✗ · axe ✓ | Two people with the same name and date of birth, a typo in the email, and merging the wrong pair then undoing. |
| j_30 · R1.30,R1.31 Lead lists, filters and board | Owner, Case Officer/agent, public visitor, second firm | no: session injected | 4: wrong input, reload/back, double submit / two tabs, no permission | yes | phone ✓ · axe ✓ | A board with 500 leads on a laptop and a phone, filters kept after Back, and drag-and-drop by keyboard. |
| j_31 · R1.30,R1.31 Lead lists, filters and board | Owner, Case Officer/agent, public visitor, second firm | yes | 4: wrong input, reload/back, double submit / two tabs, no permission | yes | phone ✓ · axe ✓ | The same as j_30 (alias): its own row's Won rules get no walk of their own. |
| j_32 · R1.32,R1.33 Assign, take, reassign; Unassigned; assi | Owner, Case Manager, Case Officer/agent | no: session injected | 2: reload/back, no permission | yes | phone ✗ · axe ✗ | Two managers assigning the same lead at once, and the new owner getting a notification. |
| j_33 · R1.33 Phone numbers | Owner, public visitor, second firm | no: session injected | 1: wrong input | yes | phone ✗ · axe ✓ | A number typed as (416) 555-0101, +44, and with an extension; click-to-call on a phone. |
| j_35 · R1.35 Contacts import from a spreadsheet | Owner, Case Officer/agent | no: session injected | 4: wrong input, double submit / two tabs, long / non-English text, no permission | no | phone ✓ · axe ✓ | A Windows-1252 CSV saved from Excel, 2,000 rows with blank lines, and undoing a wrong import. |
| j_37 · R1.37 Public booking page; no double booking | public visitor | yes | 1: no permission | yes | phone ✗ · axe ✓ | Two visitors booking the last slot within a second, on phones, and the loser told clearly. |
| j_38 · R1.38,R1.40 Time zones from booking page to invite | public visitor | no: session injected | 2: wrong input, double submit / two tabs | yes | phone ✗ · axe ✓ | A booking across a daylight-saving change, and the invite opened in Outlook and Google showing the same time. |
| j_39 · R1.39 Staff calendar screen | Owner, Case Officer/agent, Billing, client, public visitor | yes | 2: wrong input, no permission | yes | phone ✓ · axe ✓ | A week view on a phone, an all-day time off overlapping a booking, and a time zone change of the staff member. |
| j_41 · R1.41 Staff hours and time off | public visitor | no: session injected | 0: — | no | phone ✗ · axe ✗ | End time before start, a time off over an existing booking, and the public page updating without cache delay. |
| j_42 · R1.42 Reschedule or cancel by link; outcomes;  | Admin, Case Officer/agent, public visitor | no: session injected | 2: wrong input, no permission | yes | phone ✗ · axe ✓ | The cancel link clicked twice, after the slot passed, and forwarded to someone else. |
| j_45 · R1.45,R1.46 Firm templates, field picker, preview wi | Owner, Case Officer/agent, public visitor | yes | 3: wrong input, long / non-English text, no permission | yes | phone ✗ · axe ✓ | A merge field with no value (client has no middle name) and the preview matching the sent email. |
| j_46 · R1.46 Template text editor (a plain text box) | Owner, Case Officer/agent, public visitor | no: session injected | 4: wrong input, reload/back, long / non-English text, no permission | yes | phone ✓ · axe ✓ | Pasting from Word with smart quotes and bullets, and a 20,000-character template. |
| j_48 · R1.48 Sending, delivery state, bounces, the fi | Owner, client, public visitor, second firm | no: session injected | 2: wrong input, no permission | yes | phone ✗ · axe ✓ | A hard bounce shown to staff on the lead page, and the visitor not told 'we sent it' when nothing was sent. |
| j_49 · R1.49 Consent gate before every send; unsubscr | Owner, public visitor | no: session injected | 1: no permission | yes | phone ✗ · axe ✓ | Unsubscribe from a phone mail app, re-subscribe, and a staff member overriding it by mistake. |
| j_50 · R1.50 In-app notifications; personal notificat | Owner, Case Officer/agent, public visitor, second firm | no: session injected | 3: wrong input, reload/back, no permission | no | phone ✓ · axe ✓ | 100 unread notifications, mark-all-read, and a notification about a record the user can no longer see. |
| j_53 · R1.53 Retainer with the regulator's 26 items;  | Owner, Case Manager, Case Officer/agent, public visitor | no: session injected | 0: — | no | phone ✗ · axe ✓ | An unlicensed staff member trying to send, a template marking 0 of 26 items, and editing after send. |
| j_54 · R1.54 E-signature with evidence; send any docu | Owner, Case Manager, Case Officer/agent, client, public visitor | no: session injected | 3: wrong input, network error, no permission | yes | phone ✗ · axe ✗ | A client signing on a phone, a declined signature, and the evidence file opened by a regulator. |
| j_55 · R1.55 Withdraw, re-issue, decline, signed offl | Owner, Case Manager, Case Officer/agent, client, public visitor | no: session injected | 4: wrong input, retry after failure, reload/back, no permission | yes | phone ✓ · axe ✓ | Re-issue after the client already signed the old one, and offline signing uploaded as a photo. |
| j_56 · R1.56 Client invoices, tax by province, govern | public visitor, second firm | yes | 4: wrong input, network error, long / non-English text, no permission | yes | phone ✗ · axe ✓ | A client in another province than the firm, government fees passed through without tax, and a credit note. |
| j_58 · R1.58 Trust or operating on every payment; per | Owner, client, public visitor, second firm | no: session injected | 4: wrong input, network error, long / non-English text, no permission | no | phone ✗ · axe ✗ | A payment split between trust and operating, a bank deposit that does not match, and a month-end reconciliation. |
| j_59 · R1.59 Money arithmetic | second firm | no screen (API) | 3: wrong input, long / non-English text, no permission | yes | – | A line of 0.005 cents, 33.33% discounts, and mixed currencies refused on screen, not only in the API. |
| j_60 · R1.60 Deposit request prepared on signature | Owner, Case Manager, Case Officer/agent, public visitor, second firm | no: session injected | 3: wrong input, long / non-English text, no permission | yes | phone ✗ · axe ✗ | The deposit amount changed after signature and the client paying from a phone. |
| j_61 · R1.61 Sign and pay by single-use link | Owner, Case Manager, Case Officer/agent, client, public visitor | no: session injected | 3: wrong input, network error, no permission | no | phone ✗ · axe ✗ | The single-use link opened twice, on two devices, and after expiry; a card declined then retried. |
| j_64 · R1.64 Upload that resumes after a dropped conn | Owner, second firm | yes | 5: network error, session expiry, double submit / two tabs, long / non-English text, no permission | no | phone ✗ · axe ✓ | An upload resumed after the browser is closed and reopened, a 200 MB phone scan at 400 px, and a resume by a different staff member. |
| j_65 · R1.65 Private storage in Canada: firm-prefixed | Owner, second firm | no screen (API) | 2: wrong input, no permission | no | – | A file opened by a staff member of another firm through a copied link, and a deleted version still restorable. |
| j_67 · R1.67 File-type check | client, public visitor | yes | 2: wrong input, no permission | yes | phone ✗ · axe ✓ | A .exe renamed to .pdf, a HEIC photo from an iPhone, and a password-protected PDF. |
| j_68 · R1.68 Preview for staff review | second firm | yes | 2: wrong input, no permission | yes | phone ✓ · axe ✓ | A 300-page PDF preview on a phone, rotated scans, and zoom by keyboard. |
| j_69 · R1.68,R1.69 Preview for staff review | Owner, Case Officer/agent, second firm | yes | 2: wrong input, no permission | yes | phone ✓ · axe ✓ | The same as j_68 plus staff marking a page unreadable and the client seeing why. |
| j_70 · R1.70 Expiry, translation and notarisation fla | Owner, client, public visitor | no: session injected | 3: wrong input, reload/back, no permission | yes | phone ✓ · axe ✓ | A passport expiring in 5 months on a 6-month rule, a translation missing its certificate, and dates written 05/06/2026. |
| j_72 · R1.72 Case with applicants, representative, pi | client, public visitor, second firm | no: session injected | 1: no permission | yes | phone ✗ · axe ✓ | A case with 6 applicants (spouse, children), a representative change mid-case, and a child turning 22. |
| j_74 · R1.74 Government deadlines that remind; workin | client, second firm | no: session injected | 2: reload/back, no permission | yes | phone ✗ · axe ✓ | A deadline on a statutory holiday, a weekend, and the reminder reaching the right person after reassignment. |
| j_75 · R1.75 Tasks: My Tasks, Unassigned, handover | Owner, Case Manager, Case Officer/agent, client, public visitor | no: session injected | 2: long / non-English text, no permission | no | phone ✗ · axe ✓ | A colleague leaving with 40 open tasks, and tasks due 'today' for staff in two time zones. |
| j_76 · R1.76 Notes; one timeline per record | Owner, client, public visitor, second firm | no: session injected | 1: no permission | no | phone ✗ · axe ✗ | An empty note, a 10,000-character note, and the timeline order when two notes land in the same second. |
| j_77 · R1.77 Submission number and UCI; decision, clo | Owner, second firm | no: session injected | 2: double submit / two tabs, no permission | yes | phone ✗ · axe ✓ | A UCI typed with spaces, a decision recorded then corrected, and a closed case reopened. |
| j_79 · R1.79 Firm dashboards and reports | Owner, Case Manager, Case Officer/agent | yes | 1: double submit / two tabs | yes | phone ✓ · axe ✓ | A new, empty firm (no NaN or zeros by mistake), a Case Officer without money rights, and an export opened in Excel. |
| j_85 · R1.85 Data-request register with legal hold | Owner, platform staff, second firm | yes | 1: no permission | yes | phone ✗ · axe ✗ | A request past 30 days, a legal hold placed after deletion started, and the requester's identity check. |
| j_86 · R1.86 Breach register with firm notices | Owner, Admin, platform staff, second firm | yes | 2: wrong input, no permission | yes | phone ✓ · axe ✓ | A breach affecting two firms, a notice sent in French, and the timeline a regulator would ask for. |
| j_87 · R1.86,R1.87 Breach register with firm notices | Owner, platform staff, second firm | yes | 2: wrong input, no permission | yes | phone ✓ · axe ✓ | The same as j_86 for the firm notices, plus a firm Owner who never opens the notice. |
| j_88 · R1.88 The firm reads its own audit log | Owner, Admin, Case Manager, Case Officer/agent, Billing, second firm | yes | 3: wrong input, double submit / two tabs, no permission | yes | phone ✓ · axe ✓ | An Owner searching 50,000 audit lines, filtering by person, and exporting with the firm's time zone. |
| j_89 · R1.89,R1.90 Public pricing page | — | yes | 3: wrong input, retry after failure, reload/back | no | phone ✓ · axe ✓ | The pricing page on a phone, yearly/monthly toggle, and a price shown with tax rules for a Quebec visitor. |
| j_90 · R1.90 Self-serve sign-up, email check, trial w | Owner, client, platform staff, second firm | yes | 3: wrong input, session expiry, no permission | no | phone ✓ · axe ✓ | Sign-up with a mistyped email, a used email, and a trial ending while the Owner is signed in. |
| j_91 · R1.91 Plans, change, cancel, invoices, card up | — | no screen (API) | 1: wrong input | no | – | A declined card, a downgrade below current seats, cancel and re-subscribe, all by screens (today it is wiring only). |
| j_92 · R1.92 Firm profile, offices and time zones, li | Owner | no: session injected | 5: wrong input, reload/back, double submit / two tabs, long / non-English text, no permission | yes | phone ✓ · axe ✓ | A firm with offices in two time zones, and staff seeing times in their own office's zone. |
| j_93 · R1.87,R1.93 Our access to a firm's data, logged and  | Owner, platform staff, second firm | no: session injected | 2: wrong input, no permission | yes | phone ✗ · axe ✗ | Our support staff opening a firm's data without a reason, and the firm seeing that access in its log. |
| j_95 · R1.95 Custom fields and saved views | Owner, Admin, Case Manager, Case Officer/agent, public visitor | no: session injected | 2: wrong input, no permission | yes | phone ✗ · axe ✓ | A custom field deleted while a saved view filters on it, and a field named in French. |
| j_96 · R1.96 Reversals, refunds, credit notes, paymen | Owner, Case Officer/agent, second firm | no screen (API) | 3: wrong input, long / non-English text, no permission | yes | – | A refund larger than the payment, a write-off reversed, and a payment plan missed. |
| j_98 · R1.98 Corporate clients, employers, LMIA | Owner, Case Manager, Case Officer/agent, public visitor | no: session injected | 1: wrong input | yes | phone ✗ · axe ✗ | The same company engaged twice, a contact who leaves the company, and an LMIA date in the past. |
| j_100 · R1.100 Recorded acceptance of our terms, privac | Owner | yes | 2: wrong input, no permission | yes | phone ✗ · axe ✗ | Terms changed after acceptance, acceptance on a phone, and a staff member who never accepted being blocked politely. |
| j_102 · R1.102 Find a person or case by name, email or  | public visitor, second firm | yes | 2: wrong input, no permission | yes | phone ✓ · axe ✓ | A search for 'Garcia' finding 'García', a partial email, and a person from another firm never shown. |
| j_104 · R1.104 Consultation agreement signed before the | Owner, Case Officer/agent, Billing, client, public visitor | yes | 1: no permission | yes | phone ✗ · axe ✓ | A consultation booked before the agreement is signed, and the agreement signed after the meeting. |
| j_105 · R1.105 Keep periods; a leaving firm is closed,  | Owner, Case Officer/agent | yes | 3: wrong input, reload/back, no permission | yes | phone ✓ · axe ✓ | A leaving firm's data download, the keep period ending on a holiday, and a hold stopping deletion. |
| j_106 · R1.106 Pathway assessment AS-1: Express Entry a | Owner, client | no screen (API) | 2: wrong input, no permission | no | – | A CRS score with a spouse, French test scores and a job offer, checked against IRCC's own calculator. |
| j_107 · R1.107 Pathway assessment AS-2: five provincial | client, public visitor | no screen (API) | 0: — | no | – | A provincial stream changing its rule mid-year, and a client copy read on a phone. |
| j_108 · R1.108 Conflict-of-interest check | Owner, Admin, Case Manager, Case Officer/agent, public visitor | no: session injected | 4: wrong input, reload/back, long / non-English text, no permission | yes | phone ✗ · axe ✓ | A conflict found with a former client, the check overridden with a reason, and the audit of who decided. |
| j_109 · R1.109 Complaints record | Owner, Case Manager | no: session injected | 3: wrong input, double submit / two tabs, no permission | yes | phone ✗ · axe ✗ | A complaint against the Owner (who reviews it?), and a complaint closed then reopened. |
| j_110 · R1.110 Client identity check | Owner, Case Officer/agent, client, public visitor | no: session injected | 3: wrong input, long / non-English text, no permission | no | phone ✗ · axe ✗ | An ID photo that is blurry, an expired passport, and a name spelled differently from the case. |
| j_111 · R1.111 Client statement and period exports for  | Case Officer/agent, Billing | no: session injected | 4: wrong input, double submit / two tabs, long / non-English text, no permission | yes | phone ✗ · axe ✓ | A statement across a year end, a client with two currencies, and an export an accountant can import. |
| j_113 · R1.113 Platform-wide maintenance mode with a bi | Owner, client, platform staff | yes | 4: wrong input, session expiry, retry after failure, no permission | yes | phone ✗ · axe ✗ | A user mid-form when maintenance starts, the banner in French, and the API answering 503 with retry time. |

## §B Best in class: our set against established practice, and the target shape for Release 1

| Practice (source) | What it says | Where we are | Verdict |
|---|---|---|---|
| **Risk-based test design** (ISO/IEC/IEEE 29119-1/-2; ISTQB risk-based testing) | Test effort follows risk: impact × likelihood. The highest-risk areas get the deepest end-to-end and negative testing. | Every row gets one journey of similar depth. The highest-risk areas are thin where it matters: money (j_59, j_96 API only; j_91 wiring only), walls between firms (R1.3 no journey; j_4 API only), client-facing intake (R1.101, R1.63 no journey) and regulator records (R1.85, R1.86 partly on fakes). | **Gap.** No risk ranking drives depth. |
| **Test pyramid** (Cohn, *Succeeding with Agile*; Fowler, "The Practical Test Pyramid") / **testing trophy** (Dodds) | Many fast unit tests, a solid layer of API/contract/integration tests, and few but meaningful end-to-end journeys on top that cover the business flows. | The shape is right. 98 unit `.test.ts` files, 879 `tests/check_*` (222 in a browser), 87 acceptance packs, 74 journeys. But the top layer is one journey per row, not per business flow, and only 9 cross roles. | **Shape right, top layer wrong grain.** |
| **Contract / API tests** (consumer-driven contracts, e.g. Pact; OpenAPI schema checks) | Each API is checked against its published contract, so the UI and other services can change safely. | `contracts/` exists and ~111 test files mention a contract or OpenAPI. R1.10 checks every route's input (8.5 in the founder's sample). | **Good.** Keep it. Add a check that every route in the route table has a contract test. |
| **Accessibility** (WCAG 2.2 AA; axe-core finds about 57% of issues by Deque's own measure; manual screen-reader passes for the rest) | Automated axe on every state, keyboard-only main paths, and a periodic manual screen-reader walk. | axe in 49 of 65 screen journeys and 228 test files. Keyboard steps in 27 journeys. No screen-reader walk ever (D17 stays with the founder). | **Partial.** Automate all states. Book one NVDA/VoiceOver pass before the gate. |
| **Visual regression** (Playwright `toHaveScreenshot`, Percy/Chromatic) | Screens are compared pixel for pixel against approved baselines, so layout and brand breaks are caught. | None anywhere in the app's tests (0 files). The walks record video and screenshots, but nothing compares them. | **Missing.** |
| **Responsive** (Google's mobile-first practice; the skill's own 400/1024/1440) | Every main path works at phone, tablet and desktop widths with no sideways scroll. | 24 journeys check a phone width; 31 only 1440 px. | **Partial.** |
| **Requirements traceability matrix** (ISO/IEC/IEEE 29148; IEEE 829 / 29119-3 test documentation) | Every requirement maps to the tests that prove it. A change to either side shows its impact. Coverage is counted, not assumed. | `qa/clauses.tsv` splits each R1 row into 302 clauses with qa's status and a report path. There is no link from a clause to a test step, and no map from code to rows. | **Half built.** See §C. |
| **Exploratory testing** (Bach & Bolton, session-based test management; Hendrickson, *Explore It!*) | Time-boxed charters per persona and risk, with notes and bugs, beside the scripted checks. | The skill's break-it pass (§5) exists, and qa runs `/qa explore`. The founder's human sample is 2 rows a week. No charters per persona. | **Partial.** |
| **Performance budgets** (web.dev Core Web Vitals: LCP ≤ 2.5 s, CLS ≤ 0.1; load tests, e.g. k6) | Each main page is held to a budget in CI. Load is tested before launch. | `JOURNEY_STRICT` exists in `acceptance/lib/browser.ts`, but no journey uses it. No load test found. | **Missing.** |
| **Continuous regression of end-to-end flows** (Google SRE, *Testing for Reliability*; synthetic monitoring) | The critical user journeys run on a schedule against the latest build (and staging), and a red one pages someone. | Journeys run only on change or at the last merge. The nightly runs C-row packs only. | **Missing.** Top change 1. |

### Target shape for Release 1

```
                 ▲  few, slow, high value
   Persona day journeys (10)     E1–E10 below: cross-role, cross-row, unhappy day, phone+desktop, axe, video
   Row journeys (one per R1 row) the current j_<n>, upgraded with the walk kit; every Done-when clause tagged
   Visual baselines               toHaveScreenshot per main screen at 400/1440 (new)
   Feature browser checks         tests/check_*_browser.ts (have 222): validation words, roles, widths, axe
   API + contract tests           acceptance packs + contracts/ (have): every route, every rule pass/fail
   Unit tests                     api/web .test.ts (have)
                 ▼  many, fast, cheap
   Beside it: exploratory charters per persona (weekly), a screen-reader pass (once before the gate),
   performance budgets (JOURNEY_STRICT in every journey), load test on staging (once before the gate).
```

**Risk ranking for depth** (impact × likelihood, from the rows' content). These get persona journeys and full unhappy-day coverage first:
1. Money: invoices, trust/operating, refunds, card payments (R1.56–R1.61, R1.91, R1.96, R1.111). A wrong figure is a regulator and client issue.
2. Walls between firms and roles (R1.3–R1.6, R1.93). One leak ends trust.
3. Client intake and documents (R1.101, R1.63, R1.64–R1.70, R1.110). The client's own experience, on phones.
4. Forms and readiness (R1.80–R1.84, R1.106–R1.107). The core value; wrong output means a refused application.
5. Regulator records (R1.53–R1.55 retainer and signature, R1.85–R1.88, R1.105, R1.108–R1.109).
6. Front office and scheduling (R1.26–R1.50). High volume, lower harm per defect.

### Plan: one human-like QA pack across Release 1

1. **Nightly walks of Works journeys** (one small PR, §C-4). A red journey becomes a QA bug, and FAIL steps fail the nightly job.
2. **Shared walk kit** `tests/journeys/lib/person.ts` (one PR): `signIn(role)` through the sign-in card (token only where a step says why), `offlineDuring(fn)`, `expireSessionDuring(fn)`, `retryAfterFailure`, `reloadAndCheck`, `doubleClick`, `twoTabs`, `wrongRoleByUrl`, `atWidths([400,1024,1440])` with a scrollWidth check, `axeEach`, `readAudit`, `strict()` (console, LCP, CLS via `acceptance/lib/browser.ts`), and `clause("R1.41/c2")` to tag steps. Existing journeys adopt it row by row, worst first (the 10 above).
3. **Ten persona day journeys**, each ending at the next row's first step (P-348):
   E1 visitor → lead → booking → retainer → won (R1.26–R1.55); E2 Owner sign-up → invite → two-step → roles (R1.19, R1.5, R1.6, R1.20); E3 agent pathway set-up → release → case (R1.84, R1.73, R1.72); E4 client secure link → answers → uploads on a phone → checklist → reject with reason → re-upload (R1.101, R1.63, R1.64–R1.70); E5 forms per applicant → readiness → staff approval → submission number (R1.80–R1.83, R1.77); E6 invoice → card payment → trust/operating → refund → statement (R1.56–R1.61, R1.96, R1.111); E7 privacy request → legal hold → export → keep period (R1.34, R1.85, R1.105); E8 a staff member leaves: tasks handover, sessions ended, access logged (R1.75, R1.5, R1.88); E9 firm B attacks firm A by URL on every screen and export (R1.3, R1.4, R1.6); E10 our platform console: maintenance, our access to a firm, breach notice (R1.113, R1.93, R1.86). Order by risk: E6, E9, E4, E5, E1, E2, E3, E7, E8, E10.
4. **Fill the 14 Works rows with no journey** through E3–E5 (rows 63, 80–84, 101), plus thin journeys for R1.47 (email layout at 3 widths) and R1.14 (a restore walked on a copy).
5. **Visual baselines**: `toHaveScreenshot` on the main screen of each persona journey at 400 and 1440 px, with baselines approved in the PR.
6. **Exploratory charters**: one 45-minute session per persona a week by the qa lane, with notes in `qa/reports/`. The founder's human sample picks from the lowest-scoring Works rows on this card, not at random.
7. **Before the Release 1 gate**: one screen-reader pass (NVDA + VoiceOver) on E1, E4 and E6, and one k6 load run on staging at 10× the expected firms.
8. **Re-score weekly** with the scripts beside this file, promoted to `tools/journey-score.py`. Target: average ≥ 8 and no 0 on every Works row by the gate.

## §C Change impact, automated: keeping journeys and packs correct when a feature changes

### What already exists (on main today)

| Piece | What it does | Limit |
|---|---|---|
| `product/qa/clauses.tsv` + `product/tools/clauses.py` (A389; `check` runs in ci.yml) | Each R1 row's Done-when is split into clauses (302 lines). `seed` re-splits a row whose text changed: a reworded clause starts "not". `check` fails a Works row with an unconfirmed clause or a confirmed clause without evidence. | A clause's evidence is a qa report path. Nothing links a clause to a journey step or a suite, so a change to the journey or the app never touches the clause, and a reworded clause never asks for a journey change. |
| `studio/tools/walk-plan.mjs` (walks.yml) | On a PR it walks journeys whose file (or an import) changed, plus items on a `Completes:` line. On push it walks the merged PR's named items and changed journey files (≤ 20). | It knows a journey only by its own file or by a row named in the title/body. A PR changing `api/src/front-office/booking*` without naming R1.37 walks nothing. On push a FAIL step never fails the job. |
| `studio/tools/item-proof.mjs` (item-proof.yml) | At an item's last merge it runs the row's C packs, the suites its Done-when names, and `j_<n>.ts`. A missing journey or pack is FAIL. `SHARED_JOURNEY` maps R1.40 → j_38. | Once per item, at the last merge only. Needs a `Completes:` line: 98 of 100 runs since 25 Nov skipped. |
| `studio/tools/works-set.mjs` (merge queue + nightly) | Re-runs every C-row Works pack on each batch and nightly. A red is retried once, holds need a reason, data is set per row. | C ids only. No journey, no R1 row. |
| `prototype/trace.csv` + `tests/check_trace.py` | October P0–P5 task trace (shape check). | Old prototype tasks, not R1. |

### What is missing, and the design

**C-1. The map: `qa/clauses.tsv` gains `proved_by`, and a new `qa/row-paths.tsv`.**
* `proved_by` (one cell per clause): `j_41#W3; tests/check_fo3st2_availability_browser.ts#J-A2; acceptance/C11.6.test.ts`. Journey steps are tagged in the step label with the clause id (`ok("R1.41/c2 W3: …")`, via the kit's `clause()`), so a script can seed and re-check the cell by grep. No hand upkeep.
* `row-paths.tsv`: `R1.41 → api/src/front-office/availability/**, web/src/staff/availability/**`. It is seeded from the paths each row's merged PRs touched (git log of PRs whose title or `Completes:` names the row), then curated by the Lead. Shared code (`platform/`, `ui-kit/`) maps to "all rows whose journeys import it", via the module graph.

**C-2. CI rule on every PR (pr-rules, seconds, no app start): touch a row's code → walk its journey or say why.**
`impact.mjs --changed <files>` maps changed paths → rows → journeys and suites (from C-1) and adds those journeys to walk-plan's matrix automatically. If more than 20 are in scope, the rows are ranked by risk (§B) and the rest go to the nightly. If a PR changes a row's code but neither walks nor changes that journey, the PR body must carry `Journey impact: none — <reason>` (for example "refactor, no behaviour change; check_x green"). Claude Approvals reads that line like the Lead-read lines. Records-only PRs are exempt, as walk-plan already does.

**C-3. Clause drift flag: a Done-when changes but its proof did not.**
In the same PR check, if `clauses.py seed` would re-split a row (its clause text changed in CAPABILITIES), each changed clause must have a `proved_by` step whose file changed in the same PR, or a `Proof pending: R1.41/c2 → <PR or backlog row>` line. Otherwise the check is red. The reverse also holds: a journey step whose clause tag no longer exists in `clauses.tsv` is red, so a removed clause is never "proved" by an orphan step.

**C-4. Nightly: every Works row still has a green journey.**
nightly.yml gains a `walks` job: the matrix is every R1 row with Status Works, from CAPABILITIES via `walk-plan.mjs --event nightly`, 20 journeys per job batch, `JOURNEY_STRICT=1`. A FAIL step fails the job (unlike push). Results go to `qa/walks-nightly.json` (row, journey, verdict, run id, sha). A row red 2 nights running opens a QA bug and shows as "Works (red walk)" on the cockpit. Only qa changes Status (P-314). A Works row with no journey (14 today) is red on this job, not skipped (P-405). Cost: about 75 journeys × 2–4 min on the Enterprise runners each night, US$0 on a public repository.

**C-5. Coverage numbers, counted by script, weekly.**
`tools/journey-score.py` (this audit's scripts, promoted) writes this scorecard's table. `clauses.py pct --proved` gives clauses proved by a green step ÷ all clauses per row. Both go on the cockpit next to Works, so "Works" and "proved end to end" can be told apart.

**Order and size:** C-4 first (one workflow job plus a walk-plan mode; biggest effect, no new data). Then C-1 seeding (one script, then the Lead's curation of `row-paths.tsv`), then C-2 and C-3 (one check each in pr-rules, with tests in `check_walk_plan.ts` style), then C-5. C-2 changes a pipeline file, so per the rules the founder merges it.

## What this audit could not check

No browser walk was made (read-only, no delivery slowdown). So plain words, visual quality, speed and next-step clarity are not scored. There was no screen reader. Walk history on GitHub covers 1–5 Dec only. 20 earlier walk jobs show only the unexpanded matrix name, and their verdicts were not read. Feature browser checks below the journeys were counted, not scored one by one. Risk ranking (§B) is from the rows' content, not from a defect history.
