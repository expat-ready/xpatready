# Break report: R1.75 part 2c (PF-29c, "My Tasks, Unassigned and handover"), round 2

Head **ccb868726e071e0bed8e0b6b75ddeaf7427ca727**. This round re-attacks the diff since round 1's 4c7b9b29.

How it was run:
* a clean `git archive` of the head in the scratchpad;
* the round-1 harness (`…/scratchpad/break_p2c.mts`) plus a new round-2 block;
* a scratch database built from every migration, run twice and dropped both times;
* port :4400 never used.

## Round-1 items re-checked
| Item | Round 2 |
|---|---|
| M1: 500 on titles like ①, 〇, 々, 🄁 | **Fixed.** Title, category, edit and cancel reason are now 422 on the field. |
| m1: a keyed repeat refused after a merge | **Fixed.** The repeat after the person was merged answers 200 with the first task. |
| m3: My Tasks total undercounted past 200 | **Fixed** for the count: 251 items give `totalCapped: true`. `limit` is still not applied to after-filing items, so `limit=1` returns 200 of them. Accepted as part of the cap. |
| m4: a closed case's items still listed | **Fixed.** Not listed; complete answers 404. |
| m2, m5, m6 | Kept with reasons in `pr-p2c-body.md`. Re-run: unchanged. Not counted again. |

## New findings

**M1-r2 (Major). Under the NOT VALID checks, a task saved before this migration with a title the table now refuses cannot be changed: each change is a 500.**
* What I did:
  * Rebuilt the round-1 situation the way NOT VALID allows it: dropped the three checks, inserted rows the part 1 service could save, then re-added the checks NOT VALID.
  * The rows: "Call the client" plus a trailing Hangul filler; "①"; a title with a leading blank braille; "Legacy pad" plus a trailing Hangul filler.
  * Part 1 trimmed with `String.trim` and accepted `\p{N}` alone, so rows like these can exist. The migration's own comment (I2) gives that reason.
* Expected: Done, Assign, Take and a priority change work, or at worst a field 422.
* Actual:
  * `GET` → 200, and My Tasks → 200.
  * Each of these → **500**, because PostgreSQL checks the whole new row on any UPDATE, even an unrelated one:
    * `POST …/complete`
    * `POST …/assign`
    * `POST …/take`
    * `PATCH {priority}`
    * **`POST bulk` reassign with one such row among normal ones**: the whole batch is refused, all or nothing.
  * Only a `PATCH` that also sends a clean title succeeds.
* Where:
  * migration.sql:26-30, the NOT VALID checks;
  * service.ts:346, the `change` update, and the same update in `take` (:285);
  * bulk.ts:74.
* Fix direction (for the lane, not done here): tidy the title and category on any update, or map 23514 to a 422 naming the title. Either way, say in the body that such rows need their title fixed.

## Attacks that held
* **Service vs table drift:**
  * A fuzz of about 1,050 unique 1-3 character titles and categories. They were drawn from the boundaries of every stripped block: enclosed and dingbat digits, CJK symbols, U+1F100-1F10C, variation selectors FE00-FE0F, E0101 and the Mongolian FVS, combining marks and enclosing keycap, superscripts, letterlike symbols, Hangul fillers, blank braille, no-break spaces, ZWJ/ZWNJ, astral letters and tags.
  * Result per run: 734-782 got 201, 276-299 got 422, **0 got 500**.
  * Named cases, accepted (201): "①"+U+0301; "々a"; an inner Hangul filler ("a"+U+3164+"b"); U+0301+"①"; Hangul compatibility jamo; a kanbun digit; cuneiform and Aegean numbers; counting rods; math bold A; segmented digit; Coptic and North Indic numbers.
  * Named cases, refused (422): "①"+VS16; "①"+U+E0101; "①"+Mongolian FVS; a Kangxi radical; U+2E80; "a"+tag space.
  * `PATCH` of a title and category to the same characters → 200.
* **The early repeat path (m1's fix):**
  * The same key from another person, with the same body or another one → 422 IDEMPOTENCY_KEY_REUSED. That tells them the key is in use in their own firm, and nothing else: no id, title or assignee.
  * Another firm with that key → treated as a new request (201 for its own body; 422 when it names a staff member it does not have). Two rows, one per firm.
  * An invalid body or an extra field on a repeat → 422 before the key is looked up. The owner's repeat → 200.
  * 20 parallel keyed creates with an assignee → one row, one 201, nineteen 200s, **one** notice.
* **Notice label:** a title of 200 astral characters → the label is cut to 100 code points (199 UTF-16 units) and listed.
* **The rest of round 1, re-run unchanged:**
  * key races, firms, quoting, a header sent twice, the trigger;
  * scripts and blank tricks; the merge chain (64 against 65, cycle); the savepoint;
  * routes on an after-filing item id; ended rows;
  * notices (bulk, back and forth, lost access, archived);
  * zones in mixed case and as aliases.

Verdict: **changes needed**. One Major (M1-r2: tasks saved before the migration with now-refused titles give a 500 on every change, and one such row blocks a whole bulk action). All round-1 items are fixed or kept with reasons.
