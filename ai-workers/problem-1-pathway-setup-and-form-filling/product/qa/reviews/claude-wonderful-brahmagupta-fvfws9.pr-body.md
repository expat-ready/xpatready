Title: screens: PL-22-K4 — Program structure: the retire reason on the control, and the tree stacks at 375 px

## Explainer
What changed: on Program structure, the title's (i) tip now also holds the intro line and the level legend, word for word (Lead 17), so they no longer sit above the tree. The grey "Can't retire yet … See where used" sentence no longer sits under every row. The greyed Retire (or Delete) button carries that same reason: it shows when you hover or focus the button, with "See where used" inside it, and a screen reader announces it as the button's description (`aria-describedby`). Below 640 px each row stacks (the name on its own line, then the status and Edit · Retire under it), so at 375 px the page no longer scrolls sideways (it was 473 px wide).
Why: founder A631 ("for your recommendation, yes"), PL-22a audit K4 (UX-9): the sentence repeated on 9 of 14 rows put 412 words in the first screen (S-B D3 5, D1 7) and the tree scrolled sideways at 375 (D11 3). Ledger A630.
What could break: (1) a person who looked for the reason under the row now finds it on the button (hover or focus); keyboard users reach "Where used" through Edit, which opens the same panel as "See where used" did (the link inside the reason is for the mouse; it was `tabIndex=-1` before too); (2) the shared `RowAction` gains an opt-in `reasonOnControl`; the other pages that use it (library, forms, documents, sources) are unchanged and keep their visible line; (3) under 640 px the column headings are hidden (they no longer match the stacked row; they were `aria-hidden`).

