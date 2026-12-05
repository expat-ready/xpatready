# FO-15s: the Assessment panel on a lead or prospect, and the badge (concept addendum to FO-4 r2)

Row: BACKLOG `FO-15s` (R1.106 and R1.107's screen part). Addendum to FO-4's concept r2 (lead and prospect workspace, board);
no board of its own, so the tech lead approves after an independent challenge (P-223 (4)). Draft by the screens lane, 5 Dec.

## 1. Job and journey
A consultant on a lead or prospect picks the programs to assess, answers the facts the programs ask (principal and spouse),
runs, and reads one result card per program with its reasons, missing facts, rules, scores and the no-guarantee disclaimer;
a senior consultant overrides with a reason or marks it reviewed. On the board and the list the person sees only the badge.
Persona: RCIC or case officer at a small firm. Sources: AG-3-20, -21, -27, -32, -33, -34, -36; P-577.

## 2. Layers (what exists, what is new)
* API (exists, FO-15b #4932): `GET/PUT people/:pid/assessment/facts`, `GET assessable`, `POST run`, `POST :aid/override`,
  `POST :aid/review`, `GET history` (current flag per program, `badge`), `GET badge`. Keys `agent/assessment:view|run|override|review`.
* Data: the port's result (outcome, reasons, missing_facts, rules with sources, `scores[]` grids, disclaimer, rules_version).
* New: `web/src/modules/front-office/assessment/` (contract, panel, run sheet, card, override sheet, badge); one panel line on
  the lead page and on the prospect page; one badge line on the board card and on the pipeline List row.
* Knock-on (named for the tech lead): the board and the List read cards from `GET prospects`, which carries no person id.
  The badge needs it: **one additive field `assessmentBadge` on `GET prospects` rows** (the word, worked out once for the list,
  only for a reader with the view key; challenge B1 replaced the first draft's `personId`, which meant a request per card),
  and `current` on `GET history` (challenge M1).

## 3. Business rules
* BR-1 Programs come only from `assessable` (the door's released list); an assessment-only release says "Assessment only". (AG-3-1)
* BR-2 The facts form is the union of `requiredFacts` of the chosen programs, one field per role and key, grouped Principal,
  then Spouse; prefilled from the stored answers (merged records included, marked "from a merged record"). Empty is a gap,
  never a zero (AG-3-2, -3). Field kind from `value_type`: yes_no → Yes/No/Not answered; number → number; single_choice →
  its allowed values; anything else → text.
* BR-3 Run saves the answered facts, then runs the chosen programs in one call. A program already run needs a reason
  (the server's 400 names `reason`; shown at the Reason field). (AG-3-28, BR-12)
* BR-4 One card per program (its current run): outcome word, reasons, missing facts as links that reopen the form with
  that field focused, rules met/not met with the official page and date or "Sample", the score grids (factor, points,
  maximum; "—" where points are missing, never 0; the total), the program name and version, "Assessed <date>" and
  "Out of date: a newer release exists" when the server says so. (AG-3-20, -21)
* BR-5 The disclaimer is inside every card, has no close control, and cannot be hidden; Sample wording shows "Sample". (AG-3-27, -32)
* BR-6 Override (key override only): outcome and a required reason, optional note; the card shows the consultant's word and
  the engine's beside it ("engine: Qualifies"); a later run does not carry it. No key → no button. (AG-3-33)
* BR-7 Mark reviewed (key review only): optional note; the card shows "Reviewed by <name>, <date>". (AG-3-34)
* BR-8 History lists every run newest first with program, outcome, run type, reason and who; "Show older" pages. (AG-3-40)
* BR-9 Badge: the server's roll-up word only (Qualifies, Can't tell yet, Does not qualify, Not assessed: P-236's words) on the lead and
  prospect header, the board card and the List row; never a number or a next action. (AG-3-36)
* BR-10 No `view` key → no panel and no badge (no request). No `run` key → results read-only with one line why.

## 4. Layout (pattern Workspace, FO-4 r2 §4)
A section "Assessment" in the main column, after Identity check: header line with the badge and **Assess** (primary);
then the cards, then "History (n)". Assess opens the app's right Panel: programs as checkboxes; the facts form below
(fieldsets Principal / Spouse); Reason (only when a chosen program was run before); footer Cancel / Run. Override and Mark
reviewed open the same right Panel. Tokens and components: `Panel`, `Notice`, `Pill`, `Table`, `Field` (no new library).
States: loading; door unavailable ("Assessment is not available right now"); no programs ("No program is released for
assessment yet"); not assessed ("Not assessed yet. Choose Assess to check this person against a program."); results.

## 4b. Best in class
Tax interviews (TurboTax, Wealthsimple Tax): answer once, reused across forms; jump from a "missing" line to the exact field.
Bank onboarding: one clear next step. Kept: facts entered once for all chosen programs, missing → field link, one primary
button. Beaten: the badge never carries a score, so no one reads a number as a promise.

## 5. Copy
Outcome words (P-236, `contracts/case-check-words.ts`; CI's B148 sweep on #5263 caught the first draft's older words): Qualifies / Can't tell yet / Does not qualify. Missing link: "Answer: <fact wording>". Run with no
program: "Choose at least one program." Override reason refused: the server's words at the field. Read-only line:
"Running an assessment needs a role that may run assessments: ask your firm's Owner or Admin."

## 6. Contract and tests (`tests/check_fo15s_assessment_browser.ts`, isolated copy, real routes)
Data: Demo › Reset to the six + the five provincial streams (j_107's loader): real cited rules, **no score grids are
released yet** (AS-1c). The score table is walked on the fake at the HTTP edge: the history answer for one card is the
port fake's result plus a Sample grid (labelled Sample), served by Playwright's route (scaffolding, P-33; replaced by the
real FSW/CRS grids when AS-1c lands; Question 1).
* J1 pass: choose two programs, fill the facts, Run → two cards, rules with page and date, disclaimer in each, no close.
  fail: Run with no program chosen → "Choose at least one program.", nothing run.
* J2 pass: leave a fact empty → Can't tell yet, the fact named; its link focuses its field. fail: the link is absent when answered.
* J3 pass: override with a reason → consultant's word and the engine's. fail: no reason → refused at the field, nothing stored.
* J4 pass: Owner sees Override and Mark reviewed. fail: a Case Officer (run/view only) sees neither.
* J5 pass: the board card and List row show the badge word. fail: no digit in the badge, no score on the card.
* J6 scores (fake edge): table with factor/points/maximum, "—" for a missing point, the total. fail: never "0" for missing.
* J7 re-run without a reason → refused at Reason; with one → a RERUN row in History with its reason.
* Keyboard-only J1, axe-core (WCAG 2.2 AA) clean, no sideways scroll at 375, 1024, 1440.

## 6b. Capability or scaffolding
All elements are capability (needed for R1.106/R1.107's proof) except the scores walk's route stand-in (scaffolding until AS-1c).

## 7. Questions (for the tech lead, recommendation first)
1. FSW's gap to pass: the port's `GridScore` has no pass mark, so the screen cannot show the gap without inventing 67.
   Recommend: show the total only now; add `pass_mark` (cited) to `GridScore` in AS-1s/AS-1c and the gap line then.
2. The badge on the Leads list too? The row says "the board card and the list"; read as the pipeline's List. Recommend: yes,
   pipeline List now; Leads list in a follow-up if wanted (needs `personId` there too).
3. `personId` on `GET prospects` rows (above): recommend yes, additive, in this PR.

Definition of ready: acceptance test named (`check_fo15s_assessment_browser.ts`); row text above; decisions P-577 answered.
