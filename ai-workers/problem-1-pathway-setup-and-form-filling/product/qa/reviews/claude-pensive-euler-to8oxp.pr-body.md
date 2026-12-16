Title: pipeline: lead-sync can never freeze the main copy (SB-1)

**The founder merges this** (it changes hooks, tools, `.claude/settings.json` and `ci.yml`). Founder order, P-214, goes ahead of the queue. Pipeline lane from Lead 47 via Founder desk 3; reports to the current Lead (Lead 48). **Live by 15:00 IST 7 Dec.**

**What happened (7 Dec 12:19-12:23 IST).** In the Mac main copy, `lead-sync.sh start` merged origin/main into lead/2026-12-07 and hit a conflict in `product/CURRENT-LEAD.md`: Lead 47's line on the branch; Lead 45's line plus `current_desk` on main. The merge stayed in progress (MERGE_HEAD) and `.git/lead-sync-refused` was written, so `lead-sync-gate.sh` blocked every prompt. The next start said "could not be stashed", because unmerged paths cannot be stashed. The branch had nothing beyond `origin/lead/2026-12-07`, which already held the resolved merge: a fast-forward was all it needed. A sandboxed `git merge` and `git merge --abort` stop half-way, because the sandbox cannot write under `.claude/skills` ("unable to unlink").

