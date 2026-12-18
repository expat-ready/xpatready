# MAIN-GREEN-3 — fresh review, round 1 (head f8b95afce03fc4490988e1e25976ea608a59a924)

3 Important, 3 Nit, 1 Pre-existing

Review of f8b95afce03fc4490988e1e25976ea608a59a924 (claude/main-green-3, against origin/main 2de1a0fcc0). Round 1, full review. This is a risky PR (CI workflows and merge rules, REVIEW.md §5).

Tests run here:
- `check-main-green.sh`: 12 passed, 0 failed
- `check-main-smoke.sh`: 18 passed, 0 failed (it also prints `c09qs: command not found` three times; see P1)
- `enforcer.sh --self-test`: exit 0, including the new line "ok C09 quarantine: one line per entry"
- `write-token.py`: 35 workflows, 0 findings

Checked and found correct:
- `gh run download -p` and download-artifact v4 with `pattern:` and no `merge-multiple` both put each artifact in a `<name>/` subfolder, and `read_parts` reads that layout.
- The `workflow_run` guards are right: event push, head_branch main, same repository. Only main's copy of the workflow runs, and the environment is limited to main.
- The urgent queue still needs Claude Approvals, ci, pr-rules, pr-suites and gates. Nothing in the diff merges.
- Never-relaxed suites are judged before the quarantine and before the baseline. A change to a risk path removes all relaxation.
- risk-suites.tsv is read from main's copy, with no fallback.

## Important

### I1. A part that leaves no rows is not counted, so the verdict passes when it should block
- **Where:** `.github/workflows/pr-suites.yml:276-305` (the rows download and the verdict) and `product/tools/main-green.py:119-153` (`judge`).
- **Bug class:** fail-open on missing data; the test does not prove the claim.
- **What happens:** `judge` only looks at the part folders that were downloaded. Nothing checks them against the plan's shard list. A part can leave no artifact when:
  - its runner is lost;
  - a job-level cancel skips the steps;
  - the upload step fails (it has `continue-on-error: true`).
- **Scenario, reproduced locally:** a PR has 2 parts. Part 1 is red only on check_a.ts, which is also red on main. Part 2's runner dies, so it uploads no `pr-suites-rows-2`. `PARTS` is `failure`, the verdict branch runs, and `main-green.py verdict` prints `main-green: 0 blocking: green` and exits 0. Part 2's suites were never judged, yet pr-suites turns green and the PR can enter the queue.
- **Claim the tests do not prove:** the docstring (main-green.py:11) and the PR body say "a part with no rows ... blocks". That is only true when the part's folder exists without a suites.md. No test removes a whole part.
- **Fix:** pass the plan's shard list to the verdict, for example `--expect "${{ needs.plan.outputs.shards }}"`. Then:
  - in `judge`, add a `BLOCK pr-suites-rows-<i>: no rows (fails closed)` for each expected shard that has no folder;
  - add a self-test with 2 expected parts and 1 folder, which must block.

### I2. The verdict falls back to the PR's own main-green.py when main's copy cannot be read
- **Where:** `.github/workflows/pr-suites.yml:268`.
- **Bug class:** fail-open trust fallback.
- **What happens:** the line is `git show "$BASE:$P/tools/main-green.py" > mg.py 2>/dev/null || cp "$P/tools/main-green.py" mg.py`. The fallback is meant only for "until main has one". It also fires on any read failure, though: the clone is `filter: blob:none`, so main's blob is fetched lazily whenever the PR changed the file, and a network error makes the fetch fail.
- **Scenario:** after this merges, a PR edits main-green.py, either by mistake or to relax a rule. If the blob fetch fails once, the job silently runs the PR's own judge, the one thing it must never trust.
- **Fix:** decide whether main has the file from the trees, which are always present: `git cat-file -e "$BASE:$P/tools/main-green.py"`, or `git ls-tree "$BASE" -- <path>` non-empty.
  - Copy the PR's version only when main has no such path.
  - If main has it but `git show` fails, fail the step (fails closed).
  - Use the same pattern for q-main.txt, so that an unreadable main list is red rather than empty.

