# PR #7785 (UI-1b): lines for the Lead to post (P-911)

## Now (head 6a1af32, after the full-CI fixes)

Reviewer: Approve 6a1af32b2fa7739357ff98094d8917950a57a55e

(Full CI on cd228af failed three parts on this PR's change: parts 21 `check_c69` (trail ended with the page), parts 1 `check_ui1a` S4 (Team's first focusable in main became the Settings menu, which draws its own ring), parts 17 `check_c44` axe target-size (the crumb row shifted the scroll so the passkey button sat under the case page's sticky index; main passed 33/33, the branch failed). Fixed in b86b68f and 6a1af32; each check passes on a fresh copy (c69 55/55, ui1a 46/46, c44 33/33, ui1b 47/47). The fresh reviewer whose "Fresh reviewer: Approve 352d434" you posted read 352d434..6a1af32: Approve, 0 Important; one Nit (a comment in ui1a says "Back first" where Team's first crumb control is "Settings"), carried to any later push rather than restarting CI. This is that reviewer's round 2 after its fresh count. Every commit after 6a1af32 touches only `qa/reviews/claude-ui-shell-d-ui1b-crumbs.*` (records tail).)

Then: the label `review: approved` (the lane does not label, P-911 and the brief).

## Already posted by the Lead

* 18 Dec 17:50 UTC: Reviewer: Approve 0eea414…
* 18 Dec 18:20 UTC: Reviewer / Fresh reviewer: Approve 352d434…
