# Review: PF-29f part p4, delta 5f1bb05e0..e39e5927b (merge-queue fix to the PF-21s complaints browser check)

PR #4799, head e39e5927b813b1968b0c6ac6601cba208a4cf5d8. Diff-only review (REVIEW.md round rule, P-293): the whole head
5f1bb05e0 was approved in `review-p4-r5-whole-head.md`; only `git diff 5f1bb05e0 e39e5927b` is judged here (one test line,
`prototype/studio/tests/check_pf21s_complaints_browser.ts:469-470`). Code read with git show/grep only; no browser suite run;
live AI off, US$0. No journey test run for a one-line test change (the whole-head journey score stands: 9.5/10,
`journey-test-reviewer-2026-12-03-r5.md`).

**0 Important, 0 Nit, 0 Pre-existing**

## What was checked

1. **Is the badge read a frame read on every staff page?** Yes. `web/src/modules/platform/frame.tsx:70` draws `<TasksCount>`
   beside the Tasks entry inside `AccountMenu`, which the platform frame renders on every signed-in page that has no area menu
   (`frame.tsx:113`, and the small-screen row at `:119`); the Tasks section is listed for all six starter roles
   (`web/src/modules/platform/account-sections.ts:8`). The complaints pages are such pages, so the read is the frame's, not the
   complaints screen's, the same standing as the trial banner read (PF-16) already allowed on the same line.
2. **Should a role without task permission avoid it?** It already does, on the client: `web/src/modules/platform/tasks/badge.tsx:9-11`
   enables the query only for holders of `agent/task:assign` or `agent/case:assign`; anyone else makes no request. On the server,
   `api/src/platform/tasks/routes.ts:22` guards `GET badge` with `agent/task:view.own` (all starter roles) and
   `queries.ts:170-172` returns null counts where the reader holds neither assign key, so no 403 and no count leaks. Signed-out
   pages render no `AccountMenu` (`who` undefined), so `check_pf6a_frame_browser.ts:80-81` (signed-out: only `/me`'s 401) and
   `:208-209` (no call after sign-out with the old token) are not affected.
3. **Is the allow-list exact?** Yes. Calls are recorded as `METHOD pathname` with no query (`check_pf21s_complaints_browser.ts:75`),
   and the new clause is a strict equality, `x !== "GET /api/platform/tasks/badge"`: no prefix, no regex, GET only. Any other
   `/api/platform/tasks/*` call (mine, unassigned, people, bulk) from a complaints page would still fail the check.
4. **Other "only these routes" checks.** Grepped `tests/` for request capture on `/api/` (`startsWith("/api/")`, `includes("/api/")`)
   and for allow-lists naming `billing/banner`: PF-21s is the only browser check with an exclusive staff-route list. The others
   (pf6, pf6a, pf6f, pf4bs, pf13, pf17, c212, bk5) count specific paths, writes only, signed-out pages or token use, which a
   GET badge read on a signed-in page does not break. `foreign` in fo1p/fo9b/pf0p/pf18np/pf21b/pffp/ports_events are import-graph
   checks, unrelated.

The message string is updated to name the Tasks count (PF-29f), so a later failure still reads true.

## Verdict

Reviewer: Approve e39e5927b813b1968b0c6ac6601cba208a4cf5d8
