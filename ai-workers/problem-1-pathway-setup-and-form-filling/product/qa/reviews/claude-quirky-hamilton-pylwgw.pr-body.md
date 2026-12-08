Title: pipeline: PIPE-READER-ID part 1 — no founder approval line needed (P-964): claude[bot] approval + staged reviewer line on the exact head, one shared rule

**Backlog row:** PIPE-READER-ID, part 1. **Decision:** P-964 (founder, 8 Dec 16:2x IST, word for word: "You have my approval to stop needing my approval lines. You can do it yourself or find a way"; recorded in records PR #6005).
**Merge:** this PR touches `.github/` and `product/tools/`, so Claude Approvals blocks it by design and **the founder merges it** (desk 7 opens it at "Merge pull request").

## What changes

No merge or ready step waits on a "Reviewer: Approve <head>" comment from the founder's account any more. One shared helper, `product/tools/reviewer-gate.py`, decides "is this head reviewed?" for every reader. A head counts as reviewed when EITHER holds:

1. **Comment path (unchanged, the founder's own line still counts):** the last "Reviewer:" verdict about the head, by a writer (OWNER/MEMBER/COLLABORATOR, never a `[bot]` login, only listed logins where the caller passes a list), is `Reviewer: Approve <full 40-hex head>`.
2. **Staged path (new, both together on the EXACT head of a PR whose head is in this repository):**
   - (a) the newest pull-request review by `claude[bot]` (user type Bot; the Claude Approvals app, `.claude/approvals.yml`) whose `commit_id` is the head is `APPROVED`;
   - (b) `product/qa/reviews/<branch, / → ->.approve`, read from the tree **at the head**, is, byte for byte, the whole line `Reviewer: Approve <40 lowercase hex>` and at most one newline (Lead 69's ruling, 8 Dec: **no Markdown is read**; a trailing space, a second or leading blank line, CRLF, uppercase hex, 39/41 hex, "Approved", a BOM, anything else: refused), naming the head, **or** naming the head's only parent when the head commit adds or modifies only `<branch>.approve` and/or `<branch>.pr-comments.md` (no rename, nothing else). `<branch>.pr-comments.md` stays the reviewer's prose for people; the gate does not read it. A review round that ends on Changes deletes `<branch>.approve` in the commit that stages its review (a stale file names an older commit and is refused anyway).

Kept, unchanged: the Lead's reads for money and migration paths (P-823: ready-opener.sh still needs "Lead read the diff: <head>" on a lead-read path); Claude Code Review on risky paths (`.claude/approvals.yml` not touched); the PR-author exclusion for after-reads (`after-read-owed.sh` not touched).

## Step 1 — every place a founder line or click was needed (map, with evidence) and what this PR does

| # | Place (origin/main db9f66761) | How I know | Change | Test |
|---|---|---|---|---|
| 1 | `.github/workflows/pr-suites.yml` job plan, step "a dispatched run (OS-87)" (lines 64-74) | jq over issue comments: only "Reviewer: Approve <head>" by `owner + vars.REVIEWERS` let a dispatched run start | the jq is replaced by `reviewer-gate.py --who "owner REVIEWERS"`: the same comment line, or (a)+(b) | `check-reviewer-gate.sh` (all cases) |
| 2 | `.github/workflows/ci.yml` job b-step "the test merge on today's main", full run (lines 154-158) | same jq, same login list, for a `workflow_dispatch` full run | same helper call | `check-reviewer-gate.sh` |
| 3 | `.github/workflows/ready-opener.yml` + `product/tools/ready-opener.sh` (rule 2) | draft → ready only on a "Reviewer: Approve <head>" comment; the workflow started only on `issue_comment` | rule 2 now calls `reviewer-gate.judge()` (any writer, as before, or (a)+(b)); the workflow also starts on ci's `workflow_run` (completed, pull_request runs) and a 20-min sweep of open `claude/**` drafts (`schedule`), both main's copy, because the staged path posts no comment | `check-ready-opener.sh`: 5 new P-964 cases (accepted on head; (a) on an older commit; no staged line; parent named with other changes; parent named, staged file only) + the workflow-shape case updated; 59 passed |
| 3b | user-authored drafts need the person's Ready click (the App's GraphQL call is refused for them) | ready-opener.sh's refusal branch; lanes' PRs are opened by the qa PR opener App | **not changed**: lane PRs are App-authored, so the App marks them ready; a draft a person opened by hand still needs that person's click. Gate-file PRs stay drafts (the founder merges those anyway) | — |
| 4 | `.mergify.yml` queue rules (verdicts, product, product-alone, pipeline, records; lines 475-600) | every `queue_conditions`/`merge_conditions` entry read: `check-success` of Claude Approvals, ci, pr-rules, pr-suites, xfa-engine, skeleton, plus file and draft rules; no `#approved-reviews-by`/`approved-reviews-by` condition anywhere (grep) | **no change needed**: no condition needs the founder. The only founder step left is by design: `.claude/approvals.yml` blocks gate paths, so the founder merges gate-file PRs | — |
| 5 | `product/tools/lead-pr.sh label` | `team_line` regex for "Reviewer: Approve <head>" by a writer, not a bot | calls `reviewer-gate.py --repo --pr --head` | `check-reviewer-gate.sh` (shared rule) |
| 6 | `product/tools/queue-blocked.py` `approved_by_comment()` | same last-verdict rule, owner + REVIEWERS | `RG.comment_approve()`, then `RG.judge()` for the staged path | `check-reviewer-gate.sh` |
| 7 | `product/tools/proof-read-watch.py` `read_wait()` | same rule, inline | `RG.comment_approve()`, then `RG.judge()` through a new `Source.one()` (fixture file `gate_<path>.json` or gh.sh); the wait is timed from claude[bot]'s review when the staged path approves | `check-reviewer-gate.sh` |
| 8 | `product/tools/lead-blockers.py` part (b) | RED for any staged Approve not naming the head | reads the `.approve` file through `RG.staged_line()` (the gate's own reader); not RED when `RG.staged_from_git()` accepts (head's parent named, head commit stages only the review files) | `check-lead-blockers.sh`: #1 now stages together with a code change (still RED), new #5 names the parent from a staging-only commit (no RED); 16 passed |
| 9 | `product/tools/after-read-owed.sh` | reads only "Lead read the diff" lines (P-823) with the PR-author exclusion, never "Reviewer:" lines | **not changed** (kept on purpose) | — (no change, no new test) |
| — | reports, not gates: `sle-watch.py` (R latency), `cockpit-data.py` (reviewer_ok), `review-rounds.py` (round count) | grep for the Approve pattern | not changed in part 1: they may show a staged-path PR as "no reviewer Approve" until part 2 | — |

Also: `qa-pr-trigger.yml` runs `check-ready-opener.sh` when `reviewer-gate.py` changes; `ci.yml`'s tools list runs `check-reviewer-gate.sh`.

## Step 3 — tests (`product/tools/check-reviewer-gate.sh`, in job ci's tools list; US$0, no network)

Accepted: (a)+(b) on the head; (b) naming the parent from a commit that changes only the staged file (fixture and real git); the founder's line alone (listed login, and any writer).
Refused: (a) missing; (a) by another login; a later CHANGES_REQUESTED by claude[bot] on the head; **(a) on an older commit**; (b) missing (no `.approve` file; the line only in `pr-comments.md`); (b) naming an older head; the `.approve` file not exactly the one line (empty, a trailing space, a second line, a second blank line, a leading blank line, CRLF, uppercase hex, 39 or 41 hex, a short SHA, "Approved", lowercase "reviewer:", two spaces, a BOM, a trailing full stop, bold, prose before it, a Changes line); the head in a fork (read from the PR, or given by the caller) or with no head repository; the parent named with a code file in the same commit, on a merge commit, with the file renamed in, or with a review file deleted; comment path: a non-writer, a bot, a writer not in the list, the founder's Approve followed by a later Changes, a quoted comment line; a writer's Changes on the head or on the parent the staged line names vetoes the staged path. Accepted also: the exact line without its newline; the parent named from a commit that adds or modifies only the `.approve` file, only `pr-comments.md`, or both. **51 cases, all pass** (`check-reviewer-gate.sh`).

## Done when

- [ ] this PR is open and ready; ci, pr-rules, pr-suites and Claude Approvals green on its head (Claude Approvals blocks gate paths by design: the founder merges);
- [x] fresh Opus review round 1 on 54766cdb6: Changes (1 Important: a writer's Changes could be overridden; nits 2-5): fixed in the next commit with tests.
- [ ] a fresh Opus reviewer's `Reviewer: Approve <head>` names the code head (staged as the whole of `qa/reviews/claude-quirky-hamilton-pylwgw.approve` by a staging-only commit; its prose in `qa/reviews/claude-quirky-hamilton-pylwgw.pr-comments.md`);
- [x] `check-reviewer-gate.sh` (51), `check-ready-opener.sh` (60), `check-lead-blockers.sh` (16), `check-write-token.sh` (37), `check-qa-pr-opener.sh` (79), `check-workflow-security.sh`, `check-approvals-policy.sh`, `write-token.py` (0 findings) pass locally;
- [x] **Mutation (LR-138):** remove the `commit_id` comparison in `bot_approve()` → case "refused: (a) on an older commit" fails (run locally: `check-reviewer-gate: FAIL (refused: (a) on an older commit)`).
- [x] **Mutation (Lead 69's `.approve` ruling):** replace `S_LINE.fullmatch` with `S_LINE.search` in `staged_line()` → case "refused (.approve): a trailing space" fails, with 9 other cases that add text around the line (run locally).

## Risks and notes

- The staged path refuses a PR whose `head.repo.full_name` is not this repository (Lead 69 round 5): `judge()` takes it from the caller (the CLI, queue-blocked.py, proof-read-watch.py pass it) or reads the PR; ready-opener.sh, ci and pr-suites already skipped fork heads.
- In ci and pr-suites the writer's-Changes veto counts only `--who` logins (owner + REVIEWERS); ready-opener and lead-pr count any writer. Not a regression (the comment path read only those logins before); named here as Lead 69 asked.
- Rounds 1-6 parsed the Markdown review file; each round found another way a rendered file could differ from what the gate read. Lead 69 ruled (8 Dec): stop parsing Markdown. The staged path is self-attested by design (P-964 (3)), so the gate needs a line that cannot be misread, not hiding defences. This also removes the comment-stripping regexp CodeQL flagged on `130438a35`.
- **Lanes already running** stage their line in `pr-comments.md`, which the gate no longer reads: they must add the `.approve` file (one exact line). The founder's own comment line still works for them.
- A writer's "Reviewer: Changes" on the head (or on the parent a staged line names) blocks the staged path (review round 1, Important 1).
- The comment path in ci/pr-suites is now the last-verdict rule (a later "Reviewer: Changes <head>" by a listed login now cancels an earlier Approve); before, any Approve comment counted. Stricter, same as ready-opener and queue-blocked already were.
- The staged path trusts that (b) was written by a fresh reviewer agent; the gate cannot see who typed it, so (a) claude[bot]'s approval on the same head is the second key. Claude Approvals approves routine changes without a review (approvals.yml catch-all), so (a) proves "the policy passed on this head", not a review.
- ready-opener now also runs after every PR ci run and every 20 min (≈72 sweeps/day; each lists open PRs once and judges each claude/** draft: ~5 API calls a draft). Budget: well inside 5,000/h.
- proof-read-watch.py and queue-blocked.py make up to 3 more GET calls for an unlabelled PR without a comment Approve.
- Live AI off, US$0; no secret; nothing cancelled.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotEcXJQYT9hkmV7KvU
