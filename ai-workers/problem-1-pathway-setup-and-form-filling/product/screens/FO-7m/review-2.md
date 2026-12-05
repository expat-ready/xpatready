# Review round 2: FO-7m, the monthly trust check (AG-6-74; R1.58)

Reviewer: Opus 5.5. I did not build this. 4 Dec 2026. This round covers only the diff (REVIEW.md §6, P-277): `git diff 771c64812a23825a22f9cf467fe768f10223c5cf..b06da43408de27b2f96fff42a3e52370151369b4`, two commits, `dfc39c6b3` and `b06da4340`, six files. The branch has since gained `c3c68a080`, which adds only the round-1 records (review, break report, journey report) and no code. **Risky PR** (money, schema, migration): REVIEW.md §5 (LR-133, risky pull requests) applies.

**Summary: 0 Important, 3 Nit, 0 Pre-existing.** All four round-1 Important findings are fixed. The two round-1 Nits are fixed too.
**Journey score (reviewer role, the one score for this check): 9 / 10, no 0, pass.** Round 2's walk is added to `journey-test-reviewer-FO-7m-2026-12-04.md`.

## What I ran (never :4400; localhost only, US$0; :4471 left running)
* `npx tsx --tsconfig api/tsconfig.json tests/check_fo7m_monthly_check.ts` (scratch database, every migration): **34 passed, 0 failed**. Round 1 had 27.
* `tests/check_fo7m_monthly_check_browser.ts`, on my own fresh isolated copy on qa port :4475 (`isolated.sh fo7mr 4475 start … && … ; … stop`): **13/13 passed**. I stopped and dropped the copy afterwards.
* A scratch probe against the builder's :4471, using the API and a headless browser with clicks and keys. It is in my scratchpad and is not committed. It covered:
  * the bounds;
  * today's date;
  * the null note;
  * the CSV;
  * the tab arrows;
  * axe;
  * 375 px.

  It saved two insert-only rows on :4471 (note "j2 big": bank −20,000,000.00 with in transit 20,000,000.00), and those rows stay.
* I read the as-of function `money_monthly_parts` (`migration.sql:60-107`) to check the builder's equivalent-mutant claim for I2. It holds:
  * if the credit note's `created_at < a` cut is dropped on 21 Nov, `owed` becomes 40.00;
  * that adds 40.00 to the TRUST_APPLIED item (100 + 40 − 100) and 40.00 to the operating → trust item;
  * the two net to 0.

## Round-1 findings, each checked
* **I1 (overflow 500): fixed, root cause at the input.** The service now caps each typed figure at ±2,000,000,000 minor units (`service.ts:39`), and the screen uses the same cap (`contract.ts:16,48`). A sum the integer column cannot hold maps to 422 TOO_LARGE in words (`service.ts:148`); `problem()` is typed `never`, so the line throws. The test is "break M1 fail".
  * Seen on :4471: 2,000,000,001 gave 422 naming `bankBalanceMinor`.
  * Typing 25,000,000.00 in the screen gave "too large: at most 20,000,000.00" before any call.
  * Bank −2e9 with in transit 2e9 saved correctly (expected −1,999,983,050, which fits the column).
  * A firm whose total trust is CAD 21.47M or more still overflows `case_balances_minor`. That is the builder's question to the tech lead (Questions), not a finding.
* **I2 (two To move sources untested): fixed.** DW4 has four cases (`check_fo7m_monthly_check.ts:224-257`):
  * the sign of the WRONG_ACCOUNT item (trust → operating, added) and of OVERPAID_TO_TRUST (operating → trust, taken away);
  * a move dated 27 Nov;
  * the cut on 20 and 21 Nov;
  * agreement with `money_to_move` over all three sources, including one operating → trust item.

  The builder's two named mutants would fail these cases. The credit note's own cut is a true equivalent mutant (above).
* **I3 (screen untested): fixed.** `tests/check_fo7m_monthly_check_browser.ts` covers B1 to B6 as the brief's DW9 names them:
  * the journey;
  * the note;
  * figures that change while the page is open;
  * keyboard and tab arrows;
  * axe at 0 serious;
  * 375/1024/1440 px;
  * trust off with no "Monthly check" text.

  It passed 13/13 on my own copy.
