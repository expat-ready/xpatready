# Break report: FO-7s3b part 2, the To move page (R1.58, /money/to-move)

Breaker lane, 4 Dec 2026. Commit b4da7690a7 on `claude/runtime-fo7s3b-tomove`, served from a worktree at b4da769 on the isolated
copy `fo7s3bx` :4763 (AI_LIVE=off, PLATFORM_IDENTITY=local; started and stopped with a trap; never :4400). US$0, no model call.
Setup as tests/check_fo7s3b_tomove_browser.ts (trust Yes, Billing person user-T, deposits in CAD/USD incl. cheques, invoices paid
from trust). The branch moved to 7dde601e0d during the run; one run hit it, so "7dde: …" below says what that commit showed.
Line numbers: b4da769's `web/src/modules/client-money/to-move/page.tsx` (P) and `contract.ts` (C). Screenshots are in the
breaker's scratchpad only (`brk/shots/`), not committed. Scope: concept-trust.md "To move".

## Findings
**B1 Blocker: ticking one line also ticks the other line of the same trust entry, and "I moved these" records both.**
Steps: invoice CAD 500 paid from trust; record CAD 250 trust → operating (API); a credit note returning CAD 250 to trust on that
withdrawal (`OVERPAID_TO_TRUST`, inserted in the database; the view `money_to_move` lists both directions, and the concept names
"Move … back to trust" as R1's operating → trust line). The page lists "Move CAD 250.00 from trust to operating" and "Move CAD 250.00
back to trust", same entry. Tick only the second. Expected: one batch, operating → trust CAD 250.00. Actual: both boxes checked,
counter "1 line ticked", two POSTs; the database now holds trust → operating 250 **and** operating → trust 250; the page says
"Recorded" twice (shots/a15.png). A move the person never ticked is recorded. Cause: ticks, React keys and checkbox ids are
`sourceEntryId` only (P:86-89, 130-133; C `batchesOf`). 7dde: keys per entry and direction (not re-tested in that shape).

**M1 Major: a line that was refused stays ticked; when it comes back on the list it is recorded with the next batch.**
Steps: tick Client B CAD 960.50 and Client F CAD 123.45; another session records Client B's line; "I moved these" (asked, see M2);
"Change the ticks"; tick another line, untick F, save (refetches). Another session undoes Client B's batch (for example the bank sent
it back). Next refetch: Client B's line is back **already ticked** ("1 line ticked"). Tick Client D CAD 100.00 only, "I moved these".
Actual: one batch "CAD 1,060.50 … (2 lines)": Client B's 960.50 recorded as moved by this person, who ticked only D. `ticked` is never
pruned to the lines present (P:130 filters only the counter; P:164 sends every ticked line present). 7dde: same (line back ticked).

