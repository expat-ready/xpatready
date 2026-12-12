# claude/pensive-newton-xweu2q-j42 — PR #6568 records (NIGHTLY-RED-1211, j_42 W2)

* Nightly 48928209184 (Lead 5, main 582b18c48): only walks batch 2 red, j_42 W2 axe "target-size: 1".
* Root cause reproduced: the sticky Move bar partly covered a time button (axe "partially obscured", WCAG 2.5.8); which one at scroll 0 depended on the hour.
* Fix 2155028495: the times scroll in their own box; the Move bar sits below it. Test: check_fo3w_manage_browser geometry check plus axe target-size at eight scrolls.
* Fresh Opus reviewer round 1: Approve 2155028495, three Minors (focus ring clipping, overscroll-contain, axe check wording) fixed in 81e5ed18.
* Diff-only re-review: Approve 81e5ed18545e8a2dcf9467a6c5b7002767982604.
* Evidence: check_fo3w_manage_browser 52/52 (mutant with the old sticky bar 51/52); j_42 walk 33/0; typecheck no new errors.
* For the Lead: label `review: approved` once the gate passes (this lane's label and ready calls are refused by P-911).

## Copilot review 6311410269 (12 Dec 06:34 UTC), comment 4897339095: fixed in 89032be3
- Finding: the geometry check clipped each time to the list box; a box that stopped clipping could let a time spill onto the Move bar unseen.
- Fix: clip only while the box's computed overflow-y is not visible.
- Evidence: mutant (box without overflow-y-auto) fails the geometry check (and M3 and axe); the fix passes check_fo3w_manage_browser 52/52 via run-suites --only. The seven manage-page suites passed at 7651272b (fo3st1 32/32, fo3w 52/52, fo4p2b 30/30, fo7s3b 32/32, pf120 40/40, r152f3 21/21, c41 29/29).
- Fresh reviewer, diff-only: Reviewer: Approve 89032be301e2b5eb13f66f546977f6718adfb55c (Minor: clipping from contain/clip-path is not detected, leads only to false positives; Nit: dense filter line).
- For the Lead: the push drops the head off the earlier label; please re-check `review: approved` on the new head.
