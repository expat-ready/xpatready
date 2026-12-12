# IR-14 Coverage page: review round 1 (reviewer, 7 Dec 2026)

Commit reviewed: `88f561f5828b6379d8e5c9ec823438a70d1e4ce3` (branch `claude/screens-ir14-coverage`, base cea92632c). Isolated copy :4614
(`xr_studio_screens_ir14`), signed out and as user-A, 1440 / 1024 / 512 (1024 at 200 %) / 400 / 375 px. Live AI off, US$0.

**2 Important, 3 Nit, 1 Pre-existing.** Journey score (reviewer, the one score for this check): **7.5/10, not a pass**
(`journey-test-reviewer-2026-12-07.md`). Verdict: **Ship after fixes** (REVIEW.md: Changes).

## Findings
1. **Important: wrong release number shown** (bug class: wrong identifier / words drift). `api/src/coverage.ts:53` sends
   `config_release.version` (the per-combination row number) and `web/src/modules/coverage/coverage-page.tsx:131` prints it
   as "Release N". Everywhere else "Release N" is the pack release (P-23, one release for everything; PRODUCT.md §4 "Release 3";
   `contracts/runtime.ts:402 releaseLabel` = `packVersion.version ?? version`; `/api/combinations` `release:` field, `studio.ts:451`).
   On :4614 the page shows Visitor visa "Release 2" while the case area and Releases call the same row Release 7
   (db: vv.single v2 = pack 7; sp.outside v2 = pack 6; fs.spouse v1 = pack 5). The check passes because it compares with
   `cfg.body.release.version` (`tests/check_ir14_coverage_browser.ts:47,69`), the same row number. Fix: select
   `packVersion: { select: { version: true } }` and send `releaseLabel(r)`; make the check compare with the pack release
   from the configuration API (e.g. `GET /api/combinations` `releases[].release`), so it fails on today's code.
2. **Important: form tables not reachable by keyboard when they scroll** (bug class: WCAG 2.1.1 keyboard, test blind spot).
   `coverage-page.tsx:134` `<div className="mt-3 overflow-x-auto">` holds a `min-w-[40rem]` table with no focusable content.
   axe, serious `scrollable-region-focusable` on all 5 cards at 375, 400 and 512 px (512 = 1024 px at 200 % zoom, STANDARDS'
   zoom bar). The check runs axe only at 1440 (`check_ir14…:114`), where nothing scrolls, so it cannot see this. Fix:
   `tabIndex={0} role="region" aria-label={`Forms in ${path}`}` on the scroller (plus a visible focus ring), and run axe again
   after the 375 px resize in the check.
3. **Nit: Edition text runs into "Needed"** (bug class: fixed-width overflow). `coverage-page.tsx:137,144`: `w-44` column +
   `whitespace-nowrap`; at 1440 "IMM 5257 SCH1 (09-2023)" touches "Always" (Visitor visa card). Fix: allow wrap or widen
   the column.
4. **Nit: product name spelled "Expat Ready"** (bug class: words drift, rule 105b). `coverage-page.tsx:159` tab title and
   `:169` heading; PRODUCT.md §4 (P-926) is "ExpatReady", the header logo already says so. Fix: `APP_NAME`.
5. **Nit: test and comments claim more than they prove** (bug class: test shares logic). (a) `check_ir14…:45-47` re-derives the
   category path and editions with the same algorithm as `coverage.ts:45-50`, so an error there is shared; the "Needed" and
   kind columns are not compared at all. (b) CV3 "Sample exactly when the API calls demo" holds only in the demo workspace:
   the API's `demo` is `isDemoWorkspace() && isDemoSnapshot` (`studio.ts:1257`), the page uses `isDemoSnapshot` alone
   (`coverage.ts:47`), so outside the demo every Structure-made (ILLUSTRATIVE) row is Sample on the page and "real" in the API.
   Over-labelling is the safe side for P-170, so only the PR wording and the test name need to say so. (c) `coverage.ts:38`
   "the test reads it too" is false (the test does not import `coverageOf`).
