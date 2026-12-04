# PF-22s part 5: break report (Views menu and More filters), PR #4880

Breaker: a helper context, not the builder. Reviewed head `4909b516` (branch `claude/gracious-noether-78cotd`), own copy `brk_pf22s` on :4542 (`PLATFORM_IDENTITY=local`), seeded like `tests/check_pf22s_views_browser.ts`: firm setting `EVERYONE_SEES_ALL` true, `agent/prospect:view.all` taken off CASE_OFFICER, so the Case Officer (user-O) is a `view.own` viewer. Data: O owns prospects AnaO and BenO (source Phone call) and lead EveO; the Case Manager (user-T) owns CleoT and DanT, source "Walk-in secret". The Owner (user-R) shared "Walk-ins" (Pipeline, source Walk-in secret) and "Walk-in leads" (Leads, All open + Walk-in secret). For O both come back `empty: true`. Playwright scripts and screenshots are in the breaker's scratchpad, not committed.

**Note on the build.** Partway through the run the branch moved to `3dca9797` ("review r1"), and the shared `web/dist` this copy serves was rebuilt from a working tree that was still being edited. That build has r1's Leads change but not its Board change (the bundle has the line "None of the prospects you may see match this view" only once). B1 was reproduced on 4909b516; r1 adds code for it, but I could not test that at runtime. M1 to M3 are unchanged in r1's code and were re-run on the newer build.

## Findings

**B1 (Blocker): on the Board, a view that is empty for the viewer shows every card.** Lead's rule: an `empty: true` view shows "None of the … you may see match this view" and never the whole list (challenge M3).
Steps: O on `/front-office/pipeline` (Board) › Views › "Walk-ins".
Expected: "None of the prospects you may see match this view."
Actual: the address becomes `?saved=<id>`. The notices say "No lead you can see has the source “Walk-in secret”, so the view shows nothing for you", yet the Board shows AnaO and BenO under Engaged. The page contradicts itself.
Evidence: `pipeline-page.tsx` BoardView at 4909b516 (`useBoard(src.sources, src.ready)`, no `useSavedList`). r1 (`3dca9797`, pipeline-page.tsx:54-55, 71) adds the check; I did not verify it at runtime (see the note on the build).

