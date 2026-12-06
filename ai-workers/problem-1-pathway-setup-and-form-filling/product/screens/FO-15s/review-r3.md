# FO-15s review, push after the fresh reviewer's Approve (diff only)

0 Important, 1 Nit, 0 Pre-existing

PR expat-ready/xpatready#5263, branch claude/peaceful-dirac-c7bj4b. Scope (REVIEW.md §6, a push after Approve):
`git diff f17faf2b1a43ca4ba297b73c2575ca31ed8c532f f0a076cdf05337aedda8e398ad345ef601191956` only (f17faf2 differs from
the fresh reviewer's cea7705854 by records only). Five files, 18 added, 17 removed. Nothing outside that diff is raised.

## What the push fixes, and whether it is the root cause
CI's `fast` job failed two sweeps on f17faf2:
* **B148 words (P-236: the case check's outcome words are Qualifies / Can't tell yet / Does not qualify).**
  `web/src/modules/front-office/assessment/contract.ts:6,15` now takes the three words from
  `contracts/case-check-words.ts` (the one source the API, the engine and the rest of the web read) and adds only the
  badge's own "Not assessed". **Root cause:** the panel no longer has words of its own, so a later change to P-236's
  words reaches the card, the history, the override sheet and the badge together. Every user of the words in the module
  goes through this one map (`assessment-panel.tsx:55,88,89,112,161,188,193`, `badge.tsx:11`); `grep` for
  "Likely eligible / Possibly eligible / Not eligible" in `web/src` finds nothing.
* **BK-2 fold-outs (P-447 (2): one shared fold-out, no raw `<details>/<summary>`).** `assessment-panel.tsx:124,157`
  now use `FoldOut` for Rules and History. **Root cause:** the shared piece is used, not a lint exception.

## Checks run (this reviewer, on f0a076cdf0)
| Check | Result |
|---|---|
| `npx tsx --tsconfig api/tsconfig.json tests/check_b148_words.ts` | 13/13 passed |
| `npx tsx --tsconfig api/tsconfig.json tests/check_bk2_fold_outs.ts` | 16/16 passed (FoldOut 50, FoldArrow 23) |
| `npx eslint src/modules/front-office/assessment` (web) | clean |
| `npx tsc --noEmit -p web` | clean |
| `check_fo15s_assessment_browser.ts 4571 xr_studio_review_fo15s` on my own fresh isolated copy (:4571, stopped after; database and files removed) | 56/56 passed, exit 0 |

## The points asked
* **data-rules / data-history kept.** `FoldOut` spreads the rest of its props onto `<details>`
  (`web/src/components/fold-out.tsx:23-25`), so `data-rules`, `data-history` and `className` land on the `<details>`
  as before (plus the shared `data-fold`). The test's `[data-rules] summary` (`check_fo15s_assessment_browser.ts:114`)
  and `[data-history] summary` (`:152`, `:298`) locators still find the `<summary>`: the browser run above clicks all
  three and passes.
* **Keyboard unchanged.** Still native `<details>/<summary>`: reachable by Tab, toggled by Enter or Space, announced
  expanded or collapsed by the browser. The only addition inside `<summary>` is the arrow, `aria-hidden`, so the
  accessible names ("Rules (n of m met)", "History (n runs)") are the same. The `cursor-pointer` the old summaries
  set by hand now comes from `FoldOut`. The browser run's axe passes stay clean.
* **No other concept word or rule lost.** In `concept.md` only the outcome words change: BR-6's example ("engine:
  Qualifies", now matching the card's lower-case "engine:", `assessment-panel.tsx:89`), BR-9's badge words, §5 Copy and
  J2. BR-1 to BR-10, J1 to J5 and every other line of copy are as before. The PR body's badge line follows. In the test,
  only expected words change (J1's label, BR-9's regex, J3's "engine: Qualifies", J5's map); the outcome checks still
  read the `data-outcome` codes, and the override still picks its option by value (`:161`), so no assertion got weaker.
  The J5 map writes the words out rather than importing them, which is right for a test: it checks the screen against
  P-236, not the code against itself.
* **Import path.** `../../../../../contracts/case-check-words` from `web/src/modules/front-office/assessment/` resolves
  to `studio/contracts/`, the same file the other web users reach with `../../../contracts/…`; the file has no imports
  ("so the web, the API and the engine all read this file"), and `tsc` and the Vite build in the browser run accept it.

## Findings
1. **Nit** (process note in product copy), `product/screens/FO-15s/concept.md:58`: §5 Copy now says "CI's B148 sweep on
   #5263 caught the first draft's older words". That is history, not copy; the concept should say what the screen says.
   Fix: keep "Outcome words (P-236, `contracts/case-check-words.ts`)" and leave the history to git and the PR. Not
   blocking (REVIEW.md §3).

## Questions (left-out work, P-582)
None. The engine and API tests that still say "Likely eligible" in their test names (`tests/check_as1s_scores.ts`,
`tests/check_as2a_cited_gates.ts`, `tests/journeys/j_107.ts`) are outside this diff and name codes, not screen words.

## Journey test
Diff-only round on a words and markup push: not re-run as a full journey. The fresh reviewer's journey score on
cea7705854 (`review-fresh.md:56`, **9/10, pass**) stands as this check's one journey score; the push changes only the
words shown and the fold-out markup, and the scripted FO-15s journeys J1 to J5 pass 56/56 on f0a076cdf0 (above).

Verdict: Approve f0a076cdf05337aedda8e398ad345ef601191956
