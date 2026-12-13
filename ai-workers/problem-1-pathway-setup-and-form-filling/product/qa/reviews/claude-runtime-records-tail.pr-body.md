Title: pipeline: READY-RECORDS-TAIL — a reviewed draft turns Ready when the only commits after the approved one are its own qa/reviews files

**READY-RECORDS-TAIL (founder via Desk 26, 12 Dec ~19:0x IST: "Yes, build it").** Pipeline files only (`tools/reviewer-gate.py`, `tools/ready-opener.sh`, `tools/check-ready-opener.sh`): **the founder merges it; it stays a draft for him.** No migration, no shared contract, no product code. Live AI off, US$0.

## What and why
Today none of the 17 open claude/** drafts can pass the gate: claude[bot] does not review drafts, and lanes push records commits after their Approve line. This adds one path to `judge_pr()`, exactly the row's:
* **records_tail()**: the newest writer line `Reviewer: Approve <full sha>` names A, and it is the last writer `Reviewer:` verdict of all, so a later Changes on any commit, or one naming no SHA, refuses. Walking back from the head, every commit has exactly one parent (a merge refuses). Each changes only this branch's own `product/qa/reviews/<branch, / as ->.<suffix>` files, both sides of a rename (a commit listing 300+ files refuses). The walk reaches A within 20 commits. The head is then judged at A: the code in the head is exactly the code reviewed.
* `<suffix>` is one name plus at most one extension (`md`, `txt`, `json`), so `<slug>.y.pr-body.md` (branch `<slug>.y`) and `<slug>.d/x.md` are not this branch's files.
* Runs only when no writer verdict names the head, and not when claude[bot]'s newest review on the head requests changes. PIPE-247c (the merge-of-main rule) does not stack with it.
* **Rule 4 (Lead read)** after a records tail needs the line naming the **head**; a Lead read of A does not count. Gate files still keep the PR a draft (unchanged, ready-opener rule 3), and rule 5 (head re-read before the call) is unchanged.
* `ready-opener.sh`: header lines and the log line `ready-opener: #N judged at A via records tail (k commits)`, nothing else.
* The `reviewer-gate.py` command line is unchanged: it still runs `judge()` alone. Round 1 dropped a change to it, because the row does not name one.

Item: none (pipeline)

Duplicate check: searched open PRs and branches for READY-RECORDS-TAIL and "records tail", `BACKLOG*.md`, and `main`'s tools; found none. The row is in BACKLOG.md on `lead/2026-12-12` (records PR #6628). ready-opener.sh and reviewer-gate.py check the exact head only; the PIPE-247c merge-parent rule is the model.

## Done when
Done when: the BACKLOG row READY-RECORDS-TAIL's Done when passes in `check-ready-opener.sh` (each case one line, plus the mutation line), and the gate is run read-only on #6659 (the tech lead's live example, in place of #6632) before and after. Because the CLI stays `judge()` alone, the whole gate is called as `judge_pr(gh_get, 'expat-ready/xpatready', N)`, main's copy against this branch's. Stop after 2 tries, then "Question for the tech lead".

`bash product/tools/check-ready-opener.sh`: exit 0, **116 passed, 0 failed**. The row's cases, one line each:
* PASS  TAIL: two commits after A change only qa/reviews/<branch>.* -> marked ready, judged at A, log line
* PASS  TAIL: the same tail plus one code line -> stays a draft
* PASS  TAIL: an Approve on a SHA that is not an ancestor -> stays a draft
* PASS  TAIL: a Changes verdict after A -> stays a draft
* PASS  TAIL: a tail touching another branch's review file -> stays a draft
* PASS  TAIL: a merge commit in the tail -> stays a draft
* PASS  TAIL: a Lead-read path with no Lead read -> stays a draft
* PASS  TAIL: ... a Lead read naming A, not the head -> stays a draft (rule 4 needs its head line)
* PASS  TAIL: a stale exact-head rule is unchanged: Approve on the head -> marked ready, no records tail
* PASS  TAIL: ... an Approve on an older head with no records tail -> stays a draft as before

Edge cases added: a rename between two of the branch's own records files counts; a rename out of a code file does not. Also covered: a Changes line naming no SHA, a file of branch `<slug>.y`, a folder under the branch prefix, claude[bot] Changes on the head, a writer's non-Approve on the head, an Approve more than 20 commits back, and a Lead read naming the head (passes).

Mutation: `sed 's/if x and not tail_file(x, branch)\]/if x and False]/'` on a copy of reviewer-gate.py (the path check dropped) → the code-line case is marked ready, so its test fails: `PASS  TAIL mutation: without the path check the code-line case is marked ready (so the code-line test catches it)`.

**Live, read-only (GET only), `judge_pr()` from main 59ed8fbe08 and from this branch at 07a43c5b42:**
| PR | main 59ed8fbe08 | this branch |
|---|---|---|
| #6659 | `NO no 'Reviewer: Approve 49fa0da261…' comment, and no APPROVED claude[bot] review on this head` (exit 1) | `NO … no records tail: commit 49fa0da261b2 changes more than this branch's qa/reviews files (qa/reviews/claude-nice-tesla-dkwynr.pr-body.md)` (exit 1) |
| #6632 | `NO it touches a Lead-read path (…migrations/20261212180000_shared__qa1076_door_children/migration.sql, …rollback.sql) and has no 'Lead read the diff: dfca771970…'` | the same NO: the head passes (claude[bot] APPROVED), then stops at the Lead-read rule, as the row says |

**#6659 does not turn OK, and under the row it should not.** Its tail after 0bcba9c622 changes files outside `product/qa/reviews/<branch>.*`:
* f6ab0e5d32 changes the root `qa/reviews/claude-nice-tesla-dkwynr.pr-body.md`;
* 0cd993bed2 changes `product/screens/ENF-C13-AUTHOR/review.md`;
* 49fa0da261 renames the root file into `product/qa/reviews/`.

Accepting it would widen what counts as reviewed beyond the row, which the brief forbids. See the question below.

Explainer: not applicable (no screen change).

## Checks
* `check-ready-opener.sh` exit 0 (116/0); `check-reviewer-gate.sh` exit 0 (PASS); `check-lead-blockers.sh` exit 0 (16/0).
* `run-suites.sh --changed origin/main..HEAD`: exit 0 on 6c4b4b3a62 and again on 07a43c5b42.

## Review
* Round 1 at 6c4b4b3a62: the reviewer gave **Changes** (`qa/reviews/claude-runtime-records-tail.review.md`) and the breaker gave **Approve**, 5 Minor (`…break-report.md`). Staged line: `Reviewer: Changes 6c4b4b3a62d96285d0b22eb841fa15b1aa0ac920`.
  * I1, a CLI change outside the row: dropped in 07a43c5b42.
  * N2, the not-an-ancestor case passed for the wrong reason: its tail is now records-only, and the test asserts "not within 20 records commits", in 07a43c5b42.
  * N3, claude[bot]'s review read twice: now read once, in 07a43c5b42.
  * P4 (Pre-existing): `Fresh reviewer:` lines are not read by the verdict pattern. Left for its own row.
  * Breaker Minors 1-5: not fixed, with one reason each. M1 (a Reviewer line naming no SHA blocks the tail) and M4 (an empty commit blocks the tail) both fail closed. M2 (symlink or submodule at a records path): the commits API gives no file mode, and the path is still this branch's own. M3 (branch names that share a slug): only that branch's own records files are reachable this way. M5 (edited or hidden Approve lines): the same rule as the exact-head Approve today, and writers are trusted.
* Round 2 at 07a43c5b42, a diff-only review of 6c4b4b3a62..07a43c5b42: **Approve**, with 0 Important, 0 Nit and 1 Pre-existing (P4). It checked that the claude[bot] refactor keeps PIPE-247c's behaviour for a base of main and for any other base. Staged line: `Reviewer: Approve 07a43c5b42ed67272ed23b628c9f5bb036456df8`. Every commit after 07a43c5b42 changes only this branch's own `qa/reviews/` files. Main's gate checks the exact head only, so this PR, which the founder merges, needs the founder's or the Lead's step. Once this rule is on main, that tail would count.
* Reviewer's open questions for the tech lead (not blocking):
  * a tail case in `check-reviewer-gate.sh`;
  * whether a tail commit that deletes `<branch>.approve` should stop the tail;
  * the observe-only reviewer-gate check posts success on gate-file PRs. It does so today for an exact-head Approve too, so this needs settling before that check is required.
* `pr-body-check.py`: exit 0.

On the demo: nothing changes (pipeline tools only; the 13 Dec demo copy is untouched).

Docs read: none (no new library API)

## Questions
Question for the tech lead: should the records tail also accept a lane's review record `product/screens/<item>/review.md` (and break report), and the old root path `qa/reviews/<branch>.*`? #6659's tail uses both, so as the row is written it stays NO. My recommendation: no for the root path (lanes have moved to `product/qa/reviews/`; #6659 is one-off). For `screens/<item>/review.md`, add it only by changing the row, with the item named in the PR's `Item:` line, because a path keyed by item rather than branch is easier to aim at another PR's record. For tonight, #6659 needs an Approve naming its current head 49fa0da261; any records commits after that then ride the tail.

Question for the tech lead: the Stop hook refused this runtime copy's stop (quoted word for word, P-892): "Rule P-314: this runtime copy changed the tech lead's files (rules, skills, settings, decisions, backlog; P-521, P-387). Fix: undo them (git checkout origin/main -- <file>) and propose the change in your PR or to the tech lead: ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/check-ready-opener.sh, ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/ready-opener.sh, ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/reviewer-gate.py". These are the three files the row's touch list and Lead 14's brief gave this lane, for the founder to merge. I have not reverted them and have not routed around the hook. Please confirm this PR is the proposal P-314 asks for, or move the row to a lane the hook allows to touch tools/.

Context share: about 45%. Cost: US$0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQghDpkUtuwyMLRuH2
