Title: records: NIGHTLY-J22-BRANDING closed as a duplicate of NIGHTLY-FIX-1215 (R1.23)

Touches: nothing. The BACKLOG.md edit was undone under P-314 (a screens copy never edits the tech lead's files); the row text is proposed below for the Lead's records PR, and this PR is not to merge. No app code, no screen, no migration. Live AI off, US$0.

## Explainer
The 15 Dec nightly walk stopped at J-22 W6. That step checks that the Owner can find Branding, R1.23's first step. The row asked whether the menu had lost the entry (a product bug) or the walk was looking in an old place.

It was the walk. ADOPT-13 (https://github.com/expat-ready/xpatready/pull/6813) moved Branding from My account's menu to the settings hub. NIGHTLY-FIX-1215 (https://github.com/expat-ready/xpatready/pull/7285, merged 15 Dec 19:24 UTC, after that night's run) had already changed `tests/journeys/j_22.ts` W6 to look in the hub. CORP-NAV (https://github.com/expat-ready/xpatready/pull/7387) added only a Corporate section and did not move Branding. Nothing was left to build. Lead 4 ruled through the desk (17 Dec 05:5x IST) that the row is a duplicate.

Proposed for the Lead's records PR (added after the row's bold title): **Closed 17 Dec, duplicate of NIGHTLY-FIX-1215 (https://github.com/expat-ready/xpatready/pull/7285, merged 15 Dec 19:24 UTC, after that night's run): J-22 W6 already finds Branding in the settings hub (ADOPT-13 https://github.com/expat-ready/xpatready/pull/6813 moved it there; CORP-NAV https://github.com/expat-ready/xpatready/pull/7387 did not touch it); j_22 12/12 on an isolated copy of main 236fd5dd13 (16 Dec); Lead 4 via the desk, 17 Dec 05:5x IST. FILM-1-READY line (4): fixed, waiting on the next nightly's j_22.**

## Duplicate check
Duplicate check: searched BACKLOG.md, open PRs (none for NIGHTLY-J22-BRANDING), main's code (`tests/journeys/j_22.ts` history); found NIGHTLY-FIX-1215 (https://github.com/expat-ready/xpatready/pull/7285).

## Done when; stop after 3 tries
Done when: J-22 passes in the nightly walk. Proven locally: `isolated.sh j22 4422 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local` and `tsx studio/tests/journeys/j_22.ts j22 4422` on main 236fd5dd13 gave 12/12 passed, exit 0 (W6: hub true, entry true, url /platform/branding). FILM-1-READY line (4) reads "fixed, waiting on the next nightly's j_22"; the Lead marks it met when that run is green. Stop after 3 tries (1 used).

Docs read: none (no new library API)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoq7Ms3CaJQz3edEP3
