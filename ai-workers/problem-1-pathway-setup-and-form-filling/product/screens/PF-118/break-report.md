# Break report: PF-118 part 3 (R1.118, our console's Analytics page)

Short breaker pass (Lead 32 on #5279: a new key and a new screen). Branch `claude/inspiring-cerf-rzjdtu` at `5ca91f503e`. Breaker: Claude (QA lane), 2026-12-05.
How it was run: an isolated copy `br118` on :4496 (`isolated.sh … --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`), stopped and dropped afterwards. Port :4400 was never used. Staff were seeded as `tests/check_pf118_business_browser.ts` does, and Sample snapshot rows were inserted the same way. Probes: curl and psql for the API, and a Playwright script in the session scratchpad for the screen. Cost: US$0, live AI off, no model call.
Scope: what the brief lists (the key, the audited CSV, the screen, the Demo badge).

## Findings

**M1 Minor: "Last month" can show a month that is not last month.**
- What I did: the newest night was 2026-12-04, and the only earlier night was 2026-09-30 (no October or November rows).
- Expected: the Last month column says "No count for last month", the same as when no earlier night exists.
- Actual: `lastMonth` is `{month: "2026-09"}`. The page and the CSV fill the Last month column with September's numbers. The header does name the month ("Last month (September 2026)", CSV "Last month (2026-09)"), but the column is still presented as last month.
- Where: `api/src/platform/analytics/routes.ts:67` takes the newest night before the 1st of this month, with no check that it falls in the month before. The header is built at `web/src/modules/system/business-page.tsx:75`.

**M2 Minor: when there is no count for last month, the share row says something different from every other row.**
- What I did: deleted last month's night, then opened the page at 1024 px.
- Expected: every Last month cell says "No count for last month".
- Actual: every other row shows "No count for last month", but "Share converted" shows "No number".
- Where: `web/src/modules/system/business-page.tsx:72`. The `trials.share` branch runs before the `!a.lastMonth` check.

**Note (not a defect): a session that ends during a download leaves an audit line for a file the page throws away.**
- I made the response 1.5 s slow and cleared the session in the middle. The result: no file saved, no message shown, and one audit line written. The server did send the file (`business-page.tsx:140` drops it), so the trail records more than was received, never less. This fits "one line per delivered file".

## What held
- **The key, `system/analytics:view` (Platform Owner only, Sample):** the migration adds exactly one row, `platform-owner|system/analytics:view`.
  - These all got 403 on both GET /api/system/analytics and /export, with no numbers and no file: platform-admin, platform-support, platform-billing-ops, platform-auditor, platform-content-publisher, and a firm token.
  - No token and a garbage token got 401.
  - A session ended in the database (SESSION_MAX_AGE) got 401 on both, with no new line. So did a session aged past its limit, and a token after POST `/staff/:id/end-sessions`.
  - `rollback.sql` in one transaction removed the key and its `_prisma_migrations` row, and the Owner's read became 403. Re-applying the migration put back exactly one row.
- **The audited CSV:**
  - One download wrote exactly one `cross_tenant.access` line, with `actor ourstaff:<id>`, `firm_id` null, `detail.file = business-numbers-2026-12-04.csv`, the route and the scope.
  - Ten concurrent downloads wrote 10 lines, every one with `detail.file`.
  - The read route wrote no line.
  - No line was written for any of these: 403 (each role above), 409 "No numbers yet" (before the first night, in words), HEAD (405, `EXPORT_HEAD_REFUSED`), POST/PUT/DELETE/OPTIONS (404).
  - Failed write: a temporary trigger made the audit insert fail. The result was a 500 problem+json, no CSV body and no line ("no line, no file" holds).
  - Query params (`?file=evil%0d%0a.csv&firm=<uuid>`) were ignored. `detail.file` stayed the plain name and no `firm` filter was recorded.
  - The Accept headers json, html, png, `*/*;q=0` and empty all gave the same text/csv. Each was a real delivery with one line, which is consistent.
  - Headers: `Cache-Control: no-store`, `nosniff`, `attachment; filename="business-numbers-<night>.csv"`.
  - CSV injection: the snapshot's check constraint `plat_system_analytics_snapshot_counts` refused a planted metric `usage.=HYPERLINK(...)`. `csvCell` (`api/src/platform/audit/csv.ts`) guards `= + - @ tab CR` in any case.
  - The CSV holds counts and labels only: no email, no person, no money figure. A zero-trials month writes "No trials ended", not a divide-by-zero.
  - `noteFileSent` (`audit/access/tracker.ts`) accepts only `^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$`, and the name comes from the stored date alone.
- **The screen:**
  - No numbers yet: the words are shown and there is no Download button, even with `?tab=usage`.
  - Last month missing: the other rows say "No count for last month".
  - A 0/0 trials month shows "No trials ended", and 2 of 5 shows "40 %".
  - `?tab=junk` falls back to Business with no error.
  - Double-clicking Download gives 1 file and 1 line.
  - Revoking the session server-side and then pressing Download returns to sign-in with the "You were signed out" words.
  - Switching tabs uses replace, so Back does not step through tabs.
  - No sideways scroll at 400, 1024 and 1440 px, or at 512 px (about 200 % of 1024). At 400 px the Download button is 44 px tall.
  - There were no page errors. The keyboard path (Tab, arrows, Enter) is already covered by the row's B6 check. The End key does not move between tabs; that key is optional in the WAI-ARIA pattern, so this is not counted.
- **The Demo badge:** after the firm was marked Demo through part 1's route, `/api/system/firms` returns `demo: true` for that firm only. `firms-page.tsx:75` renders the badge only when `f.demo` is set.

## Verdict
No Blocker and no Major. Two Minor findings (M1, M2) on how the Last month column is labelled. The key, the audit line per file and the refusals all held. Fit to merge; M1 and M2 can follow.
