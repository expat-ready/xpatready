Title: pipeline: PIPE-READER-ID part 1 — no founder approval line needed (P-964): claude[bot] approval + staged reviewer line on the exact head, one shared rule

**Backlog row:** PIPE-READER-ID, part 1. **Decision:** P-964 (founder, 8 Dec 16:2x IST, word for word: "You have my approval to stop needing my approval lines. You can do it yourself or find a way"; recorded in records PR #6005).
**Merge:** this PR touches `.github/` and `product/tools/`, so Claude Approvals blocks it by design and **the founder merges it** (desk 7 opens it at "Merge pull request").

## What changes

No merge or ready step waits on a "Reviewer: Approve <head>" comment from the founder's account any more. One shared helper, `product/tools/reviewer-gate.py`, decides "is this head reviewed?" for every reader. A head counts as reviewed when EITHER holds:

1. **Comment path (unchanged, the founder's own line still counts):** the last "Reviewer:" verdict about the head, by a writer (OWNER/MEMBER/COLLABORATOR, never a `[bot]` login, only listed logins where the caller passes a list), is `Reviewer: Approve <full 40-hex head>`.
2. **Staged path (new, both together on the EXACT head of a PR whose head is in this repository):**
   - (a) the newest pull-request review by `claude[bot]` (user type Bot; the Claude Approvals app, `.claude/approvals.yml`) whose `commit_id` is the head is `APPROVED`;
   - (b) `product/qa/reviews/<branch, / → ->.pr-comments.md`, read from the tree **at the head**, has as its LAST verdict-looking line a column-0 `Reviewer: Approve <full 40-hex>` outside every fence and HTML comment (Lead 69's fail-closed rule, round 5: a verdict-looking line is any line that, after removing leading whitespace, `>` markers, a list marker, backslashes and `* _` and backticks, starts with `reviewer:` or `fresh reviewer:`, wherever it sits, also indented, quoted, listed, fenced or in an HTML comment; a file holding `<style`, `<script` or `<textarea` refuses; over-refusing is right; and, from the round 5 review, the Approve must be the file's last non-blank line after a blank line or the file start, and a file holding `<details`, `<?`, a `<!` block or a footnote `[^` refuses), naming the head, **or** naming the head's only parent when the head commit changes that file and nothing else (status added/modified, no rename). Anything else in that commit: refused.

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
| 8 | `product/tools/lead-blockers.py` part (b) | RED for any staged Approve not naming the head | not RED when `RG.staged_from_git()` accepts (head's parent named, head commit stages only that file) | `check-lead-blockers.sh`: #1 now stages together with a code change (still RED), new #5 names the parent from a staging-only commit (no RED); 16 passed |
| 9 | `product/tools/after-read-owed.sh` | reads only "Lead read the diff" lines (P-823) with the PR-author exclusion, never "Reviewer:" lines | **not changed** (kept on purpose) | — (no change, no new test) |
| — | reports, not gates: `sle-watch.py` (R latency), `cockpit-data.py` (reviewer_ok), `review-rounds.py` (round count) | grep for the Approve pattern | not changed in part 1: they may show a staged-path PR as "no reviewer Approve" until part 2 | — |

Also: `qa-pr-trigger.yml` runs `check-ready-opener.sh` when `reviewer-gate.py` changes; `ci.yml`'s tools list runs `check-reviewer-gate.sh`.

## Step 3 — tests (`product/tools/check-reviewer-gate.sh`, in job ci's tools list; US$0, no network)

Accepted: (a)+(b) on the head; (b) naming the parent from a commit that changes only the staged file (fixture and real git); the founder's line alone (listed login, and any writer).
Refused: (a) missing; (a) by another login; a later CHANGES_REQUESTED by claude[bot] on the head; (b) missing (no file / no Reviewer line); **(a) on an older commit**; (b) naming an older head; (b) a short SHA; (b) a later Changes verdict; (b) only inside a code block; (b) naming the parent staged together with other changes (fixture and real git); the parent named on a merge commit; the staged file renamed in; a line by a non-writer login in a comment; a line by a bot; a writer not in the reviewer list; the founder's Approve followed by a later Changes. Round 2 (fresh review, Important 1): a writer's own non-Approve verdict on the head, or on the parent a staged Approve names, is a veto the staged path never overrides; a quoted `> Reviewer: Approve` comment line does not count (nit 2). Rounds 3-4: fences in quotes and lists, fence closers, inline backticks. Round 5 (Lead 69's rule): refused when the last verdict-looking line is an indented, quoted, list-item, numbered/nested-quote, heading, `Fresh reviewer:` or `Reviewer\: Changes` after a column-0 Approve; a Changes inside a fence opened in a list item; a Changes after a fence inside an HTML block; a Changes inside an HTML comment; an Approve inside `<style>`; a `<script>` or `<textarea>` anywhere; the last Approve inside an HTML comment, on a comment-opening line, with words after the SHA, or inside a list-item fence; the head in a fork (read from the PR, or given by the caller) or with no head repository. Accepted: earlier Changes rounds (quoted, fenced, in a comment) with the Approve last; a trailing full stop. Round 5 review (fresh reviewer, Changes, 3 Important): refused when prose follows the Approve; the Approve sits in a multi-line link reference title, image alt or tag attribute, a processing-instruction, CDATA or details block; a footnote before the Approve holds a Changes; a Changes after the Approve as link text, a table row, entity-spelled, split by an empty tag, with a zero-width space or a homoglyph. 74 cases, all pass.

## Done when

- [ ] this PR is open and ready; ci, pr-rules, pr-suites and Claude Approvals green on its head (Claude Approvals blocks gate paths by design: the founder merges);
- [x] fresh Opus review round 1 on 54766cdb6: Changes (1 Important: a writer's Changes could be overridden; nits 2-5): fixed in the next commit with tests.
- [ ] a fresh Opus reviewer's `Reviewer: Approve <head>` names that head (staged in `qa/reviews/claude-quirky-hamilton-pylwgw.pr-comments.md`);
- [x] `check-reviewer-gate.sh` (74), `check-ready-opener.sh` (59), `check-lead-blockers.sh` (16), `check-write-token.sh` (37), `check-qa-pr-opener.sh` (79), `check-workflow-security.sh`, `check-approvals-policy.sh`, `write-token.py` (0 findings) pass locally;
- [x] **Mutation (LR-138):** remove the `commit_id` comparison in `bot_approve()` → case "refused: (a) on an older commit" fails (run locally: `check-reviewer-gate: FAIL (refused: (a) on an older commit)`).
- [x] **Mutation (round 5):** remove rule (2)'s "last" test in `staged_line()` (keep the last column-0 Approve instead of the last verdict-looking line, and drop the "alone, last non-blank line" test) → "refused (round 5): an indented Reviewer: Changes after a column-0 Approve" fails, with 19 other cases (run locally). Dropping only the verdict tracking is masked by the "alone" test (no case fails: the two tests overlap on purpose); dropping only "alone" fails "refused (round 5 review): an Approve in a multi-line image alt".

## Risks and notes

- The staged path refuses a PR whose `head.repo.full_name` is not this repository (Lead 69 round 5): `judge()` takes it from the caller (the CLI, queue-blocked.py, proof-read-watch.py pass it) or reads the PR; ready-opener.sh, ci and pr-suites already skipped fork heads.
- In ci and pr-suites the writer's-Changes veto counts only `--who` logins (owner + REVIEWERS); ready-opener and lead-pr count any writer. Not a regression (the comment path read only those logins before); named here as Lead 69 asked.
- Round 4's and round 5's own texts quote a literal `<style`, `<?`, `<![CDATA[` or `[^1]`; the commit that stages the review writes them as `&lt;`/`&#91;` (renders the same) so the file can pass the refusal list.
- The staged file's format is now strict: the reviewer's Approve line must be the last non-blank line, after a blank line. A review that adds anything after the Approve line refuses (over-refusing, as ruled).
- A writer's "Reviewer: Changes" on the head (or on the parent a staged line names) blocks the staged path (review round 1, Important 1).
- The comment path in ci/pr-suites is now the last-verdict rule (a later "Reviewer: Changes <head>" by a listed login now cancels an earlier Approve); before, any Approve comment counted. Stricter, same as ready-opener and queue-blocked already were.
- The staged path trusts that (b) was written by a fresh reviewer agent; the gate cannot see who typed it, so (a) claude[bot]'s approval on the same head is the second key. Claude Approvals approves routine changes without a review (approvals.yml catch-all), so (a) proves "the policy passed on this head", not a review.
- ready-opener now also runs after every PR ci run and every 20 min (≈72 sweeps/day; each lists open PRs once and judges each claude/** draft: ~5 API calls a draft). Budget: well inside 5,000/h.
- proof-read-watch.py and queue-blocked.py make up to 3 more GET calls for an unlabelled PR without a comment Approve.
- Live AI off, US$0; no secret; nothing cancelled.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotEcXJQYT9hkmV7KvU
