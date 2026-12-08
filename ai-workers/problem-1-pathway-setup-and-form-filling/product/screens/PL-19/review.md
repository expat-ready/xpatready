# PL-19 NUMBERS-AGREE: Fresh reviewer (whole head 644331f3b0)

**1 Important, 2 Nit, 0 Pre-existing.** Journey score **9 / 10** (passes). **Verdict: Block** (REVIEW.md wording: Changes; one small fix).

I had no earlier round on this PR (REVIEW.md §6). I read the whole change (`git diff 8dcbd81389 644331f3b0`), and most closely the two commits after the approved 1fcde81ee2 (8479430259, 644331f3b0). I used my own isolated copy `rev4_pl19` on :4438 (runtime range, never :4400). Live AI was off, US$0, and the copy is stopped.
Ran on my copy: `tests/check_pl19_numbers_browser.cjs 4438` **13/13**; `npx tsx tests/check_setup_checklist.ts 4438 xr_studio_rev4_pl19` **87/87**; my own walk of the six at 1440 px and an empty draft at 1024 px (axe clean, no sideways scroll; `journey-test-reviewer-2026-12-08.md`, last section); `graph.mjs` (G3 415, G6 23 workspace-wide, nothing new from PL-19).
Not a risky PR (§5): no money, permissions, schema, CI or merge rules.

## The question: is leaving "Nothing to release yet" out of the one count right?
**Yes, the count is right, and no number disagrees.** It matches UX-A part 2 review n3 ("1 problem blocks release (first: Nothing to release yet)" on an unstarted pathway reads like a defect). It also keeps UX-A1 review m2 / F8 (the tile reads "no rule or check problems"). And it follows the V3 B1 pattern: a step's own work is said apart, not counted as a problem.
* **One definition.** `counts.blocking` is the draft errors plus `releaseLineProblems` (`engine/setup-checklist.ts:160`, `api/src/programs.ts:283`). `blockers.n` adds up the same two lists (`programs.ts:300`). Neither list ever held the empty line (`draftProblems` has no `contentProblems`).
* **Checked in every place on Reset to the six.** Visitor visa reads 7 everywhere. Express Entry stream reads 1 everywhere (the no-document-line box). The four empty drafts (Study permit, LMIA inside Canada, Spouse, High-wage) read 0 everywhere: no badge, step 5 "Not released yet", the tile "no rule or check problems", and Review's card 0.
* **To review.** A row shows only for Visitor visa ("7 problems to fix before release"). The empty state counts the four as "4 combinations have nothing to release yet". `notSetUp` (`review-queue.ts:87`, `n === 0 && empty`) is the old `n === 1 && empty`, moved by one.
* **No place shows 1 for an empty draft while another shows 0.** The hole is in the words on Review and release (finding 1), not in a number.

## Findings
1. **Important: on an empty draft, Review and release says nothing blocks release, beside an error that blocks it.** Bug class: count left behind (the same class as round 1 I1). Seen on 4 of the 6 sample pathways.
   * **What a person sees:** the card says "0 draft changes; no problem blocks release" (`web/src/pages/review.tsx:85`). The list header says "1 warning (shown and recorded)" (`review.tsx:108`, `otherBlocks` drops `nothing_to_release` at `:84`), right above a red **error** row "Release · Nothing to release yet …". Submit is disabled with "Fix the problems first" (`review.tsx:146`, `errors.length`). The submit API answers 400 "Fix 1 problem before submitting: Nothing to release yet …".
   * **What changed:** at 1fcde81ee2 the card, the header and the server all said 1. This diff takes the line out of the count but does not say it apart, as the forms to map are ("· 7 forms to map").
   * **The cause:** the count now leaves out a line that `studio.problems` and submit still treat as an error, and nothing on the tab says it in its own words.
   * **Tests:** none fails, because `check_pl19_numbers_browser.cjs` sums only the header's numbers, and those are 0 on both sides.
   * **Fix (keeps F8 and the count):** when the draft's errors hold `nothing_to_release`, the card says "nothing to release yet" in place of "no problem blocks release" (UX-A n3's "Not set up yet: nothing to release"). Then either the line leaves the counted list for its own box, as `no_form_line` and `no_document_line` already do (`review.tsx:94-95`, with Find forms / Add a form), or the header names it ("nothing to release yet · 1 warning").
   * **Test to add:** on an empty draft, the card never says "no problem blocks release", and every error row is named in the header or a box.
