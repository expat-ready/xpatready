3 Important, 3 Nit, 0 Pre-existing

# Review, round 1: UI-1b, crumbs above the title (R1.80, UI-SHELL-POLISH), PR #7785

Head `8dac37a0892ab9612286fc2b0175b2b9b91803de`, merge base `05a5c7bc13`. Reviewer: a fresh Opus context that did not build this.
Read: root `REVIEW.md` and the judgement rules, the screen-review and journey-test skills, the brief (`night/briefs/2026-12-18-19.md`),
concept §2.3, §3, §8 row UI-1b, §9 Q3, §13 G8, mockups `case-1440`, `billing-390`, and the full diff (21 files).
Ran: isolated copy `rev_ui1b` on :4458 (stopped after); `tests/check_ui1b_crumbs_browser.ts 4458` twice; my own probes
(billing, notifications, timings, Studio pages, a combination, keyboard on a case at 1024 px).
Risky PR (REVIEW §5)? No: no money, permissions, schema, CI or merge rules.

## Important

**I1. The new check's exit code is inverted** · bug class: test proves nothing (inverted exit) ·
`tests/check_ui1b_crumbs_browser.ts:151`: `process.exit(summary(...) ? 0 : 1)`. `recorder().summary()` (`tests/runtime/api.ts:31`)
returns the **number of failures**, so the check exits 1 when every line passes and 0 when any line fails. Seen twice:
`41/41 passed`, `EXIT 1`. The PR's first Done-when line ("passes twice … (exit code 0) and fails on origin/main") cannot
be proved: on origin/main the import of `parentsOf` crashes, which is also a non-zero exit, the same as a pass here. Any suite
runner reading the exit code reports a pass as a failure and a real failure as a pass.
Fix: `process.exit(summary("…") ? 1 : 0)`, as the other 20 checks write it; rerun twice for exit 0 and once on main for non-zero.

**I2. On a phone, a staff page not yet on the scaffold shows its crumbs above the menu rows, not above its title** ·
bug class: claim not proved (placement) · `web/src/components/frame.tsx:199` draws `FrameCrumbs` first in `main`; the staff
frame draws its small menu rows inside the page (`modules/platform/frame.tsx:270`, `AccountMenu … small`), so the rows sit
between the crumbs and the title. Measured at 390 px on `/settings/billing` (a Film 1 screen): crumb row y 76–100, menu rows
y 104–316, title at y 332, so "Settings" sits 232 px above "Plan and billing" and reads as the heading of the menu rows
(shot taken locally). The same happens on `/account/notifications/all` and `/platform/advanced/timings`. Concept §2.3 asks for
12 px above the title. Mockup `billing-390.png` draws "Settings" directly over the title, and the PR's Done-when names the
`billing-*` mockups. The PR body says the frame draws the row "just above its title". The checks at 390 px cover only the
case page (no small menu) and Team (on the scaffold), so nothing catches this.
Fix: draw the frame's row immediately before the page's title block, after the small menu. For example, `PlatformFrame` hands
its small menu to `Frame` as a slot drawn before the crumbs, or the staff frame renders the small menu outside `main`'s crumb
slot. Then add a C3 line at 390 px on `/settings/billing` ("Settings" 12 px above "Plan and billing"). If UI-3 removes the
rows before Film 1, the tech lead may resolve this with that one-line reason and a row for the gap instead.

