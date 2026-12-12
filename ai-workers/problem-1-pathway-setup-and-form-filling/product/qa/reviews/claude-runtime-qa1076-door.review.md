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
