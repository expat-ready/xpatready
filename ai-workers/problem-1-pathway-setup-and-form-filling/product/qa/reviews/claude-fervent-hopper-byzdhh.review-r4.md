# Review round 4 (diff only): PR #6891, CP1-ACTIVITY, head 65d4a32909af12bae193e6dc63e63014182a7f61

0 Important, 1 Nit, 0 Pre-existing

Scope: `git diff 6a3406e3d1 65d4a32909` only (3 files): the fix for CodeQL alert 116 (js/polynomial-redos, `api/src/platform/files/file-type.ts:188`), as the tech lead asked in PR comment 7711570984. This is a push after the round 3 Approve (9813143390), so it is a diff-only review of that push (REVIEW.md §6). Nothing outside this diff was read or raised.

## Checks

**(a) Same result, linear time.** `dropTrailingDots` (`file-type.ts:190`) walks back from the end over `.` and any code unit that `/\s/` matches, then slices once: linear. Checked in a scratch script (`/tmp/claude-0/s/626537040670/scratchpad/eq.mjs`) against `s.replace(/[.\s]+$/, "")`:
* all 65,536 code units, each alone, before and after a letter, before a dot, and doubled: 0 differences. The JS `\s` set is 25 code units (TAB to CR, space, U+00A0, U+1680, U+2000 to U+200A, U+2028, U+2029, U+202F, U+205F, U+3000, U+FEFF), all in the BMP, so a lone or paired surrogate is never dropped by either form;
* 300,000 random strings (0 to 9 units from dots, ASCII and Unicode spaces, U+FEFF, U+200B, U+180E, U+0085, lone and paired surrogates, letters): 0 differences;
* empty string and all dots: same; 1,000,000 spaces then `x`: 0.5 ms.
The order is kept (control and invisible characters removed, then the trailing run dropped, then `.trim()`), so `cleanBase` is unchanged in result. Root cause fixed, not the symptom: the backtracking pattern is gone from both places.

**(b) The second replacement, in `correctedName`'s extension loop (`file-type.ts:199`).** Same pattern, same polynomial class (CodeQL would have flagged it on the next scan of a long base before a known extension), and the same result by (a). It stays within "nothing else changes": no behaviour changes, it removes the same defect in the same file, and it is proved by its own check. A mutation that puts only this pattern back (`cleanBase` keeps the loop) is caught: 82 passed, 1 failed ("50,000 spaces before its known extension", 990.6 ms against 100). Keep it.

**(c) Exporting `cleanBase`.** No other module in `api/src` or `web/src` names it; it is a pure function with no state. Harmless.

**(d) The new checks fail on the old code and are not flaky.** Mutation run on a scratch copy (`/tmp/claude-0/s/626537040670/scratchpad/mut`, the repository untouched): old pattern put back in `dropTrailingDots` -> 81 passed, 2 failed (spaces then x: 1068.6 ms; spaces before `.pdf`: 2084.3 ms), matching the builder's report (1011 ms and 2094 ms). On the head, four runs: 83 passed, 0 failed, timings 0.1 to 2.6 ms against the 100 ms bound (more than 35 times headroom; the old code is 10 to 20 times over it). The pass case (`passport.exe. ` becomes `passport.exe`, plus three more) and the 10 edge names against a copy of the old function both pass.

**(e) PR body line.** Accurate: 5 new checks (two long names, the long extension name, the trailing-dots pass case, the 10 edge names), 83/0 on the head, mutation 81 passed 2 failed with those timings, and it states openly that the tabs case passes on the old code too because tabs are removed as control characters before that step.

## Findings

1. **Nit** (`tests/check_pff4_file_type.ts:197`, comment wording): "The old /[.\s]+$/ took about a second on 50,000 spaces or tabs before a last letter" — in `cleanBase` tabs never reach that step (removed as control characters), so the tabs check cannot fail; the PR body already says so. Fix: say "spaces" in the comment, or drop or relabel the tabs case as a regression case rather than a fail test. Not blocking: the spaces cases carry the fail test.

## Questions
None. Nothing left out of the tech lead's ask.

Reviewer: Approve 65d4a32909af12bae193e6dc63e63014182a7f61
