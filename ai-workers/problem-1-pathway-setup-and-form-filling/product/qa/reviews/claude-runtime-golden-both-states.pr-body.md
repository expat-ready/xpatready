Title: pipeline: GOLDEN-BOTH-STATES — every PR's suites run the golden story in both states (with and without the validated Paper copy)

Hand-over: (in progress) see the last "Hand-over:" comment.

No migration. No app code. Pipeline scope (`product/tools/**`): merged by the founder.

## Explainer
What changed: one line in `product/tools/risk-suites.tsv`:
```
golden	.	check_golden_validated_paper.ts check_pl2_golden.ts
```
The regex `.` matches every changed path. So `run-suites.sh --changed` adds the two golden suites to every PR's pick, and every merge batch and nightly run already has them. `check_golden_validated_paper.ts` checks the golden story in both states on one isolated copy:
* without the validated Paper copy (the CI state);
* with a test-only one (the Mac state).

Why: Lead 2's addition on #7351 (founder's ask, 16 Dec): a machine difference must never fail a recording again. On 16 Dec the Mac's golden check failed (4 of 4) while CI passed (3 of 4), because only the Mac keeps the validated PDF.

Stacked on #7351 (the suite file lands there). After #7351 merges, this PR's diff is this one line plus its body.

## Plan
1. The line, and `risk-suites.py --check` (done).
2. Waits for #7351 to merge, then the founder merges this one.

## Done when; stop after 3 tries
* `python3 -I product/tools/risk-suites.py --check` exit 0 (7 lines, 18 suites).
* `bash product/tools/check-risk-suites.sh` exit 0.
* On this PR's pr-suites run, the plan lists `check_golden_validated_paper.ts` and `check_pl2_golden.ts`, and both pass.

Mutation: the line removed: the pr-suites plan of a PR touching no demo file no longer lists `check_golden_validated_paper.ts`.

## Checks
* `risk-suites.py --check`: "7 line(s), 18 suite(s), all present", exit 0.

Duplicate check: risk-suites.tsv has no golden line; searched BACKLOG*.md and open PRs for GOLDEN-BOTH-STATES; none.
Docs read: none (no new library API).
