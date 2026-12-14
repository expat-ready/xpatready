Title: pipeline: queue-only-merge stays green on "0 flagged" and prints its flags (QA-1131)

**QA-1131 (qa after-merge 13 Dec, #6855).** `.github/workflows/queue-only-merge.yml` is red on every push to main, even when the tool finds nothing: qa counted 53 of 53 runs failed. It touches `.github/workflows/`, so **the founder merges it**.

## Root cause (from run 49124194953's log)
* The step runs as `shell: /usr/bin/bash -e {0}`, GitHub's default for a `run:` step. The script adds `set -uo pipefail`, so `-e`, `-u` and `pipefail` are all on.
* The tool printed `queue-only-merge: 0 flagged of 1`. Then `grep '^FLAG' <<<"$out" | while …` returned 1: grep matched nothing, and pipefail passes its 1 through. Under `-e` the step ended at once: `##[error]Process completed with exit code 1.`
* **A second, latent bug.** The tool exits 1 when it does flag a merge (`return 1 if n else 0`, `queue-only-merge.py:115`). `out=$(python3 …); rc=$?` then ends the step under `-e` before `echo "$out"`. So a real flag would have shown as a bare red step, with no `::error` line and no summary. The header promises the opposite: "the job stays green … a flag is reported".

## The fix (one file, two lines plus a comment)
* `rc=0` then `out=$(python3 …) || rc=$?`: the tool's code is caught, never fatal.
* `{ grep '^FLAG' <<<"$out" || true; } | while …`: an empty match is not an error.
* `[ "$rc" -le 1 ] || exit "$rc"` is unchanged: only an unreadable input (2) fails the job, as designed.

## Checks run
* The step, extracted from the YAML and run under `bash -e` with a stand-in tool for each exit code:

  | Tool exit | Old step | New step |
  |---|---|---|
  | 0 (nothing flagged) | **1** | 0 |
  | 1 (flagged) | **1**, no `::error` line | 0, prints `::error title=merged around the queue::FLAG …` |
  | 2 (unreadable) | 2 | 2 |
* `ci-and-lists.mjs` on the new file: "no && list hides a red".
* No guard script reads this workflow's text (searched `*.py`, `*.sh`, `*.mjs`, `*.ts` on main).

## Not covered
* No push to main has run it yet. The first push after merge should show a green `queue-only-merge` run with "0 flagged".
* Enforcer C09 reads the tool directly, not this workflow, so it is unaffected.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
