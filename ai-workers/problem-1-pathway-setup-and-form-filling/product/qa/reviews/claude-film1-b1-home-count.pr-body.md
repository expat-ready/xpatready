Title: qa: Film 1 gate line 12 HOME-COUNT (lane B1) — Home's "N of 7 done" is already correct; check_home_count.ts proves it at 0, 1 and 7 steps

No migration, no schema, no money or permission change. No shared contract changed. **No app code changed**: one new test file and this body. Does not touch any file of NAV-HOME-FIX (https://github.com/expat-ready/xpatready/pull/7525, still open), so it was branched from origin/main without waiting for that PR.

## For the founder (three lines)
1. Home's "Get your firm ready · N of 7 done" counts correctly. N is the number of set-up steps the firm has really finished. This was proven on main at 0, 1, every step up to 6, and 7 steps.
2. Nothing in the app needed fixing. This PR adds the missing check, so the count stays right.
3. The "1 of 7 done" seen on staging (QA-1373) is the true state of the Sample firm's stored set-up. Staging's data is a separate matter, handled in #7522, not a counting bug.

## Explainer
What: `prototype/studio/tests/check_home_count.ts` (new). It makes a fresh firm (its Owner and the front office's seed, the way sign-up leaves one). It then completes the 7 set-up steps one at a time and reads both the API (`GET /api/platform/me/firm-ready`) and Home in a browser at 390 and 1440 px. The expected number is the test's own count of the steps it completed, never the API's number.
Why: Film 1 gate line 12, "Home shows '1 of 7' correctly", had no work row and no PR (nothing-dropped audit https://github.com/expat-ready/xpatready/pull/7586, section B, line 12, 🟠 "No owner"). Lane B1 HOME-COUNT.
Where the count is drawn: `web/src/modules/platform/home/firm-ready.tsx` (`FIRM_READY_COPY.count`, `data-firm-ready-count`), from `api/src/platform/home/firm-ready.ts` (`FirmReadiness.forStaff`; each step is read from what is stored).
What could break: nothing; the change is a test file.

## Done when
`tests/check_home_count.ts` proves the count equals the firm's completed set-up steps out of 7 for a fresh firm, after 1 step and after all 7, and axe is clean at 390 and 1440 px. **32 passed, 0 failed, exit 0** on main 0cbb16e6ab in this cloud copy:
* HC1 fresh firm: API `0 of 7`, the seven steps in order, none done. Home at 390 and 1440 shows "0 of 7 done", seven items none done, bar 0%. Fail line: no item says Done.
* HC2 after 1 step (the Web form page's own route switches the enquiry form on): API `1 of 7`, only web-form done. Home at 390 and 1440 shows "1 of 7 done", web-form "Done" in words, bar 14%. Fail line: switched off again, the API goes back to 0 of 7; switched on again, 1.
* HC3 branding (Branding's routes: colour and logo), team (an open invitation), hours (Availability's route), retainer (an active template), import (a batch moved DRAFT → DRY_RUN_READY → RUNNING → COMPLETED, as the table's triggers allow), billing (a live ACTIVE subscription on the Team plan, the address saved, GST/HST recorded): each raises the API count by exactly one, 2 to 7. After 6 steps Home shows "6 of 7 done", billing the only one not done, the other six "Done" in words.
* HC4 after all 7: API `7 of 7`, every step done. Home no longer draws the list (IR-4: "gone once all my items are done"), and no "of 7" shows anywhere on Home, at 390 and 1440.
* HC5 axe (WCAG 2.0/2.1/2.2 A and AA tags) finds no serious or critical violation, and there is no sideways scroll, on Home at 390 and 1440 for HC1, HC2 and HC4 (12 lines). No page error in any browser page.

Command: `zsh studio/tools/isolated.sh homecount 4742 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_home_count.ts 4742 xr_studio_homecount` (never :4400; the test refuses it).

## Mutation
`Mutation: web-form step counts a switched-off form (firm-ready.ts read("web-form") without enabled: true) -> check_home_count.ts fails`: **27 passed, 5 failed, exit 5**. The failing lines: HC1 API, HC1 Home 390 and 1440 ("1 of 7 done" on a fresh firm), HC1 fail line (web-form "Done" at both widths), HC2 fail line (off again still counted). The rule was restored afterwards; `git status` shows only the new test.

## Failing-first
Not applicable: no fix. The count is right on main, so the new check passes on main and on the head (the lane's "already correct" branch). The mutation above shows the check can fail.

## Checks
* `check_home_count.ts` 32/0, exit 0 (main 0cbb16e6ab; origin/main moved to bd69df9f before the push, with no change under `api/src/platform/home/` or `web/src/modules/platform/home/`).
* `eslint tests/check_home_count.ts`: 0 problems.
* Two test errors were fixed before the green run, not product faults: (1) "Done" was matched on the item's whole text, where the next line's words run into it ("…formDoneEnquiries…"); it now reads the title line. (2) The billing step first took the first plan found, Solo, and a one-seat plan drops "Invite your team" by design (IR-4 break M2), so the firm read 6 of 6. It now takes the Team plan.
* Not walked on staging: this lane has no staging Owner sign-in (see demo-ready-2026-12-17.md). Staging's "1 of 7 done" for the Sample firm (QA-1373) is its stored set-up state, which this check proves is counted correctly.

## Question for the tech lead
At 7 of 7, Home hides the checklist by design (IR-4 concept: a start-up list, not a dashboard), so "7 of 7 done" is never shown. This check proves 7 of 7 on the API and proves the list is gone from Home. If Film 1 needs a "7 of 7" moment on screen, that is a product change for its own row (IR-4's ruling would need to change); it is not made here.

Duplicate check: on origin/main, `git grep -n "of 7 done"` under `prototype/studio/tests` finds only `check_ir4_firm_ready_browser.ts` (IR-4: 0 of 7 and 2 of 7, never 7 of 7, and axe at 375, not 390). No open PR names HOME-COUNT or gate line 12 (audit #7586 section B).

Cost: US$0, live AI off, no model call, no Stripe call.
