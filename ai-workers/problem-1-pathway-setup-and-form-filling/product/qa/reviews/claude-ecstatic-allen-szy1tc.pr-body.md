Title: runtime: R1.114 — j_114 follow-up: Dismiss walked, W3 guarded

**What.** This is round 1 of review for `tests/journeys/j_114.ts`, the gate A walk by screens of R1.114 (one platform banner, in English and French, with a start and an end). Mergify auto-queued the walk's first version (#5225, cf0ee285d) before the reviewer's round 1 came back. These are that round's fixes. Pushing them to #5225 while it was queued would have thrown out the merge batch (rule B193), so they come as their own PR, as the tech lead ruled on #5225 (Lead 31, 23:1x IST): cf0ee285d merges as it is, and qa scores R1.114 from this follow-up's walk, which includes Dismiss. Started by the desk for Lead 31. Tests only, no app code.

**Reviewer round 1 (Changes, cf0ee285d), each fixed:**
- **I1, Dismiss was not walked.** CAPABILITIES R1.114 reads "firm users see it only in that window and can dismiss it". The header now quotes it word for word. W2 now has a Dismiss step: the French-browser user presses Dismiss, the bar leaves, and it stays gone after a reload (the page's own read answers no banner). One dismissal row is written on the server, and the other user still gets the banner.
- **I2, a swallowed wait in W3.** W3 now stops unless the open page shows the bar more than 5 s before the end. So "the open page dropped the bar" can no longer pass on a page that never showed it.
- **Nits.** "In their language" now reads "both languages whatever the browser's language, each marked with its lang". There is no per-user language choice (PF-114 part 2). The port moves from 4483 (shared with `check_c1113_near_release_browser.cjs`) to 4499. The fixed 3 s waits are replaced: the walk waits for the page's own `GET /api/platform/banner`, requires its answer to be no banner, and counts after two frames. On W4's next page it waits for the bar to leave.

**Checks and results** (fresh isolated copies, `node studio/tests/journeys/walk.mjs j_114`, live AI off, US$0):
- Run 1: 14/14, exit 0.
- Run 2: 14/14, exit 0.
- **Mutation:** I removed `endAt: { gt: now }` from the firm read in `api/src/platform/banner/service.ts`, so the end time is ignored. The change was reverted afterwards and not committed. With it, j_114 fails 12/14, exit 1, in W3 and W4.
- On try 1 of the revised walk, W4 counted the bar before the page had redrawn after its read. Waiting for the bar to leave fixed it (try 2: 14/14).
- `run-suites.sh --changed --direct`: 34 of the 35 chosen suites passed. `check_pf4_identity.ts` failed in the batch with "database xr_studio_pf4 does not exist", because the runner names its copies runtime_* and the suite reads its usage line's own database. Run alone by its usage line it passes 120/120. It does not import j_114; walk-plan.mjs links them.
- The walks plan (`walk-plan.mjs --event pull_request`) picks j_114, because the PR changes the file and has `Completes: R1.114`.

Done when: j_114 passes twice on fresh isolated copies and fails if the banner's end time is ignored (Mutation line); the walks workflow picks it up; pr-suites and ci are green; the Approve line is staged in the pr-comments file; the branch is pushed with its pr-body file.

Mutation: firm read ignores `endAt` (service.ts line 197 without `endAt: { gt: now }`) → j_114 W3 and W4 FAIL (12/14, exit 1); restored → 14/14.

Explainer: a test-only PR. It finishes the journey that walks R1.114 the way a person does, Dismiss included, so the banner keeps being proven on each merge.

Completes: R1.114

Duplicate check: searched open PRs, remote branches (j_114, j114), `tests/journeys/` on main, `BACKLOG*.md`; the only j_114 is #5225, this walk's first version.

Docs read: none (no new library API; Playwright's `waitForResponse` and `waitFor` are already used by the journeys and packs here).

Card unchanged: tests/journeys is not on a module card.

On the demo: nothing changes in the app.

Cost: US$0 (no model call). Review: the reviewer only, no breaker (tests only, per the brief).

Questions for the tech lead: none on the app (no app fault showed up). One on the flow (answered for #5225 itself; the rule question stays open): #5225 was auto-queued on Claude Approvals while this lane's reviewer round was still open. I recommend that a lane's own review state counts before the auto-queue, or that a lane's PR opens as a draft until its Approve line is posted.

Stop after 3 tries on any one step.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQvBaLbcFGr3z16MKu
