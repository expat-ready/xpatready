Reviewer: Changes 91507f60df6b5b59427004624235ecc8fecdb8f2

Round 1 (a fresh reviewer, REVIEW.md): 2 Important, 2 Nit, 0 Pre-existing; journey score 8/10.
* I1 (stale state leak), `web/src/modules/platform/staff/step-up.tsx:45` and `:37`: the waiting change outlived the dialog and could be sent by the next person to sign in on the tab (Team › a person keys it by the target). Fixed in e11a75bae9: the change records who asked (`staffScope()`); `takeWaiting` drops it unless the same person is signed in; unmounting with the form open and no session clears it. Fail-first line in `check_pf4bp_su_step_up_browser.ts`.
* I2 (test proves nothing), `tests/check_pf4bp_su_step_up_browser.ts:141-146`: the Cancel line had no later sign-in. Fixed in e11a75bae9: Cancel, close the panel, open the person again → no PATCH; the mutation (no clear in `close()`) fails it.
* Nit: focus on the password when the form opens (fixed). Nit: the read-only email looks editable (left; a styling row if qa finds it misleading).

Breaker: Changes 91507f60df6b5b59427004624235ecc8fecdb8f2 — M1 (a waiting change outlives another person's sign-in through the dialog, then runs at the first person's next sign-in) is I1 by another route, fixed in e11a75bae9; m1 (focus) fixed. Report: `screens/PF-4bp/break-report-su.md`.

Reviewer: Block 9ce2adce4d7b708ac87a1390257f96090740d109

Round 2 (diff only): 1 Important. I3: a waiting change survived when the second person (a Case officer) could not open the page holding it; after sign-out the asker's next sign-in sent it. Fixed at the root in 5937d85cd9: `onStaffChange` drops the waiting change on any change of signed-in person; fail-first line "review r2 I3"; mutation (listener removed) 11/12, exit 1. Next: a fresh reviewer's whole-head review (REVIEW.md §6).

Fresh reviewer: Changes a5297e3293b9a7725f17729e65f875f537b92d70

Fresh reviewer round 1 (whole head): 1 Important. I1: Browser Back with the dialog's sign-in form shown left the change waiting; opening the person again sent it with no sign-in. Fixed in a91124186a: only the dialog's own sign-in arms the waiting change; fail-first Back/Forward line; mutation (arm removed) 12/14, exit 1.

Fresh reviewer: Approve a91124186abbe2010f3a5d818ef138d050d59d66

Fresh reviewer round 2 (diff only): I1 fixed at the root; 0 Important, 0 Nit. Re-ran the check on its own copy, 14/14. Report: `screens/PF-4bp/review-su-fresh.md`.

Reviewer: Approve 9e90812b5587149609fd0eb096391f7746bbb7b6

Fresh reviewer round 3 (Lead allows round 3: diff-only a91124186a..9e90812b, records only): Approve, no findings. The diff touches only the PR body, this file and `screens/PF-4bp/review-su-fresh.md`; they record the verdicts and results correctly. (One older line outside that diff names `check_pf4br_web_refresh_browser.ts`; the suite is `check_pf4br_web_refresh.ts`, as the later line says.)