**What changed**
* a. **Fast-forward first** (`tools/lead-sync.sh`). When the copy is on `lead/<today>` (or tracks `origin/lead/<today>`), start also fetches `origin/lead/<today>`. That fetch has half the main fetch's time limit, and its failure is ignored. When `git rev-list origin/lead/<today>..HEAD` is empty, start fast-forwards to it before any merge of origin/main.
* b. **No merge is ever left in progress.**
  * Step 0 of start: a leftover MERGE_HEAD, CHERRY_PICK_HEAD, REVERT_HEAD or unmerged path is aborted first, then the start retries. Its changes are saved as `.git/lead-sync-kept/<time>-left-in-progress.patch`. "Could not be stashed" no longer happens.
  * Every merge (in start, and in lead-watch's `auto` mode) is worked out first with `git merge-tree --write-tree`, which writes nothing in the copy. A conflict that no rule resolves refuses **before any merge starts**.
  * No merge, fast-forward, switch, recut or stash starts unless every path it would write passes a real write probe (one `mktemp` per folder). Otherwise start refuses with the exact terminal command (`git -C "<copy>" merge --no-edit origin/main`, and so on). The gate shows that command.
  * `safe_abort` replaces every `merge --abort` / `cherry-pick --abort`. When every path can be written it runs `git reset --merge`. Otherwise it runs `git reset` (index only, which drops MERGE_HEAD) and restores each writable path from HEAD. It never needs a write under `.claude/skills`. If an unwritable path still differs from HEAD, it names the `git checkout HEAD -- <paths>` command to run in a terminal.
* c. **Lead 47's ruling:** `CURRENT-LEAD.md` conflicts take the Lead branch's side; main's `current_desk:` line is kept only when the branch has none. This is in lead-sync.sh's conflict resolution, so it covers both the merge and the recut replay. Any other records conflict still refuses, cleanly.
* d. **Rule SB-1.** One row in `RULES.md`; the full text word for word is in `rules/tech-lead.md`, plus a line in WAY-OF-WORKING › Guards and a GLOSSARY prefix row. `check-docs` needs an ID of the form `ABC-1`, so it is SB-1, not "E1-SB". `lead-sync-gate.sh` now also runs as a PreToolUse (Bash) hook (`settings.json`). In the main copy only (`lane.sh whoami` = lead), a sandboxed Bash running any of these is denied:
  * `git merge` (`--abort` included) or `git pull`;
  * `git reset --hard`, `--merge` or `--keep`;
  * `git checkout` / `git switch` of a branch, or of `.claude` paths, `.` or `:/`.

  These pass: `merge-base`, `merge-tree`, `reset --mixed`, checkout of named paths outside `.claude`, `lead-sync.sh` itself, any unsandboxed command, and every lane or cloud copy.
* e. **Tests.** `tools/check-lead-sync.sh` was deleted on 3 Dec (1c18d1a69, the pipeline switch) although both scripts name it as their test. It is restored (58/58 against today's script) with 14 new cases, and `ci.yml` (job pr-checks) now runs it.

**Checks and results**
* `bash product/tools/check-lead-sync.sh`: **72 passed, 0 failed** (about 75 s). New cases:
  * **the 7 Dec sequence:** branch and main both rewrite CURRENT-LEAD.md; a merge is in progress with a refusal marker; `origin/lead/<today>` holds the resolved merge, with no local commits; `.claude/skills` is read-only. Result: abort, then fast-forward, 0 behind, no MERGE_HEAD, no marker, gate open, Lead 47 plus desk 3 in the file, and the patch kept;
  * the CURRENT-LEAD rule both ways (desk line kept from main; the branch's file taken whole when it has its own desk line);
  * a merge that must write a read-only `.claude/skills`: it refuses before starting, HEAD and tree unchanged, and both the output and the gate name the terminal command. Run where the path is writable, it merges;
  * **the fail case:** a STATE.md conflict refuses naming it, with no MERGE_HEAD, HEAD unchanged and the marker written. The next start gives the same refusal, never "could not be stashed";
  * auto mode never starts a conflicting merge;
  * the gate denies or passes the commands listed in d.
* Mutation: the same test run against origin/main's `lead-sync.sh` and `lead-sync-gate.sh` gives **62 passed, 10 failed**: every new case except "a lane copy is never refused" (which passes on both) fails.
* The read-only stand-in: on CI (not root) it is a real `chmod -R a-w`. A root shell ignores chmod, so there the test passes `LEAD_SYNC_RO=.claude/skills` (a test-only variable; the probe treats that prefix as unwritable).
* `bash product/tools/check-docs.sh`: docs OK. `check-records-keep-facts.sh` 12/0, `check-workflow-security.sh` 24/0. `jq . .claude/settings.json` is valid.

**Cost:** US$0. **Risk:** medium-low. The change is in the Lead copy's sync and one new PreToolUse hook, which does nothing in lane and cloud copies. lead-sync now refuses earlier, and more cleanly, never more often for a copy whose paths can be written.

**Undo:** revert this PR (one `git revert -m 1 <merge>`). lead-sync.sh and the gate go back to today's behaviour, and the PreToolUse entry leaves settings.json with it. Nothing else depends on it. In a frozen copy before then, the old way out still works: type `unstick`, or in a terminal run `git merge --abort` (or `git reset --mixed origin/lead/<today>`), then `lead-sync.sh start`.

**After merge:** Desk 3 confirms every live session in the folder accepts a prompt. Skills and hooks take effect from the next session.

**Questions for the tech lead** (each with my recommendation):
* `auto` mode (lead-watch) still does not apply the CURRENT-LEAD rule: on a conflict it now reports an ACT without starting a merge, and the next session's start resolves it. I recommend leaving it so (a mid-session merge stays conservative).
* The gate denies `git checkout -b <new>` / `git switch -c` in the main copy too (it does not tell a branch creation from a switch). I recommend keeping it simple; branch creation there is rare, and an unsandboxed run passes.

Duplicate check: searched open PRs for "lead-sync" on 7 Dec (GitHub search: 5 hits, all PF-19 mail rows or records that only mention the word; none changes lead-sync) and origin/main 7f07ae66f: none.

**Fresh review** (separate Opus agent; it did not build this). No Blocker or Major. It rebuilt the real failure with `chattr +i` on `.claude/skills` (a true read-only folder, even for root). A raw `git merge --abort` printed "unable to unlink … Could not reset index", as on 7 Dec. `lead-sync.sh start` then removed MERGE_HEAD, put the other files back, kept the patch, and refused naming only the skill file, with the exact `git checkout HEAD -- …` command. Minor findings, left for a follow-up row so this lands by 15:00 (each one fails safe; none leaves a merge in progress):
1. The "7 Dec sequence" test's read-only folder is not touched by the in-progress merge, so the case where an unwritable file stays different from HEAD and the start refuses naming it is checked only by the reviewer's hand run. Follow-up: main changes the skill in that setup, plus a case that expects that refusal.
2. A merge that fails for a reason other than a conflict (a single file the sandbox denies inside a writable folder) shows the text "conflicts in a record or a commit hook refused it ()". The tree is safe; only the wording is wrong.
3. Run sandboxed right after the real incident, the start refuses (terminal command) instead of fast-forwarding past the stuck file. The SessionStart hook runs outside the sandbox and recovers fully.
4. and 5. The gate's parser misses some forms (`/usr/bin/git`, `bash -c`, quoted paths, `-C "<path with spaces>"`, stash pop, restore). It blocks some harmless ones (`checkout -b`, a commit message containing "; git merge").
6. Add `--binary` to the patch kept at step 0. 7. Without gtimeout on the Mac, the second fetch is bounded only by the low-speed limit. 8. An untracked file that origin/lead adds blocks the fast-forward; that refusal is clean. 9. Small points: awk -v and backslashes; unquoted paths in printed commands; the write probe can touch a dev server's watch.

**Review rounds since** (each a fresh Opus agent):
* At 0d800f7, after the first merge of main, the reviewer asked for changes. **M1 (Major):** the write check tested folders only, so a file the sandbox protects on its own (`.claude/settings.json`) let a merge start and fail, with the empty "conflicts in a record … ()" refusal. That is item 2 above.
* 135a9f9 fixed it:
  * each existing file is also tested with an append-open that writes nothing;
  * a merge that fails with no conflict names its real cause and the terminal command;
  * a fallback for a git without `merge-tree --name-only`;
  * the gate also refuses `rebase`, `cherry-pick` and `stash pop/apply`;
  * 2 new test cases.

  `check-lead-sync.sh` is 74/0; against the 0d800f7 scripts it is 72/2 (the M1 case and the gate case fail). The reviewer approved 135a9f9: it rebuilt M1 with `chattr +i`, and start refused before starting, with no MERGE_HEAD and HEAD and tree unchanged.
* Its new minors, for the follow-up row:
  * when a commit hook refuses the merge commit, the text blames "no conflict";
  * one refusal prints two different terminal commands;
  * more gate forms are missed (quoted or absolute `.claude` paths, `timeout git merge`, `git restore`, `git am`, `git revert`);
  * a protected file that main newly adds is not caught;
  * the probe starts one subshell per file.
* Main was merged in twice (#5698 went dirty both times). `RULES.md` and `rules/tech-lead.md` take main's side (the D4 and E3 sections); only the SB-1 row and line are added.

The `Reviewer: Approve <head>` for the current head is posted on the PR by the Lead (P-911: a lane does not post gate lines).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoxAMQnec2yEdoJyy9b
