Stacked on #4993

Depends-On: #4993

**What and why.** R1.106 AS-1c parts 2-4 (Lead 32's brief, 6 Dec): Express Entry's Federal Skilled Worker gates and the FSW and CRS grids with the IELTS→CLB tables. Every value is cited from canada.ca with URL, section, quote and date (AGENTS rule 4, P-170), on one combination released as assessment only. Data only: no engine or app code changes (AS-1x, #4993, gave the grid language). Part 1, the below-67 rule, merged in #4946.
* **The read** (`screens/AS-1c/sources-2026-12-05.md`). Four pages, read through the session's web-fetch tool on 5 Dec: FSW, CRS criteria, language test results and ECA points.
  * The first read gave every number and the short labels word for word. It condensed long labels.
  * A second read asked only for those labels, one quote each. A label over the tool's 125-character limit is cited by its exact opening words and " …".
  * The 4 Dec short quotes (the same page versions) keep their date.
  * A third read on 6 Dec (review round 1) gave the column headers that state the skill-transferability conditions, the CRS maxima and the spouse's CLB 4. A band's quote now joins its header and row ("header / row").
  * Lead 18's ruling on #4946 was a browser read on the Mac for word-for-word quotes. That read has not happened. Lead 32's brief asks for the values cited now. Question 1 below asks whether this read stands or the Mac read replaces it.
* **The files**:
  * `samples/score-grids/express-entry-fsw.json`: FIXED_PASS_MARK 67 of 100, 9 factors, the adaptability cap group of 10 across the principal and the spouse.
  * `samples/score-grids/express-entry-crs.json`: DRAW_RANKING, the core factors with "with spouse" columns (`grid.with_spouse`), and the spouse factors. Skill transferability is three SUM factors of at most 50 each, under a cap group of 100. Second language has its cap group (24, or 22 with a spouse). Additional points have a cap group of 600.
  * Both grids carry 28 IELTS General Training rows, CLB 4 to 10.
  * `samples/express-entry/federal-skilled-worker.json`: the 6 FSW gates (language CLB 7 in all four, 1 year of skilled work, TEER 0 to 3, credential or ECA, funds, admissible), each with its quote, plus their facts (wording Sample).
  * All three files are written by `tools/express-entry-grids.py` from the read rows. `--check` is part of check_as1c (C5).
* **Nothing in the grids is Sample.**
  * Rows with no number on the page have no band, because a band not met earns 0 (AS-1s). These are FSW's "Below CLB level 7 | Not eligible to apply" (the language gate holds that rule) and the "none" tier of high-wage experience.
  * Not in the grid: the high-wage job offer table, because the page does not say how its 100 fits the factor's 140/150 (Question 2).
  * The CRS grid's maximum, 1270, is the sum of the three maxima its quote states (570 + 100 + 600), checked by C2; the page states no overall maximum. Fact keys, codes and wording are Sample (the team's keys are not known).
* **Release** (`tests/runtime/setup_express_entry.ts`):
  * The program "Express Entry" under Permanent residence, then AS-2d1's `loadStream`. Its category "Federal Skilled Worker Program" is combination `retail.permanent_residence.express_entry.federal_skilled_worker_program`, the key the configurator gives it; BACKLOG's `individual.economic.express_entry` is programs.json's Sample key, not in the six. Then the facts with their gates, the cited gates, and the source register.
  * Before the submit, both grids are imported by the author and approved by a second person. Then signed, and released by a third person.
  * `loadStream` gains two options, `parentKey` and `beforeSubmit`. With neither, nothing changes: as2d1 56/56, as2d2 65/65, j_107 23/23.
* **j_106** loads the combination in its setup, as j_107 loads the streams. Its assertions are unchanged.

**Plan.** (1) Read the four pages. (2) Generator and files. (3) The loader. (4) check_as1c C1-C6. (5) j_106 setup. (6) Reviewer (Opus, fresh context; breaker no: data, per the row).

Done when: tests/journeys/j_106.ts W1-W4 pass on a fresh isolated copy twice, and check_as1c_express_entry_cited.ts passes with a pass and a fail for each rule: C1 every grid, factor, band, cap group, language row and gate cited word for word under its page (or Sample); C2 each value in its own quote, including every number a band's condition compares and a grid's maximum; C3 three worked profiles, computed by hand from the cited tables and written in the test with the page rows, give FSW 70, 78, 32 and CRS 469, 390, 711; C4 education missing gives Possibly eligible with education named; C5 the files are the generator's and the hash is order-free; C6 on an isolated copy, listAssessable() returns the combination, and two loads give one release with the files' hashes. pr-suites and ci green; the reviewer approves. Stop after 3 tries on any one step, then a "Question for the tech lead" comment.

**Checks and results (cloud runtime lane, Linux, US$0, live AI off; isolated copies only, never :4400).**
* check_as1c_express_entry_cited: 25/25 on an isolated copy (:4437; 22 pure: part 1's R1-R7 and C1-C5; then C6 on the database), exit 0, before and after round 1's fixes.
* j_106 on two fresh copies (:4476): 10/11 both times, exit 1. Run twice before round 1's fixes and twice after.
* After Copilot's findings (6d79b1ced6): check_as1c 26/26 on a fresh copy (:4437; the new C6 fail case: an older stored grid stops the load with the door's refusal, never skipped), 22/22 pure; j_106 10/11 twice on fresh copies (W0-W4 pass; W5 is CS-106c's); typecheck no new errors; count-any 413; generator --check 0.
* Copilot's review on #5296, answered: stale grid fixed (hash, not key); the 10-year window, the primary occupation, the Canadian credential and the job-offer funds exemption now quoted (fourth read, 6 Dec, in `sources-2026-12-05.md`); the work gate reads a yes/no minimum-experience fact (paid; 1 year continuous or 1,560 hours; part-time adding up; 30 hours a week at most), years stay a score input; grid-only facts and the taxonomy are Questions 6 and 7.
  * W0, W1 (both lines), W2, W3 and W4 pass.
  * W5 waits on CS-106c, another row (baseline 4/10).
* Regression, each exit 0:
  * check_as2d1 56/56, check_as2d2 65/65, check_as1g 67/67, check_as1x 22/22, check_as1m 52/52, check_as1s 34/34.
  * check_as2a 74/74 on its own fresh copy. Run after the others on a shared copy it gave 69/73, because it needs the Visitor visa release a fresh copy has.
  * j_107 23/23.
* `typecheck.mjs`: no new type errors (api 15 known, web 0).
* `graph.mjs --check` exit 0; `count-any.mjs` 413 = base; migration slots PASS (AS-1x's migration; this PR adds none).
* Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (#5273 is qa's re-walk naming this gap), qa/BUGS.md and main's code for express-entry grids, `express_entry.fsw`, `express_entry.crs` and setup_express_entry: none.
* Docs read: none (no new library API).
* Mutation: C1+C2's fail line catches each of a condition's threshold moved (certificate CLB 5 to 6), a band moved to another row (age 37 to 38), a grid maximum not stated, one point more on a band, a changed word, another page, a row with no source, a language row's lowest score and a gate's number. C3's fail line catches one answer changed (age 36: FSW 69, CRS 431) and the shared cap of 10.
* Explainer: none (no screen change). On the demo: nothing new at :4400 until Reset loads it; the release is made by the loader on a copy (FO-15s and CS-106c show it).
* Review: round 1 (Opus screen-reviewer, fresh context, 9b27373750) Changes, 2 Important + 2 Nits, in `screens/AS-1c/review-parts-2-4.md`. All four are fixed in the next commit (named in round 2):
  * Important 1: band conditions were uncited and untested. The column headers are now quoted; C2 checks every condition number; the reviewer's two mutations are fail cases.
  * Important 2: the CRS maximum was cited without its numbers. Its quote is now the three maxima, and C2 adds them up.
  * Nit: the stale "Sample" words in the sources file are fixed.
  * Nit: the port is now 4437, in the runtime range.
* Card unchanged: no module's entry points, tables or tests change (samples, a test loader and a check).

**Questions for the tech lead.**
1. The read: the web-fetch tool's read (numbers exact, labels word for word or by their exact opening words) cites every row now. **Recommendation:** keep it, and let the Mac's browser read, when it happens, confirm or correct `sources-2026-12-05.md`. The generator rewrites the files in one run.
2. CRS high-wage job offer (100, 70, 50, 0) and "either Canadian work experience ... or a high-wage job offer, but not both": the page does not say how the offer's 100 fits the factor's 140/150. **Recommendation:** leave it out of the grid until a page says it; ask the immigration expert when booked (P-541).
3. A person with no second-language test: the grid language makes a factor wait until all its facts are answered, so second-language lines wait for an answer. Today the consultant enters CLB 4 or less, which gives 0 points. **Recommendation:** a small AS-1x follow-up, "a factor may be not applicable", in its own row.

4. (the reviewer's) A raw IELTS result below CLB 4's lowest score has no conversion row, so the line waits and the outcome stays Possibly eligible. **Recommendation:** fold it into Question 3's follow-up ("below the table" is a known answer, 0 points).
5. (the reviewer's) The French factor asks for a separate English CLB fact even when the first-language facts hold it (AG-3-4: never ask twice). **Recommendation:** a grid input for a named language's lowest CLB, in the same follow-up row.
6. (Copilot's) Grid-only score inputs (education level, the high-wage tier, the years, the CRS yes/no inputs) are not provisioned as library facts: the only door, "Add the fact this rule needs" (rule-facts), needs a gate that reads the fact, so `requiredFacts()` lists them with no label, type or choices. **Recommendation:** a small follow-up row, "the grid import proposes the facts its factors read" (one LibraryChange per missing fact, the same second person), then the release check asserts their wording, type and choices.
7. (Copilot's) Taxonomy: this setup makes "Express Entry" a program under Permanent residence with the Federal Skilled Worker Program as its category; TAXONOMY.md case 8 has "Express Entry" as one category under Economic immigration (Profile → Permanent residence application as route sub-categories) and stream differences as conditions. **Recommendation:** a follow-up row moves it to `individual.economic.express_entry.pr_application` with FSW as conditions (j_106 W1 and check_as1c C6 follow the key from the file), or the tech lead records that the program-level node stands for Release 1.

R1.106 stays open: W5 needs CS-106c, so this PR carries no "Completes:" line.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSbA9r6uyTneMQRf9j