**I3. A combination's trail still ends with the page's own name** · bug class: concept mismatch (parents only) ·
`web/src/components/where.ts:88-94` keeps a final crumb that links somewhere, and the combination page's levels all link
(`pages/combination.tsx:60-83`, unchanged). Seen on `/c/<Visitor visa>` at 1440 px: row `Back | Content › Retail ›
Temporary residence › Visitors › Visitor visa | Cases (as Case officer)` above the h1 "Visitor visa". Concept §2.3 and §13 G8
(Carbon [C3]: "should not include the current page") and the PR's own C3 rule ("the trail never ends with the title's own
words") both forbid this. The unit check `tests/check_ui1b_crumbs_browser.ts:45-46` builds a trail whose leaf ("Visitor
visa" → `/content?p=2`) is the page itself and asserts it **stays**, which locks the defect in.
Fix: mark the page's own level (for example a `self: true` crumb, honoured by `parentsOf` in `where.ts`, set by
`placeOf` for the leaf), or drop the leaf in `placeOf`. Change C1's combination line to expect the levels above the leaf, and add
a browser line on a combination page. `combination.tsx` is a page file, so the one-line change there needs the tech lead's
scope nod, or the tech lead resolves this with a reason (QA-1313 keeps the full path).

## Nit
* **N1** `frame.tsx:129`: `marginInline: inset` uses the left inset on the right too. On the settings hub at 1440 px
  (`/settings/billing`) the row ends at x 1176 while the title ends at 1408. It is harmless today, but a staff "other area"
  link there would sit 232 px short of the edge. Use `marginLeft`, or take the right inset from `h1.right`.
* **N2** `tests/check_bk5_start_browser.cjs:67`: the step's name says "the tab and the heading say Starting points" twice.
* **N3** `frame.tsx:116-123`: the first measure runs in `requestAnimationFrame`, so on the case page the row paints at x 32
  and then moves to x 80 one frame later. Measure once synchronously inside the layout effect, and keep rAF for the observers.

## The five points asked
1. **No check weakened.** Each converted line still proves its rule, now as parents plus `place` / title. ADOPT-05 Q2
   ("My account" first crumb) is retired by G8 rather than weakened. BK-3 still asserts Back on every non-home page
   (`check_bk3_frame_browser.cjs:105`), so `lines <= 1` loses nothing. The one weakness is I3's C1 line.
2. **parentsOf.** Query strings, trailing slashes, self-links, adjacent duplicates ("Sales › Leads"), groups that link nowhere,
   not-found pages (`Page not found` / `No such page` → none) and Money-area pages behave correctly. Dedupe is adjacent only,
   which is enough for today's trails. MENU_GROUPS drift is caught by C1, but only when this browser check runs. The
   combination leaf is wrong (I3).
3. **FrameCrumbs.** No render loop: `setInset` with an equal value bails out, and the style change is an attribute, which the
   MutationObserver (childList only) ignores. Cleanup cancels the rAF and disconnects both observers. A page with no h1 gets
   inset 0. The inset is wrong on phone staff pages (I2) and on the right side in the hub (N1).
4. **Accessibility.** Back is 24 px high, named "Back: Cases" (contains the visible "Back", WCAG 2.5.3) and has a visible 3 px
   ring (keyboard, 1024 px: 5 Tabs to reach it, Enter opens Cases). `nav[aria-label="Path"]` appears only when there are
   parents. axe finds 0 serious or critical on the case page and Team at 1440 and 390 px.
5. **Scope.** App code is `frame.tsx` (WhereLine → PageCrumbs, PageScaffold, the main column) plus `where.ts`, which the body
   explains. The header is untouched. TEAM-PATTERNS B1 is amended as Q3 says.

## Journey score (journey-test, reviewer role): 8 / 10, pass
Journeys: a case officer opens a case, reads "Back · Cases", goes back by mouse and by keyboard; the Owner on Home, Leads,
Cases and Clients (no trail), a client page (Clients), Team and Plan and billing (Settings) at 1440 and 390 px; the configuration
author on Program structure (Back to Content) and a combination. Break-it: an unknown `/platform/no-such` (Page not found,
no group crumb).
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Back and the parents open the right pages (C5; keyboard Enter → /cases) |
| Next step obvious | 1 | Back names its target; no crumb on top-level pages |
| Plain words | 1 | Group words gone; "Back: Cases" |
| Feedback and state | 1 | The place still names the tab (`main[data-place-name]`) |
| Correct data | ½ | The combination trail repeats the title (I3) |
| Error recovery | 1 | Not-found pages are named and keep Back |
| Accessibility and sizes | ½ | axe 0, focus ring OK; billing at 390 px separates crumb from title (I2) |
| Speed | ½ | No wait noticed; LCP/CLS not measured (no `JOURNEY_STRICT` run); one-frame shift (N3) |
| Visual quality | ½ | case-1440 matches the mockup's crumb; billing-390 does not (I2) |
| Trust and sources | 1 | Nothing AI or sourced changed; Sample data only |

