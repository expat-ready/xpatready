# FO-7m (the monthly trust check): break report, round 1

Branch `claude/beautiful-ramanujan-ohnzcn` at `771c64812a23825a22f9cf467fe768f10223c5cf`. Running copy :4471 (database `xr_studio_runtime_fo7m`), date 2026-12-04, firm zone America/Toronto unless stated otherwise.
Scope: BACKLOG row FO-7m and concept `screens/fo-7s-money/concept-trust.md` (h). `tests/check_fo7m_monthly_check.ts` runs 27 passed, 0 failed.
Rows saved on :4471 while testing (insert-only, so they cannot be removed): sample-firm CAD checks with notes "edge", "=HYPERLINK(…)", 300 emoji, "Frais bancaires — 銀行手数料 رسوم", and one 4 Dec check saved under Kiritimati.

## Findings

**M1 (Major): any amount from CAD 21,474,836.48 up gives a 500 and nothing is saved; the API and the screen accept it.**
`Minor` allows ±9,999,999,999 (`api/src/client-money/monthly-check/service.ts:37`, which says "inside the database's integer"), and the screen parser allows up to 999,999,999.99 (`web/.../monthly-check/contract.ts:45`). Every column is `INTEGER`, which stops at 2,147,483,647 (`migration.sql:31` and the lines after it). The trigger's bigint results overflow when assigned to the integer columns (`migration.sql:130`). That error does not start with "money_monthly_check:", so `inTrust` passes it on (`service.ts:143`) and the caller gets a 500.
Reproduce (Owner, user-R):
* `POST /api/front-office/money/monthly-check {"currency":"CAD","statementDate":"2026-11-30","bankBalanceMinor":3000000000,"note":"big"}` → **500**
* `bankBalanceMinor: -2147483648` → **500** (the difference overflows)
* `bankBalanceMinor: 2147483647, inTransitMinor: 2147483647` → **500**
* In the UI, typing `21,474,836.48` gets the generic "Something went wrong" message.

The same limit means a firm whose total trust in one currency is CAD 21.47M or more can never save a check, because `case_balances_minor` overflows. Expected: a 422 naming the field, with the API cap, the screen cap and the columns agreeing (or bigint columns).

**M2 (Major): if the figures change between loading and Save, Save does nothing visible, and the screen keeps showing an expected figure the server has refused.**
The note field only appears when the client-side difference is not zero (`page.tsx:49`, `:108`). On a `NOTE_NEEDED` 422, `onError` (`page.tsx:53`) puts the message into `noteError`, which belongs to the hidden note field, and does not set `problem`. The parts are never fetched again.
Reproduce with Playwright at 1440 px (a route rewrites `/parts` so case balances read 1.00 lower, as if a deposit landed after the page loaded):
1. Expected shows CAD 168.50. Type `168.50`. The difference shows 0.00 and there is no note field.
2. Click Save. The POST returns **422 note-needed**.
3. There is no note field, no notice and no "Add a short note" text anywhere. Screenshot: scratchpad `race.png`.

Without the rewrite, this happens for real when:
* a check for today is open while a deposit arrives, or
* a move batch with a transfer date on or before the statement date is recorded while the form is open.

The user is stuck until they reload. Expected: refetch the parts and show the note field or the server's message.

**m1 (Minor): a note containing U+0000 gets 404 "Not found (it may have been removed by a reset)".** Reproduce: `note:"a\u0000b"`. Expected: the hidden-character 422 that bidi and zero-width notes already get.

**m2 (Minor): the History table has no "who" column.** Concept (h) lists "date, bank figure, expected, difference, note, who". The table at `page.tsx:133` shows Saved instead, and `savedBy` appears only in the CSV.

**m3 (Minor): the Saved column shows the UTC day, not the firm's day** (`day(c.savedAt.slice(0, 10))`, `page.tsx:141`). A check saved at 23:03 Toronto on 3 Dec shows "4 Dec 2026" in the 1440 px history.

**m4 (Minor): the screen uses the browser's "today", not the firm's** (`todayLocal`, `page.tsx:22`, used for `max` and `dateOk`). The server uses `platform.time_zone`. With the firm on Pacific/Kiritimati and the browser in Toronto, the firm's 4 Dec cannot be picked on the screen (the API accepts it). With the firm on Etc/GMT+12, the screen offers a date the API refuses.

