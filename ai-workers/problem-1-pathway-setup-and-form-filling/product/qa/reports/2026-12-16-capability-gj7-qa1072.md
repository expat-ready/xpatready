# qa capability: GJ7 re-walk for QA-1072 (16 Dec 2026)

Mode `/qa capability GJ7`, re-walk of **QA-1072** (Gap · Major, golden journey GJ7, R1.98). Cloud qa lane, US$0, no model call, live AI off. Main read: **236fd5dd13** (merge of #7429, 16 Dec), which holds CORP-NAV (#7387) and CORP-FILTERS (#7383). Paths below are under `prototype/studio/` unless they start with `product/`.

## Verdict

**QA-1072 stays Open (updated, not closed).** The employer side now reaches one step further on screen than on 11 Dec: CORP-NAV's Corporate › Employers page and the employer page list the company. But **none of the four steps the row expects is on screen on main 236fd5dd13**: recruitment evidence bundle, signed offer, worker hand-off and employer summaries are all **missing** by screens. Two of them (recruitment, offer) and the employer's read (CP9-3) exist only as API routes with no screen calling them; the hand-off (CS-98e) is not built at all. No step is "present but broken", so no new bug row.

## The j_98 journey check (the Done-when line)

| Run | Copy | Exit | PASS | FAIL |
|---|---|---|---|---|
| `node studio/tests/journeys/walk.mjs j_98` (recorded, its own header's copy j98 :4478, fresh data) | j98 :4478 | **0** | **12** | **0** |
| `tsx studio/tests/journeys/j_98.ts gj7 4476` on the golden copy (after `demo-golden.sh 4476`, exit 0, "PASS golden demo copy") — run in each of the two last tries | gj7 :4476 | **0** | **12** | **0** |

j_98 covers the corporate client, the employer and the case only (W1 to W6: corporate prospect, contacts, Corporate board, won, COMPANY client, a worker's "With an LMIA – inside Canada" case opened from the company's client page). It has **no step** for recruitment, offer, hand-off or the employer view (its header: "the employer case-side parts … get their own steps when their rows say what they are"). Recording: 1 trace, 11 step screenshots (git-ignored, scratch).

## How GJ7 was walked

* One isolated copy `gj7` on :4476 (`tools/isolated.sh … start --ttl 40 AI_LIVE=off PLATFORM_IDENTITY=local`, stopped by trap in the same command; database and files removed). Never :4400.
* Reset with the golden copy: `bash tools/demo-golden.sh 4476` → exit 0.
* **The golden copy has no employer.** On the first try the Employers page listed 0 employers and the database held 0 LMIA files (`corp_job`), 0 recruitment channels, 0 candidates, 0 job offers, 0 case links (CORP-GOLDEN, P-1040, is not on main). So the corporate client, employer and its case were made **by screens** with j_98 on the same golden copy, then the four steps were walked from there.
* Then a scripted person walk (Playwright, Firm A's Owner, Sample) at **1440, 1024 and 400 px, twice each** (6 runs, every run exit 0 and the same result: no flake). The walk script is the lane's own scratch (`studio/var/qa1072/gj7-walk.ts`, git-ignored and not committed: this lane's Touches list is records only; it becomes j_98's W7 to W10 once the screens exist, see Suggestions).
* **Headed pass not claimed:** this cloud copy has no display, so the walks ran headless (as the 11 Dec GJ walk did).
* Read-only walk on the shared demo :4400: not done (no demo runs on a cloud lane).
* Three tries used: try 1 found the golden copy empty of employers; try 2's walk change did not apply (its command was refused before running); try 3 is the evidence below.

## Each step, by screens (try 3, all six runs alike)

Screenshots: `product/qa/reports/2026-12-16-capability-gj7-qa1072/` (git-ignored, kept on the qa copy as the rules say), each at `-1440`, `-1024`, `-400`.

| GJ7 step | Result | What a person sees | Underneath | Screenshots |
|---|---|---|---|---|
| Corporate client | **present and working** | j_98 W1–W5: engaged as Corporate, contacts, Corporate board, won, COMPANY client | FO-2b, FO-8 rows as j_98 asserts | j_98 step shots |
| Employer | **present and working** (new since 11 Dec) | Corporate › Employers lists "Pine Bakery … Ltd, CL-00005, Filings 0, Workers' cases 0"; the employer page says "No worker's case is linked to this employer's filings yet" and "No filing for this employer yet", and offers only "Open the client record" | CORP-NAV #7387 | `g0-employers`, `g1-employer` |
| Employer case | **present as the worker's case; the employer's LMIA file is API-only** | The company's client page offers "New case" (the worker's case C-2026-00005, program "With an LMIA – inside Canada", principal Ravi). **No screen opens the employer's LMIA file**: no "LMIA" or "filing" button on the client or employer page | `POST /api/runtime/clients/:id/corporate/lmia-files {}` answers 400 "Choose the work location." (CS-98b's route is live); `GET /api/runtime/cases/<worker case>/corporate` 404 "No such LMIA file in your firm." | `g1b-company-client`, `g2-employer-case` |
| 1. Recruitment evidence bundle | **missing** (screen) | The case page's sections are overview, people, documents, forms, review, submission, steps, notes; no "recruitment", "advertising", "candidate" or "Job Bank" word or control anywhere on the client, employer or case page | CS-98c's routes exist (`/api/runtime/cases/:id/corporate/recruitment`: channels, candidates, report; #7083, #7192), but no web code calls them (`grep -rn "recruitment" web/src`: only a notification contract line). Missing rows: **CS-98s1** (screens) | `g2-employer-case` |
| 2. Signed offer | **missing** (screen) | No "job offer", "offer letter" or "send for signature" control on the case | AG17-OFFER's API is on main (#6760, #6780): `GET /api/runtime/cases/<case>/job-offers` → 200 `{"offers":[]}`; no web code calls `job-offers`. Missing: its buttons (ride **AG17-12** / CS-98s1's job panel) | `g2-employer-case` |
| 3. Worker hand-off | **missing** (screen and API) | No "Create work permit case" or position control. The case shows "Choose employer case…" (C1.3/C11.5's Sample stand-in **SI-10**, `web/src/runtime/employer.tsx:48`, reading `samples/employer-cases.json`): it copies Sample employer facts once and is **not** the LMIA hand-off, so it is not counted | `GET /api/runtime/cases/<case>/corporate-employer` → 200 `{"employer":null,"employers":[]}`; `corp_case_link` 0 rows; `api/src/case-delivery/corporate/workers.ts` absent. Missing rows: **CS-98d**, **CS-98e**, **CS-98s2**, **AG17-LINK** | `g2-employer-case`, `g1-employer` |
| 4. Employer sees summaries only | **missing** (screen) | `/portal/sample-firm`, `/portal/sample-firm/employer`, `/portal/sample-firm/roster` each show only "Sign in to your portal"; the portal has no employer page (`web/src/modules/portal/`: account, activate, case, home, questions, sign-in) | CP9-2, CP9-2b, CP9-3 on main: `GET /api/portal/employer/files` (no session) → 401, the roster read exists. Missing rows: **CP9-4** (portal pages), **CP9-5** (staff Portal access panel), **CP9-6** (worker test; partly proven in `check_cp9_3_employer_roster.ts` R5) | `g5-portal_portal_sample-firm`, `g5-portal_portal_sample-firm_employer`, `g5-portal_portal_sample-firm_roster` |

The first missing step is still the **recruitment evidence bundle** (by screen), as on 11 Dec. Behind it the runtime chain stops at CS-98c: **CS-98d** (submit, decide) and **CS-98e** (hand-off) are not on main, so the hand-off cannot be built by screens yet even with screens added.

## In flight

51 open PRs read (16 Dec, after the walk): none names CS-98, AG17, CP9, LMIA, employer, corporate, recruitment, GJ7 or QA-1072. Agrees with `product/qa/lmia-verify-2026-12-16.md` (main beb6ba6537: CS-98d, CS-98e, CP9-4, CP9-5, AG17-LINK, AG17-12 missing; CP9-6 partly built).

## Not tested, and why

* Headed walk (no display on a cloud copy); the shared demo :4400 (not running on a cloud lane).
* Validation, roles, two tabs, axe and keyboard on the four steps: there is no screen to test. The pages that do exist (Employers, employer page) are CORP-NAV's and were tested by its own `check_corp_nav_browser.ts` (axe, keyboard, 375 px).
* Suites and coverage: not rerun (records-only re-walk of one row; main's CI ran them on each merge).
* French and phone: out of scope (English only at launch; the 400 px runs stand in for a narrow screen).

## Bugs

No new row. **QA-1072** updated in `product/qa/BUGS.md` (still Gap · Major, Open). 0 Blocker · 0 Critical · 1 Major (QA-1072, existing) · 0 Minor.

## Questions for the Lead

1. **Golden copy and GJ7:** `demo-golden.sh` leaves no employer, no LMIA file and no worker link (0 rows in every `corp_*` table). When GJ7's screens land, should the golden story carry an employer (CORP-GOLDEN, P-1040), so a re-walk starts from the golden copy as the brief says, rather than making one with j_98 first?
2. **Re-walk timing:** the next useful GJ7 re-walk is after CS-98s1 (recruitment on screen) merges; the full pass needs CS-98d, CS-98e, CS-98s2, AG17-LINK, AG17-12 (offer buttons), CP9-4 and CP9-5 too (`product/design/shape-gj7-2026-12-13.md` §4). The plan date "Wed 16 Dec" in the row is past; SHAPE-GJ7 §5's earliest honest date was Tue 22 Dec with four build lanes.

## Suggestions

* *Needed for the proof · Scaffolding:* `tests/journeys/j_98.ts` gains GJ7's steps (W7 recruitment, W8 offer signed, W9 hand-off, W10 employer view) the day their screens merge (SHAPE-GJ7 row 17); each fails today because none of the four screens exists.
* *Needed for the proof · Capability:* the Employers page and employer page offer a way to open the employer's LMIA file (CS-98b's route answers today; only a screen is missing); today a person cannot start the employer's own file at all (CS-98s1's set-up step).
