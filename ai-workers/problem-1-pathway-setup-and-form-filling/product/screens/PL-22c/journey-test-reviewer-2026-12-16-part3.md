# PL-22c part 3 (front-office/ and front-door/ sweep): journey test (reviewer), 16 Dec 2026

Head `193eb3761fa545ec1af13f1ee2a4a78cf1fca779`. Isolated copy `rvpl22c3` on :4478 (fresh database for each suite), live AI off,
US$0. The diff changes only corners (6 → 8 px) and two checkbox colour fallbacks that never applied. The journeys therefore check
that the front-office and public screens still read and work the same. I walked them in a scripted headless Chrome
(`acceptance/lib/launch-options.cjs`). No intended user walked them.

## Journeys (persona · goal · result)
1. **Case manager or officer, Sales:** takes an unassigned lead, filters by source, assigns an owner (fo4 47/47). Held. Leads
   list at 1440: the "4 unassigned" badge and the source filter have even 8 px corners.
2. **Visitor books a consultation:** picks a type and a time, fills in their details, ticks consent, books. Slot-taken and
   time-zone recovery included (fo3w 67/67). Held. At 375 the radio and checkbox are blue, as before.
3. **Officer adds a lead who is already on file:** the duplicate hint offers "Use this person" or "Add as new"; the merge page
   (fo9s 32/32). Held at 375 and 1440.
4. **Officer runs a conflict check and confirms it** (fo13s 41/41). Held. The result pill's focus ring follows the 8 px corner.
5. **Officer assesses a prospect and shares a client copy** (fo15s 56/56). Held. The preview and disclaimer have 8 px corners.
6. **Admin exports person and firm data** from the export menu (pf11s 32/32). Held.
7. **Officer sends a retainer, and the firm signs** (fo5s 66/66). Held. The firm consent checkbox still checks and enables Sign.
8. **Client signs, or declines, on the public signing page** (fo6cs 86/86). Held at 375, 1024 and 1440.
9. **Visitor reads front-door coverage** (ir14 55/55). Held.
10. **Break it:** in the token guard (20/0), a planted `rounded-md` in front-office/ fails it, and so does a planted `#123456` in
    front-door/ or beside the embed, and so does one more hex in `form-embed.js`. In dark theme, checked boxes take a 22 % tint
    (pre-existing, review.md finding 3). Minor.

## Data underneath
The diff changes no API, schema or data. The suites check their own records: one lead per send, one assessment, one retainer
version, the audit lines and role refusals.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–9 held (504 checks green) |
| Next step obvious | 1 | No words or layout changed; prospect page shot 1440 |
| Plain words | 1 | No word changed |
| Feedback and state | 1 | Badges, pills, hint and the signing steps all render |
| Correct data | 1 | The suites' database checks pass |
| Error recovery | 1 | Slot taken, 409 conflict on a duplicate, and an expired signing link all recover |
| Accessibility and screen sizes | 1 | axe 0 and no sideways scroll at 375/1024/1440 across the suites |
| Speed | ½ | Not measured against the STANDARDS §9 LCP budget |
| Visual quality | 1 | Even 8 px corners; no clipping at 375 |
| Trust and sources | 1 | Sample banner and the "Test signing page" label are unchanged |

**9.5/10, pass (8 or more, no 0).** To raise it, measure LCP on the leads list and the public signing page.

Not tested: 390 px exactly (the suites take 375, which is narrower), dark-theme axe, a real screen reader, and an intended user's
unaided walk (D17 and D20 stay with the founder).
