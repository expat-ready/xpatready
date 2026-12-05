**What.** Adds `tests/journeys/j_114.ts`, the gate A walk by screens for R1.114 (one platform banner, in English and French, with a start and an end). It has the same shape as j_113 and j_115. walks.yml now runs it on each merge, so qa gets a green GitHub run of the banner on main's app tree (P-339; qa's question on #5219, option (b)). Started by the desk for Lead 31. This PR is tests only: no app code changes.

**Plan.** The walk runs on an isolated copy (port 4483, its own database, never :4400). It uses the app's real clock and the set-up from `check_pf114_banner*` (the `/system/session/local` stand-in, Sample staff seeded in `plat_system_staff`, the firm stand-in tokens in sessionStorage, and a clean start where every current or scheduled banner is ended):
- **W1 (publish):** the Platform Owner signs in on the console's card and opens Banner from the menu. In the page's dialog they publish one banner with both messages (start now, end 2-3 minutes ahead) and a second banner starting 20 minutes ahead. Each publish writes one ALLOWED audit line with before and after.
- **W2 (inside the window, in their language):** a firm user with an English browser and one with a French browser (fr-CA) each see one bar on Home. The bar shows the English message (lang="en") first, then the French one (lang="fr"). The scheduled banner, before its start, shows on neither page.
- **W3 (after the end):** past the end, the open page drops the bar without a reload, a reloaded page shows none, and the firm read answers no banner. The Owner's page shows it in History.
- **W4 (End now):** a third banner shows on the firm page. The Owner presses End now in the page. The firm user's next page (Tasks, from the menu) shows no bar, and one ALLOWED end line is written.
- **W5 (refused in words):** a Support member has no Banner menu entry and gets "Your roles do not include the permission this page needs." at /system/banner. A direct publish gets 403 MISSING_PERMISSION with words, plus one REFUSED line. A firm token gets 403 with words. No banner is written.

**Checks and results** (fresh isolated copies, `node studio/tests/journeys/walk.mjs j_114`, live AI off, US$0):
- Run 1: 13/13, exit 0.
- Run 2: 13/13, exit 0.
- **Mutation:** with the firm read's `endAt: { gt: now }` removed from `api/src/platform/banner/service.ts` (the end time ignored; reverted afterwards, not committed), j_114 fails 11/13, exit 1: W3 (the bar is still on the open page and after a reload, and the firm read still answers the ended banner) and W4 (after End now the next page still shows a bar). Restored: 13/13.

The walks workflow picks the file up through walk-plan.mjs: it walks the journeys a PR adds or changes, and on push every `tests/journeys/j_<n>.ts` a merge adds.

Done when: j_114 passes twice on fresh isolated copies and fails if the banner's end time is ignored (Mutation line); the walks workflow picks it up; pr-suites and ci are green; the Approve line is staged in the pr-comments file; the branch is pushed with its pr-body file.

Mutation: firm read ignores `endAt` (service.ts line 197 without `endAt: { gt: now }`) → j_114 W3 and W4 FAIL (11/13, exit 1); restored → 13/13.

Explainer: a test-only PR. It adds one journey file that walks R1.114 the way a person does, so the banner keeps being proven on each merge.

Completes: R1.114

Duplicate check: searched open PRs, remote branches (`git ls-remote` for j_114/j114), `tests/journeys/` on main 5ec22dd86, `BACKLOG*.md`; none (the desk also checked at 21:5x IST).

Docs read: none (no new library API; the Playwright calls are the ones j_113, j_115 and check_pf114_banner_browser.ts already use).

Card unchanged: tests/journeys is not on a module card.

On the demo: nothing changes in the app. To try it at :4400, go to console › Banner and publish a banner; a firm page then shows it.

Cost: US$0 (no model call). Review: the reviewer only, no breaker (tests only, per the brief).

Questions: none. No app fault showed up.

Stop after 3 tries on any one step.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQvBaLbcFGr3z16MKu