## D1–D20 and the BIC scorecard
Only the dimensions this row moves: D8 Orientation Partly (I2, I3), D12 Visual quality Partly (I2), D13 Accessibility Met (axe 0,
keyboard), D16 Testability Not met until I1 is fixed. BIC-19 (layout load) Partly (I2); BIC-20 (keyboard) Met; the other BIC
checks are N/A to a crumb row. D17 and D20 are simulated only. The others are unchanged by this diff and not re-scored.

## Questions and what I could not check
* CI heads-up (not a finding, CI enforces it): `module-cards.py pr` fails. `components/MODULE.md` is not updated and the
  body has no `Card unchanged:` line; `api/src/MODULE.cases.md` is 41 lines.
* Not run: the axe journey `check_pl11_a11y.ts` and the other changed suites (the builder runs them); a real screen reader; 200 %
  zoom; the graph tool (`graph.mjs`). One 403 console error on the case page was not traced to this diff or to main.

Reviewer: Changes 8dac37a0892ab9612286fc2b0175b2b9b91803de
Verdict: Changes 8dac37a0892ab9612286fc2b0175b2b9b91803de

---

# Review, round 2 (diff only, P-277): head `b6186be39171a93566f2af678b132689e84290ac`

0 Important, 1 Nit, 0 Pre-existing

Read only `git diff 8dac37a0..b6186be3` (7 code and test files, besides this review). Ran: isolated copy `rev_ui1b2` on :4461
(stopped after); `tests/check_ui1b_crumbs_browser.ts 4461` twice: `46/46 passed`, **exit 0** both times; shot of
`/settings/billing` at 390 px checked by eye. Risky PR (REVIEW §5)? No.

## Round-1 findings
* **I1 fixed (root cause).** `tests/check_ui1b_crumbs_browser.ts:173` is now `process.exit(summary() ? 1 : 0)`; `summary()`
  returns the failure count (`tests/runtime/api.ts:31`). Seen: 46/46, exit 0, twice.
* **I2 fixed (root cause).** `web/src/components/frame.tsx:115-146`: `FrameCrumbs` portals its row into a slot placed right
  after the visible `[data-staff-menu-small]` rows when they come before the h1. Measured at 390 px on `/settings/billing`:
  menu rows end at y 280, the "Settings" row is at y 296-320, the title at y 332 (12 px). The shot matches mockup `billing-390`.
  New C3 line at both widths covers it.
