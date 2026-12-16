# Review round 1: STRAY-CASE-NOTFOUND (R1.80, bug QA-1343), PR 7410 at d866cc9e180069bec02bdb31c59b16410d3893d5

0 Important, 2 Nit, 1 Pre-existing

**Verdict: Approve** (Ship). No open Important finding. This is not a risky PR under REVIEW.md §5: there is no money, schema or migration change. The one sign-in-adjacent line, the shape check in `reach()`, sits after `mayReach`, so every 403 still comes before any 404.
Reviewer is independent: I did not build this. Diff read: `git diff origin/main...HEAD` (merge base 9ffecf842b, origin/main 4cb1d34531).

## What was checked, with evidence
* **The row's Done-when.** I ran `check_stray_case_notfound_browser.ts` on my own isolated copy (`screens_rev` :4443, PLATFORM_IDENTITY=local, live AI off, US$0). Result: **96/96 passed, exit 0**. Each of the six addresses (`/cases/client`, `/cases/new`, a made-up id, a real id with one letter added, `%20`, 300 letters) shows Page not found with "Back to cases → /cases" in all three states: signed out, picker Case officer, and Owner signed in to the firm. No read of the id goes to the api. The six sub-pages under a wrong id and an unknown id of the right shape pass too. "Back to cases" opens the list.
* **Would the test fail without the change.** Yes. On main, `:id` matches `/cases/new` and the other addresses and draws `CasePage` or `ClientPage` with no `[data-not-found]`, so every `good()` line fails. The api lines check the detail "No such case.", but main answered with the database's refusal ("removed by a reset"). The builder's run of the unwired head 00d657afef agrees.
* **cases.tsx stays within the tech lead's allowance.** The only changes are the import at :57 and the seven `:id…` routes at :80-86, each wrapped in `KnownCase`. Nothing else in the file changed, and CaseList is untouched (PR 7383's area). The PR body records both merge-tree checks with exit 0.
* **The guard cannot hide or replace a real case page.** `case-address.tsx:27` swaps the page only when the id has the wrong shape or the read returned a 404. Any other answer keeps the page: 200, 403 for a Configuration person, 401 when sign-in is needed, 409 from `whole()`, 5xx, or a network failure. While the guard's read is out, the page stays mounted but hidden (`:33`), so its own reads go out at the same time. Hidden and visible are one tree, so nothing mounts twice. A change of actor or of route params keeps the same element.
  * The test's fail-side lines prove this in all three states: a real case and its eligibility page open, and the case's own client still sees "This page is for the case officer".
  * Every Case id is a database UUID (`prisma/schema/cases.prisma:12`, `@db.Uuid`), so no real case can fail the shape check.
* **The session-restoring path.** `CaseRoutes` renders inside `SessionRestored` in both frames (`cases.tsx:98`, `:118-121`). The guard's read therefore waits for the restore and goes out with `x-staff-session`, the same as the page's own reads.
* **Other callers of `reach()`** (about 100, grepped). Each passes a case id taken from a stored row or from a route parameter. For a malformed id, the database's query error becomes a 404 "No such case.". Callers that rewrite a 404 into their own words (submission.ts:255, case-documents.ts:433/643, document-validity.ts:119) keep their wording. The link sessions use `reachByLink`, which is unchanged. `case-stages.ts:110` already mapped a malformed id to the nil id, so its result is the same. The Configuration person still gets 403 first; the test checks this (`api fail side … 403`).
* **Double reads.** The guard adds one `GET /runtime/cases/:id` per case id. No case page made that read before (grep: no `useApi` reads bare `/runtime/cases/${id}`), so it is not a duplicate. A cached answer does not hide the page again on navigation within the same case.
* `graph.mjs --check` exit 0. The worktree was clean after my runs.

