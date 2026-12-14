Title: runtime: ONE-FORMATTER — staff dates and times through one formatter, in the firm's zone (QA-613, date part of QA-813)

Desk 5's plan for the Lead (14 Dec). The plan's other bugs are left out because their files are held by open PRs: QA-922, QA-311, QA-330 and QA-1129 (see Questions). QA-881 (which day money belongs to) stays out, as the plan says. No migration; no shared contract changed (`contracts/` untouched). US$0.

## Explainer
What changed: front-office and money screens used to write dates and times each in their own way, in the **browser's** time zone. A lead that arrived at 22:30 on 1 Dec in Toronto read "Dec 2, 2026, 12:30 p.m." to a colleague whose laptop was set to Tokyo. The retainer page wrote "Sent Dec 2, 2026, 6:46 a.m." next to the bell's "01:46, Times in America/Toronto" (QA-613). The trust ledger wrote "Dec 1, 2026" beside the statement's "1 Dec 2026" (QA-813).
Now one formatter, `web/src/lib/format.ts`, writes every one of these dates as "1 Dec 2026" and every date with a time as "1 Dec 2026, 22:30". The zone is always named: staff screens pass the **firm's** zone, and money days stay the UTC day they were stored as. A new route, `GET /api/platform/clock`, gives any signed-in staff member the firm's zone (`{ zone }`, from OfficeClockPort's `zoneFor(firm, null)`). `useFirmZone()` (`web/src/lib/firm-zone.ts`) reads it once per session.
Why: STANDARDS (times in the firm's zone; one date format per screen). The server's rules already use the firm's zone, so the screens now show the same day the rules act on.
What could break: the times in these places now read "2 Dec 2026, 06:46" (24-hour) instead of "Dec 2, 2026, 6:46 a.m.", and September is "Sep". Any check reading the old text would fail; the four that did are updated (see Checks). While the zone loads (one call per session), a time reads "…" rather than one in the wrong zone. If the clock route cannot be read, the screen falls back to the browser's zone, as before this PR, and does not yet say so (review r2 N2, a follow-up).

## Plan (as built)
1. API: `FirmClockController` (`api/src/platform/settings/offices/routes.ts`, `@AnyStaff`), registered in `features/platform-settings-personal.ts`.
2. Web: `lib/format.ts` (`dateWords`, `dateTimeWords`, pure) and `lib/firm-zone.ts` (`useFirmZone`).
3. QA-613: `sales/time.ts` `arrivedLabel(iso, zone)`; 8 of its 9 callers pass the firm's zone. These are the lead page, Owner history, Pipeline list, prospect page, Identity check panel, Conflict panel and its confirm page, and the export menu. The retainer pages also pass it (retainer page, declined notice, templates list, firm signing card).
4. QA-813 (date part): the trust ledger (`trust/party.tsx`) and Send statement (`statements/send-statement.tsx`) both call `dateWords(iso, "UTC")`, so both read "1 Dec 2026".
5. Not moved: the Leads list (`sales/leads-page.tsx`) is held by open PR #6796. It calls `arrivedLabel(iso)` without a zone, which keeps today's browser-zone text until it can pass the firm's (a comment in `time.ts` says so). The 400 px Balance column and the word breaks of QA-813 are its layout part, not this plan's dates; QA-813 stays open for them.

## Done when; stop after 3 tries
* `tsx --tsconfig studio/web/tsconfig.json studio/tests/check_one_formatter.ts` exits 0. Its lines: the formatter near midnight (F1-F4); `arrivedLabel` follows the zone it is given and writes nothing while the zone loads (A1-A2); the 14 moved files keep no formatter of their own, the ledger and the statement make the same call, and every moved front-office screen reads `useFirmZone` (G1-G3).
* `zsh studio/tools/isolated.sh runtime_onefmt 4583 start PLATFORM_IDENTITY=local && tsx studio/tests/check_one_formatter_browser.ts 4583 xr_studio_runtime_onefmt` exits 0. Its lines:
  * R1: a Read-only person (no settings key) gets the firm's zone from the route; no session gets 401.
  * L1 (QA-613): in a browser set to Asia/Tokyo, the lead page's Arrived reads "1 Dec 2026, 22:30" (Toronto), not the browser's 2 Dec. Also axe-core 0 serious at 1440 and 375 px, and no sideways scroll at 375.
  * Z1: after the firm moves to Asia/Kolkata, the same lead reads "2 Dec 2026, 09:00", and the route follows.
* Tries used: 2 (round 1's review found four checks on the old text and "Sept"; fixed in 38683b56af).

Mutation: web/src/modules + api/src/platform/settings + api/src/features at origin/main (lib/format.ts kept) -> check_one_formatter.ts 6 passed 6 failed (A1, A2, G1, G2, G3) and check_one_formatter_browser.ts 3/9 (R1 404 "Cannot GET /api/platform/clock"; L1 and Z1 read "Dec 2, 2026, 12:30 p.m.", the browser's zone, which is QA-613 itself) FAILS

## Checks and results
* `check_one_formatter.ts`: **15 passed, 0 failed** (exit 0; 12 in round 1, then F5 "Sep" pass/fail and G4 added after review r1).
* `check_one_formatter_browser.ts` on an isolated copy: **9/9** (exit 0).
* Mutation (above): main's code fails both checks.
* `run-suites.sh --changed origin/main..HEAD` selects ALL (a feature file and `web/src/lib` are shared), so I ran the suites that read these screens' dates by their usage lines (`run-suites.sh --only`).
  * On 38683b56af (the head; exit 0): check_one_formatter 15/0, check_one_formatter_browser 9/9, check_fo5sd_declined_browser 20/20, check_fo6ds_r154_browser 43/43, check_pf26s_export_browser 66/66, check_fo7s5_statements_browser 30/30, check_fo13s_identity_browser 36/36; journey j_110 (`walk.mjs j_110`) 14 passed, 0 failed.
  * On fed0939797 (round 1, unchanged files since): check_fo13s_conflict_browser 41/41, check_fo4as_assign_browser 27/27, check_fo4p2b_prospect_activity_browser 30/30, check_fo5_retainers 248/0, check_fo5s3_end_panels_browser 23/23, check_fo5s_retainer_screens_browser 66/66, check_fo6ds_send_browser 51/51, check_fo7s3b_tomove_browser 32/32, check_fo7s3r_trust_request_list_browser 20/20, check_pf18a_offices 87/0.
  * The round-1 run failed fo5sd (3) and r154 (1) on the old en-CA text; the reviewer also named pf26s and j_110 (I1). All four now build their expected text with the one formatter.
  * The rest of ALL is the PR's GitHub check, and `/run full` once per head (staged for the Lead).
* `npm run typecheck`: PASS, no new type errors (api 15 known, web 0). eslint on the changed files: exit 0.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = base 413.
* `module-cards.py pr`: the platform card's row file `api/src/platform/MODULE.rows/ONE-FORMATTER.md` names the route and both checks. The tool's one FAIL is pre-existing on main: `api/src/MODULE.cases.md` is 41 lines on origin/main, and this PR does not touch it.

Duplicate check: searched BACKLOG.md (FIRM-ZONE is this plan's QA-613 part: same `sales/time.ts`, hook and retainer pages; this PR builds it at Desk 5's ask, except the Leads list), history/BACKLOG-done-*.md, open PRs (#6932 MINOR-BATCH-S4 leaves QA-613 open; #6879 SA5-CASE-FIELDS formats server message dates, not these screens; #6883 holds `acceptances-page.tsx`, `out-of-date.tsx` and `readiness.tsx`; #6833 holds `engine/runtime/readiness.ts`), qa/BUGS.md (QA-613, QA-813, QA-922, QA-311, QA-330, QA-1129); found FIRM-ZONE, taken here by the plan
Docs read: none (no new library API: Intl.DateTimeFormat and @tanstack/react-query's useQuery as already used in this app)
Card unchanged: the platform card's own lines are frozen; its row file MODULE.rows/ONE-FORMATTER.md carries the new entry point and tests

On the demo: at :4400, sign in as the Case Officer, open Sales › Leads › any lead. "Arrived" reads like "1 Dec 2026, 22:30", in the Sample firm's Toronto time, whatever your computer's zone. A retainer page's "Sent …" and Money › a client's trust ledger read the same way.
Cost: US$0. Context share: medium.

## Review
* **Round 1** (screen-reviewer, `qa/reviews/one-formatter-review-r1.md`): **Changes fed093979771cef2fb24708320b36685b09431c5**. 2 Important, 3 Nit. All five answered in 38683b56af:
  * I1 (four checks still read the old en-CA text): fixed; all four re-run green.
  * I2 ("Sept" from en-GB): fixed; the formatter has its own month table, and F5 tests it.
  * N1: fixed by guard line G4.
  * N2: fixed; "…" while the zone loads, and the browser's zone only if the clock route fails.
  * N3 (unreadable date): fixed; it reads "".
* **Round 2** (diff only, `qa/reviews/one-formatter-review-r2.md`): **Approve 38683b56af37daded4928fa218c752f46c139cb0**. 0 Important, 2 Nit.
  * Journey score 8.5/10 (round 1). The reviewer re-ran the unit check (15/0, under both tsconfigs) and the browser check (9/9).
* **Round 2's Nits**: not fixed here, because a code push would need a third round (`Lead allows round 3:`). Proposed for the follow-up PR in Questions:
  * (N1) G4's `startsWith("iso")` / `startsWith("d:")` exemptions let `arrivedLabel(isoArrived)` pass without a zone. Drop both clauses (the `day` helpers' own definitions are `const day = (iso…`, which can be matched by the `const` instead).
  * (N2) When the clock route cannot be read, the browser-zone fallback is not named on screen. Say "(your computer's time)", or keep "…" with a title saying why.
* After 38683b56af this branch adds only this body and the review files (no code).

## Questions
1. **QA-922, QA-311, QA-330 and QA-1129 are not in this PR, because each one's file is held by an open PR.**
   * QA-922: `acceptances-page.tsx` is in #6883.
   * QA-311 and QA-330: `dayOf` lives in `engine/runtime/readiness.ts`, which is in #6833.
   * QA-1129: the case page, `case-overview.tsx` and `cases.tsx`, is in #6883 and #6885.

   Recommendation: a follow-up PR on this formatter once those merge. It also takes round 2's two Nits (G4's exemptions; naming the browser-zone fallback). For QA-311/330, `dayOf` should call `dayWords` (Toronto, "8 Nov 2026"), and the action should take one name. For QA-922, `dateTimeWords(acceptedAt, zone)`. For QA-1129, a phone formatter added to `lib/format.ts`.
2. **The Leads list** (`leads-page.tsx`, #6796) still shows the browser's zone until it passes `useFirmZone()`. That is a one-line follow-up after #6796. Recommendation: the same follow-up PR.
3. **Which zone: the firm's, or the reader's office?** This PR uses the firm's zone, as QA-613 and FIRM-ZONE ask. The bell and Needs you use the reader's office zone, else the firm's (BR-7). For a firm with one office the two are the same. Recommendation: keep the firm's zone for records (leads, retainers, checks), and the reader's office zone for personal lists. One line for the Lead to confirm.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKow5YuXWA58GPMXALvf
