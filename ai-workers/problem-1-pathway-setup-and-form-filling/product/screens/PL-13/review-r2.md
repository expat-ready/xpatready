# PL-13 (CR-357) review, round 2 (diff only, P-277)

Reviewer: same Opus reviewer as round 1. Scope: `git diff 0a6319a7d336977aa5892f9630874757c660925c..7050fa25155dddc762f82649e3adc61629d38e5f` only (REVIEW.md §6). Live AI off, US$0.

**Summary: 0 Important, 0 Nit, 0 Pre-existing (new).** Round 1 had no Important, so nothing blocks.

## The diff (3 files)
* `prototype/studio/web/src/modules/front-office/public-sign/sign-page.tsx:236`: `mt-0.5` → `-mt-0.5` on the consent checkbox. Nothing else changed.
* `product/qa/reviews/claude-trusting-wright-rmz4ix.pr-body.md`: the "What could break" sentence and Plan step 1 are corrected, and the Review section is filled in.
* `product/screens/PL-13/review.md`: my round-1 review, committed word for word (working tree clean against it).

## Round-1 findings
1. **Nit 1 (box 4 px low against the label's first line): fixed.** Measured on my own fresh copy `rev_pl13r2` (:4492, started and stopped by me):

| Width | Box top / centre | Label top / first-line centre (line-height 20) | Offset | Heading bottom (gap to box) | Sideways scroll |
|---|---|---|---|---|---|
| 1440 | 619 / 631 | 621 / 631 | 0 px (was 4) | 605 (14 px) | none (1440/1440) |
| 375 | 707 / 719 | 709 / 719 | 0 px (was 4) | 693 (14 px) | none (375/375) |

   The screenshots at both widths show the box centred on the first text line. The 2 px negative margin does not crowd the heading, which stays 14 px clear.
2. **Nit 2 (PR-body alignment sentence was wrong): fixed.** It now says the box's top margin is `-mt-0.5` "to keep its centre on the label's first line". That matches the measurement above.
3. **Pre-existing 1 (stale header in `tests/qa/check_qa924_consent_checkbox_size.ts`): left, accepted.** The row keeps that file unchanged, and it is qa's to fix when QA-924 closes.

## Checks rerun on head 7050fa2515 (copy `rev_pl13r2`, :4492)
* `tests/qa/check_qa924_consent_checkbox_size.ts 4492 xr_studio_rev_pl13r2`: **50/50, exit 0**. Box `{"width":24,"height":24}`.
* `tests/check_pl13_pay_sign_mobile_browser.ts 4492 xr_studio_rev_pl13r2`: **50/50, exit 0**. At the consent step (S3): no sideways scroll, no target under 24 px, axe WCAG 2.2 AA finds nothing serious.
* The alignment numbers come from a throwaway Playwright copy of the walk, run from git-ignored `node_modules` and deleted afterwards.

## Journey score
Round 1's 9.5/10 is now **10/10, pass**: the visual-quality half point is restored by Nit 1's fix. The other criteria are untouched by this diff. Still not tested: a real screen reader, an intended user's unaided walk.

**Verdict: Approve** (no open Important).

Reviewer: Approve 7050fa25155dddc762f82649e3adc61629d38e5f
