<!-- Lines for the Lead to post on #5572 (the lane's REST writes are limited to comments, P-911). -->
Reviewer: Approve 30fbce706a2ed73adac9414c0b244c6c828b8981
<!-- Lead 45's fix after the merge batch (run 47730697315, shard 2): check_pf21s_complaints_browser.ts's frame-read list allows exactly "GET /api/demo/status" (an equality, no prefix); no other test keeps such a list. Diff-only review of ed22257..30fbce7, 0 findings. check_pf21s_complaints_browser 120/120 and check_demo_menu_browser 9/9 on fresh copies. The commit after 30fbce7 adds only this file. -->
Reviewer: Approve b428ad8d21ed59316012dc867a600833c5bb3d0a
<!-- Lead 45's second dequeue (runs 47740726534, 47739325996; shard 21): check_w1_before_forms_browser's "P-161 (2) pass: SQR no longer holds the people card" was a test race. It counted [data-who-can-be-moved] right after go(), which waits only for the tab list and no aria-busy. The frame's one extra read per page load (GET /api/demo/status) made it lose. Evidence:
- run-suites on main: pass. On the branch: fail, repeatably.
- debug: url /questionnaires, line count 0; passing once the debug output read more of the page first.
The test now waits up to 15 s for the line, and still fails if it is missing or the card is back. run-suites 23/23 twice on b428ad8. Diff-only review of 34bf5ab..b428ad8: 0 findings; App.tsx hides or shows DemoControls only and does not remount or hold the tab panel. The commit after b428ad8 adds only this file. -->
