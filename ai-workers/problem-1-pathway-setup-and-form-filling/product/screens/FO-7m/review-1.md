# Review round 1: FO-7m, the monthly trust check (AG-6-74; R1.58), schema + routes + screen Money → Monthly check

Reviewer: Opus 5.5. I did not build this. 4 Dec 2026. Head `771c64812a23825a22f9cf467fe768f10223c5cf` against `origin/main` `0d7984712`. **Risky PR** (money, schema, migration): REVIEW.md §5 (LR-133, risky pull requests) applies, so each Important is fixed or resolved with a one-line reason before Approve. Bars: row FO-7m (task-spec), brief `design/briefs/FO-7m.md`, concept `screens/fo-7s-money/concept-trust.md` (h).

**Summary: 4 Important, 2 Nit, 0 Pre-existing.** **Verdict: Ship after fixes (Changes).**
**Journey score (reviewer role, the one score for this check): 8.5 / 10, no 0, pass:** `journey-test-reviewer-FO-7m-2026-12-04.md`.

## What I ran (the builder's copy on :4471, never :4400; nothing stopped; localhost only, US$0)
* `check_fo7m_monthly_check.ts`: **27 passed, 0 failed**. Unchanged neighbours: `check_pf12_walls` 110/0, `check_fo7mv_move_list` 45/0, `check_prisma_schema` 8/0, `check_fo7a_money_schema` 122/0.
* A scratch Playwright probe (headless Chrome, clicks and keys only; it is in my scratchpad and is not committed):
  * the main path at 1440 px, and a difference that asks for a note;
  * keyboard only at 1024 px; widths 400, 1024 and 512 (200 % zoom);
  * axe WCAG 2.2 A/AA on three states;
  * a Case Officer opening the page;
  * a very large bank figure.
* Each journey saved checks into :4471's database: 169.50 with difference 0, and 189.50 with a note. Checks are insert-only, so those rows stay.
* `node product/tools/graph.mjs`: the page `/money/monthly-check` is in no test, and no test is linked to its routes (the suite calls them through a helper the graph does not follow).

## Done when (Lead's lines), each with its proof
1. **AG-6-74's worked figures 169.50 + 0 − 5.22 − 0 = 164.28 save with difference 0:** proved by DW1 pass and fail. The 5.22 comes from a stand-in fee function the test installs (choice c).
2. **A CAD 20 difference without a note asks for one:** proved by DW2, both at the route (422 NOTE_NEEDED) and in the trigger.
3. **An earlier date uses balances at that date:** proved by DW3. It covers 23:59 and 00:01 in the firm's zone, a move's transfer date, and an undo the day after.
4. **Two currencies give two checks:** proved by DW5.
5. **A saved check refuses update and delete:** proved by DW6 (UPDATE, DELETE and TRUNCATE are refused).
6. **Firm A never reads firm B's checks:** proved by DW8, through the route and under PF-12's wall (firm separation in the database) as `xr_app`.

## Builder's choices, judged
* **(a) The parts come from one function, `money_monthly_parts`, a copy of `money_to_move` as of a date.** Accepted. I read it line by line against `20261116133000_fo7a2_ledger_rules:422-447`: the same three sources, the same open amount, and the same `> 0` filter. Only one of the three sources is tested, though: **I2**.
* **(b) No foreign key to `money_payment_settings`; the trigger checks it instead.** Accepted. The table is insert-only and a settings row is never deleted.
* **(c) Fees not yet covered is a stub that returns 0.** Accepted: R1 has no fee source (P-567 (3), no card into trust).
* **(d) A refusal answers 422, not the brief's 400.** Accepted: this follows the repo's PF-28 rule.
* **(e) The export is the check's own CSV, not an 8th kind in FO-7r's export.** Accepted, as left-out work (see Questions).
* **(f) Both currency tabs always show, and shortfalls are "now".** Accepted: no existing read says which currencies a firm holds trust in. The list is honestly titled "Clients below zero now", and the concept says those balances are already inside Case balances.
* **(g) A save can race an uncommitted deposit.** Accepted. The row stores what the database counted when it was saved, and a statement date is normally a closed day.
* **The migration:** add-only, with one new table and new functions. The PF-12 wall matches the other money tables: a forced policy, the `0_pf12_firm_first` trigger (it runs before `money_monthly_check_write` by name), and the trigger function owned by `xr_wall_reader`. The `GRANT/REVOKE CREATE` pair is as in `20261202233700`.

## Issues, ranked
**I1. Important: a bank figure or in-transit amount of CAD 21,474,836.48 or more passes validation, then the save fails with a 500.** The screen then shows "Something went wrong on the server".
* Bug class: unchecked bound (integer overflow).
* Where: `api/src/client-money/monthly-check/service.ts:37-38`. `MAX_MINOR = 99_999_999_99`, which is 9,999,999,999 minor units, against an `INTEGER` column (`migration.sql:31-37`; maximum 2,147,483,647). The comment "inside the database's integer" is wrong. `web/.../monthly-check/contract.ts:45` accepts up to 9 digits.
* Seen: `POST` with `bankBalanceMinor: 3000000000` (and with `inTransitMinor: 3000000000`) answered **500 both times**. The browser probe typing 30,000,000.00 got the same.
* The difference can also overflow when a bank figure near the limit has the opposite sign.
* Fix:
  * bound both inputs so that `bank − expected` always fits in an integer, for example ±1,000,000,000 minor units (CAD 10 million, Sample);
  * use the same bound in `signedCentsOf`;
  * add a test case: 3,000,000,000 gives 422 naming `bankBalanceMinor`.
  * (The `*_minor` columns must stay integer: `check_fo7a_money_schema.ts:115`.)

