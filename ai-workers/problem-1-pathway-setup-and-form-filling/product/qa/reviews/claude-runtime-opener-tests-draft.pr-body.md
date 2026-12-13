Title: records: OPENER-TESTS-DRAFT — proposed for the tech lead: a builder branch of test files opens as a draft (Lead 7 on #6886; the tools change is at aaa589a490, reverted here by P-314)

**A proposal, not a change.** I built and tested the change at aaa589a490: `product/tools/qa-pr-opener.sh` and its test `product/tools/check-qa-pr-opener.sh`. The Stop check (P-314, `stop-check.sh`) then refused it, because `product/tools/` is the tech lead's area for every lane but the Lead's. So this branch reverts both files and keeps only this body. The change is for the tech lead to take as it is (`git diff aaa589a490~1 aaa589a490`, 2 files, +18 −2). It is a pipeline file, so the founder merges it. No app code. US$0.

## Explainer
What changed: the qa PR opener used to open a builder's branch **ready** when it changed only `studio/tests/` and `product/qa/` files, because the P-915 records rule counted test files as records. A ready PR joins the merge queue as soon as its checks are green, before the reviewer has read it. That is how https://github.com/expat-ready/xpatready/pull/6886 (TEST-FLAKES-17, 9 test files) was queued at 17:15Z, and its Approve came at 18:2xZ. Now a builder branch that holds a test file opens as a **draft**, and the ready-opener marks it ready once the reviewer's Approve names its head (P-917). qa's own PRs are unchanged.
Why: Lead 7's ruling on #6886: "Test files change what a gate proves, so they need the reviewer first."
What could break: a qa hand-over branch whose newest commit is not `qa:` and whose body Title is not `qa: …` would now open as a draft. Before, it opened ready.

## Plan, and one deviation from the ruling (said, not silent)
The ruling: drop `"$P/prototype/studio/tests/"*` from the P-915 records case (line 70) only, and keep it in the qa case (line 65). Taken literally, that breaks an existing self-test, "P-915: qa branch whose newest commit is not 'qa:' (a hand-over) -> opens ready from its body file". That branch holds `studio/tests/qa/j.ts`, and its only route to ready is P-915, so it would become a draft. That goes against the ruling's own aim, "qa's own test PRs stay ready". So test files still count as records for P-915 only when the PR's title (the body file's `Title:` line, else the commit subject) starts with `qa:`. Any other builder title (`runtime:`, `screens:` …) makes the branch a draft. The qa case on line 65 is unchanged. If the Lead prefers the literal version, it is a 2-line change: drop the `case "$title"` line and keep `testsf` as not-records always. The hand-over test would then need to expect a draft.

## Done when; stop after 3 tries
(For the proposed change at aaa589a490. This PR itself holds only this body.)
`bash product/tools/check-qa-pr-opener.sh` passes with 3 new cases:
* a builder branch touching only `studio/tests/` and `product/qa/` opens as a **draft**;
* a `qa:` branch with the same paths still opens ready;
* a records-only builder branch still opens ready (P-915).

The first case fails on main's script. Tries used: 1.

## Checks and results
* `check-qa-pr-opener.sh` on this branch: **86 passed, 0 failed** (83 before, plus 3 new).
* The same test with main's `qa-pr-opener.sh`: **85 passed, 1 failed**. The failure is the new builder case: main's script opened it ready.
* `run-suites.sh --changed origin/main..HEAD`: **exit 0** (smoke set: 6 PASS, check_screen01_api.ts quarantined by the automatic list).
* shellcheck: not installed on this copy, so not run.

Mutation: product/tools/qa-pr-opener.sh at origin/main (studio/tests counted as records for every branch) -> "OPENER-TESTS-DRAFT: builder branch of studio/tests ... -> a draft" FAILS (85 passed, 1 failed)
Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md ("P-915", "opener", "draft"), open PRs (qa-pr-opener), qa/BUGS.md; none (the ruling is new: Lead 7's comment on #6886, 13 Dec 19:02Z)
Docs read: none (no new library API)

On the demo: nothing changes on :4400 (a pipeline script).
Cost: US$0. Context share: small. (Re-pushed 20:1x UTC: no PR 15 min after the 19:15Z push, P-1018.)

## Review
* Round 1 (screen-reviewer; `qa/reviews/opener-tests-draft-review-r1.md`): **Approve aaad3bc62186cc2d8034f938d92a4ba0e56d1edd**, the commit holding the proposed tools change (the same change as aaa589a490). 0 Important, 2 Nit, 1 Pre-existing. The reviewer re-ran the tests on that commit: head 86/0; main's opener swapped in 85/1 (the new builder case); the literal ruling 85/1 (the existing hand-over case at `check-qa-pr-opener.sh:266-268`), which confirms the reason for the deviation.
* Nits, for whoever applies the change:
  * (1) the comments at `qa-pr-opener.sh:29-30` and `:69-70` should say that `studio/tests` counts as a record only under a `qa:` title;
  * (2) the new "qa: branch" self-test never reaches the title line, so it should be renamed or made a builder-route case with `Title: qa: …`, and the records-only case repeats `:262-264`.
* Pre-existing: whether a branch is qa's or a builder's is decided only by text its author writes (commit subject or body Title). The change neither causes nor fixes that. Suggested as a separate Lead row.
* The head of this PR (body and review only) needs no code review: it holds no tools change.

## Questions
0. **Who applies it (P-314).** Recommendation: the tech lead takes aaa589a490's two files as they are, after the reviewer's verdict on that commit. Either the row is re-labelled as the Lead's tooling, or a lane is given a P-314 exception for these two files.
1. **Title-based exception for qa hand-overs (see Plan).** Recommendation: keep it. It holds both halves of the ruling: builder test changes wait for the reviewer, and qa's test PRs stay ready.
2. **The ruling has no decision number yet.** I named the rule OPENER-TESTS-DRAFT in the comments rather than invent a P- number. Recommendation: the Lead records it and replaces the name if one is given.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowC3prFqzfzFiAvbwm
