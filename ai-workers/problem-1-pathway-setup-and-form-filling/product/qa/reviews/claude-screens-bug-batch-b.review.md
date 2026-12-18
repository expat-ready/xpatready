# Review, round 1: claude/screens-bug-batch-b (BUG-BATCH-B, film-path Minor batch B: QA-1313, QA-1344, QA-1346, QA-1431)

Head reviewed: 86cfe3d68b66995db188b49ac58b5758988f4977 · base origin/main f423401701 (merge base) · diff `git diff f423401701...86cfe3d68b` (29 files).
Not risky under REVIEW.md §5: no money, schema, migration, CI or merge rules. The one API change adds a read-only field to the public signing door. I checked it for leaks (below).

**1 Important, 2 Nit, 0 Pre-existing**

## What I ran
* `npx tsx --tsconfig api/tsconfig.json tests/check_bug_batch_b.ts` on the head: 29/29.
* Mutation, in a scratch worktree of the head with main's versions of the 17 changed non-test `.ts`/`.tsx` files put back:
  * It stops at import, because main's `public-sign/contract.ts` has no `signTitle`.
  * With the head's `contract.ts` kept: 12/29. Every WIRED line of the four rows fails, plus the QA-1313 FIX line. So the check is real. The WIRED lines read the source text, and the browser check proves the behaviour.
* Isolated copy `revb` on :4486. Each run had its own fresh copy, and each copy was stopped after its run:
  * `tests/check_bug_batch_b_browser.ts 4486 xr_studio_revb`: 29/29, exit 0.
  * `tests/check_fo13s_conflict_browser.ts 4486 xr_studio_revb`: 41/41, exit 0. The checker's own flow and its `data-checker-hint` are unchanged.
  * `tests/check_s5_slice1_browser.cjs 4486 xr_studio_revb`: **exit 1**: `FAIL unexpected page.waitForURL: Timeout 30000ms exceeded` right after the two redirect lines pass. This is finding 1.
* `select-suites.mjs` on the PR's files:
  * The full pick is `ALL` (060-sections-from-forms.ts).
  * `--direct` picks 704 suites, including `check_s5_slice1_browser.cjs`. So pr-suites runs the broken suite.
* Code read:
  * `contracts/workspace.ts:9-23`, and every `/c/${…}/…` link in web/src and api/src.
  * `api/src/front-office/compliance/conflict/service.ts:45,199-246`.
  * `api/src/front-office/signing/door.ts:218-238`, `portal.ts:85-110`, `public-sign/contract.ts:135-138` (`portalBack`).
  * `offices-page.tsx:53-108`, `components/not-found-page.tsx`, `lib/api.ts:75` (`ApiError.status`), and the MergeReviewPage and HeldFilePage hook order.

## Findings

### 1. Important: `/c/<id>/<unknown tab>` now breaks an existing suite, and it drops the screen's written BR-1 without updating its concept or contract
Bug class: a behaviour change with a stale test and a stale spec. The fix is the root cause for QA-1344's made-up tab. But the old rule it replaces is still written and tested elsewhere.
* `web/src/pages/combination.tsx:87` now returns Page not found for any tab word that is not known. Before, it went to Overview.
* `tests/check_s5_slice1_browser.cjs:58-59` still waits for that move ("BR-1 fail: an unknown tab opens Overview", `goto /c/${C}/pqr` then `waitForURL(/\/overview/)`). On the head the wait times out and the suite exits 1. I ran it, see above. `select-suites.mjs --direct` picks this suite for this PR, so pr-suites will be red. The PR body's run-suites list does not include it.
* The rule itself is still written as the old behaviour:
  * `contracts/workspace.ts:21`: "BR-1 fail: an unknown tab is Overview".
  * `product/screens/W1-combination-workspace/concept-draft.md:23`: "unknown tab → Overview".
  * The PR body's "What could break" (2) says only "no link in web/src builds such an address". That is true: I found no link or API `tab` value outside `TABS` plus the two old names. But it misses this check.