6. **Pre-existing: "Expat Ready" in public tab titles** (`modules/platform/signup/pricing-page.tsx:18`, `signup-page.tsx:37`,
   `verify-page.tsx:36`, `invited-page.tsx:96`, `pages/sign-in.tsx:20`). Later row.

## The four points asked
* **(a) Open read.** No leak found: response has no ids, people, firm, case, sha or author (checked live: 10 kB, 35 ms). It does
  carry the internal combination key and each line's `quote`, which the page never shows (values like "IMM 0008: added from
  the library"); harmless, dropping `quote` would keep the open read to what is displayed. A Bearer (link) session gets 403
  (ConfigReadGuard), which the page never sends.
* **(b) One live release via `RELEASED`.** Right. Only two writers create releases: `studio.ts:1221-1223` (supersedes the last,
  then creates RELEASED) and the demo loader `demo.ts:215` (v1 only). DB on :4614: exactly one RELEASED per combination, the
  newest version, which is what `config?mode=published` reads (`studio.ts:501`, newest by version). CV1's one-row check would
  catch a second RELEASED row if a later writer broke this.
* **(c) P-170 honesty.** Honest: every form shows Sample, the notice explains it once and tells the reader to check canada.ca;
  nothing is guessed or read from the library. `cited` is always null today (`coverage.ts:51`), so "every uncited form carries
  Sample" proves only the constant; fine until question 1's follow-up row. Agree with question 1's recommendation.
* **(d) Independence of the test.** It reads `/api/releases` and `/config?mode=published`, not the coverage read, so it is
  independent of the HTTP code under test, but see 1 (same wrong number on both sides) and 5a (same derivation). Retiring through
  SQL is test set-up, not a demo step, so not a P-33 (capability or scaffolding) finding.

## D1–D20 (independent reviewer, browser and script; 1–5)
D1 4 row's elements present; release number wrong (1) · D2 3 wrong release number on a public page (1) · D3 5 reads the release
only · D4 N/A read-only · D5 5 reload, back, error and empty states hold · D6 4 release date shown; no "checked" date per form
(question 1) · D7 N/A no AI · D8 4 "Coverage" where-line, h1, pathway groups · D9 3 only a Pricing link; no way in from the app
(question 2) · D10 4 plain; "Expat Ready" (4) · D11 5 loading, error in words, empty · D12 4 team cards and pills; overflow (3) ·
D13 3 axe clean at 1440/1024, serious at ≤512 (2) · D14 4 same frame and components as Pricing · D15 5 327 ms first view, one
request · D16 3 checks exist but miss 1 and 2 · D17 simulated only · D18 4 Sample marked everywhere, origin line · D19 3 public
read works; firm side reachable only by typing the address · D20 simulated only.

## BIC-01–BIC-20 (EXPERIENCE.md §6)
N/A: not a case-side screen and the concept does not opt in.

