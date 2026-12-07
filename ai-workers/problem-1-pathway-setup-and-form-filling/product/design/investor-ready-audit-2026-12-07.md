# Investor-ready look-and-feel audit and 3-minute demo script (7 Dec 2026)

**What this is.** A read-only design audit for the Founder desk and Lead 42, after an investor called the product "a framework, a prototype" and asked about walls between firms and row-level security. It walks, like a person, the ten screens an investor sees on one story, from a firm signing up to a submitted application, and lists what to fix so the demo video looks like a product going to production tomorrow. It changes no app code and touches no R1 lane's files. Item: none (records). Live AI off, US$0.

**How it was made.** Cloud copy at origin/main `48c37a3b2` (read 23:36 IST 6 Dec). `product/tools/cloud-setup.sh` ran clean; one isolated copy (`studio/tools/isolated.sh audit 4491`, local sign-in stand-in, its own database) was loaded with Demo › Load the finished story (the Visitor visa family case, every value Sample) and the two Sample firms. The front office had no leads, so six Sample leads were written the way the journeys write them (`tests/journeys/j_55.ts`), and the rest was walked by screens: Pricing → Sign up → the email link → the new firm's Home; then, as the Sample firm's Owner, Pipeline → prospect → conflict check → retainer template upload → Prepare retainer → Send → the client's signing link; then Cases → the family case → client questionnaire → submission; then the Content side as the configuration author. Method: skill journey-test §1-§2 (walk as a person, screenshot each decision point, note waits and unclear words) and skill screen-concept §4 (pattern, states, copy, brand). No score out of 10 is given: this is a polish audit, not a check (`QUALITY.md`). Screenshots are 1440 × 900, the desktop width of `EXPERIENCE.md` §6, in `design/investor-ready-audit-2026-12-07/`.

**Size labels.** small: copy or one component, under half a day · medium: one screen's layout or a seed, 1-2 days · large: a new screen or a cross-app change, 3+ days.

---

## 1. The ten screens and why

