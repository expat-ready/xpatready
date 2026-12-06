# FO-15s: answers to round 1 (review.md on 89970405a0, break-report.md on 89970405a0)

Each finding once: fixed (with its test) or a reason. Commit: the one after 89970405a0 named in the PR's review rounds.

## Reviewer
* **I1 (tests prove three fixes):** fixed. New checks in `check_fo15s_assessment_browser.ts`: M2 (an answered fact emptied and run again is removed, the card names it with its Answer link); M1 (`history?limit=1` after two programs: `current` 2, `items` 1); B1 (the Owner's board load asks no `/assessment/` route).
* **Nit 1 ("7e" clears silently):** fixed: a number field the browser cannot read (`validity.badInput`) is refused at the field ("Enter a number, for example 3, or leave it empty."), focused, nothing sent; test "nit 1 fail".
* **Nit 2 (board read cost, 20,000 cap):** fixed with breaker M2 (below).
* **Nit 3 (note says "Not answered yet" after typing):** fixed: the note says "Saved when you run." / "Cleared when you run…"; test "nit 3".
* **Pre-existing (factor labels; graph G3 for routes built by `base()`):** not this row; factor labels belong to AS-1c (the port's ScoreLine has none). Named as follow-ups in the PR.
* **Questions:** concept §2 updated to `assessmentBadge` and `current`. The Agreement line is the tech lead's.

## Breaker
* **M1 (long word widens the page):** fixed: reasons, missing answers, overrides, reviews and History wrap anywhere; test: an override and a review with a 476-character word, History open, no sideways scroll at 375, 1024 and 1440.
* **M2 (badge drops past 20,000 runs; slow list):** fixed: `badgesOf` is one SQL read of only the newest live run per person and program (DISTINCT ON), with its newest override and missing keys: no cap, no full result loaded; test: 21,000 newer runs on another prospect, P1's list badge equals its own badge and the list answers under 1 s.
* **M3 (Run turns a stored "maybe" into No):** fixed: Run sends only the answers the person changed in the form; a stored value the form cannot show appears as "<value> (as stored)"; test "breaker M3".
* **M4 (target size at 375 with 7+ links):** fixed: each Answer link is at least 24 px high (WCAG 2.5.8); test: axe at 375 on a card with every Ontario fact missing.
* **Minor "3e" deletes:** fixed (reviewer nit 1).
* **Minor focus to Reason when the server asks:** fixed (focus moves to the Reason field).
* **Minor "run before" from loaded pages:** fixed: read from `current` (every program's current run).
* **Minor "Show older" focus drop on the last page:** not fixed: the button leaves when nothing older remains; focus falls to the page. Recommend a follow-up minor-bugs line (one per area per day), not this PR.
* **Minor "maybe" note says Answered:** fixed by M3 (the value is shown "(as stored)", so "Answered." is true).

## Round 2 (review-r2.md on f104e65a24, verdict Block: one new Important)
* **I1 (a number box holding "7e", once emptied, stays refused):** fixed: Run reads each number box's `validity.badInput` itself (never only the flag onChange set), and an `onInput` lifts the flag; test "review r2 I1": "7e", emptied with the keyboard, Run goes and the emptied answer is cleared.
* **Nit 1 (no test for focus to Reason after the server's 400; `ranBefore` from `current`):** `ranBefore` is proved by J7 (the Reason field shows before Run, read from `current`); the focus path runs only when the server knows of a run the screen does not (a run from another window after the sheet opened), which this check does not stage; left as is, said here.
* **Nit 2 (leftover `open` prop):** fixed: RunSheet has no `open` prop; the panel passes `sheet.opening`.
* After round 2 the next review is a fresh reviewer's whole-head review (REVIEW.md §6), posted as `Fresh reviewer: <verdict> <head>`.
