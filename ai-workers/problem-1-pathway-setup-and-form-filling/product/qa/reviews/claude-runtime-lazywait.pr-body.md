Title: qa: QA860-LAZY-WAIT keep the injected field out of <main> (find "/" checks)

**QA860-LAZY-WAIT (test-only fix to unblock main; may jump the queue, P-214).** Since #6866 (ADOPT-04) made routes lazy, `check_qa860_find_slash_tabs.ts` T4 times out (`TimeoutError` at `#qa860-other`). It failed both tries on #6780 run 49386733835 and on the first try of main run 49386158010. The cause: the test put its own text field into `<main>`, and the lazy route can remount `<main>` after the test has added the field, which drops it. Tests only: no app code, no route, no screen, no schema.

## The fix (the tests only)
* `check_qa860_find_slash_tabs.ts` T4: the "other field" now sits in a fixed box on `<body>` (`#qa860-other-box`), which React never renders. The find box's "/" listener is on `document` (`web/src/modules/platform/find/find-box.tsx:59`), so a field on `<body>` still tests BR-1's fail side. The expectation is the same: the "/" stays in that field (value `"/"`) and the find box does not take focus. The box is removed after T4.
* Asked by the tech lead (Lead 2, desk message 14 Dec): the same change in the two other checks that inject a find-"/" field into `<main>`:
  * `check_qa876_narrow_slash.ts` (its link and field)
  * `qa/check_qa876_find_late_frame_focus.ts` (its field)

  Both find their elements by id and send key events to them directly, so where the elements sit does not matter to what they check.
* **Not changed, listed for a follow-up row (proposed QA860-LAZY-WAIT-2), as allowed by the ask's "otherwise list them":** in all eight, a plant dropped by a remount makes its fail check fail loudly; none can pass falsely. So the risk is a flake, not a hidden fault. Kept out of this main fix so it stays small and runs fast.
  * Plants that must stay inside `main`, because their scan is scoped to `main` (axe via `serious()` / `axe(q, "main")`): `check_pf18s_help_browser.ts:220`, `check_fo7s1_invoices_browser.ts:254`, `check_fo7s2_card_browser.ts:310`, `check_fo7s2_pay_browser.ts:281`, `check_fo7s3a_p2_trust_browser.ts:295`, `check_fo7s3a_p3_trust_requests_browser.ts:299`, `check_fo7s3a_payments_trust_browser.ts:311`. For these, the safe change is a settle wait before the plant.
  * Plants whose scan reads the whole page, so the plant could move to `<body>`: `check_fo7s1_invoices_browser.ts:150` (the `[data-figure]` scan, `:127`) and `check_pl13_pay_sign_mobile_browser.ts:173` (the target measure reads `document`). For PL-13, the plant goes on `<body>` in normal flow, not in a fixed box: a fixed box would hide the planted 600 px width from the sideways-scroll check.
  * Two of them plant right after a navigation (`goto` plus one `waitFor`), the same shape that failed in qa860, so they go first: `check_pl13_pay_sign_mobile_browser.ts:171-173` and `check_fo7s3a_payments_trust_browser.ts:309-311`.

## Done when
* `check_qa860_find_slash_tabs.ts` passes 5 times in a row on a fresh isolated copy from current main 91b5e761 (`zsh studio/tools/isolated.sh runtime_lazywait 4491 start --ttl 60 PLATFORM_IDENTITY=local`, then `tsx studio/tests/check_qa860_find_slash_tabs.ts 4491 xr_studio_runtime_lazywait` ×5): **5 of 5, exit 0 each, 6/6 PASS each.**
* Putting the old injection back with a forced remount fails T4 (see Mutation).
* The two qa876 checks pass 3 times each on a fresh copy: `check_qa876_narrow_slash.ts` 3 of 3 exit 0 (3/3 PASS each; again 3 of 3 after the Nit fix), `qa/check_qa876_find_late_frame_focus.ts` 3 of 3 exit 0 (2/2 PASS each).

Stop after 3 tries. Tries used: 1.

Mutation: in throw-away copies of the check, `<main>` is replaced by a fresh copy right after the injection, just before T4's focus, as a lazy route remount does. With the old injection (`document.querySelector("main")?.prepend(i)`): exit 1, `TimeoutError` (the CI failure). With the new injection: T4 PASS (`{"value":"/","inBox":false}`), exit 0. The copies were deleted after the run.

## Review
* Diff-only reviewer, round 1 on 2bec89375a: Changes, 1 Important, 1 Nit.
  * Important: the body's reasons for the untouched plants were partly wrong. Fixed: the list above, with the scope and after-a-navigation facts as the reviewer found them in the code.
  * Nit: `m?.prepend` on a div that was just created. Fixed: `m.append(a, i)`.
  * The reviewer confirmed: T4 cannot pass vacuously (`slashOpens` asks only whether the key came from a text field), and the qa876 checks make no pointer clicks and compare focus by identity.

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
