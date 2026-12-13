# Review: READY-RECORDS-TAIL (branch claude/runtime-records-tail), round 1

Reviewed commit: 6c4b4b3a62d96285d0b22eb841fa15b1aa0ac920 against origin/main 59ed8fbe08 (`git diff origin/main..6c4b4b3a62`, 3 files: reviewer-gate.py +95/-?, ready-opener.sh +7, check-ready-opener.sh +58).
Spec: BACKLOG row READY-RECORDS-TAIL on origin/lead/2026-12-12. Risky PR (permissions: it decides what counts as reviewed), REVIEW.md §5 applies.

**1 Important, 2 Nit, 1 Pre-existing**

## What I ran
* `check-ready-opener.sh`: 116 passed, 0 failed. `check-reviewer-gate.sh`: PASS. `check-lead-blockers.sh`: 16 passed, 0 failed.
* **Mutation probes** (copy of the tree at 6c4b4b3a62 under the scratchpad, one change to `records_tail()`/`judge_pr()` each, then check-ready-opener.sh). Every Done-when case has a line that goes red when its rule breaks:

| Mutant (reviewer-gate.py) | Caught by |
|---|---|
| path check dropped (the PR's own mutation line) | "the same tail plus one code line" |
| old side of a rename not checked (:295, `previous_filename` dropped) | "a rename out of a code file" |
| suffix check off (`tail_file` accepts any rest of the name) | "<slug>.y.pr-body.md", "a file in a folder under the branch prefix" |
| merge parents allowed (:290 `len(parents) != 1` dropped) | "a merge commit in the tail" |
| ancestor check off (`parents[0] == last_sha` -> `True`) | "two commits after A ...", "not an ancestor", "merge", "more than 20" |
| accept at the 20-commit cap | "an Approve more than 20 records commits back" |
| a later Changes ignored (only Approves tracked) | "a Changes verdict after A" |
| Lead read may name A (`{head, approved}` after a tail) | "a Lead read naming A, not the head" |
| claude[bot] CHANGES_REQUESTED on the head ignored | "claude[bot] requested changes on the head" |
| empty commit file list accepted | the PIPE-247c "one-parent head" case |

* **Live reads** (GET only): `reviewer-gate.py --repo expat-ready/xpatready --pr 6632 --via gh` (the row's evidence PR, Approve 3d5cc7758f, head dfca771970) gets past the tail and stops at rule 4 ("touches a Lead-read path ... no 'Lead read the diff: dfca7719...'"), as the row says. `--pr 6659` refuses: its head commit 49fa0da261 renames `qa/reviews/claude-nice-tesla-dkwynr.pr-body.md` (repository root) to `product/qa/reviews/...`; the old side is not a records file, so refusing is correct ("both sides of a rename").

## Row against code
Matches the row, and is narrower where it differs: the last writer `Reviewer:` verdict of all must be `Approve <40-hex>` (an Approve with a short SHA after A also refuses); at most 20 tail commits (`TAIL_CAP`); a commit listing 300 or more files refuses; an empty commit refuses; claude[bot] CHANGES_REQUESTED on the head refuses. Nothing counts as reviewed beyond the row: each tail commit is read through `repos/<r>/commits/<sha>` and every `filename` and `previous_filename` must be `product/qa/reviews/<branch, / as ->.<name>[.md|.txt|.json]` (reviewer-gate.py:254-259, :295-297). A code line in the tail cannot ride it. Rule 4 after a tail takes only a head Lead read (:396). ready-opener.sh changes only the header and the log line (`ready-opener: #N judged at A via records tail (k commits)`, word for word as the row has it). "A gate file → no" is ready-opener.sh rule 3, which runs before `judge_pr()` and is unchanged.

## Findings

1. **Important**: untested CLI change the row does not ask for. Bug class: scope creep, test proves nothing. `reviewer-gate.py:541-543` (and header :37-40): `--repo --pr` with neither `--head` nor `--who` now runs `judge_pr()` (PIPE-247c, the records tail, the changed-files count and the Lead-read rule) where it used to run `judge()` on the current head. The row adds one path to `judge_pr()` and lists ready-opener.sh and check-ready-opener.sh. It does not mention the CLI, and no test exercises the new default (check-reviewer-gate.sh runs the CLI only with `--git` and `--post-check`; check-ready-opener.sh has no CLI case). No automated caller uses that form today: ci.yml:157, pr-suites.yml:89 and lead-pr.sh:79 all pass `--head`, so nothing is unsafe now. But on a permissions PR, a changed meaning of the gate's command-line verdict, with no test and no row line, is exactly the "wider than the row" the brief forbids. **Fix:** drop the CLI branch (lines 541-543 and the header lines) and leave it to its own row. Or keep it, add a fixture test (CLI with `--repo --pr` only on a records-tail PR prints `OK ... via records tail`, and the same with `--head <head>` prints `NO`), and get the Lead to add the CLI to the row's text.

2. **Nit**: a test that does not check its reason. Bug class: weak assertion. check-ready-opener.sh, case "an Approve on a SHA that is not an ancestor": the fixture's walk stops at PAR because PAR changes `$APP` (the path refusal), not because the walk never meets OTHER. The ancestor mutant still turns it red. **Fix:** give PAR a records-only file (so the walk ends at the root or the cap), or assert the reason with `said`.

3. **Nit**: duplicated read. Bug class: copy-paste logic. reviewer-gate.py:379-383 reads `pulls/N/reviews` again and repeats the "newest claude[bot] review on the head requests changes" test that the PIPE-247c block (:358-363) already does. **Fix:** compute `bot_changes` once before both blocks.

4. **Pre-existing**: verdict line format not read. Bug class: verdict format not read. reviewer-gate.py:55 `C_VERDICT = ^\s*reviewer:` does not match REVIEW.md §6's `Fresh reviewer: <Approve|Changes|Block> <sha>` line. So a fresh reviewer's Block posted after "Reviewer: Approve A" does not stop a records tail, just as it does not stop an exact-head Approve today (`comment_verdict()`, same pattern). Log for a later row; do not fix here.

## Questions (left-out work, P-582)
* The row's Done when says "(and reviewer-gates self-test)". No tail case was added to check-reviewer-gate.sh (it is not in the touch list), so the tail is tested only through ready-opener. Lead: is green enough, or does the row want a `records_tail()` unit case there?
* A tail commit that deletes `<branch>.approve` (claude-builder.yml: "A round that ends on Changes deletes the file") is a records-only commit, so it does not stop the tail. The row names only a *writer* Changes verdict, so the code follows the row. Lead to confirm that this is intended.
* reviewer-gate.yml's observe-only check now posts success on a tail-judged head, including a gate-file PR (rule 3 lives only in ready-opener.sh), just as it already does for an exact-head Approve. Worth a line before that check becomes required (step B).

Verdict: Changes 6c4b4b3a62d96285d0b22eb841fa15b1aa0ac920

## Round 2 (diff 6c4b4b3a62..07a43c5b42)

Diff only (REVIEW.md, P-277): `git diff 6c4b4b3a62..07a43c5b42 -- product/tools/` (reviewer-gate.py +11/-15, check-ready-opener.sh +3/-3). `git diff --stat 07a43c5b42..9f02078427` touches only `qa/reviews/claude-runtime-records-tail.pr-body.md` and `.pr-comments.md`, so the branch head adds no code after 07a43c5b42.

**0 Important, 0 Nit, 1 Pre-existing** (no new findings; finding 4 stays as logged)

### What I ran (at 9f02078427, tools identical to 07a43c5b42)
* `check-ready-opener.sh`: 116 passed, 0 failed. `check-reviewer-gate.sh`: PASS. `check-lead-blockers.sh`: 16 passed, 0 failed.
* Mutation probes on a copy of the tools at 07a43c5b42 in the scratchpad. Some lines fail there only because the copy sits outside the repository (approvals.yml, workflow files); I ignored those.
  * Ancestor check off (`parents[0] == last_sha` changed to `True`): the rewritten "not an ancestor (records-only history)" case goes red (judged at OTHER via records tail, 1 commit).
  * `bot_changes` forced to False: "PIPE-247c: claude[bot] requested changes on the merge head", "its newest review on the head counts" and "TAIL: claude[bot] requested changes on the head" all go red. So the shared flag is still what drives both blocks.

### Round-1 findings
1. **Important, CLI default change: fixed (root cause).** reviewer-gate.py `main()` no longer has the `--repo --pr` without `--head`/`--who` branch to `judge_pr()`. The CLI header lines are back to their origin/main text: `git diff 59ed8fbe08..07a43c5b42` shows no change in the CLI block, only the library lines the row adds. The CLI means what it meant before; no untested behaviour is left.
2. **Nit, not-an-ancestor case: fixed.** PAR now has 18 records-only commits behind it. The walk H, T1, PAR, c01..c11 runs out at `TAIL_CAP` (20) without meeting OTHER and without a path refusal. The case asserts the reason (`Approve on <OTHER>` and `not within 20 records commits`). The 18 is the right number: c12 is never read, and the cap is reached before any fixture file is missing. `rm -f "$FX"/commit-*.json` clears the extra fixtures for the next cases.
3. **Nit, duplicated reviews read: fixed.** `carry` (gate fails at the head and no writer verdict names the head) and `bot_changes` are worked out once (reviewer-gate.py:360-364), and both blocks use them. I checked that PIPE-247c behaves as before:
   * Base main: the order is the same. A claude[bot] CHANGES_REQUESTED as the newest bot review on the head refuses the parent. Otherwise `main_merge_parent()` and `judge()` on the parent run as before.
   * Base other than main: the "PIPE-247c pins main" reason is still added first and no parent is judged. The one difference is that the reviews list is now read for a non-main base too, where round 1's code skipped it in that block (`if bref == "main" else []`). But round 1's tail block read the same list for every base anyway. So the result is the same, and the number of GETs per non-main PR is the same (one); a main PR now makes one fewer.
   * Tail block: `carry and not v["ok"]` equals round 1's `not v["ok"] and comment_verdict(comments, head)[1] is None`, because `comments` does not change between the blocks. A parent Approve kept by PIPE-247c still skips the tail. A claude[bot] Changes still stops the tail for every base.
   * `bot_changes` starts at False and is used only under `carry`, so no path sees a stale value.
4. **Pre-existing, `Fresh reviewer:` line not read:** unchanged and out of scope. It stays logged for a later row.

The round-1 questions to the Lead (a reviewer-gate self-test case, a deleted `.approve` inside the tail, the observe-only check on gate-file PRs) are still open. None of them blocks this PR. Risky PR (permissions, REVIEW.md §5 / LR-133): the one Important is fixed.

Verdict: Approve 07a43c5b42ed67272ed23b628c9f5bb036456df8
