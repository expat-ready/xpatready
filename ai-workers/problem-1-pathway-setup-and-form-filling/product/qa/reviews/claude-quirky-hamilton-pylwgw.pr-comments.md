# Fresh review: PIPE-READER-ID part 1 (P-964), head 54766cdb604300217f3f2d30a96826ce3e2406d3

Reviewer: a fresh, independent Opus session that did not write the change. Scope: `git diff origin/main...54766cdb` (14 files). I ran nothing that writes to the network, pushed nothing and posted nothing.

## Tests run locally

- `check-reviewer-gate.sh`: PASS (24 cases)
- `check-ready-opener.sh`: 59 passed, 0 failed
- `check-lead-blockers.sh`: 16 passed, 0 failed
- `check-write-token.sh`: 37 passed, 0 failed
- I also ran `check-workflow-security.sh` (24/0), `check-qa-pr-opener.sh` (79/0) and `check-approvals-policy.sh` (PASS). `queue-blocked.py`, `proof-read-watch.py` and `lead-blockers.py` all load `reviewer-gate.py` by path under `python3 -I` without error.
- `check-lead-sync.sh` fails 1 of 89 here (an LS-H gate warning-text case, after a git push-negotiation error in its sandbox). It does not touch any file in this diff, so it is not counted against this PR.

## Checked and found sound

- Spoofing claude[bot]: the check needs `login == "claude[bot]"` and `type == "Bot"`. A user login cannot contain `[bot]`. The review must have `commit_id ==` the head, and the newest such review must be APPROVED. A DISMISSED review and a later CHANGES_REQUESTED are both refused.
- The staged rule itself: the file is read at the head (`contents?ref=<head>` / `git show <head>:`). The SHA must be the full 40 hex. Naming the parent is allowed only when the head has exactly one parent and the head commit changes only that file, with status A or M and no rename. A merge commit, a root commit, a rename, a symlink typechange, a missing file and a file over 1 MB (no base64 content) are all refused.
- Path traversal: the branch has `/` turned into `-`, and git refs cannot contain `..`. The path is URL-quoted, so `#`, `&` and `%` cannot break the request.
- 404 handling: only the staged-file read treats a 404 as "absent". A 404 on the reviews or the commit read reaches the CLI as exit 2, and ci, pr-suites, lead-pr and ready-opener (`ERR` → exit 1) all fail closed.
- Pagination: reviews are read up to 10 pages and comments up to 20 pages. A read past the cap stops with `Unread`; it is never cut silently.
- Tokens: `curl_get` writes the token to a 0600 temp header file and removes it in `finally`; it never puts the token on a command line. The existing permissions are enough for the reads (ci `kind`: contents/pull-requests read; pr-suites `plan`: plus issues read; ready-opener: App token with contents: read).
- ready-opener.yml: `workflow_run` and `schedule` run the default branch's workflow and checkout. The environment that is limited to main still applies. The PR number reaches `run:` only through `env:`; no `${{ }}` is used inside `run:`. Fork PRs leave `pull_requests[]` empty, so the job is skipped for them. The concurrency group is shared with the issue_comment runs for the same PR.
- P-823 Lead reads (ready-opener.sh) are unchanged, `.claude/approvals.yml` (Claude Code Review on risky paths) is unchanged, and `after-read-owed.sh` is not touched.
- The gate logic is in one place: every caller goes through `reviewer-gate.py`, and no copy of the rule is left behind.

## Findings

### Important

