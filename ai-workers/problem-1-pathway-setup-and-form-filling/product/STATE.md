# State — one page (rewritten by the tech lead, P-188; the history is git)

current_lead: local_5f512c28-eb1f-4ced-ad08-7c2eb20f237b Lead 21 · 18 Dec 16:58 IST (took over from Lead 20 local_56b70d68; hand-over: design/briefs/switch-2026-12-18/lead20-handover-to-lead21.md; check 366c5c6c at :08/:38)

updated: 2026-12-18 17:33 IST (Lead 21: took over from Lead 20 at its context limit)

▶ **The account-switch block and Lead 4's 06:2x IST block** are word for word in `history/STATE-2026-12-16-1205-lead2-moved-lines.md`, and Lead 1's 11:05 IST block in `history/STATE-2026-12-16-1235-lead2-moved-lines.md`; still in force as written.

## Earlier hand-overs
Pointers word for word in `history/STATE-2026-12-01-2129-lead13-older-handover-pointers.md` (Lead 5→6, 9→10, 11→12, 12→13).

## Earlier blocks (word for word)

* Lead 2 13:1x, 12:3x and 12:20 IST lines: `history/STATE-2026-12-16-1445-lead2-moved-lines.md`.
Earlier-blocks list (Lead 19 → 18 hand-over and older): word for word in `history/STATE-2026-12-05-1600-lead28-moved-lines.md`.

