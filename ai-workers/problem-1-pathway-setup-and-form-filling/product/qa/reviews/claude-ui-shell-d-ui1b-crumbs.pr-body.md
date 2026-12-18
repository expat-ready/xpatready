Title: screens: R1.80 UI-SHELL-POLISH UI-1b — crumbs (parents only) and Back above the page title; the where-line goes

No migration; no shared contract changed. App code: `web/src/components/frame.tsx` (`WhereLine` → `PageCrumbs`, `PageScaffold` crumbs, the frame's main column) and `web/src/components/where.ts` (the parents rule `parentsOf` and two word lists). Tests: the bodies of `readCrumbs`/`goBack` in `tests/lib/shell.cjs`, and the checks the helpers do not cover. Docs: `design/TEAM-PATTERNS.md` B1.

Duplicate check: searched BACKLOG rows (UI-1b, UI-SHELL-POLISH), branches and open PRs ("UI-1b", "crumb", "WhereLine", `tests/lib`), `main`'s code (`WhereLine`, `PageCrumbs`, `parentsOf`), `qa/BUGS.md`; none (18 Dec, after 20:06 IST, on 05a5c7bc13).

Item: R1.80

## What and why
Lane UI-SHELL-D, the last shell part before Film 1 (P-1107); UI-4b, then UI-3a and bug cluster C wait for it. Brief `night/briefs/2026-12-18-19.md` (Lead 21) = PR 2 of `design/briefs/switch-2026-12-18/lead17-speed-brief-UI-1b.md`. Concept `screens/UI-SHELL-POLISH/concept.md` §2.3, §3 ("Chrome above title"), §8 row UI-1b, §9 Q3, §13 G8 (Carbon breadcrumb [C3]).

* **The where-line band is gone** (`frame.tsx`: `WhereLine` → `PageCrumbs`). One crumb row: Back (one level up), the page's **parents only**, and for staff the other area ("Cases (as Case officer)" / "Content"), 12 px font, no border, no fill.
* **Where it sits:** `PageScaffold` draws it 12 px above its title and claims it (its actions stay level with the title, as `mockups/case-1440.png`). A page not on the scaffold yet gets the same row from the frame, just above its title, inset to the title's left edge (the case page centres its body in `max-w-7xl`; the row follows it, `FrameCrumbs`). So no page loses Back while lanes B and C move pages onto the scaffold.
* **Parents only** (`where.ts` `parentsOf`, pure, unit-checked): the last crumb goes when it is the page itself (links nowhere); a menu group (Work, Clients and cases, Corporate, Firm, My account; and any crumb that links nowhere, "Shared library", "History", "Demo") is not a page; the Sales area's own name is not either; a crumb that opens this very address is dropped; a last crumb with the title's own words is the page and goes (review I3). Two crumbs that open the same list both stay (a combination opened from the list: "Content" and "Retail"), so a combination shows its levels above its name: Content › Retail › Temporary residence › Visitors over "Visitor visa" (C11.16, QA-1313). Result: Home, Leads, Cases, Clients, Tasks, the Settings hub draw nothing; a case shows Back · Cases; a client page Clients; Team Settings; Timings Settings › Advanced.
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

## Results (18 Dec, cloud lane, isolated copies, live AI off)
* `check_ui1b_crumbs_browser.ts` (1440 and 390 px): 46/46 exit 0 on b6186be (copy ui1bg); 47/47 exit 0 on b26ed96 (copy ui1bg, after the same-address fix); 47/47 exit 0 on b094928 (fresh copy screens_ui1b2). The reviewer ran it twice on its own copy (b6186be): 46/46, exit 0 both.
* **Fails on origin/main** (3aeb374c2d, with this branch's test, helpers and `where.ts` word lists copied in, main's frame): 20/46, exit 1 (the band, the trail ending with the page, no crumbs above the title).
* Axe journey `check_pl11_a11y.ts`: 250/250, 0 problems. The new check's axe lines (case page, Team, 1440 and 390): 0 serious or critical.
* Every suite that reads the crumbs (48 files, `--only`, two runners): all PASS after the fixes below. First pass on b6186be: 45 PASS; `check_screen01` and `check_w1_programs_s2` failed on a real fault (the same-address rule dropped "Content" from a combination opened from the list: fixed in b26ed96, rule removed, a C1 line added); `check_bk3_frame` failed on its own 200 px bound now that the phone row sits under the menu rows (review I2): now measured as the row's gap to the title (≤ 64 px), 431/431; `check_f10_film_words` could not launch this container's browser (environment): 24/0 with `PW_CHROMIUM=/opt/pw-browsers/chromium`. `check_studio_browser.cjs` is skipped outside CI (resets the demo).
* `graph.mjs --check` exit 0; `count-any` 413 = base 413; `module-cards.py pr`: only main's own `api/src/MODULE.cases.md` (41 lines, not this PR).
* Shots (1440 and 390: case, client, Plan and billing, Team, Home) match the mockups' layout: Back and the parents in one 12 px row over the title, the case page's actions level with its title; on a phone the row sits under the menu rows.
* Reviews: round 1 Changes (8dac37a089: exit code, phone row, combination leaf), all fixed in b6186be; round 2 Approve b6186be (Nit N4 fixed in b26ed96); fresh whole-head review Approve b094928 (Nits N5, N6 fixed in the next commit: this body and one test name; P1 pre-existing: the /review/…/x1 error pages have no h1).

## Questions for the tech lead (recommendation taken; each can be undone)
1. **Back beside the crumbs.** The mockups show only the crumb; the brief says "crumbs and Back". I keep Back as the row's first item (it is the frame's one way up on every page). Recommendation: keep; drop it in one line if the mockup is the rule.
2. **Pages not on PageScaffold yet** get the same row from the frame, inset to their title (up to 64 px over it, their own spacing), until lanes B and C move them onto the scaffold (then 12 px). Recommendation: keep, so no page loses Back meanwhile.
3. **`where.ts` touched** (outside the brief's named parts): the parents rule and two word lists; no other open PR reads it. Recommendation: keep.

Cost: US$0 (no model call, live AI off).
Docs read: none (no new library API).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRaF49UspckZRGvhCr
