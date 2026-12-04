# Lead 13 hand-over to Lead 14 (4 Dec 08:3x IST; P-446: Lead 13 is over 200k beyond its start read, 406k in all)

Lead 13 ran from 4 Dec 06:4x to 08:3x IST. Also read `STATE-2026-12-04-0716-lead13-check-line.md` (check lines and plan in flight) and `STATE-2026-12-04-0800-lead13-session-review.md` (every claude.ai session classified, disk, settings).

## Works
Release 1 Works 76/110 on main. Today's commitment (agreed with the desk): firm R1.6 (#4855), R1.64 (#4841), R1.60 (#4804 then #4837); stretch R1.75 (#4799, p5a #4815, p5b).

## Founder desk
Now `local_35ed2bcd` ("Founder desk · 4 Dec 08:30 IST"). Reports, asks and browser steps go there. The founder has given a standing yes for the desk to post review lines.

## RED / urgent
1. **Weekly plan 77% used, resets Tue 8 Dec 10:30 IST (4 days).** Tell the desk and plan the account switch (memory: the weekly plan is never a limit; he switches accounts). No new lane starts anyway: WIP 20 over the cap of 14 (P-745).
2. **R1.91 Stripe walk red on main** (run 47256019514, after #3636 merged 08:31 IST). 10 PASS, 1 FAIL: j_91 W4 compares `handled === "t"`, but the helper printed "true"; the app is right. The Stripe lane (session_018BSQJoo64wNaA1ukptw5uE) was briefed at 08:2x: a small PR on branch claude/r191-w4-bool, by 09:30 IST; the queue merges it (no workflow file).
3. **10:31 IST re-runs (past the firm's midnight):** "Re-run failed jobs" on #4804 ci 47235642528 (parts 1, 5), #4799 ci 47232581832 (part 7), #3686 pr-suites on 84be45a0ff (parts 8, 9). A re-run before 10:30 reuses the old merge commit and fails again. Then label #4804 and #4799 when green (#3686 is labelled).

## In flight
- **#4855** (R1.6 records): queued, batch #4872 (Mergify said ~09:06 IST). R1.6 stays "Works (held)" until one walks.yml j_6 run is green on main's head (P-339): dispatch walks.yml with journeys "j_6" on main.
- **#4768** (AUD-1c, fixes the red nightly restore drill): head 16a0525c77. Reviewer line (d93c7a88; only records since) and Lead 13's Lead read at the head are posted. Label when ci and pr-suites are green.
- **#4841** (R1.64): conflict fixed. Head moved to 0932330c19 (after f2fc09931d); it needs its lane's Reviewer line at the newest head. pr-suites part 5 on f2fc099 had check_c617_stages_browser.ts time out twice (page.waitForEvent), but that run was cancelled by the push. If c617 fails on the new head too, the R1.64 lane investigates. The lane is at ~89% context.
- **#3636** merged (founder, 08:31). **#4865** push guard merged (07:15). **#4864** date fix merged. **#4845** merged.
- **PF-113 part 2** (R1.113 screens): the "Maintenance mode screens PF-113" lane (session_018BSQJqZkC2tQ1TU68jBiqp) was briefed at 08:3x to build it. Lead 13 accepted its four Touch-list files; owed: add them to BACKLOG row PF-113 (the exact wording is in the merged pr-body file of #4845).
- R1.75 lane: check-in 10:45 IST, then p5a #4815 after #4799 merges.
- qa re-walks lane: check-in 11:00 IST.

## Owed by the Lead
- Rows to shape: AUD-1c's 4 Nits (after #4768), FO-15b's 2 follow-ups, AUD-2c's 3 findings, R1.43's OAuth helper (with a breaker), PF-115 breaker R2-m2, CS-W2 "keys", the UTC-day check in to-move.ts, Alberta/Manitoba demo reset. PG-S3 is shaped (push guard: fixed shapes before masking).
- Idle lanes with a next step that Lead 13 did not wake: PF-F3 part 4 lane → R1.66 part 5 (scanner down over 10 min: one AlertPort alert and one Owner notice, SA-8-36); FO-7s3b part 2 (its question 4 and the "Move anyway" batch finding); R1.43 part 1 (calendar tables; #3659 Q2-Q5 are the founder's).
- Founder settings (desk is taking him through it): QA_PR_APP_PRIVATE_KEY into environment qa-pr-opener (main only), delete the repository secret; delete the unused repository secret STRIPE_TEST_SECRET_KEY. The desk said the environment was limited to main at 08:23 IST; check the opener's next run.

## Lessons (memory saved)
- No label stripper on main since the 3 Dec switch; "Reviewer: Approve <head>" only gates ci's and pr-suites' hand-started full runs.
- Before a Lead read of a workflow that names a secret: full-shape check, no GITHUB_ENV, paths, SIGTERM clean-up (Copilot caught these on #3636).
- The push guard scans every commit in a PR's range; a fix commit cannot clear a refused literal: a fresh single-commit branch is needed.
