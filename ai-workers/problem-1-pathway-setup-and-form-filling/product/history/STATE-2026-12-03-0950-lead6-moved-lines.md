# Lines moved word for word from STATE.md by Lead 6 (3 Dec 09:5x IST, 12 KB wall)

🧭 **Lead 5 (09:1x IST):** #4656 R1.62 requeued after Claude Code Review passed (no issues) and Claude Approvals approved on 36de31fd3. #4657 R1.113: founder A584 (09:1x, typed) "Yes, merging it… You can do everything on my behalf on this screen": the lane's new head 4e19fefa3 got Claude Code Review f-dd78193d (a hung first maintenance read holds every request); Lead 5 ruled option C (until a process has read once, 503 MAINTENANCE_MODE + Retry-After: 5; first read 1 s limit); lane implementing, then hand-over (context 91%). The Lead merges by hand on the founder's instruction once ci, pr-suites, pr-rules and Code Review pass. #4572 R1.62 PF-4pw: Code Review found 1 important issue and ci red; no lane on it (owed: a lane). Merged since 09:00: #4690 qa R1.64/66/3 (Partial), #4552 tests only, #4704 qa D hand-over. Six obsolete lab PRs: founder said close (via desk 3); closing refused to Lead 5 by the classifier, desk 3 asked to close them.

🧭 **Lead 5 (08:4x IST): switch #4684 merged:** a PR merges on ci, pr-suites, pr-rules, Claude Approvals; never requeue a PR judged before the switch; detail word for word in `history/STATE-2026-12-03-0755-lead5-moved-lines.md`.

## Moved 3 Dec 10:5x IST by Lead 6 (12 KB wall)

🧭 **Lead 5 lane sweep (09:1x IST):** FO-7c2b lane started (session_018BSQJqY7D3RkSefgS6QTx2); qa D, qa F, FO-7s3b answered; detail word for word in `history/STATE-2026-12-03-0755-lead5-moved-lines.md`.

🧭 **Lead 6 (09:3x IST):** took over 09:32 (check c0cc1810 at :03/:33). First check 09:35: FO-7s3b 1c PR #4711 (R1.58) open, body filled; Lead 6 pressed Ready for review 09:4x (P-752). #4656 in batch draft #4710. App view saved 09:37 (14 flags: mostly ended sessions over 45% context; founder desk waits on his GitHub code). Missed-check gap 08:54-09:35 told to the founder.

🔴 **Lead 6 (10:1x IST): Claude Code Review budget used up.** #4657 head 9f5c1048e: Claude Code Review "did not run: this organization's remaining Code Review budget cannot cover another review"; Claude Approvals blocked (schema, permissions, gate rules need Code Review). Every risky-path PR (money, schema, permissions) waits until an org admin (the founder) raises the Code Review spend limit at https://claude.ai/admin-settings/usage; then comment `@claude review` on each. Asked the founder. #4657 also has pr-suites cancelled.

## Founder ask row moved 3 Dec 11:2x IST by Lead 6 (size wall)

| A579 | 3 Dec 05:4x (founder, typed to Lead 4) | Product queue shut since ~03:30 IST 3 Dec: GitHub's default policy blocks pull_request_target on public repos; all 6 gate workflows end in startup_failure (268 runs from 2 Dec 22:xx UTC; e.g. 46996322481 queue-gate on #4484). Founder chose "Allow it in settings (Recommended)": he adds an Actions policy on expat-ready/xpatready allowing pull_request_target (no switch to pull_request, which would run each PR's own gate copy). After: Lead re-labels #4484 and every approved product PR | done 05:58 IST: Lead 4 filled the policy in the browser on the founder's approval (six gate files only, Active), founder entered his code; gates succeed from 00:28Z |

## Moved 3 Dec 11:3x IST by Lead 6 (size wall)

🤝 **Lead 4 → Lead 5 (06:59 IST 3 Dec):** `history/STATE-2026-12-03-0659-lead4-handover.md`; Lead 4's 06:5x line word for word in `history/STATE-2026-12-03-0755-lead5-moved-lines.md`. Lead 5 proof order (A582): `history/STATE-2026-12-03-0750-lead5-proof-order.md`.

🤝 **Hand-over Lead 3 → next Lead (21:20 IST 2 Dec, P-446, no standby): everything in `history/STATE-2026-12-02-2120-lead3-handover.md`.** First: #4580 shard (6) fault to its lane; #4641 relabel when shard (19) is green; #3411 waits on the scan-gate fix. Lead 2 → Lead 3: `history/STATE-2026-12-02-1940-lead2-handover.md`.

## Moved 3 Dec 11:4x IST by Lead 6 (size wall)

⚠️ **Lead branch trap (Lead 18, 12:5x 2 Dec):** lead/2026-12-01 carries a revert of bb3b7902 (A572 hooks, landed here by a shared-copy branch switch). After #4619 merges to main, recut the lead branch from origin/main or revert that revert BEFORE the next records PR, or the records PR deletes stop-turn-filter.py and its test from main.

🧪 **Lab owed after 1 Dec 20:00 (A517): Lead stop hooks (stop hook 5 LR-167/B197 has no stop_hook_active skip; A468, P-778) must skip standby Leads that are not current_lead. Lab order from 30 Nov (A493, P-870), still in force: word for word in `history/STATE-2026-11-30-2355-lead9-lead8-lines.md`.**

