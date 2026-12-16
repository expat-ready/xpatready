# Review: CS-98r (R1.98) cited LMIA rule data, round 1

Reviewed commit `a475cf09d558f72ade37cfc93da99cdd4dfae679` on `claude/pensive-shannon-soe4xp`, against `origin/main` (`c9d33d85c`). This is a data PR, not a screen, so there is no screen walk and no journey score. Not risky under REVIEW.md §5: no money code, permissions, schema, migration or CI change.

**3 Important, 2 Nit, 0 Pre-existing**

## What I checked
* **Thresholds:** I compared all 26 rows of `samples/lmia-rules.json` (13 regions × 2 columns) with the evidence file's table (`product/evidence/r198-lmia-values-2026-12-06.md` §1). All 26 match.
* **Effective dates:** the older column ends with `effective_to` 2026-07-17. The contract treats that end date as exclusive (`contracts/library-corporate-rules.ts` `overlaps`; `engine/corporate-rules.ts` `ruleAt` uses `onDate < effective_to`), so that column runs through 16 Jul 2026. The newer column starts 17 Jul 2026. The two do not overlap (BR-5, one row current per day; P-496 (1), a later release never rewrites an earlier one).
* **Refusal to process:** 30 CMA rows. Each rate equals the evidence file's rate, each is 6.0 or more, and no refused CMA is missing. `effective_from` is 2026-10-09 and the exclusive `effective_to` is 2027-01-08, so the rows cover 9 Oct 2026 to 7 Jan 2027, as the page says.
* **Other values:** the 10% and 20% cap, the small-employer count of 10, the cap exemptions (120 and 270 days), 28 and 56 consecutive days, 6 months' validity from 1 May 2024, and the NOC 42202 cap from 6 Nov 2026 all match the evidence.
* **Fit to the contract and engine:**
  * The file fits the `RuleFile` shape and imports whole.
  * The advertising identity is `channel_requirement|channel_kind`, so a stream prefix in `channel_kind` keeps the high-wage and low-wage rows apart without an overlap.
  * `applies_to: ["lm.high_wage"]` on low-wage rows is the only LMIA combination in `samples/programs.json`. The PR states this under Deviations and asks about it under Questions. I accept it as honest and labelled.
* **Interpretations:**
  * The 90-day window is labelled Unconfirmed: no counsel, in both the note and the PR body.
  * Stream is stored in `channel_kind` and in `exemptions.stream`. This is stated.
  * For rows where the page gives no start date, `effective_from` is the page date. The note states this. Its consequence is that `ruleAt` returns no advertising rule for a submission dated before 27 or 30 Nov 2026. That is acceptable as labelled.
* **Re-run:** `check_cs98r_lmia_rules.ts` on isolated port 4437 gave **69 passed, 0 failed** (exit 0). The server was stopped afterwards.

## Findings

**1. Important: wrong value for part of the date range (refusal-to-process exemption dated too early).** `studio/samples/lmia-rules.json:49-78`
* All 30 refusal-to-process rows carry `"noc_42202": true` for the whole range 2026-10-09 to 2027-01-08.
* The evidence (§6, S4 list; and "What changed since", S3) says NOC 42202 moved out of refusal to process **from 6 Nov 2026**.
* So for 9 Oct to 5 Nov 2026, the file says a refused-CMA, low-wage NOC 42202 position was exempt. It was not. That breaks AGENTS rule 4 (values from official sources, never guessed) and P-496 (1).
* Fix, either of:
  * split each CMA row at 2026-11-06, with `noc_42202: false` before that date and `true` from it; or
  * keep one row and replace the flag with `"noc_42202_from": "2026-11-06"`. FLAGS allows strings.

  Then add a check that fails when the flag is true on a row that starts before 2026-11-06.

