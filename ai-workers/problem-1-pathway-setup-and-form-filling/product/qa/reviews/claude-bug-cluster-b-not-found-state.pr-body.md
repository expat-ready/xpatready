Title: screens: CL-B — one not-found, error and no-access state with a heading and Try again (QA-393, QA-1423)

**Bug cluster B (P-1114: before Film 1).** Root cause (`reports/2026-12-18-bug-clusters.md`, cluster B): there is no shared not-found or failed-read state, so each page writes its own red notice, dead end or raw server title, with no Try again and no heading. This PR adds one shared set of whole-page states and sends the pages of QA-393 and QA-1423 that this lane may touch through it. Shared code only in a new file; no API, schema, route or contract change.

## What changed
1. **`web/src/components/page-states.tsx` (new, the root-cause fix).** `PageNotFound` (a 404: what was not found, one way back), `PageError` (a failed read: an h1 saying what could not be loaded, plain words, **Try again**), `PageNoAccess` (a 403 or a page meant for another kind of person: an h1, whose page it is, one way to the person's own work, never Try again; it also serves the follow-up LMIA-FILE-NO-ACCESS), `PageFailed` (picks one of the three from the answer's status) and `failedWords` (the server's own sentence only when it is a 4xx sentence meant for a person; never a raw title such as "500 Internal Server Error", never a 5xx message). Each state has a real heading (WCAG 1.3.1, 2.4.6) and keeps the page's data-* marks.
2. **QA-393 (a), (b): the representative-review round page** (`runtime/representative-review.tsx`). An unknown round on a case that exists reads **"This review round was not found"** (h1), "There is no review round at this address on this case. The link may be old.", and **Back to the case**, in place of "This review could not be loaded · No such case. · Retry". The api keeps its 404 words (the same for another firm's round, m2). A failed read (5xx, network) has the h1 "This review could not be loaded", plain words and Try again.
3. **QA-393 (b): a Studio page opened by the case officer** (`App.tsx`). "This page is for the configuration people" is now the page's h1, with "Open your cases" → /cases (the words are unchanged).
4. **QA-1423: Team** (`modules/platform/staff/team-page.tsx`). A failed read reads **"Your team could not be loaded"** (h1), "Something went wrong on our side. Nothing was changed. Try again in a moment.", and **Try again**, in place of "Not available" (the no-permission words) over the server's raw title. A 403 keeps the server's sentence (PF-6 DW4, `[data-team-refused]` unchanged) under the no-access heading with a way home.

## Not in this PR (a Question for the tech lead is on the PR)
* QA-393: case not found, the case page as Client A (no heading) and (c) "This page is for the case officer" are in `runtime/cases.tsx` (the brief forbids it: serial chain #7627 → #7634 → #7679 → UI-9).
* QA-1423: the Cases list ("Cases could not be loaded · 500 Internal Server Error", no Try again) is in `runtime/cases.tsx` too.
* Follow-up once BB-B and #7627 merge: QA-1344, QA-1346, QA-1347 (BB-B) and QA-1343 (#7627) can use `PageFailed` / `PageNotFound`; LMIA-FILE-NO-ACCESS can use `PageNoAccess`.

Part of QA-393: (a), and (b) for the unknown round and the Studio page as the case officer. Open: (b) case not found and the case page as Client A, (c).
Part of QA-1423: Team. Open: the Cases list.
(No "Fixes" line: neither row is closed whole until the `runtime/cases.tsx` parts land; the qa retest lane can retest the parts above.)

## Done when
* `tsx studio/tests/check_cluster_b_not_found_state.ts <port> <db>` passes twice on a fresh isolated copy at 1440 and 390 px, axe 0 serious or critical, and fails on main: **done** (below).
* CI green on the head; `Reviewer: Approve <full head sha>` on the head.
* Stop after 3 tries on any step; the refused text goes on this PR word for word.

## Checks
* New check, fresh isolated copy built from the branch (`zsh studio/tools/isolated.sh clb2 4494 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local`, stopped by trap): **run 1 29/29, exit 0; run 2 29/29, exit 0** (1440 and 390 px; axe 0 serious or critical; no sideways scroll; no page error). Also 29/29 twice on an earlier copy.
* Mutation: the same check with `App.tsx`, `representative-review.tsx` and `team-page.tsx` put back to origin/main (copy restarted, web rebuilt): **exit 20, 9/29**: every row line fails at both widths (20 FAIL); only the 8 axe lines and the no-page-error line pass.
* `tsc --noEmit` (web): exit 0. ESLint on the 4 web files (studio config): exit 0.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: exit 0 (413, unchanged).
* `run-suites.sh --changed`: selects all browser suites (`App.tsx` is shared by every page), so per `/next` §4 the suites that use the touched pages are run here and the PR's checks run the rest: results added below when they finish.

Duplicate check: searched open PRs (45: titles, bodies and changed files), origin branches, `qa/BUGS.md` and main's code for QA-393, QA-1423, page-states, representative-review.tsx, team-page.tsx, App.tsx; none on those files. Overlap: the rows' other parts sit in `runtime/cases.tsx` (#7627 → #7634 → #7679): a Question for the tech lead on this PR.
Docs read: none (no new library API).
Card unchanged: the review page, Team and the shell keep their entry points and invariants; the shared states are on the web-components card's row `MODULE.rows/CL-B.md`.
Breaker: no (brief CL-B).
Cost: US$0 (no model call; live AI off).
On the demo: as the case officer open `/cases/<a case>/representative-review/00000000-0000-4000-8000-0000000000b1` (not found, Back to the case) or `/content` (the configuration people's page); as the Owner, Team with the staff read failing shows Try again.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrP438Ar18JVpJJ5L1
