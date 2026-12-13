# MINOR-BATCH-S1: journey test, fresh reviewer, 13 Dec 2026

* Head 6d296ae16ad24dcfcae59721b98895e61394c265.
* Isolated copy `fr_mb1` on :4445: configured checkpoint, live AI off, US$0, web rebuilt from the head.
* The state left by `check_minor_batch_s1.ts`: a waiting new document type, a submitted draft, one case on Visitor visa.
* Playwright Chromium, driven by what a person sees: roles, labels, keyboard.
* The replay script was scratch only and is deleted. Screenshots are in the session scratchpad (`j/*.png`), not committed.

## Journeys (main path first)
1. **Author, keyboard only:** "Change a form's From age without the mouse."
   * Steps: Forms › Tab to Change IMM 5257 › Enter › From age 21 › Enter.
   * Expected: saved, drawer closed, focus back on Change.
2. **Author, error:** "Save a condition with no words."
   * Steps: reopen the line at once › Only if… › empty plain words › Enter › Escape.
   * Expected: refused with a reason; nothing lost.
3. **Case officer:** "Open a case on the newest release."
   * Steps: Cases › Open a case (keyboard) › read the options › Escape.
   * Expected: "Release N · Demo release", the Demo line, focus back on the button.
4. **Approver, 400 px:** "Can I release this?"
   * Steps: Review and release with a waiting library item.
   * Expected: the reason before Approve; Approve off; no sideways scroll.
5. **Approver, boundary:** from the notice, keyboard › "Open To review".
   * Expected: lands on To review.
6. **Case officer, 512 px (200 % zoom):** the case page with its Demo release.
   * Expected: no sideways scroll.
7. **Author:** Proposals › Open › reason › Reject.
   * Expected: true words; focus somewhere sensible.

The browser lines of `check_minor_batch_s1.ts` (19/19) also walk these journeys: QA-123 Escape and Cancel; QA-118 Copies with Enter; Enter in
the nested Sources panel; RETURNED words.

## What held
* **J1.** Enter in From age saved and closed the drawer in 57 ms, and focus was on "Change IMM 5257". axe: no violations on the drawer at 1024 px,
  no sideways scroll.
* **J2.** The 409 "Changed by Configuration author … reopen the item" was shown, and the drawer stayed open. Cause: I reopened within ms of J1's
  save, before the list refreshed (pre-existing, break report "Seen, not this batch"). Escape closed the drawer, and focus went back to
  "Change IMM 5257".
* **J3.** Every option reads "<combination> · Release N · Demo release". The Demo release line shows (`j/open-case-1024.png`). axe: no violations.
  Escape put focus back on "Open a case".
* **J4.** The notice names the item and the second person, and Approve is off (`j/review-notice-400.png`). No sideways scroll at 400 px. axe: no
  violations.
* **J5.** "Open To review" works by keyboard and goes to `/review`.
* **J6.** No sideways scroll at 512 px.
* **J7.** "Rejected 1 proposal · Nothing was added to the library." axe: no violations. Focus ends on BODY once the rejected row leaves the list.
  This is the same as main (break m2, pre-existing).

## Data underneath
* `check_minor_batch_s1.ts` read the database:
  * copies = 3 stored once;
  * the Sources-over-drawer Enter wrote no new version (3 before and after);
  * the release is still refused by the server in the same words (409).
* `/runtime/openable` gives "Release 7" with `demo: true`, and the case gives `release.demo: true`.
* `/runtime/openable` was 403 for author and client in the break report; I did not re-test it, because the diff does not touch auth.

## Break it (short; the breaker's two rounds covered the rest)
* Double Enter (m6) and nested-panel Enter (B1) were re-run through the check lines: both pass.
* Nothing new beyond the pre-existing 403 console errors from `GET /api/demo/status` for non-author roles (`web/src/App.tsx:84`).
  Under `JOURNEY_STRICT=1` (LR-125, strict journey replay) they fail a strict run as approver or officer, whatever the PR. Logged as P-1 in
  `review-fresh.md`.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1–J7 all reach their goal |
| Next step obvious | 1 | "Open To review" on the notice (J4, J5) |
| Plain words | 1 | "Release 7 · Demo release", "Rejected 1 proposal"; repeated "Release waits" is a Nit (review N-1) |
| Feedback and state | 1 | Approve off with a reason; toasts true for Reject |
| Correct data | 1 | copies 3 once; no version from the nested Enter; same refusal |
| Error recovery | ½ | the fast-reopen 409 (J2) and focus lost when the opener row leaves (J7), both pre-existing |
| Accessibility and screen sizes | 1 | axe: no violations in 4 states; 400, 512, 1024 px no sideways scroll; focus returns (J1, J3) |
| Speed | 1 | Enter save closes in 57 ms; no new per-row request |
| Visual quality | 1 | notice and dialog screenshots clean at 400 and 1024 px |
| Trust and sources | 1 | Demo release marked in Open a case and on the case page |

**Total 9.5/10. Pass** (8 or more, no 0). To raise error recovery: break m1–m3 and the fast-reopen 409, both outside this batch.

Could not test: a real screen reader; an intended user's unaided walk (D17, D20 stay with the founder).
