0 Important, 2 Nit, 0 Pre-existing

# FO-7s3r part 2, round 2: diff-only review of 64987fff7 (PR #4837)

Fresh reviewer, not the builder. Scope (REVIEW.md §6, round 2): `git diff dc5f87a63..64987fff7` only: code commit
88a9350cb (check_fo7s3r_trust_request_list_browser.ts, party.tsx, requests/contract.ts, requests/detail.tsx,
requests/prepared-actions.tsx) and the PR body records (64987fff7). **Risky PR (money screens):** each round-1 Important
must be fixed. Nothing outside this diff is raised; round 1's Pre-existing P1 (Getting paid not built) and P2 (purpose
doubled) stand as written there and are not repeated.

## What I ran (isolated copy rev7s3s on :4567, AI_LIVE=off, PLATFORM_IDENTITY=local, US$0; stopped afterwards)
* `check_fo7s3r_trust_request_list_browser.ts 4567 xr_studio_rev7s3s`: **19/19**, exit 0 (the new A x3 and R17 x2 lines all pass).
* `journeys/j_60.ts rev7s3s 4567`: **23/23**, exit 0.
* I did not rebuild dc5f87a63 to see the A lines fail; the PR body says 16/19 there (the three A lines failing). The
  focus test (`kept`, check:134-139) asserts `document.activeElement` is the `role="status"` box holding
  `[data-prepared-said]`, which on dc5f87a63's code cannot be true after the row unmounts, so I accept the claim.

## Round-1 findings, checked
* **I1 (answer and focus lost after Send or Don't send): fixed.** The answer now lives in the page, not the row:
  `useActionAnswer` (prepared-actions.tsx:125-132) holds the words and a `role="status"` box, rendered above the table
  (party.tsx:124) and under the request page header (detail.tsx:69). It focuses the box when the answer is set and again
  when the refreshed read lands (`readAt` = `q.dataUpdatedAt`). The hook is called before the early returns in detail.tsx
  (line 31), so hook order holds. Edit amount passes `moveFocus=false`, so its dialog still returns focus to its opener.
  Check lines A (list Send, list Don't send, request page Send) pass with focus on the answer, not BODY.
* **I2 (R17 untested): fixed.** Check lines "R17 fail" (the API's "This retainer is no longer signed…" words,
  `data-prepared-refused="RETAINER_NOT_SIGNED"`, one `[data-refused-dont-send]`, still PREPARED with no number) and
  "R17 pass" (that button opens the reason dialog; with a reason it is Cancelled with no number). The SQL stand-in for
  "no longer signed" is named in the check (gap G5), the same way the API's own check does it.
* **N1 (words): fixed.** detail.tsx:79 `statusWords(r.status)`; the heading says "Deposit request (not sent)" when the
  read has `retainerVersionId` (contract.ts:22; the API sends it, reads.ts:48).
* **N2 (stale comment, "Saved" on `changed: false`): fixed.** Comment corrected (prepared-actions.tsx:7-12); "Nothing
  changed: …" on `changed: false`, and the total comes from the server's `totalMinor` (service.ts:224-230 returns both).
* **N3 ("K fail" label): fixed.** Renamed "K (axe and widths)", and the header comment says it is one line, not a pair.

## New findings (inside the diff)

**N1. Nit — a second Don't send with the same words leaves focus on the page body.** Bug class: state not updated
(React skips a state set to the same value). prepared-actions.tsx:127-129: `onDone` sets `pending = "said"` and
`setSaid(words)`; the focus effect runs only when `said` changes, and the `readAt` effect focuses only when
`pending === "read"`. Don't send's words are "Not sent: <name>'s deposit request is cancelled, with no number…"
(prepared-actions.tsx:77), the same for two Prepared requests of one client. Cancelling the second one after the first
sets the same string: no re-render, the `said` effect does not run, `pending` stays `"said"`, the `readAt` effect skips
it, and focus falls to BODY as the row goes. The text on screen is still right (and the same). Found by reading the
code, not run. Fix: keep a counter with the words (`setSaid({ words, n: n + 1 })`) or let the `readAt` effect also act on
`"said"`. Symptom-level for I1 in one edge case, so not a Block.

**N2. Nit — the A lines wait a fixed 1.2 s.** Bug class: timing-dependent test. check:135 `waitForTimeout(1200)` and
then reads once; on a slow CI runner the refreshed read may land later, and a pass could then be measured before the row
went. Fix: `until(...)` on the row's actions being gone (`[data-prepared-actions="<id>"]` count 0), then assert line and focus.

## Journey test (reviewer role, the one journey score for this check)
Same journeys as round 1 (J1 main, J2 Don't send, J3 wrong role, J4 recovery, J5 request page, J6 Getting paid link, J7
widths), walked here through the PR's check (19 lines, Playwright, headless) and j_60. I did not re-run round 1's own
probe at 400 px or 200 %; round 2 changes no layout apart from one status line above the table.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Send, Edit, Don't send, R17 Don't send all complete; j_60 23/23 |
| Next step obvious | 1 | The answer stays after the row changes ("Sent as DR-0001 … Emailed to …") |
| Plain words | 1 | Status fact and heading now match the list (N1 of round 1) |
| Feedback and state | 1 | Answer and email outcome kept after the refresh (A lines) |
| Correct data | 1 | DB state per action as round 1; R17 leaves no number |
| Error recovery | ½ | R17 refusal now offers and completes Don't send; the B7 link still goes to a page not built (round-1 P1) |
| Accessibility and screen sizes | 1 | Focus on the answer after Send/Don't send; axe 0 serious at 1024/1440; edge case N1 only |
| Speed | 1 | Under 1 s locally |
| Visual quality | 1 | Unchanged; one status line above the table |
| Trust and sources | 1 | Sample figures, the server's totals, no AI |

**Journey score: 9.5 / 10, no criterion at 0 → pass.**

## Could not check
A visible headed walk and a real screen reader (whether focusing a `role="status"` box reads the line twice); the A
lines failing on dc5f87a63 (taken from the PR body).

**Verdict: Approve.** Both round-1 Importants fixed, with tests; the two Nits are optional.

Reviewer: Approve 64987fff73f18a782d5646455d0ca9eac6de882b
