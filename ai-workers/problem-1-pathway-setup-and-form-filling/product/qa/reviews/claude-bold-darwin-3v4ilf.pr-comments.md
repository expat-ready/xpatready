# PR #7100 (qa explore CLOSE-BY-EVIDENCE-D): reviewer lines

Fresh reviewer (Opus, fresh context, diff f383b08e10..c543f4dad7 only), 14 Dec. 0 Important, 4 Nit, all left open and listed here (fixing them would change the reviewed head):
* N1: the #6886 closes (QA-529, 787, 788, 789, 818, 865, 1079) quote run figures that were recorded later, in #6989 (518f9cdf58, in main; runs at 211a5620be). The proof holds; the rows should name #6989.
* N2: check_pf21rs_browser.ts (QA-788) is still on run-suites.sh's QUARANTINE list (line 145) on f383b08e10. QA-788's close does not say so.
* N3: QA-864 and QA-1113 are labelled "still failing" but their notes say the fix is on main or likely fixed. "Open, not closed" would be the accurate label.
* N4: the report says four closes were observed here; three were (QA-347, QA-356, QA-1117).

The tech lead's answers (comment 7700335644): QA-864 stays open on its own row (see QA929-VIEWS-FOCUS); the next after-merge round measures QA-1113 and QA-868.

Round 1 (head c543f4dad703c39eaf6d9ffc6c5dd33b327bae24): Approve.

Round 2, after merging origin/main 2807c63cd4 (#7082 edited BUGS.md): fresh reviewer (Opus, diff 2807c63cd4..87d4f7c1f0 only). 0 Important; the same 4 Nits. It confirms the 14 rows are moved once each, none already closed on main, and the 58 other changed rows differ from main only by the Sweep D note.

Reviewer: Approve 87d4f7c1f0ef23f8d008c44ed38a21889d523af6
