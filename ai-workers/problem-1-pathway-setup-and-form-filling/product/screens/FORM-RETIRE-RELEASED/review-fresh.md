# Fresh review: FORM-RETIRE-RELEASED (forms, C3.7), PR #6972

Fresh reviewer (REVIEW.md §6, Rounds and when to stop): no earlier round on this PR. I reviewed the whole head
`c3877cd084df95ef658f42f4ce89ddc24ce2fdbe` against origin/main `5aebbcb22b` (`git diff origin/main...HEAD`). I did not
read the earlier `review.md` before reaching this verdict.

**0 Important, 2 Nit, 1 Pre-existing**

## What I verified (US$0, live AI off, port 4400 not used)
* `npx tsx --tsconfig api/tsconfig.json tests/check_forms_minor_f1.ts` on the head: 22 passed, 0 failed, exit 0.
* Mutation: I swapped in main's `api/src/form-uses.ts` and ran the suite again. It exited 1 with 20 passed and 2 failed: "released and used by a draft: Delete names the draft…" and "never 'it is retired' on Delete while Retire is refused". I restored the file with `git checkout`, and `git status` was clean. This matches the PR body's claim.
* `run-suites.sh --only "check_forms_s4_finder.ts"`: PASS, 145/145, exit 0 (ports +12000).
* I probed `formCan` directly with a scratch script outside the repository:
  * approved + released + used by a draft: "Still used: … Remove it there first, then retire it: its approved official file is kept, never deleted."
  * released + retired line + draft: the retired-line words keep their priority.
  * released + used only by a latest release (`retireOk`): Retire is open, and Delete says "It was released, so it is retired…".
  * released + retired: Retire says "It is already retired."
  
  All four are consistent. None reaches a dead end where Delete points at a Retire that is refused.
* Other tests that assert on the Delete or Retire words (grep for "never deleted", "retire it instead", "retired line" and "Still used"):
  * `check_forms_s4_finder.ts:279,281,317,359`
  * `check_forms_s4_runs.ts:179`
  * `check_c119_library_items.ts:41`
  
  Each one matches either on a substring that the new sentence keeps or on a path the change does not touch (unused forms, the 409 detail from `library-items.ts`). They still hold, and s4_finder was re-run above.
* The row's spec is in BACKLOG.md:2077. The `task-spec.py FORM-RETIRE-RELEASED` tool answers "no Release 1 row", so I read the row directly. The row asks for a check line per case (released + used, released + unused) on `formCan` and on the Form library row, and for main's `formCan` to fail the new line. The PR meets all of it: tests/check_forms_minor_f1.ts:58-67 covers both cases on `formCan` and through `rowActionOf`, and the mutation fails.
* PR body claims: the mutation counts, the reasoning in the "What could break" paragraph and the "`rowActionOf` unchanged" claim are all true. The suite counts for s4_runs, w1_structure_r3, library_browser and typecheck come from the builder. I did not re-run them because the s4_finder re-run and the grep above cover the words they read.
* Journey test: the change has no new screen surface. `rowActionOf` and the Retire words are unchanged, and the new Delete words show only in a 409 and in the re-check when a Delete change is approved. So I did not run a new live journey; the builder's journey-test report for this row stands. Score from the code path: 8/10. The greyed Retire on the row names the draft, and the one remaining rough edge is the wording in Nit 1.

## Findings
1. **Nit**: `api/src/form-uses.ts:61`. Bug class: mixed-tense wording (rule 105b, wording). When Retire is refused, the Delete reason now reads "…then retire it: it was released, so it is retired, never deleted…". The sentence no longer dead-ends, but "so it is retired" still sounds like a present-state claim about a form that is not retired yet. A clearer clause would be "it was released, so it can only be retired, never deleted (…)". This does not block.
2. **Nit**: `tests/check_forms_minor_f1.ts`. Bug class: unpinned changed path. Removing `!wasReleased &&` in `form-uses.ts:63` also changes the approved + released + used case, which is the common one because all six released sample forms are approved. On main that case said "Its approved official file is kept…: retire it instead" while Retire was refused (the same dead end). It is now fixed, which I checked with the probe above, but no line pins it. The PR body already proposes this as row FORM-RETIRE-APPROVED-PIN, so this is not a new request.
3. **Pre-existing**: `api/src/form-uses.ts:63`. Bug class: impossible instruction. When a form's only use is a latest release, the `blocking.length` fallback tells the person to "Remove it there first", which nobody can do to a release. The PR body already proposes this as row FORM-RETIRE-LATEST-RELEASE-WORDS, and this PR does not touch that branch.

The PR fixes the root cause (a missing `kept` reason for released forms in the "remove it there first, then retire it" branch), not just the symptom.

## Questions
None. The work this PR leaves out is already named as two proposed rows in its body.

**Verdict: Approve** (no open Important)

Fresh reviewer: Approve c3877cd084df95ef658f42f4ce89ddc24ce2fdbe
