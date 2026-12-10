Reviewer: Changes 91507f60df6b5b59427004624235ecc8fecdb8f2

Round 1 (a fresh reviewer, REVIEW.md): 2 Important, 2 Nit, 0 Pre-existing; journey score 8/10.
* I1 (stale state leak), `web/src/modules/platform/staff/step-up.tsx:45` and `:37`: the waiting change outlived the dialog and could be sent by the next person to sign in on the tab (Team › a person keys it by the target). Fixed in e11a75bae9: the change records who asked (`staffScope()`); `takeWaiting` drops it unless the same person is signed in; unmounting with the form open and no session clears it. Fail-first line in `check_pf4bp_su_step_up_browser.ts`.
* I2 (test proves nothing), `tests/check_pf4bp_su_step_up_browser.ts:141-146`: the Cancel line had no later sign-in. Fixed in e11a75bae9: Cancel, close the panel, open the person again → no PATCH; the mutation (no clear in `close()`) fails it.
* Nit: focus on the password when the form opens (fixed). Nit: the read-only email looks editable (left; a styling row if qa finds it misleading).

Breaker: Changes 91507f60df6b5b59427004624235ecc8fecdb8f2 — M1 (a waiting change outlives another person's sign-in through the dialog, then runs at the first person's next sign-in) is I1 by another route, fixed in e11a75bae9; m1 (focus) fixed. Report: `screens/PF-4bp/break-report-su.md`.
