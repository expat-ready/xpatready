Title: screens: R1.80 STRAY-CASE-NOTFOUND — a case address that names no case shows Page not found (QA-1343)

No migration, no schema, no money or permission change. No shared contract changed.

## Explainer
What changed: a new guard, `KnownCase` (`web/src/runtime/case-address.tsx`), that shows the product's Page not found with "Back to cases" for a case address whose id is not a case id's shape or names no case; the api's case lookup answers 404 "No such case." for a malformed id before any query; the row's address test. **The guard is not wired into the route table yet**: that is `cases.tsx`, which waits on the question below, so the app's screens are unchanged so far.
Why: QA-1343 (Major, film path; the stray-address sweep, https://github.com/expat-ready/xpatready/pull/7382): a wrong, near-miss or guessed case address shows a red "This case could not be opened" notice with no heading and no way back, not the product's Page not found. Row STRAY-CASE-NOTFOUND, item R1.80.
What could break: so far only the api: a malformed case id now answers 404 "No such case." where it answered 404 with the database's words. When wired: a real case the person may not open must keep its own refusal, and a real case must open as before.

## What and why
Read on origin/main 74206f3a34:
* The case area's route table is `CaseRoutes` in `web/src/runtime/cases.tsx` (line 79 `:id` takes any one word after `/cases/`), and the red notice is drawn by `CasePage` in the same file (line 454). `ClientPage` (`/cases/<id>/questionnaire`, line 614) and `ClientCasesPage` ("No such client", line 357) are in that file too.
* `case-index.tsx` and `case-lazy.tsx` (the brief's touch list) hold the sticky index and the lazy sections; both are drawn only after a case has loaded, so neither can turn an unknown address into Page not found.
* The sub-pages' notices are in `eligibility.tsx:155`, `review.tsx:64`, `representative-review.tsx` and `answer-sheet.tsx:69` (none is in https://github.com/expat-ready/xpatready/pull/7383).

Plan:
1. A new file `web/src/runtime/case-address.tsx`: one guard, `KnownCase`, that draws `NotFoundBody` with "Back to cases" when the id in the address is not a case id's shape (no read is sent) or the case read answers 404, and the page itself otherwise; a 403 keeps the page's own refusal.
2. `cases.tsx`, `CaseRoutes` only: each `:id…` route's element wrapped in the guard (about 8 lines, lines 72 to 86). **Waits on the question below.**
3. The api's case read: a malformed id answers 404 before any query.
4. The row's address test, `tests/check_stray_case_notfound_browser.ts`: each address of the row, signed out, as a picker person and as the Owner.

## Done when
A browser test types each of the row's addresses (`/cases/client`, `/cases/new`, a made-up id, a real id with one letter added, `/cases/%20`, a 300-letter id) signed in as Owner, as a picker person and signed out and sees the not-found body with its way home: `check_stray_case_notfound_browser.ts` exits 0. The web tests and typecheck exit 0. Not met yet.
Stop after 3 tries.

## Mutation
The unwired guard is the mutation: with the guard off the `:id` routes (this head), `check_stray_case_notfound_browser.ts` fails on every "shows Page not found" line (run on an isolated copy, :4441, exit 1). To be run again after the wiring, both ways.

## Checks
* `npm run typecheck`: exit 0 (web 0 errors; api 15 known, none new). `eslint` on the three files: exit 0.
* `check_stray_case_notfound_browser.ts` on an isolated copy (:4441): exit 1, as expected before the wiring.

History: this lane's first PR, https://github.com/expat-ready/xpatready/pull/7405, held only this body file (as `claude-sleepy-albattani-gx5ok3.pr-body.md`), was opened ready as a records PR and merged by Mergify at 11:12 UTC before any code was pushed; the push guard then refused that branch (P-611). This PR is the same work on a new branch; it moves that body file to this branch's name. The question for the tech lead is on 7405 and repeated here.

Duplicate check: the brief's read of origin/main dd66744810176a59645aa75f8d6546945475ea02 at 16:29 IST 16 Dec; searched again at 74206f3a34: `BACKLOG.md` (the row itself, unbuilt), `qa/BUGS.md` (QA-1343, Open, "No check file"), the open PRs' files (only 7383 touches `runtime/cases.tsx`, in `CaseList`), `main`'s code (`NotFoundBody` is used by the route table's `*` only); none.

Task spec: `task-spec.py STRAY-CASE-NOTFOUND` answers "no Release 1 row STRAY-CASE-NOTFOUND", so this PR is built from the BACKLOG row's own words (in "Done when" above).

Docs read: none (no new library API).

Cost: US$0. Context share: about 45%.

## On the demo
Nothing yet. When merged: type `/cases/new` or `/cases/zz-not-real-1` at :4400: Page not found with "Back to cases".

## Questions
* Question for the tech lead: the fix needs `web/src/runtime/cases.tsx`, which the brief says not to change while 7383 is open. The route table and the red notice are both in that file; the two files the brief names cannot do it (above). Recommendation: allow this lane the `CaseRoutes` function only (lines 72 to 86 on main; 7383's changes to the file are one import at line 26 and `CaseList` from line 176 on, so the two do not meet in a merge), with everything else in a new file. The other way: this lane waits for 7383 to merge. Until the answer, this lane builds the guard file, the api part and the test, and does not touch `cases.tsx`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJp8uRMEBJuD37j7dYm
