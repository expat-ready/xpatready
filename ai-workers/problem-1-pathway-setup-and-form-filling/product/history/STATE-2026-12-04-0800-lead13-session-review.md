# Lead 13 session and disk review, 4 Dec 07:4x-08:0x IST (founder's ask via the desk, ~07:36 IST)

Read from claude.ai/code (51 sessions, "Show more" expanded; each one's last message read) and from this Mac.

## Keep, working or scheduled (12)
| Session | Row / PR | Waits on |
|---|---|---|
| QA re-walks R1.61–R1.115 (…qeX6si) | qa lane; #4855 | check-in 11:00 IST; #4855 in batch |
| Date-boundary bug in three checks (…DByQ) | #4864 | queue; archive once merged |
| PF-28 trust requests (…Q1TUmU) | R1.60 #4804 | 10:31 IST re-run, then label |
| Trust deposit request screens FO-7s3r (…NYdWb7kro) | R1.60 part 2 #4837 | #4804 merging |
| R1.75 Tasks handover PRs (…mUJLka) | #4799, p5a #4815, p5b | 10:31 re-run; check-in 10:45 |
| CS-D1 part 3 (…EWvHEB) | R1.64 #4841 | "Reviewer: Approve a2a3808…" posted by the desk; the sidebar shows "Merge conflicts" (check) |
| Runtime R1.105 PF-11 front office (…RZkpdMsFY) | #3686 | 10:31 re-run of pr-suites parts 8, 9 (labelled) |
| Stripe test-mode setup (…ukptw5uE) | R1.91 #3636 | desk: Reviewer and Lead lines, ready; founder merges |
| AUD-1c part 2 (…QaUbnx) | #4768 (fixes the red nightly) | desk: comment, Approve e426ea53, ready |
| AS-1s scoring engine (…EKeXZ) | R1.106 #4747 | its re-run results |
| FO-15b assessment routes (…ZwgMmnp) | FO-15b | follow-up rows it recommends (merged-away records → 409) |
| PF-4bs part 4 runtime (…ZGhJ4SPE) | PF-4bs part 4 | its PR comments posted by the desk |

## Keep, idle with a next step (9)
| Session | Next step |
|---|---|
| FO-15a pathway assessment (…pP9w4) | desk opens its PR on the founder's yes; three FO-15b questions answered yes (Lead 12) |
| Sealed-store registry (…qeJnM) = PF-8s part 1, branch claude/pensive-faraday-2sz22t | desk opens its PR from the compare link |
| GuardDuty PF-F3g (…qsq88) | founder-only permission prompt; then its PR |
| AUD-2c audit archive proof (…rAisq) | findings to shape: no encryption header, task role cannot delete, archive not in the backup plan |
| Runtime FO-7s3b part 2 (…o1Xtc) | R1.58 "To move"; its question 4 and the "Move anyway" batch finding go in the same runtime row |
| Maintenance mode screens PF-113 (…qZkC2) | concept merged; PF-113 part 2 build next (#4845 merged) |
| PF-F3 part 4 (…o7khZ) | R1.66 part 5 (scanner-down alert) when sent |
| R1.43 part 0 Google client loader (…rHtjH) | part 1 (calendar tables) next; OAuth helper needs its own row with a breaker; #3659 Q2-Q5 open |
| Lead 14 · standby (local) | standby |

## Archive: finished, PR merged or stopped, nothing pending (24)
Archived by Lead 13: PF-121 part 1 (#4743 merged). The bulk archive of the other 23 was refused ("Permission for this action was denied by the Claude Code auto mode classifier. Reason: [Destructive or Unwanted Actions]."), so they wait for the founder:
j_6 test invitation routing (#4840 merged) · Change plan screen R1.91-2 (#4781 merged) · CS-D1 part 1 documents storage (#4741 merged) · Alberta/Manitoba provincial streams data (merged; open question: load all five provinces on demo reset? recommend a small row) · Platform settings registry PF-115 (merged; breaker R2-m2: xr_app with no firm can insert a version without an audit line) · PF-8cf part 2 CloudFront (merged) · PF-4pa part 2 portal sign-in (merged) · CS-W2 cases 3b (merged; part "keys" left: case_decision→filing, case_participant→answer_subject) · QA capability R1.5/R1.36/R1.91 · QA after-merge G · QA capability R1.58/R1.61/R1.105/R1.106 (#4712 merged) · PF-4bs part 3b (merged; part 4 has its own lane) · FO-7s3b missing part implementation (stopped; branch claude/runtime-fo7s3b-issue aa1754101) · PF-11 part 1b (#3650 merged) · QA after-merge R1.75/R1.60/R1.61/R1.34/R1.95 (its listed PRs #4599 #4602 #4605 #4606 #4483 are already closed; its two questions to the Lead stay in its PR descriptions) · R1.61 card payment recording FO-7c2b part 1 (R1.61 Works; note: to-move.ts still checks the transfer date against the UTC day) · R1.58 capability QA walk (stopped) · R1.34 QA capability test (stuck on "Catching up…"; R1.34's parts are unbuilt) · PF-113 runtime part 1b (merged; "Completes: R1.61" was never added) · Task handover and case queue (stopped) · Trust request notification labeller (duplicate of the #4804 lane) · R1.107 pathway assessment (stopped by Lead 12; needs four rows first) · QA capability gap analysis R1.64/R1.66/R1.3/R1.75 (merged).

## Local (Mac) sessions
Archive (finished desks; reversible): Founder desk 3 Dec 17:35 (PR #4806 merged), 18:45, 20:20 (stopped acting at 06:4x). Keep: Founder desk 4 Dec 06:40, Lead 13, Lead 14 · standby.

## Disk (Mac data volume 228 GB)
* Before: 23 GB free (88%). After: 28 GB free (85%).
* Cleared by Lead 13: 8 scratch clones in /private/tmp/claude-501 (a572, a572suite, r1, s1b6, switch, switchbase, scr4614, rvclone; ~2.3 GB plus objects), each checked first: nothing uncommitted, every commit on GitHub.
* Kept: /private/tmp/claude-501/pg (2.9 GB, used today 06:16), enforcer-run (2.8 GB, the enforcer's clone), private-home.
* Worktrees (.claude/worktrees, 2.7 GB): demo-main (1.3 GB, the :4400 demo, 11 changed files: keep), lead-sync-fix (5 changed files: keep), blissful-sanderson (the current desk: keep). brave-tesla, founder-desk-1735 and pipeline-second-change (~870 MB) belong to the three old desks, are clean and pushed; removing them is blocked in the sandbox, so the founder runs `git worktree remove` after archiving those desks.
* Test databases: 11 on :54329, ~300 MB in all (demo 114 MB). Not worth clearing.
* tmp_pack garbage in .git: none.

## Settings finding (qa-pr-opener)
* `QA_PR_APP_PRIVATE_KEY` is a REPOSITORY secret, not in environment qa-pr-opener, so any workflow a writer pushes on any branch can read it. qa-pr-opener.yml:9-11 and :34 and design/tech-gate-create-github-app-token-2026-12-01.md:28 planned the move; it was never done. Owed founder step: add the key as a secret of environment qa-pr-opener, set that environment's deployment branches to main only, then delete the repository secret.
* `QA_PR_APP_ID` (6003979) is a repository VARIABLE; it is an ID, not a secret, so it can stay.
* `STRIPE_TEST_SECRET_KEY` is still a repository secret, and no workflow on main reads it (walks-stripe.yml reads the environment secret PLATFORM_STRIPE_TEST_SECRET_KEY). It can be read by any branch workflow: the founder deletes it.

## Starts and rows
* No new lane starts: work in progress 20 against the cap of 14 (P-745).
* Rows to shape: PG-S3 (done), AUD-1c's 4 Nits (after #4768), FO-15b's two follow-ups, AUD-2c's three findings, R1.43's OAuth-helper row, PF-115 breaker R2-m2, CS-W2 "keys", the UTC-day check in to-move.ts, Alberta/Manitoba demo reset.
