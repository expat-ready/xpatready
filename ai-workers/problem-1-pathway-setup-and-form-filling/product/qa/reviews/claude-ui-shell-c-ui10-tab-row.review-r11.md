# Review round 11: PR 7779 (UI-10, the tab row opens records only)

**Verdict: Approve**
Head: 829808a074e77fa6f4ed94715a91208bacfe1fd2 (diff-only since the last approved head a97304c8bda45442e97bff79e3bb7f2dc5541820)

0 Important, 1 Nit, 0 Pre-existing

## What I read
- `git log --first-parent a97304c8bd..829808a074`: 5da72170 and 1867b440 touch only `product/qa/reviews/` (round 10 record, PR body). Confirmed by `--stat`.
- 70da36ea (merge of origin/main): `git show --remerge-diff` is empty, so the merge carries no hand edits and had no conflicts.
- 829808a074: `prototype/studio/tests/check_ui1b_crumbs_browser.ts:75-78` plus 4 lines in the PR body.

## Is the change right?
- **It reads C2 as intended.** UI-1b C2 is "the where-line is gone" (header comment, lines 6-7): no full-width band between the header and the page, and the 64 px limit is there to catch that band (24 + 37 + 20 = 81+). The UI-10 tab row (`workspace.tsx:616`, `sticky top-14 ... data-workspace-strip`) is the shell's own record row, which UI-10 adds on purpose. It is not the where-line. So measuring from the row's foot when it is drawn keeps C2's meaning.
- **It weakens the check by the row's height and no more.** The row is used only when it is drawn (height > 0) and its bottom is lower than the header's. It is sticky at top-14, right under the 56 px header, and it is measured on a page just opened at the top. So the most extra room it can give is the row's own height (37 px). The CI gap was 101 = 64 + 37, so the step now sees 64 and passes. At 390 px the row is not drawn (UI-6 wins), so the step still measures from the header and is unchanged. The band check (`bands`, `main > [data-where]`), the crumb row's edge, border and fill checks, and C3's 12 px are all unchanged. The where-line coming back would still fail both C2 steps.
- **The PR body matches the change.** The "CI `parts (9)` on 5da72170" section has the same failure text (gap 101), gives the same 64 + 37 reading, says "the lower of the header and the drawn row", and says "nothing else in the test changed" (the diff confirms this). It names the merge 70da36ea with no conflict, which the empty remerge diff confirms. I did not rerun the 47/47 browser suite (I was told not to run long suites). It is the builder's reported result.

## Findings
1. **Nit**, `prototype/studio/tests/check_ui1b_crumbs_browser.ts:6-7` and `:112`. Bug class: the documentation no longer matches the code. The header says the done-when text is "word for word as the checks below", but the C2 text and the step label still say "the header's foot", while the step now measures from the tab row's foot when the row is drawn. The comment at line 76 explains this. Fix: add "(or the tab row's foot when drawn, UI-10)" to line 7 and to the label. This does not block.

No Important findings. No Pre-existing findings in this diff.

Reviewer: Approve 829808a074e77fa6f4ed94715a91208bacfe1fd2
