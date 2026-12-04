# Review: FO-7s3b part 2, the To move page (R1.58, `/money/to-move`), commit b4da7690a71cc07a7754327c647cc674a1869957

**3 Important, 3 Nit, 2 Pre-existing.** Round 1, a full review by a fresh context that did not build the page. This PR is risky (money, REVIEW.md §5).
Verdict: **Ship after fixes** (Changes). Journey score (reviewer): **8/10**, a pass with no 0 (`journey-test-reviewer-fo7s3b-p2-2026-12-04.md`).

Evidence: an isolated copy on :4765 (`AI_LIVE=off PLATFORM_IDENTITY=local`, web rebuilt at this head). `check_fo7s3b_tomove_browser.ts` gave **22/22** here.
My own walk (a scratch Playwright script) covered a Billing person, Toronto's time zone, two tabs, a double click, 512 px (1024 px at 200 %), reload, and Undo twice.

## Important
**I1. Important: wrong default date (bug class: UTC day used as the firm's day; a regression of a bug already fixed).** `to-move/page.tsx:25,112`
* The page sets "Bank transfer date" to the browser's UTC day.
* I tested it at 00:55 UTC on 4 Dec with the browser in Toronto. The local day was 3 Dec, but the field showed `2026-12-04`, with `max` set to `2026-12-04`.
* So every Canadian firm working after 19:00 or 20:00 who keeps the default records the bank transfer one day late. That date goes into `money_move_batch.transfer_date`, the record the monthly check reconciles against.
* `payments/record-payment.tsx:24-27` already fixed this exact case ("break M2") with `defaultDay = min(localDay, UTC day)`. The hand-over's discipline line also asks for the firm's day.
* "Since 4 Dec 2026" (`:95`) is the same class: it takes the UTC day of the source timestamp.
* **Fix:** default to `min(local day, UTC day)` as record-payment does. Keep `max` and the future check on the UTC day the server compares with (`to-move.ts:95`). Add a test that opens the page with `timezoneId: "America/Toronto"` and a clock in Toronto's evening, and checks that the field shows Toronto's day.
* Q3 in the PR left this to the Lead's UTC-day row. That row covers the server's check, not this default, which is wrong today.

**I2. Important: one request per row (bug class: per-row requests; STANDARDS.md:35 [M] "one request per screen view, not per row").** `to-move/page.tsx:31-39`
* The page sends one `GET …/invoices/:id/detail` for each line's invoice. In my walk, 4 lines made 4 detail reads.
* Each detail read is the heavy one: it works out allowed actions and trust available.
* Every earlier money review held this bar ("no request per row"; reviews of fo7s1-p1, fo7s3a-p1/p2/p3, fo7s3b-p1/p1b and fo7s5).
* **Fix, either one:**
  * (a) The To move list read returns the invoice number and the party name. That is one join in `to-move.ts` `list` and an additive field; the root fix, which Q2 already recommends.
  * (b) Until then, drop the per-row reads and show "Open the invoice". Then name the concept's "— INV-0002, Client B" words as the open gap under Q2.
* I accept the Lead choosing (b) with a row number, as a one-line resolution.

**I3. Important: a false heading on a money question (bug class: wrong words, a hard-coded heading).** `to-move/page.tsx:188`
* The ask always has the heading "A cheque has not cleared yet". The server's 409 `UNCLEARED` covers two cases, though (`to-move.ts:170-172`, break m1): a cheque at risk, or "more than the client's trust money here covers: a reversal left it short".
* In my walk the heading said "A cheque has not cleared yet" over the words "USD 67.89 of this is more than the client's trust money here covers: a reversal left it short. Move anyway?".
* A Billing person would wait for a cheque that does not exist.
* **Fix:** use a neutral heading ("Check before you record"), or pick the heading from the words. Add a T6 variant whose fail line is the reversal case.

## Nit
* **N1 (stale question):** `page.tsx:149,191`.
  * The ask keeps its queue after the list refreshes. In my walk, the USD line had already left the list ("0 lines ticked"), yet "Move anyway" still sent it, and the database refused it.
  * Fix: drop the ask, or filter its queue, when its lines are no longer listed.
* **N2 (weaker journey check):** `j_58.ts` W4.
  * The old "records one batch" count (`batches() === nb + 1`) is gone. The undo count is firm-wide and only checked as `!== "0"`.
  * T3 and T4 still prove both facts for each line. Even so, count this line's batches and undos.
* **N3 (no chunking):** `contract.ts:39`.
  * `batchesOf` puts every ticked line of one currency and direction into a single batch. With "All in CAD" over 100 lines, the server answers "At most 100 lines in one batch" (`to-move.ts:49`).
  * Fix: split into batches of 100, or say the limit before the person sends.

## Pre-existing (log for a later row; not fixed in this PR)
* **P1 (wrong refusal code):** `api/src/client-money/trust/to-move.ts:160-173`.
  * Take a line already moved in another session, for a client whose trust was used in full. The server answers 409 `UNCLEARED` ("a reversal left it short. Move anyway?") instead of `MOVE_REFUSED`.
  * The question is needless, and its answer is then refused. `askUncleared` runs before the triggers see that the line is no longer open.
* **P2 (cents in the shown words):** the trigger `money_move_line` says "6789 USD would move more than this entry still holds", in minor units. The page shows it word for word, as the concept asks ("in the database's words").

## D1-D20 (D17 and D20 simulated only)
* D1 Requirement fit, 4: every concept element is on the page; past batches are the concept's own gap G9.
* D2 Data integrity, 3: I1.
* D3 Reuse and normalisation, 5: it reuses Panel, Notice, `money`, `day` and `partyPath`.
* D4 Rule integrity, 5: every cap is the database's; the page adds no figure but the server's totals.
* D5 Stability and recovery, 4: the double click is guarded (one batch); a 5xx says "could not confirm"; N1.
* D6 Freshness and governance, 5: one audit line per batch on the server.
* D7 AI trust: N/A.
* D8 Orientation, 5: a menu item with its key, only while trust shows.
* D9 Flow of information, 5: lines are grouped per currency and direction.
* D10 Language and guidance, 4: I3.
* D11 Feedback and state, 5: each batch is named; focus moves to the result.
* D12 Visual quality, 5: screenshots at 1440 and 512 px.
* D13 Accessibility and responsive, 5: axe 0 serious; keyboard; 375, 512, 1024 and 1440 px with no sideways scroll.
* D14 Looks like the team's product, 5.
* D15 Speed, 3: the list shows in 458 ms; I2.
* D16 Testability, 5: 22 lines, each with a pass and a fail; five mutations each exit 1.
* D17 First-use intuitiveness, 4 (simulated).
* D18 Information provenance, 5: the server's words and "Unconfirmed: no counsel".
* D19 End-to-end capability closure, 4: j_58 W4 now walks the page; undo after a reload needs G9.
* D20 User pain solved, 4 (simulated).

## BIC scorecard (EXPERIENCE.md §6, a staff money screen)
* **Met:**
  * BIC-11: one primary action, "I moved these"; Undo is an outline button.
  * BIC-13: the date error shows on the field, the tick error has role=alert, and the refusal notice takes focus.
  * BIC-18: the empty state has the concept's words; loading shows a skeleton.
  * BIC-19.
  * BIC-20: the keyboard path from T1 to K works; Escape returns focus.
* **Partly:**
  * BIC-04: I1 pre-fills a wrong value.
  * BIC-14: there is no tooltip, but the over-25-days line is in words, so nothing needs one.
* **N/A** (no forms, documents or filing here): BIC-01-03, 05-10, 12, 15-17.

## Code (screen-review step 5)
* Authorisation:
  * The server keeps `agent/payment:record` (T1 gets 403).
  * The menu also needs the shortfall read (`agent/invoice:show`, `area.tsx:22`), which is pre-existing behaviour.
* Duplicates under a race:
  * `sending` ref plus the database's `move_ordinal` key.
  * Undo twice gives "This batch is already undone" (my walk).
* No migration and no API change.
* Graph (P-86, a graph of what each screen and test covers): `graph.mjs --check` exit 0, per the PR. The page and its route are named by T1-T8.

## Questions for the tech lead (left out, P-582)
Q1 (G9, past batches), Q2 (I2's root fix) and Q3 (the firm's day on the server) are as the PR asks. Also add P1 and P2 as rows.

## Could not check
* A real screen reader.
* An intended user's unaided walk (D17, D20).
* The demo; I used port :4765 only, never :4400.

Reviewer: Changes b4da7690a71cc07a7754327c647cc674a1869957
