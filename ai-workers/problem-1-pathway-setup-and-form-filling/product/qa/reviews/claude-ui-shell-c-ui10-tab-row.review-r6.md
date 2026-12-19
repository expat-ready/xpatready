# Review r6: UI-10, the tab row opens records only (R1.80), PR #7779, head 426a1309

Fresh reviewer; I did not write this change. This round covers only the diff since the approved head 11c2dbca (round 4, `screens/UI-SHELL-POLISH/review-ui10-r4.md`), following REVIEW.md §6 (a push after Approve gets a review of that push only).

**0 Important, 1 Nit, 1 Pre-existing**

## 1. Scope of the diff (`git diff 11c2dbca..426a1309`)
Six files changed:
* Four are records under `product/`: the PR body, review-r5, review-ui10-r4 and the journey-test report for r4.
* `web/src/components/workspace.tsx`: two edits. The nav's `aria-label` now comes before `ref` (line 597), and Close all's `rounded-md` is now `rounded` (line 625).
* `tests/check_bk2_fold_outs.ts`: one new listed exception (line 38).

Nothing else changed. There is no behaviour change: an attribute order and one corner radius.

## 2. The three fixes
* **BK-2 (one fold-arrow piece for every fold-out): honest.**
  * "+N" (`workspace.tsx:620`) opens a floating list of the folded tabs (`data-ws-more-list`, closes on Escape). It is a menu, not a section that folds open inside the page.
  * The file already lists menu buttons the same way: `detail-panel.tsx` `data-more-menu`, and `views-menu.tsx` `data-views-open` and `data-view-actions`.
  * Concept §11.4 says "fold into '+N' (opens a list)". The mockup draws `.more` as a "+3" pill with no arrow (`design/mockups/shell.html:141`, line 211). Adding a FoldArrow would go against the mockup.
  * The trailing space in `on: "data-ws-more "` keeps the exception from also covering `data-ws-more-list` and `data-ws-more-item`. The stale-entry check still holds the list true (16/16).
* **BK-3 (the shared page frame): a real fix, not gaming the check.**
  * The nav was already named "Open items" at 11c2dbca. Only the order of its attributes changed.
  * The check's pattern (`tests/check_bk3_frame.ts:81`, `<nav(?! aria-label)[ >]`) treats any nav whose first attribute is not `aria-label` as unnamed. That was a false positive, so putting the name first is the right small fix (see P1).
  * The accessible name is unchanged, and `check_tab_row.ts` still passes.
* **PL-22c (colours and corner radii come from the token file): on a token, but not the mockup's.** See N1.

## 3. Findings
* **N1 (Nit, symptom fix; bug class: token drift from the mockup).**
  * Where: `web/src/components/workspace.tsx:625`. The bare `rounded` is Tailwind's 4 px (`--er-radius-sm`).
  * The mockup draws Close all with `border-radius: var(--r)`, and `--r` is 8 px (`shell.html:142` and `:15`).
  * The fix took the nearest valid token rather than the drawn one. The radius shows only on hover and focus, so it is small.
  * Fix: `rounded-lg` (8 px, `--er-radius-md`). It passes PL-22c just as well.
* **P1 (Pre-existing; bug class: order-sensitive pattern).**
  * Where: `tests/check_bk3_frame.ts:81`. A nav named by `aria-label` after any other attribute is counted as an unnamed trail. The diff did not cause this.
  * Fix for a later row: look for `aria-label=` anywhere inside the `<nav …>` tag, not only straight after `<nav`.

## 4. Runs (this reviewer, cloud clone, head 426a1309)
| Command (from `prototype/studio/`) | Result |
|---|---|
| `npx tsx tests/check_bk2_fold_outs.ts` | 16/16 |
| `npx tsx tests/check_bk3_frame.ts` | 159/159 |
| `npx tsx tests/check_pl22_tokens_guard.ts` | 28 passed, 0 failed |
| `npx tsc --noEmit -p web/tsconfig.json` | clean |
| `tools/web-fresh.sh ensure`, then `isolated.sh rv15 4825` (`AI_LIVE=off`, `PLATFORM_IDENTITY=local`), then `check_tab_row.ts 4825 xr_studio_rv15` | 63/63; the copy was stopped and removed afterwards |

To give the copy a database, I started only the demo database cluster with `pg_ctl` (the same line as `start.sh:10`), not the app on :4400. I stopped the cluster after the run.

**Journey score: 10/10, unchanged from round 4** (`journey-test-reviewer-2026-12-18-ui10-r4.md`).
* This push changes no behaviour, words or data. The scripted journeys still pass on the new head (check_tab_row 63/63, at 1440 and 390).
* N1 is a hover-only radius and does not lower "visual quality" below 1.
* Not walked again in a visible browser this round. A real screen reader and an intended user's own unaided walk stay with the founder.

## 5. PR body (`qa/reviews/claude-ui-shell-c-ui10-tab-row.pr-body.md`), section "CI `fast` on a0fad06c"
* It is accurate on all three causes and fixes. Its local counts match mine: 16/16, 159/159 and 28/28. I did not run eslint.
* It says plainly that `check_bk2_fold_outs.ts` is outside the brief's file list, and why.
* One small gap: it calls `rounded` the fix without saying that the mockup draws 8 px (N1).

## 6. Questions for the tech lead
* P1, the order-sensitive pattern in the BK-3 check, as a later row.

## 7. Noticed in the working tree (not part of the PR)
At 17:47 UTC, during this review, `tests/check_tab_row.ts` showed as modified in the shared clone: one line in R10, a `!!(…)` wrapper. My commands do not write that file, so another session working in the same clone probably made the change. It is not in the reviewed commit, and I did not touch it. My 63/63 run used the committed version.

Approve: there is no open Important, and the PR is not risky (no money, permissions, schema, migration, CI or merge rules). N1 can be done in this PR or in a later one.

Reviewer: Approve 426a13097467064d87334b0b9144c3aac879a629
