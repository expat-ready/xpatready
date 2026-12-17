# Fresh review: PR #6632 `claude/runtime-qa1076-door` (QA1076-DOOR)

Fresh reviewer (REVIEW.md §6, P-303). The whole PR at head `36f231f66a33ffee0350b8242384687a572ffe4d`
(`git diff origin/main...36f231f66a`, origin/main fetched 13 Dec). I did not read the earlier review rounds or the break
report. I read the PR body and the backlog row for what the PR means to do.

**0 Important, 1 Nit, 1 Pre-existing**

Risky PR (REVIEW.md §5): it changes permissions (the firm door) and adds a migration. No Important is open.
Fix PR: it fixes the **root cause**. The door now finds the firm from the row the path names, not from all the
client's cases, so it no longer throws TwoFirms before the route can answer. The test data is unchanged.

## What I checked (focus areas)

* **Cross-firm existence leak through the definer functions: none found.** Each function returns the case's firm only
  when the `actor` has a case in that firm (`migration.sql:31-42`). Probed as `xr_app` on a copy:
  * firm A's item with actor user-P (has a case in A) → firm A;
  * the same item with user-Q (cases in the solo firm only) → null;
  * a made-up id → null;
  * an injection-shaped actor `' or 1=1 --` → null.

  Run as `xr_app` with no firm set, a direct `select count(*) from filing_item` returns 0 (the walls hold).
  The `actor` argument does not widen anything: `xr_data` members can already call `case_firm_of_case(uuid)`, which
  has no actor condition.
* **search_path is pinned** to `pg_catalog, public, case_lookup, pg_temp` with pg_temp last, and every table is
  schema-qualified. DW8 (`check_csw3_firm_scope.ts`) pins this for all nine functions.
* **Grants and owner are minimal.** Owner `xr_case_lookup` (NOLOGIN, no BYPASSRLS, owns no table). Column grants are
  only `(id, case_id)` on the three tables. The policy `case_lookup_read` is FOR SELECT, TO xr_case_lookup only.
  EXECUTE is revoked from PUBLIC and granted to `xr_data`. DW8 pins the exact column list, the policies and the
  no-PUBLIC rule.
* **The rollback matches the migration.** I ran it inside one transaction on a migrated copy. Afterwards: 0
  functions, 0 policies, 0 column grants on the three tables, and the `_prisma_migrations` row is gone. Re-applying
  `migration.sql` recreated the 3 functions owned by `xr_case_lookup`. Then I rolled the transaction back.
* **The UUID regex in the door is safe** (`case-firm-door.ts:77`). It is anchored, uses the strict 8-4-4-4-12 hex
  shape and is followed by `(\/|$)`. It is lower-cased before the query, and the query binds the value as a
  parameter (`${id}::uuid`). I called `doorFirm` directly with stand-in lookups:
  * an upper-case UUID → the lookup gets it lower-cased;
  * `<uuid>x`, `not-a-uuid` and `/checklist-lines/<uuid>` → the old fall-through (`ofClient`);
  * lookups without `ofItem` → the old fall-through.
* **Staff behaviour is unchanged.** The new branch sits inside `duties.includes("answer")`, and only user-P and
  user-Q hold that duty (`core.ts:60-61`). In the probe, staff user-O on an item path goes to `ofActor` only. Check
  line 3 shows each officer still gets 200 on their own firm's item, and firm A's officer gets 404 on firm B's item,
  filing and review round.
