# FO-3v part 1b (My account › Video, set My meeting link): review round 4, merge of main only

PR #5057 · reviewed `b9436def80` (clean merge of origin/main onto `3c2d9a619d`; the last approved review was `477693e4f8`, `review-fo3v-part1b-3.md`). Diff only: `git diff 3c2d9a619d b9436def80` for the PR's files and their direct neighbours (REVIEW.md §6, P-277, P-293).

**0 Important, 0 Nit, 1 Pre-existing**

## What the merge changes next to the PR
- `web/src/modules/platform/frame.tsx:128` now draws `<PlatformBanner />` (new `platform/platform-banner.tsx`, PF-114 part 2) before `TrialBanner` and `Place` in every signed-in PlatformFrame page, so it also appears on `/account/video` (`video-page.tsx:84` uses `PlatformFrame`).
- `front-office/sales/sales-frame.tsx:83` adds the same banner to the Sales frame. The Video page does not use that frame.
- None of the PR's five files changed in the merge.

## Checks against the Video page
- **Layout:** the banner returns `null` when there is no token, no active banner, a failed read, or a dismissed banner (`platform-banner.tsx:72`). When a banner is live, it is one full-width `mb-4` block above the breadcrumb (`flex-col` below `sm`, wrapping with `overflow-wrap:anywhere`). The field and Save keep their place under it, so the 375 px and no-sideways-scroll checks still hold.
- **Focus order:** the only control the banner can add is the Dismiss button, before the page content. The test's `reach()` walks up to 80 Tabs (`tests/check_fo3v_video_browser.ts:80`), so one more stop does not break V6. After Save, focus goes back to the field through `video-page.tsx:25` and does not touch the banner. Dismiss moves focus to `<main>` (`platform-banner.tsx:50`), never into the Video form.
- **Landmarks/axe:** the banner is `role="status"` inside the frame's content, with an `aria-hidden` icon, a `sr-only` "Warning:" and `lang="en"`/`lang="fr"` paragraphs. It adds no new landmark, and the axe scope `include("main")` is unchanged.
- **`nav[aria-label="My account"]`:** not touched. `AccountMenu` and `account-sections.ts` are unchanged, and the banner renders no `nav`.
- **API:** the banner calls `GET /api/platform/banner`, plus `POST …/dismiss` when Dismiss is pressed (`api/src/platform/banner/routes.ts` exists on main). The Video page still calls only `GET`/`PUT /api/front-office/me/video`. The test's PUT counter matches by `endsWith("/api/front-office/me/video")` (`tests/check_fo3v_video_browser.ts:86`), so banner requests are not counted.
- **Builder evidence at `b9436def80`:** `check_fo3v_video_browser.ts` 35/35, `check_pf6a_frame_browser.ts` 33 passed, `check_fo3st2_availability_browser.ts` 52/52, `check_fo3v_video.ts` 53/53, `check_pf121_switches_browser.ts` 35/35, exit 0. I did not rerun them. This was a static read of the diff.

## Findings
1. **Pre-existing (test gap, not this PR's):** `tests/check_fo3v_video_browser.ts` runs with no active platform banner, so V6 (keyboard and axe at 375/1440) is never run with a live banner and its Dismiss stop present. PF-114's own browser check covers the banner itself. Fix, if PF-114 wants it: one case in PF-114's suite that opens a PlatformFrame account page with a dismissible warning banner and runs axe on `main`. Nothing to do on this PR.

## Journey score
No new journey this round, because the merge adds no step to the Video journey. The last score is round 2's 9/10, pass (`review-fo3v-part1b-2.md:41`); round 3 also kept it.

Verdict: Approve. The merge adds the PF-114 banner above the Video page's content. That banner draws nothing when no banner is live, adds no landmark or `nav`, and leaves the My account selector, the page's focus return and its `me/video` calls unchanged. No open Important.
