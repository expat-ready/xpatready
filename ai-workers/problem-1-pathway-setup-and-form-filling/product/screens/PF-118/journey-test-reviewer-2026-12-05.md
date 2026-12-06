# Journey test (reviewer): PF-118 part 3, our console's Analytics page (R1.118)

Commit `b1586ab40ff682b37dd6c2fa3dd607c3cc2491b4`. Isolated copies on 4493 and 4494 (never :4400), live AI off, US$0.
Review: `review.md` beside this file.

## Journeys (persona: our Platform Owner unless named)
1. Main: sign in on the console card, open Analytics from the menu, read this month vs last month with "Numbers as of". Held (j_118 W1-W2).
2. Alternate: Usage tab, a ranked plain table; reload keeps the tab; Back from Firms returns. Held (W3, W6).
3. Empty: before the first night: "No numbers yet", no Download; the CSV refused 409 in words. Held (B0, W1).
4. Download: Download CSV saves `business-numbers-<night>.csv`, counts only, says it is recorded. Held (B3, W4), but the audit row
   does not name the file (review I1).
5. Wrong role: Admin, Support, Billing operations: no menu link, no-key words by URL, API 403 in words, no audit line; a firm's token
   refused. Held (B4, W5).
6. Recovery and abuse: HEAD on the CSV → 405, no line; query parameters on the read ignored (fixed in code, no filters). Held.
7. Keyboard only: Tab to tabs, arrows switch, Shift+Tab to Download, Enter downloads. Held (B6, W6).
8. Screen sizes: 400, 512 (1024 at 200 %), 1024, 1440 px: no sideways scroll; axe-core WCAG 2.2 A/AA 0 at 1024 and 1440. Held.
9. Boundary: Demo badge on our firms list (B5); next step, Integrations from the menu (W7). Held.

## Runs
* `check_pf118_business_browser.ts` 18/18 (`JOURNEY_STRICT=1`); `journeys/j_118.ts` 16/16 on a fresh copy (`JOURNEY_STRICT=1`).
  On a reused copy j_118 gives 14/16 (its data assumes a fresh copy, as its header says): not a product fault.

## Data underneath
Snapshot values shown equal the rows (B1, W2). One `cross_tenant.access` row per download, actor `ourstaff:<id>`, `OUR_STAFF`, no
firm; detail `{route, scope, method}`: who and when yes, which file no (I1). The CSV holds no person and no money figure.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | W1-W4 |
| Next step obvious | 1 | Download beside the heading; W7 |
| Plain words | ½ | Usage shows feature codes; CSV uses metric codes (N1); tooltip codes (N2) |
| Feedback and state | 1 | loading, retry, download said in a live region |
| Correct data | 1 | page = snapshot; one audit row per download |
| Error recovery | 1 | 409/403 in words; session end mid-download saves nothing |
| Accessibility and screen sizes | 1 | axe 0; 400 px and 200 % no sideways scroll; keyboard path |
| Speed | 1 | strict mode, no LCP/CLS breach |
| Visual quality | 1 | console frame, clean tables (screenshots at 1440 and 400) |
| Trust and sources | ½ | "Numbers as of" shown; audit trail does not say which file (I1) |

**9/10, pass** (no 0). To raise: record the file in the audit line (I1); plain labels in the CSV and Usage (N1, Questions).

## Not tested
A real screen reader; an intended user's unaided walk (D17/D20 with the founder); browsers other than Chromium.
