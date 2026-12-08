# PL-19 journey test: reviewer, 8 Dec 2026 (head 67f96a4f69)

Isolated copy `rev_pl19` on :4497, Demo › Reset to the six, live AI off (US$0). Headless Chromium, so this is a scripted walk; no person walked it in a visible browser. Scripts: scratchpad `walk.cjs` and `fail.cjs`, plus the builder's `tests/check_pl19_numbers_browser.cjs` (10/10, run once; not run a second time to catch flakiness).

## Journeys
1. **Main (configuration author):** "How much blocks Visitor visa's release?" Overview → tab badge, step 5, Rules and checks tile → Review and release. Expected: one number. Got 7 / 7 / 7 / 7 on the card, but the list header on the same tab says "13 other errors (block submission)" (review finding 1).
2. **Empty draft (Outside Canada):** the badge, step 5, the tile and the card all say 1, and the list shows "Nothing to release yet". Consistent.
3. **Next step, as the author, the approver and the expert** (the builder's check, 18 links followed). None names the checklist page, and every link lands. The strip, though, marks step 2 Next and also says "After Official pages", with step 1's "Choose the checklist page" as the only full-colour link (finding 2).
4. **Keyboard:** Tab from the page to "Review and release 7 to fix" and press Enter: Review opens.
5. **Slow summary (2.5 s):** the card says "Counting draft changes; counting problems" and the badge is hidden until the count arrives. Fine.
6. **Failed summary (500):** the tile stays "…" and the card stays "counting problems", with no Try again beside them (finding 5).
7. **Screen sizes:** 400, 1024 and 1440 px, no sideways scroll. axe finds no A/AA violation on Review at 1024 px or on the Overview at 1440 px.

## Data underneath
For each of the six, `GET /combinations/:id/summary` `counts.blocking` equals the draft's errors other than `no_field_map`: 7, 1, 1, 1, 1, 1. To review's row: "7 problems to fix before release". Not covered by data: a draft that reads a withdrawn field (finding 3, from the code).

## Break it
Failing `/summary`, slowing `/summary`, and three people on the same six. No duplicates or writes are in scope; this PR is read-only.

## Score (0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | the four named places agree on all six |
| Next step obvious | ½ | the strip says "After Official pages" on the Next step (`pl19-1-overview@1440.png`) |
| Plain words | ½ | "13 other errors (block submission)" beside "7 problems block release" |
| Feedback and state | ½ | "counting problems" and "…" never end when the summary fails |
| Correct data | ½ | the withdrawn-field lines are left out of the count (`programs.ts:213` vs `studio.ts:490`) |
| Error recovery | ½ | no Retry beside the count |
| Accessibility and screen sizes | 1 | axe clean; 3 widths; keyboard |
| Speed | 1 | Overview 0.4–1.1 s |
| Visual quality | 1 | team look, tile and card unchanged in form |
| Trust and sources | 1 | Sample marks kept; no AI output here |
| **Total** | **7.5 / 10** | **Fail** (needs 8 and no 0) |

Most valuable fixes: review findings 1, 2, 3, then 5.
Not tested: a real screen reader, 200 % zoom, an intended user's unaided walk (D17/D20, the founder's).

## Round 2 (head 054cfaabf2), same day
My own worktree and copy `rev2_pl19` on :4497, Reset to the six, headless Chromium (scripted, not a visible browser). Scripts and screenshots: `/tmp/claude-0/s/797782446183/scratchpad/probe/` (`walk.cjs`, `card.cjs`, `m3.ts`, `shots/r2-*.png`). Builder's browser check 13/13 on my copy.
1. **Main (author, Visitor visa):** the badge, step 5, the tile and the card all say 7. Review's list header says "6 other problems block release · 7 forms to map · 1 warning", plus 1 box: 7. Fixed.
2. **Next step, three people:** the author sees "Next step · Forms: Map 7 forms". The approver and the expert see "Waiting for the configuration author: Map 7 forms · See it on Forms". The strip marks Forms next, has no "After …" on it, and step 1 is words with no link.
3. **Failed summary (500):** the strip shows "could not be loaded · Retry", the tile "count not loaded: Retry above" and the card "the problem count could not be loaded". The only console errors are the forced 500s.
4. **Screen sizes and accessibility:** no sideways scroll at 400, 1024 or 1440 px on Overview and Review. axe finds no A/AA violation on Review or Overview at 1024 px. Overview loaded with its count in 1.0 s.
5. **Data:** the B83 suite (183/183) shows the one count holds a withdrawn-field reader. With the fix removed, 5 checks fail.
6. **Break: Live, only "Who can be in this application" open.** From the engine (`m3.ts`) and the configured checkpoint's data: the header reads "Nothing to do" while the bar says "1 of 5 step to do" and the strip links "Confirm who can apply" (review round 2, finding 1).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | every place agrees on all six, the list too |
| Next step obvious | ½ | the Live state in journey 6 hides the open step |
| Plain words | 1 | the card's words on the list; "no page offers this yet" |
| Feedback and state | 1 | failed count is said, not "…" forever |
| Correct data | 1 | withdrawn-field reader counted (mutation-proved) |
| Error recovery | 1 | Retry on the strip; the tile points to it |
| Accessibility and screen sizes | 1 | axe clean, 3 widths |
| Speed | 1 | Overview 1.0 s |
| Visual quality | 1 | unchanged team look (`r2-overview@1440.png`) |
| Trust and sources | 1 | Sample marks kept; no AI output |
| **Total** | **9.5 / 10** | **Pass** |
Fix that raises it: review round 2 finding 1.