**M2 Major: a line already moved in another session gets a false "cheque / reversal" question instead of the refusal.**
Steps: tick Client E CAD 500.00; another session records CAD 200.00 of it (or all of a line, as in M1); "I moved these". Expected:
409 MOVE_REFUSED in the database's words and the list refreshed. Actual: the server's cover check answers 409 UNCLEARED first
(api to-move.ts:150-176 runs before the insert): "CAD 100.00 of this is more than the client's trust money here covers: a reversal
left it short. Move anyway?" under the fixed heading "A cheque has not cleared yet" (P:188) — no cheque, no reversal. "Move anyway"
re-sends the stale queue (P:191) and only then the database refuses ("money_move_line: 50000 CAD would move more than this entry
still holds…"). Nothing is recorded wrongly (the database holds), but the person is invited to override a money-not-held warning
for a move already made, and the true reason is hidden. 7dde: heading "Check before you record"; the same false reversal words.

**M3 Major: "All in CAD" over more than 100 lines records nothing.** 109 lines (101 small invoices of one client): "All in CAD" →
"I moved these" → "Not recorded: CAD 1,918.28, trust → operating. At most 100 lines in one batch." No batch written; the only way is
ticking 100 by hand (C `batchesOf` makes one batch per currency and direction; the API caps 100). 7dde: batches of at most 100.

**M4 Major: one invoice read per line on every view (budget).** `useAbout` (P:31-39) calls `GET …/invoices/:id/detail` once per
invoice on the list: 109 lines = 109 extra requests per view (STANDARDS one-request-per-view). A person without agent/invoice:show
gets one 403 per line (A12: `403 …/invoices/<id>/detail` ×N). 7dde: the reads are removed, and with them the number and name.

**M5 Major: a long client name scrolls the page sideways at every width.** Client given name of 118 letters without a space: page
scrollWidth 972 px at 375 px and 320 px, 972 at 1024@200 % (512 CSS px), 1188 at 1024 px (shots/w375x1.png, w1024x1.png). The
"<name>'s money" link is `inline-flex` with no `overflow-wrap` (P:97); the line label wraps (P:91). Fails reflow (WCAG 1.4.10).
7dde: names removed, no overflow at 375/320.

**M6 Major: the default bank transfer date is tomorrow every Canadian evening.** Browser in America/Vancouver at 17:13 local
(01:13 UTC): the field defaults to 2026-12-04 while the local day is 2026-12-03 (`todayOfServer` = UTC day, P:25, 112). One click
records a transfer dated tomorrow. 7dde: default is the person's own day.

**m1 Minor: the refusal reaches the person in cents and a table name.** "The money rules refused this: money_move_line: 96050 CAD
would move more than this entry still holds (0 CAD to move: 96050 less 0 …)" under "Not recorded" / "Not recorded: …" (P:152, 185).
The concept asks for the database's words, but amounts in cents contradict "two decimals, one formatter".

**m2 Minor: a batch undone in another session still says "Recorded" with "Undo this batch…".** Panel answers "This batch is already
undone. Nothing was saved." (good) but the row keeps "Recorded" and its button (P:55-58, 181: only a success marks `undone`).

**m3 Minor: two different words for one refused reason.** Undo reason with a tab: panel "One line, no tabs or control characters."
and under the field "This is not in the expected format." (P:57, server `fields.reason`).

**m4 Minor: links a person cannot follow.** Without agent/invoice:show each line still offers "Open the invoice" → "Could not load
the invoice … (agent/invoice:show)" (P:96).

**m5 Minor: the operating → trust line names the invoice, not the credit note.** A15: "Move CAD 250.00 back to trust — INV-0006,
Client E"; the concept's words are "— CN-0001, Client B" (P:92 uses the line's `invoiceId`).

**m6 Minor: after a mixed result focus lands on "Recorded", above the refusal.** Two currencies, USD refused: focus is the result
box (P:159 runs after P:117), the refusal is below it; it is `role=alert`, so a screen reader still hears it. The result box is a
`role=status` live region that holds the Undo buttons (P:177).

## What held
* Double and triple clicks on "I moved these" (one batch) and on "Undo this batch" (one undo; toast "Undone").
* Two currencies, second refused: CAD recorded and shown, "Not recorded: USD 200.00, trust → operating. …" (shots/a2.png).
* Two currencies, second UNCLEARED (USD cheque): CAD recorded, question asked; "Move anyway" (double-clicked) sends only the USD
  batch, with the acknowledgement; CAD not re-sent. UNCLEARED first (CAD cheque) then USD: both recorded once.
* While the question shows "I moved these" is disabled; changing a tick or the date clears the question.
* Wrong role: Case Officer GET/POST/undo all 403; page "You don't have access to this page."; no menu item.
* Trust answered No with money held: To move still shows (concept: it stays). Empty and 404 states are in the builder's check.
* Dates: empty, future and 1999-12-31 refused in words, field marked; blank undo reason refused before sending.
* Non-English names (Zoë-Ångström 王小明 محمد) and an Arabic/Chinese undo reason are shown and stored intact.
* Keyboard: Tab goes All in CAD → each tick → its two links → All in USD → … → date → "I moved these"; Escape returns focus from Undo.
* Reload mid-save: either the request never left or the batch is recorded and the line gone; no trace on the page afterwards is
  gap G9 (past batches), named in the concept, not a finding.
* 109 lines load in under 0.4 s; totals are the server's, per currency, never summed across currencies.

Verdict: not ready at b4da769 — one Blocker (B1, records a move never ticked) and six Majors; 7dde601 addresses B1, M3-M6 by its
message, but M1 (re-ticked line recorded) and M2 (false reversal question) were still seen there.
