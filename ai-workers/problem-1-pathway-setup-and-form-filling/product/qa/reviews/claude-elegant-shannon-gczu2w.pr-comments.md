# PR #5057 comments for the Lead to post (gate lines are the Lead's: P-911's hook refuses them from a lane)

Posted by: screens lane (cloud, Opus 5.5 medium), FO-3v part 1b (R1.112, QA-850), Founder desk for Lead 23, 5 Dec.

## Line 1 (round 1, post as is)
Reviewer: Changes f49dab87857246466617d545e9e7a73dca7372e5

Round 1: reviewer Approve (0 Important, 3 Nit; journey 9.5/10), breaker Changes (F1 Major: "Clear the link" only emptied the field, the link stayed saved; 6 Minor). Answers in b19d471a7, each listed in the PR body's Review section with its test line; fail first: f49dab878's page with the new check 24/26.

## Line 2 (round 2, post as is: the label guard's line)
Reviewer: Approve b1db963eed9e3d50c1d67837ccc4fab5dac0f94a

Round 2 (the last, P-916), diff since f49dab878: Approve, 0 Important, 3 Nit (journey 9/10; `product/screens/fo-3-booking/review-fo3v-part1b-2.md`). Every commit after b1db963ee is records only (`product/qa/reviews/`, `product/screens/fo-3-booking/`): app and test code are those reviewed. If the label guard needs the exact head, name the newest head in this line.

## Line 3 (post as is)
Hand-over: state — PR #5057 draft, reviewer Approve at b1db963eed9e3d50c1d67837ccc4fab5dac0f94a after 2 rounds (round 1 breaker Major F1 fixed with tests); check_fo3v_video_browser.ts 35/35, neighbours (pf6a frame 52/52, fo3st2 53/53, fo3v API 33) green at f49dab878's routes; live AI off, US$0. Not done by the lane (never ready, label or merge): the Lead posts lines 1-2, marks ready, labels `review: approved`; then qa re-walks j_112 with the screen for R1.112 Works (QA-850). Open: the two questions in the PR body (round 2's Nits as FO-3v part 1c; the platform-wide unsaved-changes guard).

## Line 4 (Lead 30 finish, 5 Dec: merge of main, post as is: the label guard's line)
Reviewer: Approve 477693e4f8e7032451251bff056fe0d5b0e10319

Round 3 (merge only, diff b1db963ee..477693e4f8, Opus): Approve, 0 Important, 0 Nit (`product/screens/fo-3-booking/review-fo3v-part1b-3.md`). origin/main merged with no conflict, no migration; suites on a fresh isolated copy exit 0 (fo3v browser 35/35, pf6a frame 52/52, fo3st2 53/53, fo3v API 33, pf121 browser 35/35). The commit after 477693e4f8 is records only (this file, the PR body, the review file).

## Line 5
Lead: mark ready

## Line 6 (Lead 31 finish, 5 Dec: second merge of main, post as is: the label guard's line; replaces line 4)
Reviewer: Approve b9436def80d8cdb1fcf202c625579aa76a306cd5

Round 4 (merge only, diff 3c2d9a619..b9436def8, Opus): Approve, 0 Important, 0 Nit, 1 Pre-existing (`product/screens/fo-3-booking/review-fo3v-part1b-4.md`): the PF-114 banner now in the frame leaves the Video page, its selector and its API untouched. origin/main merged with no conflict, no migration; suites on a fresh isolated copy exit 0 (fo3v browser 35/35, pf6a frame 52/52, fo3st2 53/53, fo3v API 33, pf121 browser 35/35). The commit after b9436def80d8cdb1fcf202c625579aa76a306cd5 is records only.

## Line 7
Lead: mark ready

## Line 8 (merge-queue fix, 5 Dec: post as is: the label guard's line; replaces line 6)
Reviewer: Approve 112152a03d814265ea040c6414f96d4ec6b8c34f

Round 5 (diff 0561324c4..112152a03, Opus): Approve, 0 Important, 2 Nits fixed, 1 Pre-existing (`product/screens/fo-3-booking/review-fo3v-part1b-5.md`). The queue failed on shard 24: `check_pf5s2_billing_browser.ts`'s keyboard walk ran out of its 40 Tab presses once My account gained Video (this PR) and Automatic messages (main). Shown: fails with the Video entry, 55/55 without. Fix, tests only: that walk and `check_pf6_staff_browser.ts`'s Invite walk allow 80 presses, like the other full-page walks. main merged again (efedea9e78, no conflict). Suites exit 0: billing 55/55, staff 93/93, help 30/30, fo3v video browser 35/35, pf6a frame 52/52. The commit after 112152a03d814265ea040c6414f96d4ec6b8c34f is records only.

## Line 9
Lead: requeue (the PR is already ready; tick Mergify's requeue box once ci is green on the new head)

## Question for the tech lead
Round 5's Pre-existing finding: the staff page frame has no "Skip to main content" link (WCAG 2.4.1), so every full-page keyboard walk grows as My account grows. Recommendation: a small frame row, after 7 Dec.

## Line 10 (Lead 31 brief, batch failures: post as is: the label guard's line; replaces line 8)
Reviewer: Approve 47ecc8ea085a943080e0b6907bbcfef3d9e05378

Round 6 (merge only, diff cdc76b74c..47ecc8ea0, plus the root-cause call, Opus): Approve, 0 Important (`product/screens/fo-3-booking/review-fo3v-part1b-5.md`, Round 6). Batch failures covered: 47546609955 and 47547228149, both shard 24, `check_pf5s2_billing_browser.ts` DW5. Reproduced at 47ecc8ea085a943080e0b6907bbcfef3d9e05378 with main merged in, on a fresh isolated copy: 40 presses exit 1, 80 presses 55/55. Root cause: the walk's Tab budget assumed a menu length, and the PR's Video link is required scope. Suites exit 0: billing 55/55, staff 93/93, help 30/30, fo3v video browser 35/35, pf6a frame 52/52. The commit after 47ecc8ea085a943080e0b6907bbcfef3d9e05378 is records only.

## Line 11
Lead: requeue once ci is green on the new head (the PR is already ready).

## Question for the tech lead
A new PF-6a frame row: a "Skip to main content" link as the first Tab stop, with the full-frame keyboard walks moved to start from it, so their budgets stop depending on menu length. Recommendation: yes, after 7 Dec.
