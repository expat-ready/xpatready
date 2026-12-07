# IR-6: the case page, Overview first (concept, DRAFT for the Lead)

Row: **IR-6**, investor-ready fix 6 (`design/investor-ready-audit-2026-12-07.md` §5 on draft #5503; screens 8 and 10). Asked by Lead 44 through the founder desk on 7 Dec (second track). Design only: no app code. Written in a cloud screens lane from `origin/main` **4c63099bf67eb26fbdacd53d887d2563356cdb1b** at **7 Dec 06:38 IST**. Board: `design/board.html`. Challenge: `challenge.md`. No IR-6 row is in `BACKLOG*.md` on main yet (the Lead's records). Sample data only.

## 1. Job and journey
**Job:** a case officer opening a case sees in five seconds whose case it is, what it is for, how ready it is, what to do next and by when, and reaches any long section in one click, without scrolling a page about 17,500 px tall at 1440 px (audit cross-app finding 6).
**Persona:** case officer (also Case manager, Owner). Case-side screen: `EXPERIENCE.md` §6 applies.
**Walk by screens (1440 px, isolated copy, demo seed; the build's browser test replays it):**
* **S1** Cases list → open the family case → lands on the case page, **Overview** at the top: title "Client A family · Visitor visa" (Sample), case number small beside it; readiness ring "3 of 4 applications ready" with the lowest named; **Next step** one line with its one button; **Deadline** with its date and what it is.
* **S2** the sticky in-page index below the header: Overview · People · Documents · Forms · Review · Submission · Fees · Tasks · Notes · Agent view. Click **Documents** → the page scrolls to Documents, the index marks it current, focus moves to its heading; the address gains `#documents`.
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
* **BR-1 Title in words.** "<client's name> family · <combination name>" when the case has more than one person, else "<client's name> · <combination name>"; the case number small and muted beside it (`data-case-number-h` kept); the firm's own reference, when given, replaces the client part (A24-2, `caseWords`). Never the case key ("SAMPLE-VV-FAMILY-1") as the title.
* **BR-2 Readiness from the server only.** The ring draws the server's `case_figure` and the count of filings by state from `/prepare`; nothing is computed on the page (B143, BR-19). "How this is worked out" opens the existing explanation. Loading: a grey ring skeleton; error: "Readiness could not be read" + Retry, never 0 %.
* **BR-3 One next step, one button.** Overview shows the step the case calls for (today's client-card rule) as one primary button named for the action (BIC-11); no step → "Nothing waits on you".
* **BR-4 Deadline first.** The nearest of the current stage's deadline and the open government steps' due dates, with what it is; overdue in orange with words (EXPERIENCE §1 item 11), never colour alone; none → "No deadline set".
* **BR-5 Nothing lost, nothing hidden.** Every panel on today's page stays on the page, in the DOM, with its ids and `data-*` hooks (24 browser tests read them); the index only reorders and links. One row of index at most (EXPERIENCE §2.2).
* **BR-6 Index follows the reader.** The current section is marked (`aria-current="location"`); the URL hash is the section's; a hash on load scrolls there (keeps `#agent-view`, K13).
* **BR-7 Notes summarised, not first.** Overview shows the note count and the latest date; the note box lives in the Notes section.
* **BR-8 People line, not rows.** Overview names the people by role in one line ("Client A, Partner, 2 children"); the person rows and their filings stay in People and filings, which this row does not change (IR-5's).

## 4. Layout (EXPERIENCE §3 **Workspace**: header with path + status + next action)
Header row: title (BR-1), status pill, At-risk mark, release pill (unchanged). **Overview** card in a 3-column grid at 1440 (ring · next step · deadline), one line under it: people (BR-8), notes (BR-7), the client questionnaire card's state. Then the sticky index (top 0, below the frame's bar). Then the sections in index order: People and filings, Earlier facts, Documents (with item channels), Eligibility, Forms, Review (findings), Submission, Fees, Tasks, Decision, Stages and government steps, Notes and timeline, People who answer, Agent view. States: loading (skeletons per card), error per card with Retry, closed case (Decision line in Overview), long names wrap.

## 4b. Best in class (P-352)
* **Clio matter dashboard** ([help.clio.com, "Matter's Dashboard"](https://help.clio.com/hc/en-us/articles/16681289917595)): an overview of financials, work in progress, basic matter details, timeline and contacts at the top of the matter. Copy: the overview first. Beat: ours names the one next step and the deadline, not only figures.
* **Salesforce record page highlights panel** (Trailhead, "Customize the User Interface"): up to seven key fields and a few actions pinned above the related tabs. Copy: a short pinned summary with at most one primary action. Beat: no tabs that hide sections from search and print.
* **GOV.UK task list** ([design-system.service.gov.uk, task list](https://design-system.service.gov.uk/components/task-list)): statuses in words per task. Copy: words beside the ring, never colour alone (BIC-10, BIC-19).
Effort saved: today the next step is in a side card and the deadline is three panels down; Overview puts both above the fold, and the index replaces long scrolling with one click.

## 4c. Scorecard (EXPERIENCE §6)
BIC-01 to BIC-07, BIC-09, BIC-12, BIC-13, BIC-15 to BIC-17: N/A (no question, document value, principal change, check view, input, channel, signing or review is changed; those panels are moved unchanged). BIC-08 Partly: the people line + People section, unchanged cards (IR-5 fixes the rows). BIC-10: the index lists sections, not steps; no numbers. BIC-11: one primary button in Overview. BIC-14: tooltips on the ring and deadline. BIC-18: every Overview card draws loading, empty and error. BIC-19: Overview has one heading per card, one primary button. BIC-20: keyboard path S6, headings in order, 1024 px and 200 % zoom.

## 5. Copy
"Overview", "Next step", "Deadline", "No deadline set", "Nothing waits on you", "Readiness could not be read", "3 of 4 applications ready" (from the server's states), "On this page" (the index's label).

## 6. Contract and tests
No new endpoint in the first build. Test: new `tests/check_ir6_case_overview_browser.ts`: BR-1 to BR-8 pass and fail; S1-S6; axe-core at 1024 and 1440; the existing browser tests that read the header still pass (BR-5).

## 6b. Capability or scaffolding
Needed for the demo: Overview, index, reorder, notes summary. **Not built:** tabs (Question 1), per-person filing text (IR-5), demo-recording mode and seed names (audit fixes 1 and 2), the forms' one-status line (fix 10).

## 7. Questions (at most three, recommendation first)
1. **Index or tabs:** a **sticky in-page index** (recommended: every section stays in the page, so 24 browser tests, find-in-page and `#agent-view` keep working; one row, EXPERIENCE §2.2), or one row of tabs that shows one section at a time?
2. **Program name in the title:** read it from the **case list's existing `combination` field** (recommended: no API change, case page files only), or add `combination` to the case read (an API row outside this touch list)?
3. **Order after Overview:** **the audit's order** (People, Documents, Forms, Review, Submission, Fees, Tasks, then Notes and Agent view; recommended), or keep today's order with Notes moved down only?

## 8. Build PR touch list (case page files only) and overlap
* `web/src/runtime/cases.tsx` (`CasePage` only: header and section order); new `web/src/runtime/case-overview.tsx` (Overview cards); new `web/src/runtime/case-index.tsx` (the sticky index); `web/src/runtime/readiness-figure.tsx` (export the case figure read for the ring, no rule change); new `tests/check_ir6_case_overview_browser.ts`; card row `web/src/runtime/MODULE.rows/IR-6.md`.
* **Not touched:** `web/src/runtime/filing-changes.tsx` (People and filings, the person rows: IR-5), any `api/**`, `prisma/**`, `deploy/**`, identity, billing.
* **Overlap:** IR-5 (person rows under People and filings) lives in `filing-changes.tsx` and its API, none of which is in this list. Open draft #5518 (QA-896) edits `cases.tsx` in `CaseList` only (2 lines at line 177); the build asks for the baton or waits for #5518 to merge (P-526b).

## 9. Definition of ready
Acceptance test named (§6); Questions 1-3 answered; the challenge's Blockers and Majors answered in `challenge.md`; an IR-6 row in `BACKLOG.md` (the Lead's).
