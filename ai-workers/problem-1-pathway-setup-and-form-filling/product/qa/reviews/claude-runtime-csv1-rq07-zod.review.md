# Review: claude/runtime-csv1-rq07-zod (row CSV1-RQ07-ZOD, item R1.3 case links)

Head reviewed: `6ce97edafb3cdb4772d7677bb5553c830a61a3b7`, against origin/main `59ed8fbe08`. Round 1 (full review, REVIEW.md §6).
Not a screen, so the screen-review and journey-test skills do not apply: there is no journey score.

**0 Important, 1 Nit, 1 Pre-existing**

## What the diff does
* `studio/api/src/features/case-links.ts:27-31`: `link` runs `CaseLinkBody.safeParse(b ?? {})` and on failure answers
  `problem(FIELD_ERROR_STATUS /* 422 */, …, { code: "INVALID_BODY", fields: fieldsOf(body.error) })`. This is the same
  pattern as `features/case-at-risk.ts:47-48`. Only `body.data` goes to `CaseLinks.link`. `problem()` throws (`never`),
  so no code runs after a refusal.
* `studio/tests/check_case_rq07_case_links.ts:174-186`: three lines call the real controller with a stubbed service:
  a missing `toCaseId` gets 422 naming it, a malformed one gets 422 naming it, and in both cases the service is never reached.
  A correct body does reach it.
* The Touch list is kept: only the controller, the RQ-07 check and the PR body changed (`git diff --stat`). `ALLOW` in
  `check_csv1_inputs.ts` is unchanged.
* Not risky (REVIEW.md §5): the permission keys (`@PermissionKeys("agent/case:edit")`) are unchanged, and there is no schema, migration or CI change.

## Evidence (re-run by the reviewer)
* `check_csv1_inputs.ts 4799 x` at the head: `110 inputs; 0 unparsed`, **31 passed, 1 failed**. The one failure is DW3, because no copy runs on :4799 (expected, as the brief says).
* The same check with only `features/case-links.ts` put back to origin/main: `1 unparsed`, and line 3 FAILs with
  `["features/case-links.ts POST /api/runtime/cases/:id/links body"]`. So the check fails without the change and passes with it.
* The RQ-07 lines would fail without the change: the old controller passes the body to the stub, so `reached === 1` and the
  status is 200, which fails both "route fail" lines. The builder's mutation line in the PR body says the same.
* The builder's isolated-copy runs (csv1 100/0, RQ-07 26/26, typecheck) were not repeated here. The DB-backed lines need a running copy, and types are CI-enforced (§2).

## Root cause or symptom
**Root cause, for the rule CS-V1 (every case-side body parsed by its zod schema; STANDARDS §6).** The route now parses the
body itself, so both the rule and the check are met at the door. The check's blind spot stays. It does not count a parse
inside a one-argument helper in the service (`api/src/case-links.ts:30-35 parsed()`), which is why main went red. That
blind spot made the red visible but did not cause a wrong answer, so it is not a finding. It is listed under Questions.

## Findings
1. **Nit — test proves less than its name** (`check_case_rq07_case_links.ts:181-184`). The words "nothing written" with
   `count() === rowsBefore` prove nothing on their own: the stubbed service cannot write. The real proof is `reached === 0`.
   Fix (optional): drop "nothing written" from the two line names, or keep it and say the proof is that the service is not called.
2. **Pre-existing — two answers for one bad body** (`api/src/case-links.ts:30-35`). The service's own `parsed()` still
   answers **400 `INVALID`** with the first field only. Over HTTP the route now answers **422 `INVALID_BODY`** with all
   fields. So the existing DW1 line (`check_case_rq07_case_links.ts:95-96`, "a kind not on the list (400) … an unknown
   field (400)") now describes only a direct service call. Over HTTP the same bodies get 422. This file was outside the
   Touch list, and the builder raised it in the PR body. Fix in a later RQ-07 row: drop `parsed()` (the service takes the
   parsed `CaseLinkBody` type), or make it 422, and rename DW1's "(400)" wording. Self-link (400 `SELF_LINK`), 404 and 409 are unchanged.

## Questions (left-out work, P-582)
* The finder blind spot in `check_csv1_inputs.ts` (a service-side parse through a local helper is not followed) is not a
  bug while every route parses at the door. The Lead may want a register line if the rule should accept a service-side parse.
* The 400 → 422 change for a bad link body has no client yet (part 2's screen is not built). Part 2 should expect 422 `INVALID_BODY` with `fields`.

Reviewer: Approve 6ce97edafb3cdb4772d7677bb5553c830a61a3b7

## Round 2 (diff only, P-277: `git diff 6ce97edafb..bc0ab2af00`)

Head reviewed: `bc0ab2af005bae5c4922762912efb38e85c54bda` (one commit on top of round 1's head).

**0 Important, 0 Nit, 0 Pre-existing** (no new findings; round 1's Pre-existing 2 is unchanged and stays with a later RQ-07 row)

* **Round 1 Nit 1 (test proves less than its name): resolved.** `check_case_rq07_case_links.ts:181,183` now read "… is 422 naming
  toCaseId and never reaches the service (so nothing can be written)". The name now rests on the real proof (`reached === 0`),
  which the assertion still checks; `count() === rowsBefore` stays as a harmless extra.
* **No code changed beyond those strings.** The only `.ts` change is the two `ok(...)` names; the assertions and the third
  ("route pass") line are byte-for-byte the same. `features/case-links.ts` is untouched. So round 1's evidence still holds; no re-run was needed.
* **Body file moved to the opener's place.** It is renamed (R079) from the repo-root `qa/reviews/` to
  `product/qa/reviews/claude-runtime-csv1-rq07-zod.pr-body.md`, the path `qa-pr-opener.sh:80` reads
  (`$P/product/qa/reviews/${BRANCH//\//-}.pr-body.md`); the root copy is gone, so OPENER-ROOT-BODY no longer applies.
* **Body is accurate.** The quoted line names match the test. The reworded Mutation line ("reasoned by the builder and by round 1's
  reviewer, not run on a copy") matches round 1's Evidence, which reasoned it and did not run it. The new Review section reports round 1
  correctly (Approve 6ce97edafb, 0 Important, 1 Nit, 1 Pre-existing) and says what this commit fixes.
* **Round 1's report is committed** at `product/qa/reviews/claude-runtime-csv1-rq07-zod.review.md`, unchanged from what round 1 wrote.
* Still not risky (REVIEW.md §5): there are no permission, schema, migration or CI changes in this diff.

Reviewer: Approve bc0ab2af005bae5c4922762912efb38e85c54bda
