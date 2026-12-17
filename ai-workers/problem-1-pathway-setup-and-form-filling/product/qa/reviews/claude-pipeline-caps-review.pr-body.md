Title: pipeline: caps review — start counts after an account switch, the 2-lab-lane cap and the 12-PR start cap removed; turn cap 5 → 10; the table of every limit

**Guard files: the founder merges.** `tools/switch.sh`, `tools/start-cap-guard.py` and `tools/lab-cap.py` decide whether a lane may start. No migration, no shared contract, no app code.

## What and why
Founder, typed to Founder desk 1, 16 Dec ~12:00 IST: "Remove all caps ... change it for the best in class practices." The tech lead (Lead 2) inventoried the enforced limits on main and gave a verdict for each: remove what only slows the build pipeline, keep what protects money, disk and quality. This PR applies the five verdicts in the brief and writes the table.

| # | Limit | Before | After |
|---|---|---|---|
| 1 | OS-86 starts after an account switch (`switch.sh gate`) | refused at 4 in 15 min and at 12 in the first 2 h | never refused by a count. Kept: no start until the minute-0 meter is recorded, "Above 5%: stop and ask the founder", close-prep at 94% |
| 2 | `switch.sh detect` | every account change opened a switch and wiped the baseline | a switch opens only for an account not seen on this machine in the last 24 h (the list `seen` in the state folder, at most 8 hashes). A flip back to a known account opens nothing and keeps the baseline (it reset the gate at 12:04 IST today) |
| 3 | Session starts in one turn (`start-cap-guard.py`) | 5 | 10, the app's own number |
| 4 | Lab lanes (`lab-cap.py`, P-863) | a lab start refused while 2 lab lanes ran | no refusal; `lab-cap.py lab` prints the running lab lanes |
| 4 | E6 open lane PRs (`lab-cap.py`, P-866) | any start but a Lead's refused at 12 open lane PRs | no refusal; `lab-cap.py wip` stays lead-watch's line, with a note over 12 and never an ACT for the count |
| 5 | `rules/caps.md` | none | one row per limit: value, file:line, what it protects, kept / removed / new value, why |

## Three choices this lane made (say no to any in a comment)
1. **The hook's call to `lab-cap.py` now reads nothing from GitHub and always exits 0.** With both counts gone, reading the open PRs at every start would only cost a GitHub call (and up to 20 s on a blip), and the old "PR list unreadable: start refused" rule had nothing left to protect. The two report modes (`wip`, `lab`) still read GitHub.
2. **`switch.sh gate` still writes each passing start in the first 2 h to the state folder.** Nothing reads it to refuse; `switch.sh close` uses it for the ledger column "Lanes started first 2 h" (AS-11 needs the column filled to close a switch).
3. **State written before the `seen` list existed:** at the first account change after this merges, the account being left is taken as seen now, so the first flip back is already quiet.

## Left for the tech lead (outside this brief's files)
Pages that still describe the removed counts: `rules/account-switch.md` (the Gate bullet, AS-8, AS-9, "test: check-switch.sh"); comments and the P-863 refusal text in `tools/lane-preflight.sh` (the refusal can no longer happen); a comment in `tools/lead-watch.sh` (2h3); the header of `tools/guard-test-lib.sh`. Listed at the foot of `rules/caps.md`.

## Questions for the tech lead: answered (Lead 4, via the desk, 17 Dec 05:5x IST)
1. `rules/caps.md` row "Builder's rows a session: 3": **struck.** The rule is one row a session and no script enforces a count, so the table states none (was: this lane found no script or page on main for it).
2. **Agreed: CI-SPEED-3 adds the three `--self-test` commands (it has been told).** The three old test names in the tools' headers (`check-switch.sh`, `check-start-cap-guard.sh`, `check-lab-cap.sh`) are not on main; each tool now tests itself with `--self-test`. None of the three self-tests is run by `ci.yml` (CI-SPEED-3 owns that file). Recommended: CI-SPEED-3 adds the three commands below to the tools job.

3. **Agreed: not for this PR; it gets its own row, SWITCH-STATE-HOME (`switch.sh` and `check-account-switch.sh` together), and the guard-writability question goes to the founder.** **The tech lead's addition (relayed by Founder desk 1 while this lane worked): move the switch state out of `~/.claude/xr-switch`, which no agent sandbox may write, so the baseline no longer needs the founder's Terminal. Not done in this PR**, for three reasons. (a) `tools/check-account-switch.sh`:14 reads the same default folder and is outside this brief's files; moved alone, `switch.sh` and that proof would read two folders. (b) It makes a guard's state writable by agent sessions, where today the sandbox stops them: that is the founder's call, in words, not a side effect of a caps PR. (c) From a cloud copy this lane cannot test which Mac folder the desk's sandbox may write. Recommended: yes, as its own small PR touching `switch.sh` and `check-account-switch.sh`, default `~/Library/Application Support/Claude/side-session-notes/xr-switch` (one folder a machine, as the gate needs; a folder under one copy of the repository would give every copy its own state), reading the old folder once. `SWITCH_DIR` already works today: the self-test records every baseline with it set.

## Review
Fresh reviewer (Opus, P-303) on 21cdbb70e6c7a77f83c4681a6f6295767d497ca4: Approve, no Major, three Minors, all taken in the next commit: the unmerged-PR row in `rules/caps.md` now cites `WAY-OF-WORKING.md`:22; `switch.sh detect` writes the list through its own temp file (two sessions starting in one second); the 24 h list's edge is written in `rules/caps.md`. The reviewer checked 30 of the table's file:line citations.

## Checks and results
- `bash product/tools/switch.sh --self-test`: **24 passed, 0 failed**. New cases: A→B→A (silent, baseline kept, gate passes), A→B→A→B, a third account still opens a switch, an account unseen for over 24 h opens a switch, old state without the list, 20 starts in one minute none refused.
- `python3 product/tools/start-cap-guard.py --self-test`: **13 passed, 0 failed**. New cases: 5 and 9 starts then one more allowed; 10 and 11 refused; `START_CAP=5` restores the old count.
- `python3 product/tools/lab-cap.py --self-test`: **22 passed, 0 failed**. New cases: a lab start with 3 lab lanes running allowed; a product start with 14 open lane PRs allowed; an unreadable PR list refuses nothing; `wip` with 14 is a `wip` line with exit 0; `LAB_CAP` and `WIP_CAP` in the environment refuse nothing.
- `bash product/tools/check-docs.sh`: exit 0 ("docs OK").
- Mutation: with the known-account test in `switch.sh detect` forced false, 5 cases fail (the A→B→A ones); with the default put back to 5 in `start-cap-guard.py`, 4 cases fail; with a 12-PR refusal put back in `lab-cap.py`, 5 cases fail.

The self-tests run on throwaway state: they read and write nothing in `~/.claude`.

On the demo: nothing visible (tooling). Cost: US$0. Context share: about 15%.

Risk: more lanes can start at once after an account switch; the minute-0 meter, the 5% question and lead-watch's burn lines still guard the meter. Undo: revert this PR (`START_CAP=5` restores the old turn count at once, without a revert).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqebeThgVsUhpAxECu
