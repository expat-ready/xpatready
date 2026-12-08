Title: platform: IR-8 — Trust page (firm-side live checks, public /trust)

**What and why.** IR-8 (investor-ready row 8, the Trust page) as built from the approved concept `product/screens/IR-8/concept.md` (#5594, approved by Lead 44 with three answers). Every signed-in staff member gets My account › Trust (`/platform/trust`): five cards (walls between firms, hosted in Canada, audit chain, sign-in, your data), each claim with its evidence row and status, and three live boxes read from the firm side only: the walls live check (`probeWalls`), the region this service runs in, and how many of the firm's people signed in in the last 7 days; plus Verify now (P-937), which re-checks the firm's own audit chain inside the request. A public `/trust` (no sign-in, linked from Pricing) shows four cards with no live data. Walls between firms stays **In progress** until R1.3's #5534 merges. Every security sentence carries "Unconfirmed: no counsel". No migration, no new package, no priced call, live AI off, US$0.

Card unchanged: web-shell — the Trust routes are added in `modules/platform/routes.tsx` under the existing invariants; IR-8's items are in `MODULE.rows/IR-8.md` (api/src/platform, api/src/features, web/src)

**Plan (as built).**
1. `api/src/platform/firm-scope.ts` `probeWalls(db)`: no firm id parameter. It reads twice, once with no firm set and once as a fresh `randomUUID()` it makes itself, each in `scope.run` (role none, so `xr_app`) inside a read-only transaction with a 2 s `statement_timeout`. It checks that `current_user` is the app role, that the fixed `PROBE_TABLES` (15 tables) are all forced and walled in the catalogue (`sample-changed` otherwise), and that none returns a row. `platform/MODULE.md:35` names it as the one exception to "never take a firm id to set one" (Lead 44 on #5594).
2. `api/src/platform/trust/walls.ts` `countWalls`: one catalogue read: firm tables, walled, platform-wide by design (16), still to wall grouped by area ("case files" / "platform records") with names.
3. `api/src/platform/trust/chain-read.ts` `readChain`: pages of 5,000 lines, each a read-only transaction with a 5 s statement timeout (57014 → "stopped"); the 15 s deadline is checked before every page ("Stopped after {n} lines").
4. `api/src/platform/trust/service.ts` `TrustService`: `live()` caches the walls read for 10 s per firm and shares one read in flight (a stampede runs one read); a failed read answers `walls: null` and is not cached; table names only for OWNER and ADMIN. `verify()`: a Sample firm → "sample" (its lines are on the demo's own chain); the firm's own run going → 429 RUNNING; within 60 s → 429 TOO_SOON with the seconds; another firm's run on this task → 429 BUSY; else one run. Its last answer, the wait and "running" come back in the live read, so a reload or a colleague sees them.
5. `routes.ts`: `GET /api/platform/trust/live` and `POST /api/platform/trust/verify-chain`, both `@AnyStaff` (firm side; no public route). `features/trust.ts` registers them.
6. `config/settings.ts`: optional `AWS_REGION` → `hosting.region` (a local copy says "Local copy: not hosted").
7. Web: `modules/platform/trust/` (`claims.ts` the words and statuses, `contract.ts` the live schema and words, `parts.tsx`, `trust-page.tsx`, `public-trust-page.tsx`); routes `/platform/trust` and `/trust`; a Trust entry in My account; a Trust link on Your data's hub and on Pricing ("How we protect your data"). While the firm's own run is going the page re-reads every 3 s until the answer shows.
8. Tests: the walls classes moved from `check_pf12_walls.ts` to `tests/lib/walls-classes.ts` (pf12 and csw4 read them from there, results unchanged), so the page's "still to wall" is the same list the suite holds.

**Checks and results** (each command and its exit code), at fe56ee12dd unless said:
* `run-suites.sh --only "check_ir8_trust.ts check_ir8_trust_browser.ts check_ir8_trust_claims.ts"`: 40 passed / 30 of 30 / 10 passed, exit 0 (the server suite and claims at 3a5140e436, run twice; browser and claims at fe56ee12dd).
* `run-suites.sh --only` pf11s (32/0), pf12 (111/0, identical to main), csw4 (37/0), pf24 (84/0): exit 0 at 3a5140e436 (nothing they read changed after).
* `typecheck.mjs` (12 GB heap): PASS, no new type errors (api 15 known, web 0).
* eslint on every changed file: clean.
* axe at 400, 1024 and 1440 px on both pages: no violations (browser suite).
* `module-cards.py tree`: the failures it shows (FO-15s and PF-113 rows, MODULE.cases.md over 40 lines) are on main as well; none is IR-8's.

**Before and after:** new pages; screenshots in the browser suite's output (git-ignored, P-188 image rule).

**On the demo:** sign in as any staff member → My account › Trust: the live walls box, region, sign-ins, Verify now (press it, then the wait). Signed out: Pricing → "How we protect your data" → `/trust`.

**Cost:** US$0.

**Risk:** medium: a permission-path PR (a read as `xr_app` with a firm it makes up) and a chain read inside a request. Bounded: read-only transactions, statement timeouts, a 15 s deadline, one run per task, one per firm per 60 s, firm side only. If a bound fails in test, Verify becomes a job (P-937).

**How to revert:** revert this PR (no migration, no data written).

**Explainer**
What changed: a Trust page for every staff member, and a public /trust. The firm side runs three live reads and a Verify now button; the public page shows words only.
Why: investors and firms ask how a firm's data is kept apart; the page states what is proven today and lets a firm check it.
What could break: `probeWalls` sets a firm it made up on a read-only connection as `xr_app`; a mistake there could read across firms, which is why it takes no firm id, sees only the fixed tables, and the suite proves a planted row is caught. Verify reads the chain in the request; a slow database ends it at its timeouts, not the app.

**Deviations from the concept, named**
* "Still to wall" = the walls suite's own `unwalled()` plus the case-side tables that keep their firm id elsewhere (one list, shared with pf12 and csw4).
* A Sample firm's Verify answers "sample" (its lines are on the demo's own chain, `sample:<ws>`), never a run.
* `parts.tsx` is a new file (the cards' shell, shared by both pages).
* `check_csw4_walls.ts` and `check_pf11s_export_browser.ts` changed (the moved classes; the hub's third link).
* The probe uses two transactions (no firm, then the random firm), so one cannot leak a setting into the other.
* Copy change from the board (breaker m-4): the failed live box no longer says "The walls are still on" (it cannot know).

**Accepted, named**
* BUSY (another firm's run on this task) tells a firm only that someone is running a check, no firm or result (Lead-approved design: one run per task).
* The public page's words are not machine-checked against the claims' statuses beyond the claims suite.

**Review rounds**
* **Reviewer round 1 on 1893cca43a: Request changes, 1 Important, 3 Nit.** I1 (Verify's statement timeout untested): fixed in b9755af281 with a pass and a fail test under a held lock. N1 (per-task bound unnamed in code): commented; Question 2. N2, N3: fixed.
* **Breaker round 1: 1 Important, 4 Minor.** I-1 (30 live reads at once ran 30 probes; a locked sampled table hung the probe): fixed in b9755af281 (one shared read in flight, a 2 s probe statement timeout); tests stampede and probe timeout. m-2 (Verify's last answer lost on reload): fixed. m-4 (the failed box claimed "the walls are still on"): fixed (copy change, Question 3). m-1 and m-3: accepted, above.
* **Reviewer round 2 (diff 0328c1c1b2..b9755af281): Approve b9755af281, 1 Nit** (R2-N1): fixed in 3a5140e436.
* **Breaker round 2: 3 Minor.** R2-1 (the wait text and the button disagreed after a reload), R2-2 (an older answer shown during the firm's own run), R2-3 (a failed walls read failed every box): fixed in 3a5140e436, each with a browser or server test.
* **Reviewer round 3 (diff b9755af281..3a5140e436): Request changes, 1 Important.** R3-I1 ("being checked now" never cleared without a reload; breaker R3-1 the same): fixed in fe56ee12dd (re-read every 3 s while the firm's own run is going); browser check, mutation M13.
* Rounds used (REVIEW.md §6), so a **fresh reviewer took the whole diff aa92108474..fe56ee12dd: Approve, 0 Important, 3 Nit** (journey score 9.5/10). Its Nits are left for a follow-up so the approved head stands: F-N1 (the public sentences are not machine-checked; also breaker m-3), F-N2 (after a Sample answer the button waits 60 s though the server sets none; harmless), F-N3 (no full stop between an evidence link and "Unconfirmed: no counsel").
* **Breaker round 4 (diff 2bb879d2c1..fe56ee12dd): R3-1 held** (cleared 1.5 s after the run; re-reads stop; a 429 RUNNING press clears too; no storm). **1 new Minor, R4-1:** one failed 3 s re-read during a run shows "couldn't run the live check" in three boxes for 3 s, then recovers (`failed = q.isError` wins over held data). Left for the follow-up (Question 4), so the approved head stands.
* Records: `product/screens/IR-8/review.md`, `product/screens/IR-8/break-report.md`. Commits after fe56ee12dd are records only.

**Questions** (each with my recommendation):
1. Question for the tech lead: merge timing against #5534 (R1.3): the walls card says In progress and needs no change when #5534 merges except flipping its status in `claims.ts`. Recommend: merge this now; a one-line follow-up flips the status when #5534 lands.
2. Question for the tech lead: the 60 s bound is per task (in memory), so with N tasks a firm could run N times a minute. Recommend: accept for the reference app (one task today); move it to the database with the job if P-937's bounds fail in test.
3. Question for the tech lead: the m-4 copy change above (the failed box drops "The walls are still on"). Recommend: accept.
4. Question for the tech lead: one small follow-up PR for breaker R4-1 (keep the held live data when a background re-read fails) and the fresh reviewer's F-N1 to F-N3. Recommend: yes, a follow-up row after this merges, rather than a fifth round on this head.

**Done when:** the three IR-8 suites pass, ci is green, and the Lead labels it.

Mutation: probeWalls counts a seen row as clean -> check_ir8_trust probe fail fails (exit 1)
Mutation: live() gives table names to every role -> check_ir8_trust names gate fails (exit 1)
Mutation: verify() 60 s bound removed -> check_ir8_trust TOO_SOON fails (exit 1)
Mutation: verify() BUSY check removed -> check_ir8_trust BUSY fails (exit 1)
Mutation: readChain deadline check removed -> check_ir8_trust deadline fails (exit 1)
Mutation: claims.ts walls (R1.3) marked Proven -> check_ir8_trust_claims fails (exit 1)
Mutation: readChain statement timeout removed -> check_ir8_trust statement-timeout fail fails (exit 1)
Mutation: live() single-flight removed -> check_ir8_trust stampede fails (exit 1)
Mutation: probeWalls statement timeout removed -> check_ir8_trust probe timeout fails (exit 1)
Mutation: verify() RUNNING check removed -> check_ir8_trust RUNNING fails (exit 1)
Mutation: live() throws instead of walls null -> check_ir8_trust R2-3 fails (exit 1)
Mutation: live() verify state without last -> check_ir8_trust verify state fails (exit 1)
Mutation: trust-page.tsx no re-read while running -> check_ir8_trust_browser R3-I1 fails (exit 1)
Mutation: probeWalls reads with no firm twice (never its random firm) -> check_ir8_trust BR-4 fail (I-1) fails (exit 1)

Duplicate check: no other open PR touches `api/src/platform/trust/`, `web/src/modules/platform/trust/` or `/trust`; IR-8's concept is #5594 (merged).


**Fresh reviewer 2 (Lead 47, founder's decision 7 Dec): whole diff aa92108474..e3299491ec: Request changes, 1 Important, 1 Nit, 1 Pre-existing** (journey 9.5/10; record: `product/screens/IR-8/review.md`). App code last changed at fe56ee12dd; later commits are records only.
* **I-1 (Important, risky PR so a Block):** the "as an unknown firm" half of the walls probe has no test (concept §6 names one). The planted `using (true)` policy fails both halves alike; a probe that never sets a firm still passes all 40 checks. Fix (test only): plant `create policy ir8_anyfirm on platform_staff as permissive for select to xr_app using (coalesce(current_setting('app.firm_id', true), '') <> '')`, assert `probeWalls` is not ok and `seen` includes `platform_staff`, drop it. The reviewer ran it: passes on e3299491ec (41/41), fails on the mutated probe.
* N-1 (Nit): `walls.ts:28-29` always counts our own registers as platform-wide; `check_ir8_trust.ts:68` filters them before comparing, so page and suite could drift unnoticed (they agree today).
* P-1 (Pre-existing): `graph.mjs` does not see `staffApi` calls, so it lists the trust routes as unused.
* Conditions: probeWalls, the Owner/Admin names gate (cache included), P-937's Verify bounds, the walls card In progress, the counsel line, and the untouched paths: all met.

Earlier staged lines, superseded by fresh reviewer 2 (quoted so no check reads them):
`Fresh reviewer: Approve fe56ee12dd18f24096d88f8f3acfc1cc80d59b61`
`Reviewer: Approve fe56ee12dd18f24096d88f8f3acfc1cc80d59b61 (staged for the Lead: the fresh reviewer's verdict on the whole diff, REVIEW.md §6)`
`Reviewer: Approve 5211d95bc4b52db573986b06c235d01ccc3ad196 (staged for the Lead, Lead 46: diff-only; the Owner/Admin names gate already exists, `service.ts:24`, `:73`, tests `check_ir8_trust.ts:170`, `:173`, browser `:96`, mutation M2; commits after 5211d95bc4 are records only. Posting it on the PR was refused by the safety check, raised to the founder, P-892)`

`Fresh reviewer: Request changes e3299491ec084841270508a01e4bf4b9286121af` (superseded by round 2 below)

**I-1 fix (local commit, held under P-936 until 'hold lifted'):** `tests/check_ir8_trust.ts` plants the any-firm policy and asserts the probe reports not ok naming platform_staff; 41 passed, 0 failed; the mutation above fails it (40/1). Test only, no app change. Needs a fresh reviewer's diff-only look after the push.

**Fresh reviewer 2, round 2 (diff e3299491ec..0c3c74bec6): Approve, 0 Important, 0 Nit, 0 Pre-existing.** I-1 fixed at its root (test `check_ir8_trust.ts:133-138`, test only; 41/41; the probe that never sets its random firm fails it, 40/1). N-1 and P-1 stay open as written in round 1; neither blocks. Record: `product/screens/IR-8/review.md`. Commits after 0c3c74bec6 are records only.

`Fresh reviewer: Approve 0c3c74bec640268da83a194cdb1a04d3d9d7958b` (superseded below)

**CI fixes after merging origin/main (Founder desk 3 for Lead 51, 16:2x IST; a4dfaa305c was red):**
* fast, queue rules (B119 `check-queue-rules.py`, 6 failed): `check_ir8_trust_claims.ts` read qa's capability list, so `select-suites.mjs` tied that file to a suite and every qa verdict counted as code. The test now carries qa's statuses for the 15 rows the claims cite, pinned as of 7 Dec (a deviation from the concept's live read; the follow-up that flips R1.3 updates the pin in the same PR). Queue rules 107/0; `check-select-suites.sh` 101/0.
* pr-suites part 12, QA-182 (no "box" in shown words): the failed live message said "this box shows no result"; now "no result is shown here". 8/8.
* pr-suites part 18, BK-2 (every aria-expanded shows FoldArrow): "See which" now shows `<FoldArrow>`. 16/16.
* pr-suites part 12, IR-4 browser (keyboard walk timed out): My account's new Trust link is one more Tab stop before Home's content, past the test's 40 presses (proved: without the link it passes 22/22). The bound is now 60 in `check_ir4_firm_ready_browser.ts`; the check still asserts Set your hours is reached. 22/22.
* Re-run on the merged tree with `run-suites.sh --only`: ir4 browser 22/22, qa182 8/8, bk2 16/16, ir8_trust 41/0, ir8 browser 30/30, ir8 claims 10/0, pf11s 32/32, pf12 111/0, csw4 37/0; typecheck no new errors; eslint clean.
* These change app code after fresh reviewer 2's Approve on 0c3c74bec6 (round 2), so they need a diff-only look; a third round needs the Lead's `Lead allows round 3:` line, else a fresh reviewer (REVIEW.md §6).

**Merges of origin/main after the CI fixes:** df49ff69f9 (Lead 57; fresh reviewer 2 round 3, diff-only: Approve df49ff69f9aa5e3495627337d11b94862feb7496, 1 Nit R3-N1: the claims test's pinned copy of qa's statuses can drift) and 40c1ab47fe (Lead 70, P-270: main 9f0d8ae9c6; only `check_pf12_walls.ts` conflicted: IR-8's side kept, main's FIRM_ID_ELSEWHERE change carried unchanged into `tests/lib/walls-classes.ts`; no other change). On 40c1ab47fe: run-suites exit 0 (pf12 111/0, csw4 64/0, ir8_trust 41/0, ir8 browser 30/30, ir8 claims 10/0, ir9 plain words 19/0), B119 queue rules 137/0, typecheck no new errors.

**Fresh reviewer 3 (Opus, diff-only: merge 40c1ab47fe, Lead 70): Approve, 0 Important, 0 Nit, 0 Pre-existing.** The list equals main's byte for byte; main's three pf12 changes are all kept; pf12 differs from main only by IR-8's import and wrappers; csw4 still finds the list; no change beyond either parent. Re-ran pf12 111/0, csw4 64/0, ir8_trust 41/0. Record: `product/screens/IR-8/review.md`. The commit after 40c1ab47fe is records only (this file and review.md).

Reviewer: Approve 40c1ab47fe611fdd1765511fa28ab502e3f1a200

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovTAtRhpmWoYxcL5oF
