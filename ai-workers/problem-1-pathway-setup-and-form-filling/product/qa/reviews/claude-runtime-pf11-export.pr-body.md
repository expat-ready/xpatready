**Migration:** `prisma/migrations/20261202110000_shared__pf11_firm_export`. It holds one enum; the table `platform_firm_export` with PF-12's forced policy and firm-first gate; one CHECK; the `agent/firm-data-export:list` catalogue row and its OWNER and ADMIN role rows. It was re-stamped on 2 Dec after main's newest migration (20261202103000, `audit__aud1c_hash_chain`), with its area named as `migration-slots.py check` requires; the SQL is byte for byte the same. It has its own merge-queue scope `mig-platform-firm-export` in `.mergify.yml` (written by `migration-slots.py mergify --write`). **Ready for Lead read** (P-423: schema, migration, permission rows, `.mergify.yml`) before the label. Lead B's first read: OK at 5efc94a (comment 7124052587).

**Taken over 2 Dec by the R1.22 runtime lane** (founder go 2 Dec, A562 ladder row 21; Lead 19's brief). Of the three R1.22 drafts (#3411, #3650 and #3686), this one is closest to done: its code had a reviewer Approve on `b7c02e5` and is unchanged since then, and #3650 and #3686 are stacked on it. **Merged, not rebased:** the brief asked for a rebase, but a rebase needs a force-push, which AGENTS.md rule 1 forbids. Main was merged at `8ec5c5f`. The only conflict was `tests/check_pf3_platform_schema.ts`'s `ADDED_BY_LATER_ROWS`: main added PF-22a's `agent/custom-field:` and this PR adds `agent/firm-data-export:list`, and both are kept. The migration was re-stamped from `20261125150100` to `20261202030100`, re-dated to `20261202093100` after main's newest `20261202093000`, and again to `20261202110000` after main's newest `20261202103000`; the SQL is unchanged. The `.mergify.yml` scopes were regenerated, and nothing changed in them against main except this PR's own `mig-platform-firm-export`.

**Adopted 25 Nov by the R1.22 runtime builder** (Lead 4's brief): main merged at `b8ed397` (the only conflict, `platform.prisma`'s back-relation slots, kept both), then re-stamped. The remaining parts of R1.22 and journey j_22 are in the shape comment 7153420125, waiting for the tech lead's approval. Part 1b (the round-2 Minors) is #3650, stacked on this PR.

**Explainer**
* What changed: an Owner can ask for the firm's whole data as one zip file and download it. This works in Trial, Active and Payment hold. One new table records each request, and two new permission rows say who may ask (the Owner) and who may see the list (the Owner and Admin).
* Why: a firm must be able to take its data with it when it leaves. No real firm goes live before this exists (PF-5, map row 22).
* What could break: the download could leak another firm's rows or a non-Owner could get it. Each export is checked row by row for the firm's own id, the Owner is re-checked inside the transaction, and the download link answers 404 for anyone but the requester. A big firm over 25 MB is refused for now (the question below).

Rules settled: Owner only to request (BACKLOG PF-11, AG-16-20); allowed in Trial, Active and Payment hold (SA-2-33, PF-5's guard); one audit line with counts and hash, never content (AG-16-22); the link expires after the Sample 7 days (BACKLOG PF-11, Sample); the list key for Owner and Admin (Sample, P-628).
Part 1 of R1.22 (no Completes line: #3650, #3686 and the release after closure follow).

**What and why.** Brief `design/lead-b-briefs/PF-11.md` (main), with Lead B's six corrections on #1972 (comment 6916991708) applied. This is map row 22's exit half: an Owner downloads the firm's whole data as one zip in Trial, Active and Payment hold (SA-2-33, AG-16-20, AG-16-22). The PF-5 row says no real firm goes live before this exists. Part 1 of 3: part 2 is the front office's sections, part 3 the supervised release after a locked account is closed.

**What is built**
* **The port.** `ports/firm-export.ts` (zod only) has `FirmExportPort.register(module, exporter)` and one shared `checkModuleExport`, which checks:
  * the shape and typed cells;
  * that a `minor` amount names its currency column;
  * unique section keys and file names;
  * that any `firm_id` cell belongs to this firm.

  It also has `exportRegistry`, which both adapters use, and `fakeFirmExport`. The contract is `ports/contracts/firm-export-port.contract.ts`; it runs on the fake, the registry and `PgFirmExport`.
* **The real adapter.** `PgFirmExport` runs each exporter in one `REPEATABLE READ`, `READ ONLY` transaction inside `withFirm(firmId)`.
* **The package.** `firm-export/package.ts` builds one in-memory zip (pizzip, no new library): `README.txt`, one CSV per section, and the stored files.
  * The README says "nothing is masked" and names what is not in the download yet: client files, import history, front office.
  * Text cells are formula-safe through `csvCell`; number and minor-unit cells stay numbers.
  * The size is checked before each entry is added (headers included) and again on the finished zip.
* **The platform's sections.** These are firm profile, staff, roles, licences, settings, offices, terms accepted, consents and withdrawals, message templates and versions, messages, message events, complaints and their steps. Columns come from the datamodel; columns named like a secret are dropped.
* **Routes**, all `@HoldOpen()`:
  * `POST /api/platform/firm-export` takes `{ operationId }`, needs the request key, then re-checks in the transaction that the caller is an active Owner. It answers 201, or 200 for a repeated `operationId`.
  * `GET` lists the requests; it needs the list key (Owner, Admin).
  * `GET :id/download` is for the requester only; anyone else, and any other firm, gets 404.
  * Every route answers 409 in words outside TRIAL, ACTIVE and PAYMENT_HOLD.
* **Jobs.**
  * `platform.firm_export.build` claims the row atomically. It writes only at its own attempt; a losing build deletes its own zip.
  * `platform.firm_export.expire` runs after the Sample 7 days, asks `PgLegalHolds` (`ALL_FIRM_DATA`) in the committing transaction, and deletes the zip after the commit, or keeps it while a hold covers the firm.
* **Audit.** One line each for request, ready or failed, download and expiry. Each line holds the actor, scope FIRM, row counts and the hash, never content.

**Decisions made inside the brief (P-628)**
* Effective cap 25 MB (`min(Sample 500 MB, FILE_MAX_BYTES)`): see the question.
* The export uses `boundFiles()`, not `EntitledFiles`, so a firm over its storage limit or on hold still gets its data.
* The list key is Owner and Admin (Sample).
* Expired zips are deleted (PF-Fd is on main).
* `tests/check_pf3_platform_schema.ts` gets one `ADDED_BY_LATER_ROWS` entry.

**Left open on purpose:**
* Paging of the list (PF-11s).
* The case side's client files (CS-X1).
* Custom fields (PF-22) and the Needs-you approval history (PF-20).
* PF-10a's import tables (now on main; AG-16-39), the front office (part 2) and client money.
* The round-2 Minors are in part 1b, #3650.

**Checks and results, 2 Dec at `8ec5c5f`** (`run-suites.sh --changed` selects every suite because of the shared migration, so I ran the suites of the touched files and the breaker's set; the PR's GitHub check runs the rest):
* `check_pf11_firm_export` 45/0, `check_pf3_platform_schema` 75/0, `check_pf12_walls` 110/0, `check_pf0p_ports` 127/0, `check_pf6b_permission_rules` 42/0, `check_pf5_signup_billing` 107/0, `check_pf21d_switch` 20/0, `check_pf21d_erasure` 41/0, `check_aud3_access` 67/0, `check_pf10a_import_schema` 82/0, `check_pf22a_custom_fields` 68/0 (every one exit 0).
* `migration-slots.py check origin/main..HEAD` PASS; `mergify --check` PASS (42 area scopes); `graph.mjs --check` exit 0; `count-any` 415 = base.

**Checks and results** at `0237c4e`:
* `tests/check_pf11_firm_export.ts` 45/0.
* `check-mergify-scopes.sh` PASS (309); `migration-slots.py check` PASS; `prisma validate` OK.
* On the merged head `b8ed397`: `check_pf3_platform_schema` 75/0, `check_pf12_walls` 110/0, `check_pf0p_ports` 127/0, `check_pf6b_permission_rules` 42/0, `check_pf5_signup_billing` 107/0, and the breaker's set (`check_pf21d_switch` 20/0, `check_pf21d_erasure` 31/0, `check_aud3_access` 49/0, `check_pf10a_import_schema` 82/0).
* Review rounds:
  * Round 1: Changes (e4c70a0).
  * Round 2: Approve (5efc94a).
  * Round 3, merge and re-stamp: reviewer Approve, breaker Changes, for the missing mergify scope (fixed in `fd7c3a4`).
  * Round 4, diff only, is running.

**Before and after:** nothing visible (API only; PF-11s builds the screen).

**On the demo:** an Owner can `POST /api/platform/firm-export` with an `operationId`, then download from `/api/platform/firm-export/<id>/download`.

**Cost:** US$0.

**Questions**
* **Question for the tech lead: the effective cap is 25 MB, not the Sample 500 MB** (FilesPort's `FILE_MAX_BYTES`). Recommendation: keep it for part 1 and add a row for a multipart or streaming store path before a real large firm exits.
* **Question for the tech lead:** round 4 needs your round-allowance line (comment 7153732444).

**The full run's two red lines, fixed 2 Dec (Lead 1's comment, run 46829648128):**
* **UTC day (LR-138):** the download's file name was `firm-data-<UTC day>.zip`. It is now the firm's own day in its zone, `exportFileName(zone, createdAt)` with `localDate` from `calendar/working-days.ts` and the firm's `TIME_ZONE` setting, the same as person-export's `exportFileName`. Test: "PF-11 DW4 pass (LR-138): the file name is the firm's own day" (02:30 UTC on 1 Dec is `firm-data-2026-11-30.zip` in Toronto). `utc-day-check.py origin/main`: exit 1 before, exit 0 after.
* **Flaky guard (LR-151):** the redelivery race waited 300 ms with `setTimeout`. It is now ordered by a deferred promise: the slow build resolves `inside` once it is in its exporter (attempt 1 claimed), and only then does the redelivery run; no timer. `flaky-guard.sh`: exit 1 before, exit 0 after.
* **Trim (Lead 1's ruling, no size exception):** a `queued()` test helper folds the export-row insert repeated three times; the duplicated expiry-job doc comment and the list method's comment that repeats its code are dropped; every test kept. 800 changed lines of code and tests.
* `tests/check_pf11_firm_export.ts`: 46 passed, 0 failed, three runs in a row (cloud copy, `tsx --tsconfig api/tsconfig.json`); `tsc --noEmit` on api: 0 errors; `graph.mjs --check` exit 0; `count-any.mjs` exit 0 (415 = base).

**Done when:**
* Mutation: the in-transaction active-Owner re-check removed (`service.ts` `forbidden(... NOT_ACTIVE_OWNER)`) -> `tests/check_pf11_firm_export.ts` fails (exit 1: "DW1 fail: a deactivated Owner is refused 403")
* Mutation: formula-safe `csvCell` removed from text cells (`package.ts`) -> `tests/check_pf11_firm_export.ts` fails (exit 1: "DW5 pass: =, +, - and @ text is neutralised")
* Mutation: the file name cut back to `createdAt.toISOString().slice(0, 10)` (`service.ts` `exportFileName`) -> `tests/check_pf11_firm_export.ts` fails (exit 1: "DW4 pass (LR-138): the file name is the firm's own day")
* Mutation: the port's another-firm row check removed (`ports/firm-export.ts` `checkModuleExport`) -> `tests/check_pf11_firm_export.ts` fails (exit 1: the PF-0c DW2 contract "a section holding a row of another firm is refused")
* `tests/check_pf11_firm_export.ts` PF-11 DW1-DW7 each pass and fail as named;
* the walls, permission rules, ports and module-card checks pass;
* the Lead reads the migration and `.mergify.yml`;
* full `ci` and `pr-suites` are green, with a reviewer Approve on the head.

Stop after 3 tries on any step, then ask the tech lead.

Docs read: none (no new library API; merge, re-stamp and the two guard fixes use the repo's own `localDate` and `readSetting`).

Card unchanged: none. `api/src/platform/MODULE.rows/PF-11.md` and `api/src/features/MODULE.rows/PF-11.md` carry this row's items (P-712).

Duplicate check: searched on 2 Dec BACKLOG (R1.22, PF-11, PF-11c, PF-11s), all 84 open PRs (R1.22, PF-11, firm export, suspend, cancel, payment hold, data download: only this stack, #3411 ← #3650 ← #3686), `main`'s code (`FirmExportPort`, `firm-export`: none outside a journey file's mention) and qa/BUGS; none.
Earlier (25 Nov): searched BACKLOG (PF-11, PF-11c, PF-11s, PF-26), open PRs (none builds an export; 25 Nov again: only this PR and #3650), `main`'s code (`FirmExportPort`, `firm-export`) and qa/BUGS; none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda4wRP2DXCDREdi2ayS

