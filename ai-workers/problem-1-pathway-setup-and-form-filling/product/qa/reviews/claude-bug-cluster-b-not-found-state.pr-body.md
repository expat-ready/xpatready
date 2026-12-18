Title: screens: CL-B — one not-found, error and no-access state with a heading and Try again (QA-393, QA-1423)

**Bug cluster B (P-1114: before Film 1).** Root cause (`reports/2026-12-18-bug-clusters.md`, cluster B): there is no shared not-found or failed-read state, so each page writes its own red notice, dead end or raw server title, with no Try again and no heading. This PR adds one shared set of whole-page states and routes the reachable pages of QA-393 and QA-1423 through it. Status: **in progress** (plan below; the check and the walks follow).

## Plan
1. `web/src/components/page-states.tsx`: `PageNotFound` (404: what was not found, a way back), `PageError` (failed read: heading, plain words, Try again), `PageNoAccess` (403 or a page for another kind of person: heading, whose page, one way to the person's own work; also serves follow-up LMIA-FILE-NO-ACCESS), `PageFailed` (picks one of the three from the answer's status) and `failedWords` (never the server's raw title or a 5xx message).
2. QA-393 (a), (b): the representative-review round page: an unknown round reads "This review round was not found" with an h1 and "Back to the case"; a failed read has an h1 and Try again.
3. QA-393 (b): a Studio page opened by the case officer: the refusal is the page's h1.
4. QA-1423: Team: a failed read reads "Your team could not be loaded", plain words, Try again; a 403 keeps the server's sentence (DW4) under the no-access heading.
5. `tests/check_cluster_b_not_found_state.ts` (browser, 1440 and 390 px, axe), one line per row part.

## Done when
* `tsx studio/tests/check_cluster_b_not_found_state.ts <port> <db>` passes twice on a fresh isolated copy at 1440 and 390 px, axe 0 serious or critical, and fails on main.
* CI green on the head; `Reviewer: Approve <full head sha>` on the head.
* Stop after 3 tries on any step; the refused text goes on this PR word for word.

Mutation: pending (the check run against origin/main's pages).

Duplicate check: searched open PRs (45, titles, bodies and changed files), origin branches, `qa/BUGS.md`, main's code for QA-393, QA-1423, page-states, representative-review.tsx, team-page.tsx, App.tsx; none on those files. Overlap: the rows' other parts sit in `runtime/cases.tsx` (#7627 → #7634 → #7679 chain): asked as a Question for the tech lead on this PR.
Docs read: none (no new library API).
Breaker: no (brief CL-B).
Cost: US$0 (no model call; live AI off).
On the demo: open a review round address with an unknown round id, Team with the staff read failing, or a Studio page as the case officer.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrP438Ar18JVpJJ5L1
