# Review: HUMAN-REVIEW-1 (R1.85), a Human review request type on the privacy-request register (round 1)

0 Important, 3 Nit, 0 Pre-existing.

Reviewed commit **b16197f4276ff3759d55e2e4c66e69d6f36426d6** (branch `claude/runtime-human-review-1`; `git diff origin/main...b16197f4`, 12 files, +523/-28). The branch head `abf253b89d` adds only the PR body. This is a risky PR because it adds a migration (REVIEW.md §5); it has no open Important finding. An independent reviewer did this review and did not build the change. Live AI was off; cost US$0.

## What was run (this container; Postgres 127.0.0.1:54329)
| Command | Result |
|---|---|
| `tsx studio/tests/check_pf21b_human_review.ts` | **22 passed, 0 failed** |
| `check_pf21b_requests` / `check_pf21d_erasure` / `check_pf21rs_r0` | 27/27, 41/41, 24/24 |
| `check_pf21d_fo_eraser` / `check_pf21d_switch` / `check_pf11c_purge` | 85/85, 20/20, 73/73 |
| j_85 on an isolated copy on :4436 (`prisma migrate deploy`, so Prisma's own apply path was used), stopped in the same command | **21/21** |
| Mutation: removed `RETURN 'NO_OUTCOME'` from the 7-argument `plat_data_request_move`, then restored with `git checkout` | 21 passed, **1 failed**: the "COMPLETED without an outcome" line (API answers 500 from the CHECK instead of 422 with words) |
| Reviewer's browser walk on :4437 (journey report beside this file) | 9/10 |
Not rerun: `check_pf21rs_browser` (the builder reports 67/67).

## Done when: each line checked
* **Log a Human review:** 201, PENDING, target +30 days, one RECEIVED step, listed as "Human review". Proved by the check, and in the browser (DB row `HUMAN_REVIEW|PENDING|ASSESSMENT_RESULT|…|30`, one audit line).
* **Missing kind or reference:** refused with words, nothing written. **422, not the row's 400.** The PR states this deviation and asks the Lead (see Questions). A kind or reference on an ACCESS request is refused with a field error.
* **Without the key:** 403, both to log and to move.
* **Complete without an outcome:** "Say whether the result was kept or changed.", status unchanged, a REFUSED line. **With CHANGED:** 200, one STATUS_CHANGED step, one ALLOWED line whose target names the outcome. The request page shows "Changed" (browser; see Nit 2).
* **Daily check:** OVERDUE with one alert, and nothing more on a second run.
* **Erasure approval:** `NOT_DELETION` on a Human review, no ERASURE_* step.
* **Database refuses direct writes:** a bad kind, a missing kind or reference, an outcome on an open request, COMPLETED with no outcome (by UPDATE or by the old 6-argument move), and a changed reference (trigger).
* **Migration:** applies on empty and demo copies. `rollback.sql` restores the three-type enum, keeps the demo request, and stops in words while a Human review exists. `prisma migrate diff` is empty.
* **`check_pf21b_requests` and `check_pf21d_erasure`:** pass unchanged.
* **j_85:** one line changed, because the row adds a fourth enum value that W1's exact-match line cannot accept. The deviation is stated and accepted.
* **Mutation:** killed, as the row says.

## Migration read (risky-PR check)
* **Only additions:** an enum value, two enums, three nullable columns, a CHECK that every existing row passes, a `BEFORE UPDATE` trigger that compares only the review columns, and three new `SECURITY DEFINER` functions. The new functions are owned by `xr_wall_reader`, EXECUTE is granted to `xr_data` only, and each starts with `plat_data_request_system_only()`; the check's walls line proves the firm session is refused. No existing function, row or grant is changed.
* **The new enum value:** it is never used in the migration's transaction (the CHECK compares `type::text`, and plpgsql bodies are not planned at create time). This worked under `prisma migrate deploy` on :4436.
* **Rollback:** it lifts FORCE RLS only for its count. It drops and restores `plat_data_request_erase_on_set` word for word, as `20261124190000` left it. A Human review inserted between the count and the type swap would make the swap's cast fail and undo the whole transaction, so the rollback cannot lose data.
* **The 7-argument move:** it repeats main's 6-argument move line for line (lock first, SAME, the MOVES table) and adds the two outcome checks before the UPDATE, so a refused move writes nothing. The erasure guard trigger still applies.
* **Concurrency:** the row is locked with `FOR UPDATE`. A double click on "Mark completed" in the browser gave one STATUS_CHANGED step.
* **Reads:** one extra definer call per list, and only when a Human review is listed. There is no request per row.

## Findings
**Nit 1. When both are missing, the Mark completed dialog shows the outcome error only on the second send** (`web/src/modules/system/privacy/request-page.tsx:27-31`). Bug class: errors shown one at a time. I left both fields empty: only "What was done: This is required." showed, and the outcome error came on the next send. The log dialog already checks its own required fields first (`requests-page.tsx:35-36`). Fix: in `go`, when `review && move === "COMPLETED" && !outcome`, set `outcome` to the no-outcome words beside the API's errors before sending (or together with them).

**Nit 2. The check's "the request page shows Changed" line tests the word map, not the page** (`tests/check_pf21b_human_review.ts:145`). Bug class: the test proves less than its label. It parses the API answer with `RequestOne` and reads `REVIEW_OUTCOME_WORDS`, but never renders the page. The page does show "Outcome: Changed" (my walk, and the builder's 1440 px walk), so the claim holds. Fix: assert `[data-review-outcome="CHANGED"]` text "Changed" in a browser suite (j_85 or `check_pf21rs_browser`).

