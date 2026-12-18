Title: screens: R1.80 cluster K — Open a case names each program by its place, and the case-opened line says the pack's "Release N" (QA-408 part 1, QA-310 audit part; shared contract contracts/runtime.ts: OpenableRelease.place, placeOf)

Changes the shared contract `contracts/runtime.ts` (additive: a new `place` field on `OpenableRelease` and a new `placeOf` helper; nothing removed or renamed).

## What and why
Brief CL-K (night brief `2026-12-18-3.md`, newest "Refreshed" block by Lead 21): cluster K, the release numbered two ways. Rows QA-310 and QA-408. Item R1.80. Tonight's scope is the number at its source in `api/src/runtime.ts` and its test; the case page's header and the Open a case panel (`web/src/runtime/cases.tsx`) belong to other lanes (UI-9 #7732, #7753, #7788), so this PR does not edit them and gives their wiring as a patch note below.

Founder decision P-1028 (14 Dec, QA-140): one release number, the pack's ("Release N"), everywhere. Every screen already says the pack number. What `api/src/runtime.ts` still said in other words:
1. **QA-310 (audit part):** the case-opened audit line, read on the case's timeline, said `on "Visitor visa" released version 2`, the combination's own counter, while the case header, the Open a case list and the studio say "Release 7" for the same release. Now: `on "Visitor visa · Retail › Temporary residence › Visitors", Release 7 (<fingerprint>)` (`releaseLabel`, the one wording).
2. **QA-408 part 1:** `GET /runtime/openable` named each combination by its last level only ("Outside Canada", "With an LMIA – inside Canada"). Now each row also carries `place`: its name first, then the rest of its trail, the Forms library's order ("Outside Canada · Retail › Temporary residence › Study permits › Study permit"), built from the one trail rule (`api/src/where-used.ts` `combinationTrails`, `engine/structure.ts` `trailWords`). `combination` stays the bare name, because several qa checks find a row by it.

## Plan
1. `api/src/runtime.ts`: the case-opened audit line reads the release with its pack (`include packVersion`) and says `releaseLabel(release)` and the combination's place; `openable()` adds `place`.
2. `contracts/runtime.ts`: `OpenableRelease.place`, `placeOf(trail)`.
3. New check `tests/check_cluster_k_release_number.ts` (API and browser, 1440 and 390 px), one line per row; it fails on main for the part in scope.

## Patch note for the header lanes (not applied here)
In `web/src/runtime/cases.tsx`, Open a case panel (main ec1e19bec3, lines 391 and 400): option and not-ready line text `{c.combination} · {c.label}` → `{c.place ?? c.combination} · {c.label}`; the "not ready" title on line 380 likewise `askedOff.place ?? askedOff.combination`. Case header `ReleasePill` (line 672): the fallback `Release ${c.pin.release_version}` is the combination's own counter; with `release` always sent by the API it never shows, and should be dropped or say `releaseLabel`. When that lands, QA-408 part 1 is fixed on screen; until then it is fixed in the API only.

## Rows
* Fixes QA-310 (part in scope: the case-opened audit line on the timeline now says the pack's "Release N", as the header does). Other places that still print the combination's own counter are listed below for the retest lane; QA-310 stays open for them.
* QA-408 part 1: API part done (`place`); waits for the panel wiring above. Not closed by this PR.

## Done when (stop after 3 tries on any step)
`tests/check_cluster_k_release_number.ts` passes twice on a fresh isolated copy (exit 0) at 1440 and 390 px, and fails on main for the part in scope; CI green; a fresh Opus reviewer approves the head.

## Checks and results
* `tests/check_cluster_k_release_number.ts` on fresh isolated copies of the branch (`isolated.sh` start and stop in one command, AI_LIVE=off): run 1 **22/22, exit 0**; run 2 **22/22, exit 0**. Covers 1440 and 390 px (header pill, timeline "Case opened" line opened, axe WCAG 2.2 A/AA on the notes and timeline panel: 0 serious or critical; no sideways scroll at 390).
* Same check with `api/src/runtime.ts` and `contracts/runtime.ts` put back to main ec1e19bec3: **12/22, exit 1**; the 10 FAILs are every K1, K2 and K3 row line (main's line: `opened case … on "Visitor visa" released version 2`, while the header says Release 7).
* Neighbouring suites on their own isolated copies: `check_v3b1_openable.ts` 25/25 exit 0; `check_s5_slice2_browser.cjs` 63/63 exit 0 (the Open a case list still offers "With an LMIA · Release 2": `combination` is unchanged).
* `npm run typecheck`: PASS, no new type errors (15 known on main, 0 new). `graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now.
* `run-suites.sh --changed origin/main..HEAD` chose 1066 suites (a shared contract changed), so per `/next` §4 only the touched files' suites ran here; the PR's GitHub check runs the rest.
* Mutation: put back `released version ${release!.version}` → K2 and K3 fail (as on main); drop `place` → K1 fails (as on main).

## Other places that print a release number (brief: "if you finish early"; not changed here, none reads `api/src/runtime.ts`)
Each says the combination's own counter, not the pack's "Release N" (P-1028); for the retest lane and QA-310's remaining part:
* `api/src/case-stages.ts:323` — the "started the next stage" audit line, `on release ${rel.version}` (the Start next stage dialog itself uses `releaseLabel`).
* `api/src/finished-story.ts:208` — the checkpoint story, "the Visitor visa's release ${moved.version}".
* `api/src/form-uses.ts:27-28`, `api/src/library-items.ts:104` — "Used by" lines, `<trail> · release ${version}`.
* `api/src/lifecycle.ts:192` — "Used by" line, `<trail> · Release ${c.releases[0].version}` (own counter in the pack's wording).
* `api/src/lines-bulk.ts:351` — the "Released since" refusal, `release ${released.version}`.
* `web/src/runtime/cases.tsx:672` — the case header's fallback `Release ${c.pin.release_version}` (header lane; see the patch note).
* `web/src/pages/review.tsx:124` ("released version N"), `web/src/ChangePreview.tsx:42` ("release N"), `web/src/App.tsx:237` ("Firms use Release N"), `web/src/modules/front-office/assessment/run-sheet.tsx:129` and `assessment-panel.tsx:111` (assessment program version): candidates read from the code, not walked on screen.

## Duplicate check
Duplicate check: searched open PRs (61, by file `api/src/runtime.ts` and `contracts/runtime.ts`: none), branches (`*cluster-k*`, `*release-number*`: none), `qa/BUGS.md` rows QA-310 and QA-408, main ec1e19bec3; none. Desk 7 at 22:13 IST and Lead 21 at 21:02 IST found none either.

Docs read: none (no new library API)

Cost US$0; live AI off; never :4400.

## Questions
None yet.
