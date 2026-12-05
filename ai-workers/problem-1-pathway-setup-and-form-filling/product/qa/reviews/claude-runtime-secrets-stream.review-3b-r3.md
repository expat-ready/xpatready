# Review: PR #5175 (claude/runtime-secrets-stream), PF-8s part 3b, diff-only after Approve (P-293)

Reviewed: `git diff 54a90f42af..28c3f8b97e` only (commits b124ab6c83, 28c3f8b97e; 54a90f42af is a pure merge of origin/main, not reviewed). Earlier Approve: c1a9da5cd2. Head: 28c3f8b97e43686f735b403af457e11cb2bf5acb.

**Summary: 0 Important, 1 Nit, 0 Pre-existing**

## What was checked

* **New ELSIF branch** (`prototype/studio/prisma/migrations/20261205120000_shared__pf8s_sealed_store_counts/migration.sql:25-34`): line for line the msg_mailbox branch with `credential` -> `token_credential` and `msg_mailbox` -> `fo_calendar_connection`. Same empty/sb1/fake1/other patterns (match `stores.ts` SB1/FAKE1 and FO-3s1's own `fo_calendar_connection_token_check`), selects only the kind, a count and, for "other" only, up to 20 `id::text`; the token value is never in the output. The unknown-store `RAISE ... invalid_parameter_value` is unchanged. Ownership, F4 grant/revoke pair, search_path and EXECUTE grants unchanged.
* **Names against FO-3s1** (`20261205060400_shared__fo3s1_calendar/migration.sql:23-28`): table `fo_calendar_connection`, columns `id` (UUID) and `token_credential` (TEXT NOT NULL) match; the STORES entry (`api/src/platform/secret-box/stores.ts:17`) is `fo_calendar_connection.token_credential`, which is the exact string the branch compares.
* **Slot**: the function body now reads tables of two areas (messages and front office); `migration-slots.py` reads function bodies as code and requires `shared` for several areas (docstring lines 22-27). `shared` is right; stamp 20261205120000 is after main's newest (20261205060700). Rename is a pure `git mv` plus comment edits (similarity 69% / 52% is the comment text only); rollback.sql still drops the same function.
* **Test proves the branch** (`prototype/studio/tests/check_pf8s_sealed_stores.ts:172-178`): inserts one `fake1.v1.` token (passes FO-3s1's CHECK) for the sample firm's staff, reads as the RDS-shaped OWNER (no superuser, no BYPASSRLS, FORCE walls, so only the function can see the row), asserts `rows 1, fake1 1, other 0, empty 0` for the calendar store and that the token's body never appears in the report. Without the branch the whole report raises (the CI crash the builder reproduced), and a branch reading the wrong column or table would fail the count. The scratch database is dropped in `finally`, so the extra row needs no cleanup.
* Re-ran `run-suites.sh --only check_pf8s_sealed_stores.ts` at 28c3f8b97e: PASS, 46 passed, 0 failed.

## Findings

1. **Nit** (stale record, doc drift) `product/qa/reviews/claude-runtime-secrets-stream.pr-body.md:3` and `:5`: the title still ends `(migration: platform-messages)` and the migration line still says "its own slot after main's newest 20261205060300"; the live PR #5175 title/body is older still (`(migration: platform)`, `20261205120000_platform__...`). Fix: title `(migration: shared)`, "after main's newest 20261205060700", and paste the file into the PR body so the PR names the folder that will merge. Symptom-level only; no code effect.

**Verdict: Approve 28c3f8b97e43686f735b403af457e11cb2bf5acb**