**I2. Important: the as-of copy of `money_to_move` is tested for one of its three sources only.**
* Bug class: untested branch, so the test does not prove the claim.
* Where: `migration.sql:94-103`, the `WRONG_ACCOUNT` source (with its `cleared_at < a` and `RETURNED` cut-offs) and the operating → trust source (credit notes owed back, `c.created_at < a`, subtracted). Nothing seeds either. The agreement test (`tests/check_fo7m_monthly_check.ts:160-162`) uses only TRUST_APPLIED trust → operating.
* Why it matters: the brief's DW4 names the directions. A wrong sign, or a cut-off dropped from either branch, would pass all 27 cases.
* Fix: seed a WRONG_ACCOUNT correction on a cleared payment and an OVERPAID_TO_TRUST credit note. Then assert:
  * the sign of each (trust → operating added, operating → trust taken away);
  * that today's parts equal `money_to_move`;
  * that a statement date before the credit note does not count it.

**I3. Important: the screen has no test.**
* Bug class: untested screen.
* Where: the brief's part 3 names `tests/check_fo7m_monthly_check_browser.ts` (DW9). It is not in the diff, and the graph lists `/money/monthly-check` with no test.
* Why it matters: breaking any of these would pass CI:
  * the note field opening only when there is a difference;
  * Save waiting for the note;
  * the menu item hidden while trust is off;
  * the saved check appearing in the history.
* Fix: add DW9 as the brief names it: the journey, the note, keyboard only, axe, widths 375/1024/1440, and a text scan with trust off finding no "Monthly check". Choice (e)'s CSV button can ride on it.

**I4. Important: the history does not say who saved each check.**
* Bug class: concept element missing.
* Where: `web/.../monthly-check/page.tsx:188-196`. The columns are Statement date, Bank, Expected, Difference, Note, Saved (a date only).
* The rule: concept (h) says "History: every saved check (date, bank figure, expected, difference, note, **who**)", and AG-6-74 rule 4 says "saved with the date, the person". The API returns `savedBy` as `staff:<uuid>`, which is not a name a person can read.
* Fix: return the staff member's display name in the history read and show it in the "Saved" column, for example "4 Dec 2026 · Representative (Sample)". The CSV's `saved_by` should be the name too.

**N1. Nit: in a rare case the note error is hidden, and Save seems to do nothing.**
* Bug class: silent failure.
* Where: `page.tsx:104,110,163`. If the server finds a difference that the cached parts did not show (a late move batch dated on or before the statement date, or choice (g)), the 422 NOTE_NEEDED sets `noteError`. The note field only renders when the client's `needsNote` is true, so nothing shows.
* Fix: on NOTE_NEEDED, refetch the parts and show the note field, or put the server's detail in the "Not saved" notice.

**N2. Nit: the currency tabs use `role="tab"` without the tab keyboard pattern.**
* Bug class: incomplete ARIA pattern.
* Where: `page.tsx:240-246`. There are no arrow keys, no `aria-controls` and no roving `tabIndex`. Tab still reaches both, and axe reports 0, so this is not blocking.
* Fix: add arrow keys and `aria-controls`, or drop the tab roles and use a two-button toggle with `aria-pressed`.

## Questions (left-out work, for the Lead to row, P-582)
* **Step (5)**: the check's CSV is not part of FO-7r's period export. Name the follow-up row.
* **Brief part 1 and part 2 gates**: the PR joins three parts into one, 864 lines; `pr-size.sh` will say so. Also, `REVERSAL_SHORTFALL` (FO-7v part 1) is not on `main`, so the red list uses current shortfalls, not as-of ones. Confirm both are fine.
* **Concept "one tab per currency the firm holds trust in" (choice f)**: this needs a read; it is a row, not a finding.

## D1–D20 (short; D17 and D20 simulated only)
* **Met:**
  * D2 words and D3 states (loading, empty "No check saved in USD yet", error, saved);
  * D5 keyboard; D6 accessibility (axe 0 at 1440 and 1024, and on the note error); D7 layout (no sideways scroll at 400, 1024 and 512);
  * D9 concurrency (insert-only; parts recomputed in the trigger); D10 authorisation (403 without the key, 404 with trust off, PF-12); D12 visual; D13 sources shown;
  * D15 migration (add-only, with a rollback note); D18 speed (figures in 418 ms); D19 scope.
* **Partly:**
  * D1 concept fit (I4);
  * D4 errors (I1, N1);
  * D8 data (I1);
  * D11 tests prove the claims (I2, I3).
* **N/A:** D14 and D16 (no AI, no files).
* **Simulated only:** D17 and D20.

## BIC scorecard (EXPERIENCE.md §6)
This is a firm-side money screen, outside §6's case-side scope, so it was scored for reference only. Screenshots are in the reviewer's scratchpad, not committed.
* **Met:** BIC-01-12 and BIC-14-19. Evidence:
  * one task and one primary Save;
  * the parts with their sources;
  * a clear saved notice;
  * no dead end;
  * hints on both inputs.
* **Partly:**
  * BIC-13, error clarity: I1 gives a generic 500;
  * BIC-20, quality: I1, I4, N1 and N2.

## Could not check
* A real screen reader.
* An intended user's own walk (D17 and D20 stay with the founder).
* `JOURNEY_STRICT=1` LCP and CLS: I wrote no committed suite.
* Full `ci` on the head.

Reviewer: Changes 771c64812a23825a22f9cf467fe768f10223c5cf
