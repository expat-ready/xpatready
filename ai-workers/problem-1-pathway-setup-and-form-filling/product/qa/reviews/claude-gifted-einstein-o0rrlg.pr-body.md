Title: screens: bulk Minor fixes, group D (dates, times, counts) — QA-922, QA-1365, QA-311, QA-873, QA-1310, QA-1251, QA-841, QA-1280

Shared contract (additive): `GET /api/platform/terms/acceptances` and `GET /api/platform/staff` each gain a `zone` field (the firm's zone, OfficeClockPort). No migration. Live AI off, US$0.

Touches: prototype/studio/api/src/platform/terms/routes.ts, prototype/studio/web/src/modules/platform/terms/contract.ts, prototype/studio/web/src/modules/platform/terms/acceptances-page.tsx, prototype/studio/api/src/platform/staff-read/routes.ts, prototype/studio/web/src/modules/platform/staff/contract.ts, prototype/studio/web/src/modules/platform/staff/team-page.tsx, prototype/studio/engine/runtime/readiness.ts, prototype/studio/tests/check_c76_readiness.ts, prototype/studio/web/src/modules/system/banner-page.tsx, prototype/studio/web/src/modules/system/banner-contract.ts, prototype/studio/web/src/modules/platform/home/contract.ts, prototype/studio/web/src/modules/platform/import/contract.ts, prototype/studio/web/src/modules/platform/import/import-flow.tsx, prototype/studio/tests/check_tk4_task_hosts.ts, prototype/studio/tests/check_csnt1_timeline.ts, prototype/studio/tests/check_bulk_minor_d_dates.ts

**Bulk Minor lane D (dates, times, counts).** Item: none (lead). The founder's ask of 16 Dec: bulk PRs so the open-bug count moves. Each bug in its own commit with a check that fails before and passes after. Builders never edit qa/BUGS.md (P-314): qa closes the rows on its retest.

## Plan (step 1 map, on origin/main 236fd5dd13)
Open PRs (45) and their files read over the REST API at 23:0x IST: `touch-overlap.py` reads them through GraphQL, which a cloud session cannot use (exit 2), so it was run with `TOUCH_PRS=` a REST-built file of every open PR's files: exit 0, no open PR changes a file above. Every origin `claude/` branch's `qa/reviews/*.pr-body.md` (2,175 branches) was searched for the IDs below: only bodies already merged to main name them.

| Row | Still on main 236fd5dd13? | File(s) |
|---|---|---|
| QA-922 | yes: `new Date(a.acceptedAt).toLocaleString()` (`acceptances-page.tsx:35`) | terms routes, contract, page |
| QA-1365 | yes: `new Date(s).toLocaleString()` (`team-page.tsx:19`) | staff-read routes, staff contract, team page |
| QA-311 | yes: "changed on ${dayOf(…)}", the UTC YYYY-MM-DD (`engine/runtime/readiness.ts:207`) | readiness.ts, check_c76_readiness.ts |
| QA-873 | yes: History shows a collapsed window, no "cancelled" (`banner-page.tsx:66-70`) | banner page, banner contract |
| QA-1310 (Home's caption part, the part shard 4 left open) | yes: Home "Times in America/Toronto." beside Tasks' "Times in Toronto time." (`home/contract.ts:34`) | home contract |
| QA-1251 | yes: "Import 1 person" and the people merge note on an open-cases import (`import/contract.ts:102`) | import contract, import flow |
| QA-841 | yes: TK7 expects 23514 for "localtime" (`check_tk4_task_hosts.ts:159-164`) | the check |
| QA-1280 | yes: DW14 plants lines at now ±60 s (`check_csnt1_timeline.ts:180-181,227`) | the check |

Skipped (said here for the lanes running beside this one):
* QA-613, QA-813: open #7005 (ONE-FORMATTER) fixes them (`sales/time.ts`, `retainer-page.tsx`, `trust/party.tsx`).
* QA-889, QA-1163: open #7007 (WORDING-RUNTIME-FORMS) fixes them (`assessment-panel.tsx`, `client-words-panel.tsx`).
* QA-759: already fixed on main by 180da452a7 (bulk lane A, #7429); qa can close it on retest.
* QA-407: #7005 is named as its formatter row by lanes A and B; left to it.
* QA-330: words ("Make a new copy" vs "Generate"), not a date; #7005 also names it.
* Bulk lane C (#7425), E, F, G: none of their bodies name a row above.
Note: #7005's body names QA-922 and QA-311 only to say it leaves them out (their files were held by #6883 and #6833, both closed now); taken here.

## Done when; stop after 3 tries
* `tests/check_bulk_minor_d_dates.ts` exits 0, each line failing on main's code.
* `tests/qa/check_qa920_922_clock_words.ts` QA-922 line passes; `tests/check_c76_readiness.ts` exits 0.
* `run-suites.sh --only` on the touched areas exits 0.
* Stop after 3 tries on any one bug, then drop it and say why here.

Mutation: (filled at the end)

Docs read: none (no new library API; `Intl.DateTimeFormat` options already used in these modules)

## Explainer
What changed: (filled at the end)

Duplicate check: searched open PRs (45, bodies and files), every origin claude/ branch's qa/reviews/*.pr-body.md, BACKLOG.md and qa/BUGS.md for each ID; found #7005 and #7007 (rows skipped above), none for the rows taken.
