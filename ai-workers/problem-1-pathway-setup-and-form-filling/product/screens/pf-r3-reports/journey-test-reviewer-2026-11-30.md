# PF-R3 Reports page: journey test, fresh reviewer (round 3)

Reviewer role (skill journey-test). PR #3864, whole head `c209a4407695742a1090fb66040ab8540e9c203a`, 30 Nov 2026. A fresh context with no earlier round on this PR.

Copy: isolated copy `rv3` on :4741, `AI_LIVE=off PLATFORM_IDENTITY=local`, started and stopped in the same command each time; :4400 never used. Screenshots are at deviceScaleFactor 1, in the session scratchpad (not committed).

## Journeys (concept-draft r2, BR-1 to BR-8)
1. **Main path.** Owner: "how is the firm doing this month".
   - Steps: Home, then Reports. Owner dashboard, November 2026, per-currency money.
   - Expected: figures equal the records. Held: J-79 W1-W4 compare the screen with the database and the API.
2. **Alternate.** Owner: "what one colleague did".
   - Steps: pick a Person.
   - Expected: "<Name>'s work" over that person's own figures. Held. An upper-case id in the address now selects the same person (R2-M1, fixed).
3. **Export.** Owner: "send the ageing to the accountant".
   - Steps: Billing / Finance dashboard, then Export CSV.
   - Expected: file downloaded, "recorded in the activity log", one audit line. Held: the file's rows are the API's rows (J-79 W6).
4. **Empty.**
   - Steps: Corporate, or a person with no work.
   - Expected: per-metric words ("No payments in this period"). Held.
5. **Error, bad input.**
   - Steps: From after To, `?from=2026-13-01`, `?to=2026-11-32`.
   - Expected: a field message, or a fall-back to the month; never a crash. Held (R2-M2, fixed).
6. **Error, export connection fails.**
   - Steps: press Export CSV while the network drops.
   - Expected: "Not exported … Try again".
   - **Did not hold:** nothing shows, and "Failed to fetch" is an uncaught page error (`reports-page.tsx:117-121`).
7. **Wrong role.**
   - Steps: the Case Officer opens `?person=<colleague, upper case>`, then POSTs export with a forged `scope`.
   - Expected: "You", no staffId sent; 403 `MISSING_PERMISSION`, no line. Held. Without a token: 401.
8. **Recovery.**
   - Steps: reload with filters; double press on Export.
   - Expected: filters kept; one export per press. Held (the check and the breaker's round 3).
9. **Screen boundary.**
   - Steps: Home to Reports, and back by the breadcrumb.
   - Held. There is no drill link: no figure carries one yet (BR-8).

## Replayed as automated checks
- `check_pfr3_reports_browser.ts`: 41/41 on three fresh runs. No flake.
  - axe finds 0 serious at 375, 1024 and 1440, with no sideways scroll.
  - Keyboard: the arrow keys change a filter, and Tab reaches Export CSV.
  - LCP 388 ms.
- `j_79.ts`: 12/12.
- My walk:
  - every (i) at 375, 512 (200 %), 1024 and 1440: 0 px of sideways scroll in every case;
  - the "Not counted yet" words cover their own button at every width (`reports-page.tsx:30`, the same cause as the breaker's r3-m3).

## Data underneath
- **Export audit line:** one `report.exported` line per export, holding the metric, filters, scope and rows, and no figures. It is written before the file (`routes.ts:91-96`).
- **Refusals:** WITHHELD, UNAVAILABLE, a missing key and NOTHING_TO_EXPORT each write no line.
- **Person filter:** `people` is answered only for view.all. An outside staff id answers 422 `NOTHING_TO_EXPORT`, and an upper-case staff id gives the same reading as the lower-case one.

## Break it (15 min)
- **Major: a dropped export connection is silent** (journey 6). It is Important 1 in the round-3 review.
- **Minor: the "Not counted yet" words cover their trigger.**
- Duplicates, odd addresses and wrong-role URLs are covered by the breaker's round 3 and held.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J-79 12/12; export file equals the API |
| Next step obvious | 1 | Export CSV on each OK table; Retry on an unavailable figure |
| Plain words | 1 | per-metric empty words; the refusal names the permission |
| Feedback and state | ½ | busy and blocked states held; no feedback when the export connection fails |
| Correct data | 1 | screen = DB = API (J-79 W2-W4, W6) |
| Error recovery | ½ | dates and Retry recover; a dropped export gives no "try again" |
| Accessibility and screen sizes | 1 | axe 0 serious at 3 widths; 200 % clean; keyboard-complete |
| Speed | 1 | LCP 388 ms; one query per view |
| Visual quality | 1 | calm team look; the tip overlap is small (Nit) |
| Trust and sources | 1 | "What this counts" equals the answer's source; scope badge per card |

**8.5/10, pass (no 0).**

To raise it, most valuable first:
1. Catch the rejected `fetch` in `exportNow` and show "The export did not work. Try again." (raises "Feedback and state" and "Error recovery").
2. Open the tip words below the trigger's row.

## Not tested
- A real screen reader.
- An intended user's unaided walk: D17 and D20 stay with the founder.
- The walk video: no ffmpeg.
