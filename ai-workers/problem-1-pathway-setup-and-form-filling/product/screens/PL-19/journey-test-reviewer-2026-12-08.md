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
