# PF-11 part 1 (R1.22, the firm's full data download): break report, round 4 (P-278)

PR #3411 · branch `claude/runtime-pf11-export` · attacked head **8ec5c5f6d8b59425a3838933a1c6053e240e74d7** · last approved head b7c02e59b · breaker, 2 Dec 2026.

Scope: the money, permission, personal-data and schema paths, plus what changed since b7c02e59b. That change is the merge of origin/main 1f2fbe225, the migration re-stamped to `20261202030100_shared__pf11_firm_export`, the `.mergify.yml` scope and `check_pf3`'s `ADDED_BY_LATER_ROWS`. The PF-11 code (firm-export/*, ports/firm-export.ts, the feature file, the test) is byte-identical to b7c02e59b. The SQL is the same blob (`1511f02d…`) at both paths. Against main, the branch diff is only the PR's 18 files (+891/-1). API only, with no screen, so the journey, keyboard and zoom checks do not apply.

**Verdict: Approve.** No Blocker and no Major. Two Minors, plus notes outside this diff.

## How it was tested

* Suites on scratch databases at the exact head: check_pf11_firm_export **45/0**, check_pf3_platform_schema 75/0, check_pf12_walls 110/0, check_pf6b_permission_rules 42/0, check_pf22a_custom_schema 86/0, check_pf10a_import_schema 82/0, check_tk3c_task_part2c 27/0, check_features_registry 27/0, pf8b f4 9/9, f7 17/17, f8 15/15. `typecheck.mjs`: PASS (15 known, 0 new).
* Real app: `isolated.sh pf11brk 4471 start --ttl 60 PLATFORM_IDENTITY=local` (main's guards, real pg job runner, local file store), stopped afterwards. Never :4400. Calls were made with curl and real tokens. The data was planted with psql.

## Findings

| # | What I did | Expected | Actual | Severity | Where |
|---|---|---|---|---|---|
| m1 | Listed the firm-scoped platform tables that main added since b7c02e59b, then read the README of a real download | A firm table that holds firm or personal data is either exported or named as a gap in README.txt | Not in the zip: PF-22a `plat_custom_field` / `plat_custom_value` / `plat_saved_view` (custom values on people), PF-29a `plat_task`, PF-4p `platform_client_account` (client emails) and `platform_client_invitation`, PF-20 `auto_recipe`, PF-26 `platform_person_export`. README's only gap words cover client files, import history and front-office records. BACKLOG row PF-11 lists "custom fields" among what this row registers, but custom fields are named as a gap only in a code comment. Nothing leaks: the section list is explicit. Same kind as round 3's m2, now wider | Minor | `api/src/platform/firm-export/platform-sections.ts:4-5,15-21,47` |
| m2 | Searched for the old stamp after the re-stamp | No reference to a superseded folder name | The schema header still says "Checks in migration 20261125150100_shared__pf11_firm_export" (the folder is now 20261202030100). It is a comment, with no schema effect | Minor | `prisma/schema/platform-firm-export.prisma:3` |

Notes, outside this diff (not counted against PF-11):
* **n1** The local disk FilesPort returns the `.meta` file's sha256 and does not hash the bytes it serves. Test: I appended one byte to a stored zip on disk. Expected: the download refused (500 FILE_MISMATCH, `service.ts:102-103`). Actual: 200, the altered 5,357 bytes served under the original `X-Export-Sha256`. The S3 adapter re-hashes and refuses (`api/src/platform/files/s3-files.ts:155-156`), so production is covered. The weak point is the local adapter (`api/src/front-office/files.ts`), not PF-11. When the zip is missing from the store, the answer is 500 "does not match its record".
* **n2** A zip kept by a legal hold at expiry stays EXPIRED with its file after the hold is released. Nothing deletes it later. This is part 1b's sweep (DW8), already known from review round 3.
* **n3** Two leftover scratch databases, `xr_studio_pf11_scratch_6280` and `…_8215`, created at 05:46-05:47Z, were already there. My own run ended by dropping its database, so I left both alone.

## What held

* **Migration and slots:** `migration-slots.py check origin/main..HEAD` gives PASS: one new migration, after main's newest 20261202030000 (origin/main = 1f2fbe225, an ancestor of HEAD). `check-mergify-scopes.sh` gives PASS (337 checks, queue rules 127/0). `prisma migrate deploy` on an empty database applied every folder, PF-11's last, with none unfinished. `prisma migrate diff --from-config-datasource --to-schema prisma/schema --exit-code` reports no difference. `prisma validate` passes. The catalogue is exactly OWNER=request,list and ADMIN=list. `ADDED_BY_LATER_ROWS` keeps PF-22a's and PF-11's entries (pf3 75/0).
* **RLS and the forced policy:** `relrowsecurity` and `relforcerowsecurity` are both on. There is one policy, `pf12_firm` (USING and WITH CHECK `firm_id = platform_session_firm()`), and the `0_pf12_firm_first` trigger. As `xr_data`: with no firm set, 0 rows. With firm B set, only B's 2 rows. An UPDATE of firm A's rows changes 0. An INSERT for firm A is refused by the policy.
* **Wrong role or firm (real app):**

  | Caller | Ask | List | Download A's |
  |---|---|---|---|
  | Owner (requester) | 201 | 200 | 200 |
  | Case Officer | 403 | 403 | 403 |
  | Case Manager | 403 | 403 | 403 |
  | Admin | 403 | 200 | 403 |
  | Second Owner, same firm | 201 | 200 | 404 |
  | Other firm's Owner | 201 (own firm) | sees only its own staff's rows | 404 |
  | Owner whose OWNER grant ended (still Admin) | 403 | 200 | 403 (own download too) |
  | Deactivated Owner | 401 | | 401 |
  | No session | | 401 | |

  An upper-case id gives 200. A malformed id, `..%2f..%2fx` and a firm-B id give 404. For the body: `{}`, a non-uuid, an extra `firmId` and `[]` give 422; a bare string and `null` give 400.
* **Firm states:** TRIAL and PAYMENT_HOLD give 200/201/200 (@HoldOpen holds). SECURITY_LOCK gives 401 FIRM_LOCKED on all three (main's PF-27 guard now refuses before PF-11's 409, which is stricter). ABANDONED and PROVISIONING give 409 FIRM_NOT_OPEN. DELETED gives 401 FIRM_CLOSED. Five exports were queued and the firm locked at once: each one queued under the lock ended FAILED "the firm's account is not open for a data download", with no file stored.
* **Replay and concurrency:** 20 parallel POSTs with one operationId gave 1×201, 19×200 and one row. The upper-case uuid then gave 200 (the same row). The same operationId from firm B is its own row (201). 10 parallel distinct requests, plus earlier ones, gave 16 rows, all built at attempt 1: one claim each, no double build, one `requested` and one `ready` line each.
* **Cross-firm and personal data in the zip:** firm B's staff name was set to `SOLO_MARKER_LEAK`. No CSV in firm A's zip holds it or `sample-solo`. Every `firm_id` cell is firm A's.
* **Formula injection:** a display name `=HYPERLINK("http://evil","x")`, a tab followed by `-2+3`, an operating name `@SUM(A1) firm`, a complainant `=cmd|calc` and a summary `=1+2 漢…` were each written with a leading `'` and correctly quoted. Numbers stay bare.
* **Secret-named columns:** in 15 CSV headers, none matches `SECRET_FIELD`. `request_hash` is absent from complaints.csv. No model in TABLES gained a column from main.
* **Size cap (25 MB, FILE_MAX_BYTES):** 3,000 complaints of about 3,995 CJK characters gave FAILED "too large for one download", with no file and no directory. Cut to 2,050 rows, the export was READY: a 98,200-byte zip whose sha256 equals `X-Export-Sha256`, and a 25,107,539-byte complaints.csv of 2,051 rows × 21 columns of intact UTF-8.
* **Expiry and legal hold (real runner):** expiry moved into the past, with no hold: EXPIRED, the zip deleted, audit `held=false`. Then a FIRM-scope `plat_legal_hold` was placed and the second export expired: EXPIRED, the zip kept on disk, audit `held=true`, and the download gives 410.
* **Response headers:** `application/zip`, `attachment; filename="firm-data-YYYY-MM-DD.zip"`, `no-store`, `nosniff`.

Breaker: Approve 8ec5c5f6d8b59425a3838933a1c6053e240e74d7
