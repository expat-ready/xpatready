# Break report: STRAY-CASE-NOTFOUND (R1.80, QA-1343: a case address that names no case), PR 7410

Head d866cc9e180069bec02bdb31c59b16410d3893d5, branch `claude/screens-stray-notfound-179741986214517`. Breaker, 16 Dec 2026.
Scope: the BACKLOG row STRAY-CASE-NOTFOUND (there is no `concept.md` for this item; the row's own words and the PR body are the scope).
Copy: `isolated.sh screens_brk 4444 … PLATFORM_IDENTITY=local`, two runs, each started and stopped in one command; live AI off; no staging.
Method: headless Chromium (Playwright) at 1440 px, plus direct api calls. Each visit records whether Page not found shows (`[data-not-found]`),
whether the guarded page is visible (`[data-known-case]`), whether the skeleton shows, the tab, the main text and every `/api/runtime/cases/*` request.
Scripts (not committed): scratchpad `brk/attack.mts`, `brk/attack2.mts`; the output and both api.logs are kept beside them.

## Findings

**m1, Minor: a hung guard read hides a loaded real case behind the skeleton with no end.**
Steps: officer (`xr-actor` = `user-O`) at `/cases/<real id>`, `/eligibility` and `/questionnaire`. Route interception makes only
`GET /api/runtime/cases/<real id>` never answer. Expected: the page still shows once its own reads have answered. The app already has this
rule: `web/src/lib/api.ts:125-127` says "after 4 s without an answer, so a hung request never hides the page".
Actual: at 1 s and at 8 s, `skel=1` and `known=false`. The page is mounted (`[data-case-index]` count 1) but stays `hidden`. The guard has no
timeout, so the page shows only after a reload. A 500, a network error, a 4 s delay, a 401 and a 403 all held: the page showed, and Page not
found never appeared. File: `web/src/runtime/case-address.tsx:28-33` (`waiting = seen.isLoading`, with no time limit).

**m2, Minor: a client's way back from Page not found leads to a refusal.**
Steps: Client A (`user-P`) at `/cases/zz`, at `/cases/<unknown uuid>`, or at Client B's real case. Expected: the not-found body with a way back
the client can use (the row's "with its way home"). Actual: the line says "Cases › No such page" inside the client frame ("Your application").
"Back to cases" opens `/cases`, which tells the client "Cases are for the case officer …". The only way back is a page the client may not use.
File: `case-address.tsx:19,41` (`BACK_TO_CASES` is the same for every person). The row's done-when names only the Owner, a picker person and
signed out, so this is Minor. The area's own `*` route (`cases.tsx:87`) already does the same.

**m3, Minor (the tech lead has not answered yet): a client at another client's real case loses the refusal they saw before.**
Steps: Client A (`user-P`) at Client B's case `/cases/<B's id>` and at its `/questionnaire`. Client B (`user-Q`) at Client A's case.
Actual: Page not found, because the api answers 404 and the guard turns any 404 into Page not found. The row says "A real case the person may
not open keeps its own refusal". Before, the case address drew "This page is for the case officer". Page not found reveals nothing about
the other client's case: it is the same page as for an unknown id. The PR body puts this to the tech lead ("Recommendation: keep it").
It is recorded here only because the PR goes against the row's words until the tech lead answers.

**m4, Minor (probably already on main; not caused by this PR): a person with no case duty sees a questionnaire page for a case that does not exist.**
Steps: Front office (`xr-actor` = `user-F`) at `/cases/00000000-0000-4000-8000-000000000000/questionnaire`. Actual: the tab says "Client
questionnaire", and the page says "This is the Client questionnaire · As the case officer, review and change answers…". The same id without
`/questionnaire` shows the refusal "This case could not be opened · Front office (simulated) has no case duty". Cause: `reach()` runs
`mayReach` (403) before the id check (`api/src/runtime.ts:193-196`), so the guard gets 403 and shows the page. The row names three sign-in
states and Front office is not one of them, so this is Minor. I did not check main, which is why it is marked "probably".

No Blocker. No Major.

## What held
- Every address in the row, in all three states, shows Page not found with "Back to cases → /cases", and no read is sent. States: signed out
  (a fresh browser), the picker officer, and the Owner signed in through `/api/platform/session/local`. Addresses: `/cases/client`, `/new`, a
  made-up id, a real id with a letter added, `%20`, 300 letters.
- Odd addresses, in all three states, show Page not found with no read sent: `a%2Fb`, `%00`, `%E2%9C%93`, `äöü`, `{uuid}` with braces,
  `<uuid>%20`, `%20<uuid>`, `<uuid>%2F..`, a 5000-letter id, `zz#hash` and `zz?q=1` (the address shown drops the hash and the query),
  `<uuid>/nonsense` (the `*` route).
- An unknown id of the right shape, a real id with its last character changed, and `<unknown uuid>#x`: one read, a 404, then Page not
  found. The same goes for `/review`, `/representative-review/1` and `/sheet/x` under an unknown uuid.
- `/cases/%2E%2E`: the browser folds it into `/cases` (officer) or `/home` (Owner). This is not a blank or broken screen.
- A real case opens as before in all three states: the case page, a trailing slash, the upper-case UUID (the api answers 200 because
  Postgres reads the uuid without regard to case), `/questionnaire`, `/review`, `/representative-review` and `/eligibility`.
- Client A's own case keeps "This page is for the case officer", and its `/questionnaire` opens.
- The Configuration person (`user-A`) gets the area's own gate ("Cases are worked by the firm") before any case route, so the guard is never reached.
- The solo firm's representative (`user-S`) at another firm's case gets Page not found, the same answer as for an unknown id.
- Back and forward work: unknown → real → `zz` → real/eligibility, then back three times and forward once. Each step shows the right page, and the cache never shows a real case as not
  found or the reverse. From Page not found, "Back to cases" opens the list, and clicking the case opens it. Changing the person to Client B
  and reloading the same address gives Page not found (the cache key includes the person).
- At the real case, an intercepted 500, network failure, 4 s delay, 401 or 403 on the guard's read never shows Page not found, and the page
  shows. A 500 or a network failure delays the page by about 1 s (one retry).
- The api answers 404 "No such case." to 15 GET reads and 5 writes for `%00`, `a%2Fb`, `✓`, `{uuid}`, `<uuid>%20`, 5000 letters,
  `%27%3B--` and an unknown uuid. Both copies' api.log files have no 5xx, no Prisma error and no error-level line (run 2: 200/201/304/400/401/403/404/409 only).
- The api still answers: a real case 200; signed out 401; Client B at Client A's case 404; Client A at Client A's own case 200.
- Not-found at 1024 px and at 640 CSS px (200 % zoom of a 1280 px window): no sideways scroll.
- Keyboard only: 8 Tabs reach "Back to cases", and Enter opens `/cases`.
- No page errors in any run. `git merge-tree --write-tree HEAD origin/main` (b76fe6a13d) exits 0, and the same against 87f1aed641 exits 0.

## Not scored (outside the row, or not caused by this PR)
- Under a real case, `/representative-review/abc`, `/999`, `/-1` and `/1` (no round yet) show "This review could not be loaded · No such
  case.". The cause is in `review-rounds.ts:236-238`, which this PR does not change: an unknown round falls back to the all-zero case id. These are round ids, not case ids.
  `/sheet/x`, `/sheet/%00` and `/sheet/<uuid>` show the page's own "No such answer sheet · Back to the case", which is acceptable.
- The PR deletes `qa/reviews/claude-sleepy-albattani-gx5ok3.pr-body.md`, the body file of the merged PR 7405. The PR body says the file was
  moved to this branch's name. The file is still in git history.

Breaker: ready d866cc9e180069bec02bdb31c59b16410d3893d5
