Title: runtime: R1.3 — RETRY-FIX: root causes of three merge-batch retry-only suites (pf121 W5, fo7s3a B-M3, csv1 DW4)

## Explainer
What changed: three suites that kept failing their first try in merge batches and passing on retry now wait on the right signal or count the right rows. One small page change: the case list's At-risk list now names the search it answers (`data-at-risk-for`), so a check can tell when that search has really answered.
Why: day-list row 3, RETRY-FIX (item R1.3, Release 1 item 3), brief `night/briefs/2026-12-12-3.md` (Lead 4): 12 of 53 batch runs failed in 24 h (23%, bar 10%). Root cause each suite, one fix per suite, no longer sleeps and no retries.
What could break: nothing a person sees. The page change adds one wrapping `div` with an attribute around the At-risk list. The other changes are in the suites only.

## What and why (one root cause per suite)
* `check_pf121_switches_browser.ts`, W5: **cause:** the search box writes `?q=` 300 ms after typing stops. On a loaded runner, one slow keystroke applies part of the name first. The old wait (any `?q=` and one row) passed on that part's answer, then the whole name's search showed its skeleton, and the rows read `[]` (the CI line, 11 Dec, twice). The address alone is not a safe signal either: react-router changes it before the list redraws. **Fix:** `AtRiskCases` (`web/src/runtime/cases.tsx`) puts `data-at-risk-for={q}` on its answer, both the rows and the "No at-risk case matches" notice, and W5's two waits wait for that value to be the whole name.
* `check_fo7s3a_payments_trust_browser.ts`, B-M3: **cause:** the payment dialog moves focus to Record anyway in a `requestAnimationFrame` after the warning renders (break m4). The suite read the focus the moment the warning appeared, so it could read a frame early (10 Dec batch). **Fix:** the check waits for the focus itself (`waitForFunction`, 5 s at most). A focus that never lands still fails the check.
* `check_csv1_inputs.ts`, DW4: **cause:** the "nothing stored" count read every `audit_event` row in the database. The audit chain check job writes its own `platform.bypass` line at :00 and :30 (actor `system:job:platform.audit.chain_check`; seen on an idle copy at 04:30:22Z). So a refusal checked across :00 or :30 failed: the CI first try ran at 14:31Z on 11 Dec. **Fix:** the count leaves out `system:job:*` lines. A refused request's own line names its person, so it is still counted.

## Plan
1. Read each suite's first-try log in the retry comments (done). 2. Reproduce each failure on main and find the cause (done, below). 3. One fix per suite (done). 4. Each fixed suite: 20 runs in a row on a fresh isolated copy (logs below). 5. Reviewer on the exact head, then the label.

## Done when; stop after 3 tries
* Each fixed suite passes 20 runs in a row on a fresh isolated copy built from this branch (loop exit 0, loop log below), and its first-try failure on main is shown: the CI line, plus a forced repro that fails on main and passes here.
* Stop after 3 tries on the same test, then a Question for the tech lead.

Mutation: main's three suites (origin/main 559f79e86) under the forced order -> pf121 "W5 pass … — []" exit 1; fo7s3a "B-M3 fail … focus is on Record anyway" 44/45 exit 1; csv1 "DW4 fail … nothing stored" 97/100 exit 1. The same forced order on this branch: 35/35, 45/45, 100/100, exit 0.

Retry fix: check_pf121_switches_browser.ts, check_fo7s3a_payments_trust_browser.ts, check_csv1_inputs.ts

## Checks and results
**Forced repros** (scratch copies of the suites, not committed; the same isolated copy for main's and the branch's run where the page is the same):
* pf121: a 400 ms pause mid-typing, a 1 s delay on the whole name's search answer, and a 350 ms slower read. Main: `FAIL  PF-121 W5 pass: under the At-risk filter, a search by the client's name finds the at-risk case … — []`, 34/35, exit 1 (the CI line word for word). Branch, on a fresh copy built from it: 35/35, exit 0.
* fo7s3a: every `requestAnimationFrame` callback 150 ms late (`addInitScript`). Main: `FAIL  FO-7s3a B-M3 fail: 4471 with a right-to-left mark still asks "Record anyway?" … and focus is on Record anyway (m4)`, 44/45, exit 1 (the CI line). Branch: 45/45, exit 0.
* csv1: a side process adds one copy of the chain check's line every 250 ms during the run. Main: 3 "nothing stored" checks FAIL, 97/100, exit 1. Branch: 100/100, exit 0.

**20 in a row, each suite on its own fresh isolated copy built from this branch** (`loop.sh`: `isolated.sh <name> <port> start --ttl 240 …`, the suite 20 times, then `stop`):
LOOP-LOGS

Docs read: none (no new library API)
Duplicate check: searched open PRs (titles and branches: retry, flak, csd1, pf121, csv1, fo7s3a, pf22s), git log origin/main for "RETRY-FIX", BACKLOG*.md; none
Card unchanged: one data attribute on the At-risk list; no entry point, invariant, table or test line of web-runtime's card changes

## Not fixed here, with evidence (Questions)
* **`check_csd1_part3.ts`** (SW1 "scan CLEAN" and DW9 "QUARANTINED", 3 first-try fails on 10–11 Dec, first-try values `cleanState: "SCANNING"`, `q: "SCANNING"`): **cause:** nothing queues a file's scan when it is stored. Only the minute sweep does (`scan-job.ts` rule 1, `SCAN_SWEEP_CRON "* * * * *"`), and pg-boss 12.38's cron monitor checks every 30 s (`cronMonitorIntervalSeconds` default 30, `node_modules/pg-boss/dist/attorney.js:710`). So a file can wait about 90 s for its scan, and the suite waits 60 s. The same cause sits behind `check_csd5_preview_browser.ts` "CS-D5 BR-1 … CLEAN" and `check_ag9_reject.ts` (each 1 retry). The two fixes I see both go past this row: (a) queue `pff3-scan:<file>:1` right after the rail stores the file, which changes rule 1, and about 6 live suites read `SCANNING` straight after an upload (`check_pff2_uploads`, `check_csd1_doors`, `check_csd1u_staff_door`, `check_pff2_resume_browser`, `check_cp1_upload_state_browser`, …), which would then race the other way; or (b) a longer wait, which the brief rules out. **Question for the tech lead:** may the runtime lane take (a) as its own row, with the SCANNING-read suites changed in the same PR? Recommendation: yes, (a). A person then sees "Checked" in seconds, not up to a minute and a half.
* **`check_pf22s_views_browser.ts`**: no first-try log in any retry comment from 1 to 12 Dec (searched every `github-actions` "Passed only on retry" comment). Nothing to root-cause without a log; a fix now would be a guess (P-502). Recommendation: leave it to the retry watch; the next first-try log names its line.
* The CI retry artifacts (`suite-retries-*`) could not be read from this cloud lane: their storage host is not allowed here. The causes above come from the FAIL lines in the comments and from repros.

## Context
Cost US$0, live AI off. Context share: one lane session. On the demo: :4400 → Cases → At risk → type a client's name: the list answers as before (no visible change).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPyqZmP5erkrLHYYwn
