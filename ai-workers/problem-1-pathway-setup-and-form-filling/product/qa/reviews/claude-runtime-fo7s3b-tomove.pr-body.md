**What and why.** R1.58 (trust or operating on every payment, a ledger per client, the "to move" list) is Partial. The routes for the To move list, "I moved these" and Undo are on main (FO-7t part 3), but no screen used them, so the "to move" part of R1.58 could not be done by a person. This PR builds **FO-7s3b part 2: the To move page**, `/money/to-move`.

First line: no migration, no change to a shared contract, no API change. Screens only, plus one journey step (j_58 W4) and one new browser check.

**What a person can now do.** A person holding `agent/payment:record` (Owner, Admin, Billing) sees **To move** in the Money menu while trust shows. The page:
* lists the open lines per currency, with the API's total in each direction ("Trust → operating: CAD 960.50"); CAD and USD are never added;
* says each line in words: "Move CAD 960.50 from trust to operating — INV-0005, Client B", with links to the invoice and the client's money; a line waiting more than 25 days says so (AG-6-73 r5, the API's `over25Days`);
* takes ticks (or "All in CAD"), a **Bank transfer date** (today by default, never later) and **I moved these**: one batch per currency and direction; the page names each batch recorded ("Recorded: CAD 960.50, trust → operating, bank transfer 4 Dec 2026 (1 line).");
* shows a refusal in the database's words (409 `MOVE_REFUSED`, e.g. the line was moved in another session); a line from a cheque not yet cleared asks the server's "… Move anyway?" first;
* offers **Undo this batch…** on each batch recorded on the page: a reason is required, and the date the bank sent the money back is optional; the lines go back on the list;
* empty: "Nothing to move. Lines appear when trust pays an invoice or money reaches the wrong account."; trust not showing: "This page is not available for your firm." with no trust word; no key: "You don't have access to this page."

**Not a way out of trust (P-603).** The page records a bank transfer the firm has already made between its own two accounts, after Pay from trust or a correction put the line there. It moves no client money and offers neither "Pay from trust" nor "Refund to client"; T7 scans every trust page (an invoice, Money › Trust, a client's Money page, To move) and finds only those two ways out.

**Plan (as built).**
* `web/src/modules/client-money/to-move/contract.ts` (new): the list's and batch's shapes (zod), the line in words, the ticked lines as batches per currency and direction. No figure is computed but the grouping; totals are the API's.
* `web/src/modules/client-money/to-move/page.tsx` (new): the page and the Undo panel. The invoice number and client come from the invoice detail read per invoice (`agent/invoice:show`); without it the line still reads in words.
* `web/src/modules/client-money/routes.tsx`, `area.tsx`: the route and the menu item (key `agent/payment:record`, only while trust shows, as Trust).
* `web/src/modules/client-money/trust/home.tsx`: comment only.
* `tests/check_fo7s3b_tomove_browser.ts` (new, committed first and red: no page), `tests/journeys/j_58.ts` W4: "I moved these" and Undo now walked on the page; the three W4 labels that said "part missing: FO-7t part 3" now say it is on main.
* Row file `web/src/MODULE.rows/FO-7s3b-2.md`.

**Done when** (each line has a named test, a pass and a fail):
* "I moved these" over lines in two currencies makes one batch per currency; no date or a future date saves nothing and says why. T3.
* An undone batch returns its lines to the list (page and database); Undo without a reason is refused in words. T4; j_58 W4.
* A test lists every action on every trust page and finds only Pay from trust and Refund to client as ways out (P-603). T7.
* Lines per currency with a total in each direction, in words, never added across currencies. T2.
* Only `agent/payment:record` sees it (menu and page); the route answers 403 otherwise. T1.
* The database's refusal and the uncleared-cheque question are shown in their words; nothing is written until "Move anyway". T5, T6.
* Empty and trust-off pages. T8.
* Keyboard; axe-core 0 serious; 375, 1024 and 1440 px. K.
* j_58's To-move steps (W4) pass on this PR's head in CI, and green `ci`, `pr-rules` and Claude Approvals, and Claude Code Review passing (money path).
* Stop after 3 tries on any step.

Mutation: batches grouped by direction only, not currency (`batchesOf` key without currency) -> tests/check_fo7s3b_tomove_browser.ts fails (exit 1; T3 pass red: the server refuses CAD and USD in one batch)
Mutation: "Move anyway" sends no `unclearedAcknowledged` -> tests/check_fo7s3b_tomove_browser.ts fails (exit 1; T6 pass red: asked again, nothing recorded)
Mutation: the Undo panel's own reason check removed -> tests/check_fo7s3b_tomove_browser.ts fails (exit 1; T4 fail red: the server's words, not "Say why this batch is undone.")
Mutation: the menu item under `agent/invoice:list` instead of `agent/payment:record` -> tests/check_fo7s3b_tomove_browser.ts fails (exit 1; T1 fail red: a Case Officer sees "To move")
Mutation: the page's date check removed -> tests/check_fo7s3b_tomove_browser.ts fails (exit 1; T3 fail red: the server's words, not "Enter the date the bank transfer was made.")