2. **Nit: "nothing_to_release" is spelt out by hand** in `web/src/pages/review.tsx:84` and three tests. The constant is `NOTHING_TO_RELEASE` in `api/src/studio.ts:125`. Bug class: duplicated magic string. Move it beside `NO_FIELD_MAP` in `engine/` or `contracts/` and import it, so a rename cannot quietly put the line back in the header.
3. **Nit: a stale contract comment.** `contracts/review-queue.ts:60` still says `notSetUp` is the combinations "whose only blocking problem is 'Nothing to release yet'". Since this diff that line is no blocking problem at all. Reword it to "nothing to release yet and no problem that blocks release" (bug class: stale comment).
* The earlier rounds' Nit 1 ("no problem blocks release · 7 forms to map", fresh reviewer 1fcde81) and round 1 Nit 6 (To review's own phrasing) still stand. I refer to them here and do not raise them again. Finding 1's fix may cover the first.

## Earlier Important findings (all rounds)
Round 1 I1 (two counts on Review) is fixed for drafts with content; finding 1 is its empty-draft case, made by this diff. Round 1 I2 (the strip contradicted the next step), round 1 I3 (the count came from another list) and round 2 finding 1 (Live read "Nothing to do") are still fixed. I checked them in code: `engine/setup-checklist.ts:54,230`; `programs.ts:217-218`. The suites ran green on this head.
The test changes since 1fcde81 are sound. `check_x1_tabs_focus_browser.cjs` makes a real blocker when the sample has none, and the parity checks leave out `nothing_to_release` on both sides, as the definition does. The flipped next step ("Confirm who can apply" for the author on all six, with the waiting words for the others) matches round 2's fix.

## Scorecard (screen-review)
D1 requirement fit: Met (one count in the five places) · D2 data integrity: Met · D5 stability: Met · D8 orientation: Met · D9 flow: Met · D10 words: Partly (finding 1) · D11 feedback: Partly (the header counts 1 warning above an error row) · D12 visual: Met · D13 accessibility: Met (axe clean on the empty Review at 1024 px; no sideways scroll) · D14 team look: Met · D15 speed: Met (catalogue cold 867 ms on 150 combinations) · D16 testability: Partly (no empty-draft Review check) · D19 closure: Met · D3, D4, D6, D7, D18: N/A · D17, D20: simulated only.
BIC-01 to BIC-20 (EXPERIENCE §6): N/A. This is a Studio (content) screen, not case-side.

## Questions (left-out work, P-582)
* The fresh reviewer's question on 1fcde81 stands: the expert's own "Confirm who can apply" (P-176 Q1) needs its own row.

## Could not check
I used scripted headless Chromium, not a visible browser. I did not check a real screen reader, 200 % zoom, or an intended user's unaided walk (D17/D20, the founder's). I did not re-run B83, screen01, x1 or qa119 (the builder reports them green on this head). I did not build an empty draft that has draft changes (my rule add was refused, 400). The card would then read "N draft changes; no problem blocks release" with Submit refused, which is finding 1 again.

## Earlier rounds (history)
* Round 1, 67f96a4f69: Changes (I1 two counts on Review, I2 strip against next step, I3 count from another list). All three were fixed in 7518d273ac.
* Round 2, 054cfaabf2: Block (a Live pathway with only people open read "Nothing to do"). Fixed in 1fcde81ee2.
* Fresh reviewer, 1fcde81ee2: Approve (0 Important; Nit "no problem blocks release · N forms to map"; P3 red tile, P4 strip links for others).

**Verdict: Block** (fix 1).

Reviewer: Request changes 644331f3b091b7393c0d65de22115fc01ce62920
