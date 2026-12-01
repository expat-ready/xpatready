**What and why.** Enforcement sprint item 2 (founder A530 / P-882 item 2 and P-885 / A533 (B); tech lead Lead 9). It fixes the prompt gate that blocked two Leads on 30 Nov from 21:13 to 23:40 IST: 7 untracked tools files identical to main's stopped the merge, and the sandbox cannot write .claude/skills. It also fixes the 1 Dec 08:45 IST case where the Enforcer task's session start stashed the Lead's unsaved records. Changes to the existing lead-sync.sh and lead-sync-gate.sh only (the A529 freeze allows this one fix):
* **Leftovers:** untracked files that main also has, byte for byte, are moved aside to `.git/lead-sync-aside/<stamp>/` before the switch or merge. A file that differs from main's is never moved; the start still refuses.
* **settings.json:** a merge that conflicts only on `.claude/settings.json` takes main's copy (P-387). Any other conflict still aborts and refuses.
* **unstick:** a prompt whose first line starts with "unstick" always gets through the gate, with the reason and the sync command.
* **Recut after a records PR:** a lead/* branch is recut onto lead/<today> once its tree equals main's (its records PR merged), and a lead/<older day> with no commit of its own is recut too. An existing lead/<today> is never reset, and pushed history is never rewritten.
* **Founder push:** the first prompt after a trip passes once, only to send the founder a PushNotification and try the sync. `.git/lead-sync-pushed` then blocks every later prompt until a sync succeeds; a refused sync never re-arms the pass.
* **Session check (P-885 B):** session-start passes the hook's session_id. lead-sync runs only when it matches the current_lead line (`current-lead.sh --id --no-fetch`, "local_" ignored). Any other session, an empty id or an unreadable line is skipped: nothing is fetched, stashed, moved or marked.

**Plan.** Change the two scripts in place, extend check-lead-sync.sh with one case per rule, and run a mutation for each.

**Checks and results** (each command and its exit code):
* `bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/check-lead-sync.sh` → 38 passed, 0 failed (exit 0). Before: 23 cases.

**Before and after:** nothing visible

**On the demo:** nothing

**Cost:** US$0. Live AI off.

**Risk:** medium (pipeline, the Lead's start). The sync now does more at session start (moves files, resolves one conflict, recuts). Every new path keeps work: files go to `.git/lead-sync-aside`, commits are kept, and a refusal names what to do. If the session-id formats differ on the Mac, the sync is skipped for the real Lead. That is safe (nothing stashed), and lead-watch's E2 "behind" ACT still fires.

**How to revert:** revert this PR

**Explainer**
What changed: the Lead copy's start-up sync clears identical leftover files and settings conflicts by itself, lets "unstick" through, pushes the founder once when it trips, and runs only in the current Lead's session.
Why: on 30 Nov the gate silently blocked two Leads for 2.5 h; on 1 Dec another session's start stashed the Lead's records.
What could break: a Lead start whose session id does not match the current_lead line skips the sync (safe; the copy may then be behind main until lead-watch's ACT).

**Questions** (each with your recommendation):
* Question for the tech lead: does the SessionStart hook's `session_id` equal the uuid after `local_` on the current_lead line on the Mac? Recommendation: check once on the next Lead start. The start line says "lead-sync skipped (P-885)" if they differ; if they do, map the format in `lead-sync.sh` L50-56. Just after a hand-over, the new Lead's first start is also skipped until the line is on a fetched ref. That is safe, but worth knowing.

**Done when:** `check-lead-sync.sh` passes 38/0, with one case per new rule. Each mutation fails its case:
Mutation: aside move removed -> check-lead-sync.sh "untracked files identical to main's" fails (exit 1)
Mutation: settings.json takes-main removed -> check-lead-sync.sh "conflict on .claude/settings.json" fails (exit 1)
Mutation: recut after records PR removed -> check-lead-sync.sh "records PR merged ... recut" fails (exit 1)
Mutation: guard on an existing lead/<today> removed -> check-lead-sync.sh "never resets an existing lead/<today>" fails (exit 1)
Mutation: unstick pass removed -> check-lead-sync.sh "a prompt starting 'unstick'" fails (exit 1)
Mutation: one-time push pass removed -> check-lead-sync.sh "first prompt after a trip" fails (exit 1)
Mutation: -e back to -nt -> check-lead-sync.sh "never re-arms the one-time pass" fails (exit 1)
Mutation: session check removed -> check-lead-sync.sh "P-885: a session that is not the current Lead" fails (exit 1)

Reviewer (Opus, fresh context): round 1 Changes on ffb35606d (5 findings, all fixed); round 2 `Reviewer: Approve dfc724c31c1d20fa606b48fdbb31f65714720ef7`.

Item: none (pipeline; founder A530 item 2, P-885 (B)).

Duplicate check: searched open PRs and origin/main ed969dc37 at 08:31 IST for changes to lead-sync.sh or lead-sync-gate.sh; none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda6uaZZALDEYaeFURfk
