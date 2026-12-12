Title: runtime: R1.3 — RETRY-FIX: root causes of three merge-batch retry-only suites (pf121 W5, fo7s3a B-M3, csv1 DW4)

## Explainer
What changed: three suites that kept failing their first try in merge batches and passing on retry now wait on the right signal or count the right rows. Two small page changes: the payment dialog now always moves the focus to Record anyway after its warning (it could be lost), and the case list's At-risk list now names the search it answers (`data-at-risk-for`), so a check can tell when that search has really answered.
Why: day-list row 3, RETRY-FIX (item R1.3, Release 1 item 3), brief `night/briefs/2026-12-12-3.md` (Lead 4): 12 of 53 batch runs failed in 24 h (23%, bar 10%). Root cause each suite, one fix per suite, no longer sleeps and no retries.
What could break: where the focus goes after the payment dialog warns "Record anyway?": it now always lands on Record anyway. The breaker tried 61 warnings: it landed every time and never jumped there later. The At-risk list gets one wrapping `div` with an attribute; nothing visible changes.

## What and why (one root cause per suite)
* `check_pf121_switches_browser.ts`, W5: **cause:** the search box writes `?q=` 300 ms after typing stops. On a loaded runner, one slow keystroke applies part of the name first. The old wait (any `?q=` and one row) passed on that part's answer, then the whole name's search showed its skeleton, and the rows read `[]` (the CI line, 11 Dec, twice). The address alone is not a safe signal either: react-router changes it before the list redraws. **Fix:** `AtRiskCases` (`web/src/runtime/cases.tsx`) puts `data-at-risk-for={q}` on its answer, both the rows and the "No at-risk case matches" notice, and W5's two waits wait for that value to be the whole name.
* `check_fo7s3a_payments_trust_browser.ts`, B-M3: **cause (found on try 2):** the payment dialog focused Record anyway with `requestAnimationFrame(() => querySelector("[data-pay-anyway]")?.focus())` right after `setAsk` (break m4). When the frame runs before React commits the warning, the button does not exist yet and the focus is lost for good. Try 1 only made the check wait for the focus. Its 20-run loop failed once (run 14), because a focus that never moves cannot be waited for. **Fix:** `record-payment.tsx` focuses the button in an effect keyed on `[ask, busy]`, once per warning, after the warning has rendered and the button is no longer busy (a busy Button is disabled). The file already does this for the first field in error. The check still waits on the focus itself (5 s at most) and fails if it never lands.
* `check_csv1_inputs.ts`, DW4: **cause:** the "nothing stored" count read every `audit_event` row in the database. The audit chain check job writes its own `platform.bypass` line at :00 and :30 (actor `system:job:platform.audit.chain_check`; seen on an idle copy at 04:30:22Z). So a refusal checked across :00 or :30 failed: the CI first try ran at 14:31Z on 11 Dec. **Fix:** the count leaves out `system:job:*` lines. A refused request's own line names its person, so it is still counted.

## Plan
1. Read each suite's first-try log in the retry comments (done). 2. Reproduce each failure on main and find the cause (done, below). 3. One fix per suite (done). 4. Each fixed suite: 20 runs in a row on a fresh isolated copy (logs below). 5. Reviewer on the exact head, then the label.

## Done when; stop after 3 tries
* Each fixed suite passes 20 runs in a row on a fresh isolated copy built from this branch (loop exit 0, loop log below), and its first-try failure on main is shown: the CI line, plus a forced repro that fails on main and passes here.
* Stop after 3 tries on the same test, then a Question for the tech lead.

