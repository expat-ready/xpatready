Title: screens: R1.120 — the nightly's two reds: J-120 reads Support's answer after sign-in settles; PL-18's Home check sets its own office day

No migration; no shared contract changed (two test files and this body file only).

## Explainer
What changed: two test fixes for the 10 Dec nightly run (48472556068). No product code changes.
(a) J-120's walk read the Templates address as Support while the frame still said "Checking who is signed in…". It now waits for the no-key words themselves, and if they never come it fails and says where the page stopped.
(b) The PL-18 Home check failed only when it ran in the last few minutes before the office's midnight. It now sets the Sample firm's time zone to the one nearest midday, through the product's own setting write, so "today" always has hours left.
Why: R1.120's walk and PL-18's check were red on the nightly, and PL-18's was red now and then on main-smoke. The demo is on 13 Dec, so main must stay green.
What could break: nothing in the product. The PL-18 check now runs the Sample firm on a zone other than Toronto for its own copy only. The Home logic reads the zone from the feed (BR-2), so it follows the change. One visible difference: in Toronto's morning the chosen zone is east of Toronto, so the seeded "due today" task (due at Toronto's end of day) is not yet due there, and My Tasks lists 1 of the 2 seeded tasks. No line is weakened (D2 needs tasks >= 1 and the API's count).

## Root causes, one line each
* (a) Timing, not the page: `ps.locator("main").innerText()` read the frame's "Checking who is signed in…" before `/api/system/me` answered. A probe (5 sign-ins with no delay, 5 with `/api/system/me` held 2.5 s) settled every time on "Your roles do not include the permission this page needs.", in 94–296 ms with no delay and about 2.9 s with the delay. Support never stays stuck and never sees Templates, so the page needed no fix.
* (b) The clock: the nightly ran at about 04:53 UTC, which is 23:53 in America/Toronto (the Sample firm's zone; step `occurredOn` 2026-12-09 in the job log). The seed rightly booked nothing so late (M3). The check's own fallback row (`soon`, next 5 min + 5) fell after the office's midnight, so Home rightly listed 0 for "today". The cancelled booking was never listed: Home's `todays()` (today-bookings.ts, BR-2–BR-4, the Calendar's filter) already leaves out CANCELLED and EXPIRED, as PL-18's concept says. Nothing to change there.

## What and why
Item R1.120 (fix brief from Lead 97, current Lead 98). Touch: `prototype/studio/tests/journeys/j_120.ts`, `prototype/studio/tests/check_pl18_home_today_browser.ts`, this body file.

## Plan
1. J-120: read `[data-not-yours="/system/templates"]` (as check_pf120_templates_browser.ts's N line already does), 15 s. If it times out, the line FAILs with "not settled: <main text>", so a page that really stays stuck shows up as a failure, not a wait.
2. PL-18: after the finished story loads, the check checks that the host has no office of their own (their zone is the firm's, `hostZone`). It then sets `platform.time_zone` through `writeSetting` (audited, by the Owner user-R) to the listed whole-hour zone nearest 12:00 now, and recomputes `ZONE` and `today` from the feed. It books its own row when that day has none. The cancelled row's setup line now also checks that the row is on the office's today, so D2's fail half can't pass by landing on tomorrow.

## Done when; stop after 3 tries on one step
Done when: `j_120.ts` exits 0 twice; `check_pl18_home_today_browser.ts` passes twice, once with the clock before 05:30 IST and once after 18:30 IST; a mutation for each; a fresh reviewer approves the head.
* J-120, run 1: 19/19 passed, exit 0. Run 2: 19/19 passed, exit 0 (isolated j120 on 4479, `PLATFORM_SYSTEM_IDENTITY=local`). Its line: `PASS  J-120 C1 wall: Support (no template key) has no Templates entry and reads the no-key words on the address — "Your roles do not include the permission this page needs."`
* PL-18, before 05:30 IST: the server, the check and its Chromium all ran under libfaketime at 2026-12-10 23:50 UTC (05:20 IST): 19/19 passed, exit 0. `PASS  PL-18 setup (R1.120): … {"MID":"Pacific/Auckland","ZONE":"Pacific/Auckland","local":"11/12/2026, 12:58","ownOffice":0}`
* PL-18, after 18:30 IST: real clock, 2026-12-10 15:45 UTC (21:15 IST): 19/19 passed, exit 0. `PASS  PL-18 setup (R1.120): … {"MID":"America/Halifax","ZONE":"America/Halifax","local":"10/12/2026, 11:54","ownOffice":0}`
* PL-18 at the nightly's own minute, faked 2026-12-11 04:50 UTC (10:20 IST, 23:50 Toronto): 20/20 passed, exit 0 (the "late in the day, the check books its own row" line runs too). `{"MID":"Asia/Bangkok", "local":"11/12/2026, 11:55"}`. An earlier 04:50 run, with three copies loading the finished story at once, timed out on the browser's first `goto /home` (30 s). Run on its own, it passed.

Mutation: j_120.ts, Support's `/api/system/me` never answered (`ps.route("**/api/system/me", () => undefined)`) → "FAIL  J-120 C1 wall: Support … — \"not settled: Console › Templates Checking who is signed in…\"", 18/19, exit 1; file restored.
Mutation: check_pl18_home_today_browser.ts without the midday zone (main at 6076ff2fb), faked 04:50 UTC → "FAIL  PL-18 D2 pass: Home shows Needs you, Bookings today and My Tasks in that order, each with data — {"order":["other","needs","bookings","tasks"],"n":{"needs":1,"bookings":0,"tasks":2}}", exit 1: the nightly's exact line, reproduced.

## Review findings, each answered once
* Fresh reviewer round 1 on 196bde5683: Approve (0 Important, 2 Nit; journey score 9/10). Nit 1 (the "nothing could break" claim was wider than the evidence: in Toronto's morning My Tasks lists 1 of the 2 seeded tasks): fixed in 5ab687080f, said in the Explainer and the check's comment. Nit 2 ("by the Owner, as a person would" overclaims: it is a direct service call, recorded as the Owner): fixed in 5ab687080f, reworded. Its question (the two "(to come)" placeholders): filled here.
* Round 2 on 1c404b08c9 (the diff since 196bde5683): Approve, 0 findings; both Nits fixed. The commit after it records round 2 only (review.md, this body); a new fresh reviewer reviews the whole final head (REVIEW.md §6).

* Fresh reviewer (whole head) on 41d6c65646: Approve, 0 Important, 1 Nit (the suite count read "37 units … every unit PASS except two"; suites.log has 39 rows, 37 PASS, 2 FAIL): fixed in the next commit, which also records this review; the same fresh reviewer checks that records-only diff.
* After the Approve, on baeb65fc55: the `types` check failed on this PR's own line: `tests/check_pl18_home_today_browser.ts(108): TS2345: … is not assignable to parameter of type 'SettingWrite'` (the call had no `workspaceId`). Fixed: `workspaceId: await platformAuditWorkspaceId(db)` and a `reason`, as `demo-reset.ts` writes it. `node product/tools/typecheck.mjs` failed the same way here (exit 1), then passed: "no new type errors (15 known, 0 fixed)", exit 0. `npx eslint` on both changed files: exit 0. PL-18 at 23:56 IST (real clock, zone America/Denver, 11:31 local): 19/19 passed, exit 0. This push needs a new review: a fresh reviewer's whole-head review (REVIEW.md §6).

## Checks
* `run-suites.sh --changed origin/main..HEAD` at 5ab687080f (39 result rows, run together with the reviewer's copies on 4 cores): 37 PASS and 2 FAIL, neither failure reading a changed file: `check_pl18_home_today_browser.ts` PASS 19/19 (316 s). Fails: `check_pf4_identity.ts` (the runner starts its copy as `xr_studio_pf4_scratch_<n>` while the test reads `xr_studio_pf4`: "FATAL: database \"xr_studio_pf4\" does not exist"; the same failure alone with `--only`) and `check_runtime_r1c.cjs` (the case page's speed budget, "best of 3 after a warm-up: 1047 ms" over 1 s; alone: 1032 ms, 141/142, load 1.9 on 4 cores: this container's speed, not this diff, which changes no product code). Both are for the PR's GitHub check, which runs them on its own runners. Question for the tech lead below.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* Walk at 1440 px: J-120 is itself the walk by screens (C1, C3, walls, N), 19/19 twice. PL-18's check walks Home at 1440 and 375 px.

## Deviations and interpretations (said, not silent)
* The brief said "seed relative to the check's own now, in the firm's timezone". A staff booking can't start in the past (M3), so minutes before midnight no row of "today" can exist in that zone. The check therefore picks the firm's zone (nearest midday) and then books relative to its own now in that zone. The product seed (`demo-bookings.ts`) is unchanged: booking nothing late in the day is its rule (M3).
* The brief's IST hours are covered as asked. The real edge is the office's midnight (Toronto, 10:30 IST), so the nightly's own minute was run too.

## Questions
* For the tech lead: `check_pf4_identity.ts` fails in this cloud copy's `run-suites.sh` because the runner's database name differs from the test's own name, and `check_runtime_r1c.cjs`'s 1 s budget is 1032–1047 ms here. Neither is touched by this PR. Recommendation: trust the PR's GitHub check for both; if either is red there, a separate row.
* None blocking. For the tech lead: libfaketime (apt `faketime`) was used here only to prove the clock cases. It is not added to the repository or CI (STANDARDS §1 gate not needed). Recommendation: leave it as a local proof tool.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (R1.120 rows PF-120, R1.120-later, FOCUS-FRAME: none on these two reds), open PRs at 10 Dec 21:20 IST (none touches j_120.ts or check_pl18_home_today_browser.ts), main's code at 6076ff2fb and product/qa/BUGS.md (no J-120 or PL-18 D2 entry); none.
Docs read: none (no new library API).
Cost: US$0 (no model call; live AI off). Context share: about 45% of this session.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJs5zPxkApJSiyHGYux
