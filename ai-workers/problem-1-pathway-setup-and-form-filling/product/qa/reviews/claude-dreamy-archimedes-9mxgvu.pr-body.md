Title: pipeline: LAB-GO — move the lab to history (P-928)

The founder merges this (pipeline and records). Brief LAB-GO, founder decision P-928 (6 Dec 08:5x IST): "delete and clean up everything related to lab which you are recommending ... make sure that we are in complete control". Approved list: the "The lab" section of the founder desk's Release 1 Flow Check page (6 Dec 08:0x IST).

Size: 26 pure renames (git R100, nothing deleted) plus 84 changed lines in 30 files, and this PR body.

**What and why.**
The lab register, its report line and its November pages go to history, because nothing reads them to make a decision now and the nightly re-proof workflow was removed on 3 Dec. Everything moved is in `product/history/lab-2026-12-06/` with its old name, and `git log --follow` works on it.

Moved with `git mv` (26): from `design/`: `lab-audit-2026-12-03.md`, `lab-automation-measures-2026-11-27.md`, `lab-before-after-2026-11-27.md`, `lab-lr138-first-repeat-2026-11-29.md`, `lab-lr148-approval-reuse.md`, `lab-proofs-ship-security-2026-11-28.md`, `lab-proofs.tsv`, `lab-register-2026-11-27.md`, `lab-replan-2026-11-27.md`, `lab-replan-2026-11-27-flow.md`, `lab-replan-2026-11-27-triage.md`, `lab-restart-line-2026-11-27.md`, `lab-review-2026-11-28.html`, `lab-ship-security-founder-steps-2026-11-28.md`, `enforcement-plan-2026-11-16.md`, `enforcement-plan-2026-11-21.md`, `enforcement-audit-2026-11-21.md`, `memory-enforcement-audit-2026-11-27.md`, `os-manual-enforcement-2026-11-26.md`, `engineering-machinery-2026-11-27.html`, `engineering-machinery-2026-11-28.html`, `factory-explainer-2026-11-30.html`, `factory-explainer-2026-11-30-findings.md`; from `reports/`: `lab-progress-2026-11-29.html`; from `tools/`: `lab-progress.py`, `register-rows.py`.
* `lab-cleanup-checklist-2026-12-03.md` stays in place (its B6 and D6 rows are still live).
* **One addition to the list:** `tools/register-rows.py`. It reads only the lab register (`design/lab-register-2026-11-27.md`, hard-coded), so once the register moved it would fail on every lead-watch run. No `check-*.sh` tested `lab-progress.py` or `register-rows.py` (`check-register-rows.sh` and `check-lead-watch-lite.sh` were already gone), so no test moved.

