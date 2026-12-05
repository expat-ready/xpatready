# Review p5a r4: pure merge of origin/main (PR #4815, R1.75 p5a, PF-29f Tasks panel on records)

Reviewed head: `c4fa674e7550cfd01e7ffb61fbf8a6d3756f0f2c` (merge). Previously approved: `bc3820bddeb654cf16d044926db0f8f148c2736f` (`review-p5a-r3-whole-head.md`). Scope: the merge only (P-293, a push after Approve is diff-only); no new scope.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

## Checks

1. **Pure merge:** `git merge-tree --write-tree HEAD^1 HEAD^2` equals `HEAD^{tree}`, so there are no hand edits in the merge commit.
2. **Overlap:** merge base `5f1bb05e0e6970f1723154f0b0c949498068328a`. p5a side (base..HEAD^1): 27 files. Main side (base..HEAD^2): 314 files. **No file changed on both sides.** p4 (#4799) is already in the base, so no p4 files needed excluding.
3. **Semantic interaction (no shared file, so I checked shared dependencies):**
   - p5a's API code (`api/src/platform/tasks/queries.ts`, `routes.ts`, `api/src/front-office/sales/prospects.ts`) imports `firm-scope.ts`, `tasks/hosts.ts`, `tasks/service.ts` and `messages/staff-routes.ts` (`mergedLineage`). Main changed none of them.
   - Main's `prisma/schema/front-office-sales.prisma` change only adds FO-15a assessment relations on `FoPerson` and `FoProspect`. `prospects.ts` reads `subjectPersonId` and `primaryContactPersonId`, which are unchanged.
   - Main's `front-office/erase/columns.ts` and `duplicates/merge/columns.ts` only add `fo_assessment*` rows. They do not touch `plat_task`, which p5a's merged-person reading relies on.
   - Main's web changes are in `client-money/`, `platform/saas/` and `system/`. None of them are p5a's files (`platform/tasks/*`, `front-office/sales/*`, `runtime/cases.tsx`, `runtime/clients.tsx`).
4. **Typecheck:** `npx tsc --noEmit -p web` in `prototype/studio` exits 0.
5. **Lint:** `npx eslint` on p5a's 10 changed web files exits 0 with no output.
6. **Browser checks (the caller ran these on an isolated copy of this head):** check_tk7 11/11 and check_tk6 19/19 passed. I did not repeat them; the merge brings in no change that they would cover differently.

## Journey score

No new journey run: this round is a pure merge with no changed lines in p5a's screens. The r3 reviewer journey score stands (`journey-test-reviewer-2026-12-03-p5a-r3.md`).

## Findings

None.

**Verdict: Approve**

Reviewer: Approve c4fa674e7550cfd01e7ffb61fbf8a6d3756f0f2c
