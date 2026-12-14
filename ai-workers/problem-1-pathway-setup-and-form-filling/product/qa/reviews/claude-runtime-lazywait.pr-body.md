Title: qa: QA860-LAZY-WAIT keep the injected field out of <main> (find "/" checks)

**QA860-LAZY-WAIT (test-only fix to unblock main; may jump the queue, P-214).** Since #6866 (ADOPT-04) made routes lazy, `check_qa860_find_slash_tabs.ts` T4 times out (`TimeoutError` at `#qa860-other`). It failed both tries on #6780 run 49386733835 and on the first try of main run 49386158010. The cause: the test put its own text field into `<main>`, and the lazy route can remount `<main>` after the test has added the field, which drops it. Tests only: no app code, no route, no screen, no schema.

## The fix (the tests only)
* `check_qa860_find_slash_tabs.ts` T4: the "other field" now sits in a fixed box on `<body>` (`#qa860-other-box`), which React never renders. The find box's "/" listener is on `document` (`web/src/modules/platform/find/find-box.tsx:59`), so a field on `<body>` still tests BR-1's fail side. The expectation is the same: the "/" stays in that field (value `"/"`) and the find box does not take focus. The box is removed after T4.
* Asked by the tech lead (Lead 2, desk message 14 Dec): the same change in the two other checks that inject a find-"/" field into `<main>`:
  * `check_qa876_narrow_slash.ts` (its link and field)
  * `qa/check_qa876_find_late_frame_focus.ts` (its field)

  Both find their elements by id and send key events to them directly, so where the elements sit does not matter to what they check.
* **Not changed, for a follow-up row (asked: "otherwise list them"):** `check_pf18s_help_browser.ts:220`, `check_pl13_pay_sign_mobile_browser.ts:173`, `check_fo7s1_invoices_browser.ts:150` and `:254`, `check_fo7s2_card_browser.ts:310`, `check_fo7s2_pay_browser.ts:281`, `check_fo7s3a_p2_trust_browser.ts:295`, `check_fo7s3a_p3_trust_requests_browser.ts:299` and `check_fo7s3a_payments_trust_browser.ts:311`. Their planted element is the fail side of a scan that looks only inside `main`: axe with `"main"`, the `[data-figure]` scan, the PL-13 target measure. Moved to `<body>`, the scan would no longer see the planted fault, and each fail check would pass for the wrong reason. They plant on a page that has already been scanned and settled, not right after a navigation, and they pass today. If they need protecting, the safe change is a settle wait before the plant, kept inside `main`: Question for the tech lead, a follow-up row (proposed name QA860-LAZY-WAIT-2).

## Done when
* `check_qa860_find_slash_tabs.ts` passes 5 times in a row on a fresh isolated copy from current main 91b5e761 (`zsh studio/tools/isolated.sh runtime_lazywait 4491 start --ttl 60 PLATFORM_IDENTITY=local`, then `tsx studio/tests/check_qa860_find_slash_tabs.ts 4491 xr_studio_runtime_lazywait` ×5): **5 of 5, exit 0 each, 6/6 PASS each.**
* Putting the old injection back with a forced remount fails T4 (see Mutation).
* The two qa876 checks pass 3 times each on a fresh copy: `check_qa876_narrow_slash.ts` 3 of 3 exit 0 (3/3 PASS each), `qa/check_qa876_find_late_frame_focus.ts` 3 of 3 exit 0 (2/2 PASS each).

Stop after 3 tries. Tries used: 1.

Mutation: in throw-away copies of the check, `<main>` is replaced by a fresh copy right after the injection, just before T4's focus, as a lazy route remount does. With the old injection (`document.querySelector("main")?.prepend(i)`): exit 1, `TimeoutError` (the CI failure). With the new injection: T4 PASS (`{"value":"/","inBox":false}`), exit 0. The copies were deleted after the run.

## Checks
* `run-suites.sh --changed origin/main..HEAD` on b0b083f8ee: exit 0. `graph.mjs --check`: exit 0. `count-any`: 413 (same as base). ESLint on the 3 changed files: exit 0.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md for "LAZY-WAIT" and "qa860-other", and the files of every open PR for check_qa860/check_qa876; none.
Docs read: none (no new library API).
Breaker: no (test files only).
Cost: US$0 (no model call; live AI off).
On the demo: nothing changes.
Card unchanged: test bodies only; no entry point, table or test file added.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKKt7tLmxbNCovGusDJ
