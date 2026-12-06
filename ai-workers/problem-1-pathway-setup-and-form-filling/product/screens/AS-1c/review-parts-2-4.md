# AS-1c parts 2-4: review round 1 (diff `origin/claude/runtime-as1x..9b27373750`)

2 Important, 2 Nit, 0 Pre-existing

Reviewer: a fresh reviewer context (did not build this). Scope: only `git diff origin/claude/runtime-as1x..HEAD` (stacked on
#4993, AS-1x), per root `REVIEW.md`. Not a risky PR: no money, permissions, schema, migration or CI. Data PR. The main
job, per the BACKLOG row: check the citations.

## What was run (cloud copy, 6 Dec 2026, head 9b27373750ca2672402d2db3f891132e6401b3ad)
* `check_as1c_express_entry_cited.ts`, the pure part: 22/22. With C6 on an isolated copy (:4437, runtime range): 25/25.
* `j_106.ts` on a fresh isolated copy (:4438, `PLATFORM_IDENTITY=local`): 10/11. Setup, W0-W4 pass. W5 fails because it
  waits on CS-106c (the case stores the scores), as the PR says. Both copies were stopped and removed.
* Mutations, run on the generator and restored with `git checkout`:
  * One point more in the CRS file: caught by C1+C2 and C5.
  * Age 40's two columns swapped in the generator: caught by C1 (the quote changes).
  * CRS age band "37" moved to read age 38: **not caught**.
  * Certificate-of-qualification threshold moved from CLB 5 to 6: **not caught** (Important 1).
* Engine and app code: none in the diff (`git diff --stat` on `engine/`, `api/src/`: empty), so P-319 (no program key in
  engine code) holds. AGENTS rule 5 (no personal names): none found in the added lines.
* Journey score: **not scored.** The diff changes no screen and no route. Its user-facing effect is the release that
  j_106's W1-W4 already walk (10/11 above). The score belongs to the screen rows that show it (FO-15s, CS-106c).

## Citations, checked row by row against `sources-2026-12-05.md`
Every band's points and the column it takes match the quoted row:
* **FSW:**
  * Language per ability: 6/5/4 at CLB 9+/8/7. Second language: 4 at CLB 5+ in all four abilities.
  * Education, from the ECA page: 25, 23, 23 (professional), 22, 21, 19, 15, 5.
  * Experience: 9, 11, 13, 15. Age: 12 for 18-35, then `47 − a` for 36-46 (11 down to 1), and 0 at 47+.
  * Arranged employment: 10 on a yes.
  * Adaptability: the principal's 5/10/5/5 and the spouse's 5/5/5, sharing one cap group of 10. The excess comes off the
    spouse's line, as C3 shows.
  * Gates: CLB 7, 1 year, TEER 0-3, ECA, funds, admissible.
* **CRS:**
  * Age: both columns, all 20 rows. Education: 0/28/84/91/112/119/126/140 and 0/30/90/98/120/128/135/150. The
    professional degree sits on the master's row in the core, the spouse and the transferability tables.
  * First language: 0/6/8/16/22/29/32 and 0/6/9/17/23/31/34. Second language: 0/1/3/6, capped at 24, or 22 with a spouse.
  * Canadian work: 0/35/46/56/63/70 and 0/40/53/64/72/80. High-wage: 20/40/70.
  * Spouse: education 0/2/6/7/8/9/10/10, language 0/1/3/5, Canadian work 0/5/7/8/9/10.
  * Skill transferability: three SUM factors of at most 50 each, under a cap of 100. Additional points: 15, 25/50, 15/30
    and 600, under a cap of 600.
  * The core maxima add up: 110+150+160+150 = 570, and 100+140+150+140+40 = 570.
* **IELTS rows:** CLB 4-10 in the page's column order (Speaking, Listening, Reading, Writing). Each upper bound is the next
  level's lowest score minus 0.5, which the sources file says is worked out.
* **Truncated labels (" …"):** acceptable as an interim measure. The sources file says so, and so do the generator header
  and PR Question 1. Each truncated label is still matched against the sources file, and its numbers are whole cells.
  Lead 18's browser read stays open (Question 1).

**C3 recomputed by hand from the sources rows (profile PB, married, spouse counted):**
* FSW:
  * Language 5×4 = 20, second language 4, bachelor's 21, 2 years 11, age 33 gives 12, arranged employment 0.
  * Adaptability: principal 10 (past work) plus spouse 5 (CLB 7 ≥ 4) = 15, capped at 10.
  * Total: 20+4+21+11+12+10 = **78**.
* CRS, with-spouse column:
  * Core: age 80, education 112, first language 22×4 = 88, second language 1×4 = 4 (cap 22), Canadian work 35,
    high-wage 0.
  * Spouse: education 7, language 3×4 = 12, Canadian work 0.
  * Transferability: education 13 (CLB 8) + 13 (1 year in Canada) = 26; foreign work 13 + 13 = 26.
  * Total: 80+112+88+4+35+7+12+26+26 = **390**.
* PA (70 / 469) and PC (32 / 711, with the additional 615 capped at 600) also check by hand. All three match the test.

## Findings
1. **Important: band conditions are not cited, and no test checks them** (bug class: uncited value, test proves nothing).
   * **The gap in the data.** Skill transferability's column conditions come from table column headers. The 5 Dec read
     did not quote those headers. The conditions are:
     * CLB 7-8 versus 9+;
     * 1 versus 2+ years of Canadian work;
     * the certificate of qualification's CLB 5-6 versus 7+.
   * **Where they appear.** `sources-2026-12-05.md:47` gives them only as a paraphrase in brackets ("with CLB 7+/9+, and
     with 1 or 2+ years …"). Line 49 gives the certificate's CLB 5/7 not at all. They are quoted nowhere: only the
     condensed 4 Dec text has them.
   * **Same for the spouse.** The adaptability "CLB 4 in all 4 abilities" condition is, by the sources file's own words,
     "Sample wording".
   * **Where they are used.** All of these are thresholds the bands compare on:
     * `express-entry-grids.py:228-237`, `:243-246` and `:253-254`;
     * `:128`.
     Each band still carries a cited `source_ref` whose quote holds only the points.
   * **The test gap.** C2 (`check_as1c_express_entry_cited.ts:158`) checks the points against the quote, never the
     condition. Moving the certificate threshold to CLB 6, or the CRS age-37 band onto age 38, leaves 22/22 green. The
     values are right today (I checked each against the 4 Dec text). The gap is that the PR's "every value cited word for
     word" claim (AGENTS rule 4, P-170) is not true for these numbers, and nothing guards them when Question 1's read
     regenerates the files.
   * **Fix:**
     * Read the column headers (each under 125 characters) into `sources-2026-12-05.md` and cite them in those bands with
       the file's " / " form. If they cannot be read now, label those bands' conditions Sample in the sources file and the
       PR body.
     * Add a C2 line: every number in a band's `when` appears in its quote. Use the label for ranges such as "2-3 years"
       or "CLB 5 or 6", with the worked-out upper bounds, like the IELTS rule, listed once.
2. **Important: the CRS maximum of 1270 is shipped as cited, but the page does not state it** (bug class: Sample value
   presented as cited).
   * **The facts.**
     * `express-entry-grids.py:274` says "worked out here: Sample". Line 275 nevertheless gives the grid
       `source_ref` quote "Comprehensive Ranking System (CRS) criteria" (the page title), with no number in it.
     * The engine shows the figure to users: "ranking total N of 1270" (`scores.ts`, `words`). The JSON file says nowhere
       that 1270 is worked out.
     * C5's `CRSF.maximum === 570 + 100 + 600` (`check_as1c…ts:276`) compares against a literal, not the quotes.
     * C2 checks a grid's pass mark against its quote but not its maximum (`:144-145`).
   * **Fix:** quote the parts. The 4 Dec read has "Without a spouse or common-law partner: Maximum 570 points total"
     (`sources-2026-12-04.md`, §2). Copy it into the 5 Dec file under its date and cite it with "Maximum of 100 points"
     and "Additional points | Maximum 600 points" as the grid's " / " quote. Then make C2 check that the grid maximum
     equals the sum of the numbers quoted. Alternatively, label the grid's source Sample. Either way the shipped file and
     the generator comment must agree.
3. **Nit: `sources-2026-12-05.md:20` contradicts the grid** (bug class: stale wording). The file says "the grid's 0 is
   Sample" for "Below CLB level 7". The grid has no band there (the generator at `:86` and the PR body say a band not met
   earns 0). Fix: "no band (a band not met earns 0); the language gate holds the rule".
4. **Nit: the run lines use ports outside the runtime range** (bug class: wrong port). `setup_express_entry.ts:11,47` and
   `check_as1c_express_entry_cited.ts:21` use 4441, which is in the screens range. `WAY-OF-WORKING.md:18` gives runtime
   4430-4439. Fix: use a 443x port.

## Questions for the tech lead (left-out work, P-582)
* **Raw language scores below CLB 4.** The IELTS rows start at CLB 4, so a raw IELTS score under CLB 4's minimum (for
  example reading 3.0) has no conversion row. Its line reads "missing" with the fact named, even though the fact was
  answered, and the outcome stays Possibly eligible. CRS's "Less than CLB 4 | 0" band can then be reached only with a CLB
  number. This is close to Question 3 (a factor that does not apply) and could go in the same follow-up row.
