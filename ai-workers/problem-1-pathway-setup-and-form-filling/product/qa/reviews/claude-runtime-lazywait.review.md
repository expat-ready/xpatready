# Review: claude/runtime-lazywait (QA860-LAZY-WAIT), round 1

Reviewed head: 2bec89375ad370337d05567ab917fc1e988e7a93, base origin/main 91b5e761fa (`git diff 91b5e761fa..HEAD`, 4 files).
Tests only. No app walk and no journey score: no screen changes, and the request says not to walk the app.

**1 Important, 1 Nit, 0 Pre-existing**

## What holds
1. **T4 still tests BR-1's fail side and cannot pass vacuously.** `find-box.tsx:57-59` listens on `document`. A keydown on
   `#qa860-other` bubbles from the body-level box to `document`. `slashOpens` (`find-words.ts:72-78`) decides by
   `e.target.closest("input, textarea, select")`, which does not depend on where the element sits. If the guard broke, the
   listener would `preventDefault` and `focusBox()`, so the value would be `""` and/or `inBox` true, and T4 would FAIL. If
   `.focus()` missed the field, the key would hit body, the box would open and T4 would FAIL. The box is removed after T4,
   and no `slash()` click on `main` (600,400) comes after it, so nothing clicks the fixed box.
2. **qa876 narrow (390 px):** there are no pointer clicks. N1/N1s use `link.focus()` plus a keydown dispatched on the
   link. N2 dispatches on body, then calls `other.focus()`. `focusBox`'s late try (`find-box.tsx:49-50`) compares by
   identity (`a === from`, body, the box, the opener), so where the link or field sits in the page does not change the
   result. `inert` is set only by `maintenance-page.tsx`, so the body box is never made unfocusable.
3. **qa876 late-frame:** `from` is body (L1), and L2 moves focus to the field. The rule "still at the opener, the page,
   the box or the Find button" ignores where the field sits, so the L2 assertion is unchanged.
4. **Root cause, not symptom:** the plant no longer depends on React keeping `<main>`. This is the right fix for a
   test-owned element that is not part of the page under test.
5. The PR body's diff claims match: 3 test files plus the body, listener at `find-box.tsx:59`, box removed after T4.
   HEAD differs from b0b083f8ee (where the suites ran) only in the PR body.

## Findings
**#1 Important: the PR body gives a wrong reason for 2 of the 9 untouched plants (bug class: claim not matching code).**
`qa/reviews/claude-runtime-lazywait.pr-body.md:11`.
* The body says each plant is "the fail side of a scan that looks only inside `main`", including "the `[data-figure]`
  scan" and "the PL-13 target measure". Neither is scoped to main:
  * `check_fo7s1_invoices_browser.ts:127`: `figures = p.locator("[data-figure]")` covers the whole page.
  * `check_pl13_pay_sign_mobile_browser.ts:57-59`: `MEASURE_JS` runs `document.querySelectorAll(sel)` over every frame,
    and the plant at `:173` already falls back to `document.body`.

  For these two (`fo7s1:150` and `pl13:173`), a body-level plant would still be seen, so moving it is safe.
* The body also says the plants are "not right after a navigation". Two of them are:
  * `check_pl13_pay_sign_mobile_browser.ts:171-173` plants right after `goto` plus one `waitFor`.
  * `check_fo7s3a_payments_trust_browser.ts:309-311` does the same.

  These have exactly the shape that failed in qa860.
* The axe ones (`serious(..., "main")`) are correctly described, and the reasoning holds for them.
* Mitigation, and the reason this is not a Block: in all nine, a dropped plant makes the *fail* check FAIL loudly. It
  never produces a false PASS, so leaving them risks flakes, not hidden bugs.

Fix: correct line 11 of the body, and do one of these:
* (a) Apply the body-box change to `fo7s1:150` and `pl13:173` (their scans are page-wide) and run each 3 times, as the
  tech lead asked.
* (b) Keep them for QA860-LAZY-WAIT-2, but with the true reason.

Either way, name `pl13:173` and `fo7s3a_payments_trust:311` as "planted right after navigation" in the follow-up row.

**#2 Nit: leftover optional chaining (bug class: dead code).**
`check_qa876_narrow_slash.ts:34`: `m?.prepend(i); m?.prepend(a)`. `m` is now a freshly created div and can never be
null. Use `m.append(a, i)`.

## Questions (left-out work, P-582)
* The follow-up row QA860-LAZY-WAIT-2 for the plants left unchanged (see #1 for which ones are which shape).
* Note, not a finding: T4 now proves the guard for a field outside `<main>`. `slashOpens` does not depend on location
  today, so nothing is lost now. If it ever became location-aware, a field inside `main` would also need covering.

Reviewer: Changes 2bec89375ad370337d05567ab917fc1e988e7a93

# Review: claude/runtime-lazywait (QA860-LAZY-WAIT), round 2 (diff only)

Reviewed head: 0462d9d058491d7191092eeb68294fd9b19e7c06, diff `2bec89375a..0462d9d058` (3 files: PR body, this review, `check_qa876_narrow_slash.ts`).
Tests only. No app walk and no journey score, as in round 1.

**0 Important, 0 Nit, 0 Pre-existing**

## Earlier findings
* **#1 Important: fixed.** I checked each claim in `claude-runtime-lazywait.pr-body.md:12-15` against the code at this head:
  * There are 7 main-scoped axe plants, each with `include("main")` or `serious(..., scope = "main")`: `pf18s:220`
    (`axe(q, "main")`, `:66`), `fo7s1:254` (`:119`), `fo7s2_card:310` (`:87`), `fo7s2_pay:281` (`:94`),
    `fo7s3a_p2:295` (`:107`), `fo7s3a_p3:299` (`:103`) and `fo7s3a_payments_trust:311` (`:102`).
  * Two plants read the whole page: `fo7s1:150` (its fail reads `figures(po)`, the `:127` page-wide locator) and
    `pl13:173` (`host.prepend(d)`, read by the document-wide measure).
  * Two plants come right after a navigation: `pl13:171-173` and `fo7s3a_payments_trust:309-311` (`goto` plus one
    `waitFor`). Both are correct.
  * All eight are listed for QA860-LAZY-WAIT-2, and the two after a navigation are marked to go first. The tech lead's
    "otherwise list them" allows this.
  * The "fail loudly, never a false pass" reasoning holds. Every fail check asserts that the planted fault is found.
  * The PL-13 caution about a fixed box hiding the 600 px width from the sideways-scroll check is sound advice for the
    follow-up.
* **#2 Nit: fixed, with no change in behaviour.** `check_qa876_narrow_slash.ts:34` is now `m.append(a, i)`. The old
  `prepend(i); prepend(a)` on an empty div gave the order [a, i]. `append(a, i)` gives the same order and keeps the
  same ids, attributes and parent. `m` is created on the line above and can never be null.

## New in this diff
Nothing outside the two fixes. The builder says the narrow check passed again 3 of 3 after the Nit fix. I accept that
claim and did not re-run it; it matches a change that keeps the same behaviour.

Reviewer: Approve 0462d9d058491d7191092eeb68294fd9b19e7c06
