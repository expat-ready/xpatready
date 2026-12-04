Title: runtime: R1.114 — PF-114 part 2: platform banner screens (stacked on #4929)
Draft: yes (base main, head claude/nifty-lovelace-ido9hz; stacked on #4929, P-905/P-906)

Stacked on #4929

Depends-On: #4929

runtime: R1.114 (platform banner) — PF-114 part 2 (screens): our console's Banner page and the banner in every signed-in firm frame.

**What and why.** Part 1 (#4929) built the banner's rules and API. This part puts it on screen. The Platform Owner opens console › Platform › Banner (`/system/banner`, replacing the placeholder) and publishes, edits and ends (End now) or cancels (a scheduled one) one banner at a time: English and French messages with counters, a start and an end picked in their own time with UTC under it, Advanced (severity Info or Warning, dismissible), a reason, and a live preview that is the firm bar itself. Every window shows UTC and the reader's own time. Each refusal gets its own words and action (overlap with "Show it", stale, ended, gone, not allowed, signed out); Retry only for a network error or a 5xx. Firm staff see the banner at the top of every signed-in firm page (My account and Settings, Sales, Cases, Clients; never the client view), English then French (`lang="fr"`), Warning with ▲ and the word as well as colour, as plain text (no link), with Dismiss when allowed; it is read on each page, every 5 minutes, on tab focus and at its end (the server's clock decides). Approved concept: `screens/PF-114/concept-part2.md` (Lead 17 on #4933: questions 0-3 yes).

**Plan (done).**
1. c8bedc5, a server rule flagged for the reviewer: part 1's round 3 Nit, Hangul fillers and the blank braille pattern are no visible text (`api/src/platform/banner/contract.ts`, a step in `tests/check_pf114_banner.ts`).
2. `web/src/modules/system/banner-page.tsx`, `web/src/modules/system/banner-contract.ts` (pure parts), `web/src/modules/platform/platform-banner.tsx` (`BannerBar` + `PlatformBanner`), one mounting line in `platform/frame.tsx`, `front-office/sales/sales-frame.tsx`, `runtime/cases.tsx`, `runtime/clients.tsx` (question 0).
3. Tests `tests/check_pf114_banner_browser.ts`, `tests/check_pf114_banner_web.ts`; `tests/check_console_routes_browser.ts` reads the built page instead of its placeholder; `web/src/MODULE.rows/PF-114.md`; `qa/built/PF-114.md`.

**Checks and results** (each command and its exit code):
- `tsx studio/tests/check_pf114_banner_browser.ts 4472 xr_studio_pf114c` (isolated copy) → 24/24 passed (exit 0)
- `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf114_banner_web.ts` → 13/13 passed (exit 0)
- `run-suites.sh --changed origin/main..HEAD` selects every suite (part 1's shared migration); per /next §4 the suites my files touch, `run-suites.sh --only` on 117583e: check_pf114_banner 32/0, check_pf114_banner_web 13/13, check_pf114_banner_browser 20/20, check_console_routes_browser 11/11, check_pf16_banner_browser 29/29, check_pf6a_frame_browser 52/52, check_fo4_sales_browser 47/47, check_csk1s_clients_browser 33/33, check_a24_2_case_list_browser 39/39, check_bk3_frame 156/156, check_bk4a 22/22, check_pf1_module_routes 28/28, check_pf12_walls 110/0, check_pf115_registry 26/0 (exit 0); CI runs the rest.
- `typecheck.mjs` → PASS, no new type errors (15 known), exit 0; eslint on every touched file exit 0
- `node product/tools/graph.mjs --check` → exit 0; `count-any.mjs --against origin/main` → 413 at base 413, exit 0
- Walk like a person at 1440 (screenshots on this copy, `screens/PF-114/shots/`, git-ignored): console page, publish dialog, firm Home and Leads with the warning bar.
- Reviews: round 1 on 117583e: reviewer Changes (3 Important: End now's "at once on the next page" not kept, the M3 test step proved nothing, no local time beside UTC; 3 Nit), breaker 1 Major (End now stuck after an edit elsewhere), 5 Minor, 4 Nit. All fixed in a049628 and 72f0351 with a test step each; the rest recorded as build discoveries in `challenge.md`. Round 2 on da5f5b3: see the comments.

**Before and after:** before, `/system/banner` said "Coming soon" and firms saw no platform notice; after, the Banner page and the bar on every firm page (`screens/PF-114/shots/`).

**On the demo:** console › Platform › Banner (Platform Owner); any firm page shows the published banner.

**Cost:** US$0 (live AI off).

**Risk:** low. Four frames gain one component that draws nothing without a banner; one indexed read per firm page and per 5 minutes. One validation rule tightened on the server.

**How to revert:** revert this PR (no migration in this part).

**Explainer**
What changed: our Platform Owner can publish a notice to every firm from the console, and firm staff see it at the top of every page in English and French and can dismiss it.
Why: R1.114 (SA-12-23): one platform banner at a time, EN/FR, a window, info or warning, dismissible, no link.
What could break: a firm page's top area (the bar sits above PF-16's trial banner; nothing shows without a banner); the console routes test now expects the built page.

**Questions** (each with your recommendation):
- Question for the tech lead: `challenge.md` "Build discoveries" lists four small departures from the concept's words (the console's text loading line; a stale answer reloads the fields; a 404 or ended banner while editing turns the dialog into Publish with the words kept; the bar reads on every page). Recommendation: accept them as recorded.

**Done when:** Part 2 (`tests/check_pf114_banner_browser.ts`): staff publish a warning banner and a firm user sees both languages with an icon, dismisses it, and it stays gone on reload; keyboard only, axe-core clean at 1024 and 1440 — plus the challenge's and the reviews' steps (the bar on Sales and Cases, overlap and stale words, End now by keyboard and gone from the next page, the end read at the old end, a banner that runs out leaves the open page, Support refused, 375 px, 200 % zoom). Reviewer Approve on the exact head; breaker nothing Major. Stop after 3 tries on any step (posted on the PR with why).
Mutation: the Hangul and braille exclusion removed -> tests/check_pf114_banner.ts fails (exit 1, 1 check)
Mutation: the end-time read and the per-page read removed, cache 60 s -> tests/check_pf114_banner_browser.ts fails (exit 1, 3 checks)
Mutation: BANNER_ENDED falls through to the generic refusal -> tests/check_pf114_banner_web.ts fails (exit 1, 1 check)
Mutation: the counter counts UTF-16 units, not characters -> tests/check_pf114_banner_web.ts fails (exit 1, 1 check)

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (PF-113 part 2's #4873 touches the console frame, not these files), main's code (the placeholder `system/banner-page.tsx` is this row's own; PF-16's trial banner is a different thing) and qa/BUGS.md; none.

Docs read: none (no new library API: React Query's `refetchOnMount`, `refetchInterval` and `invalidateQueries` and react-router's `useLocation` as already used on main).

Card unchanged: the row's items are in `web/src/MODULE.rows/PF-114.md` (P-712); the runtime card's entry points are unchanged (one mounting line each in cases.tsx and clients.tsx).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPY2J4A7ybzeXccxNM