* **The French factor asks a fact twice.** It reads its own `person.english_lowest_clb`, even when the first-language
  facts are already English CLBs (AG-3-4: never ask twice). A `grid.lowest_clb.<english prefix>` input would remove that.
  This is a design question, not a finding.
* **Question 1** (the fetch-tool read versus Lead 18's browser read) and **Question 2** (the high-wage job offer) in the
  PR body: I agree with both recommendations.

Reviewer: Changes 9b27373750ca2672402d2db3f891132e6401b3ad
Verdict: Changes 9b27373750ca2672402d2db3f891132e6401b3ad

## Round 2 (diff-only, 9b27373750..ed88cc4205)

0 Important, 1 Nit, 0 Pre-existing

Scope: only `git diff 9b27373750..ed88cc4205`, per root `REVIEW.md` §6.

**What was run (head ed88cc42055e6e732187c3f54f2cde3f2fd647b9):**
* check_as1c, the pure part: 22/22. With C6 on a fresh isolated copy (:4437): 25/25. The copy was stopped and removed.
* Fresh mutations on the generator, restored afterwards:
  * Certificate CLB 7+ moved to 8+: caught.
  * FSW "2-3 years" widened to 2-4: caught.
  * Skill-transferability education CLB 7 lowered to 6: caught.
  * Spouse-language CLB 4 raised to 5: **not caught** (Nit 2.1).
* My round-1 mutations (certificate CLB 5 to 6, age 37 to 38) and a CRS maximum of 1200 are now fail cases in the test.

**Round-1 findings:**
1. **Important 1: fixed, at the root cause.**
   * The third read (6 Dec) quotes the column headers that state the conditions. Each quote is in `sources-2026-12-05.md`
     under its page, and C1 matches every one:
     * CLB 7 (one or more under 9) and CLB 9;
     * education or foreign work plus 1 year, or 2 years or more, of Canadian work;
     * certificate CLB 5 (one or more under 7) and CLB 7;
     * the spouse's "CLB 4 level or higher in all 4 …".
   * The bands now cite "header / row", dated 2026-12-06.
   * Labels over the limit are cited by their exact opening words and " …", flagged as in round 1.
   * C2 now checks every number a band's condition compares (`check_as1c…ts:173`).
2. **Important 2: fixed.**
   * The CRS grid's quote is now the three stated maxima: 570, 100 and 600, all present in the third-read bullet.
   * C2 accepts a grid maximum only when it is a number in its quote or the sum of its "Maximum N points"
     (`check_as1c…ts:157-159`).
   * The generator comment and the sources file now agree with the shipped file.
3. **Nit 3: fixed** (`sources-2026-12-05.md:23`).
4. **Nit 4: fixed** (port 4437 in `setup_express_entry.ts:11,47` and the test header).
5. **My two questions:** now Questions 4 and 5 in the PR body.

**New in this diff:**
* **2.1 Nit: the condition check accepts a number found anywhere in the quote, including the points cell** (bug class: test
  proves less than claimed).
  * Example: the spouse-language band's quote holds "… in all 4 … / … language level | 5".
  * So moving its condition from CLB 4 to CLB 5 stays green, because "5" is its points cell.
  * `has()` also accepts the words "one" to "ten" anywhere. This band, for example, reads "either English or French"
    and "one or more under".
  * The data is right (checked against the quotes). This is a narrower guard than C2's comment says.
  * Fix (optional): match a condition's numbers against the header part and the row's label cell only, not the points
    cells.

Reviewer: Approve ed88cc42055e6e732187c3f54f2cde3f2fd647b9
Verdict: Approve ed88cc42055e6e732187c3f54f2cde3f2fd647b9

## Round 3 (diff-only, 99de846631..9baf7e2458)

0 Important, 0 Nit, 0 Pre-existing

**Process note (REVIEW.md §6, P-293).** This is a push after round 2's Approve, so it is round 3. It counts only with the
tech lead's written `Lead allows round 3:` line on the PR. Without that line, a fresh reviewer's
`Fresh reviewer: <verdict> <sha>` is needed instead. No such line was in the brief or in the PR's records when I
reviewed.

**Scope.** The changes between ed88cc4205 and 99de846631 are records only (`pr-comments.md` and this file); I confirmed
that with `git diff --stat`. This round's diff is one line, `check_as1c_express_entry_cited.ts:169`: the band's parameter
type in the C2 loop gains `when: unknown`. That clears CI's TS2339 at line 173. It is a type-only change and does not
change what the code does at runtime.

**What I ran at 9baf7e24580df832c56d6e3a92aaf2260f73acd7:** `product/tools/typecheck.mjs` gives "PASS no new type errors
(15 known, 0 fixed)". The api has 15 errors, all already on the known list, and web has 0.

Reviewer: Approve 9baf7e24580df832c56d6e3a92aaf2260f73acd7 (round 3: counts only with the tech lead's `Lead allows round 3:` line)
Verdict: Approve 9baf7e24580df832c56d6e3a92aaf2260f73acd7

## Round 4 (diff-only, 31cea79bea..6d79b1ced6, plus e6b4c5d552 PR body only)

0 Important, 2 Nit, 0 Pre-existing

**Process note (REVIEW.md §6, P-293).** This is a push after round 3's Approve, so it is round 4. It counts only with
the tech lead's written `Lead allows round 3:` line (or a later lead line) on the PR. Without one, a fresh reviewer's
`Fresh reviewer: <verdict> <sha>` line is needed. No such line was in the brief. **File:** the brief named
`review.md`. That file holds part 1's rounds and already has a "Round 4", so this PR's round goes here, after its
rounds 1-3.

**Scope.** I read `git diff 31cea79bea..6d79b1ced6`, which answers Copilot's findings on #5296. e6b4c5d552 adds only
PR-body lines (`qa/reviews/claude-runtime-as1c-grids.pr-body.md`). I checked those lines against the runs below.

**What was checked:**
* **Stale grid (Copilot 1): fixes the root cause.** The skip test was "a row with this key exists". It is now "the stored
  hash is the file's" (`tests/runtime/setup_express_entry.ts:31`).
  * `sql()` trims psql's `-At` output (`tests/runtime/api.ts:23`).
  * `score_ruleset.key` is `@unique` and `import_sha256` is NOT NULL (`prisma/schema/library-score-grids.prisma:27,35`).
    So `coalesce(max(..), '')` is the one stored hash, or `''` when no row exists, and `''` never equals a hex SHA.
  * The door stores `gridSha` of the same `GridFile`-parsed grid (`api/src/library-score-grids.ts:213,233`). C6's
    "a second load imports nothing new" proves the two hashes agree.
  * The skip mirrors the door's own "Nothing changes" refusal (`:233`).
* **C6 stale case (`check_as1c…ts:322-328`).** Without the fix, the second `importGrids` would skip and return null,
  so the case fails. It proves the claim.
  * State left behind: an approved older FSW import waits for a release. The copy's database is fresh on every
    `isolated.sh start`.
  * I also reran the whole check on the same running copy without a restart. It got 26/26 again, so the leftover
    import breaks neither a rerun nor the first load.
* **Quotes.** C1's `quoteProblem` requires each " / " part, in double quotes, byte for byte in the page's block
  (`check_as1c…ts:140`). That holds for all four gates.
  * Curly versus straight apostrophes match the sources file: "don’t count" (U+2019) twice, and "don't need" (straight)
    once. The fourth read records them that way.
  * I could not re-fetch canada.ca from this sandbox (`curl`: empty reply). The page's own apostrophes were therefore
    not checked again. The sources file is the record.
  * `READ3` = 2026-12-06 is in `READS`. The funds gate's section is now "Proof of funds", which matches the sources
    file's note that it is its own section.
* **Labels against quotes.** No gate label claims more than its quote:
  * Work: continuous paid work, or 1,560 hours.
  * TEER: TEER 0-3, the primary occupation, the last 10 years.
  * Education: a Canadian credential, or a foreign one with an ECA.
  * Funds: the money, or a job offer while able to work.

  The facts' meanings (Sample wording) say what the quotes say: volunteer work and unpaid internships do not count,
  hours above 30 a week are not counted, and part-time work adds up.
* **SWE (skilled work years) out of the gate facts (Copilot 2).** The combination's `facts` list holds gate facts only
  (grid inputs such as `person.age_years` were never in it). `person.skilled_work_years` is still the input of the
  `fsw.experience` factor (`samples/score-grids/express-entry-fsw.json:437`), so `requiredFacts` still lists it, through
  the grid instead of the gate.
  * The first required fact is still `first_language.reading` (the language gate comes first, unchanged), so j_106 W3's
  "first fact left out" is the same.
  * `GATES_MET` gains the new fact. PA, PB and PC keep their years for the score.
  * No other test or web file reads the old gate fact.

**Findings**
* **4.1 Nit: the C6 stale case matches any "Release" in the refusal's text, not the refusal's code** (bug class: weak
  assertion). `check_as1c…ts:327-328` tests `/importing express_entry\.fsw: 409 .*Release/`. `words()` keeps only
  `detail`, so `GRID_AWAITS_RELEASE` is never checked. The case is still discriminating today: the other 409, "Already
  waiting", has no "Release". Fix (optional): have `words()` include `body.code`, and match `GRID_AWAITS_RELEASE`.
* **4.2 Nit: an invalid grid file now throws instead of being refused in words** (bug class: error path changed).
  `setup_express_entry.ts:31` calls `GridFile.parse(g)`, a strict zod parse (`library-score-grids.ts:49`), before the
  POST. A bad file now throws a ZodError out of `loadExpressEntry`. Before, the door refused it as a `problems` entry.
  Tests still fail loudly, so nothing breaks. Fix (optional): use `GridFile.safeParse`, and on failure fall through to
  the POST so the door's words come back.

**Ran at 6d79b1ced6e5cfcec2ff081816059d72de7dfdde (unchanged at e6b4c5d552):**
* `check_as1c` offline: 22 passed, 0 failed.
* On a fresh copy (:4437): 26 passed, 0 failed. A rerun on the same copy, no restart: 26/26.
* `tools/express-entry-grids.py --check`: exit 0.
* `product/tools/typecheck.mjs`: "PASS no new type errors (15 known, 0 fixed)".
* `j_106` on a fresh copy (:4476, `PLATFORM_IDENTITY=local`): 10/11. The one failure is W5 (CS-106c, case scores), as
  before. Setup, W0-W4 pass.

Journey score: no new browser walk. This diff changes test setup, cited data and one gate's fact. No screen changes, so
the earlier journey score stands. j_106 (scripted) is above.

Reviewer: Approve e6b4c5d5527d1aa656eb36d9773a53ae26103cf4 (round 4: counts only with the tech lead's line, or a fresh reviewer's)
Verdict: Approve e6b4c5d5527d1aa656eb36d9773a53ae26103cf4

## Round 7 (merge-only, f02707da1d^1..f02707da1d037ff393276fb8deb0f893a8958ba5)

0 Important, 0 Nit, 0 Pre-existing. Merge of origin/main (ad77fe8202, #5389, QA-887's fix) into this branch, allowed by Lead 38.

* `git diff f02707da1d^1 f02707da1d --stat`: 5 files, +86 −2, all main's: `api/src/platform/system-identity/staff.ts`,
  `tests/check_pf117_deactivate_handover.ts`, `qa/BUGS.md` (QA-887 row) and #5389's two `qa/reviews/claude-happy-johnson-2hpm77.*` records.
* No conflict resolution: `git show --cc` and `git show --remerge-diff` are both empty. None of this branch's own files is
  also changed on main since the merge base fb52067a49.
* This branch's own 31 files (`git diff --name-only origin/main...f02707da1d^1`: express-entry, score-grids, check_as1c,
  setup_express_entry, j_106, AS-1x's files and the rest) are unchanged by the merge: `git diff f02707da1d^1 f02707da1d -- <those files>` is empty.
  The main-side files are exactly main's: `git diff f02707da1d^2 f02707da1d -- <the 5 files>` is empty.
  (The check against ^2 for this branch's own files is not empty, and that is expected: ^2 is main, which does not have this PR's changes.)
* Nothing run: the merge changes no code of this PR. QA-887's fix was reviewed in #5389.

Verdict: Approve f02707da1d037ff393276fb8deb0f893a8958ba5

## Round 8 (diff-only, takeover lane, 6 Dec 14:4x IST; Lead 38)

0 Important, 0 Nit, 0 Pre-existing. A new lane took over at the account switch. No new code, and no merge of main: main merges with no conflict (`git merge-tree`), so P-270 applies.

* `f02707da1d..886e7a5d409fafdd25d4cc3778ec116cd24e2b36` (round 7's records) changes only records: this file, the hand-over and the pr-comments file.
* Against the last approval the Lead posted (11388a5b89), this PR's own app files are unchanged. Two changes came from #4993, and both were reviewed there:
  - the AS-1x migration, renamed to 20261206062600 with one header-comment line changed (`git diff -M`);
  - check_cs106c_case_scores.ts, a test-only fix. It compares grid, total and lines with keys sorted, because jsonb reorders keys, and it adds a guard that the carried scores are not empty.
* Fresh CI on 886e7a5d409fafdd25d4cc3778ec116cd24e2b36: every check is green, including walk j_106, pr-suites (24 parts), ci, pr-rules and Claude Approvals. Mergify Merge Protections is still open: it waits on depends-on #4993, which is still a draft.
* Local runs, each on a fresh isolated copy in a cloud container set up with cloud-setup.sh:
  - j_106: 11/11;
  - check_as1c: 26/26;
  - check_as1x: 22/22;
  - check_cs106c: 46/46;
  - migration-slots: PASS.

Verdict: Approve 886e7a5d409fafdd25d4cc3778ec116cd24e2b36

## Round 9 (merge of #4993's records, 1a5bd82601^1..1a5bd82601)

0 Important, 0 Nit, 0 Pre-existing. This round merges origin/claude/runtime-as1x at 93353e1c75. That brings only #4993's three record files (AS-1x round 8 review, its hand-over and its pr-comments), +24 lines. `git show --remerge-diff` is empty, and no app, test or migration file changes. Verdict: Approve 886e7a5d409fafdd25d4cc3778ec116cd24e2b36 (only records follow).
