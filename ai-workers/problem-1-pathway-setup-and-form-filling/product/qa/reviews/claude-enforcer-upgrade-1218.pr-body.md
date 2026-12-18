Title: pipeline: STALL-1218 — the Enforcer catches stalls it missed (C07/C08 needs_input, C16 briefs, C09 queued, red twice)

**Founder merge (pipeline path).** What you merge, in plain words: the Enforcer will now notice when the Founder desk or the Lead sits waiting on its own prompt. After 10 minutes it pushes you "open it and answer the prompt". It also tells the Lead when fewer than 4 lane briefs are ready to start, and when a PR has been `queued` for over 20 minutes with no Mergify batch holding it. When the same red stays unchanged for two runs in a row, it tells the desk "red twice, no action". The run's report to the Lead and the desk also says plainly when your push was not sent. The check count stays at 21 (A553). The Enforcer stays read-only: it answers no prompt and starts, stops or archives no session.

**Stacked on: #7696** (`claude/runtime-enforcer-checks`, fb7c5ab4: approved, not merged). This branch starts from that PR's head, so the diff shows #7696's change too until it merges. Merge #7696 first.

## What and why
Founder ask, 18 Dec 2026: the desk and the Lead kept getting stuck in unattended hours and nobody noticed. Evidence, measured from the session transcripts: from 12:19 to 14:44 IST the Founder desk sat behind its own open question card, and C08 printed "founder-desk: alive" at every run in that time. The Enforcer's own `DESK:` messages kept the desk's last activity fresh. Decision: one permanent Enforcer with at most 21 checks. The temporary task `desk-lead-liveness` covers change 1 until this merges, then it can be deleted.

