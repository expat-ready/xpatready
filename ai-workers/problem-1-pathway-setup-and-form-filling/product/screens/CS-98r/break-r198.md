# Break report: CS-98r (R1.98) cited LMIA rule data

Commit `a475cf09d558f72ade37cfc93da99cdd4dfae679` (`claude/pensive-shannon-soe4xp`) against `origin/main`. This is a data row with no screen, so the screen attacks (keyboard, 1024 px, zoom, uploads, reload) do not apply. The door is `POST /api/library/corporate-rules` plus the library change flow. The engine read is `ruleAt` / `corporateRulesOf`.

The working copy's `samples/lmia-rules.json` was being edited while I worked (uncommitted). So every probe ran on the **commit's own tree**, extracted with `git archive a475cf09d5` into the scratchpad, against an isolated copy `brk_cs98r` on :4438. The copy has been stopped. Files here use the commit's line numbers.

## What I did
1. Ran the commit's `tests/check_cs98r_lmia_rules.ts` from the commit tree on :4438: **69 passed, 0 failed**.
2. End to end: proposed the shipped file as user-A, approved it as user-B, read it back (`GET /library/corporate-rules`), read lm.high_wage's draft snapshot, and ran `ruleAt` on the date edges. Then I withdrew it, re-proposed the same rows with `applies_to` [lm.high_wage, wp.family], approved, released wp.family (`sourceEveryNumber`, submit, sign-off, approve) and read the release snapshot.
3. Compared every value with `product/evidence/r198-lmia-values-2026-12-06.md`: all 26 thresholds, all 30 CMA rates, the caps, the advertising days and the validity.
4. Mutation run: 16 wrong-data edits of the committed file, each checked with the test's own R1.98 check functions copied verbatim (`uncited`, `wrong`, `table`, the Sample check, the ON dates check) plus `RuleFile` and `ruleProblems`.

## Findings

**M1. Major: the new checks pass on wrong data for every table except the thresholds.** File: `studio/tests/check_cs98r_lmia_rules.ts:312-325`.
* Expected: a wrong cited value fails the test, as the PR says ("the test checks each quote and threshold against it").
* Actual: all 16 of my mutations pass every R1.98 check, the import shape check and `ruleProblems`:
  * Toronto's rate 7.5 changed to 5.0, or Toronto's refusal row deleted (29 CMAs left);
  * the refusal window extended to 2027-06-30;
  * the 10% cap changed to 30, or the 20% sectors to 15;
  * high-wage advertising 28 days changed to 14 with the window 90 changed to 30, or low-wage 56 days changed to 28;
  * validity 6 months changed to 9, or its unit changed to DAYS;
  * BC's older column ending 2026-03-01, AB's older column starting 2026-05-01, or QC's newer column starting 2026-09-01 (a gap in coverage);
  * NU's currency changed to USD;
  * ON's current row moved to `applies_to: ["wp.family"]`;
  * the validity row cited to the S1 URL with an S2 quote;
  * QC's region label changed to "Ontario".
* Why it happens:
  * `uncited` only checks that the quote appears somewhere in the evidence file, not that it belongs to that row or page.
  * `wrong` picks the column by `effective_from >= "2026-07-17"` and never checks the dates themselves.
  * The dates check reads Ontario only.
  * The dates check runs on the whole file (`asRelease = [{...sampleFile}]`), not on a snapshot filtered by `applies_to`. That is why moving ON to wp.family still reads 3692 for lm.high_wage.
* Result: 62 of the 88 rows can hold any value and stay green.

**M2. Major: a value in the file differs from the evidence (the NOC 42202 exemption is dated too early).** File: `studio/samples/lmia-rules.json:49-78`.
* Expected: evidence §6 (S4) and "What changed since" (S3) say NOC 42202 left refusal to process **from 6 Nov 2026**.
* Actual: all 30 refusal rows run from 2026-10-09 to 2027-01-08 with `noc_42202: true`.
* Shown in the release: wp.family's released snapshot, read with `ruleAt` on 2026-10-20, gives Toronto as refused with `noc_42202` exempt `true`. So a low-wage NOC 42202 position in a refused CMA reads as exempt for 9 Oct to 5 Nov 2026, which is wrong (AGENTS rule 4, P-496 (1)).

