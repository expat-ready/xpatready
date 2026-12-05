# Review: PR #4568, R1.107 (Pathway assessment AS-2: five provincial streams, client copy), part AS-2d1 (Ontario, BC and Saskatchewan as assessment-only releases with cited gates)

Round 1, full review of head `862e7be4b75f0a557846651453bace6a4912dbab` (branch `claude/happy-pasteur-rbpkbl`, merge base `1bf66ab66`). Rules: root `REVIEW.md`. This is a data and API part with no screen. Not a risky PR under REVIEW.md §5: no money, permissions, schema, migration or CI.

**2 Important, 3 Nit, 0 Pre-existing**

## What I ran (isolated copies, never :4400; live AI off; US$0)
* `check_as2d1_pnp_cited.ts 4447 xr_studio_rev_as2d1` on a fresh copy: **50/50, exit 0**.
* `check_forms_c36_rule_facts.ts 4448 xr_studio_rev_c36` on a fresh copy: **42 passed, 0 failed**. Without `gate`, "Add the fact this rule needs" behaves as before.
* Citations, row by row (a script of my own, not in the PR). All 24 gates (ON 7, BC 9, SK 8) have their URL in that province's `* Page:` line of `screens/AS-2/sources-2026-11-25.md`. Each gate's quoted parts all sit on one table row, and that row's section cell is the gate's section. Every row of the three tables is used exactly once.
* `source_entry` after loading: 18 entries, listed below under "Deviations". In each, the cited words state the number for the reason the gate uses it.
* Mutation (Important 2): I changed `bc.experience` from 2 to 3 years in `bc.json` and reran. Every result stayed PASS (49/49; Reset was skipped on the reused copy). The V line printed `bc.experience: 3` as "stated by another gate's words", but it did not fail. I restored the file afterwards.

## Checks the brief named
1. **Citations.** Every url, section and quote is word for word from the sources file, on the right row (see above). The conditions read their quotes faithfully:
   * **Ontario.** Each TEER-conditioned gate (experience 0-3, experience 4-5, language 0-3, language 4-5, education 0-3) is written as or(not applicable, requirement), using `gt 3` or `lt 4` on `person.pnp_teer_category`.
   * Ontario's "one of" (experience 0-3) follows the sources row "(one of)". It is marked Unconfirmed: no counsel.
   * Language 0-3 is CLB 6, or CLB 5 in a listed trade. Education is skipped for a listed trade, as its quote's "if … not a listed skilled trade" says.
   * **BC.** `lte 3` and the CLB 4, 2-year and yes/no gates match their quotes. The 12 NOC codes are the exception: Important 1.
   * **Saskatchewan.** The or() on status, `eq false` on refugee claimant, 60 points, CLB 4, "one year" and and(TEER ≤ 3, in demand) all match their quotes. The points total is labelled Sample.
2. **The `gate` kind** (`api/src/rule-facts.ts:115-133, 199-240`):
   * Validation goes through the existing `checkSource`, `KEY_PATTERN` and `LABEL_MAX`. A missing source is refused in words.
   * `rule` must equal the gate's key.
   * The derived (worked-out) check now also counts the given gate (`:217`), and the in-transaction `derivedField` lock check still applies.
   * Without `gate`, every path is unchanged (`rules = saved`, `missing.concat([])`, the same source shape). The C3.6 suite confirms it.
   * The source fields fit `ProposalSource`, except for the length limits: Nit 3.
3. **The check.**
   * Q, S, F, K, P and A each have a fail case that really fails.
   * V cannot fail for a wrong threshold that some other gate's words happen to state: Important 2.
   * Q's section test is weak: Nit 1.
4. **The loader** writes only through routes. It reads by SQL in two places: `:47` (already released) and `:50` (fact in the library). The register entries it wrote are honest for today's data. The way it picks them (try every quote until the server accepts) is part of Important 2. It also approves every waiting library change: Nit 2.
5. **The deviations.** All four are acceptable and said plainly. Details under "Deviations" below.

## Findings

### Important 1: BC's 12 ineligible NOC codes are cited by no quote that contains them, and are not labelled Sample
* **Where:** `prototype/studio/samples/provincial-streams/bc.json:26` (gate `bc.ineligible_occupations`), and `tests/check_as2d1_pnp_cited.ts:70-72, 81`.
* **Bug class:** value not in its citation, so the test proves less than it claims.
* **The problem.** The gate's quote is only "The following occupations are not eligible for any Skills Immigration stream:". The codes 12100 … 42204 appear nowhere in its `source`, so a person reading the released gate cannot check the list against what it cites.
  * The row's Done when says "Every value is cited with a quote containing it, or labelled Sample (the test fails otherwise)". AGENTS rule 4 is the same.
  * V only checks that each code is a substring of the sources file line that holds the quote. That line keeps the codes outside the quotation marks.
  * The register does not cover them either: `conditionNumbers` skips strings in an `in` list (`engine/source-register.ts`).
  * V also does not catch a code dropped from the list. With `12100` removed the gate still passes, although the page excludes it.
