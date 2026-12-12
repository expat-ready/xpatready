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
4. New `tests/check_adopt05_nav_shell_browser.ts`; selector change in the 26 files; the four assertions rewritten (before/after below).
5. Isolated copy: the new check, `check_bk3_frame_browser.cjs`, `check_bk3_frame.ts`, the changed checks; screenshots at 375/1024/1440; keyboard walk; axe.

## Done when; stop after 3 tries on the same failing step
Done when: `tests/check_adopt05_nav_shell_browser.ts` exits 0 on a fresh isolated copy: every entry of today's two lists appears exactly once, in its group, in both menus; a person without an entry's key does not see it (`visibleSections` unchanged); three staff pages show the crumb trail ending at their h1; `check_bk3_frame_browser.cjs` and `check_bk3_frame.ts` pass unchanged; keyboard-only walk; axe-core 0 serious or critical; widths 375, 1024 and 1440; US$0, no live AI.

Mutation: to be filled with the check (one per business rule).

## Questions
None open.

Docs read: none (no new library API).
Cost: US$0.

On the demo: after merge, at :4400 sign in as a firm's Owner and look at the left menu: four groups; open Team and read "Firm settings › Team" on the place line.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiUEBtMXe4SWV6ugvxS
