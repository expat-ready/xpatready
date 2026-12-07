Title: records: IR-12 — front door concept (`/` landing, Content at `/content`, not-found and error pages), challenged and reviewed

**Row IR-12, screens lane, second track: concept only, records only (no app code, no migration).** Source: `product/design/second-track-IR-rows-2026-12-07.md` (Lead 44, "Added 07:1x IST"); Lead 45 is the current Lead.

## Explainer
What changed: three new records under `product/screens/IR-12/`:
* `concept.md`: the concept, built with the skill screen-concept. It covers the job, the layout on the team's brand, the states, the copy, a best-in-class section, a scorecard, contract and tests, three questions and the build PR's touch list.
* `design/layout.html`: the board. With §1's journey and §4's states, it is the walk by screens.
* `challenge.md`: the verdict of an independent Opus challenger.
* `review.md`: the Opus reviewer's two rounds.

What the concept proposes:
* `/` becomes a static branded landing page for a signed-out visitor: Sign in, Start free trial, Pricing.
* A signed-in person who opens `/` goes to their own home: firm staff to `/home`, our console to `/system`, a Content person to `/content`, case people to `/cases`.
* The Content tool's home (Immigration programs) moves to `/content`. Its other addresses stay as they are.
* One branded not-found page for every unknown address.
* `TabBoundary`'s body becomes one error page, with Reload, a way home and a reference line.
* Every landing sentence comes from one claims file. A check holds that file to Works rows in `qa/CAPABILITIES.md` (15 rows, all Works on main cea92632).

Why: the root no longer opens the internal tool. The row's Done when asks for the concept and a challenger's verdict, merged as records, with the build's touch list named.

What could break: nothing. This PR is records only.

## Duplicate check
Duplicate check: I searched BACKLOG*.md (no IR-12 row; PF-31, FD-3, IJ-6 and FD-8 own sign-in, the walk and demo chrome, not `/`, not-found or the error body, which the challenger confirmed), `history/BACKLOG-done-*.md`, `qa/BUGS.md`, the open PRs (title list and the file lists of #5628, #5593, #5590, #5631, #5613, #5572, #5530) and origin/main cea92632 (no `screens/IR-12`, no landing route; `/` is the Programs page). Found: none.

## Done when
* `screens/IR-12/concept.md` and the challenger's verdict `screens/IR-12/challenge.md` merge as records. The merge is the check.
* Concept §8 names the build PR's touch list and how it lands after IR-1 (shell order IR-3, IR-1, IR-2a, IR-13, then IR-12, plus the batons #5590, #5593, #5631, #5572 and #5530). Check: `grep -n "Lands after IR-1" product/screens/IR-12/concept.md`.
* At most three questions, each with a recommendation (concept §7).
* The build PR's own Done when and its Mutation line are in concept §6: "BR-1's firm-session branch removed → `check_ir12_front_door_browser` fails".
Mutation: none in this PR (records only; the build's mutation is named in concept §6).
Stop after 3 tries on any failing step and report the exact error on the PR.

## Challenge (Opus, fresh context)
Verdict: **Build after these changes**, with 4 Majors and 7 minors. Every one was taken into the concept and is marked "challenge Mn/mn" there:
* M1: R1.5's #5530 restores the staff token by a network refresh, so the root also reads its signed-in mark.
* M2: an unknown stored person still goes to `/sign-in?unknown=1`. P-484 (3)'s change at `/` is now question 3.
* M3: `modules.tsx` `APP_ROUTES`, `where.ts` words, three path checks, and wider scan patterns.
* M4: the test churn is restated as about 167 test files that open `/`.
* m1: public pages already sit inside `TabBoundary`, so there is no second boundary.
* m2: `useLeaveTab()` is used, so no ghost tab is left behind.
* m3: the outside where-line.
* m4: the header button is outline, so there is one filled button.
* m5: when a firm session is also present, the real sign-in wins.
* m6: two missing batons are added.
* m7: the demo link reads one constant.

## Review (Opus, P-303)
* Round 1 on 59ac87d48b8ab0d9ef550a9a76e0551f60a7ebe2: **Changes**, with 1 Important and 3 Nits.
  * I1: copy said more than its rows: "filed", "messages", "every item", "secure", and the agreement always first. The H1 was also outside the claims file.
  * N1: the board still said "top-level boundary".
  * N2: the scan would fail on the not-found page's own home link.
  * N3: the grep for the test files to change and a full browser-suite run before review were not named.
* All four were fixed in b94b3a2d3ccd0876ca9d089c159ebfa3e7c716d9.
* Round 2, on the diff 59ac87d4..b94b3a2d: **Approve**, with 0 findings.
* Every commit after b94b3a2d holds only `review.md` (the reviewer's record) and this body file.

Staged for the Lead to post (P-911):
Reviewer: Changes 59ac87d48b8ab0d9ef550a9a76e0551f60a7ebe2
Reviewer: Approve b94b3a2d3ccd0876ca9d089c159ebfa3e7c716d9

## Questions
Each question is also for the tech lead, with my recommendation:
1. **Question for the tech lead:** should only Content's home move to `/content`, not its 20 deep address prefixes? Recommendation: yes. A full move rewrites 86 links in about 40 files and hundreds of tests, plus the workspace tabs and drafts that are keyed by address. IJ-6 can move the prefixes once, when Content goes into our console.
2. **Question for the tech lead:** may the error page be proved through a `/_throw` route that exists only on a Local copy? Recommendation: yes. It sits behind IR-1's local check, and on any other copy it shows the not-found page (tested).
3. **Question for the tech lead (and the founder in the morning, P-223 (4)):** should a fresh browser at `/` see the landing? P-484 (3)'s "no stored person = Configuration author" would stay at `/content`. Recommendation: yes.

## Checks
* Records only: nothing was run in the app. I checked the file:line claims against main cea92632, and so did the challenger and the reviewer.
* All 15 cited R1 rows are Works in `qa/CAPABILITIES.md`.
* Concept: 73 lines.
* Push guard: clean on every push.

Docs read: none (no new library API)

**Before and after:** the board is `product/screens/IR-12/design/layout.html`; open it in a browser. Nothing in the app changes.
**On the demo:** nothing.
**Cost:** US$0. Live AI was off, and no priced button was pressed (P-175).
**Risk:** low, records only. **How to revert:** revert this PR.
Second track: this PR stays unlabelled until the Lead labels it (P-936).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovU9v556pnRKR5BqCa
