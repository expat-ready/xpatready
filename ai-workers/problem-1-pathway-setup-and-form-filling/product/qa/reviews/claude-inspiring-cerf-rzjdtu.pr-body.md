migration: one new key seed (`20261206050000_shared__pf118_analytics_view`, additive: `system/analytics:view` on the Platform Owner, with its rollback). Shared contract changed: `ports/audit.ts` (one optional `file` in the firm-less `cross_tenant.access` line's detail, a plain file name).

**What and why.** PF-118 part 3 (R1.118, platform analytics), Lead 32's brief of 6 Dec. Parts 1 (#4954, the Demo firm marker) and 2 (#5200, the nightly snapshot, usage events, Internal plan) are merged; qa #5264 found only part 3 missing. This builds it exactly as the BACKLOG row's Part 3 says: our console's two tabs, **Business** and **Usage** (SA-9-26); the **audited CSV** (SA-9-17); the key (SA9-X4 Pending: the Platform Owner only, Sample, Lead 16's ruling on #4500); the **Demo badge** on our firms list (SA-2-40).

Completes: R1.118

**Change.**
* `api/src/platform/analytics/routes.ts` (new): `GET /api/system/analytics` (`system/analytics:view`; `@NoFirmData`: counts only from the snapshot) answers the newest good night ("this month", month to date, with its "numbers as of"), the month before's last night ("last month", the whole month) and the newest night's Usage rows ranked (most firms first, ties by name). Fixed in code, no query read (SA-9-24); read only from `plat_system_analytics_snapshot`. Before the first night: `asOf: null`. `GET /api/system/analytics/export`: the same numbers and the Usage table as one CSV, counts only (the audit trail's one CSV writer, `audit/csv.ts`: quoting and formula guard), named `business-numbers-<night>.csv`; before the first night 409 in words; HEAD 405 (it would log a download nobody got).
* **Audit (SA-9-17: who, when, which file):** the export route is `@ReadsAcrossFirms("the Business numbers CSV, counts across firms only")`, so the access interceptor writes one `cross_tenant.access` line on the platform's own trail before the file is sent (no line, no file). The line holds our staff's own word (`ourstaff:<id>`, OUR_STAFF), the time, the route, the scope and **the file's name** (`detail.file`). The service notes the name with `noteFileSent` (`audit/access/tracker.ts`, beside `noteFirmsRead`) and `lines.ts` adds it. The firm-less entry's strict schema (`ports/audit.ts`, Lead 15's ruling: scope, method, route and declared filters only) refused the new key, failing closed with a 500 and no file. So it gains one optional `file`: a plain file name (letters, digits, dot, hyphen, underscore; 120 at most), never a person or a firm. Question 2 below.
* The CSV uses the page's words (plain names, review N1) and has a "Share of trials converted" row, worked out the same way as on the page.
* `features/platform-analytics.ts`: registers the controller and `BusinessNumbers`.
* Migration `20261206050000_shared__pf118_analytics_view` + `rollback.sql`: `system/analytics:view` on `platform-owner` only, in PF-8b F7's one DO shape (as part 1's key).
* `web/src/modules/system/business-page.tsx` (replaces the placeholder): heading "Analytics", "Numbers as of …" (a `<time>`), tabs Business / Usage (`?tab=usage`, arrow keys, roving tabindex), Download CSV (fetch with our token, blob, saved; a status line says it is recorded in the audit trail). Business: five tables, one per requirement (SA-9-1 firms by status; SA-9-4 new and cancelled; SA-9-5a trial conversion with the share worked out on the page, never stored; SA-9-7 monthly active users; SA-9-9 module counts), columns "This month (<month>, to date)" and "Last month (<month>)". Usage: Rank, Feature, Firms in the last 30 days. Without the key: the console's no-key words, and the API's 403 words if it refuses. No money figure, no person anywhere (SA-9-25).
* `firms-page.tsx` + `contract.ts`: a **Demo** badge (words, not colour alone) beside a firm marked Demo (part 1's `demo` field, already in the API's answer). There is no firm page on main (PF-17's console list only, Lead 26 Q3), so the badge is on the list; the firm page gets it when that page is built.
* Tests: `tests/check_pf118_business_browser.ts` (new), `tests/journeys/j_118.ts` (new); `check_pf4s_system_signin.ts` (the new key in its Appendix A list); `check_console_routes_browser.ts` (`/system/analytics` is now a built page).
* `api/src/platform/MODULE.rows/PF-118.md`: part 3's entry points and tests added to its existing lines (the file already has the 6-line maximum).

**Done when** (each with its test):
1. A holder sees Business with this month, last month and "numbers as of", and Usage ranked; the CSV downloads with counts only and writes one audit line; a staff member without the key gets 403 on the read and the CSV; keyboard only; axe-core clean at 1024 and 1440 → `tests/check_pf118_business_browser.ts`: **18/18 exit 0** (B0 no numbers before the first night and 409 on the CSV; B1 Business; B2 Usage ranked; B3 CSV + exactly one audit line per download, API and browser; B4 Admin 403 on both and no line, no menu link, no-key words; a firm token refused; B5 Demo badge on the marked firm only; B6 keyboard, axe 0 on both tabs at 1024 and 1440, no sideways scroll).
2. Lead 32: a journey j_118 walks the Business page as our Platform Owner (numbers shown with "as of", Usage table, CSV downloads and its audit line shows, a non-holder refused in words) and passes twice on fresh isolated copies → `tests/journeys/j_118.ts`: **16/16 exit 0, twice**, each on a fresh copy (sign-in card → menu → no numbers yet → a night → all 14 numbers equal the snapshot, "Numbers as of" equals its time → Usage ranked → Download CSV, counts only, one audit line naming the Owner → reload, Back, keyboard, axe at 1024/1440 → Admin, Support and Billing operations each refused in words with 403 and no line → Integrations (R1.119) next).
3. pr-suites and ci green (on GitHub, once ready).

Stop after 3 tries on any one step, then ask the tech lead.

**Mutation** (each on the branch, each reverted, then 18/18 again): `noteFileSent` not called → B3 FAIL (the audit line names no file); Usage ranked least first → B2 FAIL; the CSV on `system/integration:view` (a key the Admin holds) → B4 FAIL. (An empty key list on the CSV is refused at start-up, so that mutation cannot run.)

**Checks run here** (on b1586ab40; after review round 1 on 099a69619f, as marked):
* `run-suites.sh --changed` selects ALL (a migration is shared), so per /next §4 I ran the touched files' suites: `check_pf118_business_browser` 18/18 (and on 099a69619f); `j_118` 16/16 twice (and twice again on 099a69619f, fresh copies); for the audit change, on 099a69619f: `check_aud3_access` 68/0, `check_aud3c_platform_line` 16/0, `check_pf0a_audit_port` 24/0, `check_aud1b_adapter` 44/0; `check_pf4s_system_signin` 104/104; `check_pf118_snapshot` 45/0; `check_pf118_demo_marker` 26/0; `check_console_routes_browser` 11/11; `check_pf17_console_browser` 31/32 on the first run (B2b, the stubbed reload of the failed-jobs note: a timing race in that check's own route stub, no code of this PR on that path) and **32/32** on the re-run. All exit 0 but that one run.
* `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` exit 0 (413 = base); eslint clean on every changed file.
* `module-cards.py pr`: FAIL only on `api/src/MODULE.cases.md` (41 lines, over 40), the same on main 7312709e44; not this PR's file.

**Explainer.** Our own staff's console gets an Analytics page. It shows last night's platform counts for this month and last month, with the time they were counted, and a table of which features firms used. One button downloads the same counts as a spreadsheet file, and each download is written to the audit trail. Only the Platform Owner can see it for now.

**Review.** Round 1 on b1586ab40: Changes (I1: the line named no file; N1: the CSV used codes and had no share row; N2: codes in the Demo tooltip). All three fixed in 099a69619f. Round 2: see the comments file.

**Plan.** (1) Duplicate check. (2) Key seed, read + CSV route, page, badge. (3) Browser check and j_118, twice on fresh copies. (4) Touched suites. (5) Reviewer on the exact head; fixes. (6) Mutation. (7) Push with this body; the qa PR opener App opens the PR. The lane does not mark it ready, label or merge it (P-911).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md for PF-118 / R1.118 / "Business page" / analytics CSV (only PF-118's own row), open PRs (none with PF-118 or touching business-page.tsx, firms-page.tsx, analytics/), main's code (business-page.tsx was a placeholder; no `/api/system/analytics` route; no `system/analytics:view` seed) and qa/BUGS.md (nothing for R1.118 part 3); none.

Docs read: none (no new library API: NestJS `StreamableFile` and `@Header`, and Playwright's `waitForEvent("download")` and `suggestedFilename`, are already used in this codebase the same way).

Card unchanged: web-shell's card (web/src/MODULE.md) lists no per-page entry points; api-platform's rows file PF-118.md carries part 3's lines.

**Breaker:** not run. Lead 32: "Breaker not needed unless a key changes." This PR adds a key, so I am flagging it: the new key is held by one role, the console's no-key path is the one every page uses, and the browser check proves the refusal for the Admin (and j_118 for Admin, Support and Billing operations). Question 1 below.

**Questions**
1. Question for the tech lead: this PR seeds a new key (`system/analytics:view`, Owner only, Sample). Does that count as "a key changes" for the breaker? Recommendation: no breaker. The key is new and least-privilege, and the refusals are tested for three other roles and a firm token. If you want one, I run it before the label.
2. Question for the tech lead: SA-9-17's "which file" needed one optional `file` in the firm-less `cross_tenant.access` line's strict detail (`ports/audit.ts`). That extends Lead 15's ruling (scope, method, route and declared filters only) by one field: a plain file name, never a person or a firm. Recommendation: accept, because the reviewer showed that matching the line's time to the run table is ambiguous during the 03:17 job. If you decline, I revert those three lines and the line names who, when, route and scope only.

On the demo: http://localhost:4400/system → sign in as our Platform Owner (ops.sample@expatready.example.com) → Analytics. Before the first night (03:17 Toronto) it says "No numbers yet". After a night: Business, then Usage, then Download CSV. Firms shows the Demo badge on a firm marked Demo.
Cost: US$0 (live AI off, no model call). Context share: medium.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSC55SK3J9FbeoQt7e
