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
(filled as they run)

## Duplicate check
Duplicate check: searched open PRs (61, by file `api/src/runtime.ts` and `contracts/runtime.ts`: none), branches (`*cluster-k*`, `*release-number*`: none), `qa/BUGS.md` rows QA-310 and QA-408, main ec1e19bec3; none. Desk 7 at 22:13 IST and Lead 21 at 21:02 IST found none either.

Docs read: none (no new library API)

Cost US$0; live AI off; never :4400.

## Questions
None yet.
