# Break report: HUMAN-REVIEW-1 (Human review on the register of requests made to ExpatReady), breaker run (schema)

Commit b16197f4276ff3759d55e2e4c66e69d6f36426d6, branch `claude/runtime-human-review-1`, 13 Dec 2026. Scratch databases
on :54329 (`hrbrk0`-`hrbrk4`, all migrations applied with psql, dropped after); isolated copy `hrbrk` on :4436
(AI_LIVE=off, local identities; stopped, database dropped). Live AI off, US$0. Row: `product/BACKLOG.md` HUMAN-REVIEW-1.
Paths below are under `prototype/studio/`. Screenshots were in the session scratchpad (not committed).

## Findings

| # | Sev | What I did | Expected | Actual | Where |
|---|-----|-----------|----------|--------|-------|
| 1 | Minor | `POST /api/system/register/requests` with `review:{kind:"ASSESSMENT_RESULT", ref:"​"}` (zero-width space only); same through the Log dialog | 422 "Give a reference…" (a reference the reviewer can read) | 201; the request page's "To review" shows the kind and a blank line: the reviewer cannot tell what to review. U+2060/U+FEFF are not refused either. The database check lets `E' \t '` (tab only) through as well: `btrim` trims spaces only | `api/src/platform/register/requests/service.ts:49-50` (`plain`), `prisma/migrations/20261213140000_platform-register__human_review/migration.sql:25` |
| 2 | Minor | Same POST with `ref:"line1\nline2\tTab"` | A "plain reference" is one line (the form field is a single-line input) | 201; shown on two lines (`whitespace-pre-line`). Not harmful, but the API and the database accept what the screen never sends | `service.ts:49-50`, `web/src/modules/system/privacy/request-page.tsx:19,97` |
| 3 | Minor | Same POST with `ref` of three lone surrogates (`"\ud83d\ud83d\ud83d"`) | 422 "Write it as ordinary text." | 201; stored as three U+FFFD (`efbfbd…`). The register keeps it for good | `service.ts:49-50` (a shared helper; it shows up here because the reference is new) |
| 4 | Minor | POST with `review.kind:"PERSON"` (or `"assessment_result"`); move with `outcome:"kept"` or `outcome:null` | The custom words written in the schema ("Choose what is to be reviewed: …", "Kept or Changed.") | Generic "This is not one of the allowed choices." The custom `error` is lost, because the field-error mapper takes priority. The screen cannot send these, so this only affects API callers | `service.ts:69`, `service.ts:81` |
| 5 | Minor | Log dialog: type Human review, nothing else filled, "Log the request" | Every empty required field flagged at once | Only "Result to review" and "Reference" are flagged. Name and email are blank but not marked; they are refused only on a second submit (server round) | `web/src/modules/system/privacy/requests-page.tsx:35-37` (early return on `mine`) |
| 6 | Minor | Ran `rollback.sql` on a database without a Human review, then looked at what Prisma would do next | The rollback removes or names its `_prisma_migrations` row (68 of 81 rollbacks in this tree do) | Neither. After a rollback, `prisma migrate deploy` of this image again would skip the folder. The API would then call a missing 10-argument `plat_data_request_log` / 7-argument `plat_data_request_move` → 500 on every log and move | `prisma/migrations/20261213140000_platform-register__human_review/rollback.sql:1-4,40` |
| 7 | Minor | As an earlier image would: old 6-argument `plat_data_request_move(<human review id>,'COMPLETED','did',…)` | Words, or a "not for this image" refusal | Raw `check_violation` on `plat_data_request_review_set` (the API's catch rethrows → 500). Nothing is written. This only matters while an older image runs against the new schema | `migration.sql:21-26`; old move in `20261123200000_pf21b_data_requests/migration.sql` |

No Blocker or Major found.

## What held (each tried, refused or correct)
* Database rules, run as xr_studio (superuser):
  * The earlier 8-argument log cannot write a Human review (check). A kind on an ACCESS request is refused.
  * A reference of 201 characters, kind only, or an unknown kind (enum) is refused.
  * Direct `UPDATE` of `review_subject_kind`/`review_subject_ref` is refused (trigger `plat_data_request_review_fixed`), and so is `type` (the existing facts trigger).
  * An outcome on a PENDING row, or an INSERT with an outcome, is refused (check). Changing the outcome after COMPLETED is refused (completed is final).
* 7-argument move:
  * `NOT_REVIEW` for an outcome on IN_PROGRESS/HELD or on ACCESS; `NO_OUTCOME` for completing without one.
  * A bad or lower-case outcome is an enum error. REFUSED/SAME come before the outcome checks. An OVERDUE Human review completes with CHANGED.
* Enum added in the same transaction: the migration applies inside one transaction (`psql -1`); the value is not used in it.
* Firm walls:
  * As xr_app with no firm, the new definers work and direct table access is "permission denied".
  * With `set_config('app.firm_id', <uuid>)`, the log, move and reviews definers are all refused in words. With `''`, they are allowed as the system plane.
  * xr_case_lookup is refused EXECUTE. New definers: owner xr_wall_reader, EXECUTE for xr_data only, `search_path` pinned, SECURITY DEFINER.
* Erasure definers on a Human review:
  * approve → `NOT_DELETION`, cancel → `NOT_SCHEDULED`, due → 0, claim → no row, no `erase_on`.
  * The daily mark sets OVERDUE (as the other types). The repo's sweep test passes.
* rollback.sql:
  * With Human review rows (as superuser, and as a non-superuser, non-BYPASSRLS role that is a member of xr_wall_reader): "Rollback stopped: N human review request(s)…", nothing changed, FORCE RLS put back.
  * Without one: the catalogue (columns, constraints, functions, ACLs, owners, triggers, enums, indexes, RLS, schema ACL) is identical to a database that never had the migration: 11,992 lines, no diff.
  * The migration re-applies after a rollback.
  * An open xr_app session calling the old 8/6-argument definers keeps working across the rollback.
* API:
  * Without the key `system/compliance:dsr-manage` (Platform Support): 403 to log and to move. No token: 401.
  * Field errors (422 with words) for: no review, blank, 201 characters, an NBSP/ideographic-space-only ref, C0 control, RLO, extra key, `review:null`, a review on ACCESS, an outcome on a non-complete move, an outcome on ACCESS, NO_OUTCOME.
  * 200 characters with outer spaces are trimmed and accepted. 200 emoji are accepted and 201 refused, consistent with the database.
  * Two concurrent completes (KEPT and CHANGED): one 200, one 409 SAME; KEPT kept; one STATUS_CHANGED step.
  * A completed review → 409 MOVE_REFUSED.
* The row's own test `tests/check_pf21b_human_review.ts`: 22 passed, 0 failed (incl. demo-data copy, mutation line, `prisma migrate diff` empty).
* Console at 1440 px:
  * The list shows "Human review" and has no horizontal scroll.
  * The request page: a 200-character unbroken reference wraps; `<img onerror>` text renders as text (0 `img` nodes); kind and reference are shown; after completion, Outcome "Changed".
  * Log dialog: Human review shows the two fields with words, and focus goes to the first invalid field. Switching the type back to Access after filling the review sends no `review` (201).
  * Complete dialog by keyboard: Enter opens it, focus is on Outcome. Without an outcome: "Say whether the result was kept or changed." and focus on Outcome. Arrow keys choose the outcome. After the move, focus is on the status line.
  * 720 px (200 % of 1440): no horizontal scroll. No page errors.

## Verdict
Breaker: Approve b16197f4276ff3759d55e2e4c66e69d6f36426d6 (7 Minor, none blocking; #1 and #6 are worth a follow-up).
