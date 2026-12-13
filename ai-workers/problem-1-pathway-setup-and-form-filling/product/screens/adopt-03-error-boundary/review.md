# ADOPT-03 review: error boundary per route, not-found inside the shell (R1.80 anchor), round 1

Head reviewed: `bd4bf68c963a9d06812a1fe929c8e51bd4dee3aa` (PR #6811, branch `claude/relaxed-turing-mwegvs`, diff `origin/main...bd4bf68c96`).
Reviewer: a fresh context that did not build the row (skill screen-review, root `REVIEW.md`). Own isolated copy `review_adopt03` on :4475 (never :4400 or :4463), stopped afterwards.
Not a risky PR (REVIEW.md §5): no money, permission, sign-in, schema, migration or CI path changes.

**1 Important, 2 Nit, 0 Pre-existing.** Verdict: **Ship after fixes** (Changes). Journey score (the one for this check): **8.5 / 10, pass** (`journey-test-reviewer-2026-12-13.md`).

## Findings
1. **Important. The staff case runs through the wrong boundary, and the check cannot tell** (bug class: the test proves nothing; a race in the test switch).
   `web/src/components/ui/route-boundary.tsx:26-31` and `:65`: the outer boundary (the shared `Frame`'s) holds back its own switch only after the inner boundary (`PlatformFrame`'s, `modules/platform/frame.tsx:152`) has drawn and set `outer.inner`. `PlatformFrame` draws "Checking who is signed in…" first, so there is no inner boundary yet. The outer switch's `/api/demo/status` (a fast 401) answers before `/me` and the terms check, and the **outer** boundary fails.
   Evidence on :4475, `/tasks` with the switch on: the place line reads "Your questions" (the outside frame's default) instead of "Work › Tasks". The banners are gone, and at 375 px `[data-staff-menu-small]` is gone (0 found), so no menu is left on a phone. When I hold back `/api/demo/status` by 3 s (Playwright route), the inner boundary catches: "Work › Tasks" stays and the small menu stays (1 found).
   So the product code works for a real render error inside a staff page. But `check_adopt03_error_boundary_browser.ts:62` (`chrome: ["[data-staff-name]", "[data-ws-slot], [data-workspace]"]`) passes either way, because `[data-workspace]` is on the frame root. Removing `PlatformFrame`'s `RouteBoundary` would still give 77/77. The Done when for the staff page at 375 px ("the other menus still usable") is therefore not proved. The PR's only mutation covers the shared `Frame`.
   Fix:
   * Make the switch fire only in the innermost boundary, whatever the timing. For example, give `RouteBoundary` a `testSwitch` prop: on for `PlatformFrame`, `PortalFrame`, and `Frame` only when it is not a staff frame. Or let the outer switch fire only when no `PlatformFrame` is in the tree.
   * In the check, assert the staff place line still reads "Work › Tasks" at each width and `[data-staff-menu-small] a[data-work-link]` > 0 at 375 px.
   * Add a mutation line: `PlatformFrame`'s `RouteBoundary` removed → that check FAILs.
2. **Nit. The in-shell not-found is placed in "My account"** (bug class: wrong place label). `App.tsx:70` draws `<PlatformFrame>` with no crumbs. `Place` falls back to `placeCrumb()`, which answers "My account" for an unknown path (`modules/platform/nav-config.ts:51`). So on `/platform/no-such-page`, the place line and the workspace tab read "My account" above "Page not found" (screenshot `nf-in.png`, 1440 px). Fix: pass `crumbs={[{ label: "Page not found" }]}` with a null first crumb, or have `placeCrumb` give no group for an address no page answers.
3. **Nit. The error stays when only the query changes** (bug class: reset key too narrow). `route-boundary.tsx:41` and `:67` reset on `pathname` only. With the switch already off, moving from a failed `/tasks` to `/tasks?view=unassigned` keeps the error state, so Try again is needed. Fix: key the reset on `pathname + search`, as the PR body's "moving to another address clears it" says.

## What holds (checked on :4475)
* The new check passed 77/77 twice (exit 0). The public `/pricing`, Content `/library/fields` and portal Sign in fail inside their own frames at 1440, 1024 and 375 px. Their menus stay, axe-core finds 0 violations, Try again (keyboard Enter) recovers, and the tab-wide `TabBoundary` (IR-12 BR-7, the tab's own error page) never shows.
* The test switch can never be on off a local copy: `api/src/demo-off.ts` makes every `/api/demo/*` a bare 404 off a local copy, and the check's 404 and 502 fail sides hold.
* Unknown staff addresses `/home/x`, `/money/xyz`, `/account/nope`, `/settings/foo` and `/money/payx` show the not-found body inside the staff shell. The public ones (`/money/pay`, `/front-office/web-form`, `/no-such-page`) stay public. Signed out, `/platform/no-such-page` shows the staff sign-in card and nothing else. `PUBLIC_UNDER_STAFF` covers every public route under a staff prefix (`money/pay/:token`, `money/pay/:token/done`, `front-office/web-form/:token`; route tables grepped).
* The deviation from the brief (boundary in the three frames, not `modules.tsx`) is named in the PR body with its reason. The reason holds: each page draws its own frame inside its route element.
* Words: "This page could not be shown", Try again, "Go to your home" / "Go to the home page", and a reference line with no stack or error text. No horizontal scroll at 375 px or at 200 % zoom (640 px at 2×).
* Graph (P-86, the screen-to-capability map): `graph.mjs` reports no gap for `route-boundary` or the new check.

## Quality dimensions (D1-D20)
D1 Requirement fit: Partly. Done when met for public, Content and portal; staff at 375 px is unproved (1). · D2 Data integrity: N/A, no writes. · D3 Reuse and normalisation: Met, reuses the team's `ErrorState` and `NotFoundBody`. · D4 Rule integrity: N/A. · D5 Stability and recovery: Met, Try again remounts the page and a new address clears the error. · D6 Freshness and governance: N/A. · D7 AI trust: N/A. · D8 Orientation: Partly, place line wrong under (1) and (2). · D9 Flow of information: Met, two ways out. · D10 Language and guidance: Met. · D11 Feedback and state: Met, `role=alert` and the reference line. · D12 Visual quality: Met (screenshots `tasks-fail-1440.png`, `tasks-fail-375.png`). · D13 Accessibility and responsive: Partly, axe 0 and keyboard fine, but the 375 px staff menu is lost under (1). · D14 Looks like the team's product: Met, team `ErrorState`. · D15 Speed: Met. · D16 Testability: Partly (1). · D17 First-use intuitiveness and D20 User pain solved: simulated only. · D18 Information provenance: N/A. · D19 End-to-end capability closure: Met.

## BIC scorecard (EXPERIENCE.md §6)
Case-side screens only. This is shell plumbing, so BIC-01 to BIC-12 and BIC-14 to BIC-17 are N/A.
* BIC-13 (errors say what and how to fix): Met, the error state says what happened and gives the next step.
* BIC-18 (states drawn): Met.
* BIC-19 (layout): Met, one heading and one primary button.
* BIC-20 (keyboard and zoom): Met, Tab reaches Try again and 200 % zoom has no sideways scroll.

## Could not check
A real screen reader. An intended user's unaided walk (D17, D20: the founder's). A genuine render error thrown by a real page, rather than the switch (none is known on main). The inner boundary's behaviour was shown only by delaying the switch's status call (finding 1).

## Questions
None. Nothing in the row is left out beyond the findings.

Round 1 line: `Reviewer: Changes bd4bf68c963a9d06812a1fe929c8e51bd4dee3aa`

## Round 2 (diff only, P-277): `git diff bd4bf68c96..bd7e1907a9`
Head reviewed: `bd7e1907a9c51ca61d0c7a7653031f0684b8972f` (commits 63fdc3b527, bd7e1907a9). I only read the code. No isolated copy was started because the builder's regression run shares `web/dist`. The builder reports the check at 88/88. I did not rerun it.

**0 Important, 1 Nit (N2, carried over; no new finding), 0 Pre-existing.**
* **1 (Important): fixed, root cause.** The race came from the nesting mark, which is now gone. `route-boundary.tsx:40` and `:58-62` add a `probe` prop. `components/frame.tsx:145` turns it off when the frame is drawn with `pageBoundary`, and `modules/platform/frame.tsx:143` sets that. So on a staff page only `PlatformFrame`'s boundary holds the switch, whatever the timing. The check now asserts "Work › Tasks" on the place line at every width and the small menu's links at 375 px (`check_adopt03_error_boundary_browser.ts:83-89`, asserts at :87-88). It also names the `PlatformFrame` mutation (lines 11-12). Without the inner boundary nothing fires on a staff page, so the "fails inside its own frame" line fails.
* **2 (Nit): partly fixed.** `App.tsx:70` passes the crumb "Page not found". But `Place` still puts `placeCrumb()` in front of it (`modules/platform/frame.tsx:108`, `nav-config.ts:51`), so `/platform/no-such-page` reads "My account › Page not found". The new check line (`:166`) only tests `includes("Page not found")`. This does not block. Fix if wanted: skip the group crumb when the page passes its own first crumb, or assert the exact line.
* **3 (Nit): fixed.** `route-boundary.tsx:61` resets on path plus query and on each navigation key (`:37`). A link to the same address clears the error too (the breaker's m2). Both are covered by the check at `:107-126`. Each reset happens only on a move, so there is no re-render loop.
* **The breaker's fixes in the diff hold.** m3: `STAFF_ADDRESS` and `PUBLIC_UNDER_STAFF` are case-insensitive (`App.tsx:77-78`), with a pass and a fail side in the check. m5: the switch counts only a 401 (`route-boundary.tsx:25`), with fail sides for 403 and 429 added. It still never fires off a local copy, because `/api/demo/*` is a 404 there.
* **Left out, named by the builder and raised to the Lead as rows (P-582: left-out work is named):** M1, client link frames with no boundary; M3, a malformed %-address blanks the page (pre-existing, `components/workspace.tsx`); m1, focus after Try again; m4, `/system/x`. These are outside this diff, so they are not findings here.

Reviewer: Approve bd7e1907a9c51ca61d0c7a7653031f0684b8972f
