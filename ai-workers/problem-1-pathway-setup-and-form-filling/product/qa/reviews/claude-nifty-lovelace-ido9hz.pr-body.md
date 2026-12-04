Title: runtime: R1.114 — PF-114 part 2: platform banner screens (stacked on #4929)
Draft: yes (base main, head claude/nifty-lovelace-ido9hz; stacked on #4929, P-905/P-906)

Stacked on #4929

Depends-On: #4929

runtime: R1.114 (platform banner) — PF-114 part 2 (screens): our console's Banner page and the banner in every signed-in firm frame. Draft: the concept waits for the tech lead's approval (P-223 (4)); no screen code yet.

**What and why.** Part 1 (#4929) built the banner's rules and API. This part puts it on screen: the Platform Owner publishes, edits and ends a banner on `/system/banner`; firm staff see it at the top of every signed-in firm page, in English then French, Warning with an icon as well as colour, and dismiss it if allowed.

**Plan.**
1. Concept `screens/PF-114/concept-part2.md`, independent challenge `screens/PF-114/challenge.md` (Build after these changes: 1 Blocker, 3 Major, 7 Minor, all accepted and written in), then the tech lead's approval with questions 0-3.
2. First commit (c8bedc5), a server rule flagged for the reviewer: part 1's round 3 Nit, Hangul fillers and the blank braille pattern are no visible text (`api/src/platform/banner/contract.ts`, step in `tests/check_pf114_banner.ts`).
3. After approval: `system/banner-page.tsx` (replaces the placeholder), `platform/platform-banner.tsx` (BannerBar + PlatformBanner), one mounting line in `platform/frame.tsx`, `front-office/sales/sales-frame.tsx`, `runtime/cases.tsx`, `runtime/clients.tsx` (question 0); tests `tests/check_pf114_banner_browser.ts` and `tests/check_pf114_banner_web.ts`.

**Checks and results** (each command and its exit code):
- `tsx --tsconfig api/tsconfig.json tests/check_pf114_banner.ts` → 32 passed, 0 failed (exit 0), on c8bedc5
- Screen suites: not yet (no screen code until the concept is approved).

**Before and after:** nothing visible yet.

**On the demo:** nothing yet.

**Cost:** US$0 (live AI off).

**Risk:** low now (one validation rule tightened); the screens add one read per firm user per 5 minutes.

**How to revert:** revert this PR (no migration).

**Explainer**
What changed: so far, a banner message made only of invisible Hangul fillers or blank braille is refused; the screens follow after the concept's approval.
Why: R1.114 (SA-12-23): firms must see the banner on every page, in both languages.
What could break: nothing existing yet.

**Questions** (each with your recommendation):
- Question for the tech lead: approve the concept (`screens/PF-114/concept-part2.md` §7, questions 0-3). Recommendation: yes to all four as recommended there; the main one is question 0, mounting the bar in the sales and cases frames too (outside the row's Touch list), because the row says every signed-in firm page.

**Done when:** Part 2 (`tests/check_pf114_banner_browser.ts`): staff publish a warning banner and a firm user sees both languages with an icon, dismisses it, and it stays gone on reload; keyboard only, axe-core clean at 1024 and 1440. Plus the challenge's steps (the bar on `/front-office/leads` and a case page; an end moved later keeps the bar; focus after Dismiss on `<main>`). Stop after 3 tries on any step (posted on the PR with why).
Mutation: the Hangul and braille exclusion removed -> tests/check_pf114_banner.ts fails (exit 1, 1 check)

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (PF-113 part 2's #4873 touches the console frame, not platform/frame.tsx), main's code (the placeholder `system/banner-page.tsx` is this row's own; PF-16's trial banner is a different thing) and qa/BUGS.md; none.

Docs read: none (no new library API yet).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPY2J4A7ybzeXccxNM