* **I3 fixed (root cause).** `web/src/components/where.ts:93-98`: `parentsOf` drops a last crumb whose words equal the title;
  `PageScaffold` passes `title`, `FrameCrumbs` passes the h1's first line. Seen at 1440 and 390 px: `Content › Retail ›
  Temporary residence › Visitors` above "Visitor visa". C1 has a pass and a fail side ("Transit visa" keeps 3); the browser
  line is new. `check_screen01_browser.cjs:219` and `check_qa1313_configurator_first_look_browser.cjs:53` were updated to the
  same rule and still prove the full path plus the title, so no check is weakened. No page file was touched.
* **N1 fixed** (`marginLeft`/`marginRight` from the title's own box). **N3 fixed** (`place()` runs synchronously in the layout
  effect; rAF only for observers). **N2** is outside this diff (not raised again). The module-card heads-up is answered by
  `components/MODULE.rows/UI-1b.md`.
* ADOPT-03 (`check_adopt03_error_boundary_browser.ts:174`) now proves "Page not found" by `main[data-place-name]` and the tab
  title instead of the removed where-line: same claim, still a real assertion.

## New in the fix
* **N4 (Nit)** `tests/check_ui1b_crumbs_browser.ts:157-159` · bug class: check can pass vacuously · the phone billing line
  accepts `menuFoot === null`, so if `[data-staff-menu-small]` is renamed the "below the menu rows" half passes without
  measuring anything (today it reads 280). Fix: at 390 px require `menuFoot !== null`.
* Noted, not a finding: the slot is a DOM node inserted into a React-owned parent (`rows.after(slot)`). React tolerates an
  extra sibling, the cleanup removes it, and the MutationObserver drops it when the rows go; the comment explains it, and
  UI-3 is expected to replace it.

Not run by me: `check_screen01_browser.cjs`, `check_qa1313_…`, `check_adopt03_…` (the builder runs the changed suites; CI too).

## Journey score (journey-test, reviewer role): 9 / 10, pass
Same journeys as round 1. Correct data 1 (the combination trail no longer repeats the title); Accessibility and sizes 1
(billing at 390 px: crumb 12 px above the title); Visual quality 1 (billing-390 and case-1440 match the mockups); Speed ½
(no LCP/CLS strict run; the one-frame shift N3 is gone). Others unchanged at 1.

Reviewer: Approve b6186be39171a93566f2af678b132689e84290ac
Verdict: Approve b6186be39171a93566f2af678b132689e84290ac

---

# Fresh reviewer (whole head): `b09492804b048452b1fb49cd9a6f47591e98b687`

0 Important, 2 Nit, 1 Pre-existing

A fresh Opus context with no earlier round on this PR (REVIEW §6). Read: root `REVIEW.md`, the PR body, concept §2.3, §8 UI-1b,
§9 Q3, §13 G8, the two earlier rounds, and the whole diff `git diff origin/main...b094928` (26 files). Ran: isolated copy
`rev_ui1b3` on :4462 (stopped after); `tests/check_ui1b_crumbs_browser.ts 4462`: **47/47, exit 0**; `tests/check_bk3_frame_browser.cjs 4462`:
**431/431, exit 0**; a copy of the bk3 check that prints every row's measures; my own probes (signed-in Owner at 1440 and 390 px on Home,
Clients, Cases, Tasks, Leads, Pipeline, Plan and billing, Team, Timings, All notifications, a client, an unknown /platform address;
the case officer on a case and its Review page, keyboard Back; the Studio person on Content and Fields; axe on the case page).
Risky PR (REVIEW §5)? No.

## The commits since round 2 (asked)
* **b26ed96, `where.ts:94-98` (dedupe removed): root cause.** check_screen01 clicks "Content" on a combination whose "Content" and
  "Retail" both open the same list; the adjacent-address rule dropped it. "Sales" (Sales › Leads) now goes by `AREA_WORDS`, so the
  lead trail still reads "Leads" (C1 line kept), and a new C1 line proves both same-address levels stay. No other page in my probes
  shows a repeated crumb.
* **check_w1_programs_s2 S3:** still proves the combination's place: the parents (path minus its own name) in the trail **and**
  `h1 == nsTr.label`. Same claim, split between the row and the title. Not weakened.
* **check_bk3_frame_browser.cjs (7a9af08, b094928): not weakened.** Before, the line proved only "a line with top < 200". Now it
  proves the row is above the title (`aboveTitle`) and 0–64 px over it, falling back to top < 300 when a page has no h1. Measured on this
  head: scaffold and case pages 12 px; /library/forms 32; the two not-found pages 48 (the title sits inside a notice box); all
  notifications 60 (my probe). The no-h1 rows are at top 101–218. The 218 is the 375 px /review/x1 error states, 20 px lower than
  before because the row now sits inside `main`'s padding and not in the old `-mt-5` band. The 12 px rule itself is pinned by
  check_ui1b C3 on the scaffold pages and on billing. "A page with no row fits" is safe: line 105 still requires Back on every non-home
  route, so a row must exist there. The Cases step trades `[data-where="cases"]` for `pathname === "/cases"` plus `main[data-place-name='Cases'] h1`,
  which proves the same thing (only the case area serves /cases).

## Nit
* **N5** `product/qa/reviews/claude-ui-shell-d-ui1b-crumbs.pr-body.md:13` · bug class: stale claim · the body still says "two crumbs
  opening the same page show once" and "a combination's … full path stays", both of which b26ed96 and round-1 I3 reversed (`where.ts:94-98`).
  Line 3 also says "App code: `frame.tsx` only", but `where.ts` changed. Fix: say "Sales goes as an area word; same-address levels both stay;
  a combination's last level goes when it matches the title", and name `where.ts` in line 3.
* **N6** `tests/check_basics_nav_record_name_browser.ts:81` (and the header at :5) · bug class: test name contradicts assertion ·
  "whose place line ends with its heading" now asserts `!pr.trail.includes(pr.h1)`. Fix: "its tab names it by its heading; the trail
  above holds Pipeline". (Round-1 N2, the doubled phrase in `check_bk5_start_browser.cjs:67`, is still open: see N2.)

## Pre-existing
* **P1** `/review/change/x1` (also `/review/batch|held|edition/x1`) · bug class: missing page heading · the "could not be opened" state
  has no h1 (my probe: `h1: []`, main text "This change could not be opened"), so the frame cannot measure the title and screen-reader
  heading navigation finds nothing. The client's own case pages show the same in bk3 (titleGap null). This PR did not cause it: log it for the page lanes.

## Questions and what I could not check
* Signed out, `/settings/billing` draws "Settings" 49 px over "Sign in to your firm" (the old band said "Settings › Plan and billing"
  there). Same information as before, not a finding. A later row may want no crumbs on the sign-in state.
* Not run: `check_pl11_a11y.ts`, the other changed suites (the builder and CI run them), a real screen reader, 200 % zoom, a `JOURNEY_STRICT` timing run.

## Journey score (journey-test, reviewer role): 9 / 10, pass
Journeys: the case officer opens a case ("Back · Cases", 12 px above the title, x 80 = title x at 1440, x 16 at 390), goes from Review
back to the case by keyboard (5 Tabs, Enter); the Owner on Home, Clients, Cases, Tasks, Leads, Pipeline (no row), a client (Clients),
Plan and billing, Team (Settings), Timings (Settings › Advanced) at 1440 and 390 px; the Studio person on Content and Fields (Back: Content,
"Cases (as Case officer)"). Break-it: an unknown /platform address shows "Page not found" with no group crumb.
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Back and the parents open the right pages; keyboard Back opens the case |
| Next step obvious | 1 | Back names its target; top-level pages carry no row |
| Plain words | 1 | No menu-group words in any trail |
| Feedback and state | 1 | The title and tab name the page; `main[data-place-name]` keeps the place |
| Correct data | 1 | Parents only on every probed page; combination leaf dropped (C1, C3) |
| Error recovery | 1 | Not-found pages are named and keep Back where they had it |
| Accessibility and sizes | 1 | axe 0 serious/critical on the case page at 1440 and 390; no sideways scroll on any probe |
| Speed | ½ | No wait noticed; LCP/CLS not measured (no strict run) |
| Visual quality | 1 | Case and billing at both widths match `case-1440`/`billing-390`; off-scaffold pages (Notifications 60 px) wait for lanes B and C |
| Trust and sources | 1 | Nothing AI or sourced changed; Sample data only |

Fresh reviewer: Approve b09492804b048452b1fb49cd9a6f47591e98b687
Verdict: Approve b09492804b048452b1fb49cd9a6f47591e98b687
