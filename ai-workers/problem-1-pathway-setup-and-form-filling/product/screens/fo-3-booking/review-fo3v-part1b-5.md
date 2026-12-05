# Review: FO-3v part 1b (My account › Video), round 5: diff only

PR #5057 · reviewed head `916d24c31e` · last approved `0561324c49` (`review-fo3v-part1b-4.md`) · diff read: `git diff 0561324c49 efedea9e78` (merge of origin/main) and `git diff efedea9e78 916d24c31e` (one test line). Static read. I did not start a server or rerun any suite. Builder evidence (not rerun): `check_pf5s2_billing_browser.ts` 55/55 at 80 presses, `check_fo3v_video_browser.ts` 35/35, `check_pf6a_frame_browser.ts` 52/52.

**Summary: 0 Important, 2 Nit, 1 Pre-existing.**

## (a) Is raising the Tab budget 40 → 80 a real fix?
Yes. The test fails because the walk runs out of presses. It does not point to an accessibility fault.
- The walk at `tests/check_pf5s2_billing_browser.ts:267` asks one thing: can an Admin reach "Add a card" by keyboard alone. Every My account entry is one `NavLink` stop (`web/src/modules/platform/frame.tsx:72`). Since the last Approve, an Admin's menu has two more entries: this PR's Video (`account-sections.ts:10`) and main's "Automatic messages" (PF-20s, R1.36, `account-sections.ts:24`, which arrived in the merge). Each entry adds one Tab stop and adds no trap. The builder's check settles the cause: with Video removed the suite passes at 40, and with Video present it passes at 80.
- 80 matches the other suites that walk through the full frame. Nine suites already use `i < 80`, including `check_fo3v_video_browser.ts:80` and `check_fo3st2_availability_browser.ts:277`, and four use 120. The earlier raise, BK-384 (`check_pf6_staff_browser.ts:234`), was made for the same reason.
- No skip link: the frame has none (`grep -ri "skip" web/src` finds nothing). Its menus are labelled `nav` landmarks (`frame.tsx:82-88`). That is enough for screen-reader users (ARIA11), but a sighted keyboard user still tabs through about 30 links before reaching any page. This is Pre-existing and not caused by this PR (finding 3).

## (b) Does the merge change the PR's own files or the frame around them?
- `front-office/routes.tsx`, `front-office/video/*`, `tests/check_fo3v_video_browser.ts`: no change.
- `platform/account-sections.ts`: one line added by main, "Automatic messages", placed after Import. The PR's Video line keeps its place after Availability, and no conflict was resolved by hand.
- `platform/routes.tsx`: main adds two routes, `/platform/automatic-messages` and `/platform/advanced/timings`. Neither overlaps `/account/video`. `frame.tsx` is not changed.

## (c) Other suites at risk of the same failure
These budgets are 60 or below and walk from the top of a PlatformFrame page as a role that sees most of the My account menu (Owner or Admin):
- **`tests/check_pf6_staff_browser.ts:235`** (40, Owner on `/platform/team`, target "Invite people" after the menu). This has the same shape as the failing billing walk and is the most likely to fail next.
- `tests/check_pf18s_help_browser.ts:204` (40, from `/home`, `[data-help-button]`): at risk only if the help button comes after the menu in tab order.
- `tests/check_pf6a_frame_browser.ts:201` (40, "Sign out"): passes on the builder's run (52/52).
- `check_fo3st1_calendar_browser.ts:342`, `check_fo3st3_timings_browser.ts:253` and `check_fo3st3_types_browser.ts:307` (60): these have more room left.
- Not at risk: the walks that start from a focused control inside the page, such as `check_fo4_sales_browser.ts:179` (from the searchbox) and `check_fo3st2_availability_browser.ts:281` (continues from Saturday), and the signup, invited and terms walks, which are not frame menu pages or are walked as a Case Officer.

## Findings
1. **Nit (stale comment):** `tests/check_pf5s2_billing_browser.ts:266` says the menu grew with "(Video, Advanced)". Advanced was already in the menu at `0561324c49`. The second new entry is "Automatic messages" (PF-20s). Fix: change the comment to "(Video, Automatic messages)".
2. **Nit (fragile test, same bug class):** `tests/check_pf6_staff_browser.ts:235` keeps its budget of 40 on an Owner walk past the whole My account menu. It fails the same way the next time an entry is added, and it may already fail in the merge queue. Fix: raise it to 80 in this PR, or in the next PR that adds a menu entry, with the same comment. If the queue goes red on it, the cause is the budget and not a regression.
3. **Pre-existing (accessibility, WCAG 2.4.1 Bypass Blocks):** PlatformFrame (`web/src/modules/platform/frame.tsx:82-88`) has no "Skip to content" link, and the Tab count in front of every page grows with each new menu entry. Fix, as a separate PF-6a frame row (not this PR): add a first-focusable "Skip to main content" link that targets `<main tabIndex=-1>`. Keyboard walks could then start from it instead of carrying ever-larger budgets.

## Journey score
No new journey this round. The diff adds no step to the Video journey, so round 2's 9/10 pass stands (`review-fo3v-part1b-2.md`).

Verdict: Approve. The budget raise fixes the test itself and hides no regression: each new entry is one ordinary link stop, and 80 is the budget the other full-frame suites already use. The merge leaves the PR's own files and the frame unchanged, apart from main's one new menu entry. No open Important. The two Nits are optional, and the at-risk suite (`check_pf6_staff_browser.ts:235`) is named so that a red queue is read correctly.

## Round 5b (diff 916d24c..112152a)
Diff read: `git diff 916d24c31e 112152a03d`. It changes two lines in two test files and nothing outside them.
- Nit 1 is fixed: `tests/check_pf5s2_billing_browser.ts:266` now names "Video; Automatic messages from main".
- Nit 2 is fixed: `tests/check_pf6_staff_browser.ts:235` now allows 80 presses. Its comment keeps the BK-384 history and gives the reason. The test still asks Tab to reach "Invite people" and Enter to open the panel on its email field, so nothing is weakened.
- Builder evidence (not rerun): pf6 staff 93/93, pf18s help 30/30, pf5s2 billing 55/55, all exit 0.
- Finding 3 (Pre-existing, no skip link) stays as it was. This diff does not touch it.

No new findings. 0 Important, 0 Nit, 1 Pre-existing open.

Verdict: Approve at `112152a03d814265ea040c6414f96d4ec6b8c34f`. The diff changes only these two test lines and fixes both Nits. No open Important.
