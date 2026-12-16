# PL-16-RELAND: fresh whole-head review

Branch `claude/busy-maxwell-91l9xj`, head `4dc4b10fb61e85264697c93559a7b07331e80275`. Reviewer: a fresh context that did not build it and had no earlier round on this PR (REVIEW.md §6.3). Live AI off, US$0. My ports: 4441 and 4442 (screens range), never 4400.

**0 Important, 2 Nit, 1 Pre-existing**

## What I checked
* **The re-apply is #5900 unchanged.** `git diff 4bb0c05199^ 4bb0c05199` is byte-identical to `git diff 20f7a44f5d 20f7a44f5d^` (the revert, reversed). The branch sits on `f4e7d47579` (#5971). #5900's own code was reviewed in three rounds (`review.md`, `review-fresh.md`), and the Lead accepted I1 in `challenge.md` (Lead 62, follow-up row PL-16c). I read that code for regressions only and found none.
* **The fix diff** (`git diff 4bb0c05199 HEAD`): `acceptance/lib/m3.ts` `sample()` and `picked()`, the four new checks in `tests/check_pl16_client_words.ts`, and the r1c locator.

## Root cause: confirmed
The builder says the app round-trips India and the shared test helper put Afghanistan. I confirmed this in three ways:
1. **No app code falls back to a list's first entry.**
   * `engine/runtime/case.ts:166-185` `optionsOf` returns a list or null. It never picks a value.
   * `engine/runtime/client-words.ts:28-35` `countryOptions` only builds and sorts the list.
   * `web/src/runtime/questionnaire.tsx:331-336`: the select starts on an empty "Choose…" option. A saved value that is not on the list gets its own option (`savedLabel`, line 29) and is never swapped for another country.
   * `p5/transforms.ts:83-104` `codeFor` returns null when nothing matches, never `opts[0]`.
   * I also ran every country on the three lists through `codeFor` against the form's own box: IMM 5257 citizenship, birth and travel document; IMM 1294 birth; IMM 0008 birth and issue; IMM 5710 citizenship. Each one fills its own country's line. 0 wrong lines on all 7 boxes.
2. **The old helper caused it.** At `4bb0c05199`, `m3.ts` `sample()` began with `q.options?.length ? q.options[0].key`. Since PL-16, the three country facts come with an A-to-Z list, so `fillEverything` put "Afghanistan" / "AFG". That matches the CI failures named in the body.
3. **The new test fails on the bug.** I put `sample()` back to `q.options[0].key` and ran `check_pl16_client_words.ts` on my own copy (4442): **57/58, exit 1**. The failure is "PL-16-RELAND fail (#5900's bug) … read back as India". I restored the file, and the working tree is clean. With `picked()` also put back to the first entry, the pure check fails too, so the builder's 55/58 is plausible.

The brief asks for a fix "at the root cause in the country mapping". The app's country mapping has no fault, and the faulty mapping was the helper's Sample answer. This is a root-cause fix, not a symptom fix: the helper no longer gives a first entry for a country list.

## Done when: re-run on this head
| Check | Result |
|---|---|
| `check_pl16_client_words.ts` (run-suites `--only`) | PASS 58/58. RELAND lines 26, 27, 32 and 33 pass: India / "IND" put and read back in the client and Agent views; Kenya / "KEN" in the middle of the list reads back and fills "KEN (Kenya)". |
| `check_qa165_readiness_paths_api.ts` | PASS 9/9 |
| `check_qa165_taiwan_israel_api.ts` | PASS 11/11 |
| `check_qa395_q8a_counts.ts` | PASS 9/9 |
| `runtime/check_runtime_r1c.cjs` (isolated `rvpl16` :4441 + `setup_visitor_visa.ts`) | 140/141. The criminal-history walk passes (line 78). The one FAIL is the case-page budget: 1192 ms against 1 s, at load 2.1 on 4 cores. See P1. |
| Mutation line under Done when | Present. I reproduced it (above). |

## Findings
**N1 (Nit, duplicate type fields).** `prototype/studio/acceptance/lib/m3.ts:133`: `type Q = SampleQ & { …fact, value_type, shape, options, countries … }` lists again five fields that `SampleQ` already has. The repeated `options: { key: string }[]` is narrower than `SampleQ`'s, and the intersection hides that. Fix: `type Q = SampleQ & { subjectId; collected_from; required; hidden; group; fills; answer; rows }`.

**N2 (Nit, test name overstates).** `tests/check_pl16_client_words.ts:84-85`: the pure fail case shows that an answer the list does not hold is sent as it is. It does not show "never the first entry" for a list that holds the family's answer: the "India / IND" check above it does that. Fix: rename it to "an answer the list does not hold is sent as it is" (wording only).

**P1 (Pre-existing, timing budget on a shared machine).** `tests/runtime/check_runtime_r1c.cjs`, the budget step "first view of the case page under 1 s". It fails here at 1192 ms (best of 3) at load 2.1. The body reports that origin/main fails the same line on this machine (1288 ms). The diff touches only a locator in r1c, and the case page's load path is #5900's, reviewed before. I did not re-run origin/main myself. CI on the head decides. No fix in this PR.

## Questions (left-out work, REVIEW.md §1, P-582)
* **Same bug class elsewhere: a Sample answer that is the first list entry.** Other suites keep their own local copy of `sample` with `q.options[0].key`, so on a country fact they now put "Afghanistan":
  * `tests/runtime/check_runtime_r1d.ts:170`
  * `tests/runtime/check_runtime_r1c.cjs:406`
  * `tests/qa/check_qa_golden_2.cjs:186`
  * `tests/qa/check_qa_r1d_walk.cjs:32`
  * `tests/runtime/check_case_engine.ts:162`

  None of them checks for India today, so they pass. If one later checks the Sample family's country, it breaks the same way. The tech lead may want a row to make them import `m3.sample`. This is not a finding against this PR.

## Journey test
Report: `journey-test-reviewer-2026-12-08-reland.md`. **Score 9/10, pass**: speed ½ (P1) and error recovery ½ (I did not walk a failed save).

## Verdict
No open Important. The PR is not risky (no money, permissions, schema, migration or CI files), so §5 does not apply. **Verdict: Approve.**

Fresh reviewer: Approve 4dc4b10fb61e85264697c93559a7b07331e80275
