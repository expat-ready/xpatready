Title: screens: CL-B — one not-found, error and no-access state with a heading and Try again (QA-393, QA-1423)

**Bug cluster B (P-1114: before Film 1).** Root cause (`reports/2026-12-18-bug-clusters.md`, cluster B): there is no shared not-found or failed-read state, so each page writes its own red notice, dead end or raw server title, with no Try again and no heading. This PR adds one shared set of whole-page states and sends the pages of QA-393 and QA-1423 that this lane may touch through it. Shared code only in a new file; no API, schema, route or contract change.

## What changed
1. **`web/src/components/page-states.tsx` (new, the root-cause fix).** `PageNotFound` (a 404: what was not found, one way back), `PageError` (a failed read: an h1 saying what could not be loaded, plain words, **Try again**), `PageNoAccess` (a 403 or a page meant for another kind of person: an h1, whose page it is, one way to the person's own work, never Try again; it also serves the follow-up LMIA-FILE-NO-ACCESS), `PageFailed` (picks one of the three from the answer's status) and `failedWords` (the server's own sentence only when the answer was a 4xx with a sentence meant for a person; never a raw title such as "500 Internal Server Error", a 5xx message, or the text of an error with no status such as a parse error). Each state has a real heading (WCAG 1.3.1, 2.4.6) and keeps the page's data-* marks.
2. **QA-393 (a), (b): the representative-review round page** (`runtime/representative-review.tsx`). An unknown round on a case that exists reads **"This review round was not found"** (h1), "There is no review round at this address on this case. The link may be old.", and **Back to the case**, in place of "This review could not be loaded · No such case. · Retry". The api keeps its 404 words (the same for another firm's round, m2). A failed read (5xx, network, or no data without an error) has the h1 "This review could not be loaded", plain words and Try again.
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
* New check after review round 1, fresh isolated copy built from the branch (`zsh studio/tools/isolated.sh clb3 4495 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local`, stopped by trap): **run 1 33/33, exit 0; run 2 33/33, exit 0** (1440 and 390 px; axe 0 serious or critical; no sideways scroll; no page error). Round 1's 29-line check: 29/29 twice on copy clb2 and twice on copy clb.
* Mutation: the 29-line check with `App.tsx`, `representative-review.tsx` and `team-page.tsx` put back to origin/main (copy restarted, web rebuilt): **exit 20, 9/29**: every row line fails at both widths (20 FAIL); only the 8 axe lines and the no-page-error line pass.
* `tsc --noEmit` (web): exit 0. ESLint on the 4 web files (studio config): exit 0.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: exit 0 (413, unchanged).
* `run-suites.sh --changed`: selects all browser suites (443; `App.tsx` is shared by every page), so per `/next` §4 the suites that use the touched pages run here, each on its own fresh copy, and the PR's checks run the rest: `check_pf6_staff_browser.ts` 93/93 exit 0; `journeys/j_6.ts` 63/63 exit 0; `check_bk4a_browser.cjs`, `check_qa446_confirm_counts_browser.ts`, `check_minor_batch_s3.ts`, `check_stray_case_notfound_browser.ts`: running, added when done.
* Module cards: the PR's own lines pass with the `Card unchanged:` line; `MODULE.cases.md: 41 lines, over 40` and `MODULE.rows/IR-6.md: names styles/index.css` fail on main already (not touched here).

## Review
* **Round 1, fresh reviewer on 94e3fd8872: Block, 1 Important, 2 Nit, 0 Pre-existing.** I1: `failedWords` returned the message of any error with no status (a parse error's JSON on Team), worse than main → fixed: the server's sentence only for a 4xx; a new check line feeds Team a 200 of the wrong shape and asserts the plain words. n1: the round page claimed "not found" when there was no data and no error → fixed: that case is the error state with Try again. n2: no line proved "a 403 is never offered Try again" → fixed: a new line opens Team as the case officer (403) and asserts the no-access state, the server's sentence and no Try again.

Duplicate check: searched open PRs (45: titles, bodies and changed files), origin branches, `qa/BUGS.md` and main's code for QA-393, QA-1423, page-states, representative-review.tsx, team-page.tsx, App.tsx; none on those files. Overlap: the rows' other parts sit in `runtime/cases.tsx` (#7627 → #7634 → #7679): a Question for the tech lead on this PR.
Docs read: none (no new library API).
Card unchanged: the review page, Team and the shell keep their entry points and invariants; the shared states are on the web-components card's row `MODULE.rows/CL-B.md`.
Breaker: no (brief CL-B).
Cost: US$0 (no model call; live AI off).
On the demo: as the case officer open `/cases/<a case>/representative-review/00000000-0000-4000-8000-0000000000b1` (not found, Back to the case) or `/content` (the configuration people's page); as the Owner, Team with the staff read failing shows Try again.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrP438Ar18JVpJJ5L1
