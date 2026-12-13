# Journey test: QA-1110 and QA-1123 type sizes (reviewer, 13 Dec 2026)

Head `10286132efefbdd326eca1fcea8fbb43937e9801`. Isolated copy `rv_type` on :4490 (`AI_LIVE=off`, local identity, configured sample via POST /api/demo/load as user-A), stopped and removed afterwards. Headless Playwright (studio `node_modules/playwright`, `launchOptions({headless:true})`). I did not use a visible browser pane; the journeys are read-and-scan walks.

## Journeys
1. **Case officer (user-O) reads a case.** Goal: "see where Priya Raman's family case stands." Cases › SAMPLE-VV-FAMILY-1: Overview, People, Documents, Forms, Review, Submission and fees, Steps, Notes. Held at 375 and 1440: h1 24 px (two clean lines at 375), chips 12 px, secondary lines 14 px. No sideways scroll. Tables scroll inside their own box. 0 page errors.
2. **Configuration author (user-A) scans Content and Programs.** /content and /programs. Held. Path lines keep their intended ellipsis. Filter chips wrap cleanly at 375.
3. **Owner (user-R) opens their profile and terms.** /account and /platform/terms. Held. The h1 is 24 px, no overflow.
4. **Signed-out visitor reads /trust.** Held. The 11 px chips are now 12 px with no overlap.
5. **Break it.** I fed hostile class strings to the check, not the app. It passes `text-[1.5vw]`, `text-[10pt]`, `text-[50%]`, `text-[calc(…)]`, `text-[clamp(…)]`, `text-[larger]`, `text-(length:--x)`, JSX `fontSize={11}`, `@apply text-xl`, `font: 13px …`, and an `@theme --text-xs` override. Tailwind 4.3.1 emits a font-size for every one of the class forms. These are review.md findings 1 and 2.

## Data underneath
No data path changed. The web diff is 357 class-only line pairs (review.md), so there is nothing to read back.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–4 complete at both widths |
| Next step obvious | 1 | Unchanged. Headings and buttons are where they were (builder's before/after shots) |
| Plain words | 1 | No text changed (diff proof) |
| Feedback and state | ½ | Chips and "✓ Saved" lines are readable at 12/14 px. I did not exercise a save |
| Correct data | 1 | Class-only diff; no data path |
| Error recovery | ½ | Not exercised (no behaviour change); reload and back not walked |
| Accessibility and screen sizes | 1 | axe WCAG 2.2 A/AA 0 on 5 pages; no sideways scroll at 375 and 1440 |
| Speed | ½ | Pages reach networkidle in 0.7–1.0 s. The case page takes 2.8 s (networkidle; LCP not measured), which this change cannot cause |
| Visual quality | 1 | Computed sizes 12/14/16/18/24 only; no clipped or overlapping text |
| Trust and sources | 1 | The Sample data banner shows on every page |

**8.5 / 10, pass (no 0).** To raise it: walk a save and a reload on the case page at 375. Measure LCP with `JOURNEY_STRICT=1`.

## Not tested
1024 px at 200 % zoom. A real screen reader. The /sign/<token> page (it needs a real Send). An intended user's unaided walk (D17 and D20 stay with the founder).