* `.claude/skills/enforcer/enforcer.sh`:
  1. **C07 (Lead) and C08 (desk) are now functions with a needs_input rule.** A session whose `state` (or `status`) in list_sessions is `needs_input` (`need_input` and `requires_action` count the same) waits on a prompt that only a person can answer. While a session is in that state, the check does not read its last activity or its transcript, so a message from the Enforcer or another session never counts as activity. The first run that sees the state records `needs-input <lead|desk> <epoch>` in the stamp. At 10 min or more the check is red, and the PUSH says "the Founder desk (or the Lead) waits on a prompt: open it and answer the prompt". Any other state drops the marker.
  2. **C16 also counts startable briefs, and FAILs (for the Lead) under 4.** I added no new formula; the count comes from tools that already exist. It is the ready count from `finish-checks.py briefs-ready` (#7696: `product/briefs/ready/*.md` that `brief-check.sh` accepts) plus the night-list rows still to start (`night-list.py started` "MISSED START" lines, fix and qa-poll rows only), and the night rows count only when `night-list.py check` passes. If the briefs cannot be read, C16 FAILs; it never passes in silence. When lanes are low as well, the brief count is added after the arrow, so the red's push signature does not change.
  3. **C09 names each PR labelled `queued` for over 20 min that no Mergify batch holds.** A batch is an open `mergify/` PR (queue-batches.py's rule) whose title or body names `#N`, as in Mergify's draft body "to test [#7659](…)". The 20 min count from the PR's last `labeled queued` event. The finding rides on C09's line the same way queue-only-merge does: if C09 would otherwise pass, it becomes a FAIL for the Lead. If a label time cannot be read, the PR is still named. queue-blocked.py and queue-batches.py have no such count, which is why the check is new code.
  4. **Red twice.** The push step's Python now lives in a variable, `PYPUSH`, so the self-test can run it. When the same `red <Cnn>:<sig>` finding is in the previous stamp, it adds `red2 <Cnn>:<sig>` and one `DESK:` item: "🔴 red twice, no action: <finding>". That item goes out once per streak; a changed finding starts a new streak.
* `.claude/skills/enforcer/SKILL.md`:
  * The table rows for C07, C08, C09 and C16, the red-twice rule and the test line now match the script.
  * Push not sent: **checked and confirmed.** The skill sent the Lead its report (old step 8) *before* it tried the push (old step 9), and no step said what to do with a failed push. So on 18 Dec at 12:41 and 13:44 IST ("Remote Control inactive") nobody was told. The push is now step 8. Step 9 adds `PUSH NOT SENT: <the tool's answer, word for word>` to the Lead's report, and step 10 sends the desk `PUSH NOT SENT (<answer>): <push text>` so the desk tells the founder.

## Done when, with evidence
Run in this cloud copy, branch from #7696's head `fb7c5ab4`:
* `bash .claude/skills/enforcer/enforcer.sh --self-test` → **exit 0**, 185 ok (158 before). New cases:
  * **Replay, 18 Dec 12:19-14:44 IST.** Ten runs, stamp to stamp. Each run reads a desk with state needs_input, activity 1 min old (the Enforcer's message) and a last `[user]` line from the Enforcer. Results: "alive" is never printed; 12:29 is the first sighting (PASS, no push); 12:44 is red with the push "…open it and answer the prompt"; 12:59 is red twice, so the desk is told once; 13:14-14:44 are red with no second desk line, and the push repeats at 13:44 (60 min). The stamp carries `needs-input desk <12:29 epoch>`. Once the prompt is answered (state idle), the desk is "alive" again and the marker is gone.
  * **C07:** the Lead on its own prompt 9 min passes; at 10 min it is red even though it was active 1 min ago, and the step reads "open it and answer the prompt". A running Lead passes as before.
  * **C16:** 5 lanes with 3 briefs is a FAIL; 5 lanes with 4 briefs is a PASS; briefs unreadable is a FAIL; few lanes with few briefs puts both on the line. `briefs()` was run on stand-in tools: ready 2 plus night rows (fix and qa-poll counted, the standby Lead not) gives 4; a night list that fails `check` adds 0; finish-checks exit 2 gives ERR, never 0.
  * **C09:** #7678 queued 21 min with no batch is named. #7659 (held by batch #7759) and #7760 (queued 10 min) are not. An unreadable label time names the PR. An unreadable PR list is said on the line.
  * **Red twice:** a red on the 1st run gives no desk line, the 2nd run gives one, the 3rd gives none. A different finding gives none.
  * **SKILL.md:** steps 9 and 10 say PUSH NOT SENT.
* Live, read-only, 18 Dec: `c09queued` on GitHub's real open PRs gave "#7678 (21 min)"; #7659 and #7750 are held by batches #7759 and #7762. `briefs()` on main's tools gave `0 (wave 0, night 0)`: the five files in `briefs/ready/` are refused by brief-check, and every night row has started. So C16 will FAIL for the Lead from the first run after merge until briefs are written.
* `bash -n` is clean. The portability guards pass: no here-doc inside `$( )` (the push Python moved out of one), and no `\t` in a sed replacement.

Mutation: each change switched off in a copy turns the self-test red. nin() never matching → 7 FAILED; the `< 4` rule off → 2 FAILED; the 20-min rule off → 1 FAILED; the red-twice append off → 2 FAILED.

Duplicate check: I searched open PRs and branches for `enforcer.sh`. Three open PRs touch it. #7696 is the base. #7755 (P-1117 founder-click) adds 5 lines beside C19 and the C19 table row: no logic overlap, but its hunk sits next to this PR's C16 line, so a small merge conflict is possible. #7182 (C22, 15 Dec) would raise the count to 22, against A553's cap of 21. Both are raised as a "Question for the tech lead" on #7755. The old `claude/enforcer-*` and `claude/enforcement-sprint-*` branches are from 1 Dec and none is open.

Explainer: every 15 min the Enforcer now pushes the founder when the Founder desk or the Lead has waited 10 min or more on its own prompt. It tells the Lead when fewer than 4 lane briefs are ready to start, and when a queued PR has sat 20 min with no merge batch. It tells the desk when the same red was left alone two runs in a row, and its report says plainly when a push to the founder did not go out.

Known limits, unconfirmed:
* The field name: the brief says `state` is `needs_input`. I could not read a Mac `list_sessions` answer from the cloud, so the check accepts `state`, `status` or `session_status`, and `needs_input`, `need_input` or `requires_action`. If the Mac's answer names it differently, the check stays as it was before (no false red). Worth one look at a real answer.
* C09: Mergify holds at most 2 batches at once (`max_parallel_checks: 2`). A PR waiting its turn behind them for 20 min is named too. That is a yellow line for the Lead, not red.

## Review
* Fresh reviewer, round 1 (`59e58c1`): Approve, 4 nits. Fixed: C09 now reads up to 300 open PRs (it read 100); the C16 PASS line has its "; " separator; an archived Lead is "not a live session" even if its state is needs_input. Left as is: when C16 is UNKNOWN, its carried red can make the next red C16 count as "red twice" one run early. The cost is at most one early desk line, so I did not add a carry marker.
* Size (check-docs, P-203): SKILL.md was 12.1 KB, over its 10 KB cap. I shortened this PR's own rows and steps, and moved two parts word for word into a new section of `WAY-OF-WORKING.md`, "Enforcer stamp and cap": the report and push paragraph (now with the red-twice sentence) and the stamp / not-a-check / A529 paragraph. SKILL.md keeps a pointer that names the 21-check cap. SKILL.md is now 10,082 bytes, and check-docs exits 0.
(The Reviewer verdict on the head follows as a PR comment.)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTkC9QiE1v9kd6xk5s