**Checks and results** (isolated copies, `AI_LIVE=off PLATFORM_IDENTITY=local`, never :4400):
* `tsx studio/tests/check_fo7s3b_tomove_browser.ts 4761 xr_studio_fo7s3bm`: first run (test commit, no page): 0/2, exit 1 (the walk stops: no page). With the page: 21/22 (axe `target-size` at 375 px on the line's links, fixed), then 22/22, exit 0.
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_58.ts j58 4458`: 25/25, exit 0 (W4's two new screen steps pass).
* Mutations: each of the five above applied alone (web rebuilt, fresh isolated copy), the check run, the file put back: all five exit 1 (currency and ack: the walk stops red at T3's and T6's "recorded" waits; reason, menu, date: their fail lines red).
* Neighbours, `run-suites.sh --only` on 492392d: `check_fo7s1_invoices_browser.ts` 36/36, `check_fo7s3b_pay_browser.ts` 35/35, `check_fo7s3d_issue_browser.ts` 37/37, `check_fo7s3b_tomove_browser.ts` 22/22. `check_fo7s3c_refund_browser.ts` FAIL twice (7/8) at R2, **not this change**: run at 00:45 UTC, the refund panel refused the date in the browser (no POST reached the server; the API log shows only R1's 403): the check types UTC's date ("2026-12-04") while the panel's today is the firm's day (3 Dec in Toronto). It fails between 00:00 UTC and the firm's midnight; this PR touches neither the panel nor that check. Recommendation: qa logs it with the UTC-day rows.
* `--changed origin/main..HEAD` selected every browser suite (the Money menu, `area.tsx`, is read by all of them): stopped, and only the neighbours above run here; the PR's own check runs the rest (`/next` §4).
* `tsc --noEmit` (web): exit 0; eslint on the changed files: exit 0; `graph.mjs --check`: exit 0; `count-any.mjs --against origin/main`: 413 = 413, exit 0; `module-cards.py`: exit 0.

**Questions for the tech lead.**
1. **Past batches (concept.md gap G9).** There is no read of past batches, so "Undo this batch…" is offered only for batches recorded on the page, until it is left. A batch recorded yesterday can be undone only through the API. Recommendation: a small FO-7q addition `GET …/trust/to-move/batches` (newest first, undone or not), then a "Past batches" list on this page; a row of its own.
2. **Names on the list.** The list gives ids only, so the page reads each invoice (one read per invoice, cached) for its number and client. Fine for R1's sizes; recommendation: the list read gives the invoice number and party name (FO-7q addition) when G9's read is built.
3. **The firm's day.** The date field's "today" is the server's UTC day, because `to-move.ts` still compares with `dayOf` (UTC); left as is, per the hand-over (your UTC-day write-paths row). When that row moves the route to the firm's day, this page's `todayOfServer` follows it.

**Not done here:** `qa/built/R1.58.md` (R1.58 still needs FO-7s3b part 3 and FO-7m), so no `Completes:` line.

Explainer
* What changed: a person who records payments can now see the money waiting to move between the firm's trust and operating bank accounts, tick what they moved at the bank, record it with the transfer date, and undo a batch with a reason.
* Why: the "to move" part of R1.58 had routes but no screen, so nobody could do it.
* What could break: nothing on the server changed. The page sends only the lines ticked, each at the amount the server listed; the database still decides every cap and refuses in its own words. The menu gains one item, shown only with the key and while trust shows.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-7s3b, To move, to-move), open PRs ("FO-7s3b", "to move": none), `main`'s web code (`web/src/modules/client-money/`: no To move screen; `trust/move-to-case.tsx` is a different action) and `qa/BUGS.md` (nothing on To move); none

Docs read: none (no new library API; the same Panel, Notice, Field, react-query `useQueries`, zod and Playwright/axe calls as `refund-to-client.tsx`, `party.tsx` and their checks)

Cards: row file `web/src/MODULE.rows/FO-7s3b-2.md` (entry point, tests). `api/src/client-money/MODULE.md` unchanged: no API change.

Cost: US$0, live AI off. Context share: about 45%.

On the demo (after merge): as the Owner answer the trust question Yes, record a trust deposit for a client, issue an invoice and pay it from trust, then Money › To move: tick the line, keep today's date, "I moved these", then "Undo this batch…".
