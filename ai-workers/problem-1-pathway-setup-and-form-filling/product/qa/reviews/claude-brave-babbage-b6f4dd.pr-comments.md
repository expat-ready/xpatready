# #5895 (RQ-02, the case rule as data): steps for the Lead (P-911: a lane cannot PATCH, label, mark ready or merge)

1. **Replace #5895's body** with `qa/reviews/claude-brave-babbage-b6f4dd.pr-body.md` (title on its first line is unchanged; `pr-body-check.py` exit 0 on it). The body on GitHub is round 1's.
2. **Post the staged line** (round 2: fresh Opus reviewer, its own context, diff-only c421e38f51..8cbedb077f, 0 Important, 1 Nit left (comment wording); round 1 `Reviewer: Changes c421e38f5107ae9d0f1c390eaf11fa40550bfa1c` already posted on the PR; review in `screens/RQ-02/review.md`; `check_case_rq02_case_rule.ts` 42/42, exit 0):
Reviewer: Approve 8cbedb077fad112ad09b79496f8b261edfaacc76
   The commit that stages this line changes only record files (this file, the body file, `screens/RQ-02/review.md`): no code after 8cbedb0.
3. Then mark #5895 ready and add `review: approved`. No migration, no shared contract, no risky path (REVIEW.md §5): it merges by itself on green.
4. Suite selection: `run-suites.sh --changed` selects ALL through a false link (`samples/case-rule.json` → `tools/provincial-streams-load.ts` → `start.sh`; that loader reads only `samples/provincial-streams/*.json`). Recommendation: a tool row for select-suites.mjs.

## 8 Dec, fresh head after main merge (PR 6060 put `gates` on the PR head; acdbf9e had none)

The Lead steps above are done for acdbf9e. New head: a pure merge of main, `9a2b19c4a121bcaebe22a41a1e2c2c8a2f9e45e6`; `check_case_rq02_case_rule.ts` 42/42 exit 0 at it; `graph.mjs --check` 0; `count-any` 413 = base; `pr-body-check.py` PASS. `run-suites.sh --changed` selects ALL through the false link in step 4 and needs the demo database, so CI runs the rest. The staged line is `claude-brave-babbage-b6f4dd.approve` (P-964 staged path; this commit adds only that file and this one). Round 3 below is the fresh reviewer's, not yet copied into `screens/RQ-02/review.md` (a commit touching it would move the head off the staged line).

### Round 3 (merge of main only)

**Head:** `9a2b19c4a121bcaebe22a41a1e2c2c8a2f9e45e6`. I read only `git diff acdbf9e9..9a2b19c4` (P-277, the round-2 diff-only rule; P-293, a push after Approve is a diff-only round). The code under review is the same as at the round-2 Approve: between `8cbedb07` and `acdbf9e9` only the records changed (review.md, pr-body, pr-comments).

0 Important, 0 Nit, 0 Pre-existing.

What I checked:
1. **The merge is a pure merge.** Its parents are `acdbf9e9` and `8f299b92` (origin/main). There are no conflict edits.
2. **The PR's own changes are untouched.** `git diff acdbf9e9 9a2b19c4` over the 6 PR files (engine/runtime/case-rule.ts, samples/case-rule.json, tests/check_case_rq02_case_rule.ts, screens/RQ-02/review.md, and the two qa/reviews records) is empty. Main changed none of them since the old merge base `8dcbd813`. `git diff origin/main 9a2b19c4` touches only those 6 files (+484, −0).
3. **Main does not change anything the PR uses.** The engine imports only `samples/case-rule.json`. The test imports only `node:fs`, `node:path`, the engine and `tests/runtime/api.ts` (`recorder`, which main did not change). Main's changes near this code are `samples/demo-bookings.json` (not read) and an `otplib` devDependency, neither used here. Main's workflow changes (PIPE-CLEAN-REVERT, the "Revert" PR check; reviewer-gate.py, P-964) are process gates and do not read these files.
4. **Run at 9a2b19c4** (a detached worktree, no server, no database, US$0):
   * `tsx tests/check_case_rq02_case_rule.ts`: 42/42 passed.
   * A strict `tsc --noEmit` of the engine and the test: clean. There is no tsconfig under studio/ or engine/, so I ran an ad hoc check: `--strict --module nodenext --allowImportingTsExtensions --resolveJsonModule`.

The round-2 Nit 1 (comment at `engine/runtime/case-rule.ts:69`) is unchanged and stays a Nit. I do not raise it again here.

### Verdict
Approve.

Reviewer: Approve 9a2b19c4a121bcaebe22a41a1e2c2c8a2f9e45e6
