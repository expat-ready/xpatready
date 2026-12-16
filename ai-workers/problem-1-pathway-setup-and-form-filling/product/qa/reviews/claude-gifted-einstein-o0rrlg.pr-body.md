Title: screens: bulk Minor fixes, group D (dates, times, counts) — QA-922, QA-1365, QA-311, QA-873, QA-1310, QA-1251, QA-841, QA-1280

Shared contract (additive): `GET /api/platform/terms/acceptances` and `GET /api/platform/staff` each gain a `zone` field (the firm's zone, OfficeClockPort). No migration. Live AI off, US$0.

Touches: prototype/studio/api/src/platform/terms/routes.ts, prototype/studio/web/src/modules/platform/terms/contract.ts, prototype/studio/web/src/modules/platform/terms/acceptances-page.tsx, prototype/studio/api/src/platform/staff-read/routes.ts, prototype/studio/web/src/modules/platform/staff/contract.ts, prototype/studio/web/src/modules/platform/staff/team-page.tsx, prototype/studio/web/src/modules/platform/staff/person-panel.tsx, prototype/studio/engine/runtime/readiness.ts, prototype/studio/tests/check_c76_readiness.ts, prototype/studio/web/src/modules/system/banner-page.tsx, prototype/studio/web/src/modules/system/banner-contract.ts, prototype/studio/web/src/modules/platform/home/contract.ts, prototype/studio/tests/check_pf18h_home_browser.ts, prototype/studio/web/src/modules/platform/import/contract.ts, prototype/studio/web/src/modules/platform/import/import-flow.tsx, prototype/studio/tests/check_tk4_task_hosts.ts, prototype/studio/tests/check_csnt1_timeline.ts, prototype/studio/tests/check_bulk_minor_d_dates.ts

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

Mutation: QA-311 — take `&& dayWords(f.outOfDate.since)` out of the out-of-date words in `engine/runtime/readiness.ts` → `check_c76_readiness.ts` 89/92 (BR-9 1, r2 m5 and QA-311 fail: "changed on 2026-11-08"); put back: 92/92.

Docs read: none (no new library API; `Intl.DateTimeFormat` options already used in these modules)

## What each commit fixes, and its check
| Row | Commit | Fix | Check (fails on main, passes here) |
|---|---|---|---|
| QA-922 | c6abdaaeff | `GET /api/platform/terms/acceptances` answers the firm's zone (OfficeClockPort `zoneFor(firm, null)`); Settings › Terms writes "8 Dec 2026, 20:34" in it and "Times in Toronto time." once under the table | `check_bulk_minor_d_dates.ts` QA-922 (3 lines); qa's `tests/qa/check_qa920_922_clock_words.ts` QA-922 line now PASS |
| QA-1365 | 58d200bb63, f2d26a46ca | `GET /api/platform/staff` answers the firm's zone; Team writes Last sign-in and Works until in words in it, the zone named under the table; the invitation panel's Sent and works until too (review round 1) | QA-1365 (2 lines, the panel included) |
| QA-311 | 3b55002665 | Ready to file's out-of-date fallback words use `dayWords` (Toronto, "7 Nov 2026"), as the item's own words; the line's key still uses `dayOf` | `check_c76_readiness.ts` QA-311 and r2 m5 (BR-9 1 updated to the words) |
| QA-873 | 90b74276a2 | Banner History: a banner ended at or before its start reads "Cancelled before it started: firms never saw it. Was to start <time>" and "Cancelled by <name>, <time>" | QA-873 (3 lines); qa's `tests/qa/qa_r114_qa873.ts` (below) |
| QA-1310 (Home caption) | f497449d09 | Home's Needs you and Today cards name the zone as the Tasks card does ("Times in Toronto time.") | QA-1310 (2 lines); `check_pf18h_home_browser.ts` reads the new caption |
| QA-1251 | 42c57edb09 | an open-cases import's button reads "Import 1 case" / "Import 0 cases"; the People merge note shows only for People | QA-1251 (3 lines) |
| QA-841 | 656758bc11 | TK7 takes 22023 as the localtime row's refusal on a server without that zone (that row only) | `check_tk4_task_hosts.ts`: 23/24 on main in this container, 24/24 here; QA-841 line |
| QA-1280 | 75d62a45fb | DW14's "later" day is the day after the latest planted line (+60 s), not after the note | QA-1280 line; `check_csnt1_timeline.ts` 36/36 |

Also: 6244235b5c. Five suites (`check_pf5t_terms.ts`, `check_pf4b_session_reads.ts`, `check_pf5_signup_billing.ts`, `check_pf6r_roles_read.ts`, `check_pf19r_senders.ts`) mount the terms or staff-read controller in a module of their own with no OFFICE_CLOCK, so Nest refused to build it (`check_pf5t_terms.ts` exit 1). The controllers take OfficeClockPort when the app provides it (`platform-settings-personal.ts`), else its real adapter over `Db`.

Not fully closed, said for qa:
* QA-873's "keeps the window it was planned for": End on a scheduled banner sets its end to its start by design (the one-at-a-time exclusion constraint then frees the window), so the planned end is not stored; History now says it was cancelled and when it was to start. Keeping the planned end needs a column (a migration): question below.
* QA-1310: only the Home caption part (the part shard 4 found still open); the other five date forms on the film path stay open (several are #7005's).

## Explainer
What changed: eight Minor rows about dates, times and counts. Terms and Team wrote dates as "12/8/2026, 1:34:57 AM" in the browser's zone; they now write "8 Dec 2026, 20:34" in the firm's zone and name it. Ready to file's out-of-date line named the UTC day as 2026-11-08 beside the item's "7 Nov 2026"; it now names the Toronto day in words. Banner History says when a scheduled banner was cancelled before it ran. Home names its zone one way. An open-cases import counts cases. Two checks no longer fail by the clock or the server's zone files.
Why: STANDARDS (times in the firm's zone, one date form per screen) and EXPERIENCE (plain words); open Minor rows (the founder's ask of 16 Dec).
What could break: a check reading the old words (the three that did are updated: check_c76_readiness.ts, check_pf18h_home_browser.ts); two API answers gain `zone` (additive; every web reader of `/api/platform/staff` parses it through the same `StaffList`).

Card unchanged: api-platform and web-shell cards: no entry point, table or invariant changes (two additive answer fields); `api/src/MODULE.cases.md` is 41 lines on main already (module-cards.py's one FAIL, not touched here).

## Checks and results
All on this cloud lane's own copies (never :4400), live AI off, 16 Dec.
* `run-suites.sh --only`, exit 0 (the changed `web/src` and API files make `--changed` select ALL, so the suites of the touched pages and controllers were picked by their usage lines; the PR's GitHub check runs the rest):
  * On 688922d9e2 (after round 1): check_bulk_minor_d_dates 15/15, check_pf5t_terms 42/42, check_pf4b_session_reads 57/57, check_pf5_signup_billing 107/107, check_pf6r_roles_read 17/17, check_pf19r_senders 27/27, check_pf6_staff_browser 93/93, check_pf114_banner_browser 24/24.
  * On 4a98239d1d (round 1's head; files unchanged since for these): check_c76_readiness 92/92, check_csnt1_timeline 36/36, check_tk4_task_hosts 24/24, check_pf114_banner 32/32, check_pf114_banner_web 13/13, check_pf10s_import_browser 21/21, check_ir9_plain_words 21/21, check_fo3st2_availability_browser 53/53, check_fo3st3_types_browser 56/56, check_pf18h_home_browser 25/25, check_pf5t_terms_browser 35/35. On that head check_pf5t_terms.ts failed (the OFFICE_CLOCK point above); fixed in 6244235b5c.
* Fail before: `check_bulk_minor_d_dates.ts` 0/15 on origin/main (the reviewer's run); `check_tk4_task_hosts.ts` 23/24 on main's check here.
* qa's own checks: `tests/qa/qa_r114_qa873.ts` 1/1 on an isolated copy (:4445, stopped); `tests/qa/check_qa920_922_clock_words.ts` QA-922 line PASS.
* `npm run typecheck`: no new type errors (api 15 known, web 0). eslint on the changed files: exit 0. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = 413.
* Walk: the reviewer walked Team, Invited and the invitation panel, Settings › Terms, Home and console › Banner History at 1440 and 1024 px in an Asia/Kolkata browser (axe 0, no sideways scroll); round 2 re-walks the panel.

## Review
* Round 1 (4a98239d1d): Changes; 1 Important, 2 Nit, 2 Pre-existing (`screens/LANE-D-BULK-MINOR/review.md`).
  * Important 1 (the invitation panel `person-panel.tsx:134` still `toLocaleString()`): fixed in f2d26a46ca; QA-1365's check now reads the panel too (fails on 4a98239d1d).
  * Nit 2 (Etc/UTC read "UTC time" in the three copied zone-name rules): fixed in f2d26a46ca. The copies stay for #7005 (ONE-FORMATTER) to merge into its one formatter.
  * Nit 3 (`endedAt <= startAt` vs the server's start): fixed to `<` in f2d26a46ca, with a check line for the equal case.
  * Pre-existing 4 (`terms/terms-gate.tsx:109` published date `toLocaleDateString()`), 5 (`notifications/contract.ts:58` "Times in America/Toronto", QA-1310's other screens): left; recommendation: qa logs 4 with QA-922's kind; 5 is in QA-1310's open part.
* Round 2 (271e2c4815, the diff since 4a98239d1d): **Approve**; 0 Important, 1 Nit (`qa/reviews/claude-gifted-einstein-o0rrlg.review.md`). Re-walked the invitation panel: "Sent 16 Dec 2026, 12:47 · works until 19 Dec 2026, 12:47 (Toronto time)"; axe 0 on Team at 1440 and 1024 px. Journey score 9/10.
  * Nit 6 (the OFFICE_CLOCK fallback in the two controllers exists only for the five suites that mount them alone): kept; the fallback runs the same adapter on the same `Db`, and changing five suites' modules instead is a larger diff. Said here for the Lead.

## Questions
* For the tech lead: QA-873's planned end. Recommendation: a nullable `planned_end_at` on `plat_banner`, written by End on a scheduled banner, shown in History; a small migration, so its own row, not this bulk PR.

Duplicate check: searched open PRs (45, bodies and files), every origin claude/ branch's qa/reviews/*.pr-body.md, BACKLOG.md and qa/BUGS.md for each ID; found #7005 and #7007 (rows skipped above), none for the rows taken.
