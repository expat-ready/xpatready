# Review: PF-4br part 2 (R1.5), round 5: diff only

PR expat-ready/xpatready#5530, branch `claude/youthful-dirac-8qdtvr`, head **1e474f20a068a2d0b277152f3833094534b26b03**.
I read only `git diff 321b4c1240..1e474f20a0`: one commit, 3 files (+69 −3). One of them is the round 4 review file
(`review-r4.md`), added as written. Root `REVIEW.md` applies: this is a diff-only round (§6, P-277, P-293). This PR touches
sign-in, so it is risky (§5, LR-133: each Important must be fixed, or resolved with a one-line reason, before Approve).

**Summary: 0 Important, 0 Nit, 0 Pre-existing**

## Round 4 findings

| Round 4 finding | Status in this diff |
|---|---|
| Important 1: the PR title said "10 years" | Fixed (root cause). `product/qa/reviews/claude-youthful-dirac-8qdtvr.pr-body.md:1` now ends "… and Cognito keeps the refresh token 28 days". This matches `deploy/cdk/lib/service.ts:97` (`STAFF_REFRESH_DAYS = 28`). The title line is now part of the edit. |
| Nit 1: AG-1-56 is left unmet on Cognito and should be asked under Questions | Answered. `pr-body.md:71` puts the question to the tech lead under Questions. It says AG-1-56's "no maximum session length" is not met on Cognito with a 28-day token that does not rotate. It recommends one of two fixes: an X-row for refresh with rotation (`GetTokensFromRefreshToken`), or a DECISIONS row that accepts the 28-day limit. It also names part 1's 60-day test as proven on the local stand-in only, so Pre-existing 1 is logged with the question. The optional extra line in "What could break" was not added. Round 4 offered it as optional, and `pr-body.md:70` already records the consequence. |
| Nit 2: the comment in `service-checks.ts` was stale | Fixed. `prototype/studio/deploy/cdk/lib/service-checks.ts:295-296` now says the firm staff client's refresh token lasts 28 days (`STAFF_REFRESH_DAYS`), in minutes, and that any other life or unit is a finding. This matches the check on :297-298. The change is to a comment only, so the code does not change. |
| Pre-existing 1: part 1's DW3 test name claims more than it tests | Still outside this diff, as expected. It is now named in the Question on `pr-body.md:71`, so the row that settles that question picks it up. |

## What I checked

| Check | Result |
|---|---|
| `npm test` in `deploy/cdk` at 1e474f20a0 | 242/242 pass, 0 fail. I symlinked node_modules in for the run and removed it after; the worktree is clean. |
| New problems in the diff | None. The new comment's facts (28 days, AG1-D20 (2), minutes) match the check's own failure text on :298. The title and body now agree on 28 days in the title (:1), Explainer (:6) and Questions (:70-71). |

## For the tech lead (not a finding against the code)
The lane cannot edit the live PR title on GitHub: a PATCH to the title or body was refused earlier. The live title still says
"10 years". The squash commit takes its subject from that title, so before merge the tech lead (or the founder) should set
the live title to match `pr-body.md:1`. Otherwise main's record would say 10 years for a setting that is 28 days
(AGENTS.md rule 8, records keep their facts, P-188). Please also answer the Question on `pr-body.md:71`.

## Earlier rounds
Round 4's only Important is fixed. No Important is open.

## Journey score
None for this round. This push changes the PR body text and one code comment. It changes no screen or journey. The web
journey (W1-W12) has not changed since the approved head.

Verdict: Approve 1e474f20a068a2d0b277152f3833094534b26b03
