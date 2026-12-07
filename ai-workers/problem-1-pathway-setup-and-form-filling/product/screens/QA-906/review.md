# QA-906 review, round 1 (full): PR #5563, head f61d40870ac85b6176875addbc71b141223b2b81

Reviewer: a fresh context that did not build it (screen-review skill, REVIEW.md round 1). Base origin/main 00a09e6994.
The commits reviewed are 9253d353e2, then c6bce79e2f (a rename only, checked as 100% similar) and f61d40870a (rollback.sql now names
`20261207020000_…`. At c6bce79e2f it still deleted the old `20261206230000_…` row. That is fixed in f61d40870a, so it is not counted).
**Risky PR** (a migration and a shared port contract): every Important below has to be fixed, or resolved with a one-line reason, before Approve (REVIEW.md §5).

**3 Important, 2 Nit, 1 Pre-existing.** Verdict: **Ship after fixes** (Changes).

## Done when
* qa's `tests/qa/r1106_answers_walk.ts`: I ran it on a fresh isolated copy (rv906, port 4540, branch working tree) and got **13/13, exit 0**. A3 passes because
  the number box keeps "abc" out (typedValue ""), so A3b, the scoring check, does not run. "Fails on main (12/14)" is the builder's
  evidence. I did not rerun it, because the working tree is the builder's and no checkout was allowed.