* **The `null` firm path** (a client with no case in the row's firm): `passDoor` returns without tagging a firm
  (`case-firm-door.ts:134-137`), so the walls hide the row and the route answers 404. That is what a made-up id gets
  (check line 5).
* **Route coverage:** every `items/:id`, `filings/:id` and `reviews/:id` route under `api/runtime` takes that kind of
  id as `:id` (sign-steps, case-prepare, readiness, submission, filing-record, form-additions, review-rounds). No
  route under those prefixes takes a different kind of id.

## Findings

**N1. Nit: the review lookup's "client has a case in that firm" clause is not proved by any test.**
* Where: `prisma/migrations/20261213010100_shared__qa1076_door_children/migration.sql:41-42`.
* Bug class: test proves nothing (partly).
* Why: `review-rounds.ts` refuses a client before it reads the round, so check line 5 can only compare firm A's round
  with a made-up one (both 403). If the EXISTS clause were dropped from `case_firm_of_review` alone, every check would
  still pass. For item and filing I confirmed the clause is pinned (Mutation 2, below). The clause has no visible
  effect today, which is why this is a Nit and not Important. It matters if a later route lets a client read a round.
* Fix: in `check_csw3_firm_scope.ts` section 1 (scratch database), add one line per function. A real row's id with an
  actor that has no case in that firm returns null; with the case's own client it returns the firm.

**P1. Pre-existing: inside a firm where the client has a case, an existing item answers 403 and a made-up one 404.**
* Where: `api/src/sign-steps.ts:63-65`.
* Bug class: existence oracle (role check after lookup).
* Why: `item()` loads the row, then calls `reach(actor, …, "officer")`. My run shows it: user-P on a real item gets
  403 "Only the case officer can do this.", and on a made-up id gets 404 "No such item.". Before this PR a client
  with cases in one firm got the same answers. This PR gives a client with cases in two firms the same behaviour,
  limited to the firms they have cases in. Nothing new leaks across firms.
* Fix (later row): refuse by role before the row lookup in the item, filing and review helpers.

## Evidence (my runs, isolated copies only, never :4400)

* **PR branch copy** (`isolated.sh fr1076 4431 … AI_LIVE=off`):
  * `tests/qa/check_qa1076_client_two_firms.ts 4431 xr_studio_fr1076` → **16/16 passed, exit 0**. Lines 1 show 403
    "Only the case officer can do this." on print, ready, the item read and the review read, in both firms (no 409).
* **PR branch copy for `check_csw3_firm_scope.ts`** (`fr1076b`, port 4432, `PLATFORM_IDENTITY=local`) → 158/166.
  * All DW8 lines pass, including the new QA1076-DOOR policy line.
  * The 8 failures are 500s on `/cases/:id/checklist` and the link's document routes, with Prisma `P2022` (column
    does not exist).
  * Cause: the shared `node_modules/.prisma/client` was generated today from main's newer schema. It has
    `due_on`/`other_name`/`CaseLink` (AG9-REQUEST, RQ-07 on main), which this branch's migrations do not create.
  * This comes from the environment: the PR does not change `schema.prisma` or those routes.
* **The merge result instead** (detached worktree of origin/main with 36f231f66a merged in, no conflict; copy
  `fr1076m`, port 4433, where the client matches the schema):
  * `tests/check_csw3_firm_scope.ts 4433 xr_studio_fr1076m` → **166/166 passed, exit 0**.
  * `tests/qa/check_qa1076_client_two_firms.ts 4433 xr_studio_fr1076m` → **16/16 passed, exit 0**.
* **Mutation 2, re-run by me** on `fr1076m`: I replaced `case_firm_of_item` and `case_firm_of_filing` with versions
  without the EXISTS clause → **15/16**. Line 5 failed with item 403, print 403 and filing 403. After I restored the
  functions, the next run was clean.
* **Mutation 1 (door fall-through):** not re-run against a server. The direct `doorFirm` probe shows a path that
  falls through reaches `ofClient`, which throws TwoFirms (409). So line 1 depends on the new branch.
* **Not re-run by me:** `run-gj.mjs GJ11` in both orders and `check_bk3_client_browser.cjs`. For these I rely on the
  builder's results in the PR body (83/0 in each order; BK-3 75/0).
* All copies were stopped and the worktree removed afterwards.

## Questions (left-out work, P-582)

* Other client paths that name a child row still fall through to `ofClient`, so a client with cases in two firms still
  gets 409 there. Examples: `checklist-lines/:id` (shown in the probe), `form-copies/:id`, `documents/:id`,
  `findings/:id`, `form-additions/:id`, `checks/:id`, `review-runs/:run`, `assessments/:aid`, `groups/:gid`. The row
  names only print, ready and the officer-only reads, so this is not a finding. Does the Lead want an X-row for them?
* P1 above (role refusal before the row lookup): a later row.

## Verdict

Approve. No Important finding is open on this risky PR. Each "Done when" line is proved by a named test that I ran
green, or by the builder's recorded run (GJ11, BK-3).

Fresh reviewer: Approve 36f231f66a33ffee0350b8242384687a572ffe4d
