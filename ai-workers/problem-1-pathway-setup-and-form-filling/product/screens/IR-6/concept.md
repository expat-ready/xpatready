# IR-6: the case page, Overview first (concept, DRAFT for the Lead)

Row: **IR-6**, investor-ready fix 6 (`design/investor-ready-audit-2026-12-07.md` §5 on draft #5503; screens 8 and 10). Asked by Lead 44 through the founder desk on 7 Dec (second track). Design only: no app code. Written in a cloud screens lane from `origin/main` **4c63099bf67eb26fbdacd53d887d2563356cdb1b** at **7 Dec 06:38 IST**. Board: `design/board.html`. Challenge: `challenge.md`. No IR-6 row is in `BACKLOG*.md` on main yet (the Lead's records). Sample data only.

## 1. Job and journey
**Job:** a case officer opening a case sees in five seconds whose case it is, what it is for, how ready it is, what to do next and by when, and reaches any long section in one click, without scrolling a page about 17,500 px tall at 1440 px (audit cross-app finding 6).
**Persona:** case officer (also Case manager, Owner). Case-side screen: `EXPERIENCE.md` §6 applies.
**Walk by screens (1440 px, isolated copy, demo seed; the build's browser test replays it):**
* **S1** Cases list → open the family case → lands on the case page, **Overview** at the top: title "Client A family · Visitor visa" (Sample), case number small beside it; readiness ring with the server's lowest figure and "1 submitted · 2 ready · 1 not ready" under it; **Next step** one line with its one button; **Deadline** with its date and what it is.
* **S2** the sticky in-page index below the header: Overview · People · Documents · Forms · Review · Submission and fees · Steps · Notes. Click **Documents** → the page scrolls to Documents, the index marks it current, focus moves to its heading; the address gains `#documents`.
* **S3** Reload with `#forms` → opens at Forms. Back → the previous section.
* **S4** Overview's **Next step** button (e.g. "Ready to file") → lands on that section, as today's "Next:" links do.
* **S5** Notes: the empty note box is no longer the first thing on the page; Notes sits behind its index entry, and Overview shows "2 notes · latest 6 Dec" (or "No notes yet").
* **S6** 1024 px: the index becomes one horizontal scrolling row with no sideways page scroll; keyboard: Tab reaches the index right after the header, Enter jumps, Shift+Tab returns.

## 2. Ten layers (STANDARDS §2)
| Layer | On main | New |
|---|---|---|
| Masters, links | case, people, filings, stages, government steps | none |
| Rules | readiness figure is the server's (`readiness-figure.tsx`, "never works it out here"); next step from `clientCardState` (`client-card.ts`); stage deadline (`stages.tsx`); due dates (`milestones.tsx`) | none: Overview only re-shows these |
| Contract | `GET /runtime/cases/:id/questionnaire`, `/prepare`, `/reviews`, stages, notes; the case list row carries `combination` | none in the first build (Question 2) |
| Screen | `CasePage` in `web/src/runtime/cases.tsx`: header, then 17 panels in one column, notes first | Overview block, sticky index, panels reordered, notes moved below |
| AI assist | none | none (live AI off) |
| Governance | unchanged | none |
The team's case screen (`code/ERv2-frontend@<newest>`) is not in this cloud clone: **Unverified**.

## 3. Business rules (each a pass and a fail in the build's browser test)
* **BR-1 Title in words (challenge B1, minor "family").** Always "<client's name> family · <combination name>" when the case has more than one person and the client is a person, else "<client's name> · <combination name>"; the case number small and muted beside it, then the firm's own reference small (both inside the heading, `data-case-number-h` and `data-case-own-reference` kept). The reference never replaces the title (the demo case's reference is "SAMPLE-VV-FAMILY-1", `api/src/sample-validated.ts:35`). The frame's breadcrumb keeps `caseWords` (the case reference or number) as today, so its test is unchanged (challenge m4). The combination name comes from one new `combination` field on the case read (`api/src/runtime.ts:444`; challenge M1), on the Lead's yes to Question 2; otherwise from the case list (the workaround).
* **BR-2 Readiness from the server only (challenge M2).** The ring draws the server's `case_figure` (the lowest filing's figure, naming it); under it, the filings counted by the server's own states as text ("1 submitted · 2 ready · 1 not ready"); no percentage is worked out on the page (B143, BR-19). "How this is worked out" opens the existing explanation. Every filing submitted (`case_figure` null): "All applications submitted" and no ring. Loading: a grey ring skeleton; error: "Readiness could not be read" + Retry, never 0 %.
* **BR-3 One next step, one button, one "Next" (challenge M3, M4).** The Overview's Next step replaces the client card's "Next:" line (the card keeps its hand-off and its state words, so there is never a second "Next"); it reads, in this order: a decision recorded → "Case closed: <decision>"; an overdue or due government step → "Record <step>" (links to Stages and government steps); then the client-card states (`client-card.ts`), each with its target section: client answers → hand-off; to confirm → Agent view; prepare → Forms; in review → Review; approved → Ready to file; submitted → "Waiting for IRCC" with the next government step. "Nothing to do on this case now" only when none applies (challenge M3: the rule is the case's, not the viewer's). One primary button (BIC-11). The Overview's Next step carries `data-client-card-next` and the `data-client-card=<state>` values (moved, not dropped, BR-5); the tests that pin the card's text or code are updated in the build PR (§8).
* **BR-4 Deadline first (challenge minor).** The nearest of the current stage's deadline and the open government steps' due dates, picked by the server's own days-left values, with what it is; overdue in orange with words (EXPERIENCE §1 item 11), never colour alone; none → "No deadline set".
* **BR-5 Nothing lost, nothing hidden.** Every panel on today's page stays on the page, in the DOM, with its ids and `data-*` hooks (24 browser tests read them); the index only reorders and links. One row of index at most (EXPERIENCE §2.2).
* **BR-6 Index follows the reader (challenge M5, M6).** The index sits just below the frame's 56 px bar (not at top 0); the case page's jump offset grows by the index's height through a CSS variable set only on the case page (the global `scroll-padding-top: 4.5rem` in `styles/index.css` reads it, so no other page changes), so a jumped-to heading is never under either bar (WCAG 2.4.11). The current section is marked (`aria-current="location"`); the URL hash is the section's; a hash on load scrolls there once every panel above it has drawn (not only the case read), so later panels never push it away (keeps `#agent-view`, K13).
* **BR-7 Notes summarised, not first (challenge M7).** Overview shows the note count and the latest date; the note box lives in the Notes section. Notes and government steps need the staff sign-in: without it Overview says "Sign in to see notes" and "Sign in to see due dates", never "No notes yet" or "No deadline set".
* **BR-8 People line, not rows.** Overview names the people by role in one line ("Client A, Partner, 2 children"); the person rows and their filings stay in People and filings, which this row does not change (IR-5's).

## 4. Layout (EXPERIENCE §3 **Workspace**: header with path + status + next action)
Header row: title (BR-1), status pill, At-risk mark, release pill (unchanged). **Overview** card in a 3-column grid at 1440 (ring · next step · deadline), one line under it: people (BR-8), notes (BR-7), the client questionnaire card's state. Then the sticky index (just below the frame's bar, BR-6), at most 8 links (screen laws, challenge minor): Overview · People · Documents · Forms · Review · Submission and fees · Steps · Notes, with Tasks and the Agent view reached from Overview and the end of the page. Then the sections in index order: People and filings, Earlier facts, Documents (with item channels), Eligibility, Forms, Review (findings), Submission and fees (one anchor: fees live in `submission.tsx`), Tasks, Decision, Stages and government steps, Notes and timeline, People who answer, Agent view. At 375 px the index is one scrolling row and the Overview cards stack (challenge minor). States: loading (skeletons per card), error per card with Retry, closed case (Decision line in Overview), long names wrap.