| # | Screen (route) | Story beat | Why an investor must see it | Capability (Works on main) |
|---|---|---|---|---|
| 1 | Pricing (`/pricing`) | "Firms can buy this today" | Self-serve SaaS, no sales call | R1.89 |
| 2 | Sign up → email confirmed (`/sign-up`, `/sign-up/verify`) | A new firm in two minutes, no card | Real product-led onboarding | R1.90, R1.100 |
| 3 | The new firm's first Home (`/home`, `/settings/billing`) | "What do I do now?" | First-run experience decides trial conversion | R1.90, R1.79 |
| 4 | Pipeline (`/front-office/pipeline`, Leads) | Leads become prospects | The firm runs its sales here, not in a spreadsheet | R1.30, R1.31 |
| 5 | Prospect with conflict check (`/front-office/prospects/:id`) | Compliance before engagement | Regulated-practice depth (conflict check, identity) | R1.108, R1.110 |
| 6 | Retainer, sent (`/front-office/retainers/:id`) | Engagement letter with the regulator's 26 items | Domain moat: the Code's items checked | R1.53, R1.55 |
| 7 | Client signs (and pays) by one link (`/sign/:token`) | The client's first touch | Client-facing polish and trust | R1.61 |
| 8 | Case with people, documents (`/cases/:id`) | Won prospect becomes a case | The core work surface | R1.72, R1.63 |
| 9 | Client questionnaire (`/cases/:id/questionnaire`, the client's link) | Facts asked once, for the family | The "ask once, fill every form" promise | R1.101, R1.83 |
| 10 | Forms filled and submission recorded (case: How each form is filed, Submission to IRCC) | Checked IRCC PDFs, a recorded submission | The outcome: an application out the door | R1.80, R1.82, R1.77 |

Also walked, for the Trust page and the "it is a platform" beat: Immigration programs and a combination's workspace (`/`, `/c/:id`, R1.84) and the Activity log (`/platform/activity-log`, R1.88).

---

## 2. Screen by screen: screenshots and fixes ranked by visible effect

### Cross-app findings (seen on most screens; fixed once, felt everywhere)
1. **Two different apps on one story (large).** Sales and platform screens use the left-menu shell with the firm's name area and Sign out; Cases and Content use a second shell with an "Acting as … · Simulated" switcher, a "Content (as Configuration author) →" link and, on Content, a "Prototype · demo workspace" pill, a Demo menu and a "Simulated people; local PostgreSQL demo database" box. On video this reads exactly as "a prototype". Fix: a demo-recording mode that hides demo chrome (`EXPERIENCE.md` §1 "Demo chrome visually separate"), and the case side under the same left-menu shell as the firm side.
2. **The header shows the firm key, not the firm (small).** "sample-firm" and "maple-route-immigration-sample-ed44c88b" sit where the firm's name and logo belong; the user shows as an email prefix ("owner.mxc5ykvr") on a new firm. Fix: firm's trading name and logo; person's name, else "Owner".
3. **"(Sample)" on every name (medium).** Rule-correct, but on video "Client A (Sample)", "Partner (Sample)", "Child 18 or over (Sample)", "Sample immigration firm" make every frame look fake. Fix: a demo seed with realistic Sample names (one "Sample data" ribbon per page instead of a suffix on each name; values stay Sample per `AGENTS.md` rule 4); a firm called e.g. "Northbridge Immigration (Sample)".
4. **"Stand-in" chips on product surfaces (small).** Documents, Review, Case check and the client questionnaire carry a "Stand-in" chip. Fix: show it only in the admin Details drawer (`EXPERIENCE.md` §5: no internal notes on the main path).
5. **Internal words on the main path (small).** "Release 7 (as Configuration author)", "Content (as Configuration author)", "(simulated)", case ids in the activity log ("case a85ee27a"), "Code s. 24(3)", "Unconfirmed: no counsel", "Sample until the immigration expert confirms (P-171)". Fix: plain words; decision numbers and ids only in Details (`PRODUCT.md` §4 last line).
6. **Very long pages (large).** The case page is about 17,500 px tall at 1440 px (notes, steps, people, documents, case check, every form with its copies, prepare, ready to file, review, submission, fees, tasks, decision, privacy, agent view). Fix: a case header with tabs or a sticky in-page index (Overview · People · Documents · Forms · Submission · Activity), Overview first (`EXPERIENCE.md` §2.2 allows one row of tabs).
7. **Two button styles fight (small).** Filled blue primary sits beside white bordered buttons of the same weight and tiny 12 px labels (Pricing, Pipeline "Move to…"). Fix: one token set for button sizes; 14 px labels.

### Screen 1: Pricing
![Pricing](investor-ready-audit-2026-12-07/s01-pricing.jpg)
1. **Plan names carry "(Sample)" and a line "Plan names and prices are Sample" (small).** Fix: in demo mode the plan names alone; keep the label in the footer.
2. **No product proof on the page (medium):** no headline value, no "what's included" list per plan, no trust strip (Canada hosting, walls between firms, audit trail). Fix: three bullets per plan from the plan table and a trust strip linking to the Trust page (§3).
3. **Half the page is empty grey (small).** Fix: FAQ and trust strip fill it; centre the block vertically.
4. **Breadcrumb "Pricing" under a header that says "Pricing" (small).** Fix: drop the breadcrumb on public pages.

### Screen 2: Sign up and email confirmed
![Sign up](investor-ready-audit-2026-12-07/s02-sign-up.jpg) ![Email confirmed](investor-ready-audit-2026-12-07/s02b-email-confirmed.jpg)
1. **The firm key is the hero of the success screen (medium).** "Keep it: you need it to sign in" plus a 40-character key. A firm should sign in by email; the key is a support detail. Fix: "Your firm is ready" with one button "Go to your firm", the key in small text.
2. **"Expat Ready" (two words) under Country (small).** Brand is "ExpatReady". Fix the string.
3. **Terms versions read "sample-2026-11-15" (small).** Fix: a real version label ("15 Nov 2026") in demo mode.
4. **Errors are good (keep):** an empty send names each field in words and keeps focus (`02b-signup-empty-error`, not committed).

### Screen 3: The new firm's first Home
![First home](investor-ready-audit-2026-12-07/s03-first-home.jpg) ![Plan and billing](investor-ready-audit-2026-12-07/s03b-plan-and-billing.jpg)
1. **The first screen is empty (large, highest visible effect).** "Nothing needs you right now" under a trial banner. Fix: a "Get your firm ready" checklist on Home for a new firm: add your logo and colour (R1.23) · invite your team (R1.20) · set your hours (R1.41) · publish your web form (R1.26) · upload your retainer template (R1.53) · import contacts (R1.35); each line links to its screen and ticks itself from data (`EXPERIENCE.md` §4 "Empty teaches the first action").
2. **Left menu shows 25+ items to a firm with nothing in it (medium).** Fix: group under Work / Settings, collapse Settings by default.
3. **Plan and billing shows a disabled "Change plan" and "Plan changes need our billing provider, which is not set up on this server" (small; a 503 in the console).** Fix: in the demo, the test-mode billing stand-in answers, or hide the line.

### Screen 4: Pipeline (and Leads)
![Pipeline](investor-ready-audit-2026-12-07/s04-pipeline.jpg)
1. **Cards show no value, no service, no next step (medium).** "Not assessed", "No values" on every column; "Open prospects by value: no values yet". Fix: the demo seed sets a value and "interested in" service per prospect and spreads them over 4 stages; the card shows service, value and days in stage.
2. **The board stops at the fourth column with no scroll cue (small).** Fix: fade or arrow at the edge, or fit columns to width.
3. **"Move to…" on every card is the loudest element (small).** Fix: show on hover/focus; the card title is the action.
4. **Leads list (not committed, `05a-leads`): the empty state is good;** with leads, "Interested in" is blank. Same seed fix.

### Screen 5: Prospect and conflict check
![Prospect](investor-ready-audit-2026-12-07/s05-prospect.jpg)
1. **The compliance story is below the fold (medium).** Conflict check, identity check and retainer card sit under Follow-ups and Notes. Fix: a "Before you take this client on" panel at the top right: Conflict check · Identity check · Retainer, each with its state (the BIC-10 task list pattern).
2. **"Value: Not set · Set value" and "Nothing has happened on this prospect yet" (small).** Seed fix as screen 4.
3. **"Convert to client" is the primary button before any retainer is signed (small).** Fix: primary follows the status (`EXPERIENCE.md` §2.5): "Prepare retainer" until signed.

### Screen 6: Retainer, sent
![Retainer sent](investor-ready-audit-2026-12-07/s06-retainer-sent.jpg)
1. **The regulator's 26 items read "1 of 26 items marked" with "Unconfirmed: no counsel" (medium).** On the starter template the moat looks weak. Fix: a demo template that marks all 26 (Sample wording), shown as a 26-line checklist with ticks; the counsel note in Details.
2. **An orange "No identity check is recorded" banner on a sent retainer (small).** Correct warning, but in the demo the seed should record one so the screen shows the happy path; the warning belongs in the "error states" scene.
3. **"Client phone: missing" pill in the check panel (small).** Seed a phone.
4. **"Version 1 · Not sent" beside version 2 (small).** Fix: hide unsent drafts under "Earlier versions".

### Screen 7: The client signs (and pays)
![Client signs](investor-ready-audit-2026-12-07/s07-client-signs.jpg)
1. **The firm's branding is absent (medium).** Plain "Sample immigration firm" text; no logo, colour or footer, although R1.23 (logo, colour) Works. Fix: the client door uses the firm's brand like the emails do (R1.47).
2. **Nothing of the agreement is shown before "Send me a code" (medium).** Fix: a summary card (firm, representative and licence, fees, number of pages) above step 1.
3. **Steps "1. Confirm it is you 2. … 3. Sign" are plain text (small).** Fix: a 3-step indicator with the current step marked (linear work, so a stepper is right here).
4. **Not walked further:** the code, consent, signing session and the pay step (`j_61` walks them; the copy has no signing vendor). The demo video should use a copy where a test-mode vendor finishes the signature.

### Screen 8: Case with people and documents
![Cases](investor-ready-audit-2026-12-07/s08-cases.jpg) ![Case people and documents](investor-ready-audit-2026-12-07/s08b-case-people-documents.jpg)
1. **Wrong-looking text on every person row (large, a trust risk on video).** Under People and filings, each person, including "Child 18 or over" whose status is Not started, reads "Recorded as submitted to IRCC on 2026-12-06 (V300000001) … Taking back a submitted application is done in the case's lifecycle (not built here)". The number is the principal's; the sentence repeats four times; "not built here" is on screen. Fix: per person, their own filing's status and number; the lifecycle note once, in Details. (Logged here as a finding for the runtime lane's owner; not verified as a bug against the data.)
2. **The case title is "C-2026-00001 SAMPLE-VV-FAMILY-1" with "Release 7 (as Configuration author)" and an amber "Readiness: Not ready · 55% (lowest: Visitor visa: Child 18 or over (Sample))" (medium).** Fix: title = family name + program ("Family visit · Visitor visa"), case number small; readiness as a ring with "3 of 4 applications submitted".
3. **"485 questions for this household · 330 answered · 0 to confirm · 0 required not answered · 43 questions of the release not asked here" (small).** Fix: one line, "All required answers in", details on hover.
4. **Notes and timeline is the first section (medium).** An empty note box is the first thing under the header. Fix: Overview first (who, what, next step, deadline), notes on their own tab.
5. **Document lines: "Not requested" chips and "Always needed for this application" on every line (small).** Fix: in the seed, request and receive most documents so the checklist shows progress; "Why" in a tooltip.
6. **Cases list (good):** clear table; give "Client" a real name and "Applications" a status mix.

### Screen 9: Client questionnaire
![Client questionnaire](investor-ready-audit-2026-12-07/s09-client-questionnaire.jpg)
1. **The client sees "Acting as Client A · Simulated", "Hand back to the Case officer (simulated)" and a toast "Now: Client A (simulated)" (medium).** Fix: demo-recording mode hides the switcher and uses the real link door (R1.101: `/link` with the client's own link; the bare `/link` says "This link does not work", correct but not filmable).
2. **No firm branding on the client's page (medium).** Same fix as screen 7.
3. **"Case SAMPLE-VV-FAMILY-1" in the intro (small).** Fix: "Your family's visitor visa application with <firm>".
4. **"87 of 87 parts done" (keep; strong).** Film one part being answered with the "Why we ask" hint, then the tick.

### Screen 10: Forms filled and submission recorded
![Submission](investor-ready-audit-2026-12-07/s10-submission.jpg)
1. **"CRITICAL:" in capitals on the Ready to file list (small).** Fix: a red "Must fix" chip and a sentence; capitals read as a log line.
2. **Forms section: per form, chips "Checked copy, not for filling" · "Facts confirmed" · "Generated" · "Validated copy uploaded back" · "Filed" and a "Not yet: IMM 5476: no fill trial is recorded for edition …" line (medium).** Strong evidence, too many words. Fix: one status per form ("Filled · read back equal · signed"), the evidence in a drawer; the "Not yet … fill trial" note in Details.
3. **Submission card (good):** application number, date, portal, UCI, prepared and reviewed by. Fix only: "No Transaction Approved page uploaded" in the seed (upload a Sample one) and "Correct a number…" as a quiet link.
4. **Fees table (keep; a moat):** "CAD 470 for this submission" with the IRCC fee list cited and the family maximum worked out. Film it.

### Also seen: Content side (the platform beat) and Activity log
![Immigration programs](investor-ready-audit-2026-12-07/s11-programs.jpg) ![Combination](investor-ready-audit-2026-12-07/s11b-combination.jpg) ![Activity log](investor-ready-audit-2026-12-07/s12-activity-log.jpg)
* Content: "Prototype · demo workspace" pill, Demo menu, "Draft · 3 changes … Review and release (76)" amber bar, "Needs you" on every card, the left-bottom "Simulated people; local PostgreSQL demo database … Not production" box, and "Waiting for the immigration expert: Choose the checklist page (No page matches)" as the combination's headline (medium). Fix: demo-recording mode; a seed where the filmed combination is fully released with nothing waiting.
* Activity log: excellent proof for the Trust page; "a staff member signed in (local stand-in)" and raw `lastSignInAt: (empty) → 2026-12-06T18:17:31.597Z` lines show (small). Fix: human wording; raw before/after in the row's drawer.
* A case-officer opening Content sees "This page is for the configuration people" (good role wall; keep).

---

## 3. Proposed "Trust" page

**Where:** Settings › Security & your data › Trust (firm side, every role can read), and a public `/trust` linked from Pricing. **Pattern:** Library list (`EXPERIENCE.md` §3): one card per promise, each with "How we prove it" and a live proof the viewer can open. **Copy rule:** every claim names its evidence; nothing claims more than `qa/CAPABILITIES.md` says.

| Card | What the page says | Live proof on the page | Status on main today |
|---|---|---|---|
| **Walls between firms** | "Your firm's records are walled at the database. A request runs inside your firm only; another firm's record answers 'not found'. Our database refuses a query with no firm set." | A "Test the wall" panel for an Owner: the count of firm-walled tables with row-level security forced, and a live cross-firm probe (on this audit's copy: the same prospect read by its own firm 200, by another firm 404; 184 of the schema's 287 tables with row-level security forced; the rest are platform-wide tables or case-side tables still on the CS-W4 list). | R1.4 Works (each query inside its firm); **R1.3 Partial: sales, platform and money tables walled and proven (check_pf12_walls 110/110); case-side database walls (CS-W4) are in progress: part 1 merged 6 Dec (#5286), the person-link tables, document keys and guard messages are open rows (CS-W4-pl, CS-W4-kd, CS-W4-m4).** The page must say so in these words: "Case files: walls switched on, final parts being proven." |
| **Hosted in Canada** | "The app, database, files, backups and logs run in AWS Canada (Central), Montréal; a backup copy in Canada (West), Calgary." | Region read from the running service (one line, read-only), and the last restore drill's date. | R1.65 Works (files in ca-central-1, firm-prefixed, encrypted, versioned); R1.14 Works (restore drill, ca-west-1 copy); **R1.1 Partial (staging green; production not yet deployed).** Say "staging today; production at launch". |
| **Audit chain nobody can edit** | "Every change is written with who, when, before and after. Each line holds the hash of the line before; a changed or removed line is detected; a daily copy is locked in Canada." | "Verify now" runs the chain verifier and shows its one line (on this audit's copy: `PASS 6 chain(s), 3738 line(s) intact, none outside a chain`, from `studio/tools/audit-chain-verify.ts`); a link to the Activity log filtered to the last day; "ExpatReady staff access" shortcut (R1.87). | R1.8 Works, R1.88 Works, R1.87 Works; **R1.97 Partial** (clauses 1-2 confirmed; the locked daily export, clause 3, not yet confirmed). |
| **Sign-in** | "Two-step sign-in for every staff member; sessions end when someone leaves the firm; our own staff are signed out after 60 minutes idle." | The firm's own setting from Security (two-step required: on), the count of active sessions, and the last 10 sign-ins from the Activity log. | R1.116 Works (staff timeout), R1.117 Works; **R1.5 Partial** (passkeys on the real pool not yet proven). |
| **Your data** (optional fifth) | "Export one person's data; legal holds stop deletion; complaints and breaches are recorded." | Links to Your data export (R1.34), and the firm's notices. | R1.34, R1.85, R1.86 Works. |

**Honesty line at the top of the page:** "This page shows what is proven today. Items marked In progress are being finished before our first customer." **Size:** large (new screen; the cross-firm probe and Verify now need two read-only endpoints). Unconfirmed: no counsel on the wording of any security claim.

---

## 4. 3-minute demo script (scene by scene)

Total 3:00. Recorded at 1440 × 900 on a demo-recording copy (demo chrome hidden, realistic Sample seed, live AI off, US$0). The voice-over is in quotes.

| Time | Scene | On screen | Voice-over |
|---|---|---|---|
| 0:00-0:15 | 1. The problem | Title card; then a stack of IRCC PDFs | "A Canadian immigration firm re-types the same family's facts into a dozen government forms. One typo, a refusal. ExpatReady runs the whole firm, and asks each fact once." |
| 0:15-0:35 | 2. A firm signs up | Pricing → Start free trial → Sign up → Email confirmed → Home with "Get your firm ready" | "A firm starts in two minutes, no card. Its records live in Canada, walled from every other firm." |
| 0:35-0:55 | 3. A lead becomes a prospect | Pipeline with seeded cards → open a prospect → conflict check "No conflict" saved | "Enquiries from the firm's web form land here. Before taking anyone on, the conflict check and identity check are recorded, as the regulator expects." |
| 0:55-1:15 | 4. Retainer out | Prepare retainer → the 26 regulator items ticked → Send | "The retainer is built from the firm's own template and checked against the regulator's 26 items. One click sends it." |
| 1:15-1:30 | 5. The client signs and pays | Client's branded link → sign → pay deposit (test mode) | "The client signs and pays the deposit through one link, branded as the firm. The money lands in trust." |
| 1:30-1:50 | 6. The case opens itself | Client appears → "Open the case" → case Overview: family of four, release pinned | "Won, the client becomes a case with the family on it, pinned to the exact rules version it was opened on." |
| 1:50-2:10 | 7. Asked once | Client questionnaire: answer one part with "Why we ask", progress bar to 87 of 87 | "The family answers once, on their phone. Every question is there because a form needs it." |
| 2:10-2:30 | 8. Forms fill themselves | Forms: IMM 5257 filled, read back equal, barcodes; fees CAD 470 with the IRCC fee list cited | "Those answers fill every IRCC form for every person, checked against IRCC's own validation, with fees worked out and cited." |
| 2:30-2:45 | 9. Submitted | Ready to file → Submission to IRCC recorded, read-only | "Reviewed by the licensed representative, filed, and recorded. Nothing changes after submission without a trace." |
| 2:45-3:00 | 10. Trust | Trust page: walls, Canada, Verify now → PASS, sign-in | "And every step is on an audit chain nobody can edit. Walls between firms are enforced in the database; here is the proof, live." |

**Do not film:** the Content side's demo chrome, any "Stand-in" chip, the case page below Submission, or a screen that says "not built here". **Fallback if a fix is not ready:** cut scene 5 to the firm's "Signed" status (R1.55) and say "the client signs by link".

---

## 5. Top 10 fixes to do first (ranked by visible effect on the demo video per day of work)

| # | Fix | Screens | Size | Suggested owner |
|---|---|---|---|---|
| 1 | **Demo-recording mode**: hide Acting as, Simulated, Prototype pill, Demo menu, "Simulated people…" box, "Stand-in" chips, "(as …)" suffixes; the client sees the real link door | 8, 9, 10, Content | medium | runtime (demo chrome is the runtime lane's, `DEMO.md`) |
| 2 | **Realistic Sample demo seed**: firm name and logo, client and family names, prospect values over four stages, services, a phone, an identity check, most documents received, a fee receipt uploaded | 3-10 | medium | runtime (`api/src/demo.ts`, sample files) |
| 3 | **Header shows the firm's name and logo and the person's name**, never the firm key or an email prefix | all firm screens | small | screens (platform shell) |
| 4 | **"Get your firm ready" checklist on a new firm's Home** | 3 | medium | screens |
| 5 | **Fix the person rows under People and filings** (each person's own status and number; drop "not built here") | 8 | small | runtime |
| 6 | **Case page Overview first** (title in words, readiness ring, next step; notes and long sections behind an in-page index or tabs) | 8, 10 | large | runtime (needs a concept: skill screen-concept) |
| 7 | **Client pages carry the firm's branding** (signing door, questionnaire) with an agreement summary before "Send me a code" | 7, 9 | medium | screens |
| 8 | **Trust page** (§3) with the honest CS-W4 line | Trust | large | screens + runtime (two read-only endpoints; concept first) |
| 9 | **Plain words pass**: "CRITICAL:" → "Must fix", "Expat Ready" → "ExpatReady", raw `lastSignInAt` lines, case ids in the activity log, terms "sample-2026-11-15" | 2, 10, Activity log | small | screens |
| 10 | **One status per form** in How each form is filed (evidence in a drawer), and the 26-item retainer checklist shown in full on a demo template | 6, 10 | medium | runtime (forms), screens (retainer) |

None of these is in an open row that this audit found; each becomes a backlog row only by the Lead's decision (P-582, `BACKLOG.md`). Fixes 1, 2 and 5 together are about 3 days and remove most of the "prototype" read on video.

---

## What was not tested
* The client's signing session, code, consent and payment (the copy has no signing or payment vendor; `j_61` covers them on CI).
* 1024 px and 400 px widths, keyboard-only paths and axe on these screens (the journeys cover them per capability); a real screen reader; an investor's unaided walk.
* Production and staging (no AWS call); the Trust page's Canada and lock claims are quoted from `qa/CAPABILITIES.md` rows R1.1, R1.14, R1.65, R1.97, not re-proved here.
* The person-row text in finding 8.1 was seen on screen; whether its data is wrong or only its wording was not traced.

**Files:** this page and 16 screenshots (JPEG, 1440 × 900, each under 130 KB) in `design/investor-ready-audit-2026-12-07/`. The walk scripts stayed on the copy (`studio/var/audit/`, git-ignored). The copy was stopped at the end.
