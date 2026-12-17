# NAV-HOME-FIX (R1.80, staff navigation): review, round 1

PR #7525, branch claude/nifty-hamilton-d2jhlk, head e079a7adc4eb18afab7009a7692cf2913082412a, whole diff against origin/main.
Reviewer: fresh context, did not build it. Isolated copy :4491 (`AI_LIVE=off PLATFORM_IDENTITY=local`), never :4400. US$0.

**2 Important, 2 Nit, 0 Pre-existing.** Verdict: **Ship after fixes** (Changes). Fix PR: fixes the root cause (each frame's `home`), not a symptom.

## Runs on this head
* `check_demo_ready_nav.ts 4491`: 0 misses, exit 0 (logo → /home from Home, Prospects, Bookings, Leads, Clients, Cases, Studio, Settings; "Work" heading a link to /home). Exit 1 on main was not re-run here (PR body: exit 1, 9 misses on 43eeac77e8). The case page was not walked: the fresh copy's /cases has no case link (the check says INFO).
* `check_adopt05_nav_shell_browser.ts`: 43/43, BR-1 `dupes:[]` at 1024 and 375 px, so /home appears once. `check_adopt03_error_boundary_browser.ts`: 88/88.
* My own walk, Owner (user-R), 390 and 1440 px, /home /tasks /clients /cases /front-office/leads /front-office/pipeline /content /platform/settings: logo href /home on all 8; axe WCAG 2.2 A/AA clean on all 16; no sideways scroll; no console or page error.
* "Work" heading: one link per width (`a[data-nav-group-home]`, `data-account-section="/home"`); on /home `aria-current="page"` and the highlight, elsewhere neither; Tab reaches it (6th stop at 390, 5th at 1440) with the 3 px focus ring, Enter opens /home; accessible name "Work" inside landmark "Work" (1440) / "Work sections" (390).
* Sales "Elsewhere": Home, Clients, Cases in the side column (1440) and in the link row (390, wraps, no scroll).
* Signed out: /front-office/leads logo → /front-office/leads (sign-in card), kept as the rule says; /home shows the sign-in card.

## Findings
1. **Important** — link name says the wrong place (bug class: accessible name mismatch; WCAG 2.4.4 Link Purpose). `web/src/components/frame.tsx:138` names the logo `${title} home`, so after this PR a signed-in person's logo is announced "Sales home" (`sales-frame.tsx:87`) and "Content home" (`App.tsx:155`) but opens the firm's Home (/home). Before the PR the name matched the place. A screen-reader user hears one place and lands on another. Fix: one line in `components/frame.tsx:138`, e.g. `aria-label={home === "/home" ? "Your firm home" : \`${title} home\`}` (the words the firm frame already uses signed out), or a `homeLabel` prop. The name still ends in " home", so DEMO-READY's locator still matches. `components/frame.tsx` is outside the brief's five files: ask the tech lead on the PR before you touch it.
2. **Important** — a Done-when claim no test proves (bug class: test proves nothing). PR body: "Leads pages reach Home, Clients and Cases". DEMO-READY's Leads/Pipeline row passes on `links to /home on the page > 0` (`check_demo_ready_nav.ts:62-63`), and the logo alone is such a link now. Delete both `ELSEWHERE` maps (`sales-frame.tsx:66, 97`) and every check still passes; nothing names Clients or Cases. Fix: assert `[data-elsewhere-link]` = /home, /clients, /cases visible on /front-office/leads at 390 and 1440 px, and that clicking Cases opens /cases, in an existing Sales frame suite (FO-9s or the BK-3 frame check) or a new check. Do not change `check_demo_ready_nav.ts`. Ask the tech lead which file, since it is outside the brief's Touches.
3. **Nit** — dead branch (bug class: unreachable code). `modules/platform/frame.tsx:114` draws `<TasksCount>` on the heading when `e.count === "tasks-badge"`. Only Tasks has that count, and Tasks is never the group's home entry, so no badge can land on "Work" today. Either drop it or keep it with a comment that it follows the entry.
4. **Nit** — first-paint flash (bug class: loading state). `sales-frame.tsx:87` keys on `who` (`me.data`), so while `useMe()` loads a signed-in person's logo points to /front-office/leads for a moment. The check waits 1.5 s, so it does not see this. Keying on `token || who` would hold /home from the first paint. Small; leave it if the Lead prefers.

## Things I checked and did not raise
* who vs token: `who` drives `home`, `workspace` and `menu` together, so a refused or expired token falls back to the signed-out home with the sign-in card. Consistent.
* Studio with no case person: `casePerson = !!me && me.area !== "studio"`, so no session → /home. On staging, Studio is a staff area: /home shows the sign-in card, and RouteBoundary's "Go to your home" (`components/frame.tsx:155`) → /home is sensible (ADOPT-03 88/88). A case person keeps /content plus the "not your page" notice, as the brief says.
* Tests that clicked a link named "Home": I grepped `tests/` and `acceptance/` and none is left besides the 7 changed. "Content home" locators (`check_ir1_recording_browser.ts:77,225`, `check_demo_menu_browser.ts:47`) match by name only and still find the logo. If finding 1 renames it to "Your firm home", those three locators must follow.
* Specs that expect Studio's home to be /content: only ADOPT-03:69, which the PR changes.

## D1–D20 (this change only)
D1 task done: met (logo and Work reach /home everywhere). D2 next step: met. D3 words: met ("Elsewhere" is new but plain). D4 feedback/state: met (active heading). D5 data: N/A (no write). D6 errors: met (ADOPT-03). D7 a11y: partly (finding 1). D8 sizes: met (390/1440, no scroll). D9 speed: met. D10 look: met (team look, heading matches its group). D11–D16: N/A for a nav fix. D17, D20: simulated only. D18 tests: partly (finding 2). D19 scope: met (5 files + named test locators).

## BIC (EXPERIENCE.md §6)
N/A: a staff navigation fix, not a case-side screen.

## Graph (P-86)
`graph.mjs` ran (exit 0). GRAPH.md lists no row for this item: no new page or API route.

## Could not check
A real screen reader (finding 1 comes from the code and the label string). DEMO-READY exiting 1 on main (taken from the PR body). The case-page row (no case on a fresh copy). Staging itself.

Reviewer: Changes e079a7adc4eb18afab7009a7692cf2913082412a

# Round 2 (diff only)

Head 7e90bf2f94ed86dc94136e254814e71f5f58878d, read as `git diff e079a7adc4..7e90bf2f94` only (P-277). Isolated copy rev2 :4501 (`AI_LIVE=off PLATFORM_IDENTITY=local`), never :4400. US$0.

**1 Important, 0 Nit, 0 Pre-existing.** Verdict: **Block** (finding 5 is open). Fix PR: the round 1 fixes go to the root cause (the logo name follows `home`; the Studio home follows the firm sign-in). Finding 5 is a side effect of the finding 1 fix.

## Round 1 findings
* 1 (Important, logo name): **fixed.** `components/frame.tsx:138` names the logo "ExpatReady home" when it opens /home, and "<area> home" otherwise. Checked live: Sales signed in shows "ExpatReady home", Sales signed out "Sales home", Studio with a firm sign-in "ExpatReady home", Studio with no firm sign-in "Content home". The builder's reasoning on the 3 "Content home" locators holds. In IR-1 and DEMO-MENU, `content()` runs on contexts with no `xr-staff-session` (`check_ir1_recording_browser.ts:185,201,238,253`; `check_demo_menu_browser.ts:82,90,102`), so the logo stays /content with the name "Content home". Runs: DEMO-MENU 9/9 exit 0. IR-1 34/34 exit 0; its first attempt on rev2ir1 :4502 stopped at `fetch failed` during start-up, and the rerun on a fresh copy passed.
* 2 (Important, untested claim): **fixed.** `tests/check_nav_home_fix_browser.ts`: 33 rows, 0 misses, exit 0. It compares the exact list of Elsewhere links (/home, /clients, /cases with their words) in `nav "Sales"` (1440) and `nav "Elsewhere"` (390), and clicks Cases to reach /cases. Remove the `ELSEWHERE` maps and those rows get `[]`, so the check exits 1. I confirmed this by reading the code; I did not rebuild a mutant. It also covers signed out, the Studio logo for 3 simulated people signed in and 2 not, the Work heading as the one /home link (`aria-current` on /home only), and the logo's name.
* 3 (Nit, dead badge): **fixed** (`modules/platform/frame.tsx:114`). `TasksCount` is still used by the Tasks entry at :102.
* 4 (Nit, first paint): **fixed** (`sales-frame.tsx:88` `who || (token && !me.isError)`). A refused token falls back to the sign-in home once `me` errors.
* Break M1/M2 (`App.tsx:149,160`): `firmSignedIn = !!staffToken && !pickerMade(staffToken)`, the same test as `useFirmFrame`. Checked live in rows 3 of the new check. Break m3: the 390 px Elsewhere links are in their own `nav "Elsewhere"`, and none is left in `nav "Sales pages"`.

## Runs on this head
* `check_demo_ready_nav.ts 4501`: 0 misses, exit 0. `check_adopt05_nav_shell_browser.ts 4501 xr_studio_rev2`: 43/43, exit 0.
* axe WCAG 2.2 A/AA, signed in as Owner, on /front-office/leads, /front-office/pipeline, /content and /home at 390 and 1440 px: 0 violations on all 8, and no sideways scroll.

## Findings
5. **Important**: the round 1 finding 1 fix breaks an existing suite (bug class: regression, a test locator keyed on a name that changed). `tests/check_pf30s_find_box_browser.ts:89` waits for `header [aria-label="Sales home"]` on a **signed-in** Sales page. Since `components/frame.tsx:138`, that logo is named "ExpatReady home", so PF-30s (the find box) times out. I ran it on rev2 and it exited 1: `locator.waitFor: Timeout 30000ms exceeded … waiting for locator('header [aria-label="Sales home"]')`. It is not in this PR's changed files, so `run-suites.sh --changed` does not run it, and the PR body does not list it. Fix: point the wait at the Sales frame itself, not the logo's name, for example `p.locator('[data-frame="outside"] header')` (the same frame-only signal), and update the comment at :87. This is the same kind of locator change the tech lead allowed for I1: say so on the PR, or ask first. Then run PF-30s on an isolated copy, and grep `tests/`, `acceptance/` and `qa/` for any other `"<area> home"` name used on a signed-in page. My grep found only this one; BK-384's "Cases home" is safe because the Cases frame's home stays /cases.

## Journey test (reviewer, round 2)
Same journey as round 1 (`journey-test-reviewer-2026-12-17.md`), re-checked on this head through the new check and axe. The Owner starts on Leads at 390 px. Elsewhere › Cases opens /cases, and the logo ("ExpatReady home") opens /home, where "Work" is current. Studio is the same with a firm sign-in; with no firm sign-in, the Studio logo stays on /content. **9 / 10: pass.** The round 1 gap (the logo's name) is closed. The point not given is the suite regression in finding 5, which is not something a viewer sees.

## Could not check
A real screen reader. Staging itself. The case-page row (a fresh copy has no case link).

Reviewer: Block 7e90bf2f94ed86dc94136e254814e71f5f58878d

# Round 3 (diff only, fresh reviewer)

Lead allows round 3: since 7e90bf2f94ed86dc94136e254814e71f5f58878d. Head e686b336fc7a166580b16293d9f5610cfabc89f4, read as `git diff 7e90bf2f94..e686b336fc` only (P-277, P-293). The diff has one code line, `tests/check_pf30s_find_box_browser.ts:87-90`. The rest is the round 2 review, the break report and the PR body. Isolated copies: rev3 :4505 on this head, and rev3m :4506 on the PR base 43eeac77e8 (main) in a scratch worktree. Both used `AI_LIVE=off PLATFORM_IDENTITY=local`, never :4400. US$0.

**0 Important, 0 Nit, 1 Pre-existing.** Verdict: **Approve**. Fix PR: finding 5 is fixed at the root cause. The wait now keys on the frame's own name, not on the logo's name, which this PR changes on purpose.

## Round 2 finding
* 5 (Important, test locator keyed on a changed name): **fixed.** `check_pf30s_find_box_browser.ts:90` now waits for `header[data-app-name$=" · Sales"]`. I verified the selector:
  * `components/frame.tsx:136` sets `data-app-name={appName(title)}`, and `appName` (`:24`) gives "ExpatReady · <title>".
  * Of the 20 `<Frame` call sites in `web/src`, only `sales-frame.tsx:88` passes `title="Sales"`. The other titles are fixed words (Help, Status, Sign up …), `legal-page.tsx:26` `doc.title`, `invited-page.tsx:141` `view.gone.title`, and the firm frame's `firmWords(firm name)` (`modules/platform/frame.tsx:207`; it falls back to "Your firm").
  * A firm frame would need a firm name ending in " · Sales" (with the middle dot). A grep of `studio/` for "· Sales" finds only this check, so no Sample data or seed has such a name.
  * The comment's reasoning still holds. The page being replaced is PlatformFrame on /home, whose header is "ExpatReady · <firm name>", so the new wait cannot match the old page. The race that PF-30s-fix closed stays closed.
  * Live: PF-30s F10 "the Sales frame has the same box, with the same answer" and every row after an `onSales` wait pass. There is no timeout.

## Runs
| Check | This head (rev3 :4505) | Main base 43eeac77e8 (rev3m :4506) |
|---|---|---|
| `check_pf30s_find_box_browser.ts` | 95/98, exit 1 | 95/98, exit 1 |
| `check_nav_home_fix_browser.ts` | 0 misses, exit 0 | not run (the file is new in this PR) |
| `check_demo_ready_nav.ts` (this head's copy) | 0 misses, exit 0 | 9 misses, exit 1 |

The builder's claim is confirmed. The same three PF-30s rows fail on both, with the same measured clip: F12 r5-2 "the placeholder is not cut off" at 768 px (30), 850 px (30) and 1024 px (6). This PR does not cause them.

## Findings
6. **Pre-existing**: the find box's placeholder is cut off at 768, 850 and 1024 px (bug class: layout, text clipped at middle widths). The check row is `tests/check_pf30s_find_box_browser.ts:356`, the placeholder is set at `modules/platform/find/find-box.tsx:143`, and the failure is the same on main 43eeac77e8. Fix (its own item, not this PR): at those widths, use a shorter placeholder or give the box the width the placeholder needs. This finding does not block.

## Journey test (reviewer, round 3)
Same journey as rounds 1 and 2 (`journey-test-reviewer-2026-12-17.md`), re-checked on this head only through `check_nav_home_fix_browser.ts` and `check_demo_ready_nav.ts`, both with 0 misses. The Owner starts on Leads at 390 px. Elsewhere › Cases opens /cases, and the logo "ExpatReady home" opens /home, where "Work" is the one /home link and is marked current. The Studio logo opens /home with a firm sign-in and stays on /content without one. **10 / 10: pass.** The one point held back in round 2 (finding 5) is fixed. I did not do a fresh manual walk this round.

## Could not check
A real screen reader. Staging itself. The case-page row (a fresh copy has no case link). ADOPT-05 and axe were not re-run, because the web code has not changed since round 2.

Reviewer: Approve e686b336fc7a166580b16293d9f5610cfabc89f4
