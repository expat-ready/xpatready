Title: screens: R1.80 UI-SHELL-POLISH UI-1b — crumbs (parents only) and Back above the page title; the where-line goes

No migration; no shared contract changed. App code: `web/src/components/frame.tsx` only (`WhereLine` → `PageCrumbs`, `PageScaffold` crumbs, the frame's main column). Tests: the bodies of `readCrumbs`/`goBack` in `tests/lib/shell.cjs`, and the checks the helpers do not cover. Docs: `design/TEAM-PATTERNS.md` B1.

Duplicate check: searched BACKLOG rows (UI-1b, UI-SHELL-POLISH), branches and open PRs ("UI-1b", "crumb", "WhereLine", `tests/lib`), `main`'s code (`WhereLine`, `PageCrumbs`, `parentsOf`), `qa/BUGS.md`; none (18 Dec, after 20:06 IST, on 05a5c7bc13).

Item: R1.80

## Plan
Brief: `night/briefs/2026-12-18-19.md` (Lead 21) = PR 2 of `design/briefs/switch-2026-12-18/lead17-speed-brief-UI-1b.md`. Concept: `screens/UI-SHELL-POLISH/concept.md` §2.3, §3 ("Chrome above title"), §8 row UI-1b, §9 Q3, §13 G8 (Carbon breadcrumb [C3]).

1. `frame.tsx`: the where-line band goes. One crumb row, `PageCrumbs`: Back (one level up), the page's **parents only**, and for staff the other area. `PageScaffold` draws it 12 px above its title and claims it; on a page not yet on the scaffold the frame draws the same row at the top of the page, where the title starts, so no page loses Back.
2. Parents only (`parentsOf`): the last crumb goes when it is the page itself (links nowhere); a menu group (Work, Clients and cases, Shared library, History) and a crumb linking to this very address are not parents. A top-level page shows none.
3. Tests: `readCrumbs`/`goBack` bodies; the checks that asserted the current page in the trail now assert it in the title.
4. TEAM-PATTERNS B1: crumbs live in the page header, above the title (Q3).

## Done when
* A browser check at 1440 and 390 px (`tests/check_ui1b_crumbs_browser.ts`, new) passes twice on a fresh isolated copy (exit 0) and fails on origin/main.
* The axe journey (`tests/check_pl11_a11y.ts`) shows 0 problems.
* Shots of Home, a client page and a case page at 1440 and 390 match the mockups (`design/mockups/case-*`, `billing-*`, `home-*`).
* CI green; a fresh Opus reviewer's `Reviewer: Approve <full head sha>` on the head.

Stop after 3 tries on any step.

Cost: US$0 (no model call, live AI off).
Docs read: none (no new library API).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRaF49UspckZRGvhCr
