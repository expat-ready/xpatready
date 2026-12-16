# PR comments for branch claude/sweet-ptolemy-347emq (qa capability PL-13) — the Lead posts these

Comment 1 (the review line, round 1: fresh Opus reviewer Changes; I1 Important: the records said "none under 24 px" while the consent checkbox passes by SC 2.5.8's spacing exception; 6 Minor; all fixed in 498737621141d2b21c1196d68e9d60043838621c):

Reviewer: Changes 1b2bb1e98aa22ac72ecef25311676987268a3c84

Comment 2 (the review line, round 2 on 4987376: the same fresh Opus reviewer, every round-1 finding fixed, two nits with no change needed). This commit adds only this file:

Reviewer: Approve 498737621141d2b21c1196d68e9d60043838621c

Comment 3 (a lane may post this one itself once the PR is open):

Question for the tech lead (1): is PL-13's "payment provider's test mode" met by the copy's fake card rail (FO-7c2b part 2), or should a run with a Stripe test key (CI or the Mac) also walk Stripe's hosted Checkout at 375? This copy has no key and asks for none. Recommendation: the fake rail is enough.

Question for the tech lead (2): the consent checkbox is 20 × 20 px and meets WCAG 2.2 AA only by SC 2.5.8's spacing exception. Enough for PL-13's "targets ≥ 24 px", or 24 px outright (`size-6` at `sign-page.tsx:235`, a screens item)? Recommendation: 24 px outright.

Comment 4 (after the PR opened, pr-suites part 1 refused the check's usage line; fixed in c79499a, then a fresh whole-head reviewer, REVIEW §6, since rounds 1-2 were used):

Fresh reviewer: Approve c79499a9f32c7710430162ce5d7aa0996567d892

Comment 5 (its three Minors fixed in 354c35e: the QA-923 count, S5 waits past the return page's loading state, the spacing pass case asserts it measured; run-suites.sh --only 49/49 twice; a second fresh reviewer read the whole head and the fix). This is the line for the gate; the commit after it adds only this file:

Fresh reviewer: Approve 354c35e9419b5041a0d5c16dd4d0d1cdc39ef9ab

Comment 6 (after Lead 70's answers, comment 7518692022: QA-924 logged with screen and selector, its check fails today, no screens code; 18b8c12. A fresh whole-head reviewer: no Blocker or Important; three wording Minors left as they are: the report's question 2 keeps its pre-answer sentence "Not logged as a bug", and the body's Done-when and duplicate-check lines name QA-923 only). This is the line for the gate; the commit after it adds only this file:

Fresh reviewer: Approve 18b8c124cf4fa2fbfd2b2347ce596e07e3fbe812