**m5 (Minor): a check saved for a date that has not ended stores a `counted_before` (as_of) that is not true.** Kiritimati, statement date 2026-12-04, saved at 04:02 UTC: as_of is 2026-12-04T10:00Z, but the parts were counted at save time. Entries created between saving and as_of are not in the row, yet the CSV's `counted_before` says they are.

**m6 (Minor): the history is not "every saved check" on screen.** It shows the first 50 (`pageSize: "50"`), and the API's `next` cursor is never used. Concept (h) and step (5) say every saved check, and the CSV does have them all.

**m7 (Minor): the currency tabs are fixed at CAD and USD.** Concept (h) says "one tab per currency the firm holds trust in". `CURRENCIES.map` (`page.tsx:186`) always shows USD, even for a CAD-only firm.

**m8 (Minor): the tabs do not follow the keyboard pattern for tabs.** Both tab buttons are separate Tab stops, ArrowRight on CAD does nothing (focus stays on CAD, USD is not selected), and the tabpanel has no `aria-labelledby`. Enter and Space do work, so nothing is out of reach.

**m9 (Minor): a direct insert may store any as_of within the 26-hour window, not the firm zone's** (`migration.sql:119`). As `xr_app` with firm A set: statement_date 2026-11-20 with as_of `2026-11-20T11:00Z` (13 h early) is accepted, giving case balances 0 against 169.50 at the true cut-off. Only the app role can do this, and the comment says "in some zone", so this is recorded rather than blocking.

**m10 (Minor): the row says "exported with FO-7r's exports", but Money → Exports does not list monthly checks.** The check has its own `history.csv` (`api/src/client-money/reports`, no mention of monthly).

## What held
* **Forged values.** `caseBalancesMinor`, `asOf` or unknown keys in the POST → 422 (strict body). A direct insert as `xr_app` with forged parts, expected, difference and `saved_at=2000-01-01` is recomputed (16950/16950/0, saved_at now).
* **Odd amounts.** Decimals (`169.5`), strings (`"16950"`) and negative in transit → 422. Negative bank balances are accepted, as specified. 2147483647 exactly saves correctly.
* **Dates.** 2026-02-30, 2026-13-01 and 0001-01-01 → 422. Tomorrow → 422 from the API and refused by the DB trigger ("has not begun").
* **Before any entry.** A date before any entry gives parts 0/0/0 (Kiritimati 19 and 20 Nov).
* **Time zones.** Kiritimati puts the 20 Nov 12:00Z entry outside 20 Nov. Etc/GMT+12 puts it inside, as_of 2026-11-21T12:00Z. `money_monthly_as_of` is right across DST and for St John's (−3:30).
* **Undo after saving.** UPDATE, DELETE and TRUNCATE are refused, so a later undo cannot change a saved row. The past parts only count batches and undos dated by the statement date. The dated helpers match `money_to_move`, `money_moved_live`, `money_owed_live` and `money_owed_back` term by term.
* **Currencies.** A USD item does not count in CAD (the test's DW5 also checks this with data).
* **Firm wall (PF-12).** Under firm B's session, reading firm A's rows → 0 and inserting for A → RLS error. With no firm set, an insert is refused. Firm B (user-S) gets 404 on every route.
* **Roles.** The Case Officer (user-O) gets 403 on parts, POST and CSV. No token → 401.
* **Trust on/off.** Trust answer NO while money is held still shows. A firm with no settings → 404. A direct insert for such a firm is refused.
* **Note text.** Bidi (U+202E), zero-width and tab/CR notes → 422 from the API; bidi and whitespace-only notes are refused by the DB constraint. A note of only NBSP or ideographic space is trimmed, then NOTE_NEEDED. French, Japanese and Arabic text, and 300 emoji, save and display wrapped.
* **CSV.** `=HYPERLINK(...)` becomes `'=…` inside quotes, the file starts with a BOM, uses CRLF, has plain decimals, and contains no other firm's rows.
* **Paging.** A forged cursor (wrong shape, extra key, junk or a far-future value) → 422 or an empty-safe page. Size 0 or 201 → 422. Walking with size 2 gives no repeats.
* **Layout.** 375, 1024 and 1440 px and 720 px at 2× (about 200 % zoom) have no page-level horizontal scroll (scrollWidth = innerWidth). At 375 px the history table scrolls inside its region.
* **Keyboard.** Every control is reachable with Tab in a sensible order: tabs, bank, date, Advanced, Save, CSV.

Verdict: **Changes** (M1, M2) at 771c64812a23825a22f9cf467fe768f10223c5cf.