**M1 (Major): while the saved views load, or when they fail to load, an empty view shows the viewer's whole list.**
Steps: (a) O opens `…/pipeline?view=list&saved=<Walk-ins>` (also `…/leads?view=all&saved=<Walk-in leads>`) by a link or a reload, with GET /platform/saved-views delayed 4 s. (b) The same addresses with that GET answering 500.
Expected: no rows until the view is known. If the views cannot be read, say so and do not show the list as if the view were applied.
Actual: (a) `GET /front-office/prospects?type=INDIVIDUAL` (unfiltered) is sent at once, and AnaO, BenO (on Leads, EveO) are drawn until the views arrive; then "None of…" replaces them. (b) The whole list stays, the Views button says only "▾ Views", and no notice appears outside the closed menu. The "That saved view is not available" notice needs `views.isSuccess`.
Evidence: `hooks.ts:35`: `nothing` is false while `view` is undefined, and `useSavedList` gives no "views pending" signal. leads-page.tsx:61 and pipeline-page.tsx:140 (and r1's Board) gate only on `!saved.nothing`. views-menu.tsx:169 needs `views.isSuccess`.

**M2 (Major): a cf word the screen accepts makes the list answer 422, and every row disappears.** The concept's frame L: a bad cf part says "This filter could not be used", names it, and applies the other filters. `cfProblem` checks less than the server does (filter.ts:45-73).
Steps and actual results, on R's List. Each of these passes the client check, is sent, and the list fails with 422 plus Try again (Try again fails again). No "Remove it" is offered, and no other filter is applied:
* `cf.budget=1..2&cf.budget=3..4`: "One range for Budget". NUMBER and DATE take one value.
* `cf.vip=true&cf.vip=false`: CHECKBOX takes one value.
* `cf.notes=a&cf.notes=b`, `cf.notes=%20%20%20`, and a `cf.notes` of 250 characters: "Type 1 to 200 characters…". The 250-character case can be reached without editing the address: More filters › Notes accepts 500 characters (more-filters.tsx:73 `maxLength={500}`, and cfProblem has no rule for text types). Apply → the 422.
* `cf.budget=99999999999999999999999999999999999999`: "Type a number…". NUM accepts any number of digits.

Expected: each of these is held back as "This filter could not be used", with the rest applied, or refused at Apply in the dialog.
Evidence: contract.ts:63-76 (no rule on the count of values and none on text length or blank text).

**M3 (Major): on Leads, parts of a view are silently not applied for some viewers, and rows that do not match the view are shown under its name.** Lead's rule: dropped parts are named.
Steps: R shares a Leads view "Unassigned shared" `{view: unassigned}` and another, "Rep T's open" `{view: all, owner: <Case Manager>}`. O applies each one.
Expected: the part O cannot use is named ("1 filter part no longer applies …"), or the view shows none of O's leads.
Actual: "Unassigned shared" shows O's Mine chip (EveO); O has no Unassigned chip, so leads-page.tsx:40 falls back to `chips[0]`. "Rep T's open" sends `/front-office/leads?view=all` without `owner`, because leads-page.tsx:49 keeps `owner` only when it is one of O's owner choices. It shows EveO, who is O's lead, under a view that says the owner is the Case Manager; the API with `owner=<T>` answers `[]`. In both cases the chip shows the view as applied and unchanged: no "Changed" mark and no dropped-part line. Nothing O may not see is shown; the problem is that the view is wrong.

**m1 (Minor): Replace view can save an empty filter.** In the Changed bar, after every filter is cleared, "Replace view" stays enabled, and the view is stored as `filter: {}` (checked: the server answers `{}`). The row action "Replace with current filters" and "Save current filters" are disabled in the same state. views-menu.tsx:155 compared with :107 and :135.

**m2 (Minor): Save lists a cf part the page has already refused, then fails.** With `cf.budget=abc` in the address, the page says "This filter could not be used". The Save panel still lists "Budget is abc" under Filters saved, and Save answers "The filter cannot be saved: cf.budget: The value no longer fits…". `current` (views-menu.tsx:48) holds every cf word, including refused ones.

**m3 (Minor): finding views and telling same-name views apart.** (a) Searching "istanbul" finds none of 12 views named "… İstanbul", because `toLowerCase()` turns İ into i plus a combining dot (views-menu.tsx:90-91). (b) One owner may keep "Dbl", " Dbl ", "dbl", "a​b" (with a hidden zero-width space) and "‮evil" (a right-to-left override, which reverses the text that follows). Same-owner rows all say "Yours" and have the same aria-label "Actions for the view Dbl", so a keyboard or screen-reader user cannot tell them apart. The name rule is on main; the screen gives no way to tell the rows apart.

**Fixed in r1, verified:** Leads showed "Clear owner and dates" when the only filter was a cf word, and clicking it did nothing. At `3dca9797` the button is gone in that case (leads-page.tsx:104).

## What held
* Wrong roles (API): O PATCH or DELETE of a shared view → 403. T (no share key) PATCH or DELETE of a shared view → 403. O PATCH or DELETE of R's personal view → 404. O POST `shared: true` → 403. O taking back a shared view (`shared: false`) → 403. R's personal view in O's `?saved=` → "That saved view is not available", with the address filters applied. A deleted view in `?saved=` gives the same notice.
* Stale saves: a stale DELETE → 409. In the UI, Replace on an outdated copy → "Changed since you opened it … Reload" (`STALE_VERSION`). Rename followed at once by Replace, and Enter pressed twice in Rename, both gave one clean change with no false 409.
* Double-clicking Save view makes one view (the same request id). Names: `<img onerror>` is shown as text. Arabic and Japanese names save and show. 80 characters save; 81 → 422, said at the field.
* Board › List: a view with a stage opens the List with "Opened in the List … stage" and "Back to the Board". The Board tab then drops the view and keeps the sources. Leads chips keep `saved=` and cf words and show "Changed". Discard returns to the view, and "None of the leads…" shows again.
* Keyboard: ↓ on Views opens the menu and focuses its first item; ↑ and ↓ cycle through the rows and ⋯; Tab reaches the actions. Escape from the find box, from Rename and from Delete returns focus to Views. Rename focuses its field.
* With 100+ views the GET takes 204 ms (R) and 79 ms (O); the find box appears from 10 views. At 1024 px, 512 px (200 % zoom of 1024) and 375 px there is no sideways scroll, and the menu stays 340 px wide inside the window.

## Verdict
**Changes.** B1 (Block level on the reviewed head) has a fix in r1 that I have not verified at runtime. M1 to M3 still break the Lead's rules: "never the whole list" (M1), "this filter could not be used, the rest applied" (M2), and "dropped parts are named" (M3).
