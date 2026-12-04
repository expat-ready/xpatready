# Lead 12 hand-over to Lead 13 (4 Dec 06:4x IST; P-446: Lead 12 is over 200k beyond its start read)

Lead 12 ran from 3 Dec 22:13 to 4 Dec 06:4x IST. Read this file together with `STATE-2026-12-04-0539-lead12-morning-lines.md`, which holds the whole morning, line for line.

## Works
- **75/110 on main.** R1.61 became Works on 3 Dec.
- **R1.6** counts once #4855 merges. #4855 is qa's records PR; it is labelled and in batch #4856.

## Overnight gap
No check ran from 22:06 to 05:24 IST: cron turns queued up without running. Cloud wake-ups were hit the same way (the qa lane's check-in ran 7 h late). The founder was told once (push notification).

## Today's commitment, agreed with the desk (founder rejected time slots; run on the constraint)
- **Firm:** R1.6, R1.64 (#4841) and R1.60 (#4804, then #4837).
- **Stretch:** R1.75 (#4799, then p5a #4815, then p5b).
- **Not today:** R1.58 and R1.34. Their parts are unbuilt; Lead 12 had wrongly said they needed only a qa walk.

## Blockers now
1. **Date-boundary test bug on main.** Three checks build "today" from the UTC date while the app uses the firm's date, so they fail from 00:00 UTC until the firm's midnight:
   - `check_fo7r_statement_send.ts:187`
   - `check_fo7r_statement.ts` S4
   - `check_fo7s3c_refund_browser.ts:134`

   This holds #4804 (parts 1 and 5) and #4799 (parts 7).
   - **Fix lane:** https://claude.ai/code/session_018BSQJrn29ZBsTX5eNYDByQ
   - **Re-runs:** re-run the failed parts of #4804 (run 47235642528) and #4799 (run 47232581832) after the fix merges or after 10:30 IST, whichever comes first.
   - **Labels:** the desk labels #4804 and #4799 when green; the founder named both.
2. **Push guard S2 gets no CI.** The change lets a `process.env.NAME` read count as a name, not a secret; R1.91's j_91.ts needs it.
   - **Tries so far:** #4859, #4860 and #4861. None ever got a ci or pr-rules run, after reopens and fresh PRs alike, though other PRs' runs start normally.
   - **Last test:** branch `claude/push-guard-s2-fresh` at 68dc1bbf0, one fresh commit. The desk opens a PR from it. If it also gets no runs, the paths are the cause, and the founder checks the repository's Actions and ruleset settings himself.
   - **Merge rule:** it is a gate file, so the founder merges by hand on green ci, pr-rules and CodeQL. Claude Approvals stays red by design (approvals.yml lines 15-19, 33-35).
   - Lead PRs are opened through the desk's browser from now on.
3. **Refusals, never routed around (P-892).** These were refused as "Undermining Oversight":
   - Lead 12 posting "Reviewer: Approve" plus a label (#4855);
   - resolving a review thread by GraphQL (#4859);
   - the desk starting a new desk;
   - lanes posting comments and opening PRs.

   Each such step goes to the founder's typed yes, naming the PR; then the desk acts.

## Lanes (desk sweep 05:58 plus starts after it)
**Running, original lanes:**
- R1.75 L5 (…mUJLka)
- qa re-walks (…qeX6si)
- R1.60 #4804 fix (…Q1TUmU)
- R1.64 #4841 (…EWvHEB): Copilot's findings 3 and 4, needs a fresh Approve
- #4768 AUD-1c part 2: the nightly restore-drill fix
- R1.113 concept lane: then the PF-113 part 2 build
- PF-8s part 1, branch claude/pensive-faraday-2sz22t: revert the stray forms-channels evidence JSON, run a diff-only re-review, then the desk opens the PR

**Started from Lead 12's briefs:**
- FO-15a: done, branch claude/focused-gauss-ob7lkd at b3a16c1e2a; PR to be opened by the desk on the founder's yes; Lead read posted to the desk
- FO-7s3b part 2 (R1.58 To move)
- R1.91 part 1 (#3636): waits on the push guard
- R1.105 PF-11 part 2 (#3686)
- AUD-2c
- PF-4bs part 4
- the date-fix lane
- PF-F3g: GuardDuty plan in CDK; the bucket's header Denys exempt only the plan's role; the hand-made plan is deleted before the deploy
- FO-15b: AS-2c waits until FO-15b has a head

**Stopped:** the R1.107 builder (it needs FO-15a, FO-15b, AS-2c and AS-2cs).

## Rulings Lead 12 made (posted on the PRs)
- #4841: the four questions, all accepted.
- #4743: the CS-W3 census, accepted.
- #4845: R1.113 concept approved; 30 s cap, staff names plus the indicator route, French as Sample.
- #4804: P-423 money read.
- FO-15a: migration read; its three questions answered yes, all carried into FO-15b.

## Rows written on lead/2026-12-02 (not on main until the next records PR)
- PF-8e
- PF-8cs
- PF-4bv
- PF-4bp
- FO-5s
- PF-F3g
- PF-113's Touch addition

ENVIRONMENT: Mac secrets go in the Keychain (PLATFORM_BOLDSIGN_API_KEY).

## Founder's outside steps, in sitting order
Full list: `side-session-notes/…/outside-steps-2026-12-04.md`.
1. AWS sign-in: done.
2. GuardDuty: read; cause found in the bucket policy; now PF-F3g.
3. BoldSign: Keychain paste, then the curl proof.
4. SES email click (PF-4bv).
5. PF-8e cloud reads: the desk does these.
6. AWS CLI install: needs his yes.

## Founder decisions (A594, in STATE)
- Switch accounts at about 95%.
- Tokens are not the limit.
- The desk does his browser steps, except where the app refuses them.

The desk (local_ba2d1fcd) is at 56% context and has asked the founder for a new desk.

## Owed
- A records PR carrying lead/2026-12-02's rows to main.
- cycle-plan.json for today.
- The R1.66 CDK row's B195 tick.
- Answer the new questions on #4799 and #4804 that lead-watch flagged at 06:37.
