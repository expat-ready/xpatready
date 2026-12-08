# #5895 (RQ-02, the case rule as data): steps for the Lead (P-911: a lane cannot PATCH, label, mark ready or merge)

1. **Replace #5895's body** with `qa/reviews/claude-brave-babbage-b6f4dd.pr-body.md` (title on its first line is unchanged; `pr-body-check.py` exit 0 on it). The body on GitHub is round 1's.
2. **Post the staged line** (round 2: fresh Opus reviewer, its own context, diff-only c421e38f51..8cbedb077f, 0 Important, 1 Nit left (comment wording); round 1 `Reviewer: Changes c421e38f5107ae9d0f1c390eaf11fa40550bfa1c` already posted on the PR; review in `screens/RQ-02/review.md`; `check_case_rq02_case_rule.ts` 42/42, exit 0):
Reviewer: Approve 8cbedb077fad112ad09b79496f8b261edfaacc76
   The commit that stages this line changes only record files (this file, the body file, `screens/RQ-02/review.md`): no code after 8cbedb0.
3. Then mark #5895 ready and add `review: approved`. No migration, no shared contract, no risky path (REVIEW.md §5): it merges by itself on green.
4. Suite selection: `run-suites.sh --changed` selects ALL through a false link (`samples/case-rule.json` → `tools/provincial-streams-load.ts` → `start.sh`; that loader reads only `samples/provincial-streams/*.json`). Recommendation: a tool row for select-suites.mjs.
