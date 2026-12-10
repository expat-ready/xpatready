# CS-98r (R1.98, LMIA set-up and stream check): fresh reviewer, whole head d4f7ab43bb

Fresh reviewer under REVIEW.md §6: this reviewer had no earlier round on this PR and reviewed the whole head (`git diff origin/main...d4f7ab43bb`).
I formed my findings first and only then read `review-r198.md` and `break-r198.md`. Finding 1 is new: breaker N04 renamed only the CMA label, and the pair count caught that.
This is a data PR with no screen. The screen-review scorecard (D1–D20, BIC-01–BIC-20) does not apply, because no screen shows these tables yet (CS-98b and AG17-10 will).

**1 Important, 3 Nit, 0 Pre-existing**

## What I checked and what held
* **Thresholds** (`samples/lmia-rules.json:6-31`). All 26 rows equal the evidence §1 table: AB 37.50/36.00 through YT 45.60/44.40.
  The older column runs 2025-06-27 to an exclusive end of 2026-07-17, which is the page's "to 16 July 2026". The current column has no end date.
* **Advertising** (`:35-40`). High-wage needs 28 days, which is 4 weeks. Low-wage needs 56 days, which is 8 weeks. Each stream has Job Bank plus 2 methods.
  The 90-day window stands for "within 3 months". The note and the PR's Deviations label it as an interpretation (Unconfirmed: no counsel).
* **Validity** (`:41`). The row reads 6 months, starting 2024-05-01, as in §8 of the evidence.
* **Low-wage cap** (`:43-48`):
  * The 10% row has the small-employer count of 10. Its exemptions are on-farm agriculture, NAICS 62 caregiving, PR-only, 120 days or less, and seasonal work up to 270 days (§5).
  * The 20% rows are NAICS 23, 311, 622 and 623 from the page date 2026-11-30, and NOC 42202 from 2026-11-06.
* **Refusal to process** (`:49-108`):
  * The file has the 30 CMAs at 6.0% or more, each at the page's rate. I compared all 30. None of the 11 CMAs under 6% is present.
  * Each CMA has two rows: 9 Oct to an exclusive 6 Nov 2026 with `noc_42202:false`, then 6 Nov to an exclusive 8 Jan 2027 with `noc_42202:true`. This matches the page's "9 Oct 2026 – 7 Jan 2027" and the 6 Nov change.
  * The rows do not overlap (BR-5, one current row per day). The exemption set equals §6. Every region code matches its CMA name.
* **Sources.** Every cited row is dated 2026-12-06 and has an S1–S5 URL from the evidence. Each quote appears word for word in the evidence, on a line that names that row's page.
  * The 13 region rows are the only Sample rows. They hold geography, and the note says so.
  * The interpretations are written in the note and the PR's Deviations:
    * the stream is kept as a code and every row is under `lm.high_wage`;
    * `effective_from` is the page's date where the page gives no start date;
    * "ongoing until decision" is stated in the note with its quote;
    * the 42nd CMA and the Job Bank medians stay Sample under Lead 37's ruling.
* **Full run.** `zsh studio/tools/isolated.sh fresh_cs98r 4437 start` and then `tsx studio/tests/check_cs98r_lmia_rules.ts 4437 xr_studio_fresh_cs98r` gave **75 passed, 0 failed** (exit 0). I then stopped the copy.
  The `contracts/library-corporate-rules.ts` `ruleProblems` check finds no problem in the shipped file.
* **Mutation probe.** The probe is `/tmp/claude-0/s/637213953045/scratchpad/fresh/probe.mts`. It copies test lines 305-392 and runs them on 25 mutated copies of the file, made by `mut.py` in the same folder.
  * Caught: a cent off, low-wage weeks on a high-wage row, a 20% general cap, an added Winnipeg refusal row, a renamed Montréal, an extra prevailing-wage or validity row, `stays_active_until_decision` set to true, a lowercase duplicate `on`, and a threshold quote moved to the S2 URL.
  * Not caught: the mutations listed under finding 1 and Nit 2.

## Findings
**1. Important: the test proves less than it claims. A refusal row's key fields are not pinned.**
* Where: `studio/tests/check_cs98r_lmia_rules.ts:311,356-357`.
* What the test does: `offShape` finds each refused CMA by `exemptions.cma`, which is its label. `f30` and line 357 only count how many distinct `region` values there are.
* What is never checked against the CMA: `region`, `occupation_or_sector` and the refusal row's `source_ref.url`. Yet `region` is the field the case side reads through `ruleAt`.
* Probe results. Each of these is wrong data, and each leaves every "R1.98 pass" check green and the import clean:
  * (a) `cma.vancouver` typed as `cma.vancover` on both of its rows. A Vancouver file would then read "not refused".
  * (b) the region codes of Toronto and Oshawa swapped.
  * (c) a refusal row given `occupation_or_sector: "noc:12345"`, which narrows it to one occupation.
  * (d) a refusal row cited to S3's cap sentence instead of S4.
