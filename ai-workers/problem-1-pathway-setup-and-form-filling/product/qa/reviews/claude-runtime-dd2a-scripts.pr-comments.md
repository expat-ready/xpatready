# #6512 comments for the Lead (gate lines a lane may not post, P-911)

## Gate lines, one per review round
* Reviewer: Changes ed614d2d138c64cdab1c79e80ac57d8454c5b90e (round 1; fixed in bf9800a2b0)
* Reviewer: Block 8e828d7a66906f67db56ba292dbee0da3dceb3fe (round 2; fixed in 2420d90bb1)
* Fresh reviewer: Changes 2420d90bb1a34d9a4aa61e90a61b5be128df1753 (round 3, a fresh whole-head review, REVIEW.md section 6; fixed in 398de8a839)
* Fresh reviewer: Approve 398de8a839ec3e7a150cfa47459b98500753dadc (round 4, the fresh reviewer's diff-only round 2)

Rounds 1 to 3 in full: `claude-runtime-dd2a-scripts.review.md`. Round 4 in full below (here, not in the review file, so the staging commit touches only this file and `.approve`, as reviewer-gate.py requires).

## Round 4 (fresh reviewer's round 2, diff only)

Head 398de8a839ec3e7a150cfa47459b98500753dadc. This is the fresh reviewer's second round, diff only (REVIEW.md §6.2):
`git diff 2420d90bb1..398de8a839`. That diff changes `tools/openapi.ts`, the `typecheck` line in `package.json`, the regenerated
`openapi.json`, the PR body and this file (round 3 committed word for word). Nothing outside it is raised. The PR is still not risky (§5).

**Summary: 0 Important, 0 Nit, 0 Pre-existing** (round 3's Important 2 and Nit 7 are both fixed; nothing new in this diff)

### What I checked (US$0, no suite run, no model call)
| Check | Result |
|---|---|
| `npx tsx tools/openapi.ts --check` | exit 0: "0 part(s) zod could not express", "138 place(s) marked", "ok openapi.json matches the contracts" |
| The 14 fields from round 3 | each is now `{"x-unexpressed-check": true}` in openapi.json (RecordMilestoneBody ×6, CancelMilestoneBody.reason, CaseDecisionBody ×4, CaseReasonBody.reason, CaseWithdrawBody ×2) |
| The 138 count | 138 by walking the parsed document, the same as the run prints |
| "24 places stay a bare {} because the contract declares z.unknown()" (header, PR body) | 24 empty schemas left in the document. Each traces to a `z.unknown()` in the contract: answer-keys `FamilyBody` fields and `expected` records (`contracts/answer-keys.ts:25`), eligibility gates fields (`contracts/eligibility.ts:10-14`), proposal-item `tree` and `facts` (`contracts/proposal-item.ts:25-48`), `review-proposals.DecideBody.payload`, `runtime.Reconfirm.value` (`contracts/runtime.ts:178`) and `workspace.AddsFiling.condition` (`contracts/workspace.ts:79`). True |
| Mutation: the new transform branch in `custom()` removed | 107 marked, `--check` exit 1 "stale". Restored: exit 0. The PR body's new mutation line holds |
| Validity (Ajv2020 from the installed node_modules, local check only) | 0 of 171 schemas fail the 2020-12 meta-schema |
| `npm run typecheck` with the new `NODE_OPTIONS` | exit 0, "PASS no new type errors (15 known, 0 fixed)". typecheck.mjs's `spawnSync` passes the environment on, so tsc gets the 12 GB heap, as in ci.yml:634 |
| Tree after checks | mutation reverted, `git status` clean apart from this file |

### Round 3 findings
* **2 (Important, silent loss, the transform part): fixed, at the root.** `tools/openapi.ts:40-41` now marks every pipe whose output side
  is a transform, which is the part `io: "input"` leaves out, alongside a refine on that side. The header (`:6-10`), the run's stdout line and
  the PR body now say what is marked and what stays a bare `{}`, and each of those claims matches the output (table above).
* **7 (Nit, typecheck heap): fixed.** `package.json` `typecheck` sets the same `NODE_OPTIONS` as CI, and the PR body says so.
* **4 (Pre-existing):** unchanged, logged as PR question 3.

Judgement rules (REVIEW.md §9) on this diff: 12 (every file belongs to DD-2a): yes. 80: yes. 92 (root cause named): yes. 105a: no breach found.

Fresh reviewer: Approve 398de8a839ec3e7a150cfa47459b98500753dadc
Verdict: Approve 398de8a839ec3e7a150cfa47459b98500753dadc