1. **An explicit "Reviewer: Changes" by a writer is overridden by the staged path** (`reviewer-gate.py:160-178`, `judge()`). `judge()` reads the comments only to look for an Approve. When the comment path does not approve, it moves straight to (a)+(b) and never asks whether the last writer verdict on this code is a **Changes**. Two failing cases, reproduced against the library:
   - the owner comments `Reviewer: Changes <head>`, and claude[bot] has APPROVED the head with a staged Approve of the head. Result: `ok: True`.
   - more likely in practice: the owner comments `Reviewer: Changes <X>` on code commit X. Then a commit Y is pushed that changes only the staged file and stages `Reviewer: Approve <X>`, and claude[bot]'s catch-all approves Y. `comment_verdict` drops the owner's line because X is not a prefix of Y, while the parent rule accepts the staged Approve of X. Result: `ok: True`. The founder's or Lead's veto on the exact code under review is silently ignored, and ready-opener marks the PR ready, ci and pr-suites full runs start, and `lead-pr.sh label` labels it.

   Because claude[bot] approves routine paths with no review (approvals.yml catch-all, which the PR body's Risks section admits), a human Changes line is the only human signal left on this path. It should veto.

   **Fix:** before taking the staged path, refuse when the last writer verdict that names the head, or names the staged parent when the parent rule is used, is not an Approve. Add two cases to `check-reviewer-gate.sh`: a Changes on the head plus (a)+(b), and a Changes on the parent plus a staging-only head.

### Nit

2. **The comment path now accepts quoted and "Fresh reviewer:" lines** (`reviewer-gate.py:40-41`). `VERDICT` and `APPROVE` allow a leading `> ` and `fresh `. The rules they replace in ci.yml, pr-suites.yml, ready-opener.sh, queue-blocked.py and proof-read-watch.py all required the line to start with `reviewer:`. So a writer who quotes `> Reviewer: Approve <head>` in a comment now approves the head. This is a small loosening that the PR body does not mention. Either keep the prefix forms for the staged file only, or record the loosening as intended.
3. **queue-blocked.py can crash on a 404** (`queue-blocked.py:165-172`). `gate_get` turns a 404 into `FileNotFoundError`, but `approved_by_comment` catches only `RG.Unread`, and `main()`'s loop catches only `Unread`. A 404 on the reviews or the commit read (a PR deleted mid-read, say) gives a traceback instead of a `warn` line, and lead-watch's whole report is lost. Catch `FileNotFoundError` there as well.
4. **proof-read-watch.py can crash on bad JSON** (`proof-read-watch.py:110`). `Source.one` calls `json.loads(r.stdout)` without catching `ValueError`, and `read_wait` catches only `Unread`, `FileNotFoundError` and `RuntimeError`, so a non-JSON answer crashes the watch. Turn `ValueError` into `RuntimeError`.
5. **The ready-opener sweep reads only the first 100 open PRs** (`ready-opener.yml:67`): it has no `--paginate`. Drafts past 100 open PRs are never swept. This is unlikely today, but the cut is silent; other readers in this repository refuse to cut silently.
6. **A later claude[bot] review hides an earlier approval** (`reviewer-gate.py:82-89`). A COMMENTED claude[bot] review after an APPROVED one on the same head refuses the head. This is conservative, so not a safety problem, but it may confuse whoever is waiting on that PR.
7. **Fence stripping can disagree with the rendered page** (`reviewer-gate.py:42`, `staged_line`). It removes ``` blocks first and ~~~ blocks second, regardless of which opens first. With nested or mixed fences, what it drops can differ from what a reader sees rendered. Only someone who can push to the branch controls that file, so this is low risk.
8. **The staged path is self-attested; noted, not counted** (design, P-964). The catch-all means (a) is automatic for routine paths. Anyone who can push to the branch can therefore write (b) and get the head accepted, so (a) is not an independent second key. The PR body's Risks section says this and the founder's decision accepts it. Part 2 could tie (b) to the reviewer agent, for example a signed line or a review posted by a separate identity.

Reviewer: Changes 54766cdb604300217f3f2d30a96826ce3e2406d3

## Round 2 on bb98a7fbc358b7a5a425285986a927b0b31e6eac

Reviewer: a fresh, independent Opus session that did not write the change. Scope: the round-2 diff `54766cdb6..bb98a7fbc` in full, and a skim of `origin/main...bb98a7fbc` (15 files) for Blocker or Important bugs. I wrote nothing to the network, pushed nothing and posted nothing.

### Tests run locally (tools folder)

- `check-reviewer-gate.sh`: PASS (28 cases, plus the 3 real-git cases)
- `check-ready-opener.sh`: 59 passed, 0 failed
- `check-lead-blockers.sh`: 16 passed, 0 failed
- `check-write-token.sh`: 37 passed, 0 failed
- `check-workflow-security.sh`: 24 passed, 0 failed

### Round-1 findings: what changed

- **Important 1: fixed.** `reviewer-gate.py:172-173`: if a writer's last verdict on the head is anything other than an Approve, `judge()` now refuses before it reads the staged path. `reviewer-gate.py:181-184`: when the staged Approve names the parent, a writer's last non-Approve verdict on that parent also refuses. `staged()` now returns the commit it names (`reviewer-gate.py:111-131`), so the parent check uses the exact commit the rule accepted. New tests cover both failing cases from round 1 and one control case, a Changes on an older commit that does not veto (`check-reviewer-gate.sh:71-76`). Order of checks: the head veto comes first, and a later writer Approve on the parent clears the parent veto (`c2` is not None). Both are right.
- **Nit 2: fixed.** The comment path now uses `C_VERDICT` and `C_APPROVE` (`reviewer-gate.py:42-43`): the line must start with `reviewer:`, with no quote and no `fresh`. This is the rule the old readers had. The staged file keeps the looser `VERDICT`. A test covers it (`check-reviewer-gate.sh:77`).
- **Nit 3: fixed.** `queue-blocked.py:171` now catches `FileNotFoundError` too and turns it into `Unread`, which `main()` already reports.
- **Nit 4: fixed.** `proof-read-watch.py:110-113`: a non-JSON answer now raises `RuntimeError`, which `read_wait` catches.
- **Nit 5: fixed.** `ready-opener.yml:67` now uses `gh api --paginate`. With `--jq`, each page prints its own numbers, so the list is complete.
- Nits 6-8 are unchanged. They are design notes and do not block.

### Whole-PR skim

I found no gate that accepts a head it should refuse, and no caller that fails open:
- ci, pr-suites and `lead-pr.sh label` treat any nonzero exit from the CLI as a refusal. ready-opener's `ERR` exits 1.
- Every workflow change keeps the PR number and head in `env:`. No `${{ }}` sits inside `run:`. Permissions stay as they were.

### Findings

#### Blocker

None.

#### Important

None.

#### Nit

1. **The round-2 change breaks the documented `--git` CLI mode** (`reviewer-gate.py:268`). `staged_from_git` now returns `(ok, why, named)`, but `main()` still unpacks two values: `ok, why = staged_from_git(...)`. Reproduced: `reviewer-gate.py --git . --head <sha> --branch <ref>` stops with `ValueError: too many values to unpack` and exits 1. That is not the documented exit 2. No workflow or script calls `--git` (git grep), and the crash refuses rather than accepts, so no gate is affected. Fix: `ok, why, _ = staged_from_git(...)`, and add one CLI case to `check-reviewer-gate.sh`. The header docstring at `reviewer-gate.py:24-25` also still says `staged(...)` and `staged_from_git(...)` return `(ok, why)`.
2. **The veto reads only `who`-listed writers in ci and pr-suites** (`reviewer-gate.py:64-68`, called with `--who "owner REVIEWERS"`). A Changes line from a writer who is not on that list does not block the staged path in those two workflows. ready-opener and lead-pr pass no list, so any writer's Changes vetoes there. Before this PR there was no veto at all, so this is not a regression. Noting it for consistency.
3. **A writer's verdict line with no SHA vetoes the staged path on every head** (`reviewer-gate.py:73-76`, `172`). Examples: a bare "Reviewer: Changes", or a "Reviewer: Approve" with a short SHA. Such a line counts as "about" every head, so the staged path stays shut until a writer posts a full-head Approve. This errs on the safe side. It may surprise someone waiting on the PR, and the refusal message does show the offending line.
4. **A human CHANGES_REQUESTED pull-request review is not a veto.** Only issue-comment "Reviewer:" lines are read (`judge()` uses `comments`). This is the same as the readers before this PR, so it is out of scope for part 1. Part 2 could add it.

Reviewer: Approve bb98a7fbc358b7a5a425285986a927b0b31e6eac

## Round 3 on 5071bebc5751a24446949565e868a6419d9e27da

Reviewed by: a fresh, independent Claude Code reviewer (did not write the change). Scope: the diff from bb98a7fbc to 5071bebc5 (fe05b746e only stages this comments file; checked with git show --stat).

### Tests run locally
- check-reviewer-gate.sh: PASS (including the two new fence cases and the new CLI --git case).
- check-ready-opener.sh: 59 passed, 0 failed.
- check-lead-blockers.sh: 16 passed, 0 failed.
- A probe script loaded both versions of reviewer-gate.py and ran staged_line() on crafted texts. Here "fence" means a line of three backticks (or three tildes).

### Checked and found sound
- The --git CLI now unpacks the three values staged_from_git returns (`reviewer-gate.py:270`). The new CLI test runs the real script with -I on the staging-only commit and expects "OK" and exit 0. This closes round 2 nit 1.
- The docstring lines for staged() and staged_from_git() now give the three-value return (`reviewer-gate.py:24-25`).
- An inline fence in prose no longer swallows the rest of the file. The probe confirms it, and the new test covers it. A plain fenced Approve is still dropped. An unclosed tilde block is still dropped to the end of the file, so an Approve inside it fails closed.
- A tilde fence inside a backtick block is handled correctly: the backtick pass runs first.

### Findings
1. **Important: an Approve inside a real fenced block now counts when the fence is inside a blockquote or a list item** (`reviewer-gate.py:45-46`). The new anchor accepts only 0-3 spaces or tabs before the fence. A fence written as "> " plus a fence, or "- " plus a fence, therefore no longer opens a block. Markdown still renders that as a code block. VERDICT (`:40`) accepts a leading "> " or any indentation, so the quoted or indented "Reviewer: Approve <head>" inside it becomes a verdict line. The probe shows this with "Reviewer: Changes H" followed by a blockquoted or list-item fenced block holding "Reviewer: Approve H". On 5071bebc5, staged_line() returns H, which is an accept. On bb98a7fbc it returned "", which is a refusal. This is a new way to accept a head that should be refused. The case matches this round's brief: "can an Approve line hidden inside a real fenced block now count?" Fix: let the fence anchor allow the container prefixes VERDICT allows, at least any run of whitespace and ">" plus an optional list marker. For example, start the opener and closer with "^[ \t>]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+)?". Over-dropping fails closed. Add the two probe cases to check-reviewer-gate.sh.
2. **Nit (existing before this round, not a regression): a closing fence is any fence-start line, even one with an info string or a shorter run than the opener** (`reviewer-gate.py:45-46`, "[^\n]*$" after the closer). In Markdown, a line of three backticks plus "text" inside a block is content, not a closer. Take a fence line, then that line, then "Reviewer: Approve H", then a fence line, then "Reviewer: Changes H". Markdown shows Changes as the last real verdict. The gate closes the block early, exposes the Approve, and the final fence then opens a new block that swallows Changes to the end of the file. The result is an accept. bb98a7fbc behaves the same, so this round adds nothing here. A line-based fence tracker would fix it: the closer uses the same character, a run at least as long as the opener, and only whitespace after the run. The two reviewer formatting rules (no fences in review text, the verdict alone on the last line) make this unlikely in practice.
3. **Nit:** the new test names mention a literal triple-backtick inside Python strings (`check-reviewer-gate.sh:60-61`). That is fine in code. Reviewers writing into this comments file must still describe fences in words, as the brief says.

### Verdict
Changes. Finding 1 lets an Approve hidden in a real fenced block count again, and it did not count at round 2.

Reviewer: Changes 5071bebc5751a24446949565e868a6419d9e27da

## Round 4 on 11771758c58ce543e2eab13b88d26df12530a602

Reviewed by: a fresh, independent Claude Code reviewer (did not write the change). Scope: the diff from 5071bebc5 to 11771758c (reviewer-gate.py staged_line() rewritten; new cases in check-reviewer-gate.sh; round 3 staged in this file).

### Tests run locally
- check-reviewer-gate.sh: PASS. check-ready-opener.sh: 59 passed, 0 failed. check-lead-blockers.sh: 16 passed, 0 failed.
- A probe loaded reviewer-gate.py at 5071bebc5 and at 11771758c and ran staged_line() on crafted texts. Each text was also rendered with pandoc (GitHub-flavoured Markdown to HTML) to see what a human reads. Below, "fence" means a line of three backticks.

### Checked and found sound
- Round 3 Important 1 is closed: a fence inside a blockquote or a list item now hides nothing that counts, because only column-0 lines count and such content is prefixed or indented.
- Round 3 nit 2 is closed: the closer must use the opener's character, be at least as long, and have nothing after it. A fence left open drops the rest of the file (fails closed). A backtick opener with a backtick in its info string is correctly not an opener.
- The comment path is untouched: comment_verdict(), C_VERDICT and C_APPROVE are unchanged. DROP is used only by staged_line() in this file; queue-blocked.py, ready-opener.sh and lead-watch-lite.sh have their own copies. lead-blockers.py and proof-read-watch.py call staged_from_git() and judge(), whose signatures did not change.

### Findings
1. **Important (regression this round): a visible later Changes that is not at column 0 is now ignored** (`reviewer-gate.py:94`, S_VERDICT anchored at column 0). Markdown renders a line indented by 1 to 3 spaces as an ordinary paragraph, identical to column 0. The text "Reviewer: Approve H", a blank line, then two spaces plus "Reviewer: Changes H" renders as two plain paragraphs with Changes last. The gate now returns H (accept). At 5071bebc5 it returned "" (refuse). The same holds for a blockquoted "> Reviewer: Changes H" (refused at 5071bebc5, accepted now) and for a list item "- Reviewer: Changes H" (accepted at both). A human reads a later Changes in all three cases. The column-0 rule is right for what counts as an Approve, but it is applied to every verdict. Fix: keep the column-0 rule for the Approve, and treat any other line that looks like a verdict as a non-Approve. Strip leading whitespace, ">" markers and a list marker; if what is left starts with "reviewer:" or "fresh reviewer:", the line is a verdict. Only an exact column-0 Approve can then be the accepting last verdict. Over-counting fails closed. Add the three probe cases to check-reviewer-gate.sh.
2. **Important (fence tracking out of step with Markdown, fails open): an indented fence that Markdown closes at a column-0 line stays open in the gate** (`reviewer-gate.py:96`, `:106-113`). FENCE accepts 1 to 3 leading spaces, so a fence inside a list item ("- a", then two spaces plus a fence) opens a block in the gate. In Markdown a fenced block in a list item does not take lazy lines, so the next column-0 line ends the list item and its block. Take "Reviewer: Approve H", a blank line, "- a", two spaces plus a fence, "Reviewer: Changes H", then a fence at column 0. pandoc shows the Changes as a visible paragraph and the last fence opening a new, empty block. The gate skips the Changes as fenced and accepts H. A fence line inside an HTML block (for example "<div>", a fence, "</div>", a blank line, then "Reviewer: Changes H", a blank line, a fence) does the same: in Markdown that fence is raw HTML text, but in the gate it opens a block. Both cases also accepted at 5071bebc5, so they are not new. They are in scope here because this round rewrote the fence tracker to match Markdown. Fix, failing closed: when a fence opener is indented, or appears while an HTML block is open, do not drop lines whose verdict could be visible. Simplest is to never skip a non-Approve verdict-looking line, even inside a fence or an HTML comment: a fence only ever hides a Changes that a human might see. Only the Approve then needs the fence and comment drop. With finding 1, the rule becomes: the last verdict-looking line anywhere is a column-0 Approve outside any fence or comment.
3. **Nit (existed before, fails open): an Approve inside a raw HTML element that GitHub strips still counts** (`reviewer-gate.py:104`). "Reviewer: Changes H", a blank line, "<style>", "Reviewer: Approve H", "</style>". GitHub's sanitiser removes style and script elements, so a human sees only Changes. The gate accepts H. Also accepted at 5071bebc5. The fix for finding 2 does not cover this, because the hidden line is the Approve. Refusing when a "<style", "<script" or "<textarea" line appears before the Approve would close it.
4. **Nit (existed before, fails open): a backslash-escaped colon hides a Changes.** "Reviewer\: Changes H" renders as "Reviewer: Changes H", but S_VERDICT does not match it. Stripping backslashes along with the asterisk, underscore and backtick at `reviewer-gate.py:115` (or the loose match from finding 1) fixes it.
5. **Nit: VERDICT and APPROVE (`reviewer-gate.py:40-41`) are now unused** in this file (git grep finds no other module that reads them from the loaded module). Remove them or mark them as kept for the docstring's history.
6. **Nit: the test "refused: an indented or quoted Approve line does not count"** (`check-reviewer-gate.sh:66`) is right, but nothing tests the mirror case of finding 1: an indented or quoted Changes after a column-0 Approve. That case should be refused.

### Verdict
Changes. Findings 1 and 2 let crafted staged text pass the gate while the rendered file shows a later Changes; finding 1 is a regression from 5071bebc5.

Reviewer: Changes 11771758c58ce543e2eab13b88d26df12530a602