## What and why
Row PL-22-K4 (`product/BACKLOG.md`; Decisions A631, A630 (ledger `screens/PL-22a/ui-decision-ledger.md`), P-993 (3), P-994). Built from origin/main 6ef3b81535 on its own branch; PL-22-K5 (#6660) touches the case Overview only, so no overlap and no merge of it here (Lead 16's brief).

Duplicate check: searched `BACKLOG*.md` (the row itself and its sibling PL-22-K5), open PRs and branches for `PL-22-K4`, `K4`, `retire reason`, `UX-9` (none but #6660, the case page), `main`'s code (`BlockedLine` under every Program structure row; no reason on the control), `qa/BUGS.md` (no retire-line or 375 bug on S-B). None.

Plan: (1) `components/lifecycle/index.tsx` `RowAction`: an opt-in `reasonOnControl` puts the reason in the control's tooltip with "See where used" inside it, and a hidden copy of the same words that `aria-describedby` names (so the description exists whether or not the tooltip is open, and for a reader without author rights too); `className` for grid placement; (2) `components/status.tsx` `Tip`: an optional `label`, the words a screen reader gets for a tip that holds a control; (3) `pages/structure.tsx` `Row`: `reasonOnControl`, no `BlockedLine` under the row, and a stacked grid under 640 px (name full width; status and actions on the next line; tree indents and block margins smaller); (4) the test; (5) the module card rows.

Touch list: `studio/web/src/components/lifecycle/index.tsx`, `studio/web/src/components/status.tsx`, `studio/web/src/pages/structure.tsx`, `studio/tests/check_w1_structure_browser.cjs`, new `studio/web/src/components/MODULE.rows/PL-22-K4.md`, new `studio/web/src/pages/MODULE.rows/PL-22-K4.md`, new `product/screens/PL-22-K4/` (shots, measurements).

Docs read: @radix-ui/react-tooltip@1.2.16 hoverable content (`disableHoverableContent` defaults to false, so a pointer can move onto the content) and the trigger's own `aria-describedby` (`context.open ? contentId : undefined`, overridden by the child's prop through Slot), from the package's own `dist/index.mjs` in node_modules (no Context7 here; radix-ui.com is not on this network).

## Done when
`studio/tests/check_w1_structure_browser.cjs` exits 0 on a fresh isolated copy, and S-B is re-scored by an independent reader with the PL-22a method:
* the retire sentence appears 0 times in rows (the tree's visible text has no "Can't retire" or "Can't delete");
* the reason is announced by a screen reader: axe passes, and a test reads the greyed control's `aria-describedby` and fails if the reason text is missing (mutation below);
* words in the first viewport at 1440 down from 412;
* no sideways scroll at 375 (Tree and List);
* S-B D3 ≥ 8, D11 ≥ 8, D1 ≥ 8 for the K4 part (K2's control sizes stay with K2);
* the configuration suites and the golden journeys still pass.
Stop after 3 tries, then "Question for the tech lead" on the PR.

Mutation: the test was run against a build with the reason's words removed from the hidden copy (`<span id={reasonId} hidden>` left empty): it failed 3 lines ("a greyed Delete; its reason is announced through aria-describedby", "R3-4 … naming it, in plain words", "focus on the greyed control shows the same reason"), 143/146; restored, 146/146.

## Measured (the PL-22a method, `shoot.cjs` from `screens/PL-22a/design/early-look/method.md`, S-B only, the finished story, the configuration author)
| S-B | before (origin/main 6ef3b81535) | after (this branch) |
|---|---|---|
| words in the first viewport, 1440 (the method's count) | 412 | **248** (259 after round 1) |
| visible words above the first row, 1440 | not measured | 59 (98 after round 1) |
| words in the first viewport, 375 | 95 | 87 |
| rows showing the "Can't retire / delete" sentence | 9 of 14 | **0** |
| page width at 375 (sideways scroll) | 473 px (yes) | **375 px (no)** |
| axe serious + critical, 1440 / 375 | 0 / 0 | 0 / 0 |
| words in the first viewport, 1024 | not measured | 184 |
Numbers: `product/screens/PL-22-K4/shots/measure-*.json`. Screenshots are git-ignored (`screens/**/*.png`), so they stay on this copy; the 1440 before is `screens/PL-22a/design/early-look/S-B-before.png`.

## Checks and results
* `check_w1_structure_browser.cjs`: **148/148, exit 0** on b943f2af6f (fresh isolated copy). The I1 step failed first on the old code ("click true · space false", 147/148).
* Configuration suites, `run-suites.sh --only` on 250f2702bc, each on its own copy: c113_full_trail 12/12, w1_structure 81/81, w1_structure_path 28/28, w1_structure_r3 41/41, forms_s4_library_browser 114/114, k13_names_browser 125/125, screens_qa_1029_browser 64/64, uxa3_status_words_browser 24/24, w1_qa51_52_54 21/21, w1_s1s2_fix 30/30, w1_structure_browser 146/146, w1_visual_system 24/24: **exit 0**. After round 1's fix (`aria-describedby` only when greyed, which reaches every `RowAction` page), on b943f2af6f: forms_s4_library_browser 114/114, k13_names_browser 125/125, w1_visual_system 24/24, **exit 0**.
* After the header trim (140f43cb74), the same 12 configuration suites: 11 PASS, including w1_structure_browser 149/149. forms_s4_library_browser failed one speed line ("Forms first view under 1 s": 1107 ms) while the reviewer's copy ran on the same 4 cores. That page is not touched by the commit; re-run alone, 114/114, exit 0 (load 1.8).
* Golden journeys, `run-gj.mjs` on ee296fa825 (the build commit; round 1 changed only the opt-in tip and the greyed describedby): **GJ15 2/2, GJ6 6/6, GJ4 10/10**, each exit 0. GJ11 is not passing on main (`passing: false`) and was not run. None of the packs opens Program structure.
* `run-suites.sh --changed` selects ALL (`status.tsx` is used by the shell), so per `/next` §4 I ran the touched files' suites (above); the PR's check runs the rest.
* `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = base; `pr-body-check.py` exit 0.
* Walk like a person at 1440 and 375 (the configuration author): Program structure, a hover and focus on a greyed Retire shows why, "See where used" opens the Edit panel's Where used, and Edit opens the same panel from the keyboard.

## Review
Round 1 (screen-reviewer on 250f2702bc, `screens/PL-22-K4/review.md`; journey score 8.5/10): **Changes**, 2 Important, 2 Nit, 1 Pre-existing.
* I1 (a click, Enter or Space on the greyed control closed its reason) is fixed in b943f2af6f: `Tip keepOnPress` ignores Radix's close on press while the trigger is hovered or focused, and blur, pointer leave and Escape still close it. Two fail-first steps were added.
* I2 (D3 is 7, not ≥ 8) is under Questions.
* Nit 1 (the test header still said "visible text") is fixed in b943f2af6f.
* Nit 2 (at 375 the tooltip covers the row's name) is not changed: Escape dismisses it, and `Tip` has no side option; a `side` prop would reach every tip.
* Pre-existing (a working action's tooltip was not its description, because of an explicit undefined `aria-describedby`) is fixed in b943f2af6f: the attribute is now set only when the action is greyed. It sits on a line this PR already edits.
* I2: on Lead 17's ruling (A630: every scored dimension at 8 or more; a lower bar needs the founder, P-254), 140f43cb74 moves the intro line and the level legend, word for word, into the title's info tip. The count line and the column headings stay. A new test step checks the move. This was try 2 of 3.

Round 2 (same reviewer, diff since 250f2702bc, plus the independent S-B re-score with the PL-22a method): **Approve 140f43cb741aad24281e31d10da0730c775e8a1d**, 0 Important, 1 Nit; journey score 9/10.
| S-B | before (audit) | round 1 | now | ≥ 8 |
|---|---|---|---|---|
| D1 Polish, K4 part | 6 | 8 | 8 | yes (the whole D1 stays 7 until K2's control sizes land) |
| D3 Cognitive load | 5 | 7 | **8** | yes |
| D11 Responsive | 3 | 8 | 8 | yes |
| Weighted | 6.0 | 6.5 | 6.6 | |
* The reviewer flags D3's 8 as "the low edge". The method's raw count (248) is about double the rubric's ~120, but the excess is the 12 tree rows in view; only 59 words of page text sit above the tree.
* Round 2's Nit: `Tip keepOnPress` ignores every close while the control is focused, not only the press's own close. After a click, moving the pointer away leaves the reason open until Escape or blur, and with one greyed control focused, hovering another shows both reasons. Both reasons are correct and Escape or blur clears them. This is not changed here, because a fix is a new push and a third round (needs the Lead's line); it can be a follow-up: ignore only the close from the press itself.
* Round 1's Nit 2 (at 375 the tip covers the row name) is still open, as round 1 records.

On the demo: after merge, open Program structure at :4400 as the Configuration author: no grey sentence under the rows; hover or Tab to a greyed Retire to read why, with "See where used"; narrow the window to a phone width: the rows stack and nothing scrolls sideways. Cost: US$0, live AI off. Context share: about 40%.

## Questions
* **Answered (Lead 17): D3.** Do not accept 7; trim the header in this PR (done in 140f43cb74; D3 is now 8). Earlier question, kept for the record: S-B D3 is 7 after K4 (independent reader), short of the row's "D3 ≥ 8". Words at 1440 went from 412 to 259 (about 197 visible). 98 of the visible words are above the first row: the intro line, the count line, the level legend and the column headings, none of which the row names. **Recommendation:** accept D3 7 for K4 on the row's own measures, and carry the header block to a small follow-up row (K4b, or into K3). The other option is to allow a trim here, for example folding the legend and the intro into the title's info tip, which needs your word on the copy. Try 1 of 3; nothing changes for D3 until you answer.
