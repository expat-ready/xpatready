# Review round 1: QA-1140 an adult is not asked the "If under 18" questions (forms, engine fix)

Branch `claude/serene-clarke-pi642s`, reviewed commit `b59fcf4b7d099cd8928836267fbbfb80035a23ac` against main
`3bc0a01d70` (merge base). The branch head `6731572f44` adds only the PR body. Rules: root `REVIEW.md`. Not a risky PR
(§5): no money, permissions, schema, migration or CI file in the PR's own diff (`pr-suites.yml` and the other non-studio
files in `origin/main..b59fcf4b7d` are main moving on, not this PR).

**0 Important, 1 Nit, 0 Pre-existing**

Journey test (`journey-test` skill): not applicable. This is an engine fix with no screen of its own, and the tech
lead's brief says not to walk screens. No journey score. I checked behaviour through the two checks below and a scratch
script against `falseAtAnyAge`.

Fix type: **root cause.** The fault was in how deciders are worked out: a `cannot_tell` age guard turned the
condition's other facts into deciding questions. The fix decides it once, in the shared decider path (`notYet`, used at
all four `addDecider` calls), and does not special-case the two questions.

## What I ran
* `tsx tests/check_forms_qa1140_minor_questions_pure.ts`: **10/10**, exit 0.
* `tsx tests/check_forms_qa1140_minor_questions.ts 4451 xr_studio_forms_q1140` on the isolated copy (never :4400):
  **4/4**. The adult (40) and the 19-year-old get `[]`, the child (10) gets `["person.travels_with","person.custody"]`,
  and the officer still sees `case.application_date`.
* Scratch script (in the scratchpad, not committed) calling `falseAtAnyAge` directly. Results are in the findings and
  checks below.

## Done when
| Clause | Pass | Fail-guard | Verdict |
|---|---|---|---|
| QA-1140's own line passes | server check lines 1–2 (adult, 19) | lines 3–4 (child still asked, date still asked) | Met. I ran the server check on this branch. The PR records the on-main result as 2/4 with the engine change stashed. That is consistent with the diff: without `notYet`, nothing else stops the adult's facts from being added. |
| A new check that fails on main | pure check | pure check fail-guards (child, one day short of 18, a 15-year-old with an 18–21 window, no DOB, date answered, a day count) | Met. On main the pure check fails at import (`falseAtAnyAge` does not exist). The server check is the behavioural proof that main fails. |
| The minor's own lines still work | child (10) asked, line 3 | — | Met. I did not rerun `check_qa_r3_minor_principal.ts` or the C6.4 pack myself. |

## Checks asked for

**The yearly-sampling argument.** `ageInYears` (`contracts/rules.ts:78`) is integer-valued and goes up by exactly one on
each anniversary. So when the reference date is `from + k years` (same month and day), the age is `age(from) + k`, and
the samples k = 0..100 meet every whole age from `age(from)` to `age(from)+100`. Comparisons can only see whole ages, so
no age in between is skipped. Edge cases:
* **`from` itself:** sampled at k = 0. The pure line "turned 18 today" is settled false, and "one day short" is not.
* **Births on 29 Feb:** correct. From 2027-02-28 with a birth on 2012-02-29, `eq 15` is not settled. The age steps
  14, 15, 16 … because `ageInYears` counts the birthday as 1 Mar in common years.
* **Time of day:** `today` from `new Date()` is cut to its UTC date. From 23:30Z with an 18th birthday the next day,
  `lt 18` is not settled. Correct.
* **29 Feb as `from`:** a gap. See N1.