* Pure runs (mine): check_qa906_fact_types 51/51, as1s 34/34, as1x 18/18, check_r1106_grid_words 31/31. `express-entry-grids.py --check` exits 0.
  `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0.

## What I checked, and what held
* **Safety net (scores.ts `readableBy`/`readableKnown`):** a raw language result is still readable and is converted by the grid's rows. A CLB 9 number is read. "9" as text is
  set aside, which is right. An age of 29.5 or -1 is set aside. A date of birth (an untyped string fact) is unaffected. A spouse's fact is keyed `person|fact`, and the
  fact segment is split correctly (factKey `about|fact|row`). On the Assess path, an earned 0 can no longer come from a fact the grid types.
* **Hash:** `fact_types` appears only when it is set (GridFile, `gridOf`, `writeGrid`). T1 proves that a grid without it parses without the key, and that a type changes the hash.
* **DB check against zod:** they agree on kinds, the list belonging only to single_choice, whole/min/max only on number, min ≤ max, code regex, 1-200 keys and 1-50 values.
  The DB check is looser in two places: it does not require source_ref and has no ±1,000,000 bound. That is acceptable, because the import is the only writer.
* **Server:** a PUT through the API on the copy gave: age 29 → 200 (62 ms); "29", 29.5, true, "x", 121 → 400 (25-35 ms), each at `facts.0.value`. The spouse's
  canadian_status "refugee" → 400 with words. The check runs before the transaction, so nothing is stored.
* **Sheet, 400 path** (a Playwright probe rewrote the PUT to "single", at 1440 and 1024 px): the words appear at the field (`[data-fact-error]`, role=alert),
  the select is focused, fo_assessment stays at 2 (nothing run), the stored value is unchanged, axe on the dialog finds 0 violations, and there is no sideways scroll.
  Age 130 or 29.5 → "Enter a whole number from 0 to 120, or leave it empty.", focused, aria-invalid=true.

## Findings
1. **Important (stale state shown as valid): an answer stored before this change that the grid can no longer read is still labelled "Answered."**
   `web/src/modules/front-office/assessment/run-sheet.tsx:172`. To reproduce, store age "abc" and marital status "single" (both were possible on main, where these
   were text boxes), then open Assess. The age box is **empty** and says "Answered. Asked for: Federal Skilled Worker Program.". Marital status
   shows "single" with "Answered.". Meanwhile the card lists both as Missing answers and the lines read "—". Leaving the box untouched sends nothing (only changed answers go),
   so the unreadable value stays. Fix: for a `checked` fact whose stored value fails its kind (the same rule as `wrongKind`), show the field's
   error note instead of "Answered." ("The stored answer cannot be read: answer again"), and keep that state in sight so a Run without a change is not taken as done.
   This fixes the root cause on screen. A data migration of old values is the other route.
2. **Important (duplicate code list for one fact key): marital status's Sample codes differ from the library's own list for `person.marital_status`.**
   The grid's list (`tools/express-entry-grids.py:397`) is never_married, separated, annulled. The library's list, IMM 5257's codes, is single, legally_separated,
   annulled_marriage, unknown. The checkpoint links that list to `person.marital_status` for every combination (`api/src/features/checkpoint/combination/110-marital-list.ts`).
   `answerKind` (`api/src/configurator/eligibility.door.ts:54`) now lets the grid's list override the release's library list. So in a release that has both, the
   Assess sheet stores codes that forms for the same person and key do not use, and every answer stored as "single" before this change now makes the principal's
   "with spouse" unreadable. My probe: "single" → withSpouse cannot_tell and crs.age missing. "never_married" → crs.age earned 110. The server also refuses
   "single" (T5 asserts this). The builder's Question raises the stored-answer effect but not the conflict with the library's list. Fix: build the Sample list from
   the library's codes (keep married and common_law for "with spouse"). If not, the tech lead resolves it with a one-line reason.
3. **Important (rule untested): nothing committed fails if the input check is removed.** The ruling's core is "checked at input so that an invalid answer is
   never stored". The server check (`api/src/front-office/assessment/service.ts:224-234`), the DB check `score_fact_types_ok` (migration.sql) and the sheet's
   server-error display (`run-sheet.tsx:89-96`) have no committed test. qa's walk never reaches the server (A3 passes on typedValue ""). check_qa906 T5 tests
   only the pure `wrongKind`. The builder's API and DB probes are described in the PR body but are not committed. Fix: a route test on an isolated copy
   (fo15a/fo15b's harness, or a DB part of check_qa906): PUT "abc", 29.5 and "single" → 400 at `facts.0.value` with the row count unchanged; an insert of a bad
   `fact_types` refused by the constraint; ideally the sheet's field error after a refused PUT.
4. **Nit (missing aria-invalid):** the yes/no and list `<Select>`s (`run-sheet.tsx:159`, `:161`) do not set `aria-invalid` when the server refuses them (the probe read null). The
   words are announced through role=alert and aria-describedby. Fix: `aria-invalid={bad || undefined}` on both.
5. **Nit (fallback reads another answer):** `readableKnown` (`engine/eligibility/scores.ts:212-214`) drops the person's unreadable answer, and `valueHolder` then reads the
   case's copy. Probe: the person's age "abc" with a case age of 40 → crs.age earned 50, not missing. This cannot be reached from the Assess sheet (the door builds person keys
   only), but `engine/eligibility/assess.ts` callers can. Fix: when a person's own answer is set aside, also hide the case's copy for that person.
6. **Pre-existing (input without a kind):** grid facts with no type (the language abilities) take any number. A PUT of `person.first_language.reading` = 99 → 200,
   and 0.5 scores an earned 0 (probe). The builder left these out on purpose, because they also take raw results, so the diff did not cause this. Logged below.

## Questions (left-out work, P-582: the Lead adds the row)
* Typing the language abilities (a CLB 1-12, whole, or a raw result) at input, item 6 above.
* A library-wide input check for facts that only the library types (the builder's own Question, FO-15s breaker M3).

## D1-D20 (this change only; D17/D20 simulated only)
D1 fits the ruling except item 2 · D2 the server and DB refuse wrong kinds; old values not carried over (1, 2) · D3 a second marital code list (2) · D4 n/a ·
D5 a refused PUT keeps the sheet open, nothing run · D6 n/a · D7 n/a (no AI) · D8 unchanged · D9 focus moves to the refused field · D10 plain words, codes shown
in words · D11 the stale "Answered." contradicts the card (1) · D12 unchanged look (screenshot r-400-1024) · D13 axe 0 on the dialog at 1440/1024, aria-invalid on selects (4) ·
D14 team components kept · D15 PUT 25-62 ms · D16 server/DB rule untested (3) · D17 simulated only · D18 Sample pill, sources fold-out (A1) · D19 answer → score
works · D20 simulated only.

## BIC-01-BIC-20 (EXPERIENCE.md §6)
N/A: this is a bug row on the front-office Assess sheet (FO-15s), not a case-side screen build. Accessibility and sizes are covered in D13 and the journey report.

## Retrofit and graph
No new page or route. graph `--check` shows G1/G2/G4/G5 at 0. The new check is listed in the PR body.

## Could not check
qa's walk on main (no checkout). 400 px, 200 % zoom and a full keyboard-only pass (I used keyboard focus checks only). A real screen reader. The builder's isolated runs
in flight on 4530-4535 (as1g, fo15s, cs106c, as2cs). Journey report: `journey-test-reviewer-2026-12-07.md` (8.5/10).

Verdict: Changes. Fix 1-3 (or resolve 2 with a one-line reason from the tech lead).
Reviewer: Changes f61d40870ac85b6176875addbc71b141223b2b81

## Round 2 (diff only: `git diff f61d40870a..ad1ae47038`), head ad1ae4703892e68f3ca15e2e89acb28c7413acde
**1 Important, 0 Nit, 0 Pre-existing** (new, and inside the diff). My runs on a fresh copy, rv906b on :4546 (stopped afterwards):
`check_qa906_input_browser.ts` 27/27; qa's walk 13/13 (the marital options are now the library's codes, shown in words); check_qa906_fact_types 53/53;
as1c 22/22; `express-entry-grids.py --check` exit 0.
* **Item 1, fixed (root cause on screen).** `storedReadable`/`unreadableWords` (contract.ts) apply the same rule as `wrongKind`. B1 shows the stored age "abc"
  named at its field, never "Answered.", and a Run then scores the line "—" with the age still asked for.
* **Item 2, fixed.** The grid's marital list is now the library's IMM codes (express-entry-grids.py, both grid files). T2 pins it, and AS-1c's PA reads "single" (22/22).
* **Item 3, fixed.** I1 covers the route: six wrong kinds refused 400 at the field with nothing stored, a mixed request refused whole, right answers stored. D1 covers
  the database check: seven refusals, and AS-1c's types are taken. B2 and B3 cover the sheet: refusal before sending, a server refusal shown at the field and focused,
  nothing run, axe 0. Each would fail if its rule were removed.
* **Item 4 (Nit), fixed:** both selects now carry `aria-invalid` (B3).
* **Item 5 (Nit), reason accepted:** R6b reads the person's own answer, else the filing's. An unreadable answer is no answer, and the sheet cannot reach this path.
7. **Important (unknown treated as an answer): "Unknown" marital status now counts as "not partnered" and earns points.** The new list
   (`tools/express-entry-grids.py:400`, both grid files) admits `unknown`. Before this diff it was refused at input. `withSpouse` (`engine/eligibility/scores.ts`) reads any
   code that is not married or common_law as "with spouse: no". Probe on this head: marital status "unknown" → withSpouse false, crs.age **earned 110**
   (the single applicant's points), the same as "single". "married" with no spouse given → cannot tell, line missing. An answer that says the status is
   not known is scored as a known status. That breaks the safety net the ruling keeps (missing, never an earned value) and BR-7, "Missing answers make it
   Possibly eligible" (business rule 7 on missing facts). Fix: leave `unknown` out of the grid's list (it is then refused at input in words, like any code the grid cannot read),
   or have the grid read `unknown` as an unanswered marital status (cannot tell, the fact named). Either way, add a T4 line: "unknown" is never earned.

Verdict: Block. Round 2 leaves item 7 open (REVIEW.md §6: an Important open after round 2 is a Block, and the tech lead decides). The fix is small.
Reviewer: Block ad1ae4703892e68f3ca15e2e89acb28c7413acde