**2. Important: the PR claims something the file does not contain (an official rule dropped).** `studio/samples/lmia-rules.json:4` (note) and `:35-40` (advertising rows)
* Every advertising row has `stays_active_until_decision: false`.
* The PR body (Deviations) says: "every row keeps `stays_active_until_decision: false` and the rule is in the note."
* The note does not mention the rule. Its full text was checked.
* So the cited rule "ongoing until the date a positive or negative LMIA has been issued" (S2, S3; evidence §3) appears nowhere in the data. The reviewer's sign-off words (`corporateRulesWords`) will read as if no method has to stay active.
* Fix: add the sentence to the note, with its quote and source. A better fix, if the contract allows it, is an advertising row that carries the rule. The note fix alone resolves this finding.

**3. Important: left-out work not named (REVIEW.md §1, P-582).** `qa/reviews/claude-pensive-shannon-soe4xp.pr-body.md` (Questions)
* The evidence holds cited rules for CS-98r's own tables (advertising per stream, and the cap list) that the file leaves out.
* Questions names none of them, so the Lead has no row to add:
  * low-wage youth outreach, ages 15 to 30;
  * Job Match invitations in the first 30 days (4 stars for high-wage, 2 stars for low-wage);
  * the provincial job board not counting for the under-represented groups rule;
  * keeping records for 6 years;
  * the 20% cap for the named in-home caregiver NOCs;
  * the transition plan for high-wage positions, and its 1-day to 2-year exemption;
  * the low-wage employment duration of up to 2 years, from 6 Nov 2026;
  * the October 2026 processing times.
* Fix: list each under Questions, with the reason it is not in the file (for example, no column in the contract, or the NOCs are not named). One line each is enough.

**4. Nit: the quote does not support the value it is attached to (citation mismatch).**
* `studio/samples/lmia-rules.json:44-47`: the 20% cap rows quote "There's a 10% cap on the proportion…". The 10% quote does not support 20%.
* `:36` and the `high_wage.national` reference row quote "at least 2 additional methods", which says nothing about national scope. The evidence has no S2 quote for "national in scope" (§3, Reach row).
* Fix: use the section name and a quote that names the value, or say in the note that the evidence lists these values without a quote.

**5. Nit: the test only checks thresholds against the evidence (weak test).** `studio/tests/check_cs98r_lmia_rules.ts` (R1.98 checks, after line 299)
* `uncited` checks only that the quote appears somewhere in the evidence file. It does not check that the quote belongs to the row.
* Only `hourly_cents` is compared with the evidence. A typo would pass the suite in any of these: a CMA rate (for example Toronto 7.5 → 5.0), `cap_share_percent`, `min_consecutive_days`, the validity `length`, or the refusal dates.
* The Done-when lines do not claim more than this, so this is not Important. I checked those values by hand (all match).
* Fix: parse the evidence file's CMA line, as the threshold table already is, and assert the rate and the 6.0 cut-off per row. Also check 28 and 56 days, 10 and 20%, and 6 months.

## Verdict
Three Important findings are open (1, 2, 3). Each has a small fix in the data or the PR body, and none needs a new approach.

Reviewer: Changes a475cf09d558f72ade37cfc93da99cdd4dfae679

# Round 2 (diff only, `a475cf09d5..7c9432a1e8`)

Reviewed commit `7c9432a1e83e3ab0283014fb9cd02710555765c7`. I read only `git diff a475cf09d5..7c9432a1e8` (commits `0693054d55`, `7c9432a1e8`). This is still a data PR, so there is no screen walk and no journey score. Not risky under REVIEW.md §5.

**0 Important, 1 Nit, 0 Pre-existing**

