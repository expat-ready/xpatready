# Review round 2 (diff only): FO-7s3b part 2, the To move page (R1.58, `/money/to-move`)

Head `6a47354e7921c1bd2be075c555b4eb6426a1df43`. Round 1 reviewed `b4da7690a71cc07a7754327c647cc674a1869957`:
* the two round-1 reviews: `review-fo7s3b-p2.md` and `review-fo7s3b-p2-b.md`;
* the breaker's report: `break-report-fo7s3b-p2.md`.

Date: 4 Dec 2026. This is a risky PR (money, REVIEW.md §5). I did not build this page.

Scope: under REVIEW.md §6 and P-277 I read only `git diff b4da7690a7..6a47354e79`.
* The code: `web/src/modules/client-money/to-move/page.tsx` and `contract.ts`.
* The tests: `tests/check_fo7s3b_tomove_browser.ts` and `tests/journeys/j_58.ts`.
* The PR body's "Review round 1" section.

**0 Important, 1 Nit, 0 Pre-existing.** Every round-1 Important (I1-I3) and the breaker's Blocker and Majors (B1, M1-M6) is fixed, and each fix has a test line that fails without it. The fixes add no Important.
**Journey score (reviewer role): 9 / 10, no 0, a pass.** Report: `journey-test-reviewer-fo7s3b-p2-r2-2026-12-04.md`.

## What I ran
* **Isolated copy:** rv7s3b on :4765, `AI_LIVE=off PLATFORM_IDENTITY=local`, web rebuilt with `web-fresh.sh build` at this head. Never :4400.
* **`check_fo7s3b_tomove_browser.ts 4765 xr_studio_rv7s3b`: 30/30, exit 0.**
  * T9 (the date's default) shows `dflt9 2026-12-03` and `max9 2026-12-04` at 21:00 in Toronto.
  * T12 sent exactly one batch, operating → trust.
* **Not re-run:** `j_58` (the builder says 25/25) and the builder's three mutations.
  * The breaker's re-test on :4769 ran at the same time, from the same web build. A mutated rebuild could have corrupted that run, so I left the mutations alone.
  * Instead I checked each test line against the code. Without the fix, each line below goes red; the reasons are in the table.

## The round-1 findings, one by one
| Round 1 | Fix in the diff | The test that fails without it | Status |
|---|---|---|---|
| I1 / M6 (the default date is the UTC day) | `page.tsx:28-30`: the default is `min(the person's day, the UTC day)`. `max` and the future check stay on the UTC day (`latestDay`). "Since" uses the local day (`ymd(new Date(sourceDate))`); `sourceDate` is a full ISO time (`to-move.ts:82`), so the local day is right. | T9: Toronto at 21:00 with a fixed clock. The old code gives `2026-12-04`. | Fixed |
| I2 / M4 (one invoice read per line) | The per-line reads (`useAbout`) are gone. The line reads "Move CAD … from trust to operating" with two links, "Open the invoice" and "The client's money". | T2 fail: `detailReads === 0`. The old code made one read per line. | Fixed (round 1's fix (b)) |
| I3 (the heading is false for a reversal) | `contract.ts` `askHeading`: the heading is "A cheque has not cleared yet" only when the server's words name a cheque (`to-move.ts:171`); otherwise it is "Check before you record". | T10 checks the reversal's words. T6 now also checks the cheque's heading. | Fixed |
| B1 (one entry listed both ways ticks both) | `lineKey = sourceEntryId:direction` is used for ticks, React keys and checkbox ids. The POST body drops `key`. | T12: two rows from one entry; one tick, one batch. Under the old key, `other12` is true. | Fixed |
| M1 (a line comes back still ticked) | `page.tsx:116-121`: on each new list, ticks are kept only for lines that are listed. This happens while rendering, before any early return, so the hook order is safe. Line 107 reads the list again when the person returns to the tab. | T13: the line is moved elsewhere, then undone. It comes back unticked, with "0 lines ticked". | Fixed |
| M2 (the shortfall question about a move already made) | `page.tsx:152-161`: on UNCLEARED, the page reads the list again. If a line in the batch has left or its amount changed, the page refuses in words and offers no "Move anyway". | T14: the line is part-moved elsewhere. No question is asked, nothing more is written, and the line still holds 30000 open. | Fixed on the page. The server's order is the Lead's question 4 (round-1 P1). |
| M3 / N3 (more than 100 lines) | `contract.ts` `batchesOf` makes batches of at most `BATCH_MAX` = 100. "Move anyway" acknowledges only the first batch, which is the one asked about. | T11: 150 lines split 100 + 50. | Fixed |
| M5 (a long name scrolls the page sideways) | The names are no longer shown. | None needed: no name is rendered. | Fixed |
| N1 / m2 ("Move anyway" sends lines no longer listed) | `confirm` (`:178`) keeps only lines that are listed and ticked. If none are left, it says so and saves nothing. | Read in the code. | Fixed |
| N2 (the j_58 count was weaker) | W4 checks exactly one batch, and one undo for this line. | j_58 W4 | Fixed |
| m1 (another tab's undo still shows "Recorded") | `:49`: the 409 "already undone" answer marks the batch Undone. | Read in the code (the server's words, `to-move.ts:184`). | Fixed |
| m4 (links the person cannot follow) | `canRead = agent/invoice:show` (`TRUST_KEY`). | Read in the code. | Fixed |
| m6 (focus lands above the refusal) | `stopped`: focus goes to the refusal or the question. | Read in the code. | Fixed |
| m1-cents / P2, m3, m5 | Answered with reasons in the PR body: the database's words (Lead question 4), a Nit, and the list read (Lead question 2). | — | Reasons accepted |

How round 1 allowed I2 to close: both round-1 reviews accepted fix (b), dropping the per-line reads, with the concept's "— INV-0002, Client B" words kept as an open gap. The PR names that gap as question 2, so the STANDARDS [M] line ("one request per screen view, not per row") now holds. The words that are missing are a concept gap for the Lead's row, not an open Important.

## Nit
* **N1 (words that do not match the state):** `page.tsx:159`.
  * After the M2 refusal, the page says "Read the list below and tick again".
  * A line that was only part-moved stays listed under the same key, so it stays ticked, now at its new amount. Only a line that left the list loses its tick.
  * Nothing goes wrong: the next send uses the line's new amount, which the server's cover allows (`to-move.ts:166-167`). The words are just inexact.
  * Fix: "Check the amounts below and send again", or clear the ticks of the changed lines.

## Held (checked in the diff, no finding)
* **The amounts sent** are always the amounts on the current list (`submit` → `batchesOf(chosen)`). The only exception is "Move anyway", which sends the amount the person was asked about. If the database has less open by then, it refuses.
* **A tick that survives a leave and return** can happen only when no list read falls between the two (no focus, no send). The tick then stays visible, and the counter shows it. Not a finding.
* **The refusal in words** comes from a read the page has just made, not from a guess. If that read fails, the page falls back to the server's question.
* **Code checks:** no new `any`, and no API or schema change in the diff.

## Questions for the tech lead (as in the PR, P-582)
* Q1: G9, past batches.
* Q2: names on the list, including CN- for a back-to-trust line.
* Q3: the firm's day on the server.
* Q4: the server's refusal words, and its order (the cap before the cover question).

## Could not check
* A real screen reader.
* An intended user's unaided walk.
* The demo.
* The mutations, which I did not re-run (see above).

**Verdict: Approve**: no open Important; on this risky PR every round-1 Important is fixed, with a test.

Reviewer: Approve 6a47354e7921c1bd2be075c555b4eb6426a1df43
