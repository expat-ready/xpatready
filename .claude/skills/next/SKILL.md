---
name: next
description: The builder's command for the Pathway Configurator: /next screens, /next forms, /next runtime or /next evidence, optionally followed by a backlog row or the founder's ask. Takes one ready row end to end on a branch from origin/main, has the reviewer agent approve it, and labels the pull request so Mergify merges it. Redirects a wrong copy. Use when /next is typed or someone says continue, next or carry on in a builder session.
---

# /next <area> [row] — one row, start to merged

Home: `ai-workers/problem-1-pathway-setup-and-form-filling/product/` (P). **The loop, the PR contents and every rule: P/`WAY-OF-WORKING.md` — read it first.** Work list and owners: P/`BACKLOG.md`. This skill keeps only the commands.

## 1. Guard
`bash P/tools/lane.sh whoami`: `lead` → "This is the tech lead's copy: type `/lead` here." Stop. `qa` → "Type `/qa <mode>` here." Stop. `unbound` → `lane.sh bind <area>`. Bound to another area → name it and stop. Then `lane.sh setup`.

## 2. Pick
* The row named in the message, else your top open row in `BACKLOG.md` (Owners, then Now, then Next). WIP: no new row while your last PR is unmerged.
* **Duplicate check first (P-526):** search the row's words and code names in `BACKLOG*.md` (done rows: `history/BACKLOG-done-*.md`), open PRs (records PRs too), `main`'s code and `qa/BUGS.md` (and the team's product on the integration track). Put `Duplicate check: searched <places>; none` or `found <id>` in the PR body. Found → "Question for the tech lead: duplicate of <id>" and stop; the copy that goes is removed before new work. Touch only what the row names; files another open PR touches → ask for the baton.
* **Requirements (P-604, LR-106):** read only your row's task spec, `python3 -I P/tools/task-spec.py <row>` (its Done when, its cells, and the requirement and decision text `trace-requirements.py --brief` prints); never invent a value, requirement or scope; unknown → write "not known" or ask (A73, P-502).
* **Finish whole (P-606):** each "Done when" line names the test that proves it before you build; no new capability while one you started has parts merged and parts missing (blocked over 2 h → pull the next ready one); a port's fake and real adapters pass the same contract test.
* Work one Release 1 item's whole chain (parts, J-row, qa proof); about 8 items in flight; start a new item only when one is Proven (P-719).
* Not ready (no acceptance test, an open founder question, a new screen part without an approved concept) → write the question with your recommendation for the tech lead and stop.
* **Stop rule (LR-121):** the brief and the PR body carry `Done when` (the test) and `stop after N tries` (`brief-check.sh` refuses a brief without it); at N failed tries on the same test, stop and ask the tech lead.
* A founder ask: check in minutes that it fits `DECISIONS.md` and the agreed board and moves no other screen, area or row; a knock-on effect → one plain line to the tech lead with your recommendation before building.

## 3. Build
```
git fetch origin && git checkout -b claude/<area>-<word> origin/main
```
At the first commit: `git push -u origin HEAD && gh pr create --draft --base main` (title and body from `WAY-OF-WORKING.md`, "Every PR"). **Body checked before it leaves the lane (throughput change 8):** keep the body in a file; before `gh pr create`, every `gh pr edit --body-file` and every `git push`, `python3 -I P/tools/pr-body-check.py --body <file> --title "<title>"` (plus `--label "size: exception"` if the PR has it), after a commit, must exit 0 (it runs pr-rules.yml's own body steps here: Done when, Mutation, Explainer, Completes, size, names); fix what it names first. Push after every step (P-344): a draft push runs only the guard, about a minute, no suites (P-371). Read → write the plan in the PR body → implement. **Library docs first (LR-126, P-502; Loops article: "Make docs easy to reach"):** before you call a library or framework API you have not used here, or after a version bump, read its docs for the version pinned in `package.json` through Context7 (resolve the library id, then fetch its docs for the topic); without Context7, the package's own docs for that version. Never from memory. The PR body carries one line per lookup, `Docs read: <package>@<version> <topic> (Context7 | <URL>)`, or `Docs read: none (no new library API)`. Screens: skill **screen-build**. Your own ports and databases (`WAY-OF-WORKING.md`), never :4400.
* **Module cards (P-712):** never hand-edit a card's frozen `Tests.`, `Tables.` or `Entry points.` line; add your row's items in `<card without .md>.rows/<ROW>.md` next to the card (one file per row, at most 6 lines starting `Tests:`, `Tables:` or `Entry points:`); `module-cards.py` fails the PR otherwise.

## 4. Check
```
bash P/tools/run-suites.sh --changed origin/main..HEAD; echo "exit $?"   # must be exit 0
node P/tools/graph.mjs --check
node P/../prototype/studio/tools/count-any.mjs --against origin/main
```
When `--changed` selects ALL (a shared contract), run only the suites of the files you touched, by their usage lines; the PR's GitHub check runs the rest.

## 5. Review and PR
1. **Walk first (P-352):** before the first review, walk a person's full journey by screens at 1440 px, from the start of your row's steps to the next capability's first step; fix what stops you; put exit codes in the PR (screenshots are git-ignored: they stay on your copy for the reviewer, CI keeps the suites' as artifacts). Then launch **screen-reviewer** on the exact commit; it follows root `REVIEW.md` (findings tagged Important, Nit or Pre-existing; Approve only with no open Important; on a risky PR each Important fixed or resolved with a one-line reason, LR-133). Round 2 names the SHA round 1 reviewed, so it reads only the diff since (P-277); answer each finding once (fixed in `<sha>` or a reason); also **screen-breaker** for screens, money, permissions or schema. Fix every Important (Blocker, Major) with a fail test.
2. `git fetch origin && git merge --no-edit origin/main` (a conflict: list the files, change nothing, tell the tech lead), re-run step 4.
3. `pr-body-check.py` exit 0, then `git push`; the PR body complete (`WAY-OF-WORKING.md`, "Every PR"), and `qa/built/<ID>.md` per capability finished. The PR stays a draft.
4. Before the label (P-312, P-317): the row's pack passes on a fresh isolated copy built from the branch, started and stopped in the same command (`zsh P/../prototype/studio/tools/isolated.sh <area>_<word> <port> start --ttl 60 && trap 'zsh P/../prototype/studio/tools/isolated.sh <area>_<word> <port> stop' EXIT && <pack>`), plus a walk like a person at 1440 px, with exit codes in the PR; no open Major on that capability; a PR that claims Works also needs qa's gate A PASS. **After every review round** (P-293, Lead 13 on #2749) post one PR comment line `Reviewer: <Approve|Changes|Block> <full head SHA>`, the worse of the reviewer's and the breaker's verdicts; check `review-rounds` counts them, and a third round needs the Lead's `Lead allows round 3:` line, or, after the limit, a fresh reviewer's whole-head review posted as `Fresh reviewer: <verdict> <full head SHA>` (REVIEW.md §6). The last of them, `Reviewer: Approve <full head SHA>` once the reviewer approves the current commit, is posted once: it is also the label guard's line (the label guard keeps the label on a new push only with that line or a pure merge of main, P-318 (1)), then `gh pr ready <n>` (the full check runs now, once, never cancelled: P-371; pr-rules warns a ready PR with no Approve line, LR-047), then `gh pr edit <n> --add-label "review: approved"`. Don't merge main in again unless GitHub shows a conflict (P-270): the merge batch tests with the latest main. Any later push needs a new review and the label again.
5. **Don't wait and watch CI; let auto-fix wake you:** after the label, subscribe to the PR's activity (Claude Code's auto-fix: `subscribe_pr_activity` in a cloud lane, `/autofix-pr` on the Mac; docs, claude-code-on-the-web, "Auto-fix pull requests", read 27 Nov: "when a check fails or a reviewer leaves a comment, Claude investigates and pushes a fix if one is clear"), then end the turn or take your next row (P-341, P-267); unsubscribe when it merges. CI red (the event wakes you; the Lead or `flow-watch.sh` only as a fallback): read the failed part's log. No code cause in it (a lost runner, a network fetch) → that part is re-run alone: `gh run rerun <run-id> --failed` where `gh` works; a cloud lane cannot (GitHub answers 403, 6 Nov), so it comments "Question for the tech lead: re-run failed part <run link>, no code cause: <log line>"; a suite failing at random goes to quarantine (P-205); a code cause → fix with a fail test, push.

## 6. Reply
**Report to the current Lead (founder, 6 Nov):** after each step, label, blocker or question, SendMessage the current Lead one line: its session id and title come from `bash P/tools/current-lead.sh` (else the ListAgents "Lead N ·" row that is not "(ended)" or "standby"; numbers restart per series (P-433), so never pick by the highest number; if more than one, post the PR comment only). The PR comment stays the record; a cloud lane that lists no Lead posts the comment only.
One short report when the PR is open or merged: link, what changed in plain words, the checks, any question for the tech lead. The PR is the record.
ID codes (PF-, OS-, LR-, R1.n …) and their plain names: `ai-workers/problem-1-pathway-setup-and-form-filling/product/GLOSSARY.md`; show a code with its plain name.
