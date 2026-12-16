# Speed measure, 08 Dec 2026 04:30 IST (read-only)

Window: last 12 h vs prior 12 h. Repository expat-ready/xpatready.

Measured at 04:30 IST 8 Dec (23:00 UTC 7 Dec). Last 12 h = 16:30 IST 7 Dec to 04:30 IST 8 Dec; prior 12 h = 04:30 to 16:30 IST 7 Dec.

## 1. PRs merged
| | last 12 h | prior 12 h |
|---|---|---|
| All merged | 40 (3.3/h) | 85 (7.1/h) |
| Touching studio/ (app code) | 23 (1.9/h) | 40 (3.3/h) |
| records | 8 | 23 |
| qa | 7 | 13 |
| docs/other | 2 | 9 |
Of the 23 "app" in the last 12 h, ~17 are real builds (screens/runtime/schema/test/deps); the rest are qa/records PRs that touch studio files.
Hourly merges (UTC hour): 13Z 1, 14Z 9, 15Z 4, 16Z 4, 17Z 2, 18Z 3, 19Z 0, 20Z 2, 21Z 1, 22Z 3 — i.e. after ~21:30 IST the rate fell to ~2/h.

## 5. Open-to-merge, app-code PRs (median)
last 12 h 7.3 h (n=23) vs prior 3.4 h (n=40). Records: 0.5 h vs 0.1 h. qa: 1.5 h vs 0.5 h.

## 2. Open PRs now (28)
* Merge queue: 3 in Mergify now (#5715 WhatsApp inbound, #5854 records, #5842 passkey list/remove) + 3 queue draft PRs (#5857/#5858/#5860), all batched on main 4718573.
* Ready but failing (6): #5631 IR-8 Trust page (DIRTY, failing parts/fast, age 20.2 h, idle 12.3 h); #5716 PF-19mi-2b (parts 20, pr-suites; 14.9 h, idle 4.9 h); #5772 IR-3 header (parts 1; 11.6 h, idle 11.6 h); #5775 IR-15 confirm dialog (walk j_20, parts 9; 11.4 h, idle 4.5 h); #5809 dependabot npm 66 updates (types, pr-suites; 8.8 h); #4693 dependabot actions (116 h, oldest); #5853 LS-H lead-sync (Claude Approvals failed; 0.6 h).
* Ready, checks running (1): #5692 PF-19mi part 3 (15.7 h old, pushed 4.5 h ago).
* Draft (14): #5481 R1.36 concept (29.8 h, oldest draft), #5568, #5576 (DIRTY), #5635, #5681, #5684 SES-SENDER (DIRTY, 16 h), #5685 SCAN-MULTIPART (green, 16 h), #5694 (DIRTY), #5736, #5845, #5852 IR-10, #5855 IR-12, #5856 PL-3, #5859 L-PIPE8. Nine drafts are green and CLEAN but idle 13-30 h.
* Dirty (conflicts): #5576, #5631, #5684, #5694.
* Oldest open: #4693 (116 h, dependabot); oldest product PR: #5481 (29.8 h, draft).

## 3. Merge-queue batches (ci runs on mergify/merge-queue/*)
| | last 12 h | prior 12 h |
|---|---|---|
| Batches | 64 | 109 |
| Failed | 15 of 61 done (25%) | 34 of 109 (31%) |
| Median duration (success) | 42 min (p90 59) | 34 min (p90 52) |
Queue now holds 3 PRs (#5715, #5854, #5842), stacked batches on main 4718573. Queue is not holding a backlog; each failed batch costs ~45 min.

## 4. Machines / CI
* In progress now: 9 runs. Queued now: 29, but none is live demand: 5 are from 29 Nov (orphans) and 24 have sat since 19:11-19:42 UTC (00:41-01:12 IST) on old queue branch d4f87a57c5 and #5842's first push — stuck/orphaned runs, worth cancelling. Oldest real wait: 3.8 h (orphan); newest runs start at once (median wait-to-start 0 min).
* PR CI: `ci` on PR branches median 4.0 min (p90 14) last 12 h vs 1.1 (p90 13) prior; `pr-suites` median 2.4 min vs 2.5. 0 merges in the 19Z hour (00:30-01:30 IST) coincides with the stuck runs.
* Machines are not the bottleneck.

## 5b. Where app-code time goes (15 build PRs merged, last commit → merge)
Median 2.6 h (1.0-6.1 h); queue is ~0.7 h of that, so ~1.9 h waits for review rounds / Approve line / ready flip. Several PRs were marked ready hours before their last commit (IR-6 #5724: ready 14:56 IST, 6 review rounds, merged 01:54 IST, 11.7 h open).

## 6. Shaping
* New BACKLOG rows on main: last 12 h 15 (PL-1..PL-14 + PF-4bp part 4), but PL-1..14 landed at 03:47 IST — i.e. 0 new rows for ~11 of the 12 h. Prior 12 h: ~25 rows (IR-1..IR-15, IR-2a..d, PF-PRD1, SCAN-MULTIPART, PORT-CHECK, FOCUS-FRAME, PF-11x-p2).
* New PRs opened (proxy for new lane branches; 2,117 claude/* branches exist in total, creation time not exposed): last 12 h 92 total incl. queue PRs, of which build PRs 10 (4 of them in the last hour: #5852 IR-10, #5855 IR-12, #5856 PL-3, #5859 L-PIPE8), records 8, qa 8. Prior 12 h: 200 total, build 38, records 31, qa 20.

## Verdict
Bottleneck now = **building (lane activity), fed by thin shaping**.
* Build PRs opened fell 38 → 10 (-74%); from 16:30 IST to 03:30 IST only ~6 new build PRs. App merges fell 40 → 23 (3.3/h → 1.9/h); all merges 7.1/h → 3.3/h, and ~2/h after 21:30 IST.
* Lanes are not finishing what is open: 6 ready PRs are red and idle (#5631 idle 12.3 h, #5772 idle 11.6 h, #5716 4.9 h, #5775 4.5 h), 9 green CLEAN drafts idle 13-30 h (e.g. #5685 SCAN-MULTIPART, #5481 R1.36), 4 DIRTY. That is a cloud-session / lane-attention gap, not machines.
* Shaping: IR rows from the prior window were the only ready stock; no new rows for ~11 h until PL-1..14 at 03:47 IST; only PL-3 has a lane.
* Review/approve is second: open-to-merge for app code doubled 3.4 h → 7.3 h; ~1.9 h of last-push-to-merge is review rounds.
* Queue: 42 min median, 25% batch failures — a tax, not the limit (only 3 PRs queued).
* Machines: idle capacity (9 running); 24 orphan queued runs from 00:41 IST should be cancelled to remove noise.