## Founder asks (P-450 (4): stays until ticked)
Rows A242-A418 word for word in `history/STATE-2026-11-27-0915-lead1-founder-asks-rows.md` (all answered or in force; A395 open). Rows A594-A601 word for word in `history/STATE-2026-12-09-0458-lead79-moved-lines.md`. Rows A602-A605 word for word in `history/STATE-2026-12-09-1718-lead85-moved-lines.md`. Rows A606-A610 word for word in `history/STATE-2026-12-12-0800-lead4-moved-lines.md`. Rows A611-A614 (done: A611 #6142 and A612 #6144 merged 9 Dec, A613, A614) word for word in `history/STATE-2026-12-10-0558-lead93-moved-lines.md`. Rows A615-A619 word for word in `history/STATE-2026-12-12-1330-lead8-moved-lines.md`. Row A622 (done) word for word in `history/STATE-2026-12-12-1542-lead10-moved-lines.md`.
Rows A419-A634 (all open, in force or in progress as written) word for word in `history/STATE-2026-12-15-2300-lead4-moved-lines.md`.
| # | Ask (IST) | Status |
|---|---|---|
| A635-A636 | 15-17 Dec | Word for word in `history/STATE-2026-12-18-0836-lead15-moved-lines.md` (in force as written). |
| A638 | 17 Dec 15:4x-16:0x (via Desk 4) | FULL POWER for 6 hours to finish near-done work, best-in-class quality (P-1069); social sign-in now by best practice (P-1067); switch at 98% (P-1068); ONE document showing the 12-month plan and what is confirmed ready (P-1070, the tracker Dashboard) | in progress (Lead 9) |
| A639 | 18 Dec 06:3x (typed to Desk 5, relayed) | "check what other standards like show password, reset password … basic stuff … an end-to-end quick study of what basic, standard functionality each screen is missing, then merge and batch everything and fix it up": qa lane BASICS-AUDIT (brief lead13-brief-basics-audit.md), then one fix lane per shared component; SHOW-PASSWORD is batch 1 | in progress (Lead 13) |
| A637 | 17 Dec | Word for word in `history/STATE-2026-12-18-1733-lead21-moved-lines.md` (in force as written). |
| A640 | 18 Dec (clicks the desk puts to the founder; Lead 21) | GitHub steps no agent may take: merge https://github.com/expat-ready/xpatready/pull/7691 (Lead read done 17:33 IST); set https://github.com/expat-ready/xpatready/pull/7585 and https://github.com/expat-ready/xpatready/pull/7591 to draft (frees 2 of the 8 slots); comment `@mergifyio requeue` on https://github.com/expat-ready/xpatready/pull/7682; close https://github.com/expat-ready/xpatready/pull/7182 | waits on the founder: merge #7691, draft #7585 and #7591, requeue #7682, close #7182 by 18 Dec; after the Lead's reads: #7692, #7696, #7752, #7755, #7754, #7635, #7039 |

## Start here (next Lead)

⏱ **Lead 21, 17:08 IST 18 Dec.** Night list ready: `night/NIGHT-LIST.md`, 12 briefs that can start now (5 build rows, 7 qa rows), all pass brief-check. Nine cloud lanes run on the new account; none waits for an answer at 17:06 (two wait on CI). Diff reads posted on #7736 and #7741. Nine rows added to BACKLOG (L9 and the two reads). The 18 Dec nightly: most of its reds have merged fixes; #7680 and #7682 are still open; J-21 was one 30 s click time-out, cause not proven. A suites-only hand run on f423401701 was green (run 50269260275); it is not a nightly. `check_c75_review_page_browser` fails on main twice (GJ14 lane, 17:03): that lane finds the cause. `tools/app-view.js` is refused on claude.ai in the built-in browser since today: read the sidebar with read_page, then each lane with the cloud list_events tool. Still owed: the #7667 staging diff, the 13 records rulings (L10), cycle-plan.json.

⏱ **Lead 20 in flight, 16:2x IST 18 Dec (new account, weekly 0%; Lead 19's line word for word in `history/STATE-2026-12-18-1620-lead20-moved-lines.md`, still in force).** Open items L1-L13 and the desk's table: RESUME-ON-NEW-ACCOUNT.md §6. Restart order: `design/briefs/switch-2026-12-18/lead20-restart-waves.md`; the desk starts the lanes after its canary push. Film 1 blocker found: https://github.com/expat-ready/xpatready/pull/7631 (UI-1a) conflicts with main in `components/frame.tsx` since #7572. https://github.com/expat-ready/xpatready/pull/7743 merged 16:4x. Owed by the Lead: diff reads on https://github.com/expat-ready/xpatready/pull/7736 (6422325bfd) and https://github.com/expat-ready/xpatready/pull/7741 (a6058756ac); row REVIEWER-LINE-IN-QUEUE (the queue takes a green PR with no reviewer Approve; founder decides); R1.98 to Partial (qa told). Owed: the #7667 staging diff before any deploy; rows L9; rulings L10; a brief for the quarantine gap (L4).

🎯 **P-1102 (18 Dec, to Sun 20 Dec): only what is in a film or what an investor touches.** NOW: main green + https://github.com/expat-ready/xpatready/pull/7667 on staging; Maple by screens (trial + test-card subscription); golden case by screens; STAGING-RECORDING-CONFIG; starter Sat 19, Parts 1-3 Sun 20; SHOW-PASSWORD, UI shell, AG1-RECOVER, TEAM-INVITE-MAIL-PROOF; GJ-RESCORE-SCREENS; GOOGLE-VERIFY-PREP; STAGING-NO-SEED-DEMO. AFTER SUNDAY: HUMAN-ONBOARDING-JOURNEY (automated), NO-TRIGGER-OFF-SQL, PRICING-STRIPE-SETUP-GUIDE, J91-PORTAL, BB-C..BB-F; BB-A/BB-B film-path bugs only.

Lead 9 15:4x and Lead 5 06:0x IST Start-here lines (17 Dec) word for word in `history/STATE-2026-12-18-0749-lead15-moved-lines.md`; still in force as written.





Lead 3 17:4x and Lead 2 14:4x/14:3x IST lines (16 Dec) word for word in `history/STATE-2026-12-17-1600-lead9-moved-lines.md`.
Older Start-here lines (Lead 7-10 hand-over pointers, 13 Dec checkpoints, missed-checks order, Wave rule, A164 action list, the context check line) word for word in `history/STATE-2026-12-15-2300-lead4-moved-lines.md`; all still in force as written.
📏 **Proven counts (P-1009, founder 14:30 IST 13 Dec): Release 1 Works 109/110 (18 Dec, Lead 13: R1.98 is Partial by R1.98-REOPEN although qa/CAPABILITIES.md still says Works; qa owes the change) · golden journeys 13/15 **under re-score (P-1100, 18 Dec, Lead 15): GJ1, GJ2, GJ3, GJ13 skip claimed onboarding steps (desk audit); until GJ-RESCORE-SCREENS reports, the honest count is at most 9/15** (re-counted 17 Dec by Lead 10 from qa/golden-journeys-2026-12-15.md: GJ1-6, GJ8, GJ9, GJ11-15; left GJ7, GJ10; was shown as 6/15) · UI proven 27/28 (qa/ui-proven-2026-12-17-pl22c.md; left PL-11b) · SEC proven 3/5 (SEC-1 #6775 walls on staging, SEC-4 restore drill 12 Dec, SEC-2 run 49089724668 + #6800; left SEC-3 load test, SEC-5 brief after it).** Nothing counts on merge alone.
🔴 **Lane PRs (Lead 26, 12:5x IST 5 Dec): lanes never open a PR themselves; they push the branch with qa/reviews/<branch>.pr-body.md and the qa PR opener App opens it. ready-opener can mark only App-authored drafts ready (GraphQL refuses user-authored ones); user-authored drafts need the founder's Ready click. Every brief carries this line.**
🎯🔴 **A517 (founder, 30 Nov 17:18, supersedes A440's order): EVERY founder report STARTS with the product line: `Release 1 Works N/110 (target 78 by 1 Dec 20:00 IST; gap G; +X today)` counted from qa/CAPABILITIES.md on origin/main, then the recovery or pipeline lines; the lab line comes after, never first.** 📊 The A440/A427 lab line is retired (P-928, founder 6 Dec): reports carry the product line and the stretch line `today N of 15 by midnight (P-929)`. Anything that needs the founder is a separate line starting 🔴.
**P-788 (founder, 12:0x IST 22 Nov): everything on Opus 5.5 medium; any other model or higher effort only when needed, named to him with reason and place when used, never silently. After every cloud start read the model label in claude.ai/code and fix it; each check lists sessions not on Opus 5.5 medium.**
🟥 **Hard rule P-557 (AGENTS.md rule 10): always committed, always resumable**: push at every step; this page says what is true, in flight and next, updated with every change of state. **Private home (P-678): github.com/expat-ready/private**; `tools/private-sync.sh` pushes every session's side notes there; run it at each check. Owed: the founder's Time Machine or iCloud for sources/, code/, archive/ (1.3 GB); daily public mirror refresh; P-677 business plan and §5c private copies.
**Roles (P-384):** the founder gives product direction only; the Lead owns the pipeline. Every label needs a PR comment line `Reviewer: Approve <head sha>` (label guard). Records-only PRs: the Lead labels after reading the diff (P-385); `records` queue. GitHub: curl + `gh auth token` with `allowed_domains` (P-363). Times only from `TZ=Asia/Kolkata date`. Notes: `~/Library/Application Support/Claude/side-session-notes/lead10-saved-2026-11-05/` (never a folder named for a session); Lead 26's are in `history/lead-notes-2026-11-07/`.
**Never run guard/test suites in the main copy** (7 Nov 09:18 incident): scratch clone only, deleted after.

## Leads, in order
New account 8 Dec ~21:45 IST (A605): Lead 73 (local_9bb23359, 21:53-22:13 8 Dec), Lead 74 (local_407f5b08, 22:13-22:27 8 Dec), Lead 75 (local_610a3e7a, 22:27-22:54 8 Dec), Lead 76 (local_477d8ed4, 22:54-23:3x 8 Dec), Lead 77 (local_4a3acdba, from 23:3x 8 Dec).
Leads, in order: Leads 12-62 word for word in `history/STATE-2026-12-09-0416-lead78-moved-lines.md`; Lead 77 (local_4a3acdba, 23:28 8 Dec-04:15 9 Dec), Lead 78 (local_f394bfa8, 04:15-04:49 9 Dec), Lead 79 (local_23b16c3a, 04:49-05:42 9 Dec), Lead 80 (local_a0426da0, 05:42-06:2x 9 Dec), Lead 81 (local_a6ca8ae7, 06:2x-06:50 9 Dec), Lead 82 (local_e7eed545, 06:50-11:14 9 Dec), Lead 83 (local_3d98891a, 11:14-12:59 9 Dec), Lead 84 (local_52c22c8b, from 12:59 9 Dec); Lead 88 (local_1c798014, 21:33-22:50 9 Dec), Lead 89 (local_86406f85, 22:50-23:5x 9 Dec), Lead 90 (local_5dde1e95, 23:47 9 Dec-01:14 10 Dec), Lead 91 (local_46842114, 01:14-04:47 10 Dec), Lead 92 (local_8804e1c2, 04:47-05:25 10 Dec), Lead 93 (local_83a8d282, from 05:25 10 Dec).
12 Dec (series 3): Lead 4 (local_5c14ea14, to 09:10), Lead 5 (local_3d451e98, 09:10-10:12), Lead 6 (local_97fd8a41, 10:12-10:58), Lead 7 (local_4ced3215, 10:58-12:00), Lead 8 (local_2f5d293c, 12:00-13:30), Lead 9 (local_79f875fa, from 13:30); standby Lead 10 (local_5019ce4a).

14 Dec: Lead 8 (local_dd011780, 06:05-07:26), Lead 9 (local_d0a73cf1, 07:26-09:22), Lead 10 (local_558d9c9d, 09:22-10:59); new account: Lead 1 (local_d6b88b60, from 11:30); standby Lead 11 (local_8d675142, archived at T-0).
15 Dec: Lead 2 (local_f17147ee, to 06:55), Lead 3 (local_793820dd, 06:55-22:12), Lead 4 (local_539ef04d, from 22:12).
16 Dec: Lead 1 (local_9dd890c1, to 11:39), Lead 2 (local_23df2571, 11:39-16:4x), Lead 3 (local_8b37cac3, 16:4x-23:0x), Lead 4 (local_66262045, from 23:0x; to 06:0x 17 Dec).
17 Dec: Lead 5 (local_35d5b091, 06:0x-06:19; fresh daily), Lead 6 (local_ca558900, 06:19-07:37), Lead 7 (local_caccb5ea, 07:37-08:24; fresh Lead at Lead 6's 66% context), Lead 8 (local_cab88261, 08:24-15:4x), Lead 9 (local_42cb388e, from 15:4x; FULL POWER).
18 Dec: Lead 13 (local_3fb1bac3, 06:1x-06:4x), Lead 14 (local_234553b7, 06:4x-07:4x), Lead 15 (local_b5bba1b0, 07:4x-10:1x), Lead 16 (local_fca679e1, 10:1x-11:1x), Lead 17 (local_6bbba36d, 11:1x-12:0x), Lead 18 (local_109f4940, 12:0x-14:5x), Lead 19 (local_efe38e51, 14:5x-16:0x); new account: Lead 20 (local_56b70d68, 16:15-16:58), Lead 21 (local_5f512c28, from 16:58).

