# Caps: every enforced limit on the build pipeline, with its verdict (16 Dec 2026)

Founder, typed to Founder desk 1, 16 Dec ~12:00 IST: "Remove all caps ... change it for the best in class practices." The desk's reading: remove the limits that only slow the build pipeline, keep those that protect money, disk and quality. The tech lead (Lead 2) inventoried the limits on main (13d79fad, 12:04 IST) and gave one verdict a limit; the lane `claude/pipeline-caps-review` applied them. Line numbers are as of that lane's branch. T is `product/tools`.

A limit is **removed** when it only made lanes wait, **kept** when it protects money, disk or quality, and a **report** when the number stays as a line somebody reads and refuses nothing.

## Changed on 16 Dec

| Limit | Was | Where (file:line) | What it protected | Now | Why |
|---|---|---|---|---|---|
| OS-86 starts after an account switch, per 15 min | 4 | `tools/switch.sh`:90 (the gate; the count was :75-78 on main) | The new account's meter in its first 2 h | **Removed** | The founder dropped the spacing on 13 Dec ("start everything together"); the count also took a start that a later check refused. |
| OS-86 starts in the first 2 h after a switch | 12 | `tools/switch.sh`:90 (was :75-78 on main) | The same | **Removed**; the starts are still written down for the ledger's "Lanes started first 2 h" (a report) | The same; the minute-0 meter and its 5% question guard the meter. |
| OS-86 switch opened on every account change | any change | `tools/switch.sh`:59-67 (the list `seen`, at most 8 lines) | The minute-0 meter of a new account | **A switch opens only for an account not seen on this machine in the last 24 h** | A flip back to a known account reset the gate and its baseline at 12:04 IST on 16 Dec; nothing was new to measure. |
| Session starts in one turn (LR-104) | 5 | `tools/start-cap-guard.py`:70, :74 | Starts that fail or stall unseen past the app's limit | **10**, the app's own number | 5 was half of what the app allows; the 6th to 10th start waited for a typed message for no gain. |
| Lab lanes running at once (P-863) | 2, refused | `tools/lab-cap.py`:168 (the hook's call returns 0) | Product lanes' share of the work | **Removed**; `lab-cap.py lab` (:153) prints the running lab lanes | Tooling work waited behind two lanes while the queue was the bottleneck it was meant to fix. |
| E6 open lane PRs before a new start (P-866) | 12, refused | `tools/lab-cap.py`:168 | Finish before starting | **Removed as a refusal**; `lab-cap.py wip` (:145) stays lead-watch's report line, with a note over 12 and never an ACT for the count | A slow queue filled the 12 and then stopped every start; the Lead decides from the line. |
| Unreadable PR list refuses a start (lab-cap, fails closed) | refused | `tools/lab-cap.py`:168 | The two counts above | **Removed** with them: the hook's call reads nothing | With no count to enforce, a GitHub blip has nothing to protect. |

Kept from OS-86, unchanged: no lane start while a switch is open with no minute-0 meter (`tools/switch.sh`:87-88); "Above 5%: stop and ask the founder" at the baseline (:83); close-prep at 94% weekly (:93). They protect money: the 26 Nov account showed 39% before any work.

Known edge of the 24 h list (the reviewer's note on 21cdbb70): if a session ran on next week's account in the 24 h before the real switch to it, that switch opens nothing, so no new minute-0 meter is asked for. The Lead then records it by hand at AS-4 (`switch.sh baseline` works only while a switch is open; `switch.sh status` shows whether one is).

## Kept

| Limit | Value | Where (file:line) | What it protects | Why it stays |
|---|---|---|---|---|
| Focus list (P-733, P-734) | a builder brief names only R1 items and rows on `focus-list.md` | `tools/lane-preflight.sh`:29-31, `tools/focus-check.py` | Quality: work on the agreed rows | Revisit after CI-SPEED-3 lands. |
| Free disk before a Mac lane start | at least 7 GB | `tools/lane-preflight.sh`:18, :54 | Disk: a lane copy needs about 5.4 GB (6 Nov: B99 failed to start twice) | A start with no room fails anyway, later and unseen. |
| Load before a Mac lane start | 1-minute load at most 16 | `tools/lane-preflight.sh`:18, :56 | The Mac the Lead and the demo run on | The same. |
| Test copies before a Mac lane start | fewer than 4 | `tools/lane-preflight.sh`:18, :57 | Disk and memory on the Mac | The same. |
| Builder's unmerged PRs | 1: no new row while the last PR is unmerged | `.claude/skills/next/SKILL.md`:14; `WAY-OF-WORKING.md`:22 ("Never build on an unmerged PR") and :29 (P-267, P-231); prose | Quality: finish before starting | A builder with two open PRs fixes neither well. |
| Builder's rows a session | 3 | the tech lead's inventory names it; this lane found no script or line for it on main | Quality and context | A session past its rows runs out of context mid-row. |
| Mac builders with test copies | 2 (P-348e) | `tools/lead-watch.sh`:339 (the two allowed builders), :351 (copies and suite runs over 3: an ACT); `rules/tech-lead.md`:264 | Disk | The Mac also runs the Lead, the demo and qa. |
| Enforcer C16 floor | 5 or more building lanes | `.claude/skills/enforcer/SKILL.md`:46 | Speed: it reds when too few lanes build | An alarm, not a cap. |
| qa scratch folders | 3 GB a session | `tools/stop-check.sh`:108-112 | Disk | The 19 Nov disk incident. |
| Disk alarms | under 10 GB the Lead frees space; under 7 GB an ACT; a red push under 10 GB and again under 3 GB | `tools/lead-watch.sh`:137, :148; `tools/capacity-watch.py`:124; `tools/disk.sh`:13; `.claude/skills/enforcer/SKILL.md`:44 | Disk | Alarms: they refuse nothing. |
| Instruction file sizes | skills and agents 100 lines and 10 KB; `CLAUDE.md` and `AGENTS.md` 60 lines; `STATE.md` 12 KB; `RULES.md` 25 KB | `tools/check-docs.sh`:16, :17, :54, :97 | Tokens: every session reads them | Long instruction files lower agents' success. |
| Start read | warn over 40,000 tokens, fail over 70,000 (P-615) | `tools/start-read.py`:15 | Tokens | Every Lead pays the start read. |
| RULES behind DECISIONS (P-440) | at most 3 rows | `tools/check-docs.sh`:56-62 | Quality: a new Lead reads current rules | A cheap check at each hand-over. |
| Review rounds (P-277) | 2, then the Lead decides | `rules/builders-and-qa.md`:29; prose | Tokens and time: no endless review | The third round has rarely changed a verdict. |
| Mergify checks timeout | 60 min | `.mergify.yml`:650 | The queue: a hung batch is dropped | Unset, Mergify's automatic 3-minute timeout dequeued #5663 three times. |
| CI job timeouts | 3 to 90 min a job (parts 75) | `.github/workflows/ci.yml`:102, :117, :201, :272, :473, :569, :610, :651, :722, :748 | Money and machines: a hung job ends | Each value was raised from a measured run. |
| CI runs queued | alarm over 8 | `tools/flow-watch.sh`:56 | Speed: a starved queue is seen | An alarm, not a cap. |
| WIP report | building 14, Built-not-Proven 12, qa lanes 4 | `tools/waves.py`:42, :43, :211-223 | Finish before starting | Report only: ACT lines for the Lead, no start refused. |

## In CI-SPEED-3 (not changed here)

| Limit | Value today | Where | Note |
|---|---|---|---|
| `max_parallel_checks` | 4 | `.mergify.yml`:12 | CI-SPEED-3 owns `.mergify.yml` and `ci.yml`. |
| Queue batch sizes | 1 and 6 | `.mergify.yml`:493, :518 | The same. |
| `SHARDS` (parallel parts) | 24 by default, the repository variable overrides | `.github/workflows/ci.yml`:38, :179 | The same. |

## Replaced by P-1030

| Limit | Value today | Where | Note |
|---|---|---|---|
| Context warning lines | Lead 320k, qa 300k, builders 400k | `tools/context-line.sh`:23-25 | P-1030 replaces the lines. |
| qa hand-over | no new round from 60% context, hard stop at 80% (P-218) | `.claude/skills/qa/SKILL.md`:51 | The same. |

## Not ours

| Limit | Value | Whose | Note |
|---|---|---|---|
| Linux jobs running at once | 180 | GitHub | Seen at 180/180 on 8 Dec (`.mergify.yml`:12); the raise to 500 is with GitHub (ticket 5023043). |
| Session starts | only in a turn a person typed; 10 a message | the Claude app | `tools/start-cap-guard.py` now matches it. |

## Pages that still describe the removed counts

Outside this lane's files, so left for the tech lead: `rules/account-switch.md` (the Gate bullet, AS-8, AS-9 and "test: check-switch.sh"), the comments and the P-863 refusal text in `tools/lane-preflight.sh`:14, :24-27, :37-39 (the refusal can no longer happen: `lab-cap.py` returns 0), the comment at `tools/lead-watch.sh`:214-215, and the header of `tools/guard-test-lib.sh`:19-22.
