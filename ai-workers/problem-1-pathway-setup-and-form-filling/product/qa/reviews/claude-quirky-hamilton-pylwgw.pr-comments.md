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
