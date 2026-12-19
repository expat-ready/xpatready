# Review: C95-READINESS-LINK (branch `claude/c95-readiness-link`)

Fresh reviewer, round 1 of the fresh count (REVIEW.md §6). Full head reviewed: `14e3060635e3b79a0a4171505096b9f10fd980e5`, compared with origin/main `79ca422458`.
Files: `prototype/studio/tests/check_c95_release_update_browser.ts`, the PR body, the cause picture. No app code changed. Not a risky PR (§5).
Screen-review and journey-test: not run. No screen changes, so there is no journey to score (journey score: n/a).

**1 Important, 1 Nit, 0 Pre-existing**

## Run on an isolated copy (port 4470, live AI off, US$0)
`tsx studio/tests/check_c95_release_update_browser.ts 4470 xr_studio_rev_c95` was run twice on the head. **Both runs exited 1** with the same 2 FAILs: 65 PASS, 2 FAIL in run 1. Run 2 printed the same 2 FAILs, and then I stopped it.
```
FAIL  1440 px: the overview cards' links are each at least 24 × 24 px (WCAG 2.5.8) — [{"t":"How this is worked out","w":151,"h":24}]
FAIL  1024 px: the overview cards' links are each at least 24 × 24 px (WCAG 2.5.8) — [{"t":"How this is worked out","w":151,"h":24}]
```
`axe: notice: no WCAG 2.2 A/AA violation` passed in both runs, and so did every other axe line.

## Findings

1. **Important: the new size guard fails on every run, and the "Done when" claims are not proved** (bug class: guard selector misses its targets; claim not proved).
   `tests/check_c95_release_update_browser.ts:68-69`. The selector `[data-case-section='overview'] a.text-text-link, … summary.text-text-link` matches only "How this is worked out" in this data:
   * The Details fold-out and the notes link are **not inside** the overview section. They sit in the case header (`web/src/runtime/cases.tsx:583`, `:597`), above `<CaseIndex />` (`:605`) and `<CaseOverview>` (`:610`).
   * The Deadline card's "Government steps / Stages" link appears only when the case has a due date (`web/src/runtime/case-overview.tsx:77`). The family case has none.

   So `small.length >= 2` is false, and the check goes red even though every link is 151 × 24. The PR body says the guard covers "the notes link, the Details fold-out", that they "already were" at least 24 px, and that the check passes 10 times out of 10 ("in progress"). None of these holds on this head.
   **Fix:** name the targets instead of counting them, for example `[data-overview-how], [data-overview-notes], [data-case-details] > summary, [data-case-section='overview'] a`. Assert that `[data-overview-how]` is in the list, so the guard cannot pass vacuously, and drop `>= 2`. Then add the 10/10 fresh-copy results to the PR. To prove the guard works, run it once with `min-h-6` removed from the link and show that it goes red.

2. **Nit: a failure while collecting the detail can hide the axe FAIL line** (bug class: unhandled rejection in a diagnostic).
   `tests/check_c95_release_update_browser.ts:81-85`. `nd.target[0]` is a `string[]` for a node inside a shadow root. `String()` then joins it with a comma, `querySelector` throws, and `Promise.all` rejects, so the check crashes before it prints `FAIL axe: …`. No shadow DOM is in scope today.
   **Fix:** add `.catch(() => null)` on each `p.evaluate`.

## On the four questions
1. **Is "scan from the top" honest?** Yes. It fixes the root cause of the nightly red, and that root cause sits in the check, not the app. The page already keeps focused and jumped-to controls clear of both bars: `html, main { scroll-padding-top: var(--case-jump, …) }` (`web/src/styles/index.css:24`), and the index bar's height sets `--case-jump` (`web/src/runtime/case-index.tsx:44`). So the straddle comes only from the scroll position the check's focus and resize left, and a keyboard user never meets it. I agree with the measured cause and the picture (red link under the blue bar edge).
   Coverage stays the same:
   * The release notice sits under the case header, so at scroll 0 it is in view. That is closer to the top than before, not below the fold.
   * axe's target-size rule measures by page geometry, not by what is in the viewport.
   * The precedents do the same: UI-1b (`check_c44:64`) and BK-3 (`check_forms_s4:185`).
   * FO-3w (`check_fo3w:293`) took a different route because there the sticky bar covered real times at real scroll positions. That was an app defect, which is not the case here.
   * `scrollTo` plus one animation frame is enough. The context runs with `reducedMotion: "reduce"`, and nothing scrolls smoothly here.
2. **Is the 24 × 24 guard sound?** No, see finding 1. It measures the right thing (each link's own box), but it picks the wrong elements, and its `>= 2` count is a weak non-vacuity test.
3. **Is the failure-detail code correct?** Yes. Types, the `Promise.all`/`flatMap` handling, the `failureSummary` and the `any`/`none` data are right. Only the shadow-DOM edge in finding 2 is open. `elementFromPoint` reports "none" for a target below the fold at scroll 0, which is honest but less useful.
4. **Is there a cheap source fix the builder missed?** No. Scroll padding already exists. Any control can straddle the edge of a sticky bar at some scroll position, and changing the bar would be a design change. I agree with the builder's recommendation to keep the page.

## Questions for the tech lead (left out, not findings)
* At scrollY 378 after the 1440 → 1024 resize, the focused ⓘ in the notice is probably scrolled out of view while its tooltip stays open. That would be WCAG 2.4.11 (focus not obscured), triggered only by a window resize. I did not measure it. If you want it tracked, it needs its own row.

Reviewer: Changes 14e3060635e3b79a0a4171505096b9f10fd980e5

## Round 2 (diff only, P-277: `git diff 14e3060635..136a5ef9bb`)
Full head reviewed: `136a5ef9bb5c530c521237dbcb68b15389c8e81c`. Diff: the test file (2 hunks), the PR body, and this review file.

**0 Important, 0 Nit, 0 Pre-existing**

* **I1 (size guard counted links and matched one): fixed.** `tests/check_c95_release_update_browser.ts:67-70` now names its targets: `[data-overview-how]` (`web/src/runtime/case-overview.tsx:43`), `[data-case-details] > summary` (the `FoldOut` renders `<details {...rest}>` with `<summary>` as a direct child, `web/src/components/fold-out.tsx:25-26`, and the attribute is passed at `case-overview.tsx:104`), the overview links, and `[data-overview-notes]` (`case-overview.tsx:89`). The `>= 2` count is gone. The guard cannot pass vacuously, because "How this is worked out" and the Details summary must both be present. Zero-width (hidden) links are filtered out, which is right for the notes link inside the closed Details. The mutation in the PR body (`min-h-6` removed, both guard lines red at h 20, axe green) shows the guard catches what axe does not.
* **Nit (shadow-root target crash): fixed.** `:86` has `.catch(() => null)` on each probe, so a failed probe cannot hide the `FAIL axe:` line.
* **Nothing new broke.** One run on a fresh isolated copy (port 4470, live AI off, US$0): **67/67 passed**, exit 0. Both 24 × 24 lines passed, at 1440 and 1024, and `axe: notice: no WCAG 2.2 A/AA violation` passed. The overlap between `[data-overview-how]` and `[data-case-section='overview'] a` lists one link twice. That does no harm, and it is not raised.

Journey score: n/a (no screen change).

Reviewer: Approve 136a5ef9bb5c530c521237dbcb68b15389c8e81c
