Title: screens: R1.80 UI-SHELL-POLISH UI-1b — crumbs (parents only) and Back above the page title; the where-line goes

No migration; no shared contract changed. App code: `web/src/components/frame.tsx` only (`WhereLine` → `PageCrumbs`, `PageScaffold` crumbs, the frame's main column). Tests: the bodies of `readCrumbs`/`goBack` in `tests/lib/shell.cjs`, and the checks the helpers do not cover. Docs: `design/TEAM-PATTERNS.md` B1.

Duplicate check: searched BACKLOG rows (UI-1b, UI-SHELL-POLISH), branches and open PRs ("UI-1b", "crumb", "WhereLine", `tests/lib`), `main`'s code (`WhereLine`, `PageCrumbs`, `parentsOf`), `qa/BUGS.md`; none (18 Dec, after 20:06 IST, on 05a5c7bc13).

Item: R1.80

## What and why
Lane UI-SHELL-D, the last shell part before Film 1 (P-1107); UI-4b, then UI-3a and bug cluster C wait for it. Brief `night/briefs/2026-12-18-19.md` (Lead 21) = PR 2 of `design/briefs/switch-2026-12-18/lead17-speed-brief-UI-1b.md`. Concept `screens/UI-SHELL-POLISH/concept.md` §2.3, §3 ("Chrome above title"), §8 row UI-1b, §9 Q3, §13 G8 (Carbon breadcrumb [C3]).

* **The where-line band is gone** (`frame.tsx`: `WhereLine` → `PageCrumbs`). One crumb row: Back (one level up), the page's **parents only**, and for staff the other area ("Cases (as Case officer)" / "Content"), 12 px font, no border, no fill.
* **Where it sits:** `PageScaffold` draws it 12 px above its title and claims it (its actions stay level with the title, as `mockups/case-1440.png`). A page not on the scaffold yet gets the same row from the frame, just above its title, inset to the title's left edge (the case page centres its body in `max-w-7xl`; the row follows it, `FrameCrumbs`). So no page loses Back while lanes B and C move pages onto the scaffold.
* **Parents only** (`where.ts` `parentsOf`, pure, unit-checked): the last crumb goes when it is the page itself (links nowhere); a menu group (Work, Clients and cases, Corporate, Firm, My account; and any crumb that links nowhere, "Shared library", "History", "Demo") is not a page; the Sales area's own name is not either; a crumb that opens this very address is dropped; two crumbs opening the same page show once ("Sales › Leads" → "Leads"). A combination's levels all link, so its full path stays (C11.16, QA-1313). Result: Home, Leads, Cases, Clients, Tasks, the Settings hub draw nothing; a case shows Back · Cases; a client page Clients; Team Settings; Timings Settings › Advanced.
* **The place's own name** (the trail's old last crumb) still names the browser tab and workspace tab, unchanged; the frame also writes it on `main[data-place-name]` so checks read the same value they read before.
* **Group words in `where.ts`**, not imported from `nav-config.ts`: importing it pulled four modules into every page's first load (`check_adopt04_chunks.ts` failed). `check_ui1b_crumbs_browser.ts` C1 fails if the two lists ever differ.
* **Tests:** `tests/lib/shell.cjs`: `readCrumbs` adds `title` (the page's h1) and `place` (main[data-place-name]); `goBack` unchanged in behaviour (its comment only). The checks that asserted "the trail ends with the page" now assert the parents in the trail and the page in `place` / the title; each keeps what it proved (list below).
* **TEAM-PATTERNS B1** (the "Page" row and the checklist): the breadcrumb lives in the page header above the title, parents only; a new row under "Where we already chose differently" says why (Q3).

Not in this PR: the header (UI-4b, next), menu behaviour (UI-3), the pages' own headers (lanes B, C). `modules/platform/frame.tsx`, `nav-config.ts`, `workspace.tsx` and page files are untouched. `where.ts` is touched (one new function and two word lists): it is the crumbs' own words file, read by no other open PR.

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
