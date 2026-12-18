# Brief W1-1 · qa after-merge on the new account (cloud qa lane; Lead 20, 18 Dec 16:2x IST)

Item: none (qa)

`/qa after-merge`. Founder: "ALL focus on proving results" (RESUME §6 item 9); P-1109 (bug batches, daily count), P-1090 (retest within 2 h of a merge).

**Branch:** new, `claude/qa-after-merge-20261218-n1`, from origin/main (f850a0fe14 at 16:17 IST). Do not write to `claude/qa-retest-1218-1547`: the old account's lane pushed it at 16:04 IST.
**Not yours:** QA-1340, QA-1341, QA-1363, QA-358, QA-360, QA-407 and the 109 vs 110 capability count. The old lane has them; they come to you only if the Lead says so.

**Do:**
1. Round 1: the batch that landed 15:24-15:33 IST (#7681, #7674, #7572 SETTINGS-NO-TAB, #7708, #7714). Walk each on a fresh isolated copy at 1440 and 390 px like a person, and run its checks. Retest every QA- row its PR body names.
2. Round 2, when https://github.com/expat-ready/xpatready/pull/7630 is on main: retest QA-1342 (Major, film path). Then each later batch, in the order it lands, film-path rows first.
3. Re-check the FILM-1-READY lines that the merged PRs touch. Numbers move only on run evidence, never on a merge.
Pass: move the row to `qa/BUGS-CLOSED.md` with main's sha, the run and the date. Fail: keep it open with a dated note and the evidence.

**Do it yourself:** use your own tools: git (fetch, commit, push to this branch only), the studio's test scripts on an isolated copy, `product/tools/` scripts, and the visible browser for shots. Start with `bash product/tools/cloud-setup.sh`.

**First check, before any write:** `git fetch origin` and compare the branch head with the sha above. If it moved, or a commit on it is under 30 minutes old, another session may still own it (old account): stop and report to the desk. Then read the PR's newest `Hand-over:`, `Reviewer:` and Lead comments.

**Rules:** Model: Opus 5.5, effort: medium (P-608, P-788). One row per session. Live AI off, US$0. Never open a PR yourself and never force-push; push after every step (P-557). Merge main only on a conflict (P-270). Reviews by Opus in a fresh context (P-303), diff-only after round 1; the gate line is `Reviewer: Approve <full head sha>` alone at the start of a line. Read PR state at most every 10 minutes. Questions as "Question for the tech lead" PR comments. If a permission is refused, report the refused text word for word and stop that step; never look for another way round. No deploy, no merge, no label.

**Done when:** round 1 and the QA-1342 retest each have a report `reports/after-merge-2026-12-18-<hhmm>.md` with the command, its exit code and the main sha; BUGS.md and BUGS-CLOSED.md agree with it; and the branch is pushed with `qa/reviews/<branch>.pr-body.md` for the opener. Stop after 3 tries on any step.