* **I4 (who saved): fixed.** The history read joins `platform_staff` inside the firm (`service.ts:57-58`) and returns `savedByName`.
  * The history column is "Saved by", showing the name and then the day.
  * The CSV has `saved_by_name`. Seen: "Representative (Sample)" on screen and in the CSV.
  * The test only weakly proves this (N2).
* **N1 / breaker M2 (silent refusal): fixed.** On NOTE_NEEDED the page shows the server's words in the notice, opens the note field and fetches the parts again (`page.tsx:55-58`; browser B3, where the figures reloaded to CAD 174.50).
* **N2 / breaker m8 (tabs): fixed.**
  * The tabs have arrow keys, a roving `tabIndex`, `aria-controls` and `aria-labelledby` (`page.tsx:189-199`).
  * Seen: ArrowRight moved to USD (selected and focused) and wrapped back to CAD.
  * axe found 0 serious issues.
* **Breaker m1, m3, m5:** checked in the diff.
  * m1: a null in a note gives 422 on the note field.
  * m3: the Saved day is now the browser's local day.
  * m5: the service refuses `day >= firm's today` (`service.ts:134`), and the trigger refuses `as_of > now()` (`migration.sql:122`). Both are tested in DW3 fail. On :4471, today's parts and today's save both gave 422 in words, and the date field's `max` was 3 Dec.
* **The builder's "not done, with reason" (m4, m6, m7, m9, m10):** these are outside this diff, so round 2 raises nothing on them (REVIEW.md §6). The questions go to the tech lead (below).
* **Migration edit:** the trigger change sits in this PR's own unmerged migration. It is still add-only and uses `CREATE OR REPLACE`. Nothing on `main` has applied the earlier text.

## New findings in the diff
**N1. Nit: the history row mixes two date styles.** The Statement date reads "30 Nov 2026" (`day()`), but the Saved cell reads "Dec 4, 2026", because `page.tsx:144` uses `toLocaleDateString("en-CA", …)`.
* Bug class: inconsistent format (D2, words).
* Fix: format the local date with the page's `day()`, for example `day(localYmd(c.savedAt))`.

**N2. Nit: the who-saved test passes without a name.** `check_fo7m_monthly_check_browser.ts:103` only asserts that the `[data-monthly-saved-by]` cell is not empty. The cell always holds the date, and it falls back to "A staff member", so the check passes even when `savedByName` is null. The API suite never asserts `savedByName`.
* Bug class: test proves nothing (weak assertion).
* I confirmed the fix by hand (:4471, screen and CSV), so this does not block.
* Fix: assert `/Representative \(Sample\)/` in that cell, or `s1.body.savedByName` in DW1.

**N3. Nit: one DW4 clause compares a read with itself.** At `check_fo7m_monthly_check.ts:250`, `a21.waitingToMoveMinor - (await parts(…"2026-11-21")).body.waitingToMoveMinor === 0` is always true. The case name's "on 21 Nov, before the credit note, nothing is owed back" rests on that clause, and it is the equivalent mutant noted above.
* Bug class: tautological assertion.
* Fix: drop the clause and the claim from the name, or assert the 21 Nov waiting figure against `before20` plus its expected change.

## Questions (left-out work, for the Lead to row, P-582)
* **Bigint money columns (from I1):** a firm whose trust in one currency is CAD 21.47M or more cannot save a check (the answer is a 422 in words, not a 500). Should FO-7a's `*_minor` columns become bigint? The tech lead decides.
* **Carried from the builder's answers:**
  * m4: the screen's today comes from the browser, not from the firm's zone;
  * m6: only the first 50 checks show;
  * m7: the currency tabs are fixed at CAD and USD (needs a read of the firm's trust currencies);
  * m10 and round-1 step (5): the check's CSV inside FO-7r's period export.

  Each needs a row or a recorded "accepted". m9 (a direct insert may pick any cut-off within the window) is recorded in the break report.

## Could not check
* A real screen reader.
* The intended user's own walk (D17 and D20 stay with the founder).
* Full `ci` on the head.

Reviewer: Approve b06da43408de27b2f96fff42a3e52370151369b4