### I3. C09 trusts any open `claude/main-green-revert-*` PR, even one from an earlier red
- **Where:** `product/tools/queue-blocked.py:240-256` (`revert_pr`) and enforcer.sh C09 (around line 877).
- **Bug class:** stale read; misdirected escalation.
- **What happens:** `revert_pr` returns the newest open PR whose branch starts with `claude/main-green-revert-`. It is not tied to the current red in any way: not by run, sha or time.
- **Scenario:**
  1. Yesterday's revert PR #N was left open, because the red was flaky and nobody closed it.
  2. Today merge M2 turns main red, but main-revert.sh finds two candidate merges, so it opens no PR ("the Lead decides").
  3. queue-blocked.py still prints "revert PR #N is open", and C09 says "-> reviewer: approve the revert PR's head".
  4. The Lead is never asked, and main stays red. Approving #N would revert an unrelated merge.
- **Fix:** match the PR to the current red streak. Either of these works:
  - the PR's `created_at` is at or after the first red push run since main's last green run;
  - its body's "This reverts commit <sha>" names a commit in last-green..red-head.

  Fall back to the Lead line when nothing matches. Add a check-main-smoke.sh case with an older open revert PR, where the Lead line must stay.

## Nit

1. **Comment overstates "never cancelled".** `.github/workflows/main-revert.yml:19-21` says "never cancelled". GitHub keeps only one pending run per concurrency group, so a third red run replaces a pending second one. The second run's new reds are then counted as "red on main before" by the third run, which opens no PR, and C09 falls back to the Lead. Fix: say so in the comment, or give each red run its own group. (Bug class: wrong comment / dropped event.)
2. **A crash of the quarantine reader is hidden from the report.** At `.claude/skills/enforcer/enforcer.sh:891`, if main-green.py crashes or is missing, its traceback is emitted as `INFO C09 Traceback...`. The report block at :991 only shows `^INFO C09 quarantine`, so the failure is silent. Fix: emit `INFO C09 quarantine unreadable: <first line>` when the command fails. (Bug class: silent failure.)
3. **Baseline download is heavy.** The baseline step at `.github/workflows/pr-suites.yml:296-298` downloads up to 10 runs times 30 parts, about 300 artifacts and 300+ API calls, for every red PR, inside a 10-minute job. It fails closed, but under load it can time out or hit the token's rate limit and block PRs that should pass. Fix: download only the runs needed, from newest until every red suite has a row. (Bug class: cost/timeout.)

## Pre-existing

P1. **Test harness does not define `c09qs`.** In `product/tools/check-main-smoke.sh:52-56`, `c09run` evals C09's block without defining `c09qs`, so it prints `c09qs: command not found` and `$qs` is always empty. It does the same on origin/main. C09's queue-only-merge suffix is therefore never checked by this harness. (Bug class: test harness gap.)

## Questions (left-out work, REVIEW.md §1)

- **Row part (1) is only half done.** The row says pr-suites "(and each queue check that runs suites)" reads main's baseline. The merge queue's ci shards are not baselined, as the PR body says under Limits. So a red on main still fails every code batch, and "main's reds stop blocking PRs" holds only up to the queue. The Lead should add an X-row or a follow-up for ci.yml's shards.
- **Reverting a merge that touched `.github/workflows/` will fail.** GITHUB_TOKEN cannot push a commit that changes workflow files: it would need the `workflows` permission, which GITHUB_TOKEN cannot have. main-revert.sh then dies at the push, and C09 asks the Lead. This should be said in the PR body's Limits, or handled with a summary line.

Verdict: Block

## Builder's response (round 2 head: the next commit)
* I1 fixed: `--expect` with the plan's shards; a dealt part with no rows blocks; self-test added.
* I2 fixed: main's copy whenever main's tree has the path (`git ls-tree`), a failed read fails the job; the PR's copy only while main has no main-green.py.
* I3 fixed: the revert PR must be created during the current red streak; test with an older open revert PR.
* Nits: main-revert.yml concurrency comment corrected; the Enforcer report shows every INFO C09 line; baseline runs 10 -> 6, job limit 15 min.
* Workflow-file merges: not reverted automatically (GITHUB_TOKEN has no workflows scope); said under Limits in the PR body.
* Pre-existing (check-main-smoke.sh never defines c09qs): left as is, not this row.
