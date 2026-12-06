# Break report: R1.106 fix (QA-899 to QA-902: the Assessment panel's score lines, grid names, missing answers, totals)

Breaker (did not build it) · target `b36ee2e320222e5d15cd993fa137f0a76bcf1afd` (diff `origin/main..b36ee2e320`) · 6 Dec 2026.
Isolated copy `brk106` on :4492 (PLATFORM_IDENTITY=local; started 18:54 UTC from 0948022127, which differs from b36ee2e320
only in `tools/express-entry-grids.py`; no app code). Express Entry loaded through the routes by `tests/runtime/setup_express_entry.ts`
(the qa walk `tests/qa/r1106_screens_walk.ts`: 34/34). Live AI off, US$0. The copy was stopped afterwards (database removed).
Note: while I worked, the branch moved to 82bb5dfef4 (7e7af414e7 adds the quote to score lines). This report is about b36ee2e320 only.
Scope: the fix as described (labels, fact_words, door `words`/`complete`, the panel's words, sources fold-out, rule quotes, totals).
Codes: QA-899 (score lines keyed, not worded), QA-900 (score lines without source/quote), QA-901 (missing answers keyed),
QA-902 (a "0" total under all-blank lines), P-170 (cite page, quote and date), BR-4 (a missing point is "—", never 0).

**1 Major, 4 Minor.**

## Findings

1. **Major: QA-900 only half fixed: a score line's source has no quote (P-170).**
   Did: partial answers (single, age 30, bachelors, first language CLB 9) → Run → opened "Sources of the points" by keyboard.
   Expected (QA-900): each line names page, section, quote and date as stored (the grid files hold a quote on every factor).
   Actual: 36 source lines, none with a quote, e.g. "Age (Sample wording): https://www.canada.ca/…/crs-criteria.html §A. Core/human
   capital factors › Age, 2026-12-05". Cause: `engine/eligibility/scores.ts:65` `sourceWords` writes `url §section, date` only, and the
   panel prints that string (`assessment-panel.tsx:178`). Rule lines do show quotes (that part held).
   Evidence: scratchpad shot `brk-partial-1440-sources.png`; check output "any source with quote mark: false".
   (Addressed after the target by 7e7af414e7, not checked here.)
2. **Minor: an unbroken grid label pushes the whole page sideways (400 px and 1024 px).**
   Did: a stored run whose grid `words` is a 200-character label with no spaces ("Comprehensive_Ranking_System_…"). The import allows that:
   `said("label", 200)` needs no space (proved: a 200-character "aaa…" factor label was accepted, 201).
   Expected: the name wraps, no sideways scroll. Actual: sideways scroll 1 024 px at 400 px wide, 920 px at 1024 px; the `<p>` is 1 348 px wide.
   Cause: `assessment-panel.tsx:170` `<p className="text-xs font-medium">Score: {name}</p>` has no `[overflow-wrap:anywhere]`
   (the line cells and the source list have it). Same line at 82bb5dfef4:174. Needs an author and a second person to approve such a label, so Minor.
3. **Minor: a run stored before this change now reads "N so far" when it was complete.**
   Did: copied a fully answered single-applicant run (CRS 378, FSW 72, `complete: true`) with `complete` and `words` removed (the shape of every
   run stored before this change). Expected: "378" and "72", as main showed. Actual: "378 so far", "72 so far".
   Cause: `web/…/assessment/contract.ts:64`: with no `complete`, any `points: null` line counts as waiting, but a not-counted spouse line
   (`scores.ts:189`, state `not_counted`) also has `points: null`. Understates, never invents a total.
4. **Minor: the database checks are weaker than the import.** As the owner role: `score_factor.label` of a zero-width space or two
   no-break spaces is accepted (`btrim` trims only plain spaces: migration.sql:16); a fact_words value of a zero-width space and a key no
   factor reads (`{"person.shoe":"x"}`) are accepted (migration.sql:28). The import refuses all of these. The app roles cannot write at all
   (xr_app, xr_data: "permission denied"); `xr_staff_bypass` (the approve path) can.
5. **Minor: fact_words cannot word a worked-out fact's inputs.** The import's "facts the grid reads" (`library-score-grids.ts:168-175`)
   does not expand derived facts, but the door asks for a derived fact's inputs and reference (`eligibility.door.ts:63`). If a release
   works `person.age_years` out from a date of birth, words for the date of birth are refused at import, so a missing date of birth falls
   back to its library meaning or its key. Not seen on Express Entry (age is asked directly there); found by reading the code.

## What held
* **Hostile labels and fact_words through the API** (30 tries on a copy of the FSW file): refused with a plain reason: a label of 201
  characters, empty, spaces only, zero-width only, Hangul fillers only, combining marks only, NUL, number, null; fact_words `{}`, 201
  entries, an array, an upper-case key, `__proto__`, `constructor`, a key not read (`person.shoe_size`), `grid.with_spouse`,
  `grid.lowest_clb.…`, a value of 501 characters, invisible-only, a number. Accepted and safe: HTML/script (shown as text, no `<img>`,
  no dialog), right-to-left override (stripped), newline and tab, Hindi/Arabic/Chinese, 150 emoji; `person.marital_status` and a
  second-language skill read through `grid.lowest_clb` are correctly counted as read.
* **Straight into the database:** xr_app and xr_data are refused on both tables. As the owner, the checks refuse a blank or 201-character label,
  fact_words `[]`, `{}`, `"str"`, JSON `null`, a non-string value, an upper-case key, spaces-only words and 201 entries.
* **Hash and releases:** a grid imported without the new keys and approved by a second person reads back with neither key; file, stored and
  read-back hashes are equal (72e79c1a2fd2). The fact_words key order does not change the hash. The stored Express Entry CRS grid reads back to its stored hash.
* **Totals (QA-902):** nothing answered: "—" and "—"; partial answers: "349 so far" and "57 so far"; married with nothing else: CRS "—"
  (age waits on "with spouse"), FSW "12 so far"; fully answered single: "378" and "72", `complete: true`, nothing missing. Never an earned 0.
* **Missing answers in words (QA-901):** every item worded; a partnered principal with no spouse answers asks "Whether the spouse or partner comes
  to Canada…"; spouse items carry "(Spouse or partner)".
* **Words on lines and grids (QA-899)** on lead and prospect; a stored run without `words` falls back to the key and renders.
* **Layout and access:** 400, 1024 and 1440 px and 200 % zoom (720 px at 2×) with the real labels: no sideways scroll; axe-core serious or critical: none;
  "Sources of the points" reached by Tab and opened by Enter; no page errors.
* Builder's checks: `check_r1106_grid_words.ts` 29/29, `check_as1c_express_entry_cited.ts` 22/22.

Not counted as findings: a not-counted spouse line shows "—" like a waiting one (the port's line carries no state; this was already so before this change).
