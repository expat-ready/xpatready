<!-- qa after-merge R1.5 follow-up (branch claude/optimistic-mayer-66uefu): steps for the current Lead. Lane GitHub writes other than opening a draft PR and commenting are refused by hook P-911, so they are staged here. -->

0. Records only: `git diff origin/main...<PR head> --stat` shows only product/qa/ files.
1. The current flow (P-385, RULES.md:40; no label since the switch): post `Reviewer: Approve <the PR's exact head SHA>`, then mark the PR ready. Mergify queues it on green `ci`, `pr-rules`, `pr-suites` and `Claude Approvals`.
2. #6281 (merged 10 Dec): Lead 96 approved c4f6721d5 and marked it ready; its step 1 named the old label, which Copilot flagged (P-385). This file is corrected here.
3. This follow-up records Lead 96's rulings on #6281: the R1.91 hold in `qa/REGRESSION-HELD.md` (QA-1066, with the Desk 22 portal check) and QA-1059's real-start keys and timeout.
