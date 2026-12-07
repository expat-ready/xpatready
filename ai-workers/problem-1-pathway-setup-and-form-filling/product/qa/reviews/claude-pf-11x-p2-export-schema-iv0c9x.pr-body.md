runtime: PF-11x-p2 — the firm's full download holds every firm table or a stated reason, plus form, scan and receipt files

**PF-11x-p2 (Lead 44 via the founder desk; A601; R1.22 "Owner downloads full data"), runtime lane.** The firm's full data download (PF-11) now holds every table that carries a firm (a model with `firmId`, 188 across every schema file): 176 as CSV sections, 12 left out, each with its reason in code. Filled forms, validated copies, signed scans and fee receipts now come with their bytes. No migration, no schema change, no new permission. Shared contract touched: `FirmExportPort`'s package writer passes each file's sha256 to its reader (`package.ts`, additive). Live AI off, US$0.

## Explainer
What changed: an Owner's "download all firm data" zip used to hold the platform's core tables, the front office, client money and the case side's main tables. The rest of the firm's data was missing: subscription, automations, custom fields, tasks, mailboxes and emails, data imports, legal holds, support tickets, the audit trail, review rounds, links sent to clients. Files kept on the server's disk (filled forms, signed scans, fee receipts) were listed but not included. Now every firm table is either in the zip or named with why it is not. Those files are included once their bytes still match the fingerprint (sha256) on their record.
Why: A601 (Lead 43, the founder's night order): R1.22's full data = every firm table or a stated reason, plus form, scan and receipt files.
What could break: (1) a bigger zip: the audit trail and email rows add size, and the 25 MB cap (PACKAGE_CAP) still applies, with "too large for one download" as before. (2) A disk file whose bytes changed after it was recorded is listed as missing in README.txt and is not included. This is on purpose. (3) Two tables stay out because the app cannot read them by design. See Questions.

## What and why
* `api/src/platform/firm-export/platform-sections.ts`: `PLATFORM_TABLES` (now exported) adds 45 platform firm tables. `PLATFORM_LEFT_OUT` names 6 tables, each with its reason: a client's portal password record (a secret); the daily send counter, the providers' webhook receipts and the module events (plumbing); and the data-request register and support-access sessions, which `xr_app` cannot read (REVOKE in pf21b and aud3b). Held back on top of the secret-name rule: `idempotency_key` (notifications) and `sync_cursor` (mailboxes). The module's README words are updated.
* `api/src/case-export/firm-sections.ts`: adds review rounds, their filings, forms and checks, review findings, filing reviews, Ready to file passes, links sent to people (`send_key` held back; token and code hashes dropped by name). Left out: `PersonLinkSession` (a sign-in session) and `DemoMessage`, the stand-in inbox copy of each link and code email, whose body holds the live link token and one-time code (review I1). `CASE_AREA_FILES` gains `review` and `links`. New `diskFiles()`: a filled form or validated copy (path from the repository root, as `fill-case.ts` reads it) a validated copy only under its own case's folder (review N1), and a signed scan or fee receipt (path inside this workspace's files, listed only when it lies under its own case's folder) become `disk:<absolute path>` files named `<kind>-<row id>.<ext>`.
* `api/src/platform/firm-export/disk-file.ts` (new): `readDiskFile` returns a file's bytes only when its real path (symlinks resolved) is inside the working files (`VAR_ROOT`) and the bytes match the row's sha256. Otherwise it returns null, and the package names the file missing.
* `package.ts`: the file reader gets `(key, sha256)`. `service.ts`: a `disk:` key goes to `readDiskFile` (`ExportDeps.disk` overrides it for tests). Any other key goes to the file store as before.
* `api/src/front-office/export/sections.ts`: `FO_LEFT_OUT` becomes a list of reasons, not bare names (the all-schema check reads them). `tests/check_pf11_firm_export.ts` reads its keys and now uses a quote-aware CSV reader: the audit trail's JSON cells hold commas and line breaks, which split the old comma split.
* Module cards: `platform/MODULE.rows/PF-11x-p2.md` and `MODULE.cases.rows/PF-11x-p2.md` (frozen lines untouched).

## Plan
1. Duplicate check (below). 2. List every firm table and place each one (done). 3. Disk files with confinement and a sha256 check (done). 4. The all-schema check with pass and fail lines, plus the mutation (done). 5. Opus reviewer on the exact head.

## Done when; stop after 3 tries on any step
* **PF-11x-p2 pass:** the export check lists every firm table. `tests/check_pf11x_p2_export_schema.ts` prints all 188 firm tables of every `prisma/schema/*.prisma` file, each with its `<module>/<section>.csv` or `left out: <reason>`. Check "PF-11x-p2 pass: every firm table (188, every schema file) is exported or left out with its reason".
* **PF-11x-p2 fail:** a firm table that is neither exported nor left out with a non-empty reason is named unplaced (the check's own mutation lines: PlatTask taken out; an empty reason). A table both exported and left out, or exported twice, fails.
* **Secret fail (review I1):** a seeded link email holding a live token and code: neither string is anywhere in firm A's zip (check "PF-11x-p2 fail (review I1) …"; mutation: DemoMessage put back in CASE_TABLES -> that line fails, 15 passed, 1 failed).
* **Files pass:** firm A's signed scan, fee receipt, filled form and validated copy are in its zip with their bytes. **Files fail:** a scan with changed bytes is named missing; a path in another case's folder or outside the working files is never read; firm B's rows and scan never reach firm A's zip.

Mutation: platform-sections.ts `["tasks", "Tasks", "PlatTask"]` removed from PLATFORM_TABLES -> check_pf11x_p2_export_schema.ts fails ("every firm table … exported or left out" names PlatTask; 13 passed, 1 failed, exit 1)

## Checks and results (on bea07bb7a3)
* `tests/check_pf11x_p2_export_schema.ts`: 16 passed, 0 failed, exit 0 (scratch database on :54329, the app's PgFirmExport with all four exporters).
* `tests/check_pf11x_case_firm_export.ts`: 18 passed, 0 failed, exit 0. `tests/check_pf11_firm_export.ts`: 82 passed, 0 failed, exit 0. On main it is 82/82 too: its DW6 line failed here only through the comma split, fixed above.
* `run-suites.sh --changed origin/main..HEAD` selects ALL (shared files). Per `/next` §4, only the suites of the touched files were run here; pr-suites runs the rest.
* `tsc -p api/tsconfig.check.json`: no error in any changed file (24 existing lines in unrelated tests, as on main).
* `node product/tools/graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 at base 413 (no rise). `module-cards.py pr`: exit 0.
* Walk: none by screens. This row changes no screen: the Owner's Data download page lists requests as before, and only the zip's contents grow.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PF-11x, "every firm table", disk files, signed scan export), the open PRs (none touch the export at 07 Dec, as the Lead's 06:49 IST check said), main's code (`firm-export/`, `case-export/`, `*_LEFT_OUT`) and qa/BUGS.md; none. Note: row PF-11x-p2 is not in main's BACKLOG.md yet (`task-spec.py PF-11x-p2`: no row), so it was built from the Lead's brief and A601.
Docs read: none (no new library API; node:fs/promises `realpath` and `readFile` are standard library)
Card unchanged: no; row files added beside the platform and cases cards.

Reviewer: round 1 on 5c3aa5c7fb, the Opus reviewer **Changes 5c3aa5c7fb47d046acdc56c7503cf990f249478e**: 1 Important, 1 Nit, 1 Pre-existing.
* I1 (a link email's stand-in copy carries the live link token and code): fixed in bea07bb7a3. DemoMessage is left out with its reason, and a fail test seeds one.
* N1 (a validated copy not held to its case folder): fixed in bea07bb7a3, with a fail test. A filled form lives in `VAR("demo")/outputs` (`fill.ts:85`), not a case folder, so for forms the guard stays the working-files root plus the sha256 match.
* P1 (with `STUDIO_VAR` outside the repository, a form's stored path stays absolute: `fill-case.ts:422`, `:569`): pre-existing. Such forms are named missing in the README. Follow-up row recommended: `relative(ROOT, r.out)`.
Round 2 (diff only, 5c3aa5c7fb..bea07bb7a3): 0 new findings. I1 is fixed at its root cause and N1 for validated copies; P1 stays pre-existing. The reviewer's own run at f7c068637d: 16/16. No breaker: no new screen and no permission change.

Reviewer: Approve bea07bb7a3f4044a127224ff30f067f4bbc41ee0
(Staged for the Lead to check and post, P-911. Every commit after bea07bb7a3 is records only: this PR body file.)

## Status (P-557, in case this lane stops)
Done: the code, the tests and the round-1 fixes (bea07bb7a3); round 2 approved; the Approve line staged above. Next: the qa PR opener opens the PR from this file, and the Lead posts the Approve line and labels it. The lane answers any comment or red check on the PR.

On the demo: on :4400, sign in as an Owner, open /platform/your-data/export (Data downloads) and ask for one. The zip now has `platform/audit-trail.csv`, `platform/tasks.csv`, `platform/emails.csv`, `case-side/review-rounds.csv` and the like. A case with a filled form or a signed scan has `case-side/files/form-<id>.pdf` or `signed-scan-<id>.pdf`.
Cost: US$0.

## Questions (also as 'Question for the tech lead' PR comments)
1. **Two tables the app cannot read:** `plat_data_request` (personal data requests about the firm's people) and `plat_support_session` (our staff's support access to the firm) are closed to `xr_app` on purpose, so the firm's download names them as left out. Recommendation: a follow-up row adding a read-only definer for each, firm-scoped, so the firm sees its own requests and who from support entered. That is a permission change: it needs the breaker and the founder's yes.
2. **The row:** PF-11x-p2 is not in main's BACKLOG.md yet. Please add it in a records PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotk8Ybr9FcLAm3A89i
