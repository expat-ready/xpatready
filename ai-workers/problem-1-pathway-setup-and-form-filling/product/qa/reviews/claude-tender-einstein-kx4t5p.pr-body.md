Title: pipeline: PIPE-247c — ready-opener: the App refusal explained (person-authored drafts only), and a merge-from-main head keeps its parent's Approve

Pipeline path (product/tools/): the **founder merges** this PR (P-214); ready-opener never marks it ready (gate files).

## What and why
Row PIPE-247c (P-973 (c), founder 9 Dec: "Yes, build all five now"): "Fix ready-opener's App key refusal (run 47982355798); accept an Approve on the parent when the only change since is a merge from main".

**1. The App key refusal: there is no key fault; nothing in GitHub settings needs a click.** Evidence, read through the API on 8–9 Dec:
- Every refused ready-opener run (47982355798 on #5895, 47962892675 on #5894, 47742845635 on #5483, 47730363003 on #5482, 47701550897 on #5512) judged a draft authored by a **person's account** (user type User), not by the App.
- The same App, same key, marked **its own** drafts ready by itself: #6013 (8 Dec 11:26 UTC) and #6106 (run 48182290268, 8 Dec 23:00:49 UTC, log line: "ready-opener: #6106 marked ready — approved on 2a32434… by comment 'Reviewer: Approve 2a32434…'"). The timeline of each shows `ready_for_review` by `expat-ready-qa-pr-opener[bot]`.
- No ready-opener run has failed since 03:54 UTC 8 Dec: commit 6006490514 (on main) already stops calling GitHub for a person's draft and gives one warning instead ("the desk marks it Ready"), and the refusal message names both causes.
So part 1 needs no code: the done-when line "turns an App-authored draft ready on its own on a test PR" is shown on #6106 (a real PR, run 48182290268). Drafts opened by a person still need a person's "Ready for review" click; the way to avoid that is the lanes' rule already in force: push the branch with its `.pr-body.md`, so the App authors the PR.

**2. A merge-from-main head keeps its parent's Approve (new).** Until now `git merge origin/main` (or GitHub's "Update branch") after the reviewer's Approve moved the head, so the draft waited for a second Approve of a commit that only brought main in. Now ready-opener.sh, when the head itself is not approved and no writer's verdict names the head, asks `reviewer-gate.py main_merge_parent()` whether the head is **only** a merge of the base branch into its parent, and if so judges the parent with the unchanged `judge()`:
- the head has exactly two parents in the order [PR's previous head, base commit];
- the base commit is the base branch's tip or an ancestor of it (compare: identical or ahead);
- no path is changed by both the PR and main, either side of a rename (that needed a resolution nobody reviewed);
- the merge's own diff (parent → head) is exactly main's diff (merge base → base commit): same paths, statuses and blob ids, nothing more, nothing dropped;
- any compare listing 300 files (GitHub's cut-off) refuses; one level only (a parent that is itself an unapproved merge needs its own Approve);
- a writer's verdict naming the merge head itself still wins (a Changes on the head is never overridden), and so does claude[bot]'s newest review on the head when it requests changes;
- only for a PR whose base is `main`, compared against `main` itself (a PR's base can be retargeted, so it is never the trust anchor);
- a Lead-read path (money, migration, permissions) may then carry the Lead's read of that same parent.
`judge()` and every other reader of reviewer-gate.py are unchanged; only ready-opener uses the new function.

Files: `product/tools/reviewer-gate.py` (new function `main_merge_parent`, header line), `product/tools/ready-opener.sh` (reads the PR's base branch, the fallback, rule 2's header), `product/tools/check-ready-opener.sh` (stand-in gh answers `commits/<sha>` and `compare/` per fixture; 15 new cases), this body file.

## Plan
One S PR, three tool files. Read through the API only (GET commits, GET compare), as data; no checkout of PR code; no new permission for the App.

## Done when
- `bash product/tools/check-ready-opener.sh` exits 0, including: an Approve on the parent with a head that only merges main → marked ready; the merge also changing a PR file, a different blob of main's file, main's change dropped, a path changed by both sides, a second parent not on main, parents reversed, a writer's Changes on the merge head, the parent not approved, an Approve on neither, a 300-file compare, a one-parent head, a base other than main, claude[bot]'s Changes on the merge head → each stays a draft; a Lead-read path keeps the Lead read of the approved parent.
- ready-opener turns an App-authored draft ready on its own: shown on #6106 (run 48182290268), no code change needed (see part 1).
- `bash product/tools/check-reviewer-gate.sh` still passes (judge() unchanged).
- Mutation below fails the test.
- stop after 3 tries on any step.

## Checks and results (this copy, exit codes)
- `bash product/tools/check-ready-opener.sh`: exit 0, 81 passed, 0 failed (62 before + 19 new)
- `bash product/tools/check-reviewer-gate.sh`: exit 0 (PASS)

## Mutation
In `main_merge_parent`, drop the "both change" refusal (`if both: return None, …`): the case "the PR and main both change a file" fails (the merge head is marked ready). Restored afterwards.

## Explainer
When a builder's work is approved and they then bring in the newest main, GitHub sees a new commit, so the robot that turns the draft "ready" used to wait for a second approval of a commit that adds nothing of the builder's. Now the robot checks, file by file, that the new commit only brought in what main already had; if so, the earlier approval still counts. Anything else still needs a fresh approval. The "App key" errors were not a broken key: they only happened on drafts a person had opened, which GitHub does not let the robot change.

## Duplicate check
Duplicate check: searched BACKLOG.md (lead/2026-12-08, "PIPE-247", "ready-opener", "merge from main"), open PRs (ready-opener, reviewer-gate, PIPE-247), main's code (`grep -rn "merge of main|merge from main"` over product/tools and .github: no such rule) and qa/BUGS.md; none.

## On the demo
Nothing changes on :4400 (pipeline tool only).

## Cost and context
US$0: no model call, live AI off.

## Review
- Round 1 (fresh reviewer, whole diff at 332c0ab): Changes, 1 Important, 2 Nit, each fixed in the next commit with a test that fails on 332c0ab (4 FAIL there, 81/81 now):
  - I1 the rule trusted the PR's own base branch (an author can retarget the base to an unreviewed branch, merge it in, then retarget back): fixed: the fallback runs only when the base is `main` and compares against `main`, never the PR's base ref.
  - Nit 1 a newer claude[bot] CHANGES_REQUESTED review on the merge head did not stop the fallback: fixed (its newest review on the head counts).
  - Nit 2 an odd base branch name turned every PR red: fixed (no name check needed now; any base other than main simply gets no fallback).
- Round 2: pending.

## Questions
- For the tech lead (Rule P-314): the stop check (stop-check.sh) flags this runtime copy for editing `product/tools/`. This row is itself a `product/tools/` change (the founder's P-973 (c)); it is a proposal the founder merges, so I kept it rather than undoing it. Recommendation: none needed; note it for pipeline rows run in builder copies.
- None for the founder's settings: no GitHub click is needed (part 1 evidence above).

Docs read: GitHub REST "Compare two commits" (files list capped at 300; `status` identical/ahead/behind/diverged; `merge_base_commit`) — https://docs.github.com/en/rest/commits/commits#compare-two-commits

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrZ5HjAwcXbxtwJXSv
