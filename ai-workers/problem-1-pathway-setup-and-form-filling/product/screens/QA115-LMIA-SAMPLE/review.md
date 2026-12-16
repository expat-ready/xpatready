# Review: QA115-LMIA-SAMPLE (P-1025, QA-115): the "With an LMIA" sample shows only the LMIA-required case

Reviewer round 1, head `ca0bca334f39d07ef00853719e937f8cf246635e` (branch `claude/focused-mendel-2bxgew`, base origin/main `b98370b0e`).
Diff: `git diff origin/main...ca0bca334f`: `prototype/studio/api/src/demo.ts` (+19 −2) and the new `prototype/studio/tests/check_qa115_lmia_sample.ts`.
This is a runtime row, not a screen. The screen-review rubric and the journey test do not apply, because the PR changes no UI (no journey score).

**0 Important, 2 Nit, 0 Pre-existing**

## Does it meet the row
- **The row asks:** the "With an LMIA" sample shows one LMIA-required case, without the LMIA-exempt lines or the "not configured yet" header. **Met.** `releaseWithSources` (Demo › Start With an LMIA from its reviewed release) now filters c1-v3's `document_requirements` by `samples/programs.json` wp.family `drop_documents` (demo.ts:266-273). It works the same way as the two existing drop paths:
  - `loadSteps` (demo.ts:315-319) uses the same list, does the same "a name that matches no line stops the load" check and filters by exact `document_type`.
  - `features/checkpoint/combination/300-reviewed-release-documents.ts:35-46` reads the same list in the same way.
  
  On my isolated copy, `wp.lmia_inside` had 22 lines after the load. It had Copy of LMIA and Job offer letter, but no IMM 5802 line, no R204(c) line, no "Employment contract (LMIA-exempt job)" line and no post-graduation line. The header is absent: it lived only in an old sample note (see `tests/fixtures/screen01-work-permit-release.json`). Today it appears in no description or basis note.
- **Ordering and failure:** the unknown-name check (`fail` 500) runs before the run-once mark (`basisNote = STARTED_FROM_RELEASE`), so a bad sample file leaves nothing half-loaded. It runs inside `try/finally`, so `loading` is reset.
- **importConfiguration safety:** none of the four dropped names appears anywhere in c1-v3's `configuration.json` outside `document_requirements` (I searched every top-level key: rules, checks, derived_fields, sections, placements, structure, unresolved, review). The rules' `then` values are plain text, and checks do not reference document types. `engine/import.ts:72-86` builds document types and lines only from the filtered list, so nothing dangles.
- **Done when, "the demo and sample suites stay green":** I ran these on isolated copies (:4437 and :4438; each copy stopped afterwards, `test-copies.sh` lists none):
  - `tests/check_qa115_lmia_sample.ts`: 15 passed, 0 failed.
  - `acceptance/C5.4.test.ts`: 27/27. It still holds 17 numbers, Submit is refused and then goes through, Release 1 is a Demo release, and the audit regex still matches.
  - `acceptance/C3.16.test.ts`: 59/59.
  - `tests/check_s7_load.ts` (the existing wp.family QA-115 check): 23 passed.
  
  I did not run `tests/check_g2_answer_key_gate_firm.ts:72` or `tests/check_demo_off.ts:73`. Both call `/demo/release-with-sources` only outside the demo workspace, where `fail(DEMO_ONLY)` returns before the new code (demo.ts:257), so they cannot be affected.

## Is the test sound
- **Mutation B:** I removed the new filter (`const config = full`) in a scratch worktree. The result was 13 passed, 2 failed: both `wp.lmia_inside` exempt checks failed, with 26 lines. So the test catches the regression this PR fixes.
- **Mutation A:** I emptied `drop_documents` in `programs.json`. The result was 11 passed, 4 failed: the exempt checks failed on both wp.family and wp.lmia_inside.
- **No false pass found:**
  - The presence check requires both LMIA lines.
  - The exempt check requires `rows.length > 0`.
  - The header check requires non-empty words.
  - Lines are read from the database on the loaded combination, with `retired_at is null`.

## Findings
1. **Nit: the PR's mutation evidence does not match the mutation it names.** Bug class: evidence mismatch. The test header (check_qa115_lmia_sample.ts:7) and the builder's report say "drop_documents emptied → 13 PASS, 2 FAIL". On this head, emptying the list gives 11/4, because the fixture path reads the same list. 13/2 comes from removing the demo.ts filter. Fix: in the PR body, report the two mutations with their own counts (filter removed: 13/2; list emptied: 11/4).
2. **Nit: the same recursive "find wp.family's drop_documents" now exists three times.** Bug class: duplicated lookup. The copies are demo.ts:90-97 (`lmiaDropDocuments`), `300-reviewed-release-documents.ts:35-39` (`dropOf`) and, indirectly, `loadSteps`' walk. Fix (optional): export one helper (for example from `features/checkpoint/_constants.ts` beside `SAMPLES`) and use it in both places. Then a future rename of the key cannot leave one path silently returning `[]`. Today an empty result only shows up as the exempt checks failing, not as a load error.

## Questions (left-out work, P-582)
- The audit check (check_qa115_lmia_sample.ts:57) accepts any count, including "0 document lines". It would be firmer if it expected the number of entries in `drop_documents` (4). This is not blocking: an empty list already fails the exempt checks.
- `releaseSha` stays `rel.configuration_sha256` of the full c1-v3, while the imported rows are a subset. The `loadSteps` fixture path has done the same since QA-115, so nothing new here. If provenance should say "c1-v3 less 4 lines", that needs its own row.

Reviewer: Approve ca0bca334f39d07ef00853719e937f8cf246635e

## Round 2 (diff only, P-277): `ca0bca334f..772dd7916d`
**0 Important, 0 Nit, 0 Pre-existing** (no new findings)

The diff touches three files. The two records files (the PR body and this review) are skipped, as §2 says. The only code change is in `tests/check_qa115_lmia_sample.ts`, which changes 3 lines:
- **Nit 1: fixed.** The header (lines 7-8) now gives each mutation its own count: filter removed gives 13/2, list emptied gives 11/4. These match what I measured in round 1.
- **Question, audit count: taken up.** Line 57 now requires `\b4 document lines ...`. The audit line prints `drop.length`, so an emptied or misread drop list now also fails this check, not only the exempt checks.
- **Nit 2: kept, with a reason in the PR body (line 37).** I accept the reason: the PR stays within the loader the row names, and a missed key now fails loudly through the 4-line audit check.

I did not rerun the suites. The code diff only changes a comment and tightens a regex, and the coordinator reports 15 passed, exit 0.

Reviewer: Approve 772dd7916df50ac120a7c7ca7e1f757725e24abe