**Can skipping a decider hide a fact a condition needs?** No. `falseAtAnyAge` returns true only when `evaluate` returns
a hard `false` for every sampled date, with the other facts still missing. `evaluate` uses Kleene logic for
`and`/`or`/`not` (`rules.ts:122-124`): a `false` with a fact still missing stays false whatever that fact turns out to
be. I ran `not(and(lt 18, x))` and `or(lt 18, x)` for an adult; neither is settled (both correctly return false). For
mixed age and other facts, the other facts only drop out when the age part forces the result. A derived field with a
missing input (no DOB) gives `cannot_tell`, so nothing is settled (pure line). If any non-age worked-out field is waiting
on a date, the function returns false (`condition.ts:29`). `exists` on a missing fact is `false` without being listed as
missing, but that is the evaluator's semantics on main too. Since `falseAtAnyAge` just answers "what the plain
evaluation says once any future date is in", it cannot hide a fact that the dated evaluation would ask.
`render.ts:215` also keeps the reference date as a decider. So in the worst case a fact is asked later, after the date is
in, and is never lost.

**P-319 (no program, form or fact names in engine code).** Met. The engine code reads the release's
`derived_fields` (`executable`, `reference`, `calculation`) and names only the contract's calculation id `age_in_years`.
`case-checklist.ts:174` already does the same. The program and question words appear in comments only.

