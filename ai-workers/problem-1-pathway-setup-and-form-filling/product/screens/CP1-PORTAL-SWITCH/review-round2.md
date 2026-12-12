<!-- CP1-PORTAL-SWITCH (#6649), round 2 review of 7ab87d7..5370582, kept beside review.md so the PR's approved head does not move. -->

---

# Round 2 (diff only, REVIEW.md §6)

Reviewed: `git diff 7ab87d7ec5d229aa4eb3ebdfde005b3453d20b38..5370582ad9d783fad16cdbfc2b26f95bd56b92bc` (6 files, +161 −21: `portal-switch.ts`, `rollback.sql`, `tests/check_cp1_portal_switch.ts`, the PR body record, round 1's review and the break report). Nothing outside that diff is raised. Still a **risky PR** (permissions and a migration, §5).

**0 Important, 1 Nit, 0 Pre-existing**

Journey score: not applicable (no screen, as in round 1).

## What I checked
* Reran on 5370582: `npx --prefix studio tsx --tsconfig studio/api/tsconfig.json studio/tests/check_cp1_portal_switch.ts` → **32 passed, 0 failed**, the same as the builder's run.

## Round 1 findings
| Round 1 | Status at 5370582 | Evidence |
|---|---|---|
| **Important 1** (the default changed existing cases; SA-06 v3.20:1400 "on new cases") | **Fixed, root cause** (option b) | `portal-switch.ts:96-115`: in one transaction, under the firm lock, the old value is first written to every firm case with no row (insert-select from `runtime_case … where r.firm_id = $firm`, `on conflict do nothing`) and to every row still null (`update … where portal_on is null`). One `platform.portal.default_kept_on_cases` line gives the count, and only then does the setting change. The test's SW3 now has a fail case (existing A2 stays off, a row `A2=false`, one line with `cases` 1) and a pass case (new A3 reads on). SW5 confirms the port gives A2 off and A3 on. |
| Nit 2 (first concurrent writes got 409) | Fixed | `portal-switch.ts:72-75`: `insert … on conflict (firm_id, case_id) do nothing`, then `select … for update`. `row` is always present after that, so dropping `?.` is safe. The new test fires five first writes at once: every one answers 200, with one row and one line. |
| Nit 3 (the cross-firm port test could not show a leak) | Fixed | Test: firm B switches C1 off while firm A's default is on. `isOn(FA, C1) === true` and `isOn(FB, C1) === false` now tell a leak apart from a correct read. |
| Breaker F1 Major (two concurrent default PUTs wrote an unchanged line) | Fixed | `portal-switch.ts:101`: `pg_advisory_xact_lock(hashtextextended('cp1-portal-default:<firm>', 0))` before `readSetting`. The lock is held until the transaction ends. Under READ COMMITTED the waiter's read is a new statement, so it sees the committed value and returns at `old === on`. I traced the case with no lock: both requests read `true`. The second inserts and updates 0 rows (the conflict, then the rechecked `portal_on is null` is false), so it writes no kept line but does write a second settings line. That makes `defaultLines()` 3, and the test's `=== 2` fails. The test can therefore tell the lock is there, which matches the builder's mutation claim. |
| Breaker F2 Minor | Fixed | Same as Nit 2. |
| Breaker F3 Minor (rollback leaves the stored default) | Fixed | `rollback.sql:3-5` names the remaining `platform_firm_setting` row and explains why it does no harm. |

## New code in the diff, checked
* **Bulk insert-select under PF-12's walls (firm walls).** Both raw statements run inside `withFirm` → `$transaction`. `firm-scope.ts:603` sets `app.firm_id` and the role on the pooled connection at checkout, so raw `$executeRaw` in the transaction runs as the caller's firm, just as the Prisma calls do. The select also filters `r.firm_id = ${ctx.firmId}` explicitly, so it never relies on the wall alone. Each inserted row still passes CP9-1's `cp91_client_case_ok` trigger (the case must be this firm's) and the `pf12_firm` WITH CHECK. A case with a null `firm_id` is not touched, which is correct because it is not this firm's case. One limit: the scratch test connects as the database owner, so it does not exercise the walls. The explicit filter and the trigger cover the gap.
* **Races with a concurrent case PUT.** A case PUT holds its row `for update`. The default's `update … where portal_on is null` waits for it and rechecks after the PUT commits, so it never overwrites the value staff just set. The insert's `on conflict do nothing` waits for an uncommitted insert of the same key. A case opened during the change follows the new default, which is correct for a new case.
* **Audit entry shape.** One line per default change that kept at least one case. It is written in the same transaction, before `writeSetting`, so both lines commit together or neither does. `detail: { cases: n }`, with `after: { portalOn: old }`, which the test reads as `portalOn_after`. The line has no `caseId`, so SW4's per-case `string_agg(distinct detail->>'caseId')` still holds.
* **Advisory lock key.** It is per firm, the firm id has already been validated by `withFirm`, and it is namespaced `cp1-portal-default:`. `hashtextextended(…, 0)` gives a 64-bit key. Other locks in the API use `hashtext` (32-bit), so a collision between the two needs a 64-bit hash that falls in the int4 range. That is negligible, and a collision would only serialise unrelated work, never corrupt it.
* **Case PUT rewrite.** Every PUT now inserts a row (null) before the lock. When `before === on` the insert is a no-op, because a row with a value already existed. A new null row only appears on a path that then updates it. So the PUT never leaves an orphan null row with no line.

## Findings

### 4. Nit: the kept-cases line's entity and key name different things
* **Where:** `portal-switch.ts:110-111` (`entity: "platform_client_case_visibility", entityKey: \`${ctx.firmId}:portal.portal_on_default\``).
* **Bug class:** inconsistent audit key.
* The entity is the case-switch table, but the key names the firm setting, which is not a row of that table. A reader filtering by entity and key finds neither a case row nor the setting's own lines. **Fix:** use `entity: "platform_firm_setting"` with the same key, or keep the entity and use `entityKey: ctx.firmId`, and say which in the line's summary. This does not block.

## Done when (changes since round 1)
| Line | Proved by | Status |
|---|---|---|
| The firm default applies to a new case | SW3 A3 (pass), plus the new A2 fail case (an existing case keeps its value) | Proved |
| Each change writes one audit line | SW4, plus the two race cases (two default PUTs; five first case PUTs) | Proved |
| Breaker run (permissions) | `break-report.md` (round 1: no permission or cross-firm leak; F1-F3 now fixed) | Done |

**Verdict: Approve.** No open Important. Round 1's one Important is fixed at the root cause, and every breaker finding is fixed. This is the second and last round.

Reviewer: Approve 5370582ad9d783fad16cdbfc2b26f95bd56b92bc
