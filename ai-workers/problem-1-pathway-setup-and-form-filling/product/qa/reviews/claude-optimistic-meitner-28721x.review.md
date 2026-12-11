Verdict: Request changes
Reviewed: d63e1226377f203bc925d0b1a658bacb195af23a

Round 3 (last) of the independent review of the requirements register (R1.REQ-REG, P-998) in `product/design/requirements-register/`. Paths are relative to `ai-workers/problem-1-pathway-setup-and-form-filling/` unless they start with the register's own file names. No team requirement text is quoted here; overlaps are named by id.

## What passed

* `python3 build.py` exits 0 and leaves git clean (I deleted `__pycache__`).
* The new paraphrase rule works.
  * I replaced the AG-9-14 reason with a light rewording of its card's outcome sentence: a few words swapped, the content words kept.
  * `build.py` exited 1 and named AG-9-14: 19% of triplets and 50% of content-word pairs were shared. So the new pair rule caught it where the triplet rule would not have.
  * After `git checkout -- verdicts.py` and a rebuild, git was clean again.
* The README totals match the table `build.py` generates:
  * 212 + 15 + 49 + 6 = 282 delivered (51%);
  * 115 gap lines (21%) in 35 rows: 6 L, 14 M and 15 S;
  * 83 + 70 = 153 cut (28%);
  * 550 in all.
  * The one-page prose agrees: 212, 15, 49 and 6.
* Every markdown table has as many separator cells as header cells: the README's two tables and all the tables on the four module pages.
* I read 8 sampled verdicts against the code. Seven hold:
  * AG-7-50 (gap CLOSEOUT): the whole-case withdrawal is built, but one filing's own withdrawal is not. See the `api/src/case-close.ts` header, lines 1-8.
  * SA-1B-156 (gap VALIDITY): `api/src/case-document-flags.ts:48-55` warns only for an expiry before today and for the type's maximum age. Nothing compares against the filing date.
  * SA-1B-75: `engine/runtime/privacy.ts:33` gives under-age people no own link.
  * SA-1B-33 (by AI): AI drafting (C3.1) plus the no-AI edition comparison in `api/src/impact.ts`.
  * SA-1B-218: "cannot tell" gate results, `engine/render.ts:275` and `engine/runtime/case.ts:418`, plus CRITICAL readiness warnings, `api/src/readiness.ts:5`.
  * AG-7-45 (gap MULTIAPP): a case has one `combinationId`, `prisma/schema/cases.prisma:14`.
  * CP-1-78 (gap EMPPORTAL): no employer portal.
  * The eighth, SA-1B-262, has the wrong verdict code. See N-10.

## Earlier findings

* **I-1 / I-7 (team wording): partly fixed.**
  * `wording_check` now also fails a reason that shares 35% of its content-word pairs, and the 44 rewritten reasons read as "where on main / what mechanism". AG-9-2a, AG-9-14, AG-7-14, AG-7-90, AG-7-107 and RETAINER are now in our own words.
  * But a random sample shows that close paraphrases remain. They escape the pair rule because synonyms break the pairs. See I-9.
* **I-2 / I-8, AG-7-34: fixed.** It is now Delivered by design and names gap CLOSEOUT.
* **I-4 / I-8, CP-1-97: fixed.** It is now Delivered by design and names the AG-9-69 proposed cut.
* **I-3, I-5, I-6, N-1 to N-4: still fixed.**
* **N-5: fixed.** The README gap table has 6 header cells and 6 separator cells.
* **N-6: partly fixed.** See N-9.
  * README.md:90 now says the register names 73 checks plus 2 related ones, 75 in all. But the register's evidence names 72 checks that are in `runs.tsv`, plus R1.1's deploy run, which is not a row there.
  * `runs.tsv`'s 75 rows are those 72 checks plus 3 that no row names: `check_c314_rules`, `check_c82_filing_numbers` and `check_csd1_files_port`.
* **N-7: fixed.** The UPLOADSTATE title (verdicts.py:42) is narrowed to telling the client that a file is being checked.
* **N-8: fixed.** The SA-1B-152 typo is gone.

## Important

**I-9: Several reasons still restate their card's outcome sentence clause by clause, with synonyms.**
* The rule that applies: README.md:64 says no team text is quoted or paraphrased, and the repository is public.
* In the seed-7 sample of 20 rows, four of the eleven non-boilerplate reasons read as the card's outcome sentence reworded. Each keeps the same clauses in the same order. None says where on main the outcome lives or which check proves it.
  * SA-1B-61 (verdicts.py:81): the same three clauses as the outcome, in the same order, with the card's own distinctive phrase for the preview family.
  * SA-1B-75 (:87): the outcome's clauses, with "once" swapped for a synonym.
  * AG-7-23 (:212): see where a value came from, and the correction reaches every form. These are the outcome's own clauses.
  * CP-1-1 (:361): the requirement's three obligations, in order, with synonyms.
* Outside the sample, I scored each reason's content words against its card's title and outcome sentence. Of the reasons above 75%, these read the same way:
  * AG-7-3 (:196): the same four elements, in the same order;
  * AG-7-21 (:210);
  * AG-9-16 (:317): mirrors the card title;
  * AG-9-46 (:333);
  * SA-1B-55 (:79);
  * SA-1B-199 (:110).
* The check misses these because swapping single words breaks the shared pairs. Their pair share stays under 35%, while 60 to 100% of their content words still appear in the card's title and outcome.
* Fix:
  * Rewrite the ten reasons named above in the same style as the 44 already rewritten: the screen, route or code file, the mechanism, and the check. For example, "`api/src/...`: ..., proved by `check_...`".
  * Then add a second guard to `wording_check` and print the rows it flags. It should compare each reason's distinct content words, not the pairs, with the card's title and outcome sentence only. A reason with at least 6 content words, of which 70% or more appear there, needs a reviewer's look or a rewrite.
  * About 60 rows score 60% or more on this measure, so use it as a list to review, not a hard failure, unless the threshold is tuned.

## Nit

* **N-9: README.md:90 miscounts the checks.**
  * Fix the text to say: 75 checks run, of which 72 are named by the register and 3 are related; R1.1's deploy run is the one piece of non-check evidence.
  * The current text says the register names 73, plus 2 related.
* **N-10: SA-1B-262 (verdicts.py:147) is "AI", but its only capability is C4.5.**
  * The header of `api/src/document-supplies.ts` (lines 1-2) describes C4.5 as a person's step with no AI.
  * Change the code to "D". Or, if the AI read is meant, add C6.5 to the row, as SA-1B-154 does.
  * Then re-run `build.py`: one line moves from "by AI" to "Delivered", and the README prose (15 by AI) needs updating.
