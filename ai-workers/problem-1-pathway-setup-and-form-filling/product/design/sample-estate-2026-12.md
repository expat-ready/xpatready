# A production-like Sample estate for the demo copy and staging (SAMPLE-ESTATE, R1.80)

Founder A629 (typed to Desk 25, 12 Dec 17:5x IST): the demo copy and staging should feel like a real product in production: "one form, four cases, three, four users with different of admin, super admin ... impressing", with "the proper analysis" first. This page is that analysis. It is read-only on product code. Its build rows (§4) are proposed for the next wave; the Lead shapes them into BACKLOG.

* **Read from:** origin/main `529f51a041` (12 Dec 17:53 IST). Paths are relative to `ai-workers/problem-1-pathway-setup-and-form-filling/`; `studio/` means `prototype/studio/`.
* **Rules kept:** immigration values only from official sources, with page, quote and date (AGENTS.md rule 4). This page adds no new immigration value. It only points at the lines that already cite IRCC. Everything else is **Sample**. No names of real people (rule 5): people are named here by actor id and role, cases by their Sample reference.
* **Duplicate check:** searched open PRs and remote branches for `SAMPLE-ESTATE` and `sample-estate` (none; open related PRs are #6625 STAGING-SEED part 2b, #6529 SEC-3, #6117 STAGING-DOMAIN). Read the BACKLOG rows PL-2, L-PIPE11, IR-2, IR-2c, IR-2d, FD-2, PL-21, PL-22, and STAGING-DEMO-FIRM plus SAMPLE-ESTATE (both on `lead/2026-12-12`, records PR #6628). Read STAGING-SEED parts 1, 2 and 2b (merged #6516, #6561, #6612; open #6625). Every build row below reuses these and names its overlap.

---

## 1. Inventory: what puts data in place today

### 1a. The Mac demo copy (`PLATFORM_ENVIRONMENT=local`)

| # | What | Where (origin/main) | What it gives |
|---|---|---|---|
| 1 | start.sh turns the Sample seed and the sign-in stand-ins on for the demo | `studio/start.sh:16-19` | `PLATFORM_SAMPLE_SEED=on`, `PLATFORM_IDENTITY=local`, `PLATFORM_SYSTEM_IDENTITY=local`, `PLATFORM_ENVIRONMENT=local` |
| 2 | start.sh loads the five provincial streams on :4400 only | `studio/start.sh:25-27` | Assess offers the five streams (QA-908) |
| 3 | Start-up seed: firms, settings, Demo firm, consultation type | `studio/api/src/platform/identity/sample-seed.ts:35-40` | runs only when line 1 is on; refused in production (`:29`) |
| 4 | Sample firms and staff, from one file | `studio/api/src/platform/seed-sample-firms.ts:59-116`, read from `studio/samples/firms.json:5-22` | `sample-firm` (3 staff) and `sample-solo` (1 staff); idempotent |
| 5 | Roles come from the file's duties | `studio/api/src/platform/seed-sample-firms.ts:44-50` | `firm_admin` → OWNER, `represent` → CASE_MANAGER, `case` alone → CASE_OFFICER. **No duty maps to ADMIN, BILLING_FINANCE or READ_ONLY** (`studio/prisma/schema/platform.prisma:45-52` has all six roles) |
| 6 | Firm staff today | `studio/samples/firms.json:11-13`, `:22` | `user-R` Owner + Case Manager (licence), `user-O` Case Officer, `user-T` Case Manager (licence, second representative); solo firm `user-S` Owner + Case Manager |
| 7 | Plans and seats | `studio/prisma/migrations/20261114015002_pf3_platform_tables/migration.sql:453-455`; `…/20261205213000_shared__pf118_analytics/migration.sql:77` | Solo (Sample) 1 seat, Team (Sample) 5 seats, Internal (Sample) 20 seats. `sample-firm` is on Team: 3 of 5 seats used by the seed |
| 8 | Demo firm `sample-demo` | `studio/api/src/platform/seed-sample-firms.ts:123-138` | no staff, no cases, Internal plan; start-up seed only |
| 9 | Our own staff (super admin side) | `studio/api/src/platform/system-identity/sample-staff.ts:13-15` | "Platform Owner (Sample)" (`platform-owner`) and "Support (Sample)"; local only (`:25`) |
| 10 | Simulated personas on the persona switch | `studio/api/src/core.ts:45-62` | configuration people `user-A`, `user-B`, `user-C`; case people `user-O`, `user-R`, `user-T`, `user-S`; clients `user-P` (Client A), `user-Q` (Client B) |
| 11 | Golden reset, one command (PL-2) | `studio/tools/demo-golden.sh:1-8`, `:18-23`, `:36-39` | refuses a non-local copy; loads the finished story; sweeps walk residue; checks ≥ 4 pipeline stages with values, ≥ 3 of 4 filings submitted, no residue name |
| 12 | The finished story job | `studio/api/src/demo.ts:116-134` | empties the demo, then the configured checkpoint, then the family case to a recorded submission |
| 13 | Configured checkpoint (the Configurator's content) | `studio/api/src/demo.ts:460-496`; steps `studio/api/src/features/checkpoint/010-…` to `200-finished-story.ts` | the "six" Sample programs (`studio/samples/wave1.json`), the Visitor visa releases 1 and 2, library approvals, form setup |
| 14 | Case 1: the family case, submitted | `studio/api/src/features/checkpoint/120-family-case.ts:1-5`, `200-finished-story.ts:1-4`; data `studio/samples/sample-cases.json` (`vv.single`, reference `SAMPLE-VV-FAMILY-1`) | 4 people, 4 IMM 5257 filings (3 online, 1 on paper with a written reason, `studio/samples/finished-story.json` `paper_line`), Sample application numbers, fee receipt `SAMPLE-RECEIPT-1` |
| 15 | Case 2: the thin case, new | `studio/api/src/features/checkpoint/125-thin-case.ts:1-4`; `studio/samples/finished-story.json` `thin_case` | `SAMPLE-VV-THIN-1`, principal only, nothing answered, stays on release 1; client `user-Q` |
| 16 | Documents received (IR-2d) | `studio/api/src/finished-story.ts:22-24`, `:277-279`; `studio/samples/finished-story.json` `documents`, `fee_receipt_page` | each open checklist line requested and received; the marriage certificate left Requested; an IRCC "Transaction Approved" page as the fee receipt |
| 17 | **What a "document" looks like** | `studio/api/src/finished-story.ts:95-104` | a valid PDF with **one blank page**; its words sit only in a PDF comment. On screen the preview is an empty white page |
| 18 | Front office (IR-2c) | `studio/api/src/demo-front-office.ts:1-6`; `studio/samples/demo-front-office.json:5-13` | 6 leads, 5 prospects over ENGAGED, QUALIFIED, CONSULT, PROPOSAL with values, one identity check; written through the front office's services as `user-R` |
| 19 | Home today (PL-18) | `studio/api/src/demo-bookings.ts:1-6`; `studio/samples/demo-bookings.json:4-12` | 2 bookings today (video, phone) and 2 tasks (one overdue) for `user-R` |
| 20 | Run order inside the demo | `studio/api/src/demo.ts:47-51`, `:472-473`, `:577`, `:635`, `:650` | firms seeded as the demo bypass; front office after a reset and after the configured load |
| 21 | Employer cases (work-permit link) | `studio/samples/employer-cases.json:3-24` | one Sample employer per firm; used by the six's work-permit combinations, not by Visitor visa |
| 22 | Residue names the golden check refuses | `studio/samples/demo-residue-names.json:3-13` | test words (`Walk`, `Sample`, `Test`, `Client [A-Z]`, …), never a person's name |
| 23 | Sample ribbon on every page (IR-2a) | `studio/web/src/components/sample-ribbon.tsx:1-4` | one "Sample data" ribbon, in place of "(Sample)" on each value |
| 24 | Demo-only footer | `studio/web/src/App.tsx:109`, `:139-141` | "Simulated people; local PostgreSQL demo database … Not production." on a local copy only |
| 25 | Proofs already on main | `studio/tests/check_pl2_golden.ts`, `check_ir2c_demo_front_office.ts`, `check_ir2d_finished_documents.ts`, `check_ir2d_finished_story_browser.ts`, `check_ir2d_receipt_refusal.ts`, `check_ir2a_sample_ribbon_browser.ts`, `check_ir2b_realistic_names_browser.ts`; `studio/tests/qa/check_qa908_demo_streams.ts` | each proves one part; IR-2's whole-story check is a BACKLOG row, not yet built |

**The Mac demo after `demo-golden.sh`, in one line:** 2 firms + 1 empty Demo firm; 3 sign-in-able firm staff on `sample-firm` (Owner/representative, Case Officer, second representative); our Platform Owner and Support; 2 clients; **2 cases** on one form (IMM 5257, Visitor visa): one new, one submitted with a fee receipt; a filled front office and a day on Home; documents that are blank pages.

### 1b. Staging (`PLATFORM_ENVIRONMENT=test`, AWS)

| # | What | Where (origin/main) | What it gives |
|---|---|---|---|
| 26 | No start-up seed on AWS | `studio/deploy/cdk/lib/service-checks.ts:75` | the stack check fails if `PLATFORM_SAMPLE_SEED` is set: lines 3, 8 and 9 never run on staging |
| 27 | No demo routes on AWS | `studio/api/src/demo-off.ts:20`, mounted first at `studio/api/src/main.ts:247` (DEMO-OFF); STAGING-SEED part 1's finding (`product/qa/reviews/claude-runtime-staging-seed.pr-body.md:6`) | `/api/demo/*` answers 404 off local, so lines 11-20 cannot run on staging |
| 28 | Sample firms on staging | #6625 body: dry run 48969884616 of `staging-wall-user` was refused on `sample-solo` with "the firm's plan has no free seat" (so `sample-solo` and its seeded staff member are on staging); its table names `sample-firm` "the smoke user's firm" | the two Sample firms are there. **How they got there is not known** from the repository (no run of `seed-sample-firms.ts` against staging is on record; #6625's sentence about one is conditional). Seeded staff rows have no sign-in (no Cognito user) |
| 29 | The smoke staff user | `studio/deploy/RUNBOOK-deploy.md:44` (a staff member of a Sample firm, held in one secret), `:50` (the wall user is "made the way the smoke user was", with `tools/first-owner.ts`); `studio/tools/first-owner.ts:1-6` | one staff member of a Sample firm, made by the founder once with the first-Owner invitation |
| 30 | One Sample case from the smoke test (STAGING-SEED part 1) | `studio/tools/deploy-smoke.sh:30`, `:246`, `:258-264` | check 6b opens one case ("Sample Seedcase", client `user-P`) on the smoke firm when its list is empty, **only if staging has a released combination**; otherwise a WARN |
| 31 | The wall user by job (STAGING-SEED part 2) | `studio/tools/staging-wall-user.sh:1-15`; `studio/tools/first-owner.ts:13` (`--accept-in-task`) | a second firm's Owner, made and stored with no email; #6625 moves its default to `sample-demo` |
| 32 | `sample-demo` on staging (STAGING-DEMO-FIRM) | BACKLOG row on `lead/2026-12-12`; #6625 "Caveat for the dry run" | #6625: "So `sample-demo` may not be on staging" (line 8 runs only from the start-up seed); the row adds it through `seedDemoFirm` by a staging-only route |
| 33 | Our own staff on staging | `studio/api/src/platform/system-identity/sample-staff.ts:25` | the Sample Platform Owner is local only. Whether staging has a Platform Owner account is **not known from the repository** |

**Staging today, in one line:** the two Sample firms' rows (route not known), one signed-in smoke user, one wall user, at most one Sample case, **no Configurator content unless someone made it by hand** (part 1 WARNs when there is no released combination), no front office, no documents and no Platform Owner on record. The Mac demo is the only place the story exists. P-951 makes staging "the founder's one place to test and demo" and the Mac reset an offline backup. That is the main gap.

---

## 2. The target estate

**One firm, one form, four cases, five people who sign in, plus clients.** It is built on what exists: the firm is `sample-firm`, the form is the finished story's program. The evidence for keeping that program: it is the only one taken end to end today (lines 12-16). Its fee lines already cite IRCC: `studio/samples/fee-table.json:8-24` (visitor visa CAD 100 per person, family maximum CAD 500 from 5 people; IRCC fee list, read 2026-11-02) and `:27-57` (biometrics). Its document checklist is IRCC's own IMM 5484 (line 16 and §3).

### 2a. People

| Who | Role(s) | Exists? | What they show |
|---|---|---|---|
| Platform Owner (super admin) | `platform-owner` (our staff) | Mac: yes (line 9). Staging: not known | the console: firms list with plans and seats, marking `sample-demo` as Demo (SA-2-40), support view |
| Firm Owner and representative of record (`user-R`) | OWNER + CASE_MANAGER, licence | yes (line 6) | Home today (bookings, tasks), Pipeline, review and sign-off of the forms-checked case, Team page (seats), firm settings |
| Case Officer (`user-O`) | CASE_OFFICER | yes | case list across 4 stages; the collecting-documents case: request a document, chase the client |
| Second representative (`user-T`) | CASE_MANAGER, licence | yes | representative of record on the forms-checked case (BR-20 hand-over) |
| **Front office and accounts (new)** | ADMIN + BILLING_FINANCE (one person, one seat; see Question 2) | **no** (line 5: no duty gives these roles) | Leads, Pipeline, bookings, the consultation type, billing pages |
| Client of the collecting-documents case | client (Client link) | partly: the personas `user-P`, `user-Q` exist (line 10) | their link: questions answered, two documents still to upload, case status |
| Client of the family case | client | yes (`user-P`, line 14) | a finished case: everything received, submitted |

On staging every one of these must be able to sign in for real (Cognito). Only the smoke user and the wall user can today (lines 29, 31).

### 2b. Four cases, one form (IMM 5257, Visitor visa)

| Stage | Case | Exists? | What a person sees |
|---|---|---|---|
| New | `SAMPLE-VV-THIN-1` | yes (line 15) | principal only, nothing answered, stays on release 1 (shows release pinning) |
| Collecting documents | new: a couple, `SAMPLE-VV-DOCS-1` (Sample reference) | **no** | answers confirmed by the client; checklist about half received; two lines Requested, one overdue; a client reminder sent |
| Forms filled and checked | new: one applicant, `SAMPLE-VV-READY-1` (Sample reference) | **no** | all facts confirmed; IMM 5257 filled; the representative's review recorded; **Ready to file**, not submitted |
| Submitted with a fee receipt | `SAMPLE-VV-FAMILY-1` | yes (line 14) | 4 filings, 3 online + 1 on paper, fee receipt page, marriage certificate still awaited |

Names for the new cases follow IR-2b's realistic-name rule and must not match `studio/samples/demo-residue-names.json` (line 22). This page lists none.

### 2c. Around the cases

Keep IR-2c's front office and PL-18's day as they are (lines 18-19). They already give 4 pipeline stages with values and a Home with real rows.

---

## 3. Sample documents

**Today:** every received document is a blank page (line 17). In a demo that is the weakest moment: a person clicks "received" and sees white.

**Target:** each specimen is a one-page PDF with **visible** content: a title naming the document kind, Sample fields laid out like the real thing, and a large diagonal watermark "SAMPLE — NOT A REAL DOCUMENT". `specimen()` writes a blank page today (`studio/api/src/finished-story.ts:97-104`); SE-1 keeps its hand-built PDF and adds a page content stream with a standard PDF font, so **no new library** and no STANDARDS §1 gate. `pdfjs-dist` is already pinned (`studio/package.json:76`) for the test that reads the text back. No photo of a face, no MRZ that decodes to a real person, no real bank, school or police body.

**Which documents:** the founder's list was passport bio page, IELTS result, employment letter, bank statement and police certificate. The form's own checklist decides what this program shows. IMM 5484 "Document checklist for a Temporary Resident Visa", edition 12-2013, committed copy `prototype/expected/source-text/imm5484e.xfa-template.txt:2` (the extract carries no printed page number: the form's page field is computed at run time, so the citation is the form, edition and quote) (its SHA-256 and first read date, 5 Nov 2026, are in `studio/samples/document-supplies.json:2`; re-read from the committed copy 12 Dec 2026), lists among others:

* "A copy of the information page of your valid passport or travel document" → **passport information page** (Sample);
* "Proof of Financial Support. You must include proof that you can support yourself and any family members accompanying you while you are in Canada." → a **bank statement** as that proof (Sample);
* "Purpose of Travel" → a **purpose-of-travel letter**. An **employment letter** is a Sample stand-in here: the checklist names an employer's letter only in its Super Visa section (for the host's income), not for a visitor, so the case labels it Sample;
* "Photocopy of your Marriage License/Certificate" → marriage certificate (Sample; the family case keeps it Requested);
* "Proof of payment showing the amount paid" → the IRCC Transaction Approved page (already used as the fee receipt, line 16).

**IELTS result and police certificate are not on IMM 5484.** Showing them on a Visitor visa case would be a made-up requirement, which rule 4 refuses. They belong to another program (Question 1).

---

## 4. Gaps and build rows

Each row is one PR. Sizes follow BACKLOG (S ≈ under 300 lines, M ≈ 300-700, L = split). "Carrier" says how the row reaches staging.

**SE-1 Visible Sample specimens** · runtime · size S
* Duplicate check: IR-2d (#5638) made the files blank-but-valid; CS-D1t made upload doors check that a PDF opens. No row draws page content (searched BACKLOG and `git log --grep specimen`). None.
* Touch list: `studio/api/src/finished-story.ts` (`specimen()` gains a page content stream and a watermark), `studio/samples/finished-story.json` (one entry per document type: title and Sample field lines), new `studio/tests/check_se1_specimens.ts`.
* Done when: after `demo-golden.sh` on a fresh isolated copy, `check_se1_specimens.ts` reads every received file through the case API, extracts its text with `pdfjs-dist@6.5.438`, and finds the watermark words and the type's title on page 1 (pass). No person-name field of a specimen (the holder, account or addressee line) matches a residue pattern; the watermark and the word Sample are outside those fields, since `demo-residue-names.json` refuses `\bSample\b` ignoring case. No file holds a 9-digit passport-like number (pass). The upload door still accepts each file. Mutation: `specimen()` back to the blank page → the check fails. `check_ir2d_finished_documents.ts` still passes. Stop after 3 tries.
* Carrier: rides the finished story; reaches staging with SE-5.

**SE-2 Front office and accounts person on the Sample firm** · runtime · size S · breaker: yes (permissions)
* Duplicate check: FD-2 planned "Front office as Admin and Accounts as Billing and finance" in `samples/firms.json` with walk personas; **not built** (`studio/samples/walk-personas.json` absent). SE-2 takes only FD-2's `firms.json` part, as one person (Question 2), and FD-2 is narrowed to its walk sign-in. Found: FD-2 (overlap named; the Lead decides the split).
* Touch list: `studio/samples/firms.json` (one Sample person, duties `front_office` and `billing`), `studio/api/src/platform/seed-sample-firms.ts` `rolesOf` (two duties → ADMIN, BILLING_FINANCE), `studio/api/src/core.ts` `RUNTIME_ACTORS` (one persona on the Mac switch), `studio/tests/check_staging_wall_owner.ts` (seat count of `sample-firm` 3 → 4), new `studio/tests/check_se2_front_office_person.ts`.
* Done when: on a scratch database migrated with every migration, the seed adds the person once with exactly ADMIN and BILLING_FINANCE (pass), and a second run adds nothing (pass). The person's `me` lists the front-office and billing keys and no case-manager key (pass); a case route answers 403 for them (fail case). `sample-firm` uses 4 of 5 seats. Breaker report has no open Major. Stop after 3 tries.
* Carrier: the staging-only, idempotent seed route that STAGING-DEMO-FIRM builds for `sample-demo` (it reuses the seed's own code, refuses production). SE-2 adds one step to that route: `seedSampleFirms`, which adds only the missing person. If STAGING-DEMO-FIRM picks the wall job's task instead, SE-2 waits for SE-5's tool. The person's sign-in comes through SE-4. Waits on: #6625 merged (it owns `check_staging_wall_owner.ts`'s seat count).

**SE-3 Two more Visitor visa cases: collecting documents, and forms checked** · runtime · size M
* Duplicate check: the finished story opens two cases (lines 14-15). IR-2 (whole-story check, not built) reads them. No row adds a third or fourth (searched BACKLOG, `git log --grep "thin case\|SAMPLE-VV"`). None. SE-3 adds no new door: every step is a product route the family case already uses.
* Touch list: new step `studio/api/src/features/checkpoint/210-more-cases.ts`; `studio/api/src/finished-story.ts` (reuse its stage helpers for a partial run); `studio/samples/finished-story.json` (`more_cases`: two Sample references, people, which lines stay Requested, who is representative); `studio/samples/sample-cases.json` if a new record is needed; new `studio/tests/check_se3_four_cases.ts`.
* Done when: after `demo-golden.sh` on a fresh isolated copy, `check_se3_four_cases.ts` finds 4 cases on the Visitor visa combination. Through the case API they are in 4 distinct stages: new; collecting with ≥ 2 Requested lines; Ready to file and not submitted; submitted with a fee receipt (pass). A second `demo-golden.sh` gives the same 4 (idempotent). `demo-golden.sh` still passes within its 15-minute loop. No residue name. Mutation: drop the step file → the check fails at "4 cases". Stop after 3 tries.
* Carrier: rides the finished story; staging through SE-5.

**SE-4 Staging sign-ins for the estate's people** · runtime + pipeline · size L (concept first) · breaker: yes (sign-in, secrets) · the founder merges any workflow file
* Duplicate check: STAGING-SEED part 2 (#6561, #6612) and 2b (#6625) make **one Owner** per firm with `first-owner.ts --accept-in-task` and store it in one secret. STAGING-DEMO-FIRM adds `sample-demo`. None gives the seeded staff rows (`user-R`, `user-O`, `user-T`, SE-2's person) a sign-in, or makes a Platform Owner on staging. Found: STAGING-SEED part 2 (reuse its job shape, not a second job).
* Touch list (for the concept to confirm): `studio/tools/staging-wall-user.sh` → a general staging staff job (or a new mode of it), `studio/tools/first-owner.ts` (a staff-invitation accept-in-task for a non-Owner role), the staging secret layout, `product/screens/SE-4/*.yml.proposed`; tests extending `check_staging_wall_user_job.ts`.
* Done when: a dry run on a scratch copy lists each estate person it would give a sign-in, with role, and writes nothing (pass). A real run on the scratch copy makes each once, and a rerun changes nothing (pass). Pointed at production it refuses before any write (fail case). On staging (run id quoted), each person signs in and Home reads their own roles. Stop after 3 tries.
* Carrier: is itself the staging step.

**SE-5 The estate on staging (extends L-PIPE11 STAGING-RESET)** · tooling + runtime · size L, split into 5a-5c · not a gate file
* Duplicate check: L-PIPE11 is open and not built (no staging reset under `studio/tools`). Its scope is "the five provincial streams and the Sample firm data". SE-5 widens that same tool, never a second staging reset path (P-951). Found: L-PIPE11 (extend).
* The design point the Lead must settle first: the finished story acts as named people through HTTP routes with the persona header (`studio/api/src/finished-story.ts:128`, `:270`, `r.upload(officer, …)`). AWS accepts only real sign-ins, so the one-off task (the service image, run like `first-owner.ts`) must call the same services in-process as the seeded staff, with no persona header and no local identity on AWS. IR-2c's front office already works that way (`studio/api/src/demo-front-office.ts:5-6`, services as the Owner inside `withFirm`), so 5a is the easy part.
* Parts: **5a** front office and Home day on `sample-firm` (lines 18-19). **5b** the Configurator content: the Visitor visa program with releases 1 and 2 (line 13, Visitor visa only). **5c** the four cases with specimens (SE-1, SE-3).
* Touch list: the L-PIPE11 tool under `studio/tools/`, its refusal test, one staging read check `studio/tests/check_se5_staging_estate.ts`.
* Done when (each part): the tool on staging (task id quoted). Then `check_se5_staging_estate.ts` against the staging URL, signed in as SE-4's people, reads that part's counts: 4 pipeline stages with values (5a); a released Visitor visa combination (5b); 4 cases in 4 stages with readable specimens (5c), all passing. A second run changes nothing. The same tool pointed at a production account, role or environment name refuses before any write (test shows the refusal). L-PIPE11's own `check_qa908_demo_streams` 8/8 still holds. Stop after 3 tries.
* Waits on: SE-4 for the read check's sign-ins; SE-1 and SE-3 for 5c.

**Order:** SE-1 and SE-2 now (small, independent); SE-3 after SE-1; SE-4 concept in parallel; SE-5a once L-PIPE11 starts, then 5b, then 5c. The Mac demo gets SE-1 to SE-3 through `demo-golden.sh` as before (PL-2 unchanged).

---

## 5. What a production look needs that data alone does not

| Need | Today | Where it goes |
|---|---|---|
| One visual system (header, type scale, colour, radius) | per-page styling | **PL-22** (waits on PL-21's patterns, `product/design/production-look-patterns-2026-12.md`) |
| A real address for staging | the AWS default host | **STAGING-DOMAIN** (#6117) |
| No demo chrome on staging | the "Simulated people … Not production" footer shows only on a local copy (`studio/web/src/App.tsx:109`, `:139-141`) | nothing to do on staging; on the Mac it stays (honest) |
| Sample stays labelled | one ribbon per page (`studio/web/src/components/sample-ribbon.tsx:1-4`) | keep (rule 4); PL-22 may make it quieter, never remove it |
| Real sign-in, not a persona switch | Mac: persona switch (`studio/api/src/core.ts:43-44`); staging: Cognito | SE-4 |
| Dates that feel current | bookings and tasks are relative to today (`studio/samples/demo-bookings.json:7-12`); the story's dates are fixed | SE-3 sets the new cases' dates relative to the reset day |
| Documents that look like documents | blank pages (line 17) | SE-1 |

---

## Questions for the founder (at most 3, each with a recommendation)

1. **Which form?** Keep Visitor visa (IMM 5257) for the four cases, or switch to a program where IELTS and a police certificate apply? **Recommendation: keep IMM 5257.** It is the only program built end to end. Its fees and checklist already cite IRCC. Switching would mean new official research and a new story: weeks, not a wave. The demo still shows a passport page, a bank statement, a purpose-of-travel letter and a fee receipt, all watermarked Sample.
2. **The fifth seat.** The Team (Sample) plan has 5 seats. The seed uses 3. #6625's table names `sample-firm` "the smoke user's firm" but counts only the seed's staff, so whether the smoke user is a fourth seat on staging is not known (SE-2's check reads it). Add one person holding both front office and billing, or two people and move the Sample firm to a bigger plan? **Recommendation: one person with both roles.** That stays inside 5 seats on staging, needs no plan change, and the Team page then shows a nearly full plan, as a real small firm would.
3. **Where the estate lives on staging.** On `sample-firm` (where the smoke and load checks also write), or on `sample-demo` (empty, 20 seats)? **Recommendation: `sample-firm`.** The cases, employer case and front office all key on it. SE-5's rerun sweeps smoke residue the way `demo-golden.sh` sweeps walk residue on the Mac. `sample-demo` stays the wall-user firm (#6625).

Not known (to check in the rows, not a founder question): whether staging has a released combination today (deploy-smoke check 6b's last output says), whether staging has a Platform Owner account, and how a client signs in on staging.
