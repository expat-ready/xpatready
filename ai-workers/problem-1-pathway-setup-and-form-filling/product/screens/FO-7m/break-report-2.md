# FO-7m (the monthly trust check): break report, round 2

Branch `claude/beautiful-ramanujan-ohnzcn` at `b06da43408de27b2f96fff42a3e52370151369b4`. The checkout's head is c3c68a0, which only adds records. Running copy :4471 (`xr_studio_runtime_fo7m`), 2026-12-04 at about 04:15–04:40 UTC. The firm zone is America/Toronto (no `platform.time_zone` row) unless stated. The browser runs at 1440 px in Toronto unless stated.
Scope: round 1's M1 and M2, the new code (savedByName, "the day must have ended", the tabs) and the other fixes (m1, m3, m5, m8). m4, m6, m7, m9 and m10 were left on purpose and are not reported again.

**Left on :4471** (all insert-only):
* CAD deposits: 169.50 on 20 Nov, 5.00 on 25 Nov, 1.00 on 26 Nov, 5.00 dated 4 Dec 04:2x UTC, and 50.00 on 10 Nov for one person.
* That person's invoice and a 50.00 withdrawal (12 Nov), two move batches (30.00 on 29 Nov, 10.00 on 28 Nov) and an undo of the first, dated 30 Nov.
* **USD 30,000,000.00 in trust** (two 15,000,000.00 deposits, 10 and 20 Nov). Every USD check from 20 Nov on now answers TOO_LARGE, as designed.
* About 15 checks, several with probe notes and forged `saved_by` values ("user-R", an upper-case id, another firm's staff id, `=HYPERLINK("x")`).

Settings changed and put back: `platform.time_zone` (inserted, then deleted); user-T's name and status (restored, including `updated_at`).

Local sign-ins as user-R, O, S and T replaced any open sessions of those users ("Signed in elsewhere").

## Findings

No Blocker. No Major.
**m-a (Minor): after an M2 refusal, the form asks for a note on a 0.00 difference. Typing one letter hides the field, and that letter is saved as the check's permanent note.**
Cause: `needsNote` also holds while `noteError` is set (`page.tsx:49`), and submit then demands a note (`:64`). `noteError` is cleared only by typing in the note field (`:113`) or by a successful save. It survives a new bank figure and a new date.
Reproduce at 1440 px:
1. On 30 Nov, type the expected figure, 214.50. The difference is CAD 0.00.
2. Insert a 1.00 deposit dated 26 Nov by SQL.
3. Save → refused: "…differs … by CAD -1.00". The figures reload: expected 215.50, difference −CAD 1.00. Correct.
4. Retype the bank figure as 215.50. The difference is CAD 0.00, but the note field stays. Save → "Add a short note about the difference." and nothing is sent (scratchpad `r4-zero-needs-note.png`).
5. Type `a`. The note field disappears at once. Save → 201, stored `note='a', difference_minor=0`.

The same happens after picking another date (r3, case C). Reloading the page clears it. Expected: once the reloaded difference is 0.00, no note is asked for.

**m-b (Minor): the TOO_LARGE words blame the wrong figure when only the difference overflows.**
The text at `service.ts:40` says "each amount and the expected balance must be below 21,474,836.47". Reproduce on USD, 15 Nov, with case balances 15,000,000.00 and `bankBalanceMinor:-700000000` plus a note → 422 TOO_LARGE. Bank (−7M) and expected (15M) are both inside the limit; only the difference (−22M) is not. The screen's own cap says "at most 20,000,000.00", so the two limits are worded differently.

**m-c (Minor): the refusal notice writes "CAD -5.00" (ASCII hyphen, minus after the code).** The table next to it writes "−CAD 5.00" (`service.ts:93`, `decimal()`). Cosmetic.

**m-d (Minor): the Saved column now mixes date formats.** Statement dates read "30 Nov 2026". The saved date reads "Dec 4, 2026" (`toLocaleDateString("en-CA")`, `page.tsx:144`). The day is the browser's, not the firm's (the same root as m4, left on purpose).

**m-e (Minor): "who" is hidden below 1024 px, including 200 % zoom.** The cell is `hidden lg:table-cell` (`page.tsx:144`). At 720 px with 2× scale, `data-monthly-saved-by` is not visible, and only the CSV shows who saved a check.

**m-f (Minor): a renamed staff member's old checks show the new name.** The name is looked up live (`service.ts` COLS). A rename or a deactivation changes the "who" shown on past, insert-only checks. `saved_by` (the id) is still in the CSV, so nothing is lost; this is recorded only.

**m-g (Minor): arrow keys now switch tabs at once and drop the typed figures.** `CheckForm key={cur}` (`page.tsx:201`) remounts the form. Type 12.34, then press ArrowRight and ArrowLeft on the tabs: the bank field is "". Home and End do nothing; that part of the pattern is optional.

## Re-tests of M1 (overflow → 500): held
API cases on 30 Nov, CAD (all with a note):

| Request | Result |
|---|---|
| bank ±2,000,000,001 or 3,000,000,000 or 1e10 | 422 on the field |
| in transit 2,000,000,001 | 422 on the field |
| bank and in transit both 2,000,000,000 | 422 TOO_LARGE |
| bank −2,000,000,000 | 201 |
| bank −2e9 with in transit 2e9 | 201 |
| bank 2,000,000,000 | 201 |
| −0 | 201 |

Case balances seeded by SQL (USD):
* 15M: bank 1,500,000,000 → 201; bank −2e9 or −7e8 with a note → 422 TOO_LARGE.
* 30M (`case_balances_minor` 3,000,000,000):
  * parts reads 3,000,000,000 (bigint, no error);
  * bank and in transit both 2e9 (expected 1e9, which fits) → 422 TOO_LARGE, from the column;
  * a direct insert as xr_app → refused.

In the UI:
* "20,000,000.01" → "That amount is too large: at most 20,000,000.00."
* USD 20,000,000.00 → the note is asked for first, then the notice shows TOO_LARGE.
* −20,000,000.00 → TOO_LARGE in the notice.

No 500 anywhere. Not tested: an int4 overflow inside the CHECK at `migration.sql:43` (case + waiting > 2^31 while expected fits). It would also reach TOO_LARGE through the same regex.

## Re-tests of M2 (stale figures at 1440 px): held, apart from m-a
* **Deposit recorded meanwhile** (5.00 on 25 Nov after typing 169.50 with difference 0.00): Save → 422. The notice "Not saved" (role=alert) shows the server's words. The note field opens, and the figures reload to 174.50 / −CAD 5.00. Nothing is saved. With a note it saves (scratchpad `r2-A.png`).
* **Move recorded meanwhile** (a 10.00 batch with transfer date 28 Nov, after typing 194.50 with difference 0.00, saved with Enter): refused. Waiting reloads 20.00 → 10.00, expected 184.50, difference 10.00. Note field and notice shown, nothing saved, focus kept (`r3-B.png`).
* **Undo recorded meanwhile**: the form stayed in the m-a state, so it was not tested cleanly.

## What else held
* **savedByName.** These `saved_by` values all give null, shown as "A staff member":
  * another firm's staff id (user-S);
  * an actor id ("user-R");
  * an upper-case uuid, or a trailing space;
  * `=HYPERLINK(...)`.

  A deactivated staff member's name still shows. A bidi or formula name in the CSV goes through `cell()`, and the RLO prefix stops a formula. Firm B (user-S) gets 404; the Case Officer gets 403 on history and POST.
* **The day must have ended** (parts for 2, 3 and 4 Dec):

  | Firm zone (local time at the test) | Earliest date refused |
  |---|---|
  | Pacific/Kiritimati and Etc/GMT-14 (4 Dec 18:16) | 4 Dec |
  | Etc/GMT+12 (3 Dec 16:16) | 3 Dec |
  | Pacific/Pago_Pago (3 Dec 17:16) | 3 Dec |
  | America/St_Johns (4 Dec 00:46) | 4 Dec |

  In every zone the dates before that answer 200, and every `asOf` is the zone's midnight. The trigger refuses a direct insert of 3 Dec with `as_of` 4 Dec 05:00Z ("has not ended"). The screen's `max` (2 Dec in a Toronto browser) agrees with the API.
* **m1.** `"a\u0000b"` and `"\u0000"` → 422 on the note; a `null` note → 422 "must be text".
* **Tabs (m8).** Only the selected tab is a Tab stop (tabIndex 0/−1). ArrowRight and ArrowLeft select, focus and wrap. `aria-labelledby` follows the selected tab. An arrow key in the bank field does not switch tabs. Switching tabs no longer drops the page to Loading (one probe).
* **Layout.** No sideways scroll at 1024 px or at 720 px with 2× scale.

Not run: `tests/check_fo7m_monthly_check*.ts`, because they call `/opt/homebrew/.../psql`, a Mac path.

Verdict: **Approve** at b06da43408de27b2f96fff42a3e52370151369b4 (no Blocker or Major; seven Minor).