Mutation: main (origin/main 559f79e86) under the forced order -> pf121 "W5 pass … — []" exit 1; fo7s3a (main's page) "B-M3 fail … focus is on Record anyway" exit 1; csv1 "DW4 fail … nothing stored" 97/100 exit 1. The same forced order on this branch: 35/35, 45/45, 100/100, exit 0.

Retry fix: check_pf121_switches_browser.ts, check_fo7s3a_payments_trust_browser.ts, check_csv1_inputs.ts

## Checks and results
**Forced repros** (scratch copies of the suites, not committed; the same isolated copy for main's and the branch's run where the page is the same):
* pf121: a 400 ms pause mid-typing, a 1 s delay on the whole name's search answer, and a 350 ms slower read. Main: `FAIL  PF-121 W5 pass: under the At-risk filter, a search by the client's name finds the at-risk case … — []`, 34/35, exit 1 (the CI line word for word). Branch, on a fresh copy built from it: 35/35, exit 0.
* fo7s3a: every `requestAnimationFrame` callback run at once, before React commits (`addInitScript`; the losing order, forced). Main's page with this branch's suite: `FAIL  FO-7s3a B-M3 fail: 4471 with a right-to-left mark still asks "Record anyway?" … and focus is on Record anyway (m4)` (the CI line; focus never lands, then the walk stalls), exit 1. This branch's page: 45/45, exit 0. Main's page also failed natively in try 1's loop: 1 in 20.
* csv1: a side process adds one copy of the chain check's line every 250 ms during the run. Main: 3 "nothing stored" checks FAIL, 97/100, exit 1. Branch: 100/100, exit 0.

**20 in a row, each suite on its own fresh isolated copy built from this branch** (`loop.sh`: `isolated.sh <name> <port> start --ttl 240 …`, the suite 20 times, then `stop`):
**pf121** (loop exit 0):
```
commit 3a369a0bbb suite check_pf121_switches_browser.ts copy rfl121:4661 (AI_LIVE=off PLATFORM_IDENTITY=local)
run 1/20 04:25:12Z exit 0 35/35 passed
run 2/20 04:25:36Z exit 0 35/35 passed
run 3/20 04:25:59Z exit 0 35/35 passed
run 4/20 04:26:23Z exit 0 35/35 passed
run 5/20 04:26:46Z exit 0 35/35 passed
run 6/20 04:27:09Z exit 0 35/35 passed
run 7/20 04:27:33Z exit 0 35/35 passed
run 8/20 04:28:00Z exit 0 35/35 passed
run 9/20 04:28:26Z exit 0 35/35 passed
run 10/20 04:28:51Z exit 0 35/35 passed
run 11/20 04:29:16Z exit 0 35/35 passed
run 12/20 04:29:44Z exit 0 35/35 passed
run 13/20 04:30:12Z exit 0 35/35 passed
run 14/20 04:30:40Z exit 0 35/35 passed
run 15/20 04:31:10Z exit 0 35/35 passed
run 16/20 04:31:42Z exit 0 35/35 passed
run 17/20 04:32:13Z exit 0 35/35 passed
run 18/20 04:32:46Z exit 0 35/35 passed
run 19/20 04:33:17Z exit 0 35/35 passed
run 20/20 04:33:51Z exit 0 35/35 passed
RESULT 20/20 passed in a row: yes
```
**fo7s3a, try 1** (test wait only; failed once, so the cause was deeper: see below):
```
commit 3a5f6c6b45 suite check_fo7s3a_payments_trust_browser.ts copy rflfo7:4762 (AI_LIVE=off PLATFORM_IDENTITY=local)
run 1/20 04:29:40Z exit 0 45/45 passed
run 2/20 04:30:03Z exit 0 45/45 passed
run 3/20 04:30:29Z exit 0 45/45 passed
run 4/20 04:30:55Z exit 0 45/45 passed
run 5/20 04:31:23Z exit 0 45/45 passed
run 6/20 04:31:54Z exit 0 45/45 passed
run 7/20 04:32:26Z exit 0 45/45 passed
run 8/20 04:32:58Z exit 0 45/45 passed
run 9/20 04:33:27Z exit 0 45/45 passed
run 10/20 04:33:59Z exit 0 45/45 passed
run 11/20 04:34:27Z exit 0 45/45 passed
run 12/20 04:34:58Z exit 0 45/45 passed
run 13/20 04:35:28Z exit 0 45/45 passed
run 14/20 04:36:02Z exit 1 44/45 passed
FAIL  FO-7s3a B-M3 fail: 4471 with a right-to-left mark still asks "Record anyway?" (nothing recorded), and focus is on Record anyway (m4)
run 15/20 04:36:33Z exit 0 45/45 passed
run 16/20 04:37:06Z exit 0 45/45 passed
run 17/20 04:37:39Z exit 0 45/45 passed
run 18/20 04:38:12Z exit 0 45/45 passed
run 19/20 04:38:41Z exit 0 45/45 passed
run 20/20 04:39:10Z exit 0 45/45 passed
RESULT 19/20 passed in a row: no
```
**fo7s3a, try 2** (page fix cd0dca5de2; loop exit 0):
```
commit cd0dca5de2 suite check_fo7s3a_payments_trust_browser.ts copy rflfo7:4762 (AI_LIVE=off PLATFORM_IDENTITY=local)
run 1/20 04:53:23Z exit 0 45/45 passed
run 2/20 04:53:49Z exit 0 45/45 passed
run 3/20 04:54:14Z exit 0 45/45 passed
run 4/20 04:54:35Z exit 0 45/45 passed
run 5/20 04:54:58Z exit 0 45/45 passed
run 6/20 04:55:22Z exit 0 45/45 passed
run 7/20 04:55:43Z exit 0 45/45 passed
run 8/20 04:56:06Z exit 0 45/45 passed
run 9/20 04:56:27Z exit 0 45/45 passed
run 10/20 04:56:49Z exit 0 45/45 passed
run 11/20 04:57:15Z exit 0 45/45 passed
run 12/20 04:57:40Z exit 0 45/45 passed
run 13/20 04:58:04Z exit 0 45/45 passed
run 14/20 04:58:25Z exit 0 45/45 passed
run 15/20 04:58:47Z exit 0 45/45 passed
run 16/20 04:59:07Z exit 0 45/45 passed
run 17/20 04:59:28Z exit 0 45/45 passed
run 18/20 04:59:50Z exit 0 45/45 passed
run 19/20 05:00:11Z exit 0 45/45 passed
run 20/20 05:00:33Z exit 0 45/45 passed
RESULT 20/20 passed in a row: yes
```
**csv1** (loop exit 0; its summary line reads "100 passed, 0 failed", which the loop's pattern does not print):
```
commit e8635dafa0 suite check_csv1_inputs.ts copy rflcsv1:4496 ()
run 1/20 04:34:57Z exit 0
run 2/20 04:35:59Z exit 0
run 3/20 04:37:09Z exit 0
run 4/20 04:38:16Z exit 0
run 5/20 04:39:16Z exit 0
run 6/20 04:40:15Z exit 0
run 7/20 04:41:17Z exit 0
run 8/20 04:42:17Z exit 0
run 9/20 04:43:18Z exit 0
run 10/20 04:44:19Z exit 0
run 11/20 04:45:14Z exit 0
run 12/20 04:46:07Z exit 0
run 13/20 04:47:14Z exit 0
run 14/20 04:48:15Z exit 0
run 15/20 04:49:18Z exit 0
run 16/20 04:50:16Z exit 0
run 17/20 04:51:16Z exit 0
run 18/20 04:52:08Z exit 0
run 19/20 04:53:05Z exit 0
run 20/20 04:54:04Z exit 0
RESULT 20/20 passed in a row: yes
```
Also on a fresh copy built from the branch: `tests/qa/check_qa_r1_121_walk.ts` 44/44 exit 0, `check_a24_2_case_list_browser.ts` 39/39 exit 0 (the suites that read the At-risk list and the case list). `graph.mjs --check` exit 0; explicit any 413 = base 413.

Docs read: none (no new library API)
Duplicate check: searched open PRs (titles and branches: retry, flak, csd1, pf121, csv1, fo7s3a, pf22s), git log origin/main for "RETRY-FIX", BACKLOG*.md; none
Card unchanged: one data attribute on the At-risk list (web-runtime) and where one dialog puts the focus (client-money); no entry point, invariant, table or test line of either card changes

## Review rounds
* Round 1 (f0816fa184, fresh reviewer, REVIEW.md): Changes. I1 Important: the loop logs were a placeholder. **Fixed:** logs above. P1 Pre-existing (focus in a requestAnimationFrame in record-payment.tsx): this turned out to be fo7s3a's real cause. **Fixed in cd0dca5de2.** The reviewer's DW4 question (lines written by scheduled jobs under other actors, for example `system:stripe-connect` from the card poll): the card poll writes that actor only when a Stripe card payment arrives, which csv1 never makes; its own bypass line is `system:job:client_money.card_poll`, already left out.
* Breaker (cd0dca5de2, money screen): the change holds. Pre-existing, not caused by this diff, for a later row: **F1 Major:** a person who types in a field while the payment is being sent loses the focus to the warning, and their next Enter accepts "Record anyway?" (the old frame did the same). F2 Minor: the "Payment recorded" box's focus is still moved in a frame (line 103), lost in 2 of 30. F3 Minor: focus is on the body while Record is busy (a busy Button is disabled). F4 Minor: a refusal that is not a warning leaves focus on the dialog. Report: `qa/reviews/claude-cool-fermat-8znh6g.break.md`. **Question for the tech lead:** a runtime or screens row for F1–F4? Recommendation: yes, one row. Lock the fields while the dialog is busy and move the success focus in an effect.

## Not fixed here, with evidence (Questions)
* **`check_csd1_part3.ts`** (SW1 "scan CLEAN" and DW9 "QUARANTINED", 3 first-try fails on 10–11 Dec, first-try values `cleanState: "SCANNING"`, `q: "SCANNING"`): **cause:** nothing queues a file's scan when it is stored. Only the minute sweep does (`scan-job.ts` rule 1, `SCAN_SWEEP_CRON "* * * * *"`), and pg-boss 12.38's cron monitor checks every 30 s (`cronMonitorIntervalSeconds` default 30, `node_modules/pg-boss/dist/attorney.js:710`). So a file can wait about 90 s for its scan, and the suite waits 60 s. The same cause sits behind `check_csd5_preview_browser.ts` "CS-D5 BR-1 … CLEAN" and `check_ag9_reject.ts` (each 1 retry). The two fixes I see both go past this row: (a) queue `pff3-scan:<file>:1` right after the rail stores the file, which changes rule 1, and about 6 live suites read `SCANNING` straight after an upload (`check_pff2_uploads`, `check_csd1_doors`, `check_csd1u_staff_door`, `check_pff2_resume_browser`, `check_cp1_upload_state_browser`, …), which would then race the other way; or (b) a longer wait, which the brief rules out. **Question for the tech lead:** may the runtime lane take (a) as its own row, with the SCANNING-read suites changed in the same PR? Recommendation: yes, (a). A person then sees "Checked" in seconds, not up to a minute and a half.
* **`check_pf22s_views_browser.ts`**: no first-try log in any retry comment from 1 to 12 Dec (searched every `github-actions` "Passed only on retry" comment). Nothing to root-cause without a log; a fix now would be a guess (P-502). Recommendation: leave it to the retry watch; the next first-try log names its line.
* The CI retry artifacts (`suite-retries-*`) could not be read from this cloud lane: their storage host is not allowed here. The causes above come from the FAIL lines in the comments and from repros.

## Context
Cost US$0, live AI off. Context share: one lane session. On the demo: :4400 → Cases → At risk → type a client's name: the list answers as before (no visible change).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPyqZmP5erkrLHYYwn