## Findings
1. **Nit** (comment overstates what it does): `api/src/runtime.ts:195` (and the PR body) say the check runs "before any query". `this.ws.id()` at :192 still runs a workspace `findUnique` (`core.ts:242`) first. What holds is that the case id never reaches a query, so there is no query error. Fix: write "before the case lookup". This is a fix of the root cause (the id is checked at the shared lookup), not only of the symptom.
2. **Nit** (duplicated rule): the UUID shape is now written three times: `web/src/runtime/case-address.tsx:18`, `api/src/runtime.ts:77` and the older `api/src/case-stages.ts:30-31` (`UUID` plus `NO_ID`). Now that `reach()` checks the shape itself, the case-stages mapping is redundant. Fix later: one exported `CASE_ID` per side.
3. **Pre-existing** (card over size): `api/src/MODULE.cases.md` is 41 lines, over the 40-line limit of `module-cards.py`. It is unchanged here and fails the same way on main (the PR body says so). This is for a later row.

## Questions (left out or for the tech lead; not findings)
* **The row says "a real case the person may not open keeps its own refusal".** The api answers some such cases with 404 by design: another client's case (cross-tenant rule) and a staff member outside their case scope (IJ-1, "staff case scope"). The guard now shows Page not found for these. Before, a client saw "This page is for the case officer", and staff saw the red "No such case." notice. Refusals with 403 are kept. The builder put this to the tech lead (PR body, Questions) and recommends keeping it. I agree: it tells the person nothing about whether the case exists. The tech lead should still confirm it in writing, because the row's words differ.
* **Risk I did not prove: an address with a `#…` jump into the questionnaire.** On a first load, the page stays hidden until the guard's read answers. A jump handler that runs while it is hidden cannot focus or scroll (`runtime/questionnaire.tsx:953`, `:960`). On my copy the guard answered 70-140 ms before the questionnaire read (4 loads), so the page was already visible when the handler ran. I could not get the tabs drawn in my probe, so I could not confirm or rule out the effect. Worth one check in a later row if those jump links are used from outside the case.

## Screen-review checks (screen-review skill; a router fix, no new screen)
* There is no concept folder for this row. The concept is the BACKLOG row plus IR-12 BR-6 ("one not-found page for every unknown address"). It reuses `NotFoundBody` unchanged. The place line and tab read "Cases › No such page", the same as the area's own catch-all.
* D1-D20: only these apply.
  * D1 (fits the concept): Met. All six addresses are covered.
  * D5 (correct): Met. 96/96.
  * D9 (errors and recovery): Met. A way home every time.
  * D12 (words): Met. The product's own not-found words.
  * D17 and D20: simulated only (no intended user walked it).
  * The rest: N/A (no new screen or data).
* BIC-01-BIC-20 (EXPERIENCE.md §6): N/A except "a way back on every dead end" (Met) and "no raw errors on screen" (Met: the red database refusal is gone).
* Could not check:
  * A real screen reader.
  * axe at 400, 1024 and 1440 px on the not-found state (the test runs at 1440 only; the body is the existing IR-12 component).
  * A production copy where signed out means a 401: there, an unknown id of the right shape gets the page's own sign-in prompt, which is correct, since existence cannot be known before sign-in.

## Journey test (reviewer role; journey-test skill, scored once here)
I wrote four journeys: an officer types a mistyped case address; the Owner, signed in, follows a stale link; a visitor who is signed out guesses `/cases/new`; the case's own client opens their case address. They were walked through the automated test plus my own probe on :4443, headless at 1440 px, not in a visible browser.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 96/96, all three states |
| Next step obvious | 1 | "Back to cases" opens /cases (tested) |
| Plain words | 1 | "Page not found", the address typed, the way back |
| Feedback and state | 1 | A loading skeleton labelled "Loading the case" while checking; no red flash |
| Correct data | 1 | No api read of a malformed id; a real case still answers 200 |
| Error recovery | 1 | The client's own refusal and the 403 are kept; no page errors |
| Accessibility and screen sizes | ½ | One h1 and a real link; no axe run or narrow-width check on this state |
| Speed | ½ | The guard read takes about 0.5 s locally and runs alongside the page's reads; untested against the §9 budgets |
| Visual quality | ½ | The existing not-found body, not screenshotted by me |
| Trust and sources | 1 | Sample data only; no AI on this path |

**Journey score: 8.5/10. Pass** (8 or more, and no 0).

Reviewer: Approve d866cc9e180069bec02bdb31c59b16410d3893d5
