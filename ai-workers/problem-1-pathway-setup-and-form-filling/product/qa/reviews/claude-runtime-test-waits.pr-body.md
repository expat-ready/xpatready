Title: records: TEST-WAITS — 7 retry-only test rows closed by evidence (QA-814, QA-815, QA-752, QA-753, QA-624, QA-515, QA-519): each check already waits on state on main, 3 first-try runs each

Records only: `qa/BUGS.md` → `qa/BUGS-CLOSED.md`, 7 rows. No app code, no test code, no migration, no shared contract.

**TEST-WAITS** (Desk 5 for the Lead, 14 Dec: one PR of retry-only / not-re-runnable test checks, each fixed with a real wait on a condition, not a retry; test files only). The brief's 11 rows, each re-read on main 3bc0a01d70 before any change:

| Bug | On main | This PR |
|---|---|---|
| QA-314 (Major) | Fixed on main (aa40113201); closed after retest by open #6884 | Left alone (nothing done twice) |
| QA-929 (Major) | Fixed on main; closed after retest by open #6884 | Left alone |
| QA-931 (Major) | Fixed on main (a0e08ca3, NIGHTLY-RED-1211); closed after retest by open #6884 | Left alone |
| QA-514 | Fixed by #5164; closed as Superseded by open #6898 | Left alone |
| QA-814 | **Already fixed in the check**: K waits up to 5 s for focus to land after the panel detaches (lines 132-137) | Closed by evidence |
| QA-815 | Already fixed by TEST-FLAKES-17 (6e6cb6ae1c): waits for the used Undo to detach (lines 213-216) | Closed by evidence |
| QA-752 | Already fixed by TEST-FLAKES-17: waits on the judged state, refusal detached and status words empty (lines 408-411) | Closed by evidence |
| QA-753 | Already fixed: the copy starts with `PROSPECT_WON_POLL_MS=3600000` (usage line), so the server's poll no longer races DW4 | Closed by evidence |
| QA-624 | Already fixed by TEST-FLAKES-17: the focus scroll lands before Tab (line 146), then one auto-waiting read of the tooltip with its words (line 154) | Closed by evidence |
| QA-515 | Same check as QA-314: its race was fixed on main on 20 Nov (a bounded wait for one unnamed part after the panel detaches, lines 86-88); aa40113201 holds the list read 1.5 s on every run (lines 76-77). The row names no step and kept no log, so it closes on its own rule, three first-try greens | Closed by evidence |
| QA-519 | The "joins" toast step of the same check, after the same wait (lines 86-88, then Enter on line 98) | Closed by evidence |

So no check needed a new wait: every retry-only check the brief names already waits on a condition on main. What was missing was the proof, so each one was run three times, each on its own fresh isolated copy started with its own usage line, every run its first try.

Item: none (a bug-batch row; `task-spec.py` has no Release 1 row for it)

## Plan
1. Re-read each of the 11 rows against main's check code and the open PRs. 2. Leave those an open PR already closes. 3. For the rest, find the wait in the check; if missing, add it with a step that fails without it (none were missing). 4. Run each fixed check 3 times first-try on fresh copies. 5. Move the rows with their proof.

## Done when
Done when: each of the six checks below passes 3 runs out of 3, each on a fresh isolated copy and on its first try, on main 3bc0a01d70; the 7 rows are in `qa/BUGS-CLOSED.md` with that proof; and the reviewer approves. Stop after 3 tries (2 used).

Runs (3 lanes in parallel on :4433-:4435, each run its own copy `tw<lane>_<suite>`, started with the suite's usage-line settings and stopped after):

| Check | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| `tests/check_fo7s5_statements_browser.ts` (QA-814) | 30/0, exit 0 | 30/0, exit 0 | 30/0, exit 0 |
| `tests/check_w1_structure_browser.cjs` (QA-815) | 149/0, exit 0 | 149/0, exit 0 | 149/0, exit 0 |
| `tests/check_aud4s_activity_log_browser.ts` (QA-752) | 63/0, exit 0 | 63/0, exit 0 | 63/0, exit 0 |
| `tests/check_fo8_prospect_won.ts` (QA-753) | 50/0, exit 0 | 50/0, exit 0 | 50/0, exit 0 |
| `tests/check_c83_review_browser.cjs` (QA-624) | 25/0, exit 0 | 25/0, exit 0 | 25/0, exit 0 |
| `tests/check_forms_qa206_name_browser.cjs` (QA-515, QA-519) | 16/0, exit 0 | 16/0, exit 0 | 16/0, exit 0 |

Mutation: none in this PR. No check or app line changes; each wait was already on main and had its own mutation in the PR that added it (TEST-FLAKES-17, aa40113201, the qa206 hold, the fo7s5 and fo8 fixes). Re-mutating them here would only repeat those PRs.

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` (TEST-WAITS and the 11 ids), the 69 open PRs' titles, bodies and files (found #6884, which closes QA-314, QA-929 and QA-931 after retest, and #6898, which closes QA-514 as Superseded; both left to those PRs), `qa/BUGS.md` and main's tests; none other. Kept clear of open PRs' files: only `qa/BUGS.md` and `qa/BUGS-CLOSED.md` change, and only these 7 rows.

Review round 1 (screen-reviewer on 5d82c482be): Changes, 1 Important, 2 Nits, each fixed in this head. I1: QA-515 and QA-519 said "CPU 4x on every run", but `CPU` is set by no usage line; the rows now cite the real wait (lines 86-88) and the hold (76-77), and say the race was fixed on 20 Nov, not by aa40113201. N1: QA-624 now cites lines 146 and 154, not the comment on line 152. N2: QA-515 closes on its own rule (three first-try greens): it names no step and its log was not kept. The reviewer's own CPU=4 run of the qa206 check: 16/0, exit 0.

Checks: `run-suites.sh --changed origin/main..HEAD` on 5d82c482be: exit 0 (records only: the smoke set).

Docs read: none (no new library API).
On the demo: nothing changes on :4400 (records only).
Cost: US$0, no model call.

## Questions
1. For the tech lead: this lane's earlier pick, MINOR-BATCH-R3 (your answer: the runtime Minors batch), is parked on branch `claude/runtime-minor-batch-r3` (commit 1a2e08d949, not reviewed, no PR body) because Desk 5's plan replaced it. It holds fixes started for QA-894 (going-cold count), QA-891 (idle words), QA-367 (AI finding reason on Ready to file), QA-540 (possible match after Fix number), QA-620 (owner history names the rule), QA-414 (C6.12-22 held while Spouse is not released) and QA-384 (C6.19 concept example). It also found QA-420 already fixed on main (the C6.13 6a wait), QA-302 and QA-76 being closed by #6898, and QA-412, QA-213, QA-254, QA-541 and QA-1086 blocked by open PRs' files. Separately, on a fresh copy `check_runtime_r1a.ts` passed (exit 0) and `check_runtime_r1c.cjs` failed (19 PASS then exit 1); both are QA-1146's checks. I recommend resuming it as its own PR after this one, with its tests and mutations.
