# PR comments staged by the screens lane, SIGNUP-SOON (P-1018: read by reviewer-gate and the Lead)

Reviewer: Changes 316e42fa315520d099b00763f1278afc6f78f3f5

Round 1 (`screens/SIGNUP-SOON/review.md`): 1 Important (the brief's "Expat Ready" breaks the on-screen name ExpatReady, PRODUCT.md §4, IR-9), 1 Nit (the note was never cleared on a later send). Both fixed in f1e7766327. Journey score 8.5/10.

Reviewer: Approve f1e776632743bda11c1f333149ff344c002aaa52

Round 2 (`screens/SIGNUP-SOON/review.md`, "Round 2", the diff since 316e42fa31): 0 Important, 0 Nit, 0 Pre-existing; check_signup_soon 17/17 on the reviewer's own copy. Breaker (`screens/SIGNUP-SOON/break-report.md`, on f1e7766327, real 503 from a copy without PLATFORM_IDENTITY=local plus 22 stubbed answers): 0 Blocker, 0 Major, 1 Minor (m1: "Send it again" does not show the note if the door shuts between two sends; left, PF-5cog removes this 503). The worse of the two verdicts: Approve.

For the Lead (P-911: a lane cannot do these): please mark #7523 ready and add `review: approved`. The commit after f1e7766327 adds only these records (review.md, break-report.md, this file).

Question for the tech lead (also a PR comment): (1) no public contact address exists, so the note has no link; the founder names one and a one-line follow-up adds it; (2) "ExpatReady" one word, against the brief's "Expat Ready", because of IR-9; (3) a read-only `signupOpen` on GET plans for a pre-check: recommended not today.

CI `types` failed on dbba4e9c29 (TS2835: the test pulled `signup/api.ts` into the API's type-check). The fix in the next commit moves the words to an import-free `signup/soon.ts`; typecheck passes. This push after the Approve needs a diff-only round 3 (f1e7766327..head): Question for the tech lead on the PR, `Lead allows round 3:` or a fresh reviewer.

Lead allows round 3 (Lead 8, 17 Dec 09:2x IST, named dbba4e9c29; the head moved to 7b6974ce06 for the CI types fix, so round 3 read f1e7766327..7b6974ce06): 0 Important, 0 Nit, 0 Pre-existing (`qa/reviews/claude-brave-newton-8hmemg.review.md`).

Reviewer: Approve 7b6974ce0630bf438dcc07956590bcb862c07daa