## Round 1 findings
* **I-1 (NOC 42202 exempt from 9 Oct): fixed at the root cause.** `studio/samples/lmia-rules.json:49-108`: there are now 60 refusal-to-process rows, 2 for each of the same 30 CMAs. Each CMA has one row for 2026-10-09 to 2026-11-06 with `noc_42202: false`, and one row for 2026-11-06 to 2027-01-08 with `noc_42202: true`. The end dates are exclusive, so the rows meet and do not overlap. I checked all 30 pairs in node: the rate and `source_ref` are the same as in round 1 for each CMA, and that rate equals the evidence file's §6 CMA line. Evidence §6 (line 106) and "What changed since" (line 147) both give 6 Nov 2026. The new check `R1.98 pass/fail (values)` compares `noc_42202` with `effective_from >= 2026-11-06`.
* **I-2 (ongoing-until-decision rule missing): fixed.** `lmia-rules.json:4`: the note now states the rule with its quote and sources: S2, S3, "ongoing until the date a positive or negative LMIA has been issued". This matches evidence line 73. The PR body's Deviations line now agrees with the file.
* **I-3 (left-out cited values not named): fixed.** The PR body's Questions now name all 8 items from round 1, each with the row it should join and a reason: youth outreach, the provincial job board, Job Match stars, 6-year records, the in-home caregiver 20% cap, the transition plan and its exemption, low-wage jobs up to 2 years, and processing times.
* **Nit 4 (a quote that does not support its value): kept, and I accept the reason.** The evidence file has no quote of its own for the 20% list or for national reach (lines 95 and 106 say "list on S3/S4"), and the `page` field names the section.
* **Nit 5 (weak test): mostly fixed.** The new checks are `onItsPage`, `wrong` (dates and currency), `offValues` and `f30`. I copied them into an offline tsx probe (scratchpad, no tracked file edited) and ran them on copies of the head JSON with one value changed. Each of these changes made a check fail: Toronto rate 7.5 → 5.0; Toronto's second row starting 20 Oct (NOC 42202 exempt before 6 Nov); the 10% cap → 12; a high-wage advertising row recoded as low-wage; a quote moved to another page; a gap in BC's threshold dates; USD. The planted cases in the test also fail as they say.
* **Breaker M1 (62 of 88 rows green on wrong data):** every row now has its main value checked against the evidence. The few gaps left are in the Nit below. **M2 and M3** are the same as I-1 and I-2 and are fixed.

## Data still matches the evidence
* Compared with a475cf09d5, `wage_thresholds`, `advertising`, `validity`, `reference_lists` and the 6 cap rows are byte-identical. In node I checked each pair of refusal-to-process rows against evidence §6. Every pair matches.
* Re-run on isolated port 4437: `check_cs98r_lmia_rules.ts` gave **73 passed, 0 failed** (exit 0), and the server was stopped afterwards.

## Finding

**6. Nit: the breaker reply claims "every row's values are now checked", but some new values are not (a claim the tests do not prove, kept small).** `studio/tests/check_cs98r_lmia_rules.ts:311,332-341`; `qa/reviews/claude-pensive-shannon-soe4xp.pr-body.md` (Review findings, Breaker).
* In my probe, each of these changes still passed all checks:
  * The refusal window moved: start 9 Oct → 1 Sep, or end 8 Jan → 1 Jun 2027.
  * One CMA's row before 6 Nov removed. The data would then say that CMA was not refused from 9 Oct to 5 Nov. `f30` counts distinct regions, not one pair per CMA.
  * The refusal exemptions changed: `primary_agriculture`, or `duration_days_or_less` 120 → 270.
  * The 10% cap's `small_employer_threshold` or its exemptions changed.
  * The `noc:42202` cap row starting before 6 Nov.
  * `validity.effective_from` changed.
* The data itself is correct; I checked it by hand, as in round 1. The Done-when lines do not claim these values, so this does not block.
* Fix, if this file is touched again:
  * Assert each CMA has exactly the pair [2026-10-09, 2026-11-06) and [2026-11-06, 2027-01-08).
  * Assert the exemption keys and `small_employer_threshold`.
  * Word the PR reply as "each row's main value".

## Verdict
All three round-1 Important findings are fixed, and the breaker's M1 to M3 are fixed or answered. Nothing new is Important.

Reviewer: Approve 7c9432a1e83e3ab0283014fb9cd02710555765c7
