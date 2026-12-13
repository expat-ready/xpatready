# CP1-PORTAL-SWITCH: fresh reviewer, whole head (REVIEW.md §6)

0 Important, 2 Nit, 0 Pre-existing

* **Head reviewed:** `35b0292b3f60bc1fdc1e36792d1e8dc3197d6961` on `claude/runtime-cp1-portal-switch`, compared with merge-base `529f51a041` (`git diff 529f51a041..35b0292`). I was briefed on 7306eca. The coordinator then said the head had moved. The only change in 7306eca..35b0292 is SW6 in `tests/check_cp1_portal_switch.ts` and the PR body, and I read that too.
* **Kind of review:** a fresh reviewer after the round limit. I had no earlier round on this PR. This is a runtime row with no screen, so I did not run the screen walk or the journey score (there is nothing to walk).
* **Risky PR (REVIEW.md §5):** yes, for the migration and the permission routes. No Important is open.

## What I checked
* **Migration** `20261213010000_platform-client-identity__cp1_portal_switch`. It adds one nullable column (`portal_on BOOLEAN`) and runs no data statement. Its stamp is later than origin/main's newest migration, `20261212160000_shared__rq07_case_links` (checked after `git fetch` today). `rollback.sql` drops the column and the `_prisma_migrations` row, and says that the stored firm setting stays. The Prisma model matches (`Boolean? @map("portal_on")`).
* **Permissions.** `@PermissionKeys(VISIBILITY_KEY)` is on the case GET and PUT, and `POLICY_KEY` is on the default GET and PUT. Another firm's case, an unknown id and a malformed id all give the same 404 (`ownCase`, filtered on `firmId`). The read port filters on `firmScope(firmId, …)`. The test's cross-firm case now uses opposite values, so a leak would change the answer.
* **Concurrency.** A case write does `insert … on conflict do nothing`, then `select … for update`. A default write takes `pg_advisory_xact_lock` per firm before it reads the old value. If a case write and a default write run at once, the default's `update … where portal_on is null` waits on the row lock and then re-checks the row, so a value staff just set is never overwritten. I found no stale read.
* **SA-06 v3.20:1400 ("on new cases").** `setDefault` saves the old value on every case that still followed the default (it inserts rows for cases with none and updates rows that are null), in the same transaction as the settings write. SW3 covers both sides: A2 keeps its value, and A3 follows the new default.
* **PF-28 order.** In `set`, a malformed id gives 404, then a bad body gives 422, then an unknown case gives 404. SW6 checks both new cases.
* **Client read.** `portalOn` on `GET /api/portal/cases/:id` is computed only after `ownCases` has found the client's own case, so it never answers for a case the client does not own. The field is additive.
* **Feature registration.** `features.ts` finds the new feature file by itself (it reads the folder).
* **Rerun:** `npx --prefix studio tsx --tsconfig studio/api/tsconfig.json studio/tests/check_cp1_portal_switch.ts` on 35b0292 against the scratch database on :54329 gave **34 passed, 0 failed**. I did not rerun `check_pf28_inputs` (it needs an isolated app copy). The builder reports 52/52 for it.

## Findings

### 1. Nit: setting a case to its current effective value still writes a "switched" line
* **Where:** `api/src/platform/client-identity/portal-switch.ts:77` (`if (before !== on)`).
* **Bug class:** misleading audit line.
* **What happens:** a case that follows the default has `before = null`. A PUT `{ on: false }` while the default is off is not a change in what the client sees, but it writes `platform.portal.switched_off` ("the client portal was switched off for a case") with `before: { portalOn: null }`. The PR body says "setting the value it already has writes nothing". That holds only for a value already set on the case, and that is the only case SW4 tests (`:177`). This is harmless: the before value is honest, and since the default now only reaches new cases, null and false behave the same on an existing case.
* **Fix:** either compare against the effective value (`(before ?? firmDefault) !== on`) and still save the value on the case, or keep the line and narrow the claim in the PR body and the code comment to "the value already set on the case".

### 2. Nit: the new SW6 "fail" case only tests a constant
* **Where:** `tests/check_cp1_portal_switch.ts:49` (`!("20261212160000" > MAIN_NEWEST_AT_BUILD)`).
* **Bug class:** test proves nothing.
* **What happens:** it compares a literal with the same literal, so it can never fail and does not use the folder found on disk. The real check is the line above it (`:47-48`), and that one is fine. Moving from "the newest of all" to a fixed stamp is the right fix for the RQ-04-style breakage. It fixes the root cause: the check no longer depends on later rows.
* **Fix:** drop the line, or apply the same predicate the pass case uses to a made-up folder name with a stamp at or before `MAIN_NEWEST_AT_BUILD`.

The open Nit from round 2 (the kept-cases audit line's `entityKey` names the firm setting, not a row of `platform_client_case_visibility`, at `portal-switch.ts:109`) still stands. I have not raised it again.

## Done when, line by line
| Line | Proved by | Status |
|---|---|---|
| A key holder turns it on; the client's portal read sees it | SW1 | Proved |
| Without the key: 403 | SW1 (Case Officer: 403, nothing written; no token: 401) | Proved |
| Another firm's case: 404 | SW2 (same 404 text for cross-firm, unknown and malformed ids) | Proved |
| The firm default applies to a new case (and not to an existing one) | SW3 (A3 on; A2 kept off; one kept-cases line) | Proved |
| Each change writes one audit line | SW4 (including the race cases) | Proved, with the limit in Nit 1 |
| Migration stamp later than main's (P-600) | SW6, plus my check against today's origin/main | Proved |
| Breaker run (permissions) | `break-report.md` (no permission or cross-firm leak; F1 to F3 answered) | Done |

## Questions (left-out work, REVIEW.md §1)
1. **Demo reset and "new cases only".** `platform/identity/demo-reset.ts:46` writes every registered setting back to its seed value through `writeSetting`, so it skips `setDefault`'s step that saves the old value on cases. On a Sample firm, cases opened after a default change would flip back to off on a reset. This is acceptable for a demo reset, but it should be noted if a later row relies on the "new cases only" rule surviving a reset.
2. **No way back to "follow the default".** A case's value cannot be cleared back to null. Since the default now only reaches new cases, that makes no difference today. A later screens row may want it.
3. **Already named in the PR:** the staff screen, the messaging and firm-produced-documents switches, hiding to-dos (CP1-PORTAL-TODO), and the Sample default (off).

**Verdict: Approve** (no open Important; the risky-PR condition is met).

Fresh reviewer: Approve 35b0292b3f60bc1fdc1e36792d1e8dc3197d6961
