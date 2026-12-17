# Fresh review: claude/film1-b1-home-count (Film 1 gate line 12, lane B1 HOME-COUNT)

Reviewer: a fresh session that did not build this branch. Head reviewed: 856bb61fbb9fee59c568c7bbe2bd072ffd1203d4 (one commit on origin/main 0cbb16e6ab).

**Verdict: Approve.** No app code changes. The count is right on main, and the new check proves it with an oracle that is independent of the API (circular checks avoided). Its Done-when is met. I found no blocking findings, only nits.

## What I read
- `prototype/studio/api/src/platform/home/firm-ready.ts`. `FirmReadiness.forStaff` takes the seven items the person may do. It drops "team" only on a one-seat plan. Each item's `done` is read from stored rows: branding needs both a logo and a colour, team needs a second active staff member or an open invitation, hours needs a set with windows saved through Availability's audited routes, web-form needs `enabled: true`, retainer needs an active RETAINER template, import needs a finished run that did not fail, and billing needs an ACTIVE live subscription, a saved address and the tax numbers when they are asked. The answer is `done` = items done and `total` = items shown. There is no hard-coded 7 and no stored flag.
- `prototype/studio/web/src/modules/platform/home/firm-ready.tsx`. Home recounts locally: it keeps only the keys it knows, then renders `done of items.length` (`FIRM_READY_COPY.count`, `data-firm-ready-count`). The bar width is `round(done/total*100)%`. Done is shown in words and an icon. The section returns null when every item is done (IR-4 design). The count logic is correct.

## What I ran
On an isolated copy (port 4743, db xr_studio_hcreview, AI_LIVE=off, PLATFORM_IDENTITY=local; never :4400):
`zsh tools/isolated.sh hcreview 4743 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local && npx tsx tests/check_home_count.ts 4743 xr_studio_hcreview; zsh tools/isolated.sh hcreview 4743 stop`
Result: **32/32 passed, exit 0**. The copy was stopped afterwards ("stopped hcreview (database and files removed)") and nothing is listening on 4743.
- HC1: the API returns 0/7. Home at 390 and 1440 shows "0 of 7 done", seven items, none Done, bar 0%.
- HC2: the web form was switched on through its own route. The API returns 1/7, only web-form done. Home at both widths shows "1 of 7 done", web-form Done in words, bar 14%. Off again gives 0/7; on again gives 1/7.
- HC3: each further step raises the API count by exactly 1, up to 7. Home after 6 steps shows "6 of 7 done", bar 86%, with billing the only step not done.
- HC4: the API returns 7/7. Home at 390 and 1440 shows no list and no "of 7".
- HC5: axe (WCAG 2.0/2.1/2.2 A/AA) finds no serious or critical violation and there is no sideways scroll at 390 and 1440 for HC1, HC2 and HC4. No page errors.

## Is the test a real oracle?
Yes. `completed` counts only the actions the test itself performed and checked (HTTP 200 or a created row). The API's `done` and Home's text are both compared against it, and against literal strings ("1 of 7 done"). It does not compare the API with itself. It also checks which item is done, not only the count. The HC2 off/on lines show the count follows the stored state.

## Claims in the PR body checked
- The render site is `FIRM_READY_COPY.count` / `data-firm-ready-count` from `FirmReadiness.forStaff`. True.
- Audit #7586 section B line 12 reads "Home shows "1 of 7" correctly | No work row and no PR name it … | No owner | 🟠". True: I checked the PR's patch.
- No file overlap with NAV-HOME-FIX #7525. True: its 22 files do not include this test or the home code.
- origin/main is now bd69df9f with no change under `api/src/platform/home/` or `web/src/modules/platform/home/` since 0cbb16e6. True.
- `check_ir4_firm_ready_browser.ts` asserts "0 of 7" and "2 of 7" only, with axe at 375 and 1440. True. Its header comment line 11 still says "1 of 7 done" where the assertion says 2 of 7. That stale comment predates this PR and is not this PR's to fix.
- #7522 (staging people/data) and #7525 are open PRs. True.
- 32 passed, 0 failed. Reproduced.
- The mutation (web-form read without `enabled: true` gives 27/5). I did not re-run it, because the brief says not to change product code. It is consistent with the code: sign-up's seed leaves a switched-off form, so dropping the filter makes a fresh firm count 1/7.

## Findings (none blocking)
1. **Nit (test). HC4 could pass on a load error.** If `/platform/me/firm-ready` failed, Home would show the "Could not load your checklist." notice. That notice has no count and no "of 7", so HC4's Home lines would still pass. The risk is low, because the API answered 7/7 a moment earlier and the page-error line is green. A follow-up could assert that the `loadFailed` text is absent at 7/7.
2. **Nit (test scope).** Four of the seven steps (team invitation, retainer template, import batch, billing subscription/address/tax) are written straight to the database, not through their pages' routes. This is acceptable: the reader under test is the stored-state check, and those routes would need e-mail, upload, an import engine or Stripe. The PR body says plainly that the rows are written "as [the page] stores one".
3. **Nit (PR wording).** "proven … at 0, 1, every step up to 6, and 7": every intermediate step is proven on the API. Home itself is drawn in the browser only at 0, 1, 6 and 7. HC3 lines say this correctly, but the founder's line 1 slightly overstates it.
4. **Info (gap by design).** At 7 of 7, Home hides the list (IR-4: "gone once all my items are done"), so "7 of 7 done" is never on screen. The test proves 7/7 on the API and that the list is gone. The PR rightly raises this as a "Question for the tech lead" and does not change IR-4. Gate line 12 asks only for "1 of 7", which HC2 proves at both widths.
5. **Info (scope).** Only the Owner is covered. Other roles see fewer items, so their total is not 7. The IR-4 check already covers a Case Officer, and the lane's Done-when names "the firm's … out of 7", which is the Owner's view.

Cost: US$0, live AI off, no model or Stripe call.