🎯 **Target (founder P-874 / A500, 30 Nov 11:1x IST, from first principles): Release 1 Works 78 by 1 Dec 20:00 IST and 93 by 3 Dec 20:00 IST must-achieve, ideal 97 by 3 Dec 08:00 (P-873's 76/90 superseded (floors A494: 72 by 1 Dec 08:00, 82 by 3 Dec 08:00; from 67 on 30 Nov 08:00). Every check reports Works now vs the hour ladder in `design/lane-plan-48h-2026-11-30.md` and the gap.**

## Moved 3 Dec 11:5x IST by Lead 6 (size wall)

| A585 | 3 Dec 09:4x (founder, typed to Lead 5; relayed by Lead 5 to Lead 6) | AS-4 "was this account used this week?": "Yes, used this week". So the 29% weekly-plan baseline at 09:31 IST is this account's own earlier use, not a fresh account. Burn since 07:00 about 3.6%/h (20% at 07:0x, 29% at 09:3x); watch the 96% line | answered; recorded by Lead 6 |

🧭 **Lead 6 (10:5x IST):** #4657 R1.113 part 1 and #4711 R1.58 FO-7s3b 1c in the merge queue. Copilot (comments only) found 3 High items on #4657 (hung read holds pool connections; infinity end crashes the read path); Lead ruled: merge, then **R1.113 part 1b** before part 2, brief = Lead comment https://github.com/expat-ready/xpatready/pull/4657#issuecomment-7368584140; needs a FRESH lane (old lane 52%, stood down) at the founder's next typed turn. Code Review cost ask with the founder (narrow to money/schema/permission paths, once when ready; $200 brake); desk holds its credits card. #4636 conflict resolved (bb5609c5e). FO-7c2b part 1 PR not open: compare link to the founder.

## Moved 3 Dec 11:5x IST by Lead 6 (size wall)

| A586 | 3 Dec 11:2x (founder, yes on a Founder desk question card; relayed by the desk) | Claude Code Review for xpatready set to "Once per PR · Quick" (was every push). Every builder: (1) keep a risky-path PR in draft until finished (the one automatic review runs when opened or marked ready); (2) after fixing a finding and pushing, a comment with only `@claude review` (about US$2), since no review runs on a push and Claude Approvals stays failed until one passes; (3) never more than once per fix. Next: the desk prepares the narrower risky list (money, database, permissions; tooling and records out) in .claude/approvals.yml for the founder to merge | in force; every new brief carries it (Lead 6); FO-7s3b lane told 11:2x |

## Moved 3 Dec 12:2x IST by Lead 6 (size wall)

| A587-A588 | 3 Dec 11:30 (founder, relayed by the Founder desk) | A587 red flag: any pipeline function not working (Copilot review, Claude Code Review incl. skipped for low balance, Claude Approvals, Mergify queue, CI) goes in red at the top of the next message to the founder, and Lead and desk tell each other at once. A588: no automatic paid review on a large one-off change (over about 40 files or 800 changed lines): it stays draft, gets an independent subagent review, and at most one requested paid review after the founder has seen the estimated cost; nobody marks such a PR ready to "see what review says" (the 386-file switch PR cost about US$67 over 4 reviews). Red now: review credit US$7.34; founder buying US$100; #4734 narrower risky list waits for his merge | in force (Lead 6) |

## Moved 3 Dec 12:4x IST by Lead 6 (size wall)

| A590 | 3 Dec 11:4x (founder, typed to Lead 6) | "For all these 14 items depending on the outside account, I have already logged you in everything. Can you do everything yourself, and I will keep giving my explicit approval whenever required? And should we be parallelly making other stuff which is not done, so that when these 14 are proved we have something to prove? ... How much time will it take?" Lead 6: mapping each account's missing steps (helper), then does each in the founder's Chrome with his yes per step; he pastes secrets and codes (safety rule). Parallel: 4 more lanes 11:4x: R1.121 PF-121 session_018BSQJniGZx5ymCzERxcHMb, R1.3 CS-W2 3b session_018BSQJqPxa7MSTLr6pmDnCo, R1.107 AS-2d2 session_018BSQJsQfYX23DqK7f1BFMc, R1.106 AS-1s session_018BSQJpjJtPavrsEKREKeXZ | in progress (Lead 6) |
| A589 | 3 Dec 11:3x (founder, typed to Lead 6) | "Create more lanes for building so that we can achieve the entire product in the next 3 days because building is a problem ... please go ahead and do whatever ... Yes, you have my all approvals." Lead 6: P-895 (all waves open, cap of 14 lifted for the push); lanes started from 11:3x: qa I session_018BSQJoMr2Kxd9bz2BBKtuP (R1.5, R1.36, R1.91), R1.113 part 1b session_018BSQJsGp1szoKoZypaHJ7e, R1.62 PF-4pa part 2 session_018BSQJo4fQyuiAVK7Z4xHDf; 11:5x: R1.60 FO-7s3n session_018BSQJrbea3cKS4dvDtahUk, R1.64 CS-D1 p1 session_018BSQJnzdpc5ekQJ7hswNtA, R1.75 p3 session_018BSQJnxR7JXxM4DseGfxad, R1.115 p1 session_018BSQJqteVAoGkQ45zVhXRc. **Plan: `design/plan-3day-2026-12-03.md`** (ladder 78/84/90/95 by 6 Dec 20:00 IST; founder blockers §4) | in progress (Lead 6) |