## 4b. Best in class (P-352)
* **Clio matter dashboard** ([help.clio.com, "Matter's Dashboard"](https://help.clio.com/hc/en-us/articles/16681289917595)): an overview of financials, work in progress, basic matter details, timeline and contacts at the top of the matter. Copy: the overview first. Beat: ours names the one next step and the deadline, not only figures.
* **Salesforce record page highlights panel** (Trailhead, "Customize the User Interface"): up to seven key fields and a few actions pinned above the related tabs. Copy: a short pinned summary with at most one primary action. Beat: no tabs that hide sections from search and print.
* **GOV.UK task list** ([design-system.service.gov.uk, task list](https://design-system.service.gov.uk/components/task-list)): statuses in words per task. Copy: words beside the ring, never colour alone (BIC-10, BIC-19).
Effort saved: today the next step is in a side card and the deadline is three panels down; Overview puts both above the fold, and the index replaces long scrolling with one click.

## 4c. Scorecard (EXPERIENCE §6)
BIC-01 to BIC-07, BIC-09, BIC-12, BIC-13, BIC-15 to BIC-17: N/A (no question, document value, principal change, check view, input, channel, signing or review is changed; those panels are moved unchanged). BIC-08 Partly: the people line + People section, unchanged cards (IR-5 fixes the rows). BIC-10: the index lists sections, not steps; no numbers. BIC-11: one primary button in Overview. BIC-14: tooltips on the ring and deadline. BIC-18: every Overview card draws loading, empty and error. BIC-19: Overview has one heading per card, one primary button. BIC-20: keyboard path S6, headings in order, 1024 px and 200 % zoom.

## 5. Copy
"Overview", "Next step", "Deadline", "No deadline set", "Nothing to do on this case now", "Readiness could not be read", "All applications submitted", "Lowest: <filing> · 1 submitted · 2 ready · 1 not ready" (counts by the server's states), "On this page" (the index's label).

## 6. Contract and tests
On the Lead's yes to Question 2, one field added to the case read: `combination` (the combination's label) beside `combination_id` (`api/src/runtime.ts:444`, challenge M1); no new endpoint. Test: new `tests/check_ir6_case_overview_browser.ts`: BR-1 to BR-8 pass and fail; S1-S6; axe-core at 375, 1024 and 1440; the existing browser tests that read the header still pass (BR-5).

## 6b. Capability or scaffolding
Needed for the demo: Overview, index, reorder, notes summary. **Not built:** tabs (Question 1), per-person filing text (IR-5), demo-recording mode and seed names (audit fixes 1 and 2), the forms' one-status line (fix 10).

## 7. Questions (at most three, recommendation first)
Changes after the fresh challenge (`challenge.md`, "Build after these changes"): B1 and M1-M7 taken as marked above; the challenger's three questions are these three.
1. **Title:** **always client and program, the firm's reference small beside the number** (recommended, challenge B1: otherwise the demo shows "SAMPLE-VV-FAMILY-1"), or the reference as the title when one is given?
2. **Program name:** **one `combination` field added to the case read** (recommended: a one-line API change in `api/src/runtime.ts`, outside "case page files only", so it needs your yes), or the page searching the case list by case number (no API change, a workaround)?
3. **Readiness:** **the server's lowest figure in the ring, with counts by state as text** (recommended, challenge M2), or a new server count for the ring (an API row)?
Index rather than tabs is kept (the challenger agrees: the Agent view already holds the page's one row of tabs, EXPERIENCE §2.2).

## 8. Build PR touch list (case page files only) and overlap
* `web/src/runtime/cases.tsx` (`CasePage` only: header, client card's "Next:" line and section order); new `web/src/runtime/case-overview.tsx` (Overview cards and the next-step rule); new `web/src/runtime/case-index.tsx` (the sticky index); `web/src/runtime/readiness-figure.tsx` (export the case figure read for the ring, no rule change); `web/src/runtime/questionnaire.tsx` (`CaseInfo` gains `combination`); `web/src/styles/index.css` (the jump offset reads a CSS variable, default 4.5rem, BR-6); new `tests/check_ir6_case_overview_browser.ts`; updated `tests/check_bk4c.ts`, `tests/check_bk4a.ts`, `tests/check_qa427_client_card_browser.cjs` and `tests/check_qa445_every_part_browser.cjs` (the card's "Next:" pins and hooks, M4); card row `web/src/runtime/MODULE.rows/IR-6.md`.
* Outside the case page, only with the Lead's yes to Question 2: `api/src/runtime.ts` (one `combination` field on the case read) and its card row `api/src/MODULE.cases.rows/IR-6.md`.
* **Not touched:** `web/src/runtime/filing-changes.tsx` (People and filings, the person rows: IR-5), any other `api/**`, `prisma/**`, `deploy/**`, identity, billing.
* **Overlap:** IR-5 (person rows under People and filings) lives in `filing-changes.tsx` and its API, none of which is in this list. Open draft #5518 (QA-896) edits `cases.tsx` in `CaseList` only (2 lines at line 177); the build asks for the baton or waits for #5518 to merge (P-526b).

## 9. Definition of ready
Acceptance test named (§6); Questions 1-3 answered; the challenge's Blockers and Majors answered in `challenge.md`; an IR-6 row in `BACKLOG.md` (the Lead's).
