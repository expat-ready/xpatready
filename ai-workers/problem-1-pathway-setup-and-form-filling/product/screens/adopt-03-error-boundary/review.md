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

Reviewer: Changes bd4bf68c963a9d06812a1fe929c8e51bd4dee3aa