* **Fix:**
  * Carry the list in the gate's own source: add a second quoted part holding the codes exactly as the sources file's line records them (`12100, 12101, 12200, 13100, 13110, 13111, 13112, 62010, 62020, 63101, 41302, 42204`). If the evidence lane must re-read the page to quote them as the page prints them, it does that first.
  * Make V require (a) every code in the gate's own quote, and (b) the gate's code set equal to the sources line's set.
  * Add two fail cases: a code missing, and a code added.
  * Otherwise, label the list Sample on the gate and test that label.

### Important 2: a gate number is accepted, and registered, when any words anywhere on the same page state it
* **Where:**
  * The check: `tests/check_as2d1_pnp_cited.ts:69` (`unstated`: own quote parts or any gate's quote or section of the file). Line `:74` only prints the cross-gate cases and never fails.
  * The loader: `tests/runtime/setup_provincial_streams.ts:70-79` tries the gate's own quote, then its section, then every other gate's quote and section, until `PUT /sources` accepts one.
* **Bug class:** test proves nothing for a wrong threshold, plus a trial-and-error citation (judgement rule 92, no hit-and-trial: `rules/review-judgement-rules.md`).
* **Evidence.** With `bc.experience` set to 3 years, every result passes (see "What I ran"). On a fresh copy the loader would register "Must be in a NOC TEER 0, 1, 2, or 3 occupation" as the source of "3 years of work experience". So a wrong threshold ships "cited", which is the exact regression V's "Fail: 7 years" claims to catch. The same holds for any value another gate states: 1 to 6 on Ontario's page, or 4 for any BC number.
* **Fix:**
  * V passes a number only when the gate's own quote parts or its own section state it.
  * The one allowed exception is the TEER bound on `person.pnp_teer_category`, cited by words of the same page that name the TEER categories. Better still, name the citing words in the file itself, for example a per-gate `numbers: {"3": "<words>"}` map that Q also checks word for word.
  * The loader then writes exactly those words, with no try-until-accepted loop.
  * Add the fail case: `bc.experience` = 3 → V fails.
  * Today's 18 entries are honest, so no data changes.

### Nit 1: Q's section and page checks are substrings of the whole file
* **Where:** `tests/check_as2d1_pnp_cited.ts:49-54`.
* **Bug class:** weak test oracle.
* **The problem.** `SOURCES.includes(section)` holds for "Eligibility", "Education" or "Wage" whatever row they come from. A quote, section or URL copied from another province's row would still pass, and nothing ties the three together.
* **Fix:** find the province block by its `* Page:` URL, find the table row holding every quoted part, and require that row's section cell to equal the gate's section. This is the check I ran by hand.

### Nit 2: the loader approves every waiting library change in the workspace, not only its own
* **Where:** `tests/runtime/setup_provincial_streams.ts:58-61`.
* **Bug class:** over-broad approval.
* **The problem.** The second person signs whatever is waiting, including changes the loader did not propose.
* **Fix:** approve only the changes for the fact keys this stream just proposed.

### Nit 3: the gate's source limits are wider than the proposal contract's
* **Where:** `api/src/rule-facts.ts:238` against `contracts/proposal-item.ts:58`.
* **Bug class:** limit mismatch.
* **The problem.** `checkSource` allows a 2000-character quote and a 500-character URL, but `ProposalSource` caps `quote` at 1000 and `file` at 300. A valid long gate source therefore gets the generic "does not follow the queue's contract" refusal instead of words about the gate.
* **Fix:** check those two limits in `gateRule` with a plain message, or clip `file` and `quote` as `clip` does for the sentence.

## Deviations (the brief's question 5)
1. **The node under `provincial_nominees`:** acceptable. Reset to the six has no `individual.economic.provincial`. The key is derived from the stream's name and checked (`setup_provincial_streams.ts:43`). The tech lead should amend the AS-2d1 row's wording.
2. **The loader is not part of Reset to the six:** acceptable for this part, as `setup_visitor_visa.ts` already does. But the PR body's "On the demo: after the loader has run on :4400" cannot happen, because the loader refuses port 4400 (`setup_provincial_streams.ts:93`). See Question 1.
3. **The register entries:** honest for today's data. Every entry's words state its number for the reason the gate uses it:
   * BC: 2, 4 and 3 from their own quotes.
   * Saskatchewan: 60, 4, "one" (year) and 3 from their own quotes.
   * Ontario: 6, 5, 2, 9 and 4 from their own quotes. The `gt 3` bounds cite the heading "2. Work experience … Job offer under TEER category 0, 1, 2 or 3". The `lt 4` bound on experience 4-5 cites its own section heading.
   * The way the entries are chosen is Important 2.
4. **"One of" for Ontario's TEER 0-3 experience:** follows the sources row and is labelled Unconfirmed: no counsel. Acceptable.

## Questions for the tech lead (work left out, P-582)
1. **The demo.** The streams never appear on :4400 until a checkpoint step loads them (the PR's own Question 1). The PR body's "On the demo" line should say so.
2. **A gate that is never saved.** The gate kind lets an author propose a library fact for a gate that is never saved afterwards. The proposal then records `named_rule_reads_fact: passed`, and only the second person's approval guards it. Keep it as designed (Lead 5's second answer on #3663), or add a row that flags library facts whose gate never reached a release?
3. **Ontario's TEER 4-5 branch.** No profile exercises it (9 months, CLB 4, TEER 4 or 5). The Done when does not ask for one, but a test that put `gt`/`lt` the wrong way round would only partly catch it. This could be an X-row.

## Journey score
None given. The journey-test skill scores screens in a browser, and this diff has no screen or web change. I checked the data path instead (load, release, assess, Open a case refused) through the routes and the database (see "What I ran"). The scripted j_107 is the builder's: 14/21 is expected at this part.

## To fix before Approve
* Important 1: BC's NOC codes in the gate's own quote, or labelled Sample, with V fail cases for a missing code and an added code.
* Important 2: V and the loader accept only the gate's own words, or named words for the TEER bounds, with a fail case for 3 years.

Verdict: Changes 862e7be4b75f0a557846651453bace6a4912dbab

---

# Round 2: diff only, `862e7be4b..ed13791f2` (REVIEW.md §6)

Round 2 reads only the diff `862e7be4b75f0a557846651453bace6a4912dbab..ed13791f22fd91d769cf3f4a6803100d5045ae28`, against the builder's answers (PR comment 7320579111). Nothing outside that diff is raised.

**0 Important, 0 Nit, 0 Pre-existing** (new in this round)

## The round-1 findings
* **Important 1 (BC's NOC codes not in their quote): fixed, at the root cause.**
  * `bc.json`: each of the 12 codes is now its own quoted part of `bc.ineligible_occupations`.
  * `check_as2d1_pnp_cited.ts`, `codeProblems`, requires three things: each code is a quoted part; no code of the sources row is missing; no code is added. Both new fail cases (a code dropped, `99999` added) fail as they should.
* **Important 2 (a number accepted when any words of the page state it): fixed, at the root cause.**
  * `setup_provincial_streams.ts` `wordsFor()` accepts only the gate's own quoted parts, or `bound_words` the file names for exactly that gate and number. The choice is made once: the try-until-accepted loop is gone (judgement rule 92, no hit-and-trial).
  * The loader and V share the same function. `bound_words` is used only for Ontario's four TEER bounds, and each of those quotes is on the sources file.
  * Mutation, rerun on a fresh copy (port 4450) with `bc.experience` set to 3 years: **52/56, exit 1**.
    * V fails with "bc.experience: 3".
    * The loader stops BC with "bc.experience compares 3, which no words of its own gate (or its named bound words) state".
    * So nothing is registered and BC is not released.
    * File restored and copy stopped afterwards.
* **Nit 1 (section and page checked as substrings): fixed.** A gate must match one table row holding its section and every quoted part, inside the block of the province that names its page. New fails: another province's page, and another row's section.
* **Nit 2 (the loader approved every waiting change): fixed.** It approves only the `field` changes for the fact keys it proposed. On a fresh copy all three streams loaded and released, so the filter does match the real list.
* **Nit 3 (source limits wider than the proposal contract): fixed.** `gateRule` refuses a page over 300 characters or a quote over 1000 characters in words. A new K fail covers it.

## Run (fresh isolated copy on port 4449; live AI off; US$0)
* `check_as2d1_pnp_cited.ts`: **56/56, exit 0**.
* The source register holds 18 entries for the three streams. The Ontario TEER bounds now cite exactly their named words:
  * the three `gt 3` bounds cite "Job offer under TEER category 0, 1, 2 or 3";
  * the `lt 4` bound on experience 4-5 cites "Job offer for a TEER category 4 or 5 employment position";
  * the `lt 4` bound on language 4-5 cites its own quote.
  * BC and Saskatchewan cite only their own quotes.

## The questions
The builder's answers are noted:
* Question 2: keep as designed; a follow-up row can flag a library fact that no rule reads.
* Question 3: an X-row for Ontario's TEER 4-5 branch.
* Question 1 (the demo) stays with the tech lead.

## Note on the head
* `origin/claude/happy-pasteur-rbpkbl` is now `eee17eaf3`, one commit after `ed13791f2`. That commit adds only this review file, as round 1's record (`git diff --stat ed13791f2 eee17eaf3`: 1 file, `review-as2d1.md`). I did not make that commit.
* The code I reviewed is `ed13791f2`'s, and `eee17eaf3` has the same code.
* Under REVIEW.md §2, a records file needs no further review. This round-2 section is left uncommitted.

Verdict: Approve ed13791f22fd91d769cf3f4a6803100d5045ae28
