0 Important, 1 Nit, 0 Pre-existing

# STRAY-CASE-NOTFOUND (R1.80): review round 2

Root `REVIEW.md` §6 applies: this round reads only the diff. PR https://github.com/expat-ready/xpatready/pull/7410, head
1a2d319a1169898a44551bccce68c5ffe1e921c5. Round 1 reviewed d866cc9e180069bec02bdb31c59b16410d3893d5 (`review.md`, Approve,
0 Important). I read only `git diff d866cc9e18..1a2d319a11`: `case-address.tsx`, `runtime.ts` (one comment line), the
test, the PR body, and the two round-1 reports.

## Round-1 findings
* Round 1 had no Important findings.
* Round 1 Nit 1 (the comment said "before any query"): fixed in `api/src/runtime.ts:195`, and the PR body now says the same.
* Round 1 Nit 2 and Pre-existing 3: the builder left them with a reason. I accept both and do not raise them again.
* Breaker m1 (a hung guard read hid a real case for good): fixed in `web/src/runtime/case-address.tsx:29-36`. This is the
  **root cause**: the guard had no time limit, and now it has one. It follows the rule the app already uses in `lib/api.ts`
  (useSessionView).

## Checks the tech lead asked for (case-address.tsx:31-40)
* **Moving between ids:** the effect depends on `[id]`. Its cleanup clears the previous id's timer before the new timer
  starts. `late` is `lateFor === id`, so a new id starts with `late` false and waits again. An old timer cannot show the
  new page early, for two reasons: it is cleared, and its callback would store the *old* id, which does not match the
  new one.
* **No state change after unmount:** the cleanup clears the timer on unmount.
* **No double mount:** `late` only changes `waiting`. The children's `<div data-known-case>` stays the second child of
  the same fragment, and only `hidden` and `className` change. The timer also fires after the read has already
  answered. That causes one extra render of the same tree and remounts nothing.
* **The 4 s limit and the red notice:** the page shows early only while `seen.isLoading` is still true at 4 s, which
  means the guard's own read is still out (hung, slow, or retrying after a 5xx). A 404 within 4 s is unaffected:
  `NoSuchCase` takes over and the page is never shown. A 404 after 4 s still turns the page into Page not found
  (`case-address.tsx:34`). The one way to reach the limit without a slow read is Nit 1 below.
* **Run on my own copy** (:4445, `xr_studio_screens_rev2`, Live AI off):
  `npx tsx studio/tests/check_stray_case_notfound_browser.ts 4445 xr_studio_screens_rev2` gave **97/97 passed, exit 0**.
  The new line passed: `{"shown":true,"ms":4528}`.
* **The new test line fails without the fix:** the route is never answered, so the page stays `hidden` and
  `waitFor({state:"visible"})` times out. This agrees with the builder's mutation run (96/97 with the limit off). I did
  not repeat that run because this review may not change code.

## PR body answers (checked)
* m4: true. On main (`origin/main` b76fe6a13d), `ClientPage` in `web/src/runtime/cases.tsx:620-622` returns
  `<Notice title="This is the Client questionnaire">` for any non-client before any read, so Front office saw the same
  words there. This PR's change to `cases.tsx` touches `CaseRoutes` only.
* m1, Nit 1, and the 97/97 count: true (above).
* m2 and m3: left as follow-up rows or put to the tech lead as a question. Both are scope, not findings.

## Findings
1. **Nit: `case-address.tsx:32-33`. Bug class: state not reset on key change.** The timer is keyed by `id` only, but the
   read's key is `[id, actor]`. Take someone who has been on a case page for more than 4 s, then switches person in
   place with the local-copy picker (`components/frame.tsx:217`, `setActor` with no navigation). `lateFor` is already
   that id, so the new person's read is not waited for. If the new person's page reads answer 404 before the guard's
   read does, the page's red "could not be opened" notice can flash before Page not found. Example: a client who is
   not this case's client. I reasoned this from the code and did not reproduce it. It is only a brief flash, and the
   picker is on local copies only. Fix: key the effect and `lateFor` by `` `${id}|${actor}` ``, the read's own key.

## Journey test
Round 2 reads only the diff (REVIEW.md §6 wins), so the journeys were not walked again. The round-1 score stands:
**8.5/10, Pass** (`review.md`). This push only adds the hung-read limit, which the new test line covers.

## Questions
None new. Left-out work is already named in the PR body: m2 (a way back for a client), m3 (the tech lead's question),
m4 (a follow-up row), and round-1 Nit 2 (one shared case-id pattern).

Reviewer: Approve 1a2d319a1169898a44551bccce68c5ffe1e921c5
