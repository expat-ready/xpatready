# Break report round 2: FO-7s3b part 2, the To move page (R1.58, /money/to-move)

Breaker lane, 4 Dec 2026, 01:30-02:00 UTC (Canadian evening, 3 Dec). Head 6a47354e79 on `claude/runtime-fo7s3b-tomove`, in the
shared checkout (no worktree), web built with `web-fresh.sh build`, isolated copy `fo7s3bz` :4769 (AI_LIVE=off,
PLATFORM_IDENTITY=local; stopped at the end, database removed; never :4400). US$0, no model call. Round 1:
`break-report-fo7s3b-p2.md` (b4da7690a7). Script and screenshots are in the breaker's scratchpad only (`brk/r2.ts`, `brk/shots/`).
Line numbers: 6a47354's `web/src/modules/client-money/to-move/page.tsx` (P) and `contract.ts` (C). Scope: concept-trust.md "To move".

## Round-1 Blocker and Majors, re-run (same steps)
* **B1 (one entry listed both ways): fixed.** List with one entry in both directions (real entry and invoice ids, list mocked as
  in round 1's shape): ticking "back to trust" leaves the other row unticked; one POST, `OPERATING_TO_TRUST`, one line.
* **M1 (a refused line comes back ticked and is recorded): fixed.** Tick Client B CAD 960.50 and Client F CAD 123.45; another
  session records B; "I moved these" → "Not recorded: CAD 1,083.95 … Some of these lines changed in another session …", B leaves
  the list, F stays ticked ("1 line ticked"). Untick F; another session undoes B's batch; the tab regains focus → list re-read,
  B back **unticked**, "0 lines ticked". Tick D only → one POST, one line (D); database: B still one batch (undone), open 960.50.
* **M2 (a line moved elsewhere gets the cheque/reversal question): fixed.** All moved elsewhere (Client E) and part moved
  (Client G, 200 of 500): each gives the "changed in another session" refusal, no "Move anyway", nothing written. A real
  uncleared cheque (Client U) still gets "A cheque has not cleared yet … Move anyway?" (the re-read does not swallow it).
* **M3 (over 100 lines records nothing): fixed.** 109 lines, "All in CAD" → batches 100 + 9; the first (holding the cheque line)
  asked, "Move anyway" sent it acknowledged, then the 9-line batch: both recorded (CAD 1,825.55 and CAD 18.00), list empty.
* **M4 (one invoice read per line): fixed.** 109 lines: one `GET …/trust/to-move`, 4 other API calls (session, menu), no
  `/invoices/:id/detail`; loaded in 0.64 s.
* **M5 (sideways scroll): fixed.** No client name is shown now; scrollWidth = clientWidth at 375, 320, 1024 and 512 CSS px
  (1024 at 200 %), before and after recording.
* **M6 (default date tomorrow in the Canadian evening): fixed.** Real clock 01:47 UTC: Vancouver (18:47, 3 Dec) and Toronto
  (20:47) default 2026-12-03, max 2026-12-04; Tokyo and Kiritimati default and max 2026-12-04. "Since" is the person's day.

## New findings
**N1 Major: "All in CAD" never shows ticked and cannot untick (a regression from round 1's fix).** Steps: 12 CAD lines, click
(or Space on) "All in CAD": "12 lines ticked", the box stays **unticked**; click it again: still "12 lines ticked", still
unticked. Same with 109 lines and with the B1 list (2 lines). Expected: the box ticked when every line is, and a second click
unticks them. Cause: P:221 `all = curLines.every((l) => ticked.has(l.sourceEntryId))`, while ticks are now keyed
`lineKey` = entry + direction (C:39), so `all` is always false and every click arrives as "on". A screen reader hears "not
checked" over a fully ticked list; the only ways to clear 109 ticks are one by one or a reload. Not in the builder's check.

**N2 Minor: a failed list re-read replaces the whole page, taking the question and the "Recorded" rows with their Undo.**
Steps: record a USD batch ("Recorded … Undo this batch…"); the next re-read (tab focus, now on, P:107) answers 503 → the page
shows only "Could not load this page: Service unavailable": no Recorded row, no Undo (P:125 checks `isError` before the data).
The same while "A cheque has not cleared yet … Move anyway?" shows: the question goes. And when the server asks UNCLEARED and
the pre-question re-read (P:156) fails, the page says only "Please reload the page." Nothing is recorded wrongly; the rows come
back on the next good re-read (state kept), but a reload in between loses the only Undo (gap G9).

**N3 Minor: "tick again" while the line is still ticked.** Part-moved line (Client G, 500 → 300): the refusal says "Read the list
below and tick again", but G stays ticked at its new amount ("Move CAD 300.00 …", "1 line ticked"); one more click records CAD
300.00 without a new tick. Defensible (the line is listed at its open amount), but the words and the state disagree.

## Fixes attacked that held
* Ticks pruned to listed lines: a line that leaves and returns is unticked; lines still listed keep their ticks; the counter
  counts only listed lines.
* Re-read before the question: genuine cheque still asked; changed lines refused in words. Changed **after** the question (another
  session moves CAD 100.00 of the asked line, then "Move anyway"): the database refuses, nothing written beyond the other session's
  batch (the refusal is still in cents and a table name: round-1 m1, the builder's question 4, unchanged).
* "Move anyway" sends only the asked batch acknowledged, then the rest unacknowledged (M3 run: 100 false, 100 true, 9 false).
* Batches of at most 100 per currency and direction (C:45-54), split correctly with a question in the first batch.
* Links hidden without `agent/invoice:show` (the key removed from Billing in the isolated database only): 7 lines, 0 links;
  with the key, 2 links per line.
* Date default: the person's day, never later than the UTC day (above); max stays the UTC day (the builder's question 3).
* Wrong role: Case Officer GET and POST 403. Keyboard: Tab goes All in CAD → tick → its two links → next tick. No page errors.

Verdict: not ready at 6a47354 — B1 and M1-M6 are fixed, but the fix for B1 broke "All in CAD" (N1, Major: never shows ticked, cannot untick); N2 and N3 are Minor.
