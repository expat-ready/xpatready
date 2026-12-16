# Break report: READY-RECORDS-TAIL (reviewer-gate.py records_tail()/tail_file(), ready-opener.sh)

Commit under test: 6c4b4b3a62d96285d0b22eb841fa15b1aa0ac920 on claude/runtime-records-tail (diff against origin/main 59ed8fbe08).
Method: I called `judge_pr()` / `records_tail()` directly with a stand-in `get` (fixture commits, comments and reviews), modelled on
check-ready-opener.sh. The harnesses are in the scratchpad (`breaker/h.py`, `breaker/h2.py`), run with `python3 -I <harness> <path to reviewer-gate.py>`.
I made only read-only GitHub GETs: writer comments on the last 100 PRs, to see how often each verdict shape occurs. The
existing suite passes: `bash product/tools/check-ready-opener.sh` gives 116 passed, 0 failed.

## Findings

1. **Minor: one earlier no-SHA verdict line switches the tail off for good (an honest PR fails closed).**
   - Repro: comments `Reviewer: Changes - round 1, see notes`, then `Reviewer: Approve <A>`; the head = A plus one commit
     changing only `<slug>.pr-body.md`.
   - Expected: judged at A via the records tail.
   - Actual: `NO a writer's last verdict on this head is not an Approve (last: Reviewer: Changes - round 1 ...)`.
   - Cause: `judge_pr` attempts the tail only when `comment_verdict(comments, head)[1] is None` (reviewer-gate.py
     ~line 379). A verdict line naming no SHA, or a short SHA that is a prefix of the head, counts as "about the head" for
     the life of the PR, even though `records_tail()` itself correctly uses only the newest verdict. The same happens
     with an earlier `Reviewer: Changes a1a1a1a1` when the head starts with a1a1a1a1.
   - Impact today is low: 30 of the last 100 PRs have writer verdict lines, and none of those 30 has a no-SHA line.
2. **Minor: `tail_file()` checks only path names, never what kind of entry the file is.**
   - Symlinks and submodules: a records-tail commit that adds `qa/reviews/<slug>.md` as a symlink or a submodule is
     accepted (fixture: status `added` passes). The commits API does not give file modes. qa-pr-opener.sh:63 treats a
     symlink or submodule as *not* records, so the two rules disagree. No current tool follows such a link, so code
     reach is nil.
   - Entries with no names: a file entry with neither `filename` nor `previous_filename` is dropped by `if x` and the
     commit is accepted (fixture `files: [{}]` gives OK). GitHub always sends `filename`, so this is a hardening gap only.
3. **Minor: two branch names can map to the same records files.**
   - Same slug: branch `claude/runtime/x` and branch `claude/runtime-x` both own `claude-runtime-x.*`. This is the
     same naming scheme as `staged_path()`, not new.
   - A dot in the slug: branch `claude/runtime-x` may change `claude-runtime-x.review.md` and `claude-runtime-x.y.json`.
     A branch `claude/runtime-x.review` or `claude/runtime-x.y` would own those same paths, with suffix `md` or `json`.
     The docstring's protection against `<slug>.y.pr-body.md` holds; one-word suffixes do not.
   - Reach: only records files under `qa/reviews/`. No code file or gate file can be reached, and only `claude/` heads
     are judged.
4. **Minor: an empty commit in the tail fails closed.**
   - Cause: `not c["files"]` refuses the commit, for example `git commit --allow-empty` used to re-trigger CI.
   - Effect: the PR stays a draft with the message "changes more than this branch's qa/reviews files (nothing)",
     which misleads. Failing closed is safe; only the message is wrong.
5. **Minor (same class as before, now reaching further back): edited and hidden verdicts are counted.**
   - What counts: `records_tail()` accepts the newest writer `Reviewer: Approve <A>` even when the comment was edited
     (`updated_at` later), or when the line sits inside a ``` code block or a multi-line `<!-- -->` HTML comment, which
     the web page does not show (fixtures: all three give OK).
   - Comparison: `lead_read()` drops all three; `comment_verdict()` accepts them for the exact head.
   - Why it matters more now: such a line can carry approval forward to a later head. Writers are trusted, so this is
     Minor.

Not a finding (as specified): a claude[bot] APPROVED review on A is not carried forward. Only a writer's comment Approve
starts a tail.

## What held
- Code on the head: any code or other non-records path in the tail is refused, in the same commit as records files
  or alone. Both sides of a rename and a copy are checked (code renamed or copied into a records name is refused).
  Deleting a records file is allowed.
- Paths that only look like records are refused: case variants (`QA/reviews`), sub-folders under the prefix
  (`<slug>.d/x`), names joined by a dash (`<slug>-handover.md`), and `<slug>.y.pr-body.md`. No branch name can push the
  path out of `qa/reviews/`: git refs cannot contain `..`, `\` or spaces, and `/` becomes `-`.
- Merges: any merge in the tail is refused, whether A is the first parent or reachable only through the second. A root
  commit is refused. A that is not an ancestor is refused when the walk reaches a code commit. The cap is exact: A as
  the 20th parent passes, the 21st is refused.
- Large commits: a commit listing 300 or more files is refused, so GitHub's truncated list is never trusted. 299
  records files pass. An unreadable commit raises `Unread`, which ready-opener reports as ERR and exits 1 (fails
  closed).
- Verdicts: a Changes verdict after A on any SHA, or naming no SHA, refuses. A Changes verdict on another SHA posted
  before A does not. Approves by CONTRIBUTOR or NONE accounts, or by `*[bot]` logins, are ignored. Uppercase hex is
  normalised. A Changes verdict from claude[bot] on the head refuses; one on A does not, as under the exact-head rule.
- Lead read: after a tail, a Lead-read path needs `Lead read the diff: <head>`. A Lead read naming A is refused.
- Gate files: rule 3 in ready-opener.sh runs before `judge_pr` and does not depend on the tail.
- Merge gates unchanged: ci.yml:157, pr-suites.yml:89 and lead-pr.sh:79 all pass `--head`, so they still call `judge()`
  on the exact head. No caller (workflow, script or doc) uses the CLI's new default path without `--head`. The new path
  closes its reader in `finally` and returns exit 2 on read errors.
- Bash: ready-opener.sh's new log regex runs only on an "OK" verdict and only prints.

Verdict: Approve 6c4b4b3a62d96285d0b22eb841fa15b1aa0ac920
