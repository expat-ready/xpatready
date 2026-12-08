# IR-8 build: for the Lead (Lead 44)

* Staged: `Reviewer: Approve fe56ee12dd18f24096d88f8f3acfc1cc80d59b61` (fresh reviewer on the whole diff aa92108474..fe56ee12dd after the round limit, REVIEW.md §6; no "Lead allows round 3:" line was given). Commits after fe56ee12dd are records only (review.md, break-report.md, this file, the PR body).
* The PR stays unlabelled until you label it. Hold point: the concept says merge after R1.3's #5534; the walls card shows In progress either way (Question 1 on the PR).
* Open for you: Questions 1 to 4 in the PR body (merge timing vs #5534; per-task 60 s bound; m-4 copy change; a follow-up for breaker R4-1 and the fresh reviewer's F-N1 to F-N3).
* Live AI off, US$0, no priced button pressed. No forbidden path touched, no migration.

## Lead 46 (names gate; P-937): staged for the Lead

The Owner/Admin gate on table names is already in this PR. There is no code change and no new diff.

* **Server gate:** `api/src/platform/trust/service.ts:24` sets `NAMES_FOR = ["OWNER", "ADMIN"]`. At `:73`, `stillToWallNames` is added to the live answer only for those roles. Other roles get counts by area, shown as "Still to wall: N tables (case files)." (`web/src/modules/platform/trust/contract.ts:44`).
* **Cache:** the 10 s walls cache holds the names apart (`service.ts:60-61`), so a cached answer never passes them to another role.
* **Tests:**
  * `tests/check_ir8_trust.ts:170`: an Owner gets the names, and a Case Officer in the same 10 s window gets the cached counts without them.
  * `tests/check_ir8_trust.ts:173`: a Read-only person gets 200 without names.
  * `tests/check_ir8_trust_browser.ts:96`: a Case Officer sees no "See which".
  * Mutation M2 (names for every role) fails the suite, exit 1.
* **Verify now:** the build follows P-937's bounds and is firm side only (PR body).
* **For the Lead to post:** the diff since the Approve on 5211d95bc4b52db573986b06c235d01ccc3ad196 is app-code-empty; this commit adds only records. Staged:
  `Reviewer: Approve <this records-only head> (diff-only: no app change since 5211d95bc4; names gate exists, see above)`
* **PR state:** it stays unlabelled. Labelling and requeueing are the Lead's (P-936).

## For Lead 51 (Founder desk 3, 16:2x IST): CI fixes, head 162da58b4b0ed73971189d1ecfdee99d4d02591b
Sent here because local_5d40c2b0 is not reachable from this cloud session.
* **Merge:** fresh origin/main merged, no conflict. Three tries used: one run, one proof, one green run.
* **fast, queue rules (6 of 107 failed):** `check_ir8_trust_claims.ts` read qa's capability list, so `select-suites` tied that file to a suite and every qa verdict counted as code. The test now pins qa's statuses for the 15 rows the claims cite, as of 7 Dec. Queue rules pass 107/0; `check-select-suites` passes 101/0. This departs from the concept's live read, and the PR body names it.
* **part 12, QA-182:** "this box shows no result" now reads "no result is shown here". 8/8.
* **part 18, BK-2:** "See which" now shows a FoldArrow. 16/16.
* **part 12, IR-4 browser timeout:** the Trust link in My account adds one Tab stop before Home's content, and the test pressed Tab at most 40 times. Without the link the test passes 22/22, which proves the cause. The limit is now 60, and the test still checks that Set your hours is reached. 22/22.
* **Local run on the merged tree:**
  * ir4 22/22, qa182 8/8, bk2 16/16;
  * ir8_trust 41/0, ir8 browser 30/30, claims 10/0;
  * pf11s 32/32, pf12 111/0, csw4 37/0;
  * typecheck: no new errors; eslint clean.
* **Your call:** this changes app code after fresh reviewer 2's Approve on 0c3c74bec6, which was its round 2. A diff-only look needs your `Lead allows round 3:` line; otherwise I run a fresh reviewer on a4dfaa305c..162da58b4b.
* **PR state:** it stays unlabelled, and nothing is posted on GitHub.


## Fresh reviewer 4 (whole head eff2103420069e7f37675d5729452080110f6f90)
A new reviewer context with no earlier round on #5631 (REVIEW.md §6). I read the whole of `git diff 9f0d8ae9c6..eff2103420` (32 files) against the approved concept, Lead 44's conditions, REVIEW.md, the screen-review and journey-test skills, and qa's capability list (`qa/CAPABILITIES.md` at this head and on `origin/main` 34641d6a21). This is a risky PR (`firm-scope.ts`, the walls), so §5 applies. I used :4731 only (never :4400), made no model call (US$0), and changed no app code.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.** Verdict: **Ship** (Approve).

### What I ran (exit codes)
* `run-suites.sh --only "check_ir8_trust_claims.ts check_ir8_trust.ts"`: **exit 0**. check_ir8_trust 41 passed, 0 failed (26 s); check_ir8_trust_claims 10 passed, 0 failed.
* `isolated.sh rv8 4731 start AI_LIVE=off PLATFORM_IDENTITY=local`, then `tsx tests/check_ir8_trust_browser.ts 4731 xr_studio_rv8`: **exit 0**, 30/30 (axe WCAG 2.2 A/AA at 400, 1024, 1440 px on both pages; BR-8's planted fetch caught). Copy stopped after (database and files removed).
* My own Playwright walk on a fresh :4731 copy (journeys below): **exit 0**. Copy stopped after.
* A short check of the console errors seen in the walk: every one is `403 /api/demo/status` (the demo chrome), also on `/home` for an Owner, so it is not IR-8's and I do not raise it.

### Every claim against the capability list
I read every sentence, line, evidence line and live-box sentence on both pages (firm page as an Owner, public page as a visitor) and matched each to its row's name and acceptance text. Statuses on main today: R1.1, R1.3, R1.5 Partial; R1.4, R1.8, R1.14, R1.34, R1.65, R1.85, R1.86, R1.87, R1.88, R1.97, R1.116, R1.117 Works. The test's `PINNED` copy equals all 15 today.
| Card | Proven lines and their rows | In progress | Beyond the list? |
|---|---|---|---|
| Walls between firms (In progress) | R1.4 Works ("each query runs inside its firm; a query with no firm set returns nothing"), its own words | R1.3 Partial (W4 still fails on runtime_case, QA-897) | No. Firm sentence carries "being proven"; the public sentence is R1.4's own claim, with the R1.3 line "being proven" and the In progress chip (board `design/layout.html:73`; F-N1 open as recorded) |
| Hosted in Canada (In progress) | R1.65 Works (files ca-central-1, firm prefix, versioned, encrypted); R1.14 Works (tested restore, ca-west-1 copy) | R1.1 Partial ("staging runs in Canada today": its clause 2 confirmed) | No |
| Audit chain (In progress) | R1.8 Works (who, when, before, after; UPDATE/DELETE refused for the app's role); R1.88; R1.87 | R1.97, shown In progress although qa now says Works (an under-claim; see Questions) | No. "Checks every chain every 30 minutes and alerts" = `audit/chain/checker.ts:33` (`*/30 * * * *`) and `verify.ts:2` |
| Sign-in (In progress) | R1.116 Works (60 min idle, 12 h); R1.117 Works | R1.5 Partial | No |
| Your data (Proven, firm page only) | R1.34, R1.85 (requests, legal hold), R1.86 (breach notices), all Works | none | No |
Nothing on either page claims SOC 2, ISO, certificates or a status page (concept §6b, Not built). The counsel line is on the banner and every card of both pages.

### Lead 44's conditions, on this head
* `probeWalls` (`firm-scope.ts:661-695`): takes only the reader (and a time-out), reads with no firm and then with its own `randomUUID()`, each read-only with a 2 s statement time-out, checks `current_user` is `xr_app` and that all 15 `PROBE_TABLES` are forced and walled; `platform/MODULE.md:35` names it. Both halves have a fail test (`check_ir8_trust.ts:126-138`). **Met.**
* Table names for Owner and Admin only (`service.ts:24`, `:74`); the cache holds numbers only; my J3 saw no names for a Case Officer at three widths. **Met.**
* Verify bounds (P-937): per-page statement time-out, 15 s deadline, one per firm per 60 s, one at a time per task, 401 with no session; each has a pass and a fail. **Met.**
* No migration; no forbidden path (`person-link*`, `case-firm-door.ts`, `prisma/**`, `deploy/**`, `check_pf120_*`, `identity/**`, billing, Stripe). **Met.**
* The walls classes moved: `tests/lib/walls-classes.ts` equals main's block in `check_pf12_walls.ts` (fresh reviewer 3's check). Main has not changed `check_pf12_walls.ts`, `firm-scope.ts`, `workspace.tsx` or `account-sections.ts` since the merge base, so there is nothing new to conflict.

### Findings
* **FR4-N1 (Nit). Bug class: wording claims more than the check.** `web/src/modules/platform/trust/contract.ts:32` says "Wall holds: … no walled record was visible", but the probe reads the 15 sampled platform tables (`firm-scope.ts:661`), not all 186 walled tables (none on the case side). It is the approved board's wording (`design/layout.html:43`), so it does not block. Fix: "… no record was visible in the 15 sampled sales, platform and money tables."
* Known and accepted, not raised again: breaker R4-1, F-N1 to F-N3 (F-N3's run-on is still visible on the Audit chain and Your data cards), N-1, P-1, R3-N1. None is worse than recorded: R3-N1's pinned copy still matches qa on main.

### Concept fit, D1-D20, scorecard
Every element and state in concept §4 is present (five cards in order, banner, chips with shape and text, live boxes, Check again, See which, Verify now, links by key, the Trust entry right after Security & your data, the hub link card, the Pricing link, public `/trust` with four cards and "As of"). D1-D20 as fresh reviewer 2's lines, with D9 (tests) back to met since its I-1 was fixed; D17 and D20 simulated only. BIC scorecard N/A (not case-side, concept §4c); BIC-11, 14, 18, 19, 20 met in spirit.

### Journey test (reviewer role; the one score for this check)
I put it here rather than in a separate file, as the earlier rounds did. Walked headless on a fresh :4731 copy (Sample firm). Screenshots are in my scratchpad only.
* **J1, visitor, 400 px:** Pricing › "How we protect your data" → `/trust` in 185 ms. Four cards, each with a counsel line, "As of 7 December 2026", no `/api` request, axe 0, no sideways scroll.
* **J2, Owner, 1440 px:** My account › Trust; the live box drew in 199 ms: "186 of 188 firm tables walled · 14 platform-wide by design", Wall holds, "Still to wall: 2 tables (case files)", See which. Tab only reaches Verify now; Enter gives the Sample answer and "You can check again in 60 seconds". After a reload the button is enabled again (F-N2, harmless). axe 0.
* **J3, Case Officer, 1024 px, 512 px at scale 2 (200 %), 400 px:** no See which, no links, axe 0, no sideways scroll.
* **J4, no session:** `/platform/trust` shows "Sign in to your firm"; `GET /live` and `POST /verify-chain` answer 401.
* **J5, break it:** `?firmId=` with another uuid is ignored (the session's firm). Two Verify presses at once for a Sample firm both answer 200 (nothing is read).
* **Data underneath:** the UI's numbers equal the API's (186 + 14 + 2 = 202 firm tables); the browser suite's mismatch, stopped, running and too-soon states and the server suite's real altered line cover what a Sample firm cannot show.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2 end to end |
| Next step obvious | 1 | Check again, Verify now, links only with the key |
| Plain words | ½ | "platform-wide by design"; F-N3 run-on |
| Feedback and state | 1 | wait in seconds, cached time, failed box local (suite) |
| Correct data | 1 | UI = API = the gate's classes |
| Error recovery | 1 | failure not cached; Try again; reload keeps the last answer |
| Accessibility and sizes | 1 | axe 0 at 400, 1024, 1440 and 200 %; keyboard to Verify |
| Speed | 1 | under 0.2 s page and live box |
| Visual quality | 1 | PF-6 frame, two-column grid, one column at 400 px |
| Trust and sources | 1 | every line names its row and status; counsel line everywhere; Sample marked |
**9.5 / 10: pass** (no criterion at 0).

### Could not check
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); `AWS_REGION` on staging (Unverified, BR-5); two ECS tasks (N1).

### Questions (left-out work, P-582)
* R1.97 (tamper-evident audit chain) is now Works in qa's list, and `PINNED` already says so (`tests/check_ir8_trust_claims.ts:14`), yet `claims.ts:40` keeps its line In progress, so the Audit chain card shows In progress. This under-claims, so nothing is said beyond the list. The follow-up that flips R1.3 could flip R1.97 and `AS_OF` too (the Lead's call; not new scope here).
* Carried: who holds the merge until R1.3 is Works, and N1 (per task or across tasks).

Fresh reviewer: Approve eff2103420069e7f37675d5729452080110f6f90