## Graph (P-86)
`graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0. `/public/coverage` and `/coverage` are named by `check_ir14_coverage_browser.ts`;
no element without a capability.

## Questions for the tech lead (left-out work, P-582)
* `GET /api/public/coverage` is not on `tools/safety/route-walk-reviewed.txt`; the LR-161 route walk will warn on it (report
  only). The list changes through the Lead's read: add "signed-out GET /api/public/coverage # the public coverage page".
* Q1 (form source in the snapshot) and Q2 (entry links from IR-12/IR-13) as the PR says. Q3: best-in-class examples not
  verified from primary sources here.

## Not checked
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); a non-demo workspace.

**Verdict: Block** until 1 and 2 are fixed (REVIEW.md tag: Changes, clear fixes).

Reviewer: Changes 88f561f5828b6379d8e5c9ec823438a70d1e4ce3

## Round 2 (diff only: `git diff 88f561f582..cd5c696caf`; head `cd5c696cafce87ea3def0384665b30015bda1148`)

**0 Important, 1 Nit, 0 Pre-existing** (new in this diff). Journey score updated: **8.5/10, pass** (correct data 1,
accessibility and screen sizes 1; visual quality ½ for the Nit below; next step ½ and error recovery ½ unchanged).
`check_ir14_coverage_browser.ts 4614 xr_studio_screens_ir14`: 53/53 on this head (reviewer run). Note: while I walked, the
copy's data was being changed by someone else (hostile names, two client types: the breaker's data, I assume); the screenshots
below are of that data.

* **Important 1 (release number): fixed, root cause.** `api/src/coverage-rows.ts:61` uses `releaseLabel` with the joined
  pack (`coverage.ts:96`); the open read answers Release 5/4/6/7/3, matching the database's packs (Visitor visa: Release 7).
  The check now takes the label from `GET /api/combinations/:id` `releases[]` (`check_ir14…:48`), not from the row number, so
  it fails on the round-1 code.
* **Important 2 (keyboard on scrolling tables): fixed, root cause.** `coverage-page.tsx:48` is a focusable, named region with
  a focus ring. My axe run: no violations at 1440, 1024, 512, 400 and 375; the check now runs axe at 375 and Tabs to a table.
* **Nit 3 (Edition into Needed): fixed** at 1440 (`w-52`, wraps). **Nit 4 (name): fixed** (`APP_NAME`). **Nit 5: answered**:
  path, group, release and Needed now come from the configuration API; editions from `config?mode=published` (the only place
  a release keeps them); CV3 now asserts demo ⇒ Sample, matching the safe-side reading. Accepted.
* Breaker F3 (whole snapshots): the new SQL read (`coverage.ts:87-97`) is parameterised, keeps the workspace, RELEASED and
  not-retired filters, and returns only the parts `coverageOf`/`isDemoSnapshot` read (the open read no longer carries `quote`).
  Hostile names from the breaker's data render as text (React escaping), no script ran.
* **Nit R2-1: titles break mid-word at 375 px** (bug class: fixed-width squeeze, made by this diff). Widening Edition to
  `w-52` (`coverage-page.tsx:51`) inside the unchanged `min-w-[40rem]` table leaves the Title column 64 px at 375, and the
  new `[overflow-wrap:anywhere]` (`:57`) splits words ("Repres / entativ / e"); measured: Form 144, Title 64, Edition 208.
  Fix: raise the table's `min-w` (about 48rem) or give Title a minimum width. Not blocking: it stays readable and scrolls.

Questions for the tech lead stay as in round 1 (route-walk list line for `GET /api/public/coverage`; Q1, Q2). After this
round: Approve.

Reviewer: Approve cd5c696cafce87ea3def0384665b30015bda1148

## Round 3 (head `a0e5200b5faeed04d7db30d41a3f838002ed3bb8`; diff-only carry of cd5c696caf onto origin/main 145bf8b43a)

**0 Important, 1 Nit, 0 Pre-existing.** Journey score: **8.5/10, pass**, carried from round 2. The app code is byte for
byte the same, so the walk is unchanged; Nit R2-1 (titles break mid-word at 375 px) is still open and is left for the
IR-14b follow-up the PR body proposes.

* **Same code as approved.** I compared `git diff origin/main...HEAD -- …/prototype/studio` with
  `git diff $(merge-base origin/main origin/claude/screens-ir14-coverage) cd5c696caf -- …/prototype/studio`. Both are 442
  lines and they are identical apart from the `index` lines. No app file changed.
* **Today's main still gives the code what it relies on** (checked at HEAD):
  * `api/src/core.ts`: `Db` (:37), `OpenRead(_why)` (:124) and `Workspace.id()` (:162, :169) are present.
  * `contracts/runtime.ts:421`: `releaseLabel({version, packVersion?})` has the shape `coverage-rows.ts` passes.
  * `engine/validate.ts:478`: `isDemoSnapshot(raw: unknown)` is present.
  * `contracts/structure.ts:11`: `PATHWAY_TYPE_LABEL` is present.
  * Features seam (`api/src/features.ts:17`): it reads `features/*.ts` and needs a default `{controllers, providers}`, which `features/coverage.ts` gives.
  * Web module seam (`web/src/modules.tsx:28`): the glob `./modules/*/routes.tsx` minus `_*` picks up `modules/coverage/routes.tsx`. No `/coverage` route exists anywhere else: `App.tsx` has none and no other module has one. No other code serves `api/public/coverage`.
  * `Area` still includes `"outside"` (`web/src/components/where.ts:5`). `APP_NAME`, `useWhere`, `Frame`, `Notice` and `Pill` are still exported with the same props.
  * Prisma (`prisma/schema/*.prisma`): `config_release` has `workspace_id`, `combination_id`, `version`, `status`, `snapshot`, `released_at` and `pack_version_id`. `combination` has `retired_at` (`pathways.prisma:85`). `pack_version` has `version`. `RELEASED` is still the status written (`api/src/demo.ts:220`).
* **Not re-run by me:** the builder's mutation run was in progress in this same working tree. `api/src/coverage.ts:35` was
  edited to `rows.slice(1)` (not committed), with a check running on :4615. An isolated copy started now would have served
  the mutated file. I rely on the builder's 53/53 on a fresh copy of this head, plus the identical diff.
* **Nit R3-1: PR body is out of date at HEAD, and the working draft still has unfilled placeholders** (bug class: record
  does not match the head).
  * Committed body: `qa/reviews/claude-keen-hopper-80owqm.pr-body.md:16` is still #5635's body. It says "open PRs for coverage … (none)" and gives the old mutation. It has no "Carried from #5635" section.
  * Working draft: it fixes that, but `:31` and `:35` still read `MUTRESULT` and `MUTSHORT`.
  * Fix: fill in the mutation result, restore `coverage.ts` (`git diff -- api/src/coverage.ts` must be empty), then commit the body. Every claim in the body about the code matches the diff.
* **Process, for the tech lead (not a finding):** REVIEW.md §6 needs a `Lead allows round 3:` line for a third round. I
  found none on this branch or in the PR body. This round is the diff-only check the caller asked for. If review-rounds.py
  counts this as round 3 on the new PR, the Lead's line has to be posted. Otherwise a fresh full-head review is needed
  (REVIEW.md §6). Questions 1, 2 and 4 from round 1 stay open.

Reviewer: Approve a0e5200b5faeed04d7db30d41a3f838002ed3bb8

## Round 4 (PR #6511; diff only: `git diff 97522d3384..7c570db71b`; head `7c570db71b20785a6d505310ee8d5b374c096d53`)

**0 Important, 0 Nit, 0 Pre-existing.** Journey score unchanged: **8.5/10, pass**. The page did not change: only its
folder moved. Nit R2-1 is still left for IR-14b.

* **A move, not a change.** `coverage-page.tsx` was renamed from `web/src/modules/coverage/` to `web/src/modules/front-door/`
  with 100% similarity. `routes.tsx` moved too; it differs only by two comment lines (`routes.tsx:2-3`), and its route
  `{ path: "/coverage", element: <CoveragePage /> }` is unchanged. No API, test or SQL changed.
* **The module seam still finds it.** `web/src/modules.tsx:28` gathers `./modules/*/routes.tsx` and leaves out `_*`, so
  it picks up `front-door/routes.tsx`. This is front-door's first routes file; its other files (`root-route.tsx`, `root.ts`,
  `claims.ts`, `target.ts`, `front-door-page.tsx`) are untouched. `App.tsx:40` imports `RootRoute` directly, not through
  the seam, so `/` stays App's own.
* **No route clash.** `/coverage` is not in `APP_ROUTES` (`modules.tsx:15-21`) and no other module claims it, so
  `routeProblems` passes. The module is now named "front-door" instead of "coverage". Neither
  `check_pf1_module_routes.ts` nor `check_ir14_coverage_browser.ts` uses the folder name.
* **Nothing is left pointing at the old folder.** `git grep modules/coverage` at this head finds only the IR-14 records,
  which are history. The card row `web/src/MODULE.rows/IR-14.md:1` now names `modules/front-door/routes.tsx`. An empty
  `web/src/modules/coverage/` folder remains in the local working tree; git does not track it, so it is not in the PR.
* **Merge scope.** `check-mergify-scopes.sh:85` maps `front-door` to `platform`, and `.mergify.yml:49` holds
  `web/src/modules/front-door/**`. No gate file changed in this diff.
* **PR body:** the "Carried" and "Web" paragraphs now name the new folder and give the reason (job `fast`). They match
  the diff.
* **Not run by me (as asked):** the browser check and the module-routes suite. The builder is re-running them on a fresh
  copy. This Approve assumes they pass (53/53, and `check_pf1_module_routes` passing); a failure reopens this round.

Reviewer: Approve 7c570db71b20785a6d505310ee8d5b374c096d53

## Round 5 (PR #6511; diff only: `git diff 93d8bc9c95..a86cb54c5b -- …/prototype`; head `a86cb54c5b75aa31e4e9c1cd3fca0c3ab39a4e98`)

**0 Important, 0 Nit, 0 Pre-existing.** Journey score unchanged: **8.5/10, pass**. The loading state is better, but the
score's parts are the same. Nit R2-1 is still left for IR-14b. This round answers Copilot's review; each fix goes to the
root cause.

* **(1) Program named like its pathway: fixed.** `api/src/coverage-rows.ts:51` now looks for the program only after the
  pathway, and only when `path[0]` is the pathway. Walked by hand:
  * `["Study","Study","Outside Canada","Outside Canada"]` gives category `["Outside Canada"]`.
  * A path with no repeat (`["Study","Outside Canada"]`) falls back to `path.slice(1)`, so the result is the same as before.
  * A path with no pathway searches from 0, as before.
  * The new no-server check (`tests/check_ir14_coverage_browser.ts:94-96`) fails on the old code: the builder reports `["Study","Outside Canada"]`.
* **(2) "Different forms" total: fixed.** `coverage-rows.ts:64` counts unique `form_number`s of `data_form` lines only. The
  page's words "N different forms" (`coverage-page.tsx:92`) now mean filed forms. The cards still list every line, and
  each non-form line keeps its "(Document)" mark (`:57`). The check at `:97` fails on the old code, which counted 3.
* **(3) Loading state: fixed** (EXPERIENCE §4: skeletons, not text). `coverage-page.tsx:88` shows three shared `Skeleton`s
  inside one `role="status"` container named "Loading the coverage". The bones are `aria-hidden` and stop pulsing when
  the user asks for reduced motion (`components/ui/skeleton.tsx`), so the container is the one thing that announces.
* **(4) Expected path taken from the structure: I agree with keeping it.** The expectation must not come from the
  snapshot the page itself reads (round-1 N5, breaker F9). Otherwise a wrong read of the snapshot would be compared with
  itself and still pass. The check renames nothing between publishing and comparing, so the structure and the published
  path are the same for the seeded data. A rename after release (the structure moves on, the release does not) is a case
  the check does not cover, not a wrong check. If wanted, it can go into IR-14b.
* **Results (builder's, fresh copy):** browser check 55/55, exit 0; web tsc 0. I did not run a copy.
* **Note on a record outside this diff:** the PR body's walk (`claude-keen-hopper-80owqm.pr-body.md:23`) still quotes
  "20 different forms". That number came from the old count. Re-read it on the copy and update the body, so the body
  matches the page.

Reviewer: Approve a86cb54c5b75aa31e4e9c1cd3fca0c3ab39a4e98

## Round 6 (PR #6511; diff only: `git diff 8b81144b2b..c23aa321dc -- …/prototype`; head `c23aa321dc1345ea7bf6872d834c25a6f2d7f3b7`)

**0 Important, 0 Nit, 0 Pre-existing.** Journey score unchanged: **8.5/10, pass**. Nit R2-1 is still left for IR-14b.
This is a fix for a CI failure (job `fast`, the new-tab guard for PL-20, P-993 (1), which is new on main), and it goes to
the root cause.

* **The fix.** `web/src/modules/front-door/coverage-page.tsx:37`: the cited official-page link no longer writes its own
  `target="_blank" rel="noreferrer"`. It uses the shared `NewTabLink` (`components/new-tab-link.tsx:22`) with
  `reason="outside site: the form's official canada.ca page"`. That is one of the three reasons the component lists, and
  it is the right one: the link goes to an outside site.
* **What the shared link adds.**
  * It adds `rel="noopener noreferrer"`; the old link had `noreferrer` only.
  * It adds the outside-link icon (`aria-hidden`) and the screen-reader words "(opens in a new tab)" (WCAG G201).
  * It keeps the same `text-text-link underline` look.
  * `data-cited` still passes through `...rest`, so the page's hooks are unchanged.
  * Nothing else in the file changed.
* **Not covered by the check (known, not new):** no seeded release carries a cited form yet (round-1 Question 1), so the
  browser check never renders this link. Today's guarantee comes from the PL-20 guard (13/13) and tsc, not from a walk.
* **Results (builder's):** PL-20 guard 13/13, `static-sweeps.mjs --base origin/main` exit 0, eslint exit 0, web tsc 0. The
  browser check is re-running on a fresh copy. This Approve assumes it passes at 55/55; a failure reopens this round.

Reviewer: Approve c23aa321dc1345ea7bf6872d834c25a6f2d7f3b7

## Round 7 (PR #6511; diff only: `git diff a78346fbeb..24a5bf62a9`; head `24a5bf62a91f26e3f0b255ac82523abaefa4cbac`)

**0 Important, 0 Nit, 0 Pre-existing.** Journey score unchanged: **8.5/10, pass**. This is a fix for a CI failure
(pr-suites part 5, `check_forms_qa53.ts`: the list of reviewed reads that are not configuration reads), and it goes to
the root cause. The suite was right to fail: the PR added an open read without adding it to the reviewed list.

* **The line.** `tests/check_forms_qa53.ts:65` gives `"/api/public/coverage": "open"`, in sorted order next to
  `/api/public/plans`. It is written the same way as the other public lines.
* **Its description matches what the read returns** (`api/src/coverage-rows.ts`, `Coverage`/`CoverageRow`/`CoverageForm`).
  * What the read returns per combination:
    * the trail: client type, pathway, program and category;
    * its name and its configuration `key` (for example `vv.single`). The key is a configuration name, not a database id; the SQL casts `combination_id` but `coverageOf` never puts it in a row;
    * `release.label` and `released_at`;
    * a Sample flag;
    * its forms, each with number, title, kind, Needed (`status`), editions, Sample, and `cited` (address, page, quote and date when the release has them; null today);
    * the four totals for the whole page.
  * "No id, author, firm, case or person data" holds. The SQL builds only these fields with `jsonb_build_object`, and the
    browser check asserts that no firm, case or person field is in the answer.
  * The description does not name Needed, the Sample flags, `cited` or the totals. It is a summary, not a field list,
    as its neighbours are, so I raise nothing.
* **No app code changed.** Only the test's reviewed list changed. Builder's result: `run-suites.sh --only
  check_forms_qa53.ts` PASS 53/53.

Reviewer: Approve 24a5bf62a91f26e3f0b255ac82523abaefa4cbac
