Title: screens: MINOR-BATCH-S2 — QA-177, QA-179, QA-186 fixed; QA-172, QA-178, QA-204, QA-304 closed with proof; 5 left open with reasons

No migration, no schema, no shared contract, no money or permission change. Screens minor batch (WAY-OF-WORKING: "Minor bugs go in one PR per area per day"), asked by the tech lead as MINOR-BATCH-S2.

## Explainer
What changed: three small things in the Studio now read right, and four older findings are shown not to happen any more:
1. Review and release (C5.x): the sentence counts the combinations' draft changes once: "3 draft changes across 1 combination and 73 library changes". Before, it said "76 draft changes … and 73 library changes", because the server's total already holds the library changes (QA-186).
2. The Source panel (C5.4): it fills in the item's own quote only when those words state the number. Otherwise the field starts empty and the hint says "Copy the words from the page that state 18." Before, it filled in words that do not state the number, and Save was then refused (QA-177).
3. "Needs you" (C11.10): each count now names its unit. Programs says "Needs you 5 combinations". To review says "Needs you · 10 items", and its other views say items too. Before, the same label carried two numbers with no unit (QA-179).
4. No code change, closed provisionally until qa confirms: QA-172 (no raw section key on any Questionnaires page), QA-178 (the header updates after Approve and release without a reload), QA-204 (Reset to the six takes 17–20 s, within "about half a minute") and QA-304 (the case check's link puts focus on the answer). Each has a proof line in the check, and it passes on main.

Why: twelve Minor findings in `qa/BUGS.md` assigned to screens.

What could break: (a) a check that reads the Programs chip or To review's counts as a bare number. Two did: `check_w1_programs_r3.cjs` (exact text) and `check_uxa2_to_review_browser.cjs` (number at the end). Both now expect the unit, and the others read digits only. (b) The Source panel: a number whose item quote states it is still filled in. `check_g1_source_register_browser.cjs` covers that and is run below. (c) Review and release's release guard still compares the server's total (`expectedChanges: d.changes`). Only the sentence changed.

## What and why
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md for the twelve IDs and their words ("library changes", "half a minute", "Needs you", "item_quote", "Download PDF copy", "add-back reason"); open PRs, records PRs included (#6885 MINOR-BATCH-S1 holds other QA rows; #6883 QA-1110 type scale; #6833 PL22-K5-PLAIN); main's code at e57e8e959; qa/BUGS.md. None.

Re-check on main e57e8e959 first (fresh isolated copy, configured checkpoint and the six):
* QA-186 still happens ("76 draft changes across 1 combination and 73 library changes").
* QA-177 still happens (the IMM 5476 line's minimum age 18: the field is filled with "Use of a representative (IMM 5476) … (if using an authorized representative)").
* QA-179 still happens ("Needs you 5" on Programs, "Needs you · 10" on To review, no unit).
* QA-172 does **not** happen: it was fixed on main on 3 Nov (b0544c4e74, 0fab07310c) and never closed. Its own check `check_qa172_plain_titles_browser.cjs` covers both parts (the `intended_work` section's title, an unasked fact's short name): 10/10. No snake_case key on any Questionnaires page on the checkpoint or the six either.
* QA-178 does **not** happen: after Approve and release the header reads "In Release 8 · draft matches the release" without a reload.
* QA-204 **no longer** happens: Reset to the six took 17.0 s (main) and 19.6 s (branch). The dialog says about half a minute.
* QA-304 **no longer** happens: focus lands on `DIV#a-<person>-person-passport_number`.
* QA-185, QA-187, QA-313, QA-319, QA-320 not changed (Questions below; the baton for three of them).

Plan, as built: `web/src/pages/release.tsx` (sum of the rows' changes); `web/src/components/source-panel.tsx` and the new `web/src/components/source-quote.ts` (`itemQuoteFor`, the engine's `statesValue`); `web/src/pages/programs.tsx` and `web/src/pages/to-review.tsx` (unit words, `data-needs-you-count` and `data-view-count`); `tests/check_minor_batch_s2.ts` (new); two checks updated for the unit (above); `qa/BUGS.md` statuses.

Kept clear of open PRs' files and lines: `web/src/runtime/filing-changes.tsx` (#6833), `web/src/runtime/forms.tsx` (#6883's lines), `web/src/runtime/questionnaire.tsx`, `web/src/pages/review.tsx`, `api/src/runtime.ts` (#6885, #6891), `api/src/core.ts` (#6888), `web/src/App.tsx` (#6866, #6883). `programs.tsx` is also in #6883, at line 526 only; this PR changes lines 310–314. No font size was changed (lane F1, QA-1110).

Card unchanged: wording inside existing pages and one panel; no module's paths, tables or entry points change.

Docs read: none (no new library API; `statesValue` is the repository's own engine function, already imported by the API).

## Done when
`studio/tests/check_minor_batch_s2.ts` exits 0 on a fresh isolated copy (21 lines). It fails on main e57e8e959: 9/14 of its browser and API lines pass there and every fix line fails; its two QA-177 rule lines import `web/src/components/source-quote.ts`, which main does not have:
* QA-186: Review and release reads "<rows' changes> draft changes across <n> combination(s) and <m> library changes", never the server's total.
* QA-179: Programs' chip reads "Needs you <n> combination(s)"; each To review view reads "<view> · <n> item(s)".
* QA-177: with the number missing a source and its item's quote not stating 18, the words field is empty and the hint says "Copy the words from the page that state 18." The rule itself (`itemQuoteFor`): a quote that states 18 is filled in as it is (pass), one that does not, or none, starts empty (fail case). Neither sample has a live number whose quote states it, so the pass side is read from the rule.
* QA-186 (break N2): with only library changes (the draft answered in the browser with no rows) the sentence starts "73 library changes", never "0 draft changes across 0 combinations".
* QA-177 pass case through the panel (review I1): the same line's quote made to state 18 starts filled in, with the hint "Filled in from the item's own quote, which states 18."
* QA-172, QA-178, QA-204, QA-304 (proof, PASS on main too): as in the re-check above. QA-172 also: its 3 Nov fix's own check `tests/check_qa172_plain_titles_browser.cjs` 10/10 exit 0 here (both parts of the finding).
US$0, live AI off. Stop after 3 tries on the same failing test, then "Question for the tech lead" here.

Mutation: the whole check was run on main's code (fresh copy s2, main's web build): 9/14, exit 1. Every fix line failed with main's words ("76 draft changes …", "Needs you 5", "Needs you · 10", the field filled with the non-stating quote).

## Checks and results
* `tests/check_minor_batch_s2.ts` on the branch (fresh copy, rebuilt web): 21/21 exit 0 (after the fresh reviewer's fix, head after 3b9d831b). On main's code (before the two rule lines were added): 9/14 exit 1.
* `npm run typecheck`: PASS, no new type errors (15 known). `graph.mjs --check` exit 0. `count-any.mjs --against origin/main` exit 0 (413 = base).
* `run-suites.sh --changed origin/main..HEAD` (158 suites chosen: the route-linked browser suites of the four changed pages, plus the smoke set): 30 run here so far, 0 FAIL lines; the rest run in the PR's own check when it is marked ready (P-371).
* The touched screens' own suites, each on a fresh copy: `check_g1_source_register_browser.cjs` 60/60 exit 0 (its review m6 line now reads QA-177's rule: filled only when the quote states the number); `check_w1_programs_r3.cjs` 26/26 exit 0; `check_uxa2_to_review_browser.cjs` 56/56 exit 0; `check_screen02_slice1.cjs` 63/63 exit 0; `check_setup_card_browser.cjs` 44/44 exit 0; `check_c1113_near_release_browser.cjs` 19/19 exit 0.

On the demo: after merge, at :4400, Review and release (/release) as the approver reads "N draft changes across 1 combination and M library changes" with N the combinations' own. Programs reads "Needs you 5 combinations"; To review reads "Needs you · 10 items". On a combination's Review and release tab, open a number without a source whose item quote does not state it: the words start empty. Cost: US$0, live AI off. Context share: about 40%.

## Review round 1 (04e043c549d79ecebd075da0e98c0efdc369511a): reviewer Changes, breaker Approve
* Reviewer I1 (the "filled in" side not tested through the panel): fixed. A browser pass case on the IMM 5476 line, its quote set to state 18 on the copy; it fails if `itemQuoteFor` returns "" or the hint goes.
* Reviewer I2 (QA-172's proof and record): fixed in the record. The row now cites b0544c4e74, 0fab07310c and their check (10/10 here).
* Reviewer Nit 3 (G1's own regex for "states 5"): kept. G1 is a .cjs and cannot import the TypeScript engine; its one quote has no 5 in any form, and the rule is tested against the engine in `check_minor_batch_s2.ts`.
* Reviewer Nit 4 and breaker N1 (a hint for a case that can no longer happen): fixed: "Filled in from the item's own quote, which states 18. Check it against the page."
* Reviewer Nit 5 (QA-178 is a timing finding; one run is thin proof): left to qa's confirmation; the proof line runs in every run of this check.
* Breaker N2 ("0 draft changes across 0 combinations and 1 library change"): fixed, with its check line (above).
* Breaker N3 (the server's stale-release refusal and the draft bar's "Review and release (83)" still count library changes in): left as it is. That number counts everything to release, library included. Question below.
* Pre-existing, not changed: the checkpoint's IMM 5476 quote holds "(opens in a new tab)" link text (forms import); the Programs chip reads "Needs you 0 combinations" while loading; `statesValue` counts digits inside dates and page numbers ("page 2" states 2), and a 600-character quote that "states" a number is filled into a 300-character field (no worse than before: every quote was filled in).

## Types check and fresh reviewer (3b9d831b)
* The PR's `types` check failed on 2ea46ab0 (TS2835): `source-quote.ts` imported the engine without its extension, and the API's tsconfig (nodenext) compiles it because the check imports it. Fixed in 3b9d831b (`states-value.ts`); `npm run typecheck` PASS, no new type errors (15 known).
* Fresh reviewer, whole head 3b9d831b: Changes, 1 Important. The hint said "Filled in from the item's own quote, which states 18" whenever the words equalled the item's quote, including a Changed number whose old source (and item quote) is about 17. Fixed: the hint keys on `itemQuoteFor(n)`, so words that do not state the number get "Copy the words from the page that state 18." New check lines (a Changed number with a 17 source and a 17 item quote) pass here; the reviewer reproduced the false hint on 3b9d831b.
* Pre-existing, not changed (the fresh reviewer's finding 2): a Changed number still starts with its old source's words, so Save is refused until the author types new ones. Same class as QA-177, for the changed state; main does the same. Question below.

## Questions
Question for the tech lead: QA-185 (the same combination's questions 272 / 195 / 165 / 77 / 153, forms 9 / 8 / 7). Which of these must be one number, and which only need their unit named, is a product choice (per role, applies or not, client or agent view). My recommendation: a short founder-agreed list of the unit per screen, then one screens row.

Question for the tech lead: QA-187 (400 words with no field, "duty" in 403s, the body checked before the person). It spans about 30 write routes, the shared `problemFromZod` in `contracts/programs.ts`, the 403 words in `api/src/core.ts` (open in #6888) and 6 other API files. My recommendation: its own row (API-WORDS) with forms, after #6888 merges.

Question for the tech lead: breaker N3. The draft bar's "Review and release (83)" and the stale-release refusal count library changes in, while the page's sentence now names them apart. My recommendation: keep the bar's one total (it is everything a release takes) and let qa say if it confuses.

Question for the tech lead: a new Minor row for the Changed-state prefill (fresh reviewer finding 2): "Write a new source" on a Changed number starts with the old words, which state the old number. My recommendation: qa logs it, and the next screens batch starts that field empty when the old words do not state the new number.

Question for the tech lead: the baton. QA-313 waits for #6833 (`filing-changes.tsx`), QA-319 for #6885 (`api/src/runtime.ts`, `questionnaire.tsx`), and QA-320 for #6883 (`runtime/forms.tsx`). My recommendation: a MINOR-BATCH-S3 once those three merge.

Note for qa (not a change here): on the six, Spouse or partner's Questionnaires "Who can be" note shows an internal path, "PR #413 research_notes/visitor-visa-and-six-combinations-research-2026-11-02.md Q3, Q9", in Sample data. It is a person-facing words finding for the six's sample text (forms), not QA-172.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKox8fhzNzm5zspyXpkZ
