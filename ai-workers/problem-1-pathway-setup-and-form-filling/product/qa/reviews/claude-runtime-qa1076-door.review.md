# Review: PR #6632 QA1076-DOOR (client in two firms: case-side door reads the firm of an item, filing or review round)

Branch `claude/runtime-qa1076-door`, head `6b62b3172eadc81bf4597b4ae546836bbfbed583`, round 1. Diff `git diff origin/main...6b62b3172e`.
Followed root `REVIEW.md`. This is a runtime (API) fix PR, so no screen walk and no journey walk is owed (caller's instruction). GJ11 is the builder's
scripted journey result (5/5 steps, 83 PASS, 0 FAIL). I did not re-run it.

**0 Important, 1 Nit, 1 Pre-existing**

This is a risky PR because it touches permissions (the firm walls) and adds a migration (REVIEW.md §5). It has no open Important finding.

## What I checked, with evidence
* **Root cause, not symptom.** The 409 came from `doorFirm` falling through to `ofClient` for any client path that did not name a case.
  The fix gives item, filing and review-round paths the same rule a case id already gets: the request runs as the firm of the row's case
  (`case-firm-door.ts:110-115`). The firm comes from `runtime_case.firm_id` and never from the child row's own `firm_id` (migration lines 27-37).
  This fixes the root cause for the three routes the row names. The other client paths are listed under Questions.
* **The new check, re-run on my own isolated copy** (`rv_qa1076`, :4484, AI_LIVE=off, stopped after the run):
  `check_qa1076_client_two_firms.ts 4484 xr_studio_rv_qa1076` gave **15/15, exit 0**. The builder reports 6/15 when the old fall-through
  is restored. That matches the check's own logic: the 8 section-1 lines and the made-up-id line all fail with 409, and the other 6 lines pass. I did not
  re-run the mutation.
* **(2) Staff paths unchanged.** For a non-client, `doorFirm` still ends at `look.ofActor(actor)` (`case-firm-door.ts:117`). The check's section 3
  shows each officer still reads their own item (200), and firm A's officer gets 404 on firm B's item, filing and round.
* **(3) Migration and rollback.** The grants, the role-only `case_lookup_read` policies, `SECURITY DEFINER`, the pinned `search_path`
  (`pg_temp` last), the owner `xr_case_lookup`, `REVOKE ALL FROM PUBLIC` and `EXECUTE` to `xr_data` all match CS-W3 part 1 (the case-side door,
  `20261121100000_csw3_case_door/migration.sql`) line for line. The column grants are exactly `(id, case_id)` on each of the three tables, and those are the
  only columns the functions read. The ids reach `::uuid` only after `CHILD_IN_PATH` has matched a UUID, so there is no cast error and no injection
  (Prisma tagged template). `rollback.sql` undoes every statement: 3 functions, 3 policies, 3 column revokes and the `_prisma_migrations` row. No
  data is stored, so nothing is lost. `check_csw3_firm_scope` DW8 now pins the nine functions, the 17 column grants and the three new policies
  (`check_csw3_firm_scope.ts:90-112`). Builder: 166/166.
* **(4) #6564 (IJ-3, `claude/runtime-ij3-no-actor-header`).** A trial merge of that branch into `6b62b3172e` auto-merges
  `case-firm-door.ts` and `runtime.ts` with no conflict. Its hunks (lines 34, 128-145, 169-) do not touch this PR's hunks.
* **Every route the new regex catches is officer-only.** `items/:id*`, `filings/:id*` and `reviews/:id*` in `sign-steps.ts`, `case-prepare.ts`,
  `readiness.ts`, `filing-record.ts`, `form-additions.ts`, `submission.ts` and `review-rounds.ts` all call `Runtime.reach(..., "officer")`, which
  refuses a client with 403 (`runtime.ts:164`). No handler under these paths relies on the firm wall alone to keep out a client of another firm.
  `/api/runtime/notifications/items` does not match `CHILD_IN_PATH`, because of the anchored prefix.

## Findings

1. **Pre-existing**: existence oracle, "authorise after lookup". Bug class: **resource existence leak**.
   `sign-steps.ts:63-65` (the same order at `case-prepare.ts:781/877/893`, `readiness.ts:46-48`, `filing-record.ts:43-45`,
   `form-additions.ts:65-67`, `submission.ts:203-205` and `238-241`) loads the row and answers 404 "No such item." before `reach` answers a client 403
   "Only the case officer can do this.". My run shows both answers: section 1 gets 403 and section 4 gets 404. So a client can tell an existing id from a
   made-up one.
   *Point (1) of the brief, what this PR changes:* before, a client whose cases sit in one firm (A) got 404 on firm B's item, because the firm wall hid
   the row. Now the request runs as firm B, so the client gets 403. The within-firm oracle existed before this PR. This PR extends it across firms.
   Case ids do not leak this way: `reach` runs `mayReach` before any lookup (403 for an officer-only route), and a client who is not on the case gets
   "No such case." either way. `review-rounds.ts:236-238` is also safe, because it always calls `reach` (403 first).
   Why this is not Important: the ids are random v4 UUIDs (122 random bits), so a client cannot enumerate them. The signal is "this unguessable id
   exists in some firm". It reveals no firm, no case and no content. The root cause, the handler order, comes from before this PR.
   *Fix (for a later row, not this PR):* call `mayReach(actor, "officer")` before the row lookup in each helper listed above ("authorise, then the id,
   then the body", the R1.10 A5 rule already applied in `case-document-flags.ts`). A client then gets 403 whatever the id, in every firm.

2. **Nit**: test gap, "behaviour change not pinned". `check_qa1076_client_two_firms.ts` covers only the two-firm client. The answer that
   changed for a **one-firm** client (another firm's item: 404 before, 403 now, see 1) has no line in any check. A fix for finding 1 should add that line
   (client of firm A on firm B's item → 403, and the same body as on a made-up id).

## Questions (left-out work, P-582)
* For a two-firm client, other client paths that name a non-case id still fall through to `ofClient` and so answer 409 CLIENT_IN_TWO_FIRMS:
  `/api/runtime/documents/:id*` (`features/case-document-reads.ts`, `features/case-keep-period.ts`) and `/api/runtime/clients/:id*`
  (`features/clients.ts`, `case-notes/routes.ts`). Most of these are staff-only, so the 409 only replaces their 403. The Lead decides
  whether this needs an X-row (QA-1076 named only the three GJ11 routes).
* The optional lookups (`ofItem?`, `ofFiling?`, `ofReview?`, `case-firm-door.ts:55-57`) fall back to `ofClient` without a word when a
  `DoorLookups` leaves them out. `dbLookups` always provides them, so only test fakes are affected.

Reviewer: Approve 6b62b3172eadc81bf4597b4ae546836bbfbed583

## Round 2 (head `3d5cc7758fed82202b0da5736ef6377f4410fd83`, diff only)

Diff read: `git diff 6b62b3172e 3d5cc7758f` (6 files, +53 −31; REVIEW.md round 2 rule, P-277). I raise nothing outside this diff. The local branch
head `84208318ce` adds only the round-1 review and break report files on top of `3d5cc7758f` (`git diff 3d5cc7758f 84208318ce --stat`: those two
files only), so the app code I ran is the reviewed SHA's.

**0 Important, 0 Nit, 0 Pre-existing** (no new findings; round-1 finding 1 still stands as Pre-existing, but only inside one firm, see below)

This is a risky PR (permissions, migration; REVIEW.md §5). It has no open Important finding.

### Earlier findings
* **Round-1 finding 1 (Pre-existing, existence leak): the cross-firm part is fixed at the root cause.** The three lookups now return the case's
  firm only `AND EXISTS (SELECT 1 FROM public.runtime_case o WHERE o.client_actor_id = $2 AND o.firm_id = c.firm_id)` (migration lines 29-43). The door
  passes `actor.id` (`case-firm-door.ts:117`, `220-222`). A client is never run as a firm they have no case in. So another firm's row answers 404,
  the same as a made-up id. Finding 1 is now as it was before this PR: the leak inside one firm (handler order) remains, still Pre-existing, with the
  same later fix.
* **Round-1 finding 2 (Nit, test gap): fixed.** Line 5 of `check_qa1076_client_two_firms.ts` (user-Q, cases in the solo firm only) pins 404 on firm A's
  item (read and print) and filing, and checks that firm A's round answers like a made-up round. It pins 404 rather than the 403 my Nit suggested.
  404 is the better answer, because it now matches a made-up id. The round part cannot catch mutation 2, because `review-rounds.ts` refuses a client
  before it reads the round, so both answers are 403. The check's comment says so. The item and filing parts do catch mutation 2.

### What I checked, with evidence (own isolated copy `rv2_qa1076`, :4486, AI_LIVE=off; stopped after)
* `check_qa1076_client_two_firms.ts 4486 xr_studio_rv2_qa1076`: **16/16, exit 0**. Line 5 gave
  `{"open":201,"qFirms":"1","item":404,"print":404,"filing":404,"round":403,"roundMadeUp":403}`. I did not re-run mutation 2 (builder: 15/16).
* `check_csw3_firm_scope.ts 4486 xr_studio_rv2_qa1076`, copy started with `PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`: **166/166, exit 0**.
  DW8 confirms nine owned functions with the new `(uuid, text)` signatures, each SECURITY DEFINER with the pinned search_path.
* **Catalog, read straight from `pg_proc`:** `case_firm_of_{item,filing,review}(uuid,text)`: `prosecdef = t`,
  `search_path=pg_catalog, public, case_lookup, pg_temp`, owner `xr_case_lookup`, ACL `{xr_case_lookup=X, xr_data=X}`. PUBLIC has no EXECUTE.
  The DO block names the new signatures, so `CREATE OR REPLACE` with the extra argument gets its ALTER, REVOKE and GRANT. No `(uuid)` versions
  are left on a fresh copy.
* **The EXISTS clause cannot be widened.** It uses `=`, not `LIKE`. I called `case_firm_of_item` on every item with actor `NULL`, `''` and `'%'`:
  all returned null. With the case's own client, each returned the case's firm. The call is a Prisma tagged template, and `${actor}` is
  bound as text, so there is no injection. The clause only narrows the firm the old function returned. It never returns a firm the client has no case in.
* **Column grants are enough.** `runtime_case (id, firm_id, client_actor_id)` is granted to `xr_case_lookup` by CS-W3 part 1
  (`20261121100000_csw3_case_door/migration.sql:29`), and its role-only read policy is there. No new grant is needed.
* `rollback.sql` drops the new signatures. `MODULE.cases.md`'s door sentence now matches the code.

Reviewer: Approve 3d5cc7758fed82202b0da5736ef6377f4410fd83

## Round 3 (diff only, 3d5cc7758f..36f231f66a)

Diff read: `git diff -M 3d5cc7758f 36f231f66a`, leaving out the records files under `product/qa/reviews/` (P-303, a diff-only re-review). I raise
nothing outside this diff. **Round count (REVIEW.md §6):** this is a push after a round-2 Approve, so it counts as round 3. Before the
`Reviewer:` line below goes on the PR, the tech lead posts a `Lead allows round 3:` line (or treats this push as a pure re-stamp under their own rule).

**0 Important, 1 Nit, 0 Pre-existing**

This is a risky PR (a migration). It has no open Important finding.

### What the code diff is
* `prisma/migrations/20261212180000_shared__qa1076_door_children/` is renamed to `20261213010100_shared__qa1076_door_children/`.
  `migration.sql` is a pure rename: `similarity index 100%`, 0 lines changed in `--stat`.
* `rollback.sql` (88% similarity) changes only its two references: the `psql -f` path in the header comment and the
  `DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261213010100_shared__qa1076_door_children'` line. Both use the new folder name.
* Comment-only changes: `api/src/features/case-firm-door.ts:219`, `tests/check_csw3_firm_scope.ts:43` and
  `tests/qa/check_qa1076_client_two_firms.ts:4`. Nothing else in the app code changes.

### Evidence
1. **Byte-identical:** `git diff -M 3d5cc7758f 36f231f66a --stat` shows `.../migration.sql | 0`, and the patch shows `similarity index 100%`.
2. **Old stamp gone:** `git grep 20261212180000 36f231f66a` finds nothing (exit 1). Every new reference spells `20261213010100_shared__qa1076_door_children`.
3. **Stamp is after main's newest:** I ran `git fetch origin main`, and origin/main is `fd157ca640` (13 Dec 00:59Z; unchanged by the fetch, so
   it is current). The last entries of its `prisma/migrations` in sort order are `20261212160100_evidence__ag9_request` and
   `20261213010000_platform-client-identity__cp1_portal_switch`. `20261213010100` sorts after both. `pr-migration-stamp.sh 36f231f66a…`:
   `PASS migration slots: 1 new migration(s) against main's newest 20261213010000`, `PASS migration stamp`, exit 0.
   Main's `cp1_portal_switch` migration does not mention `case_lookup`, `filing`, `filing_item`, `review_round`, `xr_case_lookup` or
   `runtime_case`, so running it first does not change what this migration does.
4. **Runs on the merge with main after the re-stamp:** `git merge-tree origin/main 36f231f66a` is clean. In a scratch worktree with
   36f231f66a merged with origin/main (`8bde0586d4`; both migrations present, the PR's last), I ran:
   * `check_qa1076_client_two_firms.ts` on isolated copy `rv_qa1076` :4431 (AI_LIVE=off): **16/16 passed, exit 0**. Line 5 gave
     `{"open":201,"qFirms":"1","item":404,"print":404,"filing":404,"round":403,"roundMadeUp":403}`.
   * `check_csw3_firm_scope.ts` on isolated copy `rv_csw3` :4432 (`PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`): **166/166 passed, exit 0**.
   Both copies were stopped and removed afterwards, and :4400 was never used. I started only the demo database cluster, not start.sh's API, and stopped it after.
   I did not re-run GJ11. Its code path has not changed since 3d5cc7758f, and only the migration's name differs.

### Finding
1. **Nit (records out of date after the re-stamp; symptom, not code).** `product/qa/reviews/claude-runtime-qa1076-door.pr-body.md:28` says
   "On the code head 3d5cc7758f (every commit after it is records only, under `product/qa/reviews/`)". `…pr-comments.md:3` tells the poster to check
   that `git diff 3d5cc7758f..<head> --stat` shows only those files. Since 36f231f66a, neither is true: the diff now holds the rename and four
   reference lines. So a poster who follows item 1 word for word would stop. Neither file records the 16/16 run on the merge with main after
   the re-stamp, which the brief describes. (I could not read the live PR body: `gh` is not allowed in this session.) Fix: add one line under "Checks and results":
   "36f231f66a re-stamps the migration to 20261213010100 (name only, migration.sql byte-identical); on 36f231f66a merged with main:
   check_qa1076 16/16, csw3 166/166". Change pr-comments item 1 to name 36f231f66a as the last code commit and the round-3 Approve.
   This does not block: records are outside REVIEW.md §2, and no §9 judgement rule covers it.

Reviewer: Approve 36f231f66a33ffee0350b8242384687a572ffe4d
