# Review r7: UI-10, the tab row opens records only (R1.80), PR #7779, head 3acdc237

Reviewer: Approve 3acdc237c2c546495aecfde59fdd9ee7e9a9d34d

Fresh reviewer; I did not write this change. This round covers only the push since the approved head 426a1309 (round 6, `review-r6.md`), following REVIEW.md §6: a push after Approve gets a diff-only review of that push.

**0 Important, 0 Nit, 0 Pre-existing**

## 1. Scope of the diff (`git diff 426a1309..3acdc237`)
Four files changed, +76 / -2:
* `prototype/studio/tests/check_tab_row.ts`: one line (370).
* `prototype/studio/web/src/components/workspace.tsx`: one line (625).
* Records: `qa/reviews/claude-ui-shell-c-ui10-tab-row.pr-body.md` (+8) and the new `review-r6.md`.

That matches the brief. There are no other changes.

## 2. Checks
* **`check_tab_row.ts:370`, the `!!(...)` wrap: same meaning, correct type.**
  * `until` (`tests/lib/multi-view.ts:18`) takes `() => Promise<boolean>` and tests the result for truthiness.
  * Before: `count === 0 && <string>`, typed `string | false`. That was the TS2322 error. The wait was truthy only when the menu was gone and the focused element had a non-empty `data-ws-path`.
  * After: `count === 0 && !!(<string>)`, a boolean. It is true in exactly the same cases. The exact check that focus is on the lead's tab (`=== LEAD.path`) still follows the wait and is unchanged.
  * `node product/tools/typecheck.mjs`: `tsc web` 0 errors; `tsc api` 15 known errors; "PASS no new type errors (15 known, 0 fixed)".
* **`workspace.tsx:625`, Close all `rounded` changed to `rounded-lg`: this closes r6 N1.**
  * The mockup draws `.closeall` with `border-radius: var(--r)`, and `--r: 8px` (`product/screens/UI-SHELL-POLISH/design/mockups/shell.html:142` and `:15`).
  * `web/src/styles/tokens.css:124`, a comment in the token file: "Tailwind's rounded-sm, rounded-lg and rounded-xl (4, 8 and 12 px)". Line 127 sets `--er-radius-md: 8px`. So `rounded-lg` is 8 px and on the token scale.
  * `npx tsx tests/check_pl22_tokens_guard.ts` (PL-22c, colours and corner radii come from the token file): 28 passed, 0 failed.
* **Records.**
  * The PR body's new "Review round 6" and "CI `types`" sections match r6 (0 Important, 1 Nit, 1 Pre-existing; N1 taken; P1 left for a later row) and match this diff.
  * `review-r6.md` is the r6 reviewer's record, added unchanged.

## 3. Findings
None. The r6 Pre-existing P1 (the BK-3 nav-name pattern depends on attribute order, `tests/check_bk3_frame.ts:81`) is not in this diff and stays a question for the tech lead (r6 §6). It is not raised again here.

## 4. Runs (this reviewer, cloud clone, head 3acdc237)
| Command | Result |
|---|---|
| `npx tsx tests/check_pl22_tokens_guard.ts` (from `prototype/studio/`) | 28 passed, 0 failed |
| `node ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/typecheck.mjs` | PASS, no new type errors (15 known, 0 fixed) |

`check_tab_row.ts` was not re-run against a live copy this round. The only change to it is a type-level coercion with the same truth value (§2), and the app change is a corner radius that shows only on hover and focus. CI `pr-suites` runs it on this head. Live AI off, US$0. No app was started, and :4400 was not used.

**Journey score: 10/10, unchanged from rounds 4 and 6** (`journey-test-reviewer-2026-12-18-ui10-r4.md`).
* This push changes no behaviour, words or data.
* Close all's hover and focus corner now matches the mockup's 8 px, which can only help visual quality.
* Not walked again in a visible browser this round. A real screen reader and an intended user's own unaided walk stay with the founder.

Approve: there is no open Important, and the PR is not risky (no money, permissions, schema, migration, CI or merge rules).

**Verdict: Approve**
