Title: tests: NIGHTLY-RED-1218 (c75) — the case-page check waits for the lazily drawn Review section before it counts Open Review

Fixes the c75 red on https://github.com/expat-ready/xpatready/pull/7680 (pr-suites `parts (2)`, job 154937396854) and on merge-queue batch #7728 (run 50265552934, `shard (39)`, job 155035518655). Test only: `prototype/studio/tests/check_c75_review_page_browser.cjs`. US$0, live AI off. No product change.

## Explainer
What failed: "case page: the Review panel has Open Review" (36/37), on main and on #7680's head alike.

Root cause (the check is wrong, not the product): since PL-1 (#5893) the case page draws each section below the Overview lazily: a "Loading Review" skeleton (`[data-case-section-loading]`, `web/src/runtime/case-lazy.tsx`) until the Overview's reads answer, at the latest after 1.5 s (`OPEN_ALL_AFTER_MS`). The check's `settle()` waits only for `aria-busy="true"` and `.animate-spin`, and the skeleton has neither. So `link.count()` ran while the Review section could still be a skeleton: 0 links, FAIL. The next line, `link.focus()`, auto-waits, which is why every later step passed. It is a race on timing, so it passes or fails by machine speed: 11 "passed only on retry" runs in 7 days (flaky.mjs, run 50265570328's kind job) and it is on the automatic quarantine list.

The fix: wait for the Review section's own panel (`[data-case-section="review"] [data-findings]`, up to 30 s), then still demand exactly one `[data-open-review]`. The FAIL line now also says how many "Loading Review" skeletons were left. The check is as strict as before: a missing or doubled link still fails (mutation below).

Which merge made it red: none in one step; PL-1's lazy sections (#5893, 8 Dec) made the count racy; ADOPT-04's 802bf36725 fixed the same kind of wait in bk4a and w1, not here.

## Plan
1. Duplicate check. 2. Reproduce on main and on #7680's head. 3. Fix the wait. 4. Run the suite three times. 5. Mutation. 6. Review.

## Done when; stop after 3 tries
`check_c75_review_page_browser.cjs` passes three times in a row on main + this fix (`run-suites.sh --only`), and a product without the Open Review link still fails it.

## Checks and results
* Before, origin/main 05cf50c940, `run-suites.sh --only check_c75_review_page_browser.cjs` (each run its own fresh isolated copy): run 1 **36/37, exit 1**; run 2 **36/37, exit 1** (both "case page: the Review panel has Open Review").
* Before, #7680's head 36ad71e5a1: run 1 **36/37, exit 1** (same line); run 2 **37/37, exit 0**.
* After, origin/main 05cf50c940 + this fix: run 1 **37/37, exit 0** (74 s); run 2 **37/37, exit 0** (74 s); run 3 **37/37, exit 0** (71 s).

Mutation: `openLink` removed from the case page's FindingsPanel (`web/src/runtime/cases.tsx:580`), web rebuilt → **exit 1**, "FAIL case page: the Review panel has Open Review — skeleton left: 0" on both tries; reverted.
Duplicate check: searched open PRs and branches for c75 / "Open Review" / lazy-section waits; #7680's comments name c75 as a race for qa; no other fix.
Docs read: Playwright `locator.waitFor` and `locator.count` (count does not wait; waitFor does).

On the demo: nothing changes.
Cost: US$0.

## Review
Round 1 (independent reviewer, fresh context, read-only) on 0d41961ba65bc78448ff407132771aa9b111d7f9: **0 Important, 1 Nit. Approve.** Root cause confirmed from `case-lazy.tsx` (the skeleton has no `aria-busy`/`.animate-spin`; `count()` does not wait). Not weaker: the link is in the panel header regardless of the findings query, `=== 1` is kept, and a section that never opens throws at 30 s → FAIL. The selector `[data-findings]` is exact, and `data-case-section="review"` is unique (`cases.tsx:580`). No pipeline file changed.
* Nit (left as is): the "skeleton left" count is read after the wait, so it is almost always 0; it helps only when the panel draws without its link.

Reviewer: Approve 0d41961ba65bc78448ff407132771aa9b111d7f9

## Questions
None. Pipeline note (not changed here, for the founder): see the L4 finding on #7680.
