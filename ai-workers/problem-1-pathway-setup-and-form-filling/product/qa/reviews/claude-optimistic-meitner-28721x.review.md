Verdict: Request changes
Reviewed: 39b7f1216e5869c4a4a5fcf7452181c68debf969

Round 2 of the independent review of the requirements register (R1.REQ-REG, P-998) in `product/design/requirements-register/`. Paths are relative to `ai-workers/problem-1-pathway-setup-and-form-filling/` unless they start with the register's own file names. No team requirement text is quoted here; overlaps are named by id.

## What passed

* `python3 build.py` exits 0 and leaves git clean (I deleted `__pycache__`).
* The wording check works on exact copies. I replaced the AG-7-2 reason with its card's outcome sentence: `build.py` failed with exit 1 and named AG-7-2 (100% of triplets shared). It writes nothing on failure. After `git checkout -- verdicts.py` and a re-run, git was clean again.
* The team text is found for all 550 ids, so no line skips the check.
* The README totals match the generated counts table:
  * 214 + 15 + 47 + 6 = 282 delivered (51%);
  * 115 gap lines (21%) in 35 rows: 6 L, 14 M and 15 S;
  * 83 + 70 = 153 cut (28%);
  * 550 in all.
* `runs.tsv` has 75 rows: 74 exit 0, and `check_pf4_identity` exit 1, marked as unable to start. That matches the README claim. Every Delivered or held row now carries a run result. `check_pf4_identity` backs only AG-7-42, which is held on R1.5, as the README says.
* The module pages' tables all have matching header and separator cell counts.
* Ten verdicts were read against the code, and all hold:
  * CP-1-18: the limit is in `api/src/platform/client-identity/sign-in.ts:13`.
  * CP-1-22: `web/src/modules/portal/home-page.tsx:36`.
  * AG-7-94: `countBack` in `api/src/platform/calendar/working-days.ts`.
  * SA-1B-111: loops and unreachable questions are caught in `engine/validate.ts:303-312`.
  * AG-7-52 (by design): `client-money/invoices/bill-to.ts`.
  * AG-9-55 and AG-9-21: the client sees the received words, and staff see the checking words (`api/src/case-checklist.ts:45-46`).
  * Gaps CP-1-39, AG-7-67 and AG-7-44: no checking words for the client, no form-only override, and no task after a change of representative.

## Round 1 findings

* **I-1 (team wording): partly fixed.** The round-1 examples were rewritten, and `build.py` now refuses exact copies. But many reasons still restate their card's outcome clause by clause, with synonyms. See I-7.
* **I-2: fixed for AG-7-49.** It is now gap CLOSEOUT, which matches the `api/src/case-close.ts` header (lines 6-8). AG-7-34 is only partly fixed: the clause was dropped, but the verdict is still Delivered. See I-8.
* **I-3: fixed.** AG-7-115 is now gap QUESTBACK, and "submit" is gone from CP-1-109.
* **I-4: partly fixed.** AG-9-69's cut reason now states the real cost, and that cost matches `api/src/platform/files/scan/guardduty-scan.ts:9-19`: UNSUPPORTED → ERROR, held with an alert. But CP-1-97 is still Delivered while its prompt is a proposed cut. See I-8.
* **I-5: fixed.** SA-1B-194 is now Delivered, with the application-date ages cited. That matches `engine/runtime/case-checklist.ts:148-151`. The AGEDATE row is gone.
* **I-6: fixed.** 75 checks were run and 74 pass. One small wording point remains (N-6).
* **N-1: fixed.** C4.4 now names `prototype/contracts/history.ts`, outside the studio folder.
* **N-2: fixed.** The line numbers were dropped.
* **N-3: fixed on the module pages, but not in the README gap table.** See N-5.
* **N-4: fixed.** The SA-1B-52 reason no longer names a family maximum.

## Important

**I-7: Many reasons are still close paraphrases of the team's outcome sentence or card title.**
* The founder's rule, as the README restates it at line 64, says no requirement text is quoted or paraphrased.
* The check in `build.py` (`wording_check`) only catches shared exact word triplets (30%) and 5-word runs. A reason that condenses the card with swapped words passes. Many reasons sit just under the line: 13 of them are between 25% and 29%.
* I sampled 20 reasons that round 1 did not touch, side by side with their cards. These read as the card's outcome sentence condensed or lightly reworded, not as what works on main and where:
  * AG-9-2a (verdicts.py:309): near word for word, with only the ending changed;
  * AG-9-14 (:315);
  * AG-7-14 (:205);
  * AG-7-90 (:248);
  * AG-7-107 (:256);
  * AG-7-118 (:263): it keeps the card title's sequence of four items;
  * SA-1B-212 (:117): it keeps the card's quoted phrase;
  * SA-1B-263 (:148);
  * SA-1B-266 (:133);
  * CP-1-12 (:365);
  * CP-1-57 (:375);
  * AG-7-2 (:195): a clause-by-clause paraphrase of the outcome.
* Gap titles do the same. RETAINER (:29) follows AG-7-105's outcome clause by clause.
* A stop-word-free count finds 38 reasons in which 40% or more of the content-word pairs also appear in the card. Several are among the cases above: AG-9-14, AG-7-108, AG-7-46, SA-1B-195, SA-1B-212, AG-7-84, AG-7-90 and AG-7-114.
* Fix:
  * Rewrite these reasons, and the others the count above flags, to say what main does and where: the screen, the route or code path, and what the named check proves. Do not restate the outcome.
  * Strengthen `wording_check` so it also catches paraphrase, for example by dropping stop words before comparing word pairs and failing at about 40%. This catches AG-9-2a, AG-7-14 and the other cases above.

**I-8: Two lines are Delivered although part of the line is not on main. That is a wrong verdict under the register's own definition.**
* The README defines Delivered as working on main as the line asks (README.md:19 and the Method, item 3).
* AG-7-34 (verdicts.py:221) says the self-closing part is gap CLOSEOUT. Round 1 asked for Delivered by design.
* CP-1-97 (verdicts.py:386) says its password prompt follows AG-9-69, which is a proposed cut. Round 1 asked for a cut, or for Delivered by design that names the cut.
* Fix: change both verdict codes from "D" to "BD" and keep the reasons. If the founder rejects the AG-9-69 cut, CP-1-97 moves to Gap with it. Re-run `build.py`. The counts move by two, from Delivered to by design, so the README one-pager numbers need updating too.

## Nit

* **N-5: The README gap table still has 6 header cells but only 5 separator cells**, so GitHub shows it as plain text. See README.md:129-130, which `build.py:191` writes. Add one more separator cell.
* **N-6: The README overstates which checks the register names.** README.md:90 says "every check the register names (75 …)". The register names 72 checks, plus the R1.1 deploy run. `runs.tsv` also holds three checks that no row names: `check_c314_rules` (C3.14 is in `evidence.py` but no verdict uses it), `check_c82_filing_numbers` and `check_csd1_files_port`. Say that 75 were run, 72 of them named by the register.
* **N-7: The UPLOADSTATE gap title (verdicts.py:42) claims more is missing than really is.**
  * An infected file already shows the client a plain upload-again message on the link. See `api/src/case-checklist.ts:46` and `:185`.
  * The register itself counts AG-9-21, "the line reopens", as Delivered.
  * What is actually missing is the checking words for the client.
  * Narrow the title to that gap.
* **N-8: A typo in SA-1B-152 (verdicts.py:159): "a a client's".**
