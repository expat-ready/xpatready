# Review: PF-4br part 2 (R1.5), push after Approve: diff only

PR expat-ready/xpatready#5530, branch `claude/youthful-dirac-8qdtvr`, head **321b4c12409ea0a358e7b5fe0aefff35730a8234**.
Last approved head: e8596f2e14. I read only `git diff e8596f2e14..321b4c1240` (4 files, +16 −14) and the lines around it the
diff needs (`service.ts` addClient at :231-233, `service-checks.ts` :295-298, `edge.test.ts` :210-215). Root `REVIEW.md` rules:
a push after Approve is a diff-only review of that push and counts as a round (§6, P-293); this PR touches sign-in, so it is
risky (§5, LR-133: each Important fixed or resolved with a one-line reason before Approve).

The change: the tech lead (Lead 45, 7 Dec) said no to a 3,650-day Cognito refresh token for the firm staff app client;
`STAFF_REFRESH_DAYS` goes back to the brief's 28, with the finding words, the pass/fail tests and the PR body.

**Summary: 1 Important, 2 Nit, 1 Pre-existing**

## What I checked

| Check | Result |
|---|---|
| 28 days in minutes, firm staff client only | Pass. `deploy/cdk/lib/service.ts:97` `STAFF_REFRESH_DAYS = 28`, `:98` minutes = 40,320. `:233` sets `refreshTokenValidity` only when `name === "staff"`; `:235` builds the pools `staff`, `own-staff`, `clients`, so the own-staff and client pools keep Cognito's default. The pass test (`service.test.ts:487-499`) asserts on every real stack and the no-domain staging stack: the firm staff client has `RefreshTokenValidity` 40,320 and unit `minutes`, every other client has neither, and `poolFindings` finds nothing. |
| Fail tests | Pass. `service.test.ts:501-516` covers 10 years (5,256,000 min), Cognito's 30-day default (43,200 min), one day short (40,320 − 1,440), the days unit (`28 "days"`), and none (deleted, shown as `null "days"`), each on both the domain production stack and the no-domain staging stack, each matched against the finding's own words `28 days, AG1-D20 (2)` (`service-checks.ts:298`). |
| `npm test` in `deploy/cdk` at 321b4c1240 | 242/242 pass, 0 fail (node_modules symlinked in and removed after). |
| Mutation | In a separate detached worktree at 321b4c1240 (not the PR checkout, removed after), `STAFF_REFRESH_DAYS = 3650`: `node --test test/service.test.ts test/edge.test.ts` gives 2 fail (tests 84 "lasts 28 days" pass and 85 its fail test), exactly the PR body's new mutation line (`pr-body.md:36`). `edge.test.ts:211-214` takes out only the pinned value, so its hash follows the constant. |
| `git grep` for 3,650 / 10 years / "longest Cognito allows" / "no maximum session length" in `prototype/` | No code or test value still assumes 3,650 days. Left behind: the comment at `service-checks.ts:295-296` (Nit 2) and the part-1 test DW3 (Pre-existing 1). The other "no maximum session length" hits (`service.ts:88`, `refresh.ts:1`, `session.ts:5`, `check_pf4br_web_refresh.ts:1`) quote AG-1-56 as AG1-D20 (2) words it, and are correct as quotes. `pgboss-jobs.ts:38` `10 * 365` is unrelated (job wait). |
| PR body | Explainer (:6), Plan 3 (:16), Proof (:28), Mutation (:36) and Questions (:70) agree with 28 days. The title (:1) does not (Important 1). |

## Findings

### Important

1. **The PR title still says the opposite of the change.** `product/qa/reviews/claude-youthful-dirac-8qdtvr.pr-body.md:1`:
   "… and Cognito keeps the refresh token 10 years". After Lead 45's answer the code keeps it 28 days (`service.ts:97`).
   The title becomes the squash commit's subject on main, so the record of a sign-in security setting would say 10 years
   when it is 28 days (AGENTS.md rule 8, records keep their facts, P-188).
   Bug class: stale claim. Fix: change the title's end to "… and Cognito keeps the refresh token 28 days" (or drop the
   clause), in the file and on the live PR. Root cause: the title line was not part of the edit, the body lines were.

### Nit

1. **The consequence for AG-1-56 is recorded but not named as left-out work.** `pr-body.md:70` says that on Cognito a person
   signed in every day signs in again after 28 days. That is a gap against AG-1-56 ("no maximum session length") that this
   PR now leaves open on Cognito, so REVIEW.md §1 (P-582) wants it under Questions as an ask: for example "Question for the
   tech lead: an X-row to keep AG-1-56's no-maximum rule with a 28-day token (refresh with rotation, `GetTokensFromRefreshToken`),
   or a DECISIONS row that the 28-day maximum on Cognito is accepted". This is not a request for new scope in this PR. A line
   in "What could break" (:8) would also tell the founder. Bug class: left-out work not named.
2. **Stale comment above the check.** `deploy/cdk/lib/service-checks.ts:295-296` still says the client's refresh token "lasts
   the longest Cognito allows … (a shorter one would be a maximum session length)", but the next line now enforces 28 days.
   Bug class: stale comment. Fix: "the firm staff client's refresh token lasts STAFF_REFRESH_DAYS (28, AG1-D20 (2), Lead 45),
   in minutes".

### Pre-existing

1. **Part 1's DW3 test is named for a rule that no longer holds on Cognito.** `prototype/studio/tests/check_pf4br_refresh.ts:197`
   "a refresh every day for 60 days keeps working (no maximum session length)". It tests our refresh door against a stand-in
   that does not model `RefreshTokenValidity`, so it still passes. With a 28-day token that does not rotate, the same 60 days
   on a real pool end at day 28. Not touched by this diff. Log it for the row that settles Nit 1, so the test either models the
   Cognito limit or its name says "our door only". Bug class: test name overclaims.

## Earlier rounds
No Important was open at e8596f2 (round 3 fresh review approved 32cc406). This push adds Important 1 above, which sits in this
diff's file (the PR body edited in this push).

## Journey score
None for this round. The push changes a CDK constant, its check and tests, and the PR body; it changes no screen or journey.
The web journey (W1-W12) is unchanged since the approved head.

Verdict: Changes 321b4c12409ea0a358e7b5fe0aefff35730a8234