* Why it matters: the round-2 commit says "the test pins the file's whole shape (each CMA's two rows …)". The breaker's M1 and M1b asked for exactly that guard against wrong data.
* Bug class: the test proves nothing about a key field.
* Fix: in the `for (const n of refused)` loop, require for every row:
  * `x.region === "cma." + slug(n)`, using a fixed slug (lowercase; accents and punctuation become `_`) or a literal list of the 30 codes;
  * `x.occupation_or_sector === null`;
  * `x.source_ref.url` is S4's URL.
  Then add (a)–(d) to the `caught` list.
* The shipped data is correct today: I checked all 30 codes against their names. Fixing this needs a test change only.

**2. Nit: a quote of any length passes. Bug class: weak check.**
* Where: `tests/check_cs98r_lmia_rules.ts:315-316`.
* Problem: `EVIDENCE.includes(s.quote)` accepts a one-letter quote. In the probe, `"a"` on a threshold row and `"weeks"` on an advertising row both passed "R1.98 pass (sources)".
* Fix: require the quote to match a whole quoted string in the evidence, for example `EVIDENCE.includes(\`"${s.quote}"\`)` or a minimum of 3 words. The validity check at `:338` already works this way.

**3. Nit: the file's note leaves out one gap. Bug class: a known gap missing from the data's own words.**
* Where: `samples/lmia-rules.json:4`.
* Problem: the note does not say that the 20% cap for the named in-home caregiver NOCs has no row. A caregiver file would read the 10% `low_wage.any` row.
* The PR's Questions name this gap, but the approver signs off on the note.
* Fix: add one clause to the note's "Still …" sentence.

**4. Nit: three quotes do not state the value they cite. Bug class: weak citation.**
* Where: `samples/lmia-rules.json:44-48` and `:36`.
* Problem: the 20% rows cite the "10% cap" sentence, and `high_wage.national` cites the "2 additional methods" sentence.
* This is the same point as earlier Nit 4, and it stays a Nit. The evidence holds no quote of its own for either value (Lead 37 accepted the evidence), and the `page` field names the 20% section.
* Follow-up: EV-98m's Mac read can supply both quotes.

## Questions (left-out work, REVIEW.md §1)
* The refusal list ends on an exclusive 2027-01-08. After that date `ruleAt` finds no refusal row, and the case side may read that as "not refused" rather than "not known". Recommendation: the Lead adds a row to re-read S4 on 8 Jan 2027, and CS-98b treats "no current refusal list" as "not known".
* I agree with the PR's Questions: youth outreach, Job Match stars, the 6-year records rule, the transition plan, the low-wage 2-year limit, the caregiver NOCs, the stream combination, and a months unit for the window.

## Journey test (reviewer role; the one score for this check)
Data PR with no screen. The journeys were walked through the shipped test and the API only:
* The content publisher proposes `lmia-rules.json` through `POST /api/library/corporate-rules`: 201, with the label "13 of 118 rows Sample" (26 + 6 + 66 + 1 + 19 rows).
* The approver reads the sign-off words.
* A case pinned to release 1 keeps release 1's threshold (DW3).

No browser walk was possible, so the separate journey-test report is folded in here.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | The file imports whole (201) and every value is cited |
| Next step obvious | ½ | Not walkable: no screen |
| Plain words | ½ | The note and sign-off words are clear but long. No screen |
| Feedback and state | ½ | The import label counts Sample rows. Nothing seen on screen |
| Correct data | 1 | All 26 thresholds, 30 CMAs, the caps, the advertising rules and validity match the evidence |
| Error recovery | ½ | The DW1 refusals are tested. No walk |
| Accessibility and screen sizes | ½ | No screen to test |
| Speed | ½ | Test run only |
| Visual quality | ½ | No screen |
| Trust and sources | 1 | Every row is cited or labelled Sample, and interpretations are labelled |

**Score: 6.5 / 10, no criterion at 0.** It is below 8 only because 6 criteria cannot be measured without a screen. The score goes up when CS-98b and AG17-10 show these values and are walked at 1440, 1024 and 400 px.
Not tested: a screen reader, and an intended user's unaided walk (D17 and D20 stay with the founder).

## Verdict
One open Important finding (1). It has a small test-only fix, and the data itself is correct. This is not a risky PR (no money path, permissions, schema or CI), so REVIEW.md §5 does not apply.

Open Important: 1 (refusal row region, occupation and source not pinned in `offShape`, `tests/check_cs98r_lmia_rules.ts:356-357`).

Fresh reviewer: Changes d4f7ab43bbfce2cd1ef115f122a1f00cbc954c74
