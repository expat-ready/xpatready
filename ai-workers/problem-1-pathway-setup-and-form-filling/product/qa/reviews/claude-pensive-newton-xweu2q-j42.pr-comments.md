# claude/pensive-newton-xweu2q-j42 — PR #6568 records (NIGHTLY-RED-1211, j_42 W2)

* Nightly 48928209184 (Lead 5, main 582b18c48): only walks batch 2 red, j_42 W2 axe "target-size: 1".
* Root cause reproduced: the sticky Move bar partly covered a time button (axe "partially obscured", WCAG 2.5.8); which one at scroll 0 depended on the hour.
* Fix 2155028495: the times scroll in their own box; the Move bar sits below it. Test: check_fo3w_manage_browser geometry check plus axe target-size at eight scrolls.
* Fresh Opus reviewer round 1: Approve 2155028495, three Minors (focus ring clipping, overscroll-contain, axe check wording) fixed in 81e5ed18.
* Diff-only re-review: Approve 81e5ed18545e8a2dcf9467a6c5b7002767982604.
* Evidence: check_fo3w_manage_browser 52/52 (mutant with the old sticky bar 51/52); j_42 walk 33/0; typecheck no new errors.
* For the Lead: label `review: approved` once the gate passes (this lane's label and ready calls are refused by P-911).
