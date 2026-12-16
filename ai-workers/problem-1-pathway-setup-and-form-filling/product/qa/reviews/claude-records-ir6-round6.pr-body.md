Title: records: IR-6 round-6 review records for #5724 (review.md round 6, PR body batch #5829 read)

**Records only (Lead 56).** https://github.com/expat-ready/xpatready/pull/5724 (IR-6) merged at 01:54 IST, 8 Dec, while these two records commits were held locally: the B193 push guard refuses a push while the PR is queued. They are cherry-picked here from `claude/screens-ir6-build`, changed only in their records files. No app code, no test, no migration.

## Explainer
What changed: #5724's round-6 review records reach main.
* `product/screens/IR-6/review.md`: Round 6 (a fresh reviewer, diff only: the K13 words fix f700cfb), **Approve**, 0 Important, ending `Fresh reviewer: Approve f700cfbced86bc01a310b070951fe2cecb8349bd` (from bc68b10).
* `product/qa/reviews/claude-screens-ir6-build.pr-body.md`: the batch #5829 read (run 47862339977), the full run on 1694ca5 (`ci` run 47888181387 and pr-suites run 47888181323, green), the `Batch failures covered:` line, and the staged Approve on f700cfb (from 081fa03).

Why: the records stay with the merged work (P-557); the same text is on #5724 as https://github.com/expat-ready/xpatready/pull/5724#issuecomment-7493133605.
What could break: nothing that runs (two Markdown files).

## Plan
1. Cherry-pick bc68b10 and 081fa03 onto origin/main (done, no conflict). 2. This body file (done). 3. Push; the qa PR opener opens it as a records PR.

## Done when; stop after 3 tries on any failing step
* The PR changes only the three Markdown files above (the two records files and this body file), and `pr-body-check.py` passes.

Mutation: not applicable (records only, no rule changed).

Duplicate check: no open PR carries #5724's round-6 records; #5724 is merged.
Docs read: none.
Card unchanged: records only, no entry point, table or test changed.
Cost: US$0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKou6Dn5rDxoGYsJ8Azx