Callers removed:
* `tools/lead-watch-lite.sh`: the lab line (`lab-progress.py`, which printed the frozen Built/Proven figure) and its wording in the header and the mode line. The check now gives merges, questions and reads owed.
* `tools/lead-watch.sh`: step 13a2 (`register-rows.py lines`, the lab register's DROP/DEFERRED rows).
* `tools/github-budget.tsv`: the lite check's description no longer says "lab" (text only; the budget number is unchanged).
* No skill, cockpit script or desk file called `lab-progress.py`, so none needed a change. No other live tool prints the "proven by machine" figure. `lead-watch.sh`'s "Proven today" is `proof-number.py`, which counts qa Works rows, not the lab figure, and stays.

Live pointers changed to `history/lab-2026-12-06/<name>` (comments and text only): `.github/workflows/ci.yml` (comment), `.github/workflows/pr-rules.yml` (comment), `.mergify.yml` (comment), `REVIEW.md`, `GLOSSARY.md` (3), `rules/retired-2026-11-29.md`, `rules/tech-lead.md`, `tools/tools-on-main.sh` (comment), `design/engineering-approved-setup.json` (an approval string; conformance-check.py compares items, not this text), `screens/A438-merge-cuts/review.md`, and the dated design pages that cite moved files: claude-docs-gap-research, claude-ship-vs-our-pipeline, control-room, factory-org-templates, full-power-plan, plan-15-works-24h, plan-audit, private-split-plan, rule-sort, software-factory, stale-pointers-research, throughput-panel; and the bare `lab-audit-2026-12-03.md` pointers on line 3 of `lab-cleanup-checklist-2026-12-03.md`, `pipeline-strategy-2026-12-03.md` and `pipeline-builtins-map-2026-12-03.md` (found by the reviewer). `.claude/skills/steward/SKILL.md` no longer lists `design/lab-register-*.md` as a live record.

**DECISIONS.md path-only edits (Lead 37 ruling A)**
check-docs.sh (a CI step) failed on these 5 links after the move. Only the paths changed, no row text (4 lines; one line holds two paths):
* `design/enforcement-audit-2026-11-21.md` → `history/lab-2026-12-06/enforcement-audit-2026-11-21.md`
* `design/lab-before-after-2026-11-27.md` → `history/lab-2026-12-06/lab-before-after-2026-11-27.md`
* `design/lab-replan-2026-11-27-triage.md` → `history/lab-2026-12-06/lab-replan-2026-11-27-triage.md`
* `design/lab-replan-2026-11-27.md` → `history/lab-2026-12-06/lab-replan-2026-11-27.md`
* `design/lab-restart-line-2026-11-27.md` → `history/lab-2026-12-06/lab-restart-line-2026-11-27.md`

**Untouched, as briefed:** ci and pr-suites, Mergify (comment line only), qa PR opener and ready-opener, nightly suites and walks, CodeQL, Dependabot, push guard, data-loss and secrets hooks, Claude Approvals, keyed Stripe/BoldSign walks, deploy. `.claude/settings.json` is not changed: no hook changed (C6).

**For the Lead to do (records I may not edit):**
* `STATE.md` line 40 (A517 report order): drop "each check report also carries the line from `python3 product/tools/lab-progress.py`". The tool is gone, so no report can carry it.
* `RULES.md`: no direct pointer to a moved file. Rows that name the lab lanes ("owed, lab-automation", "lab-ship-security") are wording; the Lead decides whether to retire them.
* `rules/goal-and-order.md` line 152 (G-857, the restart line of 1 Dec, word for word from RULES.md): its enforcement column says "prose (STATE, lab-progress.py)". It belongs with RULES, so I left it.
* `BACKLOG.md` G-9 and G-10 (lab classification, lab-cap): mark them done or retired as the Lead sees fit; G-9 names lab-proofs.
* `DECISIONS.md` P-868 and P-861 name lab-progress in their text (decision rows; never rewritten).
* **"lab-progress" is still found by `git grep` outside history/ and archive/** (the brief's done-when wants none), in these places only. No caller is left in any of them:
  * the records above: STATE.md 40, DECISIONS.md 66 and 73, rules/goal-and-order.md 152;
  * dated records I left word for word (P-188): `design/plan-15-works-24h-2026-11-30.md` 131 and 135 (now pointing at history/lab-2026-12-06/), `design/second-change-inventory-2026-12-03.md` 322, `design/lane-briefs-expansion-2026-11-30/L2.txt` 5.

**C6: process-only hooks (none changed; each is the founder's call, C7)**
| Hook (event) | File | What it refuses | Recommendation |
|---|---|---|---|
| lead-check-guard (PreToolUse CronCreate; Stop) | `tools/lead-check-guard.sh` | a CronCreate whose prompt is not exactly "run lead-watch; read STATE Start here"; at Stop, a 30-minute check that did not run lead-watch, left the app view stale, or saw a signed-out view without a push | **Go.** It polices prompt wording and check ritual; lead-watch itself is optional now |
| lane-preflight brief gates (PreToolUse start_session/create_session) | `tools/lane-preflight.sh --hook` | a brief failing brief-check.sh (Item, Done when, Duplicate check lines), a brief naming rows not on focus-list.md, a "Touches:" file an open PR already changes, a lab start over 2 lab lanes or 12 open lane PRs (lab-cap.py) | **Go** for the brief-format and lab-cap halves. **Keep** the disk/load half (it stops a lane that would fill the Mac's disk) |
| agent-model-guard (PreToolUse Agent/Task) | `tools/agent-model-guard.sh --hook` | an agent launch without Opus 5.5 medium unless the brief says "P-788 exception: <reason>" | **Keep.** It is a cost control as well as wording, and cheap |
| ist-time-guard (PreToolUse Edit/Write) | `tools/ist-time-guard.py` | an edit of STATE.md or DECISIONS.md that writes a time ahead of now in IST | **Go** once STATE moves to the private repository. Until then, keep (it is cheap and has caught real errors) |
| away-guard (PreToolUse AskUserQuestion) | `tools/away-guard.sh --hook` | a question to a person while the away flag is set | **Go.** It is a process rule; the desk now owns being away |
| stop-check, process half (Stop) | `tools/stop-check.sh` | stopping while a builder or qa copy changed the Lead's files, or rules files fail check-docs | **Keep** the check-docs half (it is the same check as CI). **Go** for the "Lead's files" half (CODEOWNERS and the founder's merge already cover it) |
| lead-sync-gate (UserPromptSubmit) | `tools/lead-sync-gate.sh` | every prompt in a Lead copy that lead-sync.sh found off origin/main | **Keep.** It prevents work on a stale main copy (data loss) |
| queued-push-guard (PreToolUse Bash and GitHub MCP) | `tools/queued-push-guard.sh` | a push to a PR labelled `queued` | **Go.** The 3 Dec inventory found it can never fire (`second-change-inventory-2026-12-03.md`) |
| start-cap-guard (PreToolUse start_session/create_session) | `tools/start-cap-guard.py` | more than 5 session starts at once or 10 in one message | **Keep.** It stops starts that would fail unseen (an app limit), not wording |
| context-line (Stop) | `tools/context-line.sh` | nothing (a warning at the hand-over context size) | **Keep** (warning only) |

Not process-only, so kept and listed here only so nothing is missed: merge-guard (only the Lead merges, closes or reviews), lane-rest-guard (lanes' two REST writes), shell-trap-guard and main-copy-suite-guard (data loss), outside-write-guard (writes outside our org, email), edit-lint (eslint), session-start, prompt-log, lane-death (logging).

**D5: stale drafts and Dependabot (closed or merged nothing)**
Read 6 Dec 03:51 UTC (09:21 IST); 58 open PRs. "Last push" = the head commit's date. Drafts with no push for 7 days, plus every Dependabot PR:
| PR | Title | Last push | Recommendation |
|---|---|---|---|
| #2332 | records: PF-18s concept draft and its fresh challenge | 19 Nov | **Close** (keep the branch): PF-18s is built (`screens/PF-18s/` has reviews and break reports) |
| #2896 | records: FO-9s concept draft and its fresh challenge | 22 Nov | **Close** (keep the branch): FO-9s is built in 3 parts (`screens/FO-9s/`) |
| #3421 | runtime: the API keeps idle connections longer than the load balancer (65 s) | 24 Nov | **Close** as superseded: `api/src/platform/http/keep-alive.ts` on main already sets 65 s / 66 s (LR-110) |
| #3771 | screens: R1.62 part 4 concept — PF-4ps p1: the client portal screens | 25 Nov | **Keep** and hand it to the R1.62 brief (R1.62 is not built yet). Close it only if that brief redesigns the portal |
| #4693 | ci: bump the actions group across 1 directory with 5 updates (Dependabot) | 5 Dec | **Merge** when green. Workflow files, so the founder merges it |
| #5349 | deps: bump the npm-minor-patch group across 3 directories with 67 updates (Dependabot) | 6 Dec | **Hold until after Release 1** (8 Dec): 67 updates during the final push is a risk. Then merge when green |
The brief expected about 30 stale drafts and 9 Dependabot PRs. Only 4 drafts are over 7 days now (the 3 Dec closures and merges took the rest), and 2 Dependabot PRs are open.

**Plan.** (1) git mv the list; (2) remove the callers and the frozen figure; (3) fix live pointers; (4) the C6 and D5 lists above; (5) check-docs and lead-watch on a scratch clone; (6) Opus reviewer.

**Checks and results** (each command and its exit code):
* `git grep -n "lab-progress\|register-rows" -- ':!**/history/**' ':!archive/**'`: no tool, skill, hook, workflow or cockpit caller left. The text mentions left are listed above.
* `bash product/tools/check-docs.sh` on a scratch clone of this branch: "docs OK", exit 0 (exit 1 with 5 MISSING LINK lines in DECISIONS.md before ruling A).
* lead-watch.sh's own test: none exists (`check-lead-gap.sh` and `check-lead-watch-lite.sh` were named in headers but are not on main). Instead: `bash -n` on lead-watch.sh and lead-watch-lite.sh, exit 0 for both; `LEAD_WATCH_STATE_DIR=<scratch> LITE_MAX_PAGES=1 bash lead-watch-lite.sh 30` on the scratch clone ran end to end (merges, 3 open questions, reads owed, meter, 12 requests), exit 3 = its 3 ACT lines, with no lab line and no error. The full lead-watch.sh was not run: it needs the Mac (app view, board, STATE in the private copy).
* `git log --follow --oneline -- product/history/lab-2026-12-06/lab-progress.py`: the history is intact, back past the move.
* `git diff 6ecf2bf2a HEAD -M --name-status`: 26 R100, 30 M plus this PR body, no D.

**Before and after:** nothing visible in the app.

**On the demo:** nothing.

**Cost:** US$0.

**Risk:** low. Moves and comment edits only. The one behaviour change is two lines fewer in lead-watch output (the lab line and register rows). The workflow and Mergify edits are comments.

**How to revert:** revert this PR.

**Explainer**
What changed: the lab's register, report tool and November pages moved to product/history/lab-2026-12-06/; nothing was deleted.
Why: the founder's P-928. The lab figure is frozen and nothing decides on it any more.
What could break: a Lead tool that read a moved file. None is left (checked with git grep); lead-watch now prints two lines fewer.

**Questions** (each with your recommendation):
* Question for the tech lead: should the 4 dated records that still mention "lab-progress" in their text be left word for word (P-188), as I did, with the brief's done-when read as "no caller left"? I recommend yes.

**Done when:** no live caller of lab-progress.py or register-rows.py; check-docs.sh passes; the moved files are in history/lab-2026-12-06/ with `git log --follow` intact; the C6 and D5 lists are above; the Lead does the records list.

Duplicate check: open PRs read 6 Dec 09:21 IST (58; none moves the lab: the only title with "lab" is #5293, a staging host name); origin/main ca40ef729 at 09:40 IST changes none of these files.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRVSKjE4k4iPh5ZPX4
