# Fresh reviewer: FO-7s3b part 2, To move (/money/to-move), head b1233354af97ab9bd3e7686f75d9e30439b74386

Whole-head review after two rounds (REVIEW.md §6), reviewer context with no earlier round on this PR. Diff read: `git diff origin/main...b1233354af` (page, contract, menu, route, check, j_58 W4). Concept: `concept-trust.md` (e) "To move". API `trust/to-move.ts` unchanged. Risky PR (money, REVIEW.md §5).

**0 Important, 2 Nit, 1 Pre-existing.** Verdict: **Ship** (Approve).

## Checks run (isolated copies, never :4400)
* `web-fresh.sh build`, then `check_fo7s3b_tomove_browser.ts 4765 xr_studio_rv7s3c`: **32/32, exit 0** (builder: 32/32).
* `j_58.ts j58r 4466`: **25/25, exit 0** (W4's two page steps pass; trust balance unchanged).
* My own walk (`rvwalk` :4767, Billing person, 3 lines CAD/CAD-cheque/USD): list in 423 ms; "I moved these" with nothing ticked → "Tick at least one line you moved." and focus on the first tick; "All in CAD" → 2 ticked; **double-click** "I moved these" → one question, 0 batches; "Move anyway" → exactly 1 batch (CAD 1,260.50, 2 lines); Undo with no reason refused in words, with a reason (long, Japanese text) → "Undone", both lines back; axe 0; no sideways scroll at 400, 640 (1280 at 200 %), 1024, 1440; keyboard-only reaches every tick and "I moved these" (27 Tab stops from the top). Only console error: the expected 409 network line of the cheque question.

## Concept fit (e) "To move"
| Concept item | Status |
|---|---|
| Per currency, a total in each direction, never summed across currencies | Met (T2; walk: CAD 1,260.50 and USD 200.00 apart) |
| Each line in words "Move CAD 960.50 from trust to operating — INV-0002, Client B" | Partly: words without "— INV-0002, Client B" (ids only on the list read; STANDARDS §1 "one request per screen view, not per row" [M]). Not silent: PR question 2. Resolved for this PR, reason accepted. |
| Credit-note "back to trust" line, capped | Words present (`contract.ts:35`); cap is the database's |
| Shortfall after a reversal never a line | Met: the page lists only `money_to_move`; the shortfall reaches only as the server's question (T10) |
| Tick lines or "All in CAD", Bank transfer date, I moved these → one batch per currency and direction | Met (T3, T11, T12, T15; walk) |
| 409 MOVE_REFUSED in the database's words; two currencies → page says which batch | Met (T5, T3) |
| Past batches with Undo this batch… (gap G9) | Partly, as the concept's own gap G9: Undo only for batches recorded on the page (PR question 1) |
| Empty words; trust off: no trust word; no key | Met (T8, T1) |
| P-603 (two ways out of trust only) | Met (T7 scans four pages; the page offers neither way out nor a third) |

## Earlier rounds, checked against the head (my own view first, then theirs)
* Round 1 I1 (date default), I2 (read per line), I3 (question heading): fixed; T9, T2 fail (0 detail reads), T10 pass here.
* Break B1, M1-M6 and round-2 break N1 (All in CAD), N3 (changed line unticked): fixed; T12-T15 pass here. N2 (failed re-read keeps the list): fixed by reading, `page.tsx:125` (`q.isError && !q.data`) and `:207` (stale notice); no test line (a Minor, as answered).
* Pre-existing items already raised (cents and a table name in the database's words, the cheque question before the cap, the UTC day): answered as PR questions 3 and 4; not repeated here.

## Code (STANDARDS [M], money correctness)
* Amounts sent are the list's own `openMinor`; every cap stays in the database; the page adds only the grouping (`contract.ts:45-54`). Totals are the API's.
* Double send: `sending` ref (`page.tsx:140`) plus `busy`; walk proved one batch on a double-click.
* "Move anyway" acknowledges only the batch asked about (`page.tsx:148`, `i === 0`), and only lines still listed and ticked (`:181`).
* Ticks keyed by entry and direction, pruned on every new list (`:117-121`); re-read on tab return (`:107`).
* Server authorisation: route 403 for a Case Officer (T1). Menu gate `agent/payment:record` while trust shows (`area.tsx:18`); every role holding that key also holds `agent/invoice:show` (PF-3 migration lines 807-877), so the shortfall-read gate never hides it.
* One read per view (T2 fail). No migration, no API change.

## Findings
**Nit 1 (ambiguous prompt).** `page.tsx:209-212`: the cheque or shortfall question names an amount ("CAD 300.00 of this is from a cheque not yet cleared") but the lines carry no client or invoice, so with "All in CAD" over several lines the person cannot tell which line it means without opening each link (walk screenshot 1440-ask). Fix: rides on PR question 2 (names on the list read); until then the question could mark the lines of the batch it asks about. No new scope here.
**Nit 2 (claim without test).** `page.tsx:95` and `contract.ts:33-35`: "Waiting more than 25 days: move it soon." (AG-6-73 r5) and the WRONG_ACCOUNT / CARD_FEE_ON_TRUST / "back to trust" words are claimed in the PR body but no check line shows them (every test line has `over25Days: false` and `TRUST_APPLIED`). Fix: one routed-list line in the check asserting the late words and the back-to-trust words.
**Pre-existing 1 (partial consent).** `api/src/client-money/trust/to-move.ts:160-175`: `askUncleared` refuses at the **first** party and case over its cover, naming that amount only, but `unclearedAcknowledged` then passes **every** group in the batch. A batch with two uncleared clients asks about one; "Move anyway" moves both. Fix (a runtime row, not this PR): gather every group's words before the 409, or acknowledge per group. Recommend the Lead adds it with question 4's row.

## D1-D20 (one line each)
D1 Met except the concept's names (Q2) · D2 Met (one batch per click, caps in the database) · D3 Met (one formatter `money`, shared keys) · D4 N/A · D5 Met (double click, reload, failed re-read) · D6 N/A · D7 N/A (no AI) · D8 Met (menu item active, "Money" crumb) · D9 Met (one primary action) · D10 Partly (no names; server words show cents and a table name, pre-existing Q4) · D11 Met (Recorded/Undone rows, focus to refusal or question) · D12 Met (team components) · D13 Met (axe 0, keyboard, 400-1440, 200 %) · D14 Met · D15 Met (423 ms, one read) · D16 Met but Nit 2 · D17 simulated only · D18 Partly (links to invoice and client; no names) · D19 Partly (Undo for past batches waits on G9) · D20 simulated only.

## BIC-01 to BIC-20 (EXPERIENCE.md §6)
N/A: §6 scope is case-side screens (M3 on); To move is a firm money page and its concept does not opt in.

## Graph (P-86)
`graph.mjs --check`: G1 0, G2 0, G4 0, G5 0 (G3 335, G6 26 are the repository's baseline, unchanged by this diff). The page's three routes are each named by T3/T4 and j_58 W4.

## Could not check
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); a line older than 25 days on real data (Nit 2); a credit note's back-to-trust line on real data.

Journey test: `journey-test-reviewer-fo7s3b-p2-fresh-2026-12-04.md`, **9/10, pass**.

**Verdict: Approve** (0 Important; on this risky PR every earlier Important is fixed with a test).

Fresh reviewer: Approve b1233354af97ab9bd3e7686f75d9e30439b74386
