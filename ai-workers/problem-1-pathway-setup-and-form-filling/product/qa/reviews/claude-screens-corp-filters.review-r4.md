# Review r4: PR #7383 (CORP-FILTERS, All / Individuals / Corporate filter on the Clients and Cases lists)

0 Important, 1 Nit, 0 Pre-existing

Scope: a fresh reviewer, diff only (REVIEW.md §6, a push after the tech lead's Approve):
`git diff 3e00c6fced1b7f31e40b01b649d84bd555d6c0dd..29772a3a8866cd8415eb0cd73cbce83934d5f568` (one commit, 29772a3a88:
`api/src/case-kind.ts`, `api/src/runtime.ts`, the PR body). Nothing outside that diff is raised.

## What the change claims, and what I found

The fix answers CI `pr-suites` part 14, red on 3e00c6fced: `tests/check_csw4_walls.ts`, step "CS-W4 list pass (part 3b,
Lead 56): no case-side file outside CS-W3's PROVEN and SETS_FIRM lists reads part 3b's four tables through a relation",
which named `case-kind` for `client` (the relation to `case_client`). This is a fix PR; it fixes the **root cause**: the
relation read now sits in the file that runs it. It does not get around the census.

1. **Is the move the same rule?** Yes. I diffed the old lines (3e00c6fced `case-kind.ts:13-24`) against the new
   (`runtime.ts:1243-1252`). `CORPORATE_CASE` is byte-for-byte the same (its four `OR` branches, in the same order).
   `caseKindWhere` has the same body. Only two things changed: it is no longer `export`ed, and its parameter type is
   written as `"individual" | "corporate" | undefined` where it was `ListKind | undefined`. The two types are the same set
   (`contracts/runtime.ts:47`, `z.enum(["individual", "corporate"])`), so behaviour is unchanged. One doc line was added
   above `CORPORATE_CASE`. Before the move, `git grep` at 3e00c6fced showed that `runtime.ts:1226` (the case list) was
   the only caller. At the head it still is the only caller, so removing the export breaks nothing.
2. **A real answer to the census, not a way around it?** Yes.
   * The relation field (`client: { is: { displayKind: "COMPANY" } }`) is still written out in `runtime.ts:1244`, where
     the census can see it. The census lists (`check_csw4_walls.ts`, `check_csw3_firm_scope.ts`) are not edited.
   * `runtime.ts` is on CS-W3's PROVEN list: `AREAS.cases.files` has `"runtime"`, `tests/check_csw3_firm_scope.ts:309`.
     That entry also holds the file to having no start-up, timer or queue entry. `CORPORATE_CASE` and `caseKindWhere`
     are only module-level constants, so they add no such entry.
   * The one place the filter is used is `Runtime.list` (`runtime.ts:1226`), a request route that runs in the door's
     firm. Its `where` also pins `firmId: listFirm` (from `firmIdOfActor`) and `workspaceId`.
   * With the walls on, the browser suite proves the relation read runs inside the firm. Its DW2 API and screen steps
     list the company's case (corporate only through `client.displayKind`, the `case_client` relation) under Corporate,
     and no individual case appears there. If `case_client` had been read outside the firm, that walled row would match
     nothing and the company's case would be missing.
   * Under the census's terms, the earlier `case-kind.ts` was only a builder of a `where` object, never a read. Moving it
     beside the read is the cheaper and more honest fix than adding a non-request file to PROVEN.
3. **Anything left dangling in `case-kind.ts`?** No.
   * `Prisma` is still used (`Prisma.CaseClientWhereInput`, `clientKindWhere`), and so is `ListKind`
     (`clientKindWhere`). `PgEntitlements` and `LimitsClient` are still used (`corporateOffered`).
   * The new header lines (`case-kind.ts:10-11`) say where the case filter now lives and why. The import in `runtime.ts`
     now takes only `corporateOffered` (`runtime.ts:26`). The list's doc comment (`runtime.ts:1215`) still sends the
     reader to `case-kind.ts` for the rule's words, which are still there (`case-kind.ts:4-7`).

## Findings

1. **Nit** (bug class: duplicated type). `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/runtime.ts:1252`:
   the parameter is typed `"individual" | "corporate" | undefined`, a hand copy of the contract's `ListKind`. It is
   safe: if `ListKind` gains a value, passing `q.kind` becomes a type error. But it makes "the same lines" less exact
   than it needs to be. Fix: add `type ListKind` to the existing import from `../../contracts/runtime.ts` (`runtime.ts:14`)
   and type the parameter `ListKind | undefined`, as before.

## Checks run (on 29772a3a8866cd8415eb0cd73cbce83934d5f568, local PostgreSQL; I started no copy of my own, never :4400)

* `cd P/prototype && npx --prefix studio tsx studio/tests/check_csw4_walls.ts`: **65 passed, 0 failed**, exit 0. The step
  that was red on 3e00c6fced ("CS-W4 list pass (part 3b, Lead 56): no case-side file outside CS-W3's PROVEN and SETS_FIRM
  lists ...") is PASS.
* `bash P/product/tools/run-suites.sh --only "check_corp_filters_browser.ts"`: **46/46 passed**, PASS, 143 s, exit 0 (the
  runner's own `screens_*` copy, ports +11000; log `P/prototype/studio/var/suites/check_corp_filters_browser.log`).

Journey score: not given. This is a diff-only review of one code move with no change to any screen. The journey test
belongs to the full screen review (rounds 1 to 3); this push does not reopen it.

## Questions

None. The PR leaves no work out: the census lists stay as they were, and no other file reads `caseKindWhere`.

Fresh reviewer: Approve 29772a3a8866cd8415eb0cd73cbce83934d5f568