**Other callers of the deciders.** Preview's `deciders` list and `deciding_questions` count (`render.ts:380, 385`) now
show fewer entries for adults while the date is unanswered. That is the intended change: the date is still counted.
`keepAnswered` (QA-149) is unchanged, so an answer an adult already gave stays visible and can be changed. Form
applicability (`ageGate`, `min_age`) is not touched. `lineCondition` (`render.ts:24-33`) passes only the first
undecided subject's `missing`. With the fix, an adult listed first under a multi-subject kind is settled to "ask the
date first", and the next subject's facts are reached once the date is in. On main they were not reached before either
(main asked the adult's facts instead), so nothing gets worse.

## Findings

**N1. Nit: the yearly samples skip an age when `from` is 29 Feb, and stop after 100 years** (bug class: calendar edge,
off-by-one in sampling). `engine/eligibility/condition.ts:32`. `setUTCFullYear` on 2028-02-29 + 1 rolls over to
2029-03-01. So for a person born 2011-03-01, the samples read 16 (2028-02-29) and then 18 (2029-03-01), and age 17 is
never tried. Scratch run: `falseAtAnyAge(eq person.age_years 17)` → `true` from 2028-02-29, `false` from 2028-02-28. A
condition true at exactly one age, together with another fact, would be settled false for that person on that one day.
In the same way, a newborn with `gte 101` is settled false (horizon ages 0–100). The doc comment's "meets every age the
person can have" is therefore not quite true. Safe to leave: no condition in the release is a single-year window, it
happens only on 29 Feb, and the date stays a decider, so the fact is asked once the date is in. Fix: if `from` is 29 Feb,
start from 28 Feb (this errs towards asking). Or put the whole age `age(from)+k` straight into the facts instead of
sampling dates, and word the horizon in the comment.

## Questions (left-out work, P-582)
1. **The "from today on" assumption is generic code, but it only holds for a future reference date.** `notYet` treats
   every executable worked-out field with a `reference` as a date that is today or later. That is true of
   `case.application_date`, the only age reference in the current releases (I checked `p2/config/c1-draft-1-live.json`
   and `tests/fixtures/screen01-work-permit-release.json`: every other reference date feeds a `days_until`, which is
   excluded). However, `api/src/worked-out.ts:21` lets a Configurator user choose "Age in whole years" worked out from
   any case-group date. If that date is in the past (for example an entry or marriage date), an "under 18 then"
   condition would be settled from today's age, and its other facts would wait until that date is answered: deferred,
   not lost. This extends the PR's own Question 1 (a past application date). For the tech lead: keep, or record a row to
   limit the sampling to references the release marks as future (or to sample from the earliest allowed date).

**Verdict: Approve.** There is no open Important.

Reviewer: Approve b59fcf4b7d099cd8928836267fbbfb80035a23ac

## Round 2 (diff only: `b59fcf4b7d..a9fdb00dd1`, P-277)

**0 Important, 0 Nit, 0 Pre-existing.** No new findings. Nothing outside the diff was raised.

**N1 is fixed, at the root cause.** At `engine/eligibility/condition.ts:33-36` the start date is now `from`'s UTC date,
and 29 Feb moves to 28 Feb. Ages are sampled up to k = 130.
* Every sample now falls on the same month and day each year, so for any birth date (1 Mar or 29 Feb included)
  `ageInYears` goes up by exactly one per sample.
* Moving to 28 Feb can only add an earlier, lower age (it errs towards asking), so it never settles more than before.

The comment no longer says "every age"; it now states the range from today's age to 130 and gives the 28 Feb reason.

**Proof:**
* Pure check: 12/12. The two new N1 lines are a leap-day `eq 17` and a newborn's `gte 101`. Each fails on `b59fcf4b7d`:
  my round-1 scratch run gave `true` for both there, and now gives `false`.
* Server check on :4451 (the copy restarted on the fix): 4/4.
* The PR body adds my round-1 question to its Question 1. The screen01 evidence file nets to zero in this range.

**Verdict: Approve.**

Reviewer: Approve a9fdb00dd1927a9dba4e3c1d9a57d833950d54dc

## Round 3 (diff only: `eb023ea2..daa583a3f2`, a fresh reviewer, 14 Dec)

**0 Important, 0 Nit.** One pre-existing point is outside the diff.

Behaviour is unchanged. `{ ...tree }` followed by `delete node.subjectKind` copies the same keys in the same order. It deletes from the copy, so `tree` is not mutated. `JSON.stringify(node)` and the evaluate input are byte-identical. eslint on `condition.ts` exits 0, so the `_k` finding is gone. The pure check passes 12/12.

The `utc-day` reason (`condition.ts:39`) is true. `on` is a midnight-UTC day built from `from`'s UTC date. `from` is render's `today`, the same UTC day that `ageGate` reads. `ageInYears` compares Y/M/D parts. This is not the firm's-local "now" cut that LR-138 targets. The reason matches the existing `corporate-rules.ts:14` and `case.ts:664`.

No new explicit `any` and no new suppression: the file's count is 2 before and after.

Pre-existing (`render.ts:106`, `:70`): the engine takes "today" as the UTC day. Between 00:00 and 05:30 IST, someone whose birthday is that local day is one year younger. This change follows that convention and adds nothing to it.

**Verdict: Approve.**

Reviewer: Approve daa583a3f2b3df13c1c6031234bdbf3e84a41ecc

## Round 4 (diff only: `1e2aa38096..4a207dfae5`, a fresh reviewer, 14 Dec)

**0 Important, 2 Nit.** pr-suites part 3 (run 49278912899) failed on this PR's own suite. `run-suites.sh` takes the first line naming `studio/tests/<file>` as the suite's run. Here that was the bare `tsx` line, so the suite ran with no isolated copy and stopped: "Database not reachable … Setup missing". The fix:
* The header is now one usage line. It matches run-suites.sh's grep and regex: name `forms_q1140`, port 4451.
* The suite now resets its copy and loads the configured checkpoint itself (lines 13-15). The block is character for character the same as `check_b155_siblings.ts` lines 50-52: it refuses :4400, and it checks both statuses before `needVisitorVisa()`.
* The four assertions are unchanged. The two fail-guards only pass if the checkpoint holds `vv.single` with the "If under 18" conditions.
* Builder's run: `run-suites.sh --only check_forms_qa1140_minor_questions.ts` PASS 4/4 (135 s). The reviewer did not re-run it.

Nits:
* `m3.ts:54`: the "Setup missing" hint would now point to the wrong fix. The same is true for b155.
* `--ttl 30` was dropped. The runner ignores it.

**Verdict: Approve.**

Reviewer: Approve 4a207dfae50a3b2a4056b81f21b5e23936e26db0
