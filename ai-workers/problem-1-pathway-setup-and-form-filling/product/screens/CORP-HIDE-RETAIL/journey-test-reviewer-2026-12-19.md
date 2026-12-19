# CORP-HIDE-RETAIL journey test, reviewer role, 19 Dec 2026 (R1.80, founder decision P-1121)

Commit a6b5472c9afb342e34b5885aa83311df0c8495cb. Isolated copy `rev_corphide` on :4462 (PLATFORM_IDENTITY=local, AI_LIVE=off), Sample firms only, stopped and dropped at the end. US$0.
I walked it with Playwright in Chromium using the repository's launch rule (headless: this cloud session has no visible screen), clicking and typing only and reading what the page shows. The database was read underneath. Screenshots are in my session's scratchpad (not committed): Advanced on and off at 1440 px, at 1024 px and at 1024 px with 200 % zoom, the refusal at 1440 px, and Sales / Intake's Pipeline off and on.

## Journeys
| # | Who, goal | Steps | Expected | Result |
|---|---|---|---|---|
| J1 main | Owner: "we only serve people and families, hide corporate" | Settings › Advanced, Tab to "We also work for employers", Space | Switch reads Off, a toast, the Corporate menu goes without a reload, one audit line | Held. Switch Off in 94 ms. Toast "We also work for employers: turned off". Employers link 2 → 0 with no reload. Focus stays on the switch. One audit line: `staff:<id>`, from true to false. |
| J2 sizes | Owner at 1024 px, and at 200 % zoom | Open Advanced | Readable, nothing scrolls sideways | Held at both. |
| J3 alternate | Sales / Intake (no `agent/case:show`) | Pipeline with the switch off, then on | Corporate switch hidden when off, shown when on (as on main) | Held: 0, then 1. This is the PR's deviation. No test of its own covers it (review Important 2). |
| J4 wrong role | Case Officer | Advanced, the corporate row | Read-only with "Only an Owner or Admin can change this." | Held. API PUT gives 403 (the row's test, H4). |
| J5 error | Owner, with a company client on file | Click the switch | Refused at the row, in words, still On | Held: "Your firm has 1 company client on file. Corporate items stay shown while any is on file, so nothing that exists is hidden." role=alert, state On. |
| J6 break | Owner | `{on:"no"}`, an extra field, two PUTs at once | 422 for bad bodies, one change and one line | Held: 422 INVALID_BODY twice. Two at once give 200/false and 200/true, with 1 audit line. |
| J7 recovery | Owner with off and an old address | `/front-office/pipeline?type=CORPORATE`, `/platform/reports?clientType=CORPORATE` | Hidden choice ignored | Not held. The Corporate board opens with no switch back. Reports keeps the hidden client type (review Nit 3). |
| J8 boundary | After off, a corporate record arrives (stale Engage panel or API) | The breaker's report beside this file, and code read | It shows again, or it is refused | Not held. The record is created and stays hidden. The employer routes answer 404 (review Important 1). |

## Automated checks
* The row's test `check_corp_hide_retail.ts`: 21/21. CORP-NAV: 44/44. CORP-FILTERS: 46/46.
* axe (WCAG 2.2 A/AA, `main`): 0 serious or critical issues on Advanced on, off and refused.
* The only console error in my walk is the browser's own "409 (Conflict)" resource line for the deliberate refusal, which is the same pattern as the other Advanced switches. Under JOURNEY_STRICT=1 it would need allow-listing.
* Not run: a 400 px pass of Advanced (the row's test covers the five places at 390 px with no sideways scroll), and LCP/CLS budgets.

## Score (QUALITY.md "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1: off from the screen, the menu follows |
| Next step obvious | 1 | One switch with its plain line, on the existing Advanced page |
| Plain words | ½ | Header names only two switches. A Lost prospect is refused without saying where it is (Nits 4, 5) |
| Feedback and state | 1 | Toast, On/Off state, refusal at the row |
| Correct data | ½ | One audit line, and two at once give one line. But a race or stale tab can store off with a record on file (Important 1) |
| Error recovery | ½ | The refusal is clear. An old corporate address has no way back (J7) |
| Accessibility and screen sizes | 1 | Keyboard only, axe clean, 1024 px and 200 % with no sideways scroll |
| Speed | 1 | 94 ms change, menu updates at once |
| Visual quality | 1 | Same card as the other firm switches |
| Trust and sources | 1 | No AI. Who changed it is in the audit line |
| **Total** | **8.5 / 10** | Pass (8 or more, no 0) |

Fixes that raise the low scores, most valuable first: Important 1 (records arriving after off show again), Nit 3 (ignore hidden choices in the address), Nits 4 and 5 (words).

Not tested: a real screen reader, an intended user's unaided walk (D17/D20 stay with the founder), and staging.

## Round 2 (commit 8b2defb34fbbe19680803bc58dab89bbeea66704, diff only)
Evidence: the diff since a6b5472c9a, and the browser lines of `check_corp_hide_retail.ts` on my isolated copy `rev2_corphide` (:4464, 37/37, stopped and dropped). The browser lines covered H6 (all five places come back), H7 (Sales / Intake), H8 (old addresses) and H9 (failed read). I did not repeat the hand walk, because the switch row, keyboard path and layout are unchanged apart from one Notice and one moved paragraph.

| Criterion | Round 1 | Round 2 | Why |
|---|---|---|---|
| Plain words | ½ | ½ | The header and the Lost-prospect wording are fixed. New: when the switch is stored off and the items show because a record arrived, the row still says "Off hides…" (review Nit R2-1) |
| Correct data | ½ | 1 | A record made after off brings the items back, so nothing on file is hidden (H6) |
| Error recovery | ½ | 1 | An old corporate address is ignored while hidden (H8). A failed read says so (H9) |
| All other criteria | unchanged | unchanged | |
| **Total** | 8.5 | **9.5 / 10** | Pass |