**Nit 3. The migration's header promises that an earlier image runs on this schema, but its console cannot list the register once a Human review exists** (`prisma/migrations/20261213140000_platform-register__human_review/migration.sql:10-11`). Bug class: overclaimed compatibility. The earlier web's `DataRequest` is `z.enum` of three types, so its whole list fails to parse when the API returns a `HUMAN_REVIEW` row. Fix: one more clause in the comment ("its console list fails to read once a Human review is logged"). Code is not needed for an image rollback.

## Questions (left-out work and Lead decisions, P-582)
* **400 or 422 for field refusals** (the row says 400). I recommend keeping 422: `FIELD_ERROR_STATUS` and every other register refusal use it.
* **j_85's W1 line** changed in this PR, not in a qa PR first. I accept this as the only way the row's two lines can both hold.
* **Still to do, by other roles:** the breaker run (schema), the Lead's migration read before Ready (P-601), and "GJ8's walk then shows a human review logged and closed" (qa's GJ8 rescoring). None of these is the reviewer's to prove.

## D1–D20 (console screen; D17 and D20 simulated only)
* **D1–D6:** D1 met (every Done-when line maps to a check). D2 met (CHECK, trigger, row lock). D3 met (same register, statuses and steps). D4 met (the review fields show only for Human review). D5 met (reload, double click and a refused send all left the right state). D6 n/a.
* **D7–D12:** D7 n/a (no AI on this page; the row changes no AI code). D8 met (breadcrumb "Console › Data requests to us › Request"). D9 met (Start work, then Mark completed). D10 met (plain words; no codes shown). D11 met ("Moved to Completed." and field errors with focus). D12 met.
* **D13–D16:** D13 met (axe 0 on five states; 400, 1024 and 1440 px with no sideways scroll; keyboard log). D14 met (the register's own components). D15 met (one read per list). D16 met (pass and fail per rule; the mutation is killed).
* **D17–D20:** D17 simulated only. D18 met ("30 days after receipt; our own reminder", Unconfirmed: no counsel). D19 partly: it is logged and closed, but the reviewer changes the value on the existing screens, which is out of scope by the row. D20 simulated only.
* **BIC-01–BIC-20:** n/a. This is ExpatReady's own console, not a case-side screen (EXPERIENCE.md §6 scope).
* **Graph (P-86):** not run, because `graph.mjs` rewrites `qa/GRAPH.md` and this reviewer writes only this folder. The two changed routes are named by `check_pf21b_human_review.ts`.

## What I could not check
200 % zoom (400 px width was used instead), a real screen reader, an intended user's unaided walk (D17, D20), and `check_pf21rs_browser`.

Journey score (reviewer): **9/10**, pass (see `journey-test-reviewer-2026-12-13.md`).

**Verdict: Approve**. No Important finding is open. The three Nits can be left or folded into a later row.

Reviewer: Approve b16197f4276ff3759d55e2e4c66e69d6f36426d6
