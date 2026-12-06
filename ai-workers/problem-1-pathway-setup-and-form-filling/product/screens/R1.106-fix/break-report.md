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

## Round 2 (target `1b48308d3ce98e625a62687f01434e9c69e0c4a5`, diff from b36ee2e320, 6 Dec 2026)
Copy `brk106b` :4494 (local identity), Express Entry via the routes; qa walk 34/34, builder's checks 31/31, 22/22; hostile sources in a copied
stored run (owner; runs are write-once); copy stopped. The branch moved to 19e26a1ede (19:08 UTC) mid-check; I ran 1b48308d3c. **0 Major, 3 Minor.**

Round 1 findings, re-checked:
* **Major 1 (QA-900, quote): fixed.** Each cited line shows section, date read and the quote, under one "Source: <page>" heading per page
  (CRS: 23 quotes for 23 cited lines; walk S2 passes). The builder's check proves an earned line carries its band's own quote.
* **Minor 2 (long grid name): fixed** (`[overflow-wrap:anywhere]` on the `Score:` line). **Minor 3: fixed** as chosen ("—" only when no line
  has points, else the stored total); trade-off, not a finding: an old run that really waited shows its points without "so far", as main did.
* **Minor 4: mostly fixed (R2-3).** As owner: ZWSP, 2 NBSP, Hangul/Braille fillers, U+180E, BOM+ZWJ, U+2060, U+2063, U+3000, U+00AD, U+FE0F, empty: refused. Minor 5: not changed, by reason.

New findings:
* **R2-1 Minor: a section of 201 to 300 characters is cut at 200, and a cut through an emoji stops every run of the program (500).**
  Did: grid file with a 261-character section (emoji at characters 199-200): the import accepts it (`said("section", 300)`, no problem).
  Through the door it comes out 200 long ending in a lone `\ud83d` (`eligibility.door.ts:77` portSource, `section.slice(0, 200)`). On the copy,
  with the release's crs.age section set to that text: `POST …/assessment/run` 500 (Prisma P2007; psql: "Unicode low surrogate must
  follow a high surrogate"). Without an emoji the section is shortened silently (the citation is no longer as stored, P-170 cite page, quote, date).
  Needs an approved grid with such a section; no real section exceeds 154. 19e26a1ede drops a citation the port refuses (not checked).
* **R2-2 Minor: a Sample line, or a line from an older run, sits under the previous page's heading.** Lines with no URL form one group with no
  heading (`assessment-panel.tsx:171` key ""), placed where the first such line falls. In the hostile run "Level of education: Sample"
  and an old-style line sat right under "Source: https://www.canada.ca/x" (8 px gap). The Sample pill still says Sample; no real line is Sample today.
* **R2-3 Minor: the database still accepts some words that are not words.** As owner on 1b48308: a lone combining acute U+0301, a lone
  enclosing circle U+20DD, a tag space U+E0020 and U+FFFC are accepted as a label and as a fact_words value; the import refuses all four
  (HIDDEN: \p{Mn}, \p{Me}, \p{C}, U+FFFC). 19e26a1ede adds U+0300-U+036F and U+061C only (by reading). Writers: bypass/owner only.

What held (round 2):
* **Hostile sources on screen** (1440, 1024, 400 px, 200 % zoom as 720 px at 2x): a 2 000-character unbroken quote, a 200-character unbroken section,
  a 490-character URL, Arabic, Hindi and Chinese sections and quotes: no sideways scroll, all wrap; axe-core serious or critical: none; no page error.
  `<img onerror>` in a quote is text. A `javascript:` URL (database edit; the import takes only https) is neutralised by React. A right-to-left
  override is stripped by the import (`said`); only a database edit gets one on screen.
* **Keyboard:** the fold-out opens with Enter at every width. **Older runs:** a line without `source` shows its stored short words.
* **Won event:** `service.ts:144` copies only the four contract fields (`WonScoreLine` is strict): a run's new fields cannot fail a win (read only).
  Real data: every CRS and FSW factor and band is cited, so each grid shows one page heading.

Verdict: Approve 1b48308d3ce98e625a62687f01434e9c69e0c4a5