**M3. Major: a cited rule is missing from the data, and the PR says otherwise.**
* The rule is in the evidence (§3, S2 and S3): "ongoing until the date a positive or negative LMIA has been issued".
* All 6 advertising rows (`lmia-rules.json:35-40`) hold `stays_active_until_decision: false`.
* The PR body (Deviations) says "the rule is in the note". The committed note (`:4`) does not mention it: I printed the full text.
* Effect: the sign-off words (`corporateRulesWords`, which I ran on the released snapshot) never say "active until the decision". The second person signs off a file that says no method has to stay running, against R1.98b's "one still running at decision".

**m1. Minor: cap exemptions are missing.** `lmia-rules.json:43-48`.
* The 6 LOW_WAGE_CAP rows carry only `{stream: low_wage}`.
* Evidence §5 gives the cap exemptions: on-farm primary agriculture, NAICS 62 caregiving, PR-only, 120 days or less, and seasonal up to 270 days. It also gives a 20% cap for the named in-home caregiver NOCs. None of these is in the file. (The round-1 review in this folder says the 120 and 270 days match. In the committed file they do not.)

**m2. Minor: a quote that does not support its value.**
* The 20% rows (`:44-48`) quote "There's a 10% cap…".
* The `high_wage.national` rows quote "at least 2 additional methods", which says nothing about national scope.

**m3. Minor: page dates used as start dates make rules vanish on dates the case side will ask about.** The released snapshot gives `ruleAt` null on 2026-07-17 for:
* the high-wage Job Bank advertising rule (it starts 2026-11-27);
* the 10% cap (2026-11-30);
* the REGION list (2026-12-08; thresholds run from 2025-06-27).

A recruitment clock for a December submission reads ad dates in September to November and finds no rule. This is labelled in the note, but it is not raised as a question.

**m4. Minor: one approved import locks its key.**
* Re-proposing `corporate_rules.lmia` after approval gives 409: "waits for a release of lm.high_wage".
* lm.high_wage cannot release on main: submit gives 400 "Nothing to release yet: no form is set up".
* So each fix, including the CMA list due 8 Jan 2027, needs the original proposer to withdraw first. Withdrawing as user-B gives 403.
* This behaviour comes from #6003, but this is the first PR where it matters.

**m5. Minor: the note does not reach the case side.** The release snapshot has no `note` (checked), so the "Unconfirmed: no counsel" 90-day window and the stream-coding caveats are visible only on To review.

## What held
* **Roles and the second person:**
  * proposing as user-C or user-O gives 403;
  * proposing as an unknown actor or with no actor gives 401;
  * self-approval gives 403;
  * approval by user-O gives 403;
  * a second approval gives 409;
  * withdrawal by someone other than the proposer gives 403.
* **Import and read-back:**
  * the shipped file imports whole: 201, label "13 of 88 rows Sample";
  * the stored rows are 26 thresholds, 6 advertising, 36 restrictions, 1 validity and 19 list entries, sha `b63f3776…`;
  * the `GET` read-back equals the file row for row (JSON key order aside).
* **Date edges (`ruleAt`, ON):**

  | Date | Result |
  |---|---|
  | 2025-06-26 | none |
  | 2025-06-27 | 3600 |
  | 2026-07-16 | 3600 |
  | 2026-07-17 | 3692 |

  Toronto's refusal is current on 2027-01-07 and gone on 2027-01-08. Validity is 6 on every date tested.
* **Values match the evidence:** all 26 thresholds, all 30 CMA rates, no refused CMA missing, caps of 10 and 20, small-employer count of 10, 28 and 56 days, and 6 months from 2024-05-01.
* **No collisions (BR-5):**
  * no overlapping identity inside the file;
  * a second set holding the same ON row is refused across sets (400), lower-case `on` included;
  * a mixed-case key is refused (400);
  * the test fixture `cs98r.test_rules` (ON, lm.high_wage) would collide, and the test deletes it first.
* **Release:** wp.family released (201). The snapshot carries all 88 rows; corporate rules are 49 KB of a 529 KB snapshot.

Verdict: Changes a475cf09d558f72ade37cfc93da99cdd4dfae679