* Fix:
  * Update `check_s5_slice1_browser.cjs:58-59` to expect `[data-not-found]` with "Back to Content", with the URL still on `/c/<id>/pqr`.
  * Update the BR-1 comment at `contracts/workspace.ts:21`. `tabOf` can keep its fallback for its other callers.
  * Name the BR-1 change in the PR body, so the concept line is amended (QA-1344's Expected is the authority for the change).

### 2. Nit: the three "main" lines prove nothing
Bug class: the test proves nothing.
* `tests/check_bug_batch_b.ts:25-26`, `:58` and `:67` test a lambda or a string literal written inside the test, not main's code. For example, `mainTab("zz-unknown") === "overview"` is true on any branch.
* The real fail-before proof is the WIRED lines (the mutation above) and the browser check.
* Fix: drop them, or label them "note:" so 29/29 does not count them as proof.

### 3. Nit: a held file that a colleague just decided now reads "Page not found"
Bug class: lost context.
* `web/src/pages/review-items.tsx:343` puts any id missing from the held list behind the generic not-found body. That covers a real file another person decided a minute ago ("Someone decided it" before).
* QA-1344 asks for this, and it shows no demo words. Still, "It may have moved, or the link may be old" is weaker for a To review row that just went stale.
* Fix (optional): leave it, or pass the body a one-line reason. Not blocking.

## The questions the brief asked
1. **Rules of hooks, and real errors.** Every new early return comes after every hook in its component:
   * combination.tsx:87,90 come after `useWhere`.
   * job.tsx, ai.tsx, library.tsx (FieldPage), proposals.tsx (ChangeBatchPage), and review-items.tsx (LibraryChange, Merge after its `useEffect`, HeldFile, EditionImpact, FormFields) follow the same order.
   * offices-page.tsx:77 comes after `useTabTitle`.
   * The conflict page's `CheckOrNotFound` calls `useCheck` once and renders `ConfirmBody` (which calls the same query key) conditionally: hook order is stable within each component.
   * Only `status === 404` (`ApiError.status`, `StaffApiError.status`) takes the not-found branch. A 500, a 409 or a lost answer keeps each page's own error state. `isNotFound(null)` is false, and the browser check's 500 line passes.
   * Offices: `shown` is null in single-office mode, so a real office id there also reads "Office not found". That firm has no Edit links, so I treat it as acceptable.
2. **Conflict check: does it tell more?** No.
   * The server already sends two different sentences: "No such check in your firm." when no check exists or the id is malformed (`service.ts:244-245`), and "No such check waiting for your confirmation in your firm." when the check exists (`:246`).
   * Main already showed both sentences verbatim. The page now only chooses the layout from them.
   * The new body ("There is no such check in your firm, or it is not one you may see.") adds nothing, and it no longer prints the address.
   * The checker's flow is unchanged: fo13s is 41/41, and the hint stays on the "waiting for your confirmation" sentence.
3. **Signing door `title`: strictly the token's firm and request?** Yes.
   * `door.ts` `title(f)` reads `foSigningDocument.findFirst({ where: { firmId: f.firmId, id: f.request.documentId } })`. The firm and the document id both come from the token's own request, and the query pattern is the same as `summary()` on the next lines.
   * It runs only on the WAITING answer, after `open(token)` has resolved the token.
   * Any signer of that request is signing that very document, so no other signer's or firm's document can be named. A retainer gets the fixed `RETAINER_TITLE`, and a consultation agreement gets null.
   * The new footer link takes `back` only through `portalBack` (`contract.ts:135-138`, a strict `/portal/<key>[/cases/<uuid>]` pattern), so it is not an open redirect.
   * `door.ts` importing from `portal.ts` creates no import cycle (portal.ts does not import door.ts).
4. **`/c/:id/:tab`: can an existing link land on Page not found?**
   * I found no link in the app that does: every `/c/${…}/<word>` and `/c/${…}/${tab}` built in web/src and api/src uses a `TABS` key, `sources`, or `jobs/<id>` (its own route). `library-sources.ts` `lives_on.tab` holds questionnaires, forms or documents, and the setup strip's `s.tab` is a `TABS` key.
   * An existing test does land there. See finding 1.
5. **Are the new checks real?** Yes for the WIRED lines and the browser check (12/29 with main's code, 29/29 on the head). No for the three "main" lines (finding 2).

Rows, against their Expected:
* QA-1344: fixed at the root. One body, the area's way back, and no "demo" or "reset" on the reachable pages.
* QA-1346 (a), (c), (d): fixed. (b) was already on main.
* QA-1313: the two words still in the code are fixed. The new naming reasons are still marked Sample, and "Unconfirmed: expert" appears only on our own Configurator, never to a firm or a client.
* QA-1431: fixed. The title is under the heading, the tab is named "Sign <title>", and the portal foot reads "Back to your portal".

No personal names in the changed files. AGENTS rule 4: no legal tag reaches a firm or client screen in this diff.

## Journey test (reviewer role): 8/10
* J1: the Configuration author opens 14 wrong Content addresses.
* J2: the Owner opens a wrong office, conflict check or booking.
* J3: Client A signs from the portal at 1440 and 390 px.

All three pass on the copy (the browser check, 29/29). The score is held at 8 for finding 1: a working screen's existing check now goes red in CI.

This brief allows only Approve or Block, so the verdict is Block. In REVIEW.md §4 terms it is "Changes": the approach is sound, and one Important finding with a clear fix is open.

Reviewer: Block 86cfe3d68b66995db188b49ac58b5758988f4977

## Round 2
Fresh reviewer, diff only: `git diff 86cfe3d68b c8ca19ab7d` (head c8ca19ab7d9a08090cb1aa8a83e2c986732c4ae1). 0 Important, 1 Nit, 0 Pre-existing.

Round 1's Important is resolved:
* `tests/check_s5_slice1_browser.cjs:58-59` now opens `/c/<id>/pqr`, waits up to 15 s for `[data-not-found]`, and passes only when that element is on the page and the address still ends in `/pqr`.
  * The element is real: `web/src/components/not-found-page.tsx:18` puts `data-not-found` on `NotFoundBody`'s section, and `web/src/pages/combination.tsx:87` returns `<NotFoundBody back={CONTENT_BACK.content} />` when `knownTab(given)` is false, before the `<Navigate>` on line 88.
  * It would fail on a move to Overview: the address would end in `/overview`, and the Overview tab has no `data-not-found`. A swallowed wait timeout only delays the step; the count and the address decide it.
  * The test keeps the other BR-1 lines (the tab row, `sources` → Forms, `configuration?area=documents` → Documents), so no-tab and old addresses are still covered as passes.
* `contracts/workspace.ts:21-22`: the `tabOf` comment no longer calls an unknown tab Overview, and points to `knownTab`. The code is unchanged (its `"overview"` fallback is now reached only with no tab).
* W1 concept BR-1 carries the amendment, and the PR body has a "Rule change" section naming QA-1344, the old and new behaviour, and the three files updated with it.
* No other test under `studio/tests` expects an unknown combination tab to open Overview (searched for `unknown tab`, `opens Overview`, `/pqr`: the remaining `/pqr` hits are API routes).

Round 1's Nit 1 is resolved: the three "main" lines and the header sentence describing them are removed from `tests/check_bug_batch_b.ts`. What is left is the FIX and WIRED lines, which test the head's own rule and source, so the check stays honest; the PR body's counts and mutation figure (10/26 with main's screen files) moved with it. Rerun here on c8ca19ab7d: 26/26, exit 0. Nit 2 kept with a reason in the PR body: acceptable.

Nit (new, not blocking): the W1 concept's BR-1 line still begins with "unknown tab → Overview" and adds the amendment after it, so the same line states both rules. Striking the old clause, or writing "(was: Overview)", would read more cleanly. Records keep their facts either way.

Verdict: Approve. The suite that went red on round 1 is updated to the new rule and checks it for real; the builder's run-suites figures (s5 52/52, bug-batch-b 26/26) match the diff, and the pure one reruns 26/26 here.

Reviewer: Approve c8ca19ab7d9a08090cb1aa8a83e2c986732c4ae1