## Fresh reviewer (whole head 1fcde81ee2), same day
Own worktree and copy `rev3_pl19` on :4497, Reset to the six, headless Chromium at 1440 px (scripted). Builder's browser check 13/13, checklist suite 87/87 on my copy.
1. **Count, three people (Visitor visa):** the badge "7 to fix" (name "Review and release 7 to fix"), step 5 "7 problems block release", the tile "7 problems block release: see them", the card "7 draft changes; 7 problems block release · 7 forms to map", the list "6 other problems block release · 7 forms to map · 1 warning" + 1 box. To review: "7 problems to fix before release". The other five: 1. All match `counts.blocking`.
2. **Next step:** the author gets "Next step · Who can be in this application · Confirm who can apply", which lands on Forms `people:card` (Show and edit). The approver and the expert get "Waiting for the configuration author: Confirm who can apply (Not confirmed yet) · See it on Forms", which lands too. Step 1 reads "Choose the checklist page: no page offers this yet" (no link). No "No page matches", no "After …" on the Next step, no page errors.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | one number in every place, three people |
| Next step obvious | 1 | header and strip agree; the link lands |
| Plain words | ½ | "no problem blocks release · N forms to map" (review Nit 1); red "0 rules · 0 checks" (P3) |
| Feedback and state | 1 | unchanged since round 2 (failed count is said) |
| Correct data | 1 | API parity on 6 × 3 people; rule add/remove round trip |
| Error recovery | 1 | unchanged since round 2 |
| Accessibility and screen sizes | 1 | axe clean on Overview at 1440 px (builder's check, run by me) |
| Speed | 1 | catalogue cold 557 ms on 150 combinations |
| Visual quality | 1 | team look kept |
| Trust and sources | 1 | Sample marks kept; no AI output |
| **Total** | **9.5 / 10** | **Pass** |
Not tested: a real screen reader, 200 % zoom, an intended user's unaided walk (D17/D20).

## Fresh reviewer (whole head 644331f3b0), same day
Own copy `rev4_pl19` on :4438 (runtime range), Reset to the six, headless Chromium at 1440 and 1024 px (scripted). Builder's browser check 13/13, checklist suite 87/87 on my copy.
1. **Count on the six, author:** Visitor visa 7 in every place (badge, step 5, card, list 6 + 1 box, To review "7 problems to fix before release"). Express Entry stream 1 everywhere (the no-document-line box). The four empty drafts read 0 everywhere: no badge, step 5 "Not released yet", the tile "no rule or check problems", To review counts them in "4 combinations have nothing to release yet". No place shows 1 beside a 0.
2. **Empty draft on Review and release (Spouse, Study permit, LMIA inside Canada, High-wage):** the card says "0 draft changes; no problem blocks release"; the list header says "1 warning (shown and recorded)" right above a red **error** row "Nothing to release yet …"; Submit is disabled with "Fix the problems first", and the submit API answers 400 "Fix 1 problem before submitting: Nothing to release yet" (review finding 1). Shot (not committed): `/tmp/claude-0/s/797782446183/scratchpad/empty-review-568b48.png`.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | the count agrees in all five places on the six |
| Next step obvious | 1 | "Confirm who can apply" on all six for the author; header and strip agree; no page error |
| Plain words | ½ | "no problem blocks release" beside an error row and "Fix the problems first" (finding 1) |
| Feedback and state | ½ | list header counts 1 warning above 2 rows, one an error (finding 1) |
| Correct data | 1 | API parity 87/87; server and rows read the same lists |
| Error recovery | 1 | unchanged (failed count said, with Retry) |
| Accessibility and screen sizes | 1 | axe clean on the empty Review at 1024 px; no sideways scroll |
| Speed | 1 | catalogue cold 867 ms on 150 combinations |
| Visual quality | 1 | team look kept |
| Trust and sources | 1 | Sample marks kept; no AI output |
| **Total** | **9 / 10** | **Pass** (finding 1 still blocks the review) |

## Fresh reviewer (whole head f214cdf0f5), same day
Own copy `rev5_pl19` on :4436 (runtime range), Reset to the six, headless Chromium at 1440 and 1024 px (scripted). Builder's browser check 14/14, checklist suite 87/87 on my copy.
1. **Count on the six, author:** 7, 0, 0, 1, 0, 0 in badge, step 5, tile, card and list (with boxes); To review's row "7 problems to fix before release" for Visitor visa.
2. **Empty draft (Study permit, Outside Canada) on Review and release:** card "0 draft changes; nothing to release yet"; warn box "This combination cannot be released yet" with Find forms; list header "1 warning" above the one warning row only; no "The draft passes validation"; axe clean, no sideways scroll at 1440 and 1024 px; no console or page error.
3. **Keyboard:** Tab reaches the box's Find forms; Enter opens the Forms tab, whose button reads "Find again" and is not focused (review Nit 1).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | one count in all five places on the six |
| Next step obvious | 1 | box says why and offers Find forms; header "Confirm who can apply" |
| Plain words | ½ | "Find forms" lands on "Find again" (Nit 1); fresh-1fcde81 Nit 1 stands |
| Feedback and state | 1 | list header counts only the rows under it |
| Correct data | 1 | API parity 87/87; submit API refuses with the same line |
| Error recovery | 1 | unchanged (failed count said, with Retry) |
| Accessibility and screen sizes | 1 | axe clean at 1440 and 1024 px; keyboard path works |
| Speed | 1 | no wait over 1 s on the walk |
| Visual quality | 1 | box matches the no-form-line and no-document-line boxes |
| Trust and sources | 1 | Sample marks kept; no AI output |
| **Total** | **9.5 / 10** | **Pass** |
Not tested: a real screen reader, 200 % zoom, an intended user's unaided walk (D17/D20).
