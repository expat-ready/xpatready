Title: screens: ADOPT-05 (R1.80) — staff menu in four groups from one nav config, group crumb, page scaffold

No migration; no shared contract changed (web shell only: `modules/platform/`, `components/frame.tsx`).

## Explainer
What changed: the staff left menu now has four named groups (Work, Clients and cases, Firm settings, My account), instead of "Work" plus about 28 entries in one flat "My account" list. The groups come from one new nav config (`modules/platform/nav-config.ts`) that both the narrow menu (rows above the page, below 768 px) and the wide side column read. The Demo group is unchanged. Every staff page's crumb trail now starts with its group ("Firm settings › Team"). A page scaffold (`PageScaffold`: one h1, an intro, an actions slot) is added, and Team, Firm profile and Offices use it.
Why: ADOPT-05 (CR-870, P-992 "Should"): a staff member finds a page in one glance. The concept was approved on #6626.
What could break: checks and journeys that found menu entries under the "My account" landmark. Their selector prefix moves to `[data-staff-menu]` (the side column); the entry attribute `data-account-section` is unchanged.

## What and why
BACKLOG row ADOPT-05 (CR-870), R1.80 anchor. Concept and challenge: `product/screens/adopt-05-nav-shell/` (merged in #6626, concept only).
The tech lead's answers on #6626 (Lead 12, 17:5x IST 12 Dec, https://github.com/expat-ready/xpatready/pull/6626#issuecomment-7651388468), quoted:
> * **Concept approved (P-223 (4)).**
> * **Q1: (A).** Four landmarks, as the row says. In the same PR, change the 26 files' selector prefix to `[data-staff-menu]` (a mechanical change), and rewrite the four assertions (bk384 N3, pf6a DW6, pf18h, demo_link) to the same intent, each named in the PR body with before and after. Do not weaken any assertion. Leave PL-10's files alone.
> * **Q2: yes.** The first crumb names the entry's group ("Firm settings › Team"). Keep the crumb data in the one nav config, so PL-22 can later move crumbs into the header without a second source.
> * **Q3: one PR** (one row = one PR).

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (ADOPT-05, grouped sidebar, nav config, page scaffold), open PRs and remote branches (GitHub search "ADOPT-05", "nav shell": 0 open; #6626 merged, concept only), main's web code at 1bac7b091b, qa/BUGS.md; none.
PL-10's files (`tokens.css`, `email-layout.ts`, the token file and script, the raw-hex count check): not touched; no raw hex added.

## Plan
1. `group` field on `ACCOUNT_SECTIONS` and `WORK_MENU` entries; `nav-config.ts` (groups, `navSections`, `groupOf`, `placeCrumb`). Done.
2. `frame.tsx` `AccountMenu` draws the groups in both menus; `Place` puts the group as the first crumb. Done.
3. `PageScaffold` in `components/frame.tsx`; Team, Firm profile and Offices on it. Done.
4. New `tests/check_adopt05_nav_shell_browser.ts`; selector prefix `nav[aria-label="My account"]` → `[data-staff-menu]` in 26 files (54 places; `data-account-section` unchanged); the four assertions rewritten (below). Done.
5. Isolated copies: the new check, `check_bk3_frame_browser.cjs`, `check_bk3_frame.ts` and every changed check; screenshots at 375/1024/1440; keyboard walk; axe. Done (results below).
Touch beyond the row's list (the tech lead's Q1 (A) and challenge M3): the 26 test files, `staff/team-page.tsx`, `settings/firm-profile-page.tsx`, `settings/offices-page.tsx`, and module card rows `web/src/MODULE.rows/ADOPT-05.md` and `web/src/components/MODULE.rows/ADOPT-05.md`. No `qa/built` file: ADOPT-05 sits under the R1.80 anchor and has no capability row.

## The four rewritten assertions (Q1 (A): same intent, none weaker)
1. `check_bk384_names_browser.ts` N3, Work list.
   Before: the "Work" landmark's links equal `WORK_MENU` (8 addresses, in order).
   After: every `WORK_MENU` address is in the side column exactly once, and the "Work" landmark's links equal a fixed list (Home, Tasks, Leads, Prospects, Bookings, Reports, Complaints, in order). This is stricter: a duplicate now fails, and so does any wrong order.
2. `check_bk384_names_browser.ts` N3, box entries.
   Before: Team, Licences, Security, Terms, Profile and Availability are all links in the "My account" landmark.
   After: Team, Licences, Security and Terms are links in the "Firm settings" landmark, and Profile and Availability in "My account". This is stricter: each entry must be in its named group. (The click loop on each Work-list link now finds it anywhere in the side column; that is a selector change, review I1.)
3. `check_pf6a_frame_browser.ts` DW6.
   Before: the "My account" landmark's `data-account-section` labels equal `visibleSections(ACCOUNT_SECTIONS, keys)`, in order.
   After: the side column's `data-account-section` labels are the same set as `visibleSections(…)` (none dropped, none added), and in the nav config's group order. The planted-entry half also gains `group: "account"`.
4. `check_pf18h_home_browser.ts`.
   Before: the "My account" landmark's first link is /home.
   After: the side column's first link is /home, and it is also the first link of the "Work" landmark. This is stricter.
5. `check_demo_link.ts` (source).
   Before: `frame.tsx` contains `WORK_MENU.map(` and `aria-label="Work"`, `DEMO_MENU.map(` and `aria-label="Demo"`.
   After: `frame.tsx` calls `navSections(` and labels each group with `aria-label={s.group.label}`; `nav-config.ts` reads `WORK_MENU` and names a `label: "Work"` group; the Demo half is unchanged.

## Done when; stop after 3 tries on the same failing step
Done when: `tests/check_adopt05_nav_shell_browser.ts` exits 0 on a fresh isolated copy: every entry of today's two lists appears exactly once, in its group, in both menus; a person without an entry's key does not see it (`visibleSections` unchanged); three staff pages show the crumb trail ending at their h1; `check_bk3_frame_browser.cjs` and `check_bk3_frame.ts` pass unchanged; keyboard-only walk; axe-core 0 serious or critical; widths 375, 1024 and 1440; US$0, no live AI.

Mutation: web/src/modules/platform/account-sections.ts Team's group "firm" -> "account" -> "ADOPT-05 BR-1 pass (Owner, 1440/1024/375 px)" and "Q2 pass (Team)" fail (exit 1, 38/43)
Mutation: web/src/modules/platform/nav-config.ts navSections `visibleSections(account, keys)` -> `[...account]` (keys ignored) -> "ADOPT-05 BR-2 pass/fail (1440/1024/375 px)" and the Case officer's "BR-1 pass" fail (exit 1, 33/43)
Mutation: web/src/modules/platform/nav-config.ts navSections drops `.filter((s) => s.entries.length > 0)` -> "ADOPT-05 BR-3 pass" and "BR-3 fail" fail (exit 1)
Mutation: web/src/modules/platform/nav-config.ts placeCrumb's fallback "My account" -> "Work" -> "ADOPT-05 Q2 fail" fails (exit 1)
Mutation: web/src/modules/platform/frame.tsx group navs with `key` before `aria-label` -> check_bk3_frame.ts "no page draws its own trail" fails (155/156; found in the build and fixed in a76f6b7001)

## Checks and results (each on its own fresh isolated copy, never :4400)
* `tests/check_adopt05_nav_shell_browser.ts`: 43/43, exit 0. Fresh copy of the final code (a05final), after the mutation runs. It covers the Owner and the Case officer at 1440, 1024 and 375; axe 0 serious or critical at each width; keyboard walk from the menu's first link to Team, then Enter.
* `check_bk3_frame_browser.cjs`: 431/431, exit 0. `check_bk3_frame.ts`: 156/156, exit 0. Both unchanged.
* The four rewritten assertions: `check_bk384_names_browser.ts` 34/34, exit 0 (after the review I1 fix); `check_pf6a_frame_browser.ts` 52/52, exit 0; `check_pf18h_home_browser.ts` 25/25, exit 0; `check_demo_link.ts` 10/10, exit 0.
* The 22 selector-only checks and journeys, each exit 0: aud4s, fo3st2, fo3v, pf11s, pf13, pf18ns, pf18s help, pf18s notifications, pf18s offices, pf19s, pf20s, pf31, pf5s firm profile, pf5sp3, pf5t, pf6 staff, pf6f, j_100, j_45, j_46, j_5, j_92, j_6. j_6 first failed 5 lines because its PF-6b sub-run calls bare `tsx`, which my runner did not have on PATH; with the project's `tsx` on PATH it passes 63/63, exit 0.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, equal to the base (exit 0). Web typecheck: exit 0.
* `run-suites.sh --changed origin/main..HEAD`: because `components/frame.tsx` is the shell around every page, the selector picks every browser suite (ALL). The local run reached the session's 30-minute background limit and was stopped before it printed an exit code, so no local exit code is claimed. Following `/next` step 4 for ALL, I ran the suites of the files touched (above, all exit 0); the PR's GitHub `pr-suites` check runs the rest.
* Screenshots (git-ignored, on the lane's copy): `product/screens/adopt-05-nav-shell/screenshots/adopt05-{owner,officer}-team@{1440,1024,375}.png`, `adopt05-owner-team-keyboard@1440.png`.
* Breaker: not run. No money, schema or new screen is involved. The key rule is `visibleSections`, unchanged, and BR-2's pass/fail and its mutation prove it at three widths.

* CI `types` (ci.yml, `typecheck.mjs`) failed on 365892e7e7 with 3 new TS2835 errors: the api tsconfig (nodenext) reads `nav-config.ts` and `release-one-menu.ts` through the new check, and their relative imports had no extension. Fixed by naming `.ts` on the three imports, as `header-identity.ts` and `today-bookings.ts` already do (web's bundler resolution allows it). The failing CI run is the fail test; local `node product/tools/typecheck.mjs` now prints "PASS  no new type errors (15 known, 0 fixed)", exit 0; `check_demo_link.ts` 10/10; nav-config loads in Node.

## Review findings, each answered once
* Reviewer round 1 on 1df9d96c48, Changes. I1 (bk384's click loop still used the Work landmark): fixed in 3445b79c0e, and bk384 passes 34/34. I2 (the before/after pairs and Mutation lines missing): fixed in this body. Nit ("Work › Home": on Home the first crumb "Work" links to Home itself): kept. The group crumb comes from the one nav config, as the tech lead's Q2 asked; a self-link on a group's own first page is harmless. A rule for it would be PL-22's move of crumbs into the header.

## Questions
None open.

Docs read: none (no new library API).
Cost: US$0.

On the demo: after merge, at :4400 sign in as a firm's Owner and look at the left menu: four groups; open Team and read "Firm settings › Team" on the place line.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiUEBtMXe4SWV6ugvxS
