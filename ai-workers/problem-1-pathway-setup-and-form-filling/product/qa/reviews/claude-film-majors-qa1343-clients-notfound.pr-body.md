Title: screens: R1.80 FILM-MAJORS-FIX — an unknown client address under /cases shows Page not found (QA-1343, its last 2 addresses)

App code changed (the web case area only); no migration, no schema, no API, no money or permission change. Live AI off, US$0.

## For the founder (three lines)
1. Typing a wrong client address under Cases (for example `/cases/clients/zz-unknown`) now shows the app's one "Page not found" page with "Back to cases".
2. Before, it showed a small "No such client" notice in the demo frame (signed out); this was the last 2 of QA-1343's 16 addresses.
3. A real client's page opens as before.

## Explainer
What changed: `ClientCasesPage` (`web/src/runtime/cases.tsx`) shows `NoSuchCase` (`case-address.tsx`, now exported; written by #7410 for unknown case ids) when the client key names no client, in place of `<Notice title="No such client">`. `NoSuchCase` is the not-found body with "Back to cases" and sets the place line and tab to "No such page", as the area's other unknown addresses.
Why: QA-1343 (Major, film path). https://github.com/expat-ready/xpatready/pull/7410 fixed 14 of the row's 16 addresses; the after-merge retest (https://github.com/expat-ready/xpatready/pull/7471, `check_stray_addresses_1216.cjs`) still counted `/cases/clients/zz-not-real-1` and `/cases/clients/zz-unknown` signed out: "No such client · Back to cases" in the simulated frame. Brief W1-1 FILM-MAJORS-FIX (Lead 10).
What could break: a real client's page hidden. The branch is only taken when `PEOPLE` has no client with that key (unchanged test); the test's fail side opens Client A's page at both widths. A client (not staff) at such an address keeps "This page is for the firm's staff" (checked before, unchanged).

Not in this PR, as ruled: QA-1340 and QA-1341 signed out on a Local copy. Lead 11's ruling, 17 Dec: keep the local demo open; the Local copy is not gated (STRAY-SIGNIN-GATE's recommendation, P-484 (3) narrowed). Film 1 is shot on staging only (P-1045), where https://github.com/expat-ready/xpatready/pull/7491 asks for the sign-in, so the retest judges QA-1340 and QA-1341 on a copy run as staging, not a Local copy.

## What and why
* `prototype/studio/web/src/runtime/cases.tsx`: one line in `ClientCasesPage` and the import.
* `prototype/studio/web/src/runtime/case-address.tsx`: `NoSuchCase` exported (no other change).
* `prototype/studio/tests/check_qa1343_clients_notfound_browser.ts` (new): the row's 2 addresses plus a near miss of a real key and a 300-letter key, signed out, as the picker's Case officer and as the Owner signed in, at 1440 and 390 px; "Back to cases" works; fail side: Client A's page still opens.
* `prototype/studio/web/src/runtime/MODULE.rows/QA-1343-CLIENTS.md`: the card's row file.

## Done when
* Each address shows Page not found at 1440 and 390 px in the three states: `check_qa1343_clients_notfound_browser.ts` **33/33, exit 0** on an isolated copy (:4441, PLATFORM_IDENTITY=local), twice.
* The earlier fix holds: `check_stray_case_notfound_browser.ts` **97/97** on the same copy.
* Stop after 3 tries: 1 used (first run 9/33: the tab kept "Client · ExpatReady · Cases"; fixed by using `NoSuchCase`, which names the line and tab).

## Mutation
With the old `No such client` notice put back, the new test is **3/33, exit 1** (only the "Back to cases" and fail-side lines pass). With the fix: 33/33.

## Checks
* `npm run typecheck`: PASS, no new type errors (web 0; api 15 known, none new).
* `eslint` on the three changed code and test files: exit 0.

Card unchanged: web-runtime's frozen lines untouched; the row file `MODULE.rows/QA-1343-CLIENTS.md` names the entry point and test.

Duplicate check: open PRs searched for QA-1343 and "stray" over REST: none touches `ClientCasesPage`; STRAY-CASE-NOTFOUND-FOLLOWUPS (backlog) is a different set (m2, m4, the UUID pattern). Branched from origin/main 1df4b53f6c.

Cost: US$0.

## Review findings, each answered once
REVIEW
