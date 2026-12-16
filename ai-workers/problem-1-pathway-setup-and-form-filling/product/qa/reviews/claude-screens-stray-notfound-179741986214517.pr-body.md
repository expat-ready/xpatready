Title: screens: R1.80 STRAY-CASE-NOTFOUND — a case address that names no case shows Page not found (QA-1343)

No migration, no schema, no money or permission change. No shared contract changed.

## Explainer
What changed: an address under `/cases/` whose id names no case now shows the product's Page not found with "Back to cases" (IR-12 BR-6), in every sign-in state. A new guard, `KnownCase` (`web/src/runtime/case-address.tsx`), wraps each `:id…` route of the case area: an id that is not a case id's shape gets Page not found at once, with no read sent; an id of the right shape is asked once (`GET /api/runtime/cases/:id`), and a 404 gets Page not found. The place line and the tab say "No such page", as the area's own catch-all route does. The api's case lookup (`reach` in `api/src/runtime.ts`) answers a malformed id 404 "No such case." before any query.
Why: QA-1343 (Major, film path; the stray-address sweep, https://github.com/expat-ready/xpatready/pull/7382). A wrong, near-miss or guessed case address showed a red "This case could not be opened · Not found (it may have been removed by a reset)." with no heading and no way back, or a page drawn for a case that does not exist. Row STRAY-CASE-NOTFOUND, item R1.80.
What could break: a real case could be hidden behind the guard. The guard only replaces the page on a malformed id or a 404; any other answer (the case itself, a 403 refusal, a sign-in needed, a network failure) leaves the page to say what it said before. The page's own reads start beside the guard's read and the page stays mounted (hidden until the read answers), so it is never mounted twice. The guard adds one small request per case address. The test checks a real case and its eligibility page still open in all three states, and that the case's own client still gets "This page is for the case officer".

## What and why
* `web/src/runtime/case-address.tsx` (new): `KnownCase`, `CASE_ID` and `NoSuchCase`, which shows the not-found body and sets the line to `Cases › No such page`.
* `web/src/runtime/cases.tsx`: **`CaseRoutes` only**, plus one import line, as allowed by the tech lead (Lead 3, 17:0x IST, on https://github.com/expat-ready/xpatready/pull/7410). Each of the seven `:id…` routes' pages is wrapped in `KnownCase`; nothing else in the file changed.
* `api/src/runtime.ts`: `CASE_ID` and one line at the top of `reach()`: an id not of a UUID's shape is 404 "No such case." before `findFirst` (it was the database's refusal, worded "Not found (it may have been removed by a reset)").
* `tests/check_stray_case_notfound_browser.ts` (new): the row's address test.
* `web/src/runtime/MODULE.rows/STRAY-CASE-NOTFOUND.md` (the module card's row file) and `qa/built/STRAY-CASE-NOTFOUND.md`.
* `case-index.tsx` and `case-lazy.tsx`, the brief's touch list, are unchanged: both draw only after a case has loaded.

Merge checks, as the tech lead asked, run at head `aa70f4f235` before the reviewer:
* `git merge-tree --write-tree HEAD origin/main` (4cb1d34531): exit 0.
* `git merge-tree --write-tree HEAD 87f1aed641` (the head of https://github.com/expat-ready/xpatready/pull/7383): exit 0.

## Done when
A browser test types each of the row's addresses (`/cases/client`, `/cases/new`, a made-up id, a real id with one letter added, `/cases/%20`, a 300-letter id) signed in as Owner, as a picker person and signed out and sees the not-found body with its way home: `check_stray_case_notfound_browser.ts`, **96 passed, 0 failed, exit 0** on an isolated copy (:4441) at aa70f4f235. It also covers the six sub-pages under a wrong id, an unknown id of the right shape, "Back to cases", a real case (fail side), the client's own refusal and the api. The web tests and typecheck exit 0 (Checks, below).
Stop after 3 tries: 1 used (the first wired run, 69/96: the tab and the line still named the page; fixed by `NoSuchCase`).

## Mutation
With the guard not wired (head 00d657afef, the route table as on main) the same test **fails**: every "shows Page not found" line FAILs, the page sends its four reads of the wrong id, and the run stops at "Back to cases" (exit 1, on :4441). With it wired: 96/96, exit 0.

## Checks
* `npm run typecheck`: PASS, no new type errors (web 0; api 15 known, none new). `eslint` on the four changed code files: exit 0.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base, exit 0.
* `run-suites.sh --changed origin/main..HEAD` selects ALL (609 suites; `--direct` 383), because `api/src/runtime.ts` is shared. Per /next §4 this lane ran the suites that read the touched files; the PR's GitHub check runs the rest: `tests/runtime/check_case_engine.ts` 86/86, exit 0; `tests/runtime/check_runtime_r1a.ts` 99/99, exit 0 (its own copy, :4442); `run-suites.sh --only` on the 12 others, **exit 0**: check_bk3_frame 156/156, check_bk3_frame_browser 431/431, check_bk384_names_browser 34/34, check_bk4a 22/22, check_bk4c 16/0, check_csk1s_clients_browser 33/33, check_ir12_front_door_browser 55/55, check_ir6_case_overview_browser 46/46, check_qa1302_firm_frame_browser 32/0, check_qa621_persona_door_production 21/0, check_se2_picker_session_browser 7/0, check_stray_case_notfound_browser 96/96.
* `module-cards.py`: `api/src/MODULE.cases.md` is 41 lines, over 40. That card is unchanged here and fails the same way on main (pre-existing).

History: this lane's first PR, https://github.com/expat-ready/xpatready/pull/7405, held only this body file (as `claude-sleepy-albattani-gx5ok3.pr-body.md`), was opened ready as a records PR and merged by Mergify at 11:12 UTC before any code was pushed; the push guard then refused that branch (P-611). This PR is the same work on a new branch and moves that body file to this branch's name.

Duplicate check: the brief's read of origin/main dd66744810176a59645aa75f8d6546945475ea02 at 16:29 IST 16 Dec; searched again at 74206f3a34: `BACKLOG.md` (the row itself, unbuilt), `qa/BUGS.md` (QA-1343, Open, "No check file"), the open PRs' files (only 7383 touches `runtime/cases.tsx`, in `CaseList`), `main`'s code (`NotFoundBody` is used by the route table's `*` only); none.

Task spec: `task-spec.py STRAY-CASE-NOTFOUND` answers "no Release 1 row STRAY-CASE-NOTFOUND", so this PR is built from the BACKLOG row's own words (in "Done when" above).

Docs read: none (no new library API).

Cost: US$0. Context share: about 45%.

## On the demo
At :4400 after the merge: type `/cases/new`, `/cases/zz-not-real-1` or `/cases/zz-not-real-1/questionnaire`: Page not found, the address asked, "Back to cases"; the tab says "No such page · ExpatReady · Cases". A real case opens as before.

## Questions
* Answered by the tech lead (Lead 3, 17:0x IST, on this PR): this lane may change `CaseRoutes` only in `cases.tsx`, and must run the two merge-tree checks first (above, both exit 0).
* Question for the tech lead: the test also asks a client at a wrong case address for Page not found (it gets it). On a real case of another client, a client is still answered 404 by the api ("not found", as the team's cross-tenant rule), so by the code (`KnownCase` treats any 404 as no case) they now get Page not found there, where before the case page showed them "This page is for the case officer". This is the same answer as for a case that does not exist, so it tells them nothing about another client's case. A 403 refusal (a Configuration person) still shows the page's own words. Recommendation: keep it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJp8uRMEBJuD37j7dYm
